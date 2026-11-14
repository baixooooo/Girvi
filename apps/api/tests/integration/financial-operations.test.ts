import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

import { createApp } from "../../src/app.js";
import { authRepository } from "../../src/modules/auth/auth.repository.js";
import { demoService } from "../../src/modules/demo/demo.service.js";

const app = createApp();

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

describe("Core Financial Operations Integration Tests", () => {
  it("executes the full pawn lifecycle: draft -> issue -> quote -> repayment -> settle -> release", async () => {
    const session = await createDemoSession();

    // 1. Create Customer
    const customerRes = await request(app)
      .post(`${session.base}/customers`)
      .set("x-demo-token", session.token)
      .send({
        name: "Ramesh Kumar",
        phone: "+91 98401 23456",
        city: "Chennai",
        state: "Tamil Nadu",
      });
    expect(customerRes.status).toBe(201);
    const customerId = customerRes.body.data.id;

    // 2. Create Pawn Draft
    const draftRes = await request(app)
      .post(`${session.base}/pawns`)
      .set("x-demo-token", session.token)
      .send({
        customerId,
        reference: "TKT-2026-001",
        principalPaise: "1000000", // ₹10,000.00
        rate: "2.0",
        ratePeriod: "monthly",
        pledgeDate: "2026-01-01",
        items: [
          {
            description: "22K Gold Chain",
            category: "chain",
            metal: "gold",
            purity: "22K",
            grossWeight: "16.500",
            appraisedValuePaise: "1200000",
          },
        ],
      });
    expect(draftRes.status).toBe(201);
    const draftId = draftRes.body.data.id;
    expect(draftRes.body.data.status).toBe("draft");

    // 3. Issue Loan
    const issueRes = await request(app)
      .post(`${session.base}/pawns/${draftId}/issue`)
      .set("x-demo-token", session.token)
      .set("Idempotency-Key", "idemp-issue-001")
      .send({
        maturityDate: "2026-12-31",
        notes: "Verified physical gold purity.",
      });
    expect(issueRes.status).toBe(201);
    const loan = issueRes.body.data;
    expect(loan.ticketReference).toBe("TKT-2026-001");
    expect(loan.outstandingPrincipalPaise).toBe("1000000");
    expect(loan.status).toBe("active");

    // 4. Duplicate Issue Attempt is Rejected
    const duplicateIssue = await request(app)
      .post(`${session.base}/pawns/${draftId}/issue`)
      .set("x-demo-token", session.token)
      .send({ maturityDate: "2026-12-31" });
    expect(duplicateIssue.status).toBe(409);

    // 5. Query Loan Quote as of Day 40
    const quoteRes = await request(app)
      .get(`${session.base}/loans/${loan.id}/quote`)
      .query({ asOfDate: "2026-02-10" }) // 40 days later -> 2 billing periods
      .set("x-demo-token", session.token);
    expect(quoteRes.status).toBe(200);
    const quote = quoteRes.body.data;
    expect(quote.totalStartedPeriods).toBe(2);
    expect(quote.outstandingInterestDuePaise).toBe("40000"); // ₹400 interest
    expect(quote.totalPayablePaise).toBe("1040000"); // ₹10,400 total

    // 6. Record Repayment of ₹3,000 (Clears ₹400 interest + ₹2,600 principal)
    const paymentRes = await request(app)
      .post(`${session.base}/payments`)
      .set("x-demo-token", session.token)
      .set("Idempotency-Key", "idemp-pay-001")
      .send({
        loanId: loan.id,
        amountPaise: "300000",
        paymentMethod: "cash",
        paymentDate: "2026-02-10",
        transactionReference: "CASH-REC-001",
        notes: "Partial repayment",
      });
    expect(paymentRes.status).toBe(201);

    // Check loan balance decreased
    const loanAfterPay = await request(app)
      .get(`${session.base}/loans/${loan.id}`)
      .set("x-demo-token", session.token);
    expect(loanAfterPay.status).toBe(200);
    expect(loanAfterPay.body.data.outstandingPrincipalPaise).toBe("740000"); // ₹7,400 remaining

    // 7. Settlement Attempt While Balance Remains Must Be Rejected
    const prematureSettle = await request(app)
      .post(`${session.base}/loans/${loan.id}/settle`)
      .set("x-demo-token", session.token)
      .send({ notes: "Attempt early settle" });
    expect(prematureSettle.status).toBe(422);

    // 8. Collateral Release Prior to Settlement Must Be Rejected
    const prematureRelease = await request(app)
      .post(`${session.base}/loans/${loan.id}/release-collateral`)
      .set("x-demo-token", session.token)
      .send({
        itemIds: [draftId],
        acknowledgmentConfirmed: true,
      });
    expect(prematureRelease.status).toBe(422);

    // 9. Fully Repay Remaining Balance
    const fullRepayRes = await request(app)
      .post(`${session.base}/payments`)
      .set("x-demo-token", session.token)
      .send({
        loanId: loan.id,
        amountPaise: "740000",
        paymentMethod: "cash",
        paymentDate: "2026-02-10",
      });
    expect(fullRepayRes.status).toBe(201);

    // 10. Settlement Now Succeeds
    const validSettle = await request(app)
      .post(`${session.base}/loans/${loan.id}/settle`)
      .set("x-demo-token", session.token)
      .send({ notes: "Loan settled in full" });
    expect(validSettle.status).toBe(200);
    expect(validSettle.body.data.status).toBe("settled");

    // 11. Collateral Release Now Succeeds
    const validRelease = await request(app)
      .post(`${session.base}/loans/${loan.id}/release-collateral`)
      .set("x-demo-token", session.token)
      .send({
        itemIds: [draftId],
        acknowledgmentConfirmed: true,
      });
    expect(validRelease.status).toBe(200);
    expect(validRelease.body.data.success).toBe(true);
  });

  it("enforces tenant boundary isolation across shops", async () => {
    const shop1 = await createDemoSession();
    const shop2 = await createDemoSession();

    const customerRes = await request(app)
      .post(`${shop1.base}/customers`)
      .set("x-demo-token", shop1.token)
      .send({ name: "Shop1 Customer", phone: "+91 99999 11111" });
    const custId = customerRes.body.data.id;

    // Shop 2 cannot read Shop 1's customer
    const forbiddenRead = await request(app)
      .get(`${shop1.base}/customers/${custId}`)
      .set("x-demo-token", shop2.token);
    expect(forbiddenRead.status).toBe(403);
  });

  it("handles idempotency: cached replays, conflict on payload change, and retry after failure", async () => {
    const session = await createDemoSession();

    const customerRes = await request(app)
      .post(`${session.base}/customers`)
      .set("x-demo-token", session.token)
      .send({ name: "Idempotency Tester", phone: "+91 98888 77777" });
    const customerId = customerRes.body.data.id;

    const draftRes = await request(app)
      .post(`${session.base}/pawns`)
      .set("x-demo-token", session.token)
      .send({
        customerId,
        reference: "TKT-IDEMP-001",
        principalPaise: "1000000",
        rate: "2.0",
        ratePeriod: "monthly",
        pledgeDate: "2026-01-01",
        items: [{ description: "Gold Ring", category: "ring", metal: "gold" }],
      });
    const draftId = draftRes.body.data.id;

    // 1. Issue with idempotency key
    const issue1 = await request(app)
      .post(`${session.base}/pawns/${draftId}/issue`)
      .set("x-demo-token", session.token)
      .set("Idempotency-Key", "key-issue-123")
      .send({ maturityDate: "2026-12-31" });
    expect(issue1.status).toBe(201);
    const loanId = issue1.body.data.id;

    // 2. Replay issue with exact same key -> returns identical cached response
    const issueReplay = await request(app)
      .post(`${session.base}/pawns/${draftId}/issue`)
      .set("x-demo-token", session.token)
      .set("Idempotency-Key", "key-issue-123")
      .send({ maturityDate: "2026-12-31" });
    expect(issueReplay.status).toBe(201);
    expect(issueReplay.body.data.id).toBe(loanId);

    // 3. Replay with same key but DIFFERENT payload -> 409 Conflict
    const issueConflict = await request(app)
      .post(`${session.base}/pawns/${draftId}/issue`)
      .set("x-demo-token", session.token)
      .set("Idempotency-Key", "key-issue-123")
      .send({ maturityDate: "2027-06-30" }); // Changed date!
    expect(issueConflict.status).toBe(409);

    // 4. Overpayment payment fails (422) with an idempotency key
    const failedPayment = await request(app)
      .post(`${session.base}/payments`)
      .set("x-demo-token", session.token)
      .set("Idempotency-Key", "key-pay-fail-and-retry")
      .send({
        loanId,
        amountPaise: "999999999", // Way over total due
        paymentMethod: "cash",
        paymentDate: "2026-01-31",
      });
    expect(failedPayment.status).toBe(422);

    // 5. Subsequent valid payment reusing the key succeeds (unblocked because previous failed)
    const validRetry = await request(app)
      .post(`${session.base}/payments`)
      .set("x-demo-token", session.token)
      .set("Idempotency-Key", "key-pay-fail-and-retry")
      .send({
        loanId,
        amountPaise: "20000", // ₹200 (exact interest for Period 1)
        paymentMethod: "cash",
        paymentDate: "2026-01-31",
      });
    expect(validRetry.status).toBe(201);
    expect(validRetry.body.data.amountPaise).toBe("20000");

    // 6. Replaying the successful payment with the same key returns cached response without double-deducting
    const paymentReplay = await request(app)
      .post(`${session.base}/payments`)
      .set("x-demo-token", session.token)
      .set("Idempotency-Key", "key-pay-fail-and-retry")
      .send({
        loanId,
        amountPaise: "20000",
        paymentMethod: "cash",
        paymentDate: "2026-01-31",
      });
    expect(paymentReplay.status).toBe(201);
    expect(paymentReplay.body.data.id).toBe(validRetry.body.data.id);
  });
});
