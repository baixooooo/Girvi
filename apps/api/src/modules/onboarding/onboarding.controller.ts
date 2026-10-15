import type { NextFunction, Request, Response } from "express";
import { z } from "zod";

import { BadRequestError, ForbiddenError, ValidationError } from "../../common/errors/app-error.js";
import { authRepository } from "../auth/auth.repository.js";

const saveProgressSchema = z.object({
  step: z.number().int().min(1).max(4),
  business: z.object({
    businessName: z.string().min(2, "Business name must be at least 2 characters").max(100),
    city: z.string().min(2, "City is required").max(60),
    state: z.string().min(2, "State is required").max(60),
    shopCode: z.string().min(2).max(10).optional().nullable(),
  }),
  operations: z
    .object({
      shopsCount: z.enum(["1", "2-5", "6-10", "10+"]),
      teamSize: z.enum(["1", "2-5", "6-10", "10+"]),
      recordMethod: z.enum(["paper", "excel", "software", "other"]),
      pawnVolume: z.enum(["<500", "500-2000", "2000-5000", "5000+"]).optional().nullable(),
    })
    .optional()
    .nullable(),
  survey: z
    .object({
      interestedFeatures: z.array(z.string()).default([]),
      discoverySource: z
        .enum(["google", "referral", "social", "whatsapp", "other"])
        .default("other"),
      challenges: z.string().max(500).optional().nullable(),
    })
    .optional()
    .nullable(),
});

export class OnboardingController {
  async getProgress(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        return next(new ForbiddenError("Authentication required"));
      }

      const progress = await authRepository.getOnboardingProgress(req.user.id);

      res.status(200).json({
        status: "success",
        data: progress,
      });
    } catch (error) {
      next(error);
    }
  }

  async saveProgress(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        return next(new ForbiddenError("Authentication required"));
      }

      const parsed = saveProgressSchema.safeParse(req.body);
      if (!parsed.success) {
        return next(
          new ValidationError("Invalid onboarding progress payload", parsed.error.issues),
        );
      }

      const saved = await authRepository.saveOnboardingProgress(req.user.id, parsed.data);

      res.status(200).json({
        status: "success",
        data: saved,
      });
    } catch (error) {
      next(error);
    }
  }

  async submit(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) {
        return next(new ForbiddenError("Authentication required"));
      }

      const existingReq = await authRepository.findAccessRequestByUserId(req.user.id);
      if (!existingReq) {
        return next(
          new BadRequestError(
            "Please complete your business details before submitting early access request.",
          ),
        );
      }

      const submitted = await authRepository.submitAccessRequest(req.user.id);

      res.status(200).json({
        status: "success",
        data: submitted,
      });
    } catch (error) {
      next(error);
    }
  }
}

export const onboardingController = new OnboardingController();
