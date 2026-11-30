import type { Request, Response } from "express";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ForbiddenError, UnauthorizedError } from "../../src/common/errors/app-error.js";
import { env } from "../../src/config/env.js";
import {
  authMiddleware,
  requireAuth,
  requirePlatformAdmin,
  requireShopMember,
  resolveUser,
} from "../../src/middleware/auth.js";
import { adminController } from "../../src/modules/admin/admin.controller.js";
import { authController } from "../../src/modules/auth/auth.controller.js";
import { authRepository } from "../../src/modules/auth/auth.repository.js";
import { demoService } from "../../src/modules/demo/demo.service.js";

// Mock getDatabase for pure offline unit tests
vi.mock("../../src/infrastructure/database.js", () => ({
  getDatabase: () => null,
}));

describe("Authentication & Onboarding Stabilization Unit Tests", () => {
  beforeEach(() => {
    authRepository.resetMemoryStore();
    demoService.resetMemoryStore();
  });

  describe("1. Real-User Persistence & Idempotency", () => {
    it("provisions a user idempotently across concurrent invocations", async () => {
      const clerkUserId = "user_concurrent_test_123";
      const email = "owner_test@example.com";

      const [user1, user2] = await Promise.all([
        authRepository.upsertUser({
          clerkUserId,
          email,
          firstName: "Ramesh",
          lastName: "Kumar",
        }),
        authRepository.upsertUser({
          clerkUserId,
          email,
          firstName: "Ramesh",
          lastName: "Kumar",
        }),
      ]);

      expect(user1.id).toBeDefined();
      expect(user2.id).toBe(user1.id);
      expect(user1.email).toBe(email);
      expect(user1.accessStatus).toBe("draft");
    });

    it("prevents profile sync from downgrading or overwriting privileged roles and approved status", async () => {
      const clerkUserId = "user_privileged_admin_123";
      const original = await authRepository.upsertUser({
        clerkUserId,
        email: "admin@girvii.com",
        firstName: "System",
        lastName: "Administrator",
        role: "platform_admin",
        accessStatus: "approved",
      });

      expect(original.role).toBe("platform_admin");
      expect(original.accessStatus).toBe("approved");

      // Attacker or normal sync attempt omitting role/accessStatus
      const synced = await authRepository.upsertUser({
        clerkUserId,
        email: "admin@girvii.com",
        firstName: "System Updated",
      });

      expect(synced.id).toBe(original.id);
      expect(synced.role).toBe("platform_admin");
      expect(synced.accessStatus).toBe("approved");
      expect(synced.firstName).toBe("System Updated");
    });

    it("handles duplicate onboarding submissions safely and idempotently", async () => {
      const user = await authRepository.upsertUser({
        clerkUserId: "user_submitter_1",
        email: "jeweller@example.com",
      });

      await authRepository.saveOnboardingProgress(user.id, {
        step: 3,
        business: {
          businessName: "Sri Murugan Jewellers",
          city: "Coimbatore",
          state: "Tamil Nadu",
        },
      });

      const firstSubmit = await authRepository.submitAccessRequest(user.id);
      expect(firstSubmit.status).toBe("pending");

      // Duplicate submission
      const duplicateSubmit = await authRepository.submitAccessRequest(user.id);
      expect(duplicateSubmit.status).toBe("pending");
      expect(duplicateSubmit.id).toBe(firstSubmit.id);
    });
  });

  describe("2. Mixed Demo & Live Authentication Isolation", () => {
    it("strictly isolates demo sessions to the demo sandbox even if live Bearer credentials accompany the request", async () => {
      const demo = await demoService.createSession();

      const req = {
        headers: {
          "x-demo-token": demo.token,
          authorization: "Bearer mock_token_live_user_456",
        },
        query: {},
      } as unknown as Request;

      let authNextCalled = false;
      await authMiddleware(req, {} as Response, () => {
        authNextCalled = true;
      });

      expect(authNextCalled).toBe(true);
      expect(req.isDemo).toBe(true);
      expect(req.demoSession?.shopId).toBe(demo.shopId);

      // Now resolve user in demo context
      let resolveNextCalled = false;
      await resolveUser(req, {} as Response, () => {
        resolveNextCalled = true;
      });

      expect(resolveNextCalled).toBe(true);
      // User must be isolated demo identity
      expect(req.user?.id).toBe(`user_${demo.sessionId}`);
      expect(req.userShops?.[0]?.shopId).toBe(demo.shopId);
      expect(req.userShops?.[0]?.isOwner).toBe(true);
    });

    it("prevents demo sessions from accessing unauthorized live shops", async () => {
      const demo = await demoService.createSession();

      const req = {
        isDemo: true,
        demoSession: {
          shopId: demo.shopId,
        },
        params: {
          shopId: "shop_production_tenant_999", // Target a different shop
        },
        headers: {},
        userShops: [
          {
            shopId: demo.shopId,
            role: "owner",
            permissions: ["*"],
          },
        ],
      } as unknown as Request;

      const guard = requireShopMember("shopId");
      let nextError: unknown = null;

      guard(req, {} as Response, (err) => {
        nextError = err;
      });

      expect(nextError).toBeInstanceOf(ForbiddenError);
      expect((nextError as ForbiddenError).message).toContain(
        "Demo sessions can only access their assigned demo shop",
      );
    });

    it("blocks guest demo sessions from administrative operations", async () => {
      const req = {
        isDemo: true,
        user: {
          id: "guest_visitor",
          role: "platform_admin", // Even if claimed
        },
      } as unknown as Request;

      let nextError: unknown = null;
      requirePlatformAdmin(req, {} as Response, (err) => {
        nextError = err;
      });

      expect(nextError).toBeInstanceOf(ForbiddenError);
      expect((nextError as ForbiddenError).message).toContain(
        "Guest demo sessions cannot access administrative operations",
      );
    });
  });

  describe("3. Unauthenticated Rejection & Guard Defense", () => {
    it("rejects unauthenticated requests on requireAuth with a clean 401 error", () => {
      const req = { auth: { userId: null } } as unknown as Request;
      let nextError: unknown = null;

      requireAuth(req, {} as Response, (err) => {
        nextError = err;
      });

      expect(nextError).toBeInstanceOf(UnauthorizedError);
      expect((nextError as UnauthorizedError).statusCode).toBe(401);
    });

    it("rejects unauthorized cross-account user synchronization", async () => {
      const req = {
        auth: { userId: "user_authentic_123" },
        body: {
          clerkUserId: "user_victim_999", // Attempting to sync victim's account
          email: "victim@example.com",
        },
      } as unknown as Request;

      let nextError: unknown = null;
      await authController.syncUser(req, {} as Response, (err) => {
        nextError = err;
      });

      expect(nextError).toBeInstanceOf(ForbiddenError);
      expect((nextError as ForbiddenError).message).toContain(
        "Cannot synchronize identity for a different account",
      );
    });
  });

  describe("4. Database Error Propagation & Zero Phantom Records", () => {
    it("propagates database exceptions and does not report success or create phantom records when database fails in production", async () => {
      const original = env.NODE_ENV;
      Object.defineProperty(env, "NODE_ENV", { value: "production", configurable: true });
      try {
        // Calling upsertUser when database is unavailable in production MUST throw AppError (503)
        await expect(
          authRepository.upsertUser({
            clerkUserId: "user_fail_in_prod",
            email: "fail@example.com",
          }),
        ).rejects.toThrow("Database storage is unavailable.");

        // Calling submitAccessRequest when database is unavailable in production MUST throw AppError (503)
        await expect(authRepository.submitAccessRequest("user_non_existent")).rejects.toThrow();
      } finally {
        Object.defineProperty(env, "NODE_ENV", { value: original, configurable: true });
      }
    });
  });

  describe("5. Platform Admin Defense-in-Depth Authorization", () => {
    it("strictly blocks unauthenticated access with 401 before reaching admin handlers", () => {
      const req = { auth: null } as unknown as Request;
      let nextError: unknown = null;

      requireAuth(req, {} as Response, (err) => {
        nextError = err;
      });

      expect(nextError).toBeInstanceOf(UnauthorizedError);
      expect((nextError as UnauthorizedError).statusCode).toBe(401);
    });

    it("strictly blocks guest demo sessions from platform admin operations with 403", () => {
      const req = {
        isDemo: true,
        user: { role: "platform_admin" },
      } as unknown as Request;
      let nextError: unknown = null;

      requirePlatformAdmin(req, {} as Response, (err) => {
        nextError = err;
      });

      expect(nextError).toBeInstanceOf(ForbiddenError);
      expect((nextError as ForbiddenError).statusCode).toBe(403);
      expect((nextError as ForbiddenError).message).toContain(
        "Guest demo sessions cannot access administrative operations",
      );
    });

    it("strictly blocks normal shop owners, managers, and staff with 403", () => {
      const nonAdminRoles = ["owner", "shop_owner", "manager", "staff"] as const;

      for (const role of nonAdminRoles) {
        const req = {
          isDemo: false,
          user: { id: "user_regular_1", role },
        } as unknown as Request;
        let nextError: unknown = null;

        requirePlatformAdmin(req, {} as Response, (err) => {
          nextError = err;
        });

        expect(nextError).toBeInstanceOf(ForbiddenError);
        expect((nextError as ForbiddenError).statusCode).toBe(403);
        expect((nextError as ForbiddenError).message).toContain(
          "Platform administrator privilege required",
        );
      }
    });

    it("enforces multi-factor authentication (MFA) in production for platform admins", () => {
      const original = env.NODE_ENV;
      Object.defineProperty(env, "NODE_ENV", { value: "production", configurable: true });

      try {
        // Without MFA verified
        const reqWithoutMfa = {
          isDemo: false,
          user: { id: "admin_1", role: "platform_admin" },
          auth: { userId: "user_admin_clerk", secondFactorVerified: false },
        } as unknown as Request;

        let errorWithoutMfa: unknown = null;
        requirePlatformAdmin(reqWithoutMfa, {} as Response, (err) => {
          errorWithoutMfa = err;
        });

        expect(errorWithoutMfa).toBeInstanceOf(ForbiddenError);
        expect((errorWithoutMfa as ForbiddenError).statusCode).toBe(403);
        expect((errorWithoutMfa as ForbiddenError).message).toContain(
          "Multi-factor authentication is required",
        );

        // With MFA verified
        const reqWithMfa = {
          isDemo: false,
          user: { id: "admin_1", role: "platform_admin" },
          auth: { userId: "user_admin_clerk", secondFactorVerified: true },
        } as unknown as Request;

        let calledNext = false;
        let errorWithMfa: unknown = null;
        requirePlatformAdmin(reqWithMfa, {} as Response, (err?: unknown) => {
          calledNext = true;
          errorWithMfa = err;
        });

        expect(calledNext).toBe(true);
        expect(errorWithMfa).toBeUndefined();
      } finally {
        Object.defineProperty(env, "NODE_ENV", { value: original, configurable: true });
      }
    });

    it("validates request parameters and does not leak system internals on invalid access-request actions", async () => {
      const req = {
        params: { id: "not-a-valid-uuid" },
        body: { notes: "Valid note" },
      } as unknown as Request;

      let caughtError: unknown = null;
      await adminController.approveAccessRequest(req, {} as Response, (err) => {
        caughtError = err;
      });

      expect(caughtError).toBeDefined();
      expect((caughtError as Error).message).toContain("Request ID is required");
    });

    it("automatically designates single platform admin identity for idontknowniki and admin@girvi.com", async () => {
      // 1. By clerk user id 'idontknowniki'
      const adminById = await authRepository.upsertUser({
        clerkUserId: "idontknowniki",
        email: "personal@example.com",
      });
      expect(adminById.role).toBe("platform_admin");
      expect(adminById.accessStatus).toBe("approved");

      // 2. By email 'admin@girvi.com'
      const adminByEmail = await authRepository.upsertUser({
        clerkUserId: "user_clerk_custom_999",
        email: "admin@girvi.com",
      });
      expect(adminByEmail.role).toBe("platform_admin");
      expect(adminByEmail.accessStatus).toBe("approved");

      // 3. Normal user remains shop_owner
      const regularUser = await authRepository.upsertUser({
        clerkUserId: "user_regular_456",
        email: "regular@example.com",
      });
      expect(regularUser.role).toBe("shop_owner");
      expect(regularUser.accessStatus).toBe("draft");
    });

    it("authenticates platform administrator using PIN verification", async () => {
      // 1. Rejects invalid PIN
      const invalidPinReq = {
        body: { email: "admin@girvi.com", pin: "wrong_pin" },
      } as unknown as Request;

      let pinError: unknown = null;
      await adminController.login(invalidPinReq, {} as Response, (err) => {
        pinError = err;
      });
      expect(pinError).toBeInstanceOf(UnauthorizedError);

      // 2. Accepts valid PIN and issues session token
      const validReq = {
        body: { email: "admin@girvi.com", pin: "iouwberiwuberiuwber" },
      } as unknown as Request;

      let resStatus = 0;
      let resData: { data?: { token: string; user: { role: string; accessStatus: string } } } = {};
      const mockRes = {
        status: (code: number) => {
          resStatus = code;
          return {
            json: (body: typeof resData) => {
              resData = body;
            },
          };
        },
      } as unknown as Response;

      await adminController.login(validReq, mockRes, vi.fn());
      expect(resStatus).toBe(200);
      expect(resData.data?.token).toMatch(/^adm_/);
      expect(resData.data?.user.role).toBe("platform_admin");
      expect(resData.data?.user.accessStatus).toBe("approved");

      // 3. Authenticates through authMiddleware with the issued token
      const tokenReq = {
        headers: { "x-admin-token": resData.data?.token },
        query: {},
      } as unknown as Request;

      let authNextCalled = false;
      await authMiddleware(tokenReq, {} as Response, () => {
        authNextCalled = true;
      });
      expect(authNextCalled).toBe(true);
      expect(tokenReq.auth?.userId).toBe("idontknowniki");
      expect(tokenReq.auth?.secondFactorVerified).toBe(true);
    });
  });
});
