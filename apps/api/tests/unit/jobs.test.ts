import { beforeEach, describe, expect, it } from "vitest";

import { authRepository } from "../../src/modules/auth/auth.repository.js";
import { demoService } from "../../src/modules/demo/demo.service.js";
import { pawnInactivityReviewHandler } from "../../src/modules/jobs/handlers/pawn-inactivity-review.handler.js";
import { jobRunner } from "../../src/modules/jobs/job.runner.js";
import type { JobContext } from "../../src/modules/jobs/job.types.js";
import { notificationService } from "../../src/modules/notifications/notification.service.js";
import type { OperationsScope } from "../../src/modules/operations/operations.repository.js";

describe("Background Jobs & Inactivity Review Unit Tests", () => {
  let demoShopId: string;
  let demoToken: string;
  let scope: OperationsScope;

  beforeEach(async () => {
    authRepository.resetMemoryStore();
    demoService.resetMemoryStore();
    const demo = await demoService.createSession();
    demoShopId = demo.shopId;
    demoToken = demo.token;
    scope = {
      shopId: demoShopId,
      user: {
        id: "demo_owner",
        email: "owner@example.test",
        displayName: "Shop Owner",
        role: "shop_owner",
        status: "active",
      },
      demoToken,
    };
  });

  it("lists registered jobs in the job runner", async () => {
    const jobs = await jobRunner.listJobs();
    const jobNames = jobs.map((j) => j.name);
    expect(jobNames).toContain("pawn-inactivity-review");
  });

  it("identifies inactive loans past 12 months with no payments and generates deduplicated alerts", async () => {
    const mockLoans = [
      // 1. Inactive: Pledged 400 days ago, no payments -> MUST FLAG
      {
        id: "loan-inactive-1",
        shopId: demoShopId,
        pawnDraftId: "draft-inactive-1",
        ticketReference: "TKT-OLD-1",
        pledgeDate: "2025-01-01",
        lastPaymentDate: null,
      },
      // 2. Inactive: Pledged 500 days ago, last payment 380 days ago -> MUST FLAG
      {
        id: "loan-inactive-2",
        shopId: demoShopId,
        pawnDraftId: "draft-inactive-2",
        ticketReference: "TKT-OLD-2",
        pledgeDate: "2024-10-01",
        lastPaymentDate: "2025-01-10",
      },
      // 3. Active recent: Pledged 60 days ago -> DO NOT FLAG
      {
        id: "loan-recent",
        shopId: demoShopId,
        pawnDraftId: "draft-recent",
        ticketReference: "TKT-NEW-1",
        pledgeDate: "2026-09-22",
        lastPaymentDate: null,
      },
      // 4. Old loan with recent payment: Pledged 400 days ago, paid 30 days ago -> DO NOT FLAG
      {
        id: "loan-active-payment",
        shopId: demoShopId,
        pawnDraftId: "draft-serviced",
        ticketReference: "TKT-SERVICED",
        pledgeDate: "2025-01-01",
        lastPaymentDate: "2026-10-22",
      },
    ];

    const ctx: JobContext = {
      jobName: "pawn-inactivity-review",
      asOfDate: "2026-11-22",
      demoToken,
      options: {
        inactivityDays: 365,
        mockLoans,
      },
      logger: {
        info: () => {},
        warn: () => {},
        error: () => {},
      },
    };

    // First execution
    const result1 = await pawnInactivityReviewHandler(ctx);
    expect(result1.success).toBe(true);
    expect(result1.details).toMatchObject({
      evaluated: 4,
      flagged: 2,
      notificationsCreated: 2,
    });

    // Check notifications created for shop
    const feed = await notificationService.listNotifications(scope);
    expect(feed.items).toHaveLength(2);
    const references = feed.items.map(
      (n) => (n.metadata as Record<string, unknown>)?.ticketReference,
    );
    expect(references).toContain("TKT-OLD-1");
    expect(references).toContain("TKT-OLD-2");
    expect(feed.items[0].kind).toBe("pawn_inactivity_review_required");

    // Second execution with same asOfDate -> deduplication prevents duplicate notifications
    const result2 = await pawnInactivityReviewHandler(ctx);
    expect(result2.details?.notificationsCreated).toBe(0);

    const feedAfterRerun = await notificationService.listNotifications(scope);
    expect(feedAfterRerun.items).toHaveLength(2);
  });

  it("prevents overlapping concurrent executions of the same job via jobRunner lock", async () => {
    let slowExecutionFinished = false;

    // Register a temporary slow job
    jobRunner.registerJob("test-slow-job", async () => {
      await new Promise((resolve) => setTimeout(resolve, 80));
      slowExecutionFinished = true;
      return { success: true, summary: "Slow job done" };
    });

    const run1Promise = jobRunner.runJob("test-slow-job", { demoToken });
    // Attempt second run while first is running -> should throw ConflictError (409)
    await expect(jobRunner.runJob("test-slow-job", { demoToken })).rejects.toThrow(
      "currently running",
    );

    const run1Result = await run1Promise;
    expect(run1Result.success).toBe(true);
    expect(slowExecutionFinished).toBe(true);
  });

  it("handles job handler failures gracefully and records execution error", async () => {
    jobRunner.registerJob("failing-job", async () => {
      throw new Error("Simulated database failure");
    });

    await expect(
      jobRunner.runJob("failing-job", {
        demoToken,
        maxRetries: 1,
      }),
    ).rejects.toThrow("Simulated database failure");

    const jobs = await jobRunner.listJobs();
    const failingJob = jobs.find((j) => j.name === "failing-job");
    expect(failingJob?.status).toBe("failed");
    expect(failingJob?.lastError).toContain("Simulated database failure");
  });
});
