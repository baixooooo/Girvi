import { Router } from "express";

import { blockDemoSideEffects, requireAuth, resolveUser } from "../../middleware/auth.js";
import { onboardingController } from "./onboarding.controller.js";

export const onboardingRouter: Router = Router();

onboardingRouter.get("/progress", requireAuth, resolveUser, (req, res, next) => {
  onboardingController.getProgress(req, res, next);
});

onboardingRouter.post(
  "/progress",
  requireAuth,
  resolveUser,
  blockDemoSideEffects,
  (req, res, next) => {
    onboardingController.saveProgress(req, res, next);
  },
);

onboardingRouter.post(
  "/submit",
  requireAuth,
  resolveUser,
  blockDemoSideEffects,
  (req, res, next) => {
    onboardingController.submit(req, res, next);
  },
);
