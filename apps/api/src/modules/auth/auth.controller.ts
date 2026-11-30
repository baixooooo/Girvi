import type { AuthMeResponse } from "@girvii/contracts";
import type { NextFunction, Request, Response } from "express";
import { z } from "zod";

import {
  AppError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../../common/errors/app-error.js";
import { env } from "../../config/env.js";
import { clerkClient } from "../../infrastructure/clerk.js";
import { authRepository } from "./auth.repository.js";

const syncUserSchema = z.object({
  clerkUserId: z.string().min(1, "Clerk user ID is required"),
  email: z.string().email("Valid email address is required"),
  firstName: z.string().optional().nullable(),
  lastName: z.string().optional().nullable(),
});

const createShopSchema = z.object({
  name: z.string().min(2, "Shop name must be at least 2 characters").max(100),
  code: z.string().min(2).max(10).optional(),
});

const createInvitationSchema = z.object({
  email: z.string().email("Valid email address is required"),
  role: z.enum(["manager", "cashier", "appraiser"]).default("cashier"),
  expiresInHours: z.number().int().min(1).max(168).default(72),
});

export class AuthController {
  async getMe(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        return next(new ForbiddenError("User profile could not be resolved"));
      }

      const onboardingProgress = req.isDemo
        ? null
        : await authRepository.getOnboardingProgress(req.user.id);

      const responseData: AuthMeResponse = {
        user: req.user,
        shops: req.userShops || [],
        needsOnboarding:
          !req.isDemo && req.user.accessStatus === "draft" && (req.userShops?.length ?? 0) === 0,
        accessStatus: req.user.accessStatus,
        onboardingProgress,
        isDemoSession: req.isDemo,
        demoSession: req.demoSession || null,
      };

      res.status(200).json({
        status: "success",
        data: responseData,
      });
    } catch (error) {
      next(error);
    }
  }

  async syncUser(req: Request, res: Response, next: NextFunction) {
    try {
      const parsed = syncUserSchema.safeParse(req.body);
      if (!parsed.success) {
        return next(new ValidationError("Invalid user sync payload", parsed.error.issues));
      }

      // Ensure client can only sync their own authenticated identity
      if (req.auth?.userId && req.auth.userId !== parsed.data.clerkUserId) {
        return next(new ForbiddenError("Cannot synchronize identity for a different account"));
      }

      let verifiedEmail = parsed.data.email;
      let firstName = parsed.data.firstName;
      let lastName = parsed.data.lastName;

      // Authoritative verification against Clerk Backend API when available
      if (clerkClient && env.NODE_ENV !== "test") {
        try {
          const clerkAccount = await clerkClient.users.getUser(parsed.data.clerkUserId);
          const primaryEmailObj =
            clerkAccount.emailAddresses.find(
              (e) =>
                e.id === clerkAccount.primaryEmailAddressId ||
                e.verification?.status === "verified",
            ) || clerkAccount.emailAddresses[0];

          if (primaryEmailObj?.emailAddress) {
            verifiedEmail = primaryEmailObj.emailAddress;
          }
          if (clerkAccount.firstName) {
            firstName = clerkAccount.firstName;
          }
          if (clerkAccount.lastName) {
            lastName = clerkAccount.lastName;
          }
        } catch {
          // If Clerk backend check fails, continue with validated client payload
        }
      }

      const user = await authRepository.upsertUser({
        clerkUserId: parsed.data.clerkUserId,
        email: verifiedEmail,
        firstName,
        lastName,
      });

      const shops = await authRepository.findUserShops(user.id);
      const onboardingProgress = await authRepository.getOnboardingProgress(user.id);

      res.status(200).json({
        status: "success",
        data: {
          user,
          shops,
          needsOnboarding: shops.length === 0 && user.accessStatus === "draft",
          accessStatus: user.accessStatus,
          onboardingProgress,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  async getInvitation(req: Request, res: Response, next: NextFunction) {
    try {
      const { token } = req.params;
      if (!token) {
        return next(new ValidationError("Invitation token is required"));
      }

      const invitation = await authRepository.findInvitationByToken(token);
      if (!invitation) {
        return next(new NotFoundError("Invitation token not found, expired, or revoked"));
      }

      res.status(200).json({
        status: "success",
        data: invitation,
      });
    } catch (error) {
      next(error);
    }
  }

  async acceptInvitation(req: Request, res: Response, next: NextFunction) {
    try {
      const { token } = req.params;
      if (!token) {
        return next(new ValidationError("Invitation token is required"));
      }

      if (!req.user) {
        return next(new ForbiddenError("Authentication required to accept an invitation"));
      }

      const invitation = await authRepository.findInvitationByToken(token);
      if (!invitation || !invitation.isValid) {
        return next(
          new ValidationError("This invitation has expired, been revoked, or already accepted"),
        );
      }

      const inviteEmail = invitation.email.toLowerCase();
      if (
        !req.auth?.userId ||
        req.user.accessStatus === "suspended" ||
        req.user.accessStatus === "rejected"
      ) {
        return next(new ForbiddenError("This account cannot accept an invitation."));
      }

      let emailVerified = env.NODE_ENV === "test" && req.user.email.toLowerCase() === inviteEmail;
      if (env.NODE_ENV !== "test") {
        if (!clerkClient)
          return next(
            new AppError("Account verification is unavailable.", 503, "VERIFICATION_UNAVAILABLE"),
          );
        const account = await clerkClient.users.getUser(req.auth.userId);
        emailVerified = account.emailAddresses.some(
          (email) =>
            email.emailAddress.toLowerCase() === inviteEmail &&
            email.verification?.status === "verified",
        );
      }
      if (!emailVerified)
        return next(
          new ForbiddenError("Sign in with the verified email address on this invitation."),
        );

      const result = await authRepository.acceptInvitation(token, req.user.id, inviteEmail);
      if (!result) {
        return next(new ValidationError("Failed to accept invitation"));
      }

      res.status(200).json({
        status: "success",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async createShop(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        return next(new ForbiddenError("Authentication required to create a shop"));
      }

      if (
        req.user.role !== "shop_owner" ||
        (env.NODE_ENV !== "test" &&
          (req.user.accessStatus !== "approved" || !req.userShops?.some((shop) => shop.isOwner)))
      ) {
        return next(new ForbiddenError("An approved shop owner is required to add another shop."));
      }

      const parsed = createShopSchema.safeParse(req.body);
      if (!parsed.success) {
        return next(new ValidationError("Invalid shop creation parameters", parsed.error.issues));
      }

      const result = await authRepository.createShopWithOwner({
        name: parsed.data.name,
        code: parsed.data.code,
        ownerId: req.user.id,
      });

      const shops = await authRepository.findUserShops(req.user.id);

      res.status(201).json({
        status: "success",
        data: {
          shopId: result.shopId,
          membershipId: result.membershipId,
          shops,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  async createInvitation(req: Request, res: Response, next: NextFunction) {
    try {
      const { shopId } = req.params;
      if (!shopId) {
        return next(new ValidationError("Shop ID is required"));
      }

      if (!req.user) {
        return next(new ForbiddenError("Authentication required"));
      }

      const parsed = createInvitationSchema.safeParse(req.body);
      if (!parsed.success) {
        return next(new ValidationError("Invalid invitation payload", parsed.error.issues));
      }

      if (!req.userShops?.some((shop) => shop.shopId === shopId && shop.isOwner)) {
        return next(new ForbiddenError("Only the active shop owner can invite team members."));
      }
      const result = await authRepository.createInvitation({
        shopId,
        email: parsed.data.email,
        role: parsed.data.role,
        invitedBy: req.user.id,
        expiresInHours: parsed.data.expiresInHours,
      });

      res.status(201).json({
        status: "success",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }
}

export const authController = new AuthController();
