import { verifyToken } from "@clerk/express";
import type { PermissionCode, UserRole } from "@girvii/contracts";
import type { NextFunction, Request, Response } from "express";

import { ForbiddenError, UnauthorizedError } from "../common/errors/app-error.js";
import { env } from "../config/env.js";
import { authRepository } from "../modules/auth/auth.repository.js";
import { demoService } from "../modules/demo/demo.service.js";

/**
 * Universal authentication middleware.
 * 1. Checks for isolated guest demo token (via x-demo-token header or query parameter).
 * 2. During automated backend tests, supports testing identities via x-test-clerk-user-id or mock bearer token.
 * 3. In production with Clerk configured, verifies the Clerk JWT.
 */
export async function authMiddleware(req: Request, _res: Response, next: NextFunction) {
  try {
    // 1. Check for demo session token
    const demoToken = (req.headers["x-demo-token"] as string) || (req.query.demo_token as string);
    if (demoToken) {
      const demoSession = await demoService.getSession(demoToken);
      if (!demoSession) return next(new UnauthorizedError("The demo session has expired."));
      req.isDemo = true;
      req.demoToken = demoToken;
      req.demoSession = {
        token: demoSession.token,
        sessionId: demoSession.sessionId,
        shopId: demoSession.shopId,
        shopName: demoSession.shopName,
        shopCode: demoSession.shopCode,
        expiresAt: demoSession.expiresAt,
        isDemo: true,
      };
    }

    // 2. Check for test identities only in automated backend tests
    const testClerkUserId = req.headers["x-test-clerk-user-id"];
    if (env.NODE_ENV === "test" && typeof testClerkUserId === "string" && testClerkUserId) {
      req.auth = {
        userId: testClerkUserId,
        sessionId: `sess_test_${testClerkUserId}`,
      };
      return next();
    }

    // 3. Check Authorization header
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith("Bearer ")) {
      const token = authHeader.substring(7);

      // Support mock tokens in test environment
      if (env.NODE_ENV === "test" && token.startsWith("mock_token_")) {
        const userId = token.replace("mock_token_", "") || "user_test_default";
        req.auth = {
          userId,
          sessionId: `sess_${userId}`,
        };
        return next();
      }

      // 4. Verify real Clerk token if Clerk client is configured
      if (env.CLERK_SECRET_KEY) {
        try {
          const verified = await verifyToken(token, { secretKey: env.CLERK_SECRET_KEY });
          if (verified && verified.sub) {
            req.auth = {
              userId: verified.sub,
              sessionId: (verified.sid as string) || null,
              secondFactorVerified:
                Array.isArray(verified.fva) &&
                Number.isFinite(verified.fva[1]) &&
                verified.fva[1] >= 0,
            };
            return next();
          }
        } catch {
          // Token verification failed
          req.auth = { userId: null, sessionId: null };
          return next();
        }
      }
    }

    // If no regular auth, but demo token was provided and validated
    if (req.isDemo && req.demoSession) {
      req.auth = {
        userId: `guest_${req.demoSession.sessionId}`,
        sessionId: req.demoSession.sessionId,
      };
      return next();
    }

    // No valid credentials found
    req.auth = { userId: null, sessionId: null };
    return next();
  } catch (error) {
    return next(error);
  }
}

/**
 * Guard: Enforces that the request has a valid authenticated identity (or valid guest demo session).
 */
export function requireAuth(req: Request, _res: Response, next: NextFunction) {
  if (!req.auth?.userId) {
    return next(
      new UnauthorizedError("Authentication required. Please sign in to your workspace."),
    );
  }
  return next();
}

/**
 * Middleware: Resolves the authenticated user into an application User profile and memberships.
 * Idempotently provisions a shop_owner user on first login.
 */
