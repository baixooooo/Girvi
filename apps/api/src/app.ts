import cors from "cors";
import express, { type Application } from "express";
import helmet from "helmet";

import { env } from "./config/env.js";
import { authMiddleware } from "./middleware/auth.js";
import { errorHandler } from "./middleware/error-handler.js";
import { httpLoggerMiddleware } from "./middleware/logger.js";
import { notFoundHandler } from "./middleware/not-found.js";
import { requestIdMiddleware } from "./middleware/request-id.js";
import { adminRouter } from "./modules/admin/admin.routes.js";
import { authRouter, invitationsRouter } from "./modules/auth/auth.routes.js";
import { demoRouter } from "./modules/demo/demo.routes.js";
import { healthRouter } from "./modules/health/health.routes.js";
import { onboardingRouter } from "./modules/onboarding/onboarding.routes.js";
import { operationsRouter } from "./modules/operations/operations.routes.js";

export function createApp(): Application {
  const app = express();

  // Security headers
  app.use(helmet());

  // CORS
  app.use(
    cors({
      origin: env.CORS_ORIGIN,
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: [
        "Content-Type",
        "Authorization",
        "X-Request-Id",
        "X-Demo-Token",
        "X-Test-Clerk-User-Id",
        "X-Test-Email",
        "X-Test-Role",
      ],
    }),
  );

  // Request ID & Request logging
  app.use(requestIdMiddleware);
  app.use(httpLoggerMiddleware);

  // JSON Body Parser with 1mb size limit
  app.use(express.json({ limit: "1mb" }));
  app.use(express.urlencoded({ extended: true, limit: "1mb" }));

  // Authentication Context Middleware
  app.use(authMiddleware);

  // Routes
  app.use("/health", healthRouter);
  app.use("/api/v1/health", healthRouter);
  app.use("/api/v1/auth", authRouter);
  app.use("/auth", authRouter);
  app.use("/api/v1/invitations", invitationsRouter);
  app.use("/invitations", invitationsRouter);
  app.use("/api/v1/onboarding", onboardingRouter);
  app.use("/onboarding", onboardingRouter);
  app.use("/api/v1/admin", adminRouter);
  app.use("/api/v1/demo", demoRouter);
  app.use("/api/v1/shops/:shopId", operationsRouter);

  // 404 Handler
  app.use(notFoundHandler);

  // Centralized Error Handler
  app.use(errorHandler);

  return app;
}

export const app = createApp();
