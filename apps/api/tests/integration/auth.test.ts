import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

import { createApp } from "../../src/app.js";
import { authRepository } from "../../src/modules/auth/auth.repository.js";

describe("Backend Authentication & Tenancy API", () => {
  const app = createApp();

  beforeEach(() => {
    authRepository.resetMemoryStore();
  });

  describe("GET /api/v1/auth/me", () => {
    it("should return 401 when request is unauthenticated", async () => {
      const res = await request(app).get("/api/v1/auth/me");

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty("success", false);
      expect(res.body.error.code).toBe("UNAUTHORIZED");
    });

    it("should idempotently provision user on first login and return needsOnboarding=true", async () => {
      const res = await request(app)
        .get("/api/v1/auth/me")
        .set("x-test-clerk-user-id", "user_clerk_101")
        .set("x-test-email", "owner@chennaipawn.com")
        .set("x-test-first-name", "Sundaram")
        .set("x-test-last-name", "R");

      expect(res.status).toBe(200);
      expect(res.body.status).toBe("success");
      expect(res.body.data.user.clerkUserId).toBe("user_clerk_101");
      expect(res.body.data.user.email).toBe("owner@chennaipawn.com");
      expect(res.body.data.user.role).toBe("shop_owner");
      expect(res.body.data.shops).toEqual([]);
      expect(res.body.data.needsOnboarding).toBe(true);
    });
  });

  describe("POST /api/v1/auth/sync", () => {
    it("should reject sync requests if client tries to sync another identity", async () => {
      const res = await request(app)
        .post("/api/v1/auth/sync")
        .set("x-test-clerk-user-id", "user_clerk_101")
        .send({
          clerkUserId: "user_clerk_999_spoofed",
          email: "spoof@example.com",
        });

      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe("FORBIDDEN");
    });

    it("should synchronize user profile successfully", async () => {
      const res = await request(app)
        .post("/api/v1/auth/sync")
        .set("x-test-clerk-user-id", "user_clerk_101")
        .send({
          clerkUserId: "user_clerk_101",
          email: "owner.sundaram@chennaipawn.com",
          firstName: "R.",
          lastName: "Sundaram",
        });

      expect(res.status).toBe(200);
      expect(res.body.data.user.email).toBe("owner.sundaram@chennaipawn.com");
      expect(res.body.data.user.firstName).toBe("R.");
      expect(res.body.data.user.lastName).toBe("Sundaram");
    });
  });

  describe("Shop Creation & Multi-Tenancy Isolation", () => {
    it("should allow an authenticated owner to create a shop and establish owner membership", async () => {
      // 1. Initial auth
      await request(app)
        .get("/api/v1/auth/me")
        .set("x-test-clerk-user-id", "user_owner_1")
        .set("x-test-email", "owner1@example.com");

      // 2. Create shop
      const shopRes = await request(app)
        .post("/api/v1/auth/shops")
        .set("x-test-clerk-user-id", "user_owner_1")
        .send({
          name: "Sri Lakshmi Jewellers & Pawn",
          code: "SLJ",
        });

      expect(shopRes.status).toBe(201);
      expect(shopRes.body.data).toHaveProperty("shopId");
      expect(shopRes.body.data).toHaveProperty("membershipId");

      const shopId = shopRes.body.data.shopId;

      // 3. /me now shows the shop and needsOnboarding=false
      const meRes = await request(app)
        .get("/api/v1/auth/me")
        .set("x-test-clerk-user-id", "user_owner_1");

      expect(meRes.body.data.needsOnboarding).toBe(false);
      expect(meRes.body.data.shops).toHaveLength(1);
      expect(meRes.body.data.shops[0].shopId).toBe(shopId);
      expect(meRes.body.data.shops[0].role).toBe("owner");
      expect(meRes.body.data.shops[0].isOwner).toBe(true);

      // 4. Another user (user_stranger) tries to access this shop's invitation endpoint -> 403 Forbidden
      const unauthorizedInviteRes = await request(app)
        .post(`/api/v1/auth/shops/${shopId}/invitations`)
        .set("x-test-clerk-user-id", "user_stranger")
        .send({
          email: "hacker@example.com",
          role: "cashier",
        });

      expect(unauthorizedInviteRes.status).toBe(403);
      expect(unauthorizedInviteRes.body.error.code).toBe("FORBIDDEN");
    });
  });

  describe("Employee Invitation Lifecycle", () => {
    it("should allow owner to issue an invitation, public to query it, and employee to accept it", async () => {
      // 1. Setup owner & shop
      await request(app)
        .get("/api/v1/auth/me")
        .set("x-test-clerk-user-id", "user_owner_1")
        .set("x-test-email", "owner1@example.com");

      const shopRes = await request(app)
        .post("/api/v1/auth/shops")
        .set("x-test-clerk-user-id", "user_owner_1")
        .send({ name: "Bazaar Gold Loan" });

      const shopId = shopRes.body.data.shopId;

      // 2. Owner invites cashier
      const inviteRes = await request(app)
        .post(`/api/v1/auth/shops/${shopId}/invitations`)
        .set("x-test-clerk-user-id", "user_owner_1")
        .send({
          email: "cashier.ramesh@example.com",
          role: "cashier",
        });

      expect(inviteRes.status).toBe(201);
      const token = inviteRes.body.data.token;
      expect(token).toBeDefined();

      // 3. Public checks invitation status
      const validateRes = await request(app).get(`/api/v1/invitations/${token}`);
      expect(validateRes.status).toBe(200);
      expect(validateRes.body.data.email).toBe("cashier.ramesh@example.com");
      expect(validateRes.body.data.shopName).toBe("Bazaar Gold Loan");
      expect(validateRes.body.data.role).toBe("cashier");
      expect(validateRes.body.data.isValid).toBe(true);

      const differentAccount = await request(app)
        .post("/api/v1/invitations/" + token + "/accept")
        .set("x-test-clerk-user-id", "different_verified_account")
        .set("x-test-email", "different@example.com");
      expect(differentAccount.status).toBe(403);

      // 4. Employee logs in and accepts the invitation
      const acceptRes = await request(app)
        .post(`/api/v1/invitations/${token}/accept`)
        .set("x-test-clerk-user-id", "user_employee_ramesh")
        .set("x-test-email", "cashier.ramesh@example.com");

      expect(acceptRes.status).toBe(200);
      expect(acceptRes.body.data.success).toBe(true);
      expect(acceptRes.body.data.shopId).toBe(shopId);
      expect(acceptRes.body.data.role).toBe("cashier");

      // 5. Employee now has access to this shop
      const employeeMeRes = await request(app)
        .get("/api/v1/auth/me")
        .set("x-test-clerk-user-id", "user_employee_ramesh");

      expect(employeeMeRes.body.data.shops).toHaveLength(1);
      expect(employeeMeRes.body.data.shops[0].role).toBe("cashier");
      expect(employeeMeRes.body.data.shops[0].isOwner).toBe(false);

      // 6. Trying to accept again fails
      const reAcceptRes = await request(app)
        .post(`/api/v1/invitations/${token}/accept`)
        .set("x-test-clerk-user-id", "user_employee_ramesh");

      expect(reAcceptRes.status).toBe(400);
    });
  });
});
