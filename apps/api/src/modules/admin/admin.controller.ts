import type { AccountAccessStatus } from "@girvii/contracts";
import type { NextFunction, Request, Response } from "express";
import { z } from "zod";

import { NotFoundError, ValidationError } from "../../common/errors/app-error.js";
import { authRepository } from "../auth/auth.repository.js";

const reviewNoteSchema = z.object({
  notes: z.string().max(1000).optional(),
});

export class AdminController {
  async listAccessRequests(req: Request, res: Response, next: NextFunction) {
    try {
      const status = req.query.status as AccountAccessStatus | undefined;
      const requests = await authRepository.listAccessRequests(status);

      res.status(200).json({
        status: "success",
        data: requests,
      });
    } catch (error) {
      next(error);
    }
  }

  async getAccessRequest(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      if (!id) {
        return next(new ValidationError("Request ID is required"));
      }

      const request = await authRepository.getAccessRequestById(id);
      if (!request) {
        return next(new NotFoundError("Access request not found"));
      }

      res.status(200).json({
        status: "success",
        data: request,
      });
    } catch (error) {
      next(error);
    }
  }

  async approveAccessRequest(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      if (!id) {
        return next(new ValidationError("Request ID is required"));
      }

      const parsed = reviewNoteSchema.safeParse(req.body);
      const notes = parsed.success ? parsed.data.notes : undefined;

      const reviewerId = req.user?.id || "admin_system";
      const result = await authRepository.approveAccessRequest(id, reviewerId, notes);

      res.status(200).json({
        status: "success",
        data: result,
      });
    } catch (error) {
      next(error);
    }
  }

  async rejectAccessRequest(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      if (!id) {
        return next(new ValidationError("Request ID is required"));
      }

      const parsed = reviewNoteSchema.safeParse(req.body);
      const notes = parsed.success ? parsed.data.notes : undefined;

      const reviewerId = req.user?.id || "admin_system";
      const success = await authRepository.rejectAccessRequest(id, reviewerId, notes);

      if (!success) {
        return next(new NotFoundError("Access request not found"));
      }

      res.status(200).json({
        status: "success",
        data: { success: true, status: "rejected" },
      });
    } catch (error) {
      next(error);
    }
  }

  async suspendAccessRequest(req: Request, res: Response, next: NextFunction) {
    try {
      const { id } = req.params;
      if (!id) {
        return next(new ValidationError("Request ID is required"));
      }

      const parsed = reviewNoteSchema.safeParse(req.body);
      const notes = parsed.success ? parsed.data.notes : undefined;

      const reviewerId = req.user?.id || "admin_system";
      const success = await authRepository.suspendAccessRequest(id, reviewerId, notes);

      if (!success) {
        return next(new NotFoundError("Access request not found"));
      }

      res.status(200).json({
        status: "success",
        data: { success: true, status: "suspended" },
      });
    } catch (error) {
      next(error);
    }
  }
}

export const adminController = new AdminController();
