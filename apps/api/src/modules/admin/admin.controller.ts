import * as crypto from "node:crypto";

import type { NextFunction, Request, Response } from "express";
import { z } from "zod";

import {
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../common/errors/app-error.js";
import { env } from "../../config/env.js";
import { authRepository } from "../auth/auth.repository.js";

export interface AdminSession {
  adminId: string;
  email: string;
  expiresAt: number;
}

export const adminSessionStore = new Map<string, AdminSession>();

const requestStatusSchema = z
  .enum(["draft", "pending", "approved", "rejected", "suspended"])
  .optional();
const reviewNoteSchema = z.object({
  notes: z.string().max(1000).optional(),
});

export class AdminController {
  async login(req: Request, res: Response, next: NextFunction) {
    try {
      const { email, pin } = req.body ?? {};
      const expectedEmail = (env.ADMIN_EMAIL || "admin@girvi.com").toLowerCase().trim();
      const expectedPin = env.ADMIN_PIN || "iouwberiwuberiuwber";

      const normalizedEmail = typeof email === "string" ? email.toLowerCase().trim() : "";
      const providedPin = typeof pin === "string" ? pin.trim() : "";

      if (normalizedEmail !== expectedEmail || providedPin !== expectedPin) {
        return next(new UnauthorizedError("Invalid administrator email or PIN"));
      }

      // Provision or retrieve durable platform admin user
      const adminUser = await authRepository.upsertUser({
        clerkUserId: "idontknowniki",
        email: expectedEmail,
        firstName: "Platform",
        lastName: "Admin",
        role: "platform_admin",
        accessStatus: "approved",
      });

      const token = `adm_${crypto.randomUUID().replace(/-/g, "")}`;
      adminSessionStore.set(token, {
        adminId: adminUser.id,
        email: expectedEmail,
        expiresAt: Date.now() + 24 * 60 * 60 * 1000,
      });

      res.status(200).json({
        status: "success",
        data: {
          token,
          user: {
            id: adminUser.id,
            email: expectedEmail,
            role: "platform_admin",
            accessStatus: "approved",
          },
        },
      });
    } catch (error) {
      next(error);
    }
  }

  async listAccessRequests(req: Request, res: Response, next: NextFunction) {
    try {
      const status = requestStatusSchema.safeParse(req.query.status);
      if (!status.success) return next(new ValidationError("Invalid review status."));
      const requests = await authRepository.listAccessRequests(status.data);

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
      if (!id || !z.string().uuid().safeParse(id).success) {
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
      if (!id || !z.string().uuid().safeParse(id).success) {
        return next(new ValidationError("Request ID is required"));
      }

      const parsed = reviewNoteSchema.safeParse(req.body ?? {});
      if (!parsed.success)
        return next(new ValidationError("Review notes must be 1,000 characters or fewer."));
      const notes = parsed.data.notes;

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
      if (!id || !z.string().uuid().safeParse(id).success) {
        return next(new ValidationError("Request ID is required"));
      }

      const parsed = reviewNoteSchema.safeParse(req.body ?? {});
      if (!parsed.success)
        return next(new ValidationError("Review notes must be 1,000 characters or fewer."));
      const notes = parsed.data.notes;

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
      if (!id || !z.string().uuid().safeParse(id).success) {
        return next(new ValidationError("Request ID is required"));
      }

      const parsed = reviewNoteSchema.safeParse(req.body ?? {});
      if (!parsed.success)
        return next(new ValidationError("Review notes must be 1,000 characters or fewer."));
      const notes = parsed.data.notes;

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
