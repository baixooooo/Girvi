import crypto from "node:crypto";

import type { BackgroundJobRecord } from "@girvii/contracts";

import { ConflictError, NotFoundError } from "../../common/errors/app-error.js";
import { getDatabase } from "../../infrastructure/database.js";
import { pawnInactivityReviewHandler } from "./handlers/pawn-inactivity-review.handler.js";
import type { JobContext, JobHandler, JobLogger, JobResult } from "./job.types.js";

const defaultLogger: JobLogger = {
  info: (msg, meta) => console.log(`[JOB INFO] ${msg}`, meta || ""),
  warn: (msg, meta) => console.warn(`[JOB WARN] ${msg}`, meta || ""),
  error: (msg, meta) => console.error(`[JOB ERROR] ${msg}`, meta || ""),
};

export class JobRunner {
  private registry = new Map<string, JobHandler>();
  private inMemoryRunning = new Set<string>();
  private inMemoryJobs = new Map<string, BackgroundJobRecord>();

  constructor() {
    this.registerJob("pawn_inactivity_review", pawnInactivityReviewHandler);
    this.registerJob("pawn-inactivity-review", pawnInactivityReviewHandler);
  }

  registerJob(name: string, handler: JobHandler) {
    this.registry.set(name, handler);
    if (!this.inMemoryJobs.has(name)) {
      this.inMemoryJobs.set(name, {
        name,
        status: "idle",
        lastRunAt: null,
        lastFinishedAt: null,
        lastSuccessAt: null,
        lastError: null,
      });
    }
  }

  async listJobs(): Promise<BackgroundJobRecord[]> {
    const database = getDatabase();
    if (!database) {
      return Array.from(this.inMemoryJobs.values());
    }

    try {
      const records = await database.client<BackgroundJobRecord[]>`
        SELECT name, status, last_run_at::text AS "lastRunAt",
               last_finished_at::text AS "lastFinishedAt",
               last_success_at::text AS "lastSuccessAt",
               last_error AS "lastError"
        FROM background_jobs
        ORDER BY name ASC
      `;
      return records;
    } catch {
      return Array.from(this.inMemoryJobs.values());
    }
  }

  async runJob(
    jobName: string,
    options: {
      asOfDate?: string;
      inactivityDays?: number;
      demoToken?: string;
      maxRetries?: number;
      mockLoans?: unknown[];
    } = {},
  ): Promise<JobResult> {
    const handler = this.registry.get(jobName);
    if (!handler) {
      throw new NotFoundError(`Job '${jobName}' not found in registry.`);
    }

    const asOfDate =
      options.asOfDate ||
      new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(new Date());
    const maxRetries = options.maxRetries ?? 2;
    const database = getDatabase();

    // 1. Concurrency lock check
    if (!database || options.demoToken || options.mockLoans) {
      if (this.inMemoryRunning.has(jobName)) {
        throw new ConflictError(`Job '${jobName}' is currently running. Overlapping executions are blocked.`);
      }
      this.inMemoryRunning.add(jobName);
      const inMem = this.inMemoryJobs.get(jobName);
      if (inMem) {
        inMem.status = "running";
        inMem.lastRunAt = new Date().toISOString();
      }
    } else {
      // In PostgreSQL: atomic row lock on background_jobs
      await database.client.begin(async (sql) => {
        // Ensure row exists
        await sql`
          INSERT INTO background_jobs (name, status)
          VALUES (${jobName}, 'idle')
          ON CONFLICT (name) DO NOTHING
        `;

        const [jobRow] = await sql<{ status: string; last_run_at: Date | null }[]>`
          SELECT status, last_run_at
          FROM background_jobs
          WHERE name = ${jobName}
          FOR UPDATE
        `;

        if (jobRow && jobRow.status === "running") {
          const tenMinutesAgo = Date.now() - 10 * 60 * 1000;
          if (jobRow.last_run_at && jobRow.last_run_at.getTime() > tenMinutesAgo) {
            throw new ConflictError(
              `Job '${jobName}' is currently running. Overlapping executions are blocked.`,
            );
          }
        }

        await sql`
          UPDATE background_jobs
          SET status = 'running', last_run_at = now(), concurrency_token = ${crypto.randomUUID()}
          WHERE name = ${jobName}
        `;
      });
    }

    const context: JobContext = {
      jobName,
      asOfDate,
      logger: defaultLogger,
      options,
      demoToken: options.demoToken,
    };

    // 2. Execution with retry handling
    let attempt = 0;
    let lastError: Error | null = null;
    let result: JobResult | null = null;

    while (attempt <= maxRetries) {
      attempt++;
      try {
        result = await handler(context);
        break; // Success!
      } catch (err: unknown) {
        lastError = err instanceof Error ? err : new Error(String(err));
        defaultLogger.warn(`Job '${jobName}' attempt ${attempt} failed: ${lastError.message}`);
        if (attempt <= maxRetries) {
          // Brief pause before retry
          await new Promise((resolve) => setTimeout(resolve, 50));
        }
      }
    }

    const finishedAt = new Date().toISOString();

    // 3. Post-execution status and log recording
    if (!database || options.demoToken || options.mockLoans) {
      this.inMemoryRunning.delete(jobName);
      const inMem = this.inMemoryJobs.get(jobName);
      if (inMem) {
        if (result && result.success) {
          inMem.status = "idle";
          inMem.lastFinishedAt = finishedAt;
          inMem.lastSuccessAt = finishedAt;
          inMem.lastError = null;
        } else {
          inMem.status = "failed";
          inMem.lastFinishedAt = finishedAt;
          inMem.lastError = lastError?.message || "Unknown error";
        }
      }
    } else {
      await database.client.begin(async (sql) => {
        if (result && result.success) {
          await sql`
            UPDATE background_jobs
            SET status = 'idle', last_finished_at = now(), last_success_at = now(), last_error = NULL
            WHERE name = ${jobName}
          `;
          await sql`
            INSERT INTO background_job_logs (job_name, started_at, finished_at, status, result_summary, metadata)
            VALUES (${jobName}, now(), now(), 'success', ${result.summary}, ${JSON.stringify(result.details || {})}::jsonb)
          `;
        } else {
          await sql`
            UPDATE background_jobs
            SET status = 'failed', last_finished_at = now(), last_error = ${lastError?.message || "Unknown error"}
            WHERE name = ${jobName}
          `;
          await sql`
            INSERT INTO background_job_logs (job_name, started_at, finished_at, status, error_message)
            VALUES (${jobName}, now(), now(), 'failed', ${lastError?.message || "Unknown error"})
          `;
        }
      });
    }

    if (!result || !result.success) {
      throw lastError || new Error(`Job '${jobName}' failed after ${maxRetries} retries.`);
    }

    return result;
  }
}

export const jobRunner = new JobRunner();
