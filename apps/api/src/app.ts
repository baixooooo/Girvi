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
import { jobsRouter } from "./modules/jobs/jobs.routes.js";
import { onboardingRouter } from "./modules/onboarding/onboarding.routes.js";
import { operationsRouter } from "./modules/operations/operations.routes.js";

export function createApp(): Application {
  const app = express();

  // Security headers: allow cross-origin API access from web applications
  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: "cross-origin" },
    }),
  );

  // Allowed CORS origins: supports comma-separated list, wildcards (*.vercel.app), and dev localhost
  const allowedOrigins = env.CORS_ORIGIN.split(",")
    .map((o) => o.trim())
    .filter(Boolean);

  // CORS
  app.use(
    cors({
      origin: (origin, callback) => {
        // Allow requests with no origin (e.g. mobile apps, curl, Render health checks)
        if (!origin) return callback(null, true);

        if (allowedOrigins.includes("*") || allowedOrigins.includes(origin)) {
          return callback(null, true);
        }

        // Check wildcard origins, e.g. https://*.vercel.app
        const matchesWildcard = allowedOrigins.some((allowed) => {
          if (allowed.includes("*")) {
            const pattern = new RegExp(
              "^" + allowed.replace(/\./g, "\\.").replace(/\*/g, ".*") + "$",
            );
            return pattern.test(origin);
          }
          return false;
        });

        if (matchesWildcard) {
          return callback(null, true);
        }

        // In non-production, allow any localhost and loopback origin (including subdomains like admin.localhost:5173)
        if (
          env.NODE_ENV !== "production" &&
          (/^https?:\/\/([a-zA-Z0-9-]+\.)*localhost(:\d+)?$/.test(origin) ||
            /^https?:\/\/([a-zA-Z0-9-]+\.)*127\.0\.0\.1(:\d+)?$/.test(origin) ||
            /^https?:\/\/\[::1\](:\d+)?$/.test(origin))
        ) {
          return callback(null, true);
        }

        return callback(null, false);
      },
      optionsSuccessStatus: 204,
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: [
        "Content-Type",
        "Authorization",
        "Idempotency-Key",
        "idempotency-key",
        "X-Idempotency-Key",
        "X-Request-Id",
        "X-Demo-Token",
        "X-Test-Clerk-User-Id",
        "X-Test-Email",
        "X-Test-Role",
        "X-Shop-Id",
        "X-Admin-Token",
        "X-Admin-Pin",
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
  app.get(["/cron", "/api/v1/cron"], (_req, res) => {
    res.status(200).json({
      status: "working",
      timestamp: new Date().toISOString(),
    });
  });
  app.use("/api/v1/auth", authRouter);
  app.use("/auth", authRouter);
  app.use("/api/v1/invitations", invitationsRouter);
  app.use("/invitations", invitationsRouter);
  app.use("/api/v1/onboarding", onboardingRouter);
  app.use("/onboarding", onboardingRouter);
  app.use("/api/v1/admin", adminRouter);
  app.use("/api/v1/demo", demoRouter);
  app.use("/api/v1/jobs", jobsRouter);
  app.use("/api/v1/shops/:shopId", operationsRouter);

  // 404 Handler
  app.use(notFoundHandler);

  // Centralized Error Handler
  app.use(errorHandler);

  return app;
}

export const app = createApp();
