import { Router } from "express";

import { requireAuth, requirePlatformAdmin, resolveUser } from "../../middleware/auth.js";
import { adminController } from "./admin.controller.js";

export const adminRouter: Router = Router();

// Public platform admin login endpoint with PIN verification
adminRouter.post("/login", (req, res, next) => {
  adminController.login(req, res, next);
});

// Platform administrator authorization strictly required on all protected admin endpoints
adminRouter.use(requireAuth, resolveUser, requirePlatformAdmin);

adminRouter.get("/me", (req, res) => {
  res.status(200).json({
    status: "success",
    data: {
      user: req.user,
    },
  });
});

adminRouter.get("/access-requests", (req, res, next) => {
  adminController.listAccessRequests(req, res, next);
});

adminRouter.get("/access-requests/:id", (req, res, next) => {
  adminController.getAccessRequest(req, res, next);
});

adminRouter.post("/access-requests/:id/approve", (req, res, next) => {
  adminController.approveAccessRequest(req, res, next);
});

adminRouter.post("/access-requests/:id/reject", (req, res, next) => {
  adminController.rejectAccessRequest(req, res, next);
});

adminRouter.post("/access-requests/:id/suspend", (req, res, next) => {
  adminController.suspendAccessRequest(req, res, next);
});
