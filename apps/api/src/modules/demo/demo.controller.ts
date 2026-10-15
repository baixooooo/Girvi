import type { NextFunction, Request, Response } from "express";

import { NotFoundError, UnauthorizedError } from "../../common/errors/app-error.js";
import { demoService } from "./demo.service.js";

export class DemoController {
  async createSession(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = req.user?.id;
      const session = await demoService.createSession(userId);

      // Set cookie for browser sessions
      res.cookie("girvii_demo_token", session.token, {
        httpOnly: false,
        secure: false, // development / test loopback
        sameSite: "lax",
        maxAge: 2 * 60 * 60 * 1000,
      });

      res.status(201).json({
        status: "success",
        data: session,
      });
    } catch (error) {
      next(error);
    }
  }

  async getWorkspace(req: Request, res: Response, next: NextFunction) {
    try {
      const token =
        (req.headers["x-demo-token"] as string) ||
        (req.query.demo_token as string) ||
        req.cookies?.girvii_demo_token;

      if (!token) {
        return next(new UnauthorizedError("Demo session token required"));
      }

      const workspace = await demoService.getWorkspace(token);
      if (!workspace) {
        return next(
          new NotFoundError("Demo session expired or not found. Please start a new demo session."),
        );
      }

      res.status(200).json({
        status: "success",
        data: workspace,
      });
    } catch (error) {
      next(error);
    }
  }

  async resetWorkspace(req: Request, res: Response, next: NextFunction) {
    try {
      const token =
        (req.headers["x-demo-token"] as string) ||
        (req.query.demo_token as string) ||
        req.cookies?.girvii_demo_token;

      if (!token) {
        return next(new UnauthorizedError("Demo session token required"));
      }

      const reset = await demoService.resetWorkspace(token);
      if (!reset) {
        return next(new NotFoundError("Demo session expired or not found"));
      }

      res.status(200).json({
        status: "success",
        data: reset,
      });
    } catch (error) {
      next(error);
    }
  }
}

export const demoController = new DemoController();