export async function resolveUser(req: Request, _res: Response, next: NextFunction) {
  try {
    if (!req.auth?.userId) {
      return next(new UnauthorizedError("Authentication required."));
    }

    // Handle guest demo visitor resolution
    if (req.isDemo && req.demoSession) {
      // If the visitor also has an authenticated Clerk user, resolve the real user
      if (req.auth.userId && !req.auth.userId.startsWith("guest_")) {
        let realUser = await authRepository.findUserByClerkId(req.auth.userId);
        if (!realUser) {
          const testEmail =
            env.NODE_ENV === "test" && typeof req.headers["x-test-email"] === "string"
              ? req.headers["x-test-email"]
              : `${req.auth.userId}@workspace.girvii.com`;
          const testRole =
            (env.NODE_ENV === "test" && (req.headers["x-test-role"] as UserRole)) || "shop_owner";
          realUser = await authRepository.upsertUser({
            clerkUserId: req.auth.userId,
            email: testEmail,
            role: testRole,
          });
        }
        if (realUser) {
          req.user = realUser;
          req.userShops = [
            {
              shopId: req.demoSession.shopId,
              shopName: req.demoSession.shopName,
              shopCode: req.demoSession.shopCode,
              role: "owner",
              permissions: ["*"],
              isOwner: true,
            },
          ];
          return next();
        }
      }

      // Guest session with no underlying Clerk user
      req.user = {
        id: `user_${req.demoSession.sessionId}`,
        clerkUserId: `clerk_${req.demoSession.sessionId}`,
        email: "guest@girvii.com",
        firstName: "Guest",
        lastName: "Visitor",
        role: "shop_owner",
        accessStatus: "approved",
        isActive: true,
        createdAt: new Date().toISOString(),
      };
      req.userShops = [
        {
          shopId: req.demoSession.shopId,
          shopName: req.demoSession.shopName,
          shopCode: req.demoSession.shopCode,
          role: "owner",
          permissions: ["*"],
          isOwner: true,
        },
      ];
      return next();
    }

    const clerkUserId = req.auth.userId;
    let user = await authRepository.findUserByClerkId(clerkUserId);

    if (!user) {
      // Idempotently provision application profile
      const testEmail =
        env.NODE_ENV === "test" && typeof req.headers["x-test-email"] === "string"
          ? req.headers["x-test-email"]
          : `${clerkUserId}@workspace.girvii.com`;

      const testFirstName =
        env.NODE_ENV === "test" && typeof req.headers["x-test-first-name"] === "string"
          ? req.headers["x-test-first-name"]
          : null;

      const testLastName =
        env.NODE_ENV === "test" && typeof req.headers["x-test-last-name"] === "string"
          ? req.headers["x-test-last-name"]
          : null;

      const testRole =
        (env.NODE_ENV === "test" && (req.headers["x-test-role"] as UserRole)) || "shop_owner";

      user = await authRepository.upsertUser({
        clerkUserId,
        email: testEmail,
        firstName: testFirstName,
        lastName: testLastName,
        role: testRole,
      });
    }

    if (!user.isActive) {
      return next(
        new ForbiddenError("Your Girvii account has been deactivated. Please contact support."),
      );
    }

    const shops = await authRepository.findUserShops(user.id);

    req.user = user;
    req.userShops = shops;

    return next();
  } catch (error) {
    return next(error);
  }
}

/**
 * Guard: Enforces that the user has an approved early access status before accessing production workspace operations.
 */
export function requireApproval(req: Request, _res: Response, next: NextFunction) {
  if (req.isDemo) {
    return next(); // Demo sessions are isolated and permitted to explore
  }

  if (!req.user) {
    return next(new UnauthorizedError("Authentication required."));
  }

  if (req.user.accessStatus !== "approved") {
    return next(
      new ForbiddenError(
        `Access denied. Your early access request status is currently '${req.user.accessStatus}'. Production workspace access requires administrator approval.`,
      ),
    );
  }

  return next();
}

/**
 * Guard: Verifies that the user has platform administrator authority.
 * Strictly rejects demo sessions and non-admin users.
 */
export function requirePlatformAdmin(req: Request, _res: Response, next: NextFunction) {
  if (req.isDemo) {
    return next(new ForbiddenError("Guest demo sessions cannot access administrative operations."));
  }

  if (!req.user || req.user.role !== "platform_admin") {
    return next(
      new ForbiddenError("Platform administrator privilege required for this operation."),
    );
  }

  if (env.NODE_ENV !== "test" && !req.auth?.secondFactorVerified) {
    return next(
      new ForbiddenError("Multi-factor authentication is required for platform administration."),
    );
  }
  return next();
}

/**
 * Guard: Blocks operations that trigger real external side effects in demo mode.
 */
export function blockDemoSideEffects(req: Request, _res: Response, next: NextFunction) {
  if (req.isDemo) {
    return next(
      new ForbiddenError(
        "This operation is disabled in demo mode to protect production integrity.",
      ),
    );
  }
  return next();
}

/**
 * Guard: Verifies that the user has an active membership in the target pawnshop.
 * Protects tenant isolation and prevents cross-shop data access.
 */
export function requireShopMember(paramName = "shopId") {
  return (req: Request, _res: Response, next: NextFunction) => {
    const targetShopId = req.params[paramName] || (req.headers["x-shop-id"] as string);

    if (!targetShopId) {
      return next(new ForbiddenError("Shop identifier is required for this operation"));
    }

    const membership = req.userShops?.find((s) => s.shopId === targetShopId);

    if (!membership) {
      return next(new ForbiddenError("You do not have access to this pawnshop workspace"));
    }

    return next();
  };
}

/**
 * Guard: Verifies that the user possesses a specific global platform role.
 */
export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(
        new ForbiddenError("You do not possess the required platform role for this operation"),
      );
    }
    return next();
  };
}

/**
 * Guard: Verifies that the user has the required permission in the shop context.
 */
export function requirePermission(...permissions: PermissionCode[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const targetShopId = req.params.shopId || (req.headers["x-shop-id"] as string);
    const membership = req.userShops?.find((s) => s.shopId === targetShopId);

    if (!membership) {
      return next(new ForbiddenError("You do not have access to this pawnshop"));
    }

    // Owner has shop-local administrative authority
    if (membership.role === "owner" || membership.isOwner || membership.permissions.includes("*")) {
      return next();
    }

    // Check specific permissions
    const hasAll = permissions.every((p) => membership.permissions.includes(p));
    if (!hasAll) {
      return next(new ForbiddenError("Insufficient permissions to perform this shop action"));
    }

    return next();
  };
}
