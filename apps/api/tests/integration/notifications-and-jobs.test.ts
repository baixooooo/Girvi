import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

import { createApp } from "../../src/app.js";
import { authRepository } from "../../src/modules/auth/auth.repository.js";
import { demoService } from "../../src/modules/demo/demo.service.js";

const app = createApp();
const DEV_SECRET = "girvii_dev_scheduler_secret_2026";

async function createDemoSession() {
  const response = await request(app).post("/api/v1/demo/session");
  expect(response.status).toBe(201);
  const { token, shopId } = response.body.data as { token: string; shopId: string };
  return { token, shopId, base: `/api/v1/shops/${shopId}` };
}

beforeEach(() => {
  authRepository.resetMemoryStore();
  demoService.resetMemoryStore();
});

describe("Notifications & Background Jobs Integration", () => {
  it("creates atomic notifications across the loan lifecycle and supports read operations", async () => {
    const session = await createDemoSession();

    // 1. Create Customer
    const customerRes = await request(app)
      .post(`${session.base}/customers`)
      .set("x-demo-token", session.token)
      .send({
        name: "Suresh Patel",
        phone: "+91 98401 99999",
        city: "Ahmedabad",
      });
    expect(customerRes.status).toBe(201);
    const customerId = customerRes.body.data.id;

    // 2. Create Draft
    const draftRes = await request(app)
      .post(`${session.base}/pawns`)
      .set("x-demo-token", session.token)
      .send({
        customerId,
        reference: "NOTIF-001",
        principalPaise: "500000", // ₹5,000.00
        rate: "2.0",
        ratePeriod: "monthly",
        pledgeDate: "2026-01-01",
        items: [
          {
            description: "Gold Bangles",
            category: "bangle",
            metal: "gold",
            purity: "22K",
            grossWeight: "10.000",
            appraisedValuePaise: "600000",
          },
        ],
      });
    expect(draftRes.status).toBe(201);
    const draftId = draftRes.body.data.id;

    // Initial notifications should be empty
    const notifRes0 = await request(app)
      .get(`${session.base}/notifications`)
      .set("x-demo-token", session.token);
    expect(notifRes0.status).toBe(200);
    expect(notifRes0.body.data.items).toHaveLength(0);
    expect(notifRes0.body.data.unreadCount).toBe(0);

    // 3. Issue Loan -> Triggers pawn_loan_issued notification
    const issueRes = await request(app)
      .post(`${session.base}/pawns/${draftId}/issue`)
      .set("x-demo-token", session.token)
      .send({ maturityDate: "2026-12-31" });
    expect(issueRes.status).toBe(201);
    const loan = issueRes.body.data;

    const notifRes1 = await request(app)
      .get(`${session.base}/notifications`)
      .set("x-demo-token", session.token);
    expect(notifRes1.status).toBe(200);
    expect(notifRes1.body.data.items).toHaveLength(1);
    expect(notifRes1.body.data.unreadCount).toBe(1);
    expect(notifRes1.body.data.items[0].kind).toBe("pawn_loan_issued");
    expect(notifRes1.body.data.items[0].navigationPath).toBe(`pawns/${draftId}`);

    // 4. Record Partial Repayment -> Triggers pawn_payment_received notification
    const paymentRes = await request(app)
      .post(`${session.base}/payments`)
      .set("x-demo-token", session.token)
      .send({
        loanId: loan.id,
        amountPaise: "100000", // ₹1,000.00
        paymentMethod: "cash",
        paymentDate: "2026-01-15",
      });
    expect(paymentRes.status).toBe(201);

    const notifRes2 = await request(app)
      .get(`${session.base}/notifications`)
      .set("x-demo-token", session.token);
    expect(notifRes2.status).toBe(200);
    expect(notifRes2.body.data.items).toHaveLength(2);
    expect(notifRes2.body.data.unreadCount).toBe(2);
    expect(notifRes2.body.data.items[0].kind).toBe("pawn_payment_received");

    // 5. Pay off remaining balance: ₹4,000 principal + ₹100 interest = ₹4,100 (410000 paise)
    const quoteRes = await request(app)
      .get(`${session.base}/loans/${loan.id}/quote`)
      .query({ asOfDate: "2026-01-16" })
      .set("x-demo-token", session.token);
    expect(quoteRes.status).toBe(200);

    const finalPayRes = await request(app)
      .post(`${session.base}/payments`)
      .set("x-demo-token", session.token)
      .send({
        loanId: loan.id,
        amountPaise: quoteRes.body.data.totalPayablePaise,
        paymentMethod: "cash",
        paymentDate: "2026-01-16",
      });
    expect(finalPayRes.status).toBe(201);

    // 6. Settle Loan -> Triggers pawn_loan_settled notification
    const settleRes = await request(app)
      .post(`${session.base}/loans/${loan.id}/settle`)
      .set("x-demo-token", session.token)
      .send({ notes: "Paid in full" });
    expect(settleRes.status).toBe(200);
    expect(settleRes.body.data.status).toBe("settled");

    const notifRes3 = await request(app)
      .get(`${session.base}/notifications`)
      .set("x-demo-token", session.token);
    expect(notifRes3.status).toBe(200);
    expect(notifRes3.body.data.items).toHaveLength(4); // issued + pay 1 + pay 2 + settled
    expect(notifRes3.body.data.unreadCount).toBe(4);
    expect(notifRes3.body.data.items[0].kind).toBe("pawn_loan_settled");

    // 7. Release Collateral -> Triggers pawn_collateral_released notification
    const releaseRes = await request(app)
      .post(`${session.base}/loans/${loan.id}/release-collateral`)
      .set("x-demo-token", session.token)
      .send({
        itemIds: [draftId],
        acknowledgmentConfirmed: true,
      });
    expect(releaseRes.status).toBe(200);
    expect(releaseRes.body.data.success).toBe(true);

    const notifRes4 = await request(app)
      .get(`${session.base}/notifications`)
      .set("x-demo-token", session.token);
    expect(notifRes4.status).toBe(200);
    expect(notifRes4.body.data.items).toHaveLength(5);
    expect(notifRes4.body.data.unreadCount).toBe(5);
    expect(notifRes4.body.data.items[0].kind).toBe("pawn_collateral_released");

    // 8. Demo mode blocks persistent mark-as-read to preserve guest session boundaries
    const firstNotifId = notifRes4.body.data.items[0].id;
    const markOneRes = await request(app)
      .post(`${session.base}/notifications/${firstNotifId}/read`)
      .set("x-demo-token", session.token);
    expect(markOneRes.status).toBe(403);

    const markAllRes = await request(app)
      .post(`${session.base}/notifications/read`)
      .set("x-demo-token", session.token);
    expect(markAllRes.status).toBe(403);
  });

  it("secures background jobs endpoints with scheduler secret or platform admin", async () => {
    // 1. Unauthorized request without header fails with 401
    const unauthList = await request(app).get("/api/v1/jobs");
    expect(unauthList.status).toBe(401);

    const unauthRun = await request(app)
      .post("/api/v1/jobs/run")
      .send({ jobName: "pawn-inactivity-review" });
    expect(unauthRun.status).toBe(401);

    // 2. Request with invalid secret fails with 401
    const invalidSecretList = await request(app)
      .get("/api/v1/jobs")
      .set("X-Scheduler-Secret", "wrong-secret-token");
    expect(invalidSecretList.status).toBe(401);

    const invalidBearerRun = await request(app)
      .post("/api/v1/jobs/run")
      .set("Authorization", "Bearer wrong-bearer-token")
      .send({ jobName: "pawn-inactivity-review" });
    expect(invalidBearerRun.status).toBe(401);

    // 3. Authorized request with X-Scheduler-Secret
    const authList = await request(app).get("/api/v1/jobs").set("X-Scheduler-Secret", DEV_SECRET);
    expect(authList.status).toBe(200);
    const names = authList.body.data.map((j: { name: string }) => j.name);
    expect(names).toContain("pawn-inactivity-review");

    // 4. Authorized request with Bearer authorization header
    const bearerList = await request(app)
      .get("/api/v1/jobs")
      .set("Authorization", `Bearer ${DEV_SECRET}`);
    expect(bearerList.status).toBe(200);

    // 5. Validation error on malformed or unregistered jobName returns 400
    const malformedRun = await request(app)
      .post("/api/v1/jobs/run")
      .set("X-Scheduler-Secret", DEV_SECRET)
      .send({ jobName: "", asOfDate: "not-a-date" });
    expect(malformedRun.status).toBe(400);

    const unregisteredRun = await request(app)
      .post("/api/v1/jobs/run")
      .set("X-Scheduler-Secret", DEV_SECRET)
      .send({ jobName: "non-existent-cron-job" });
    expect(unregisteredRun.status).toBe(400);

    // 6. Unknown named job execution via :name/run returns 404
    const unknownRun = await request(app)
      .post("/api/v1/jobs/non-existent-cron-job/run")
      .set("X-Scheduler-Secret", DEV_SECRET);
    expect(unknownRun.status).toBe(404);

    // 7. Trigger job execution via general POST /api/v1/jobs/run
    const session = await createDemoSession();
    const genericRunRes = await request(app)
      .post("/api/v1/jobs/run")
      .set("Authorization", `Bearer ${DEV_SECRET}`)
      .set("X-Demo-Token", session.token)
      .send({ jobName: "pawn-inactivity-review", asOfDate: "2026-11-22" });
    expect(genericRunRes.status).toBe(200);
    expect(genericRunRes.body.data.success).toBe(true);

    // 8. Trigger specific job execution via POST /api/v1/jobs/:name/run
    const runRes = await request(app)
      .post("/api/v1/jobs/pawn-inactivity-review/run")
      .set("X-Scheduler-Secret", DEV_SECRET)
      .set("X-Demo-Token", session.token)
      .send({ asOfDate: "2026-11-22" });
    expect(runRes.status).toBe(200);
    expect(runRes.body.data.success).toBe(true);
  });
});
