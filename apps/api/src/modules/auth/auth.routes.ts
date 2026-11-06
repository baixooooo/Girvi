import { Router } from "express";

import {
  blockDemoSideEffects,
  requireAuth,
  requirePermission,
  requireShopMember,
  resolveUser,
} from "../../middleware/auth.js";
import { authController } from "./auth.controller.js";

export const authRouter: Router = Router();

// Current identity & workspace resolution
authRouter.get("/me", requireAuth, resolveUser, (req, res, next) => {
  authController.getMe(req, res, next);
});

// Idempotent user profile synchronization
authRouter.post("/sync", requireAuth, blockDemoSideEffects, (req, res, next) => {
  authController.syncUser(req, res, next);
});

// Onboarding: Shop creation for authenticated owners
authRouter.post("/shops", requireAuth, resolveUser, blockDemoSideEffects, (req, res, next) => {
  authController.createShop(req, res, next);
});

// Shop-scoped employee invitation creation
authRouter.post(
  "/shops/:shopId/invitations",
  blockDemoSideEffects,
  requireAuth,
  resolveUser,
  requireShopMember("shopId"),
  requirePermission("employees:invite"),
  (req, res, next) => {
    res.set("Cache-Control", "no-store");
    authController.createInvitation(req, res, next);
  },
);

export const invitationsRouter: Router = Router();

invitationsRouter.use((_req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

// Public invitation validation
invitationsRouter.get("/:token", (req, res, next) => {
  authController.getInvitation(req, res, next);
});

// Authenticated invitation acceptance
invitationsRouter.post(
  "/:token/accept",
  requireAuth,
  resolveUser,
  blockDemoSideEffects,
  (req, res, next) => {
    authController.acceptInvitation(req, res, next);
  },
);
