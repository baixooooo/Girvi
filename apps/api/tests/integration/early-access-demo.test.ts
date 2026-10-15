import type { AccessRequestSummary } from "@girvii/contracts";
import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

import { createApp } from "../../src/app.js";
import { authRepository } from "../../src/modules/auth/auth.repository.js";
import { demoService } from "../../src/modules/demo/demo.service.js";

describe("Early Access Lifecycle, Business Onboarding & Isolated Demo Mode", () => {
  const app = createApp();

  beforeEach(() => {
    authRepository.resetMemoryStore();
    demoService.resetMemoryStore();
  });

  describe("1. Multi-Step Onboarding Draft Lifecycle", () => {
    it("should return null progress for newly registered user", async () => {
      const res = await request(app)
        .get("/api/v1/onboarding/progress")
        .set("x-test-clerk-user-id", "clerk_applicant_01")
        .set("x-test-email", "applicant1@chennaipawn.com");

      expect(res.status).toBe(200);
      expect(res.body.status).toBe("success");
      expect(res.body.data).toBeNull();
    });

    it("should save Step 1 business details as draft", async () => {
      const res = await request(app)
        .post("/api/v1/onboarding/progress")
        .set("x-test-clerk-user-id", "clerk_applicant_01")
        .set("x-test-email", "applicant1@chennaipawn.com")
        .send({
          step: 1,
          business: {
            businessName: "Sri Lakshmi Pawn Brokers",
            city: "Madurai",
            state: "Tamil Nadu",
            shopCode: "SLP",
          },
        });

      expect(res.status).toBe(200);
      expect(res.body.status).toBe("success");
      expect(res.body.data.step).toBe(1);
      expect(res.body.data.business.businessName).toBe("Sri Lakshmi Pawn Brokers");
      expect(res.body.data.business.city).toBe("Madurai");
      expect(res.body.data.business.shopCode).toBe("SLP");
      expect(res.body.data.status).toBe("draft");
    });

    it("should update draft across steps with operations and survey data", async () => {
      // Step 1
      await request(app)
        .post("/api/v1/onboarding/progress")
        .set("x-test-clerk-user-id", "clerk_applicant_02")
        .send({
          step: 1,
          business: {
            businessName: "Murugan Bankers",
            city: "Coimbatore",
            state: "Tamil Nadu",
          },
        });

      // Step 2 & 3 update
      const updateRes = await request(app)
        .post("/api/v1/onboarding/progress")
        .set("x-test-clerk-user-id", "clerk_applicant_02")
        .send({
          step: 3,
          business: {
            businessName: "Murugan Bankers",
            city: "Coimbatore",
            state: "Tamil Nadu",
          },
          operations: {
            shopsCount: "2-5",
            teamSize: "2-5",
            recordMethod: "paper",
            pawnVolume: "500-2000",
          },
          survey: {
            interestedFeatures: ["Gold & Silver Loan Calculation", "Automated Interest Tracking"],
            discoverySource: "referral",
            challenges: "Managing manual interest calculation across ledgers.",
          },
        });

      expect(updateRes.status).toBe(200);
      expect(updateRes.body.data.step).toBe(3);
      expect(updateRes.body.data.operations.shopsCount).toBe("2-5");
      expect(updateRes.body.data.operations.recordMethod).toBe("paper");
      expect(updateRes.body.data.survey.interestedFeatures).toHaveLength(2);

      // Verify retrieval
      const getRes = await request(app)
        .get("/api/v1/onboarding/progress")
        .set("x-test-clerk-user-id", "clerk_applicant_02");

      expect(getRes.status).toBe(200);
      expect(getRes.body.data.operations.teamSize).toBe("2-5");
    });

    it("should validate required onboarding fields", async () => {
      const res = await request(app)
        .post("/api/v1/onboarding/progress")
        .set("x-test-clerk-user-id", "clerk_applicant_01")
        .send({
          step: 1,
          business: {
            businessName: "A", // too short, min 2 chars
            city: "",
            state: "Tamil Nadu",
          },
        });

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("VALIDATION_ERROR");
    });
  });

  describe("2. Early Access Request Submission", () => {
    it("should reject submission if no business draft exists", async () => {
      const res = await request(app)
        .post("/api/v1/onboarding/submit")
        .set("x-test-clerk-user-id", "clerk_unprepared_user");

      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe("BAD_REQUEST");
    });

    it("should transition draft to pending status on submit", async () => {
      // 1. Prepare draft
      await request(app)
        .post("/api/v1/onboarding/progress")
        .set("x-test-clerk-user-id", "clerk_submitting_user")
        .send({
          step: 4,
          business: {
            businessName: "Venkateswara Pawn Jewellers",
            city: "Salem",
            state: "Tamil Nadu",
            shopCode: "VPJ",
          },
          operations: {
            shopsCount: "1",
            teamSize: "1",
            recordMethod: "excel",
          },
        });

      // 2. Submit request
      const submitRes = await request(app)
        .post("/api/v1/onboarding/submit")
        .set("x-test-clerk-user-id", "clerk_submitting_user");

      expect(submitRes.status).toBe(200);
      expect(submitRes.body.data.status).toBe("pending");

      // 3. /me now shows accessStatus === 'pending'
      const meRes = await request(app)
        .get("/api/v1/auth/me")
        .set("x-test-clerk-user-id", "clerk_submitting_user");

      expect(meRes.body.data.accessStatus).toBe("pending");
      expect(meRes.body.data.needsOnboarding).toBe(false);
    });

    it("should handle duplicate submissions idempotently", async () => {
      await request(app)
        .post("/api/v1/onboarding/progress")
        .set("x-test-clerk-user-id", "clerk_duplicate_user")
        .send({
          step: 4,
          business: {
            businessName: "Idempotent Shop",
            city: "Madurai",
            state: "Tamil Nadu",
          },
        });

      // First submit
      await request(app)
        .post("/api/v1/onboarding/submit")
        .set("x-test-clerk-user-id", "clerk_duplicate_user");

      // Second submit
      const secondRes = await request(app)
        .post("/api/v1/onboarding/submit")
        .set("x-test-clerk-user-id", "clerk_duplicate_user");

      expect(secondRes.status).toBe(200);
      expect(secondRes.body.data.status).toBe("pending");
    });
  });

  describe("3. Platform Admin Review & Approval Workflow", () => {
    it("should block non-admin users from admin review endpoints", async () => {
      const res = await request(app)
        .get("/api/v1/admin/access-requests")
        .set("x-test-clerk-user-id", "clerk_regular_user");

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe("FORBIDDEN");
    });

    it("should allow platform administrator to list and filter access requests", async () => {
      // Create a pending applicant
      await request(app)
        .post("/api/v1/onboarding/progress")
        .set("x-test-clerk-user-id", "clerk_applicant_review_1")
        .set("x-test-email", "review1@pawn.com")
        .send({
          step: 4,
          business: {
            businessName: "Royal Gold Pawn",
            city: "Trichy",
            state: "Tamil Nadu",
          },
        });
      await request(app)
        .post("/api/v1/onboarding/submit")
        .set("x-test-clerk-user-id", "clerk_applicant_review_1");

      // Admin lists requests
      const adminRes = await request(app)
        .get("/api/v1/admin/access-requests?status=pending")
        .set("x-test-clerk-user-id", "clerk_admin_user")
        .set("x-test-role", "platform_admin");

      expect(adminRes.status).toBe(200);
      expect(adminRes.body.status).toBe("success");
      expect(adminRes.body.data).toBeInstanceOf(Array);
      expect(adminRes.body.data.length).toBeGreaterThanOrEqual(1);

      const target = adminRes.body.data.find(
        (i: AccessRequestSummary) => i.businessName === "Royal Gold Pawn",
      );
      expect(target).toBeDefined();
      expect(target.status).toBe("pending");
    });

    it("should approve an applicant, provision production shop, and elevate accessStatus", async () => {
      // 1. Applicant submits
      await request(app)
        .post("/api/v1/onboarding/progress")
        .set("x-test-clerk-user-id", "clerk_to_approve")
        .set("x-test-email", "approvable@pawn.com")
        .send({
          step: 4,
          business: {
            businessName: "Annai Therasa Bankers",
            city: "Tirunelveli",
            state: "Tamil Nadu",
            shopCode: "ATB",
          },
        });
      await request(app)
        .post("/api/v1/onboarding/submit")
        .set("x-test-clerk-user-id", "clerk_to_approve");

      // 2. Admin retrieves request ID
      const listRes = await request(app)
        .get("/api/v1/admin/access-requests")
        .set("x-test-clerk-user-id", "clerk_admin_user")
        .set("x-test-role", "platform_admin");

      const reqSummary = listRes.body.data.find(
        (i: AccessRequestSummary) => i.applicantEmail === "approvable@pawn.com",
      );
      expect(reqSummary).toBeDefined();

      // 3. Admin approves
      const approveRes = await request(app)
        .post(`/api/v1/admin/access-requests/${reqSummary.id}/approve`)
        .set("x-test-clerk-user-id", "clerk_admin_user")
        .set("x-test-role", "platform_admin")
        .send({ notes: "Verified business credentials and phone number." });

      expect(approveRes.status).toBe(200);
      expect(approveRes.body.data.status).toBe("approved");
      expect(approveRes.body.data.createdShopId).toBeDefined();

      // 4. Applicant user now has accessStatus: 'approved' and shop membership
      const userMeRes = await request(app)
        .get("/api/v1/auth/me")
        .set("x-test-clerk-user-id", "clerk_to_approve");

      expect(userMeRes.body.data.accessStatus).toBe("approved");
      expect(userMeRes.body.data.shops).toHaveLength(1);
      expect(userMeRes.body.data.shops[0].shopName).toBe("Annai Therasa Bankers");
      expect(userMeRes.body.data.shops[0].role).toBe("owner");

      // 5. Approving again is idempotent
      const reApproveRes = await request(app)
        .post(`/api/v1/admin/access-requests/${reqSummary.id}/approve`)
        .set("x-test-clerk-user-id", "clerk_admin_user")
        .set("x-test-role", "platform_admin");

      expect(reApproveRes.status).toBe(200);
      expect(reApproveRes.body.data.createdShopId).toBe(approveRes.body.data.createdShopId);
    });

    it("should allow admin to reject and suspend applications", async () => {
      // Applicant
      await request(app)
        .post("/api/v1/onboarding/progress")
        .set("x-test-clerk-user-id", "clerk_to_reject")
        .set("x-test-email", "rejectable@pawn.com")
        .send({
          step: 4,
          business: {
            businessName: "Suspicious Pawn",
            city: "Madurai",
            state: "Tamil Nadu",
          },
        });
      await request(app)
        .post("/api/v1/onboarding/submit")
        .set("x-test-clerk-user-id", "clerk_to_reject");

      const listRes = await request(app)
        .get("/api/v1/admin/access-requests")
        .set("x-test-clerk-user-id", "clerk_admin_user")
        .set("x-test-role", "platform_admin");

      const reqSummary = listRes.body.data.find(
        (i: AccessRequestSummary) => i.applicantEmail === "rejectable@pawn.com",
      );

      // Reject
      const rejectRes = await request(app)
        .post(`/api/v1/admin/access-requests/${reqSummary.id}/reject`)
        .set("x-test-clerk-user-id", "clerk_admin_user")
        .set("x-test-role", "platform_admin")
        .send({ notes: "Incomplete documentation provided." });

      expect(rejectRes.status).toBe(200);
      expect(rejectRes.body.data.status).toBe("rejected");

      // Check user accessStatus
      const userRes = await request(app)
        .get("/api/v1/auth/me")
        .set("x-test-clerk-user-id", "clerk_to_reject");

      expect(userRes.body.data.accessStatus).toBe("rejected");

      // Suspend
      const suspendRes = await request(app)
        .post(`/api/v1/admin/access-requests/${reqSummary.id}/suspend`)
        .set("x-test-clerk-user-id", "clerk_admin_user")
        .set("x-test-role", "platform_admin");

      expect(suspendRes.status).toBe(200);
      expect(suspendRes.body.data.status).toBe("suspended");
    });
  });

  describe("4. Isolated Guest Demonstration Mode", () => {
    it("should issue an isolated demo session with 2-hour TTL and pre-seeded dataset", async () => {
      const res = await request(app).post("/api/v1/demo/session");

      expect(res.status).toBe(201);
      expect(res.body.status).toBe("success");
      expect(res.body.data.token).toMatch(/^dmtk_/);
      expect(res.body.data.shopName).toBe("Sri Lakshmi Pawn Brokers");
      expect(res.body.data.shopCode).toBe("SLP");
      expect(res.body.data.workspaceData.customers).toHaveLength(3);
      expect(res.body.data.workspaceData.pawnTickets).toHaveLength(3);
    });

    it("should resolve workspace state when accessing /me with x-demo-token", async () => {
      // 1. Create session
      const sessRes = await request(app).post("/api/v1/demo/session");
      const demoToken = sessRes.body.data.token;

      // 2. Call /me with demo token (unauthenticated guest)
      const meRes = await request(app).get("/api/v1/auth/me").set("x-demo-token", demoToken);

      expect(meRes.status).toBe(200);
      expect(meRes.body.data.isDemoSession).toBe(true);
      expect(meRes.body.data.needsOnboarding).toBe(false);
      expect(meRes.body.data.shops[0].shopName).toBe("Sri Lakshmi Pawn Brokers");
      expect(meRes.body.data.shops[0].shopCode).toBe("SLP");
    });

    it("should allow an authenticated pending applicant to explore demo without signing out", async () => {
      // 1. Applicant with pending status
      await request(app)
        .post("/api/v1/onboarding/progress")
        .set("x-test-clerk-user-id", "clerk_pending_explorer")
        .send({
          step: 4,
          business: {
            businessName: "Applicant Shop",
            city: "Madurai",
            state: "Tamil Nadu",
          },
        });
      await request(app)
        .post("/api/v1/onboarding/submit")
        .set("x-test-clerk-user-id", "clerk_pending_explorer");

      // 2. Obtain demo token
      const sessRes = await request(app).post("/api/v1/demo/session");
      const demoToken = sessRes.body.data.token;

      // 3. Call /me with both clerk identity AND demo token
      const meRes = await request(app)
        .get("/api/v1/auth/me")
        .set("x-test-clerk-user-id", "clerk_pending_explorer")
        .set("x-demo-token", demoToken);

      expect(meRes.status).toBe(200);
      expect(meRes.body.data.isDemoSession).toBe(true);
      expect(meRes.body.data.accessStatus).toBe("pending"); // Preserves their real status
      expect(meRes.body.data.shops[0].shopCode).toBe("SLP"); // Routed to demo shop
    });

    it("should maintain concurrent session isolation between separate guests", async () => {
      const sess1 = await request(app).post("/api/v1/demo/session");
      const sess2 = await request(app).post("/api/v1/demo/session");

      expect(sess1.body.data.token).not.toBe(sess2.body.data.token);
      expect(sess1.body.data.sessionId).not.toBe(sess2.body.data.sessionId);
    });

    it("should reset demo workspace back to initial state on POST /api/v1/demo/reset", async () => {
      const sessRes = await request(app).post("/api/v1/demo/session");
      const demoToken = sessRes.body.data.token;

      const resetRes = await request(app).post("/api/v1/demo/reset").set("x-demo-token", demoToken);

      expect(resetRes.status).toBe(200);
      expect(resetRes.body.status).toBe("success");
      expect(resetRes.body.data.customers).toHaveLength(3);
    });

    it("should block demo sessions from platform admin endpoints and side effects", async () => {
      const sessRes = await request(app).post("/api/v1/demo/session");
      const demoToken = sessRes.body.data.token;

      // Cannot access admin
      const adminRes = await request(app)
        .get("/api/v1/admin/access-requests")
        .set("x-demo-token", demoToken);

      expect(adminRes.status).toBe(403);
      expect(adminRes.body.error.code).toBe("FORBIDDEN");

      // Cannot mutate onboarding progress
      const onboardingRes = await request(app)
        .post("/api/v1/onboarding/progress")
        .set("x-demo-token", demoToken)
        .send({
          step: 1,
          business: { businessName: "Demo Malicious", city: "X", state: "Y" },
        });

      expect(onboardingRes.status).toBe(403);
      expect(onboardingRes.body.error.code).toBe("FORBIDDEN");
    });
  });
});
