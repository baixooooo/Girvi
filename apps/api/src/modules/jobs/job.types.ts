import type { TransactionSql } from "@girvii/database";

export interface JobLogger {
  info: (msg: string, meta?: Record<string, unknown>) => void;
  warn: (msg: string, meta?: Record<string, unknown>) => void;
  error: (msg: string, meta?: Record<string, unknown>) => void;
}

export interface JobContext {
  jobName: string;
  asOfDate: string; // YYYY-MM-DD
  logger: JobLogger;
  options?: Record<string, unknown>;
  sql?: TransactionSql<Record<string, never>>;
  demoToken?: string;
}

export interface JobResult {
  success: boolean;
  summary: string;
  details?: Record<string, unknown>;
}

export type JobHandler = (context: JobContext) => Promise<JobResult>;
