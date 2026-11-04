import type { HealthResponse } from "@girvii/contracts";
import type { Request, Response } from "express";

import { env } from "../../config/env.js";

const startTime = Date.now();

export function getHealth(_req: Request, res: Response): void {
  const uptime = Math.floor((Date.now() - startTime) / 1000);

  const response: HealthResponse = {
    status: "ok",
    timestamp: new Date().toISOString(),
    uptime,
    environment: env.NODE_ENV,
    version: env.API_VERSION,
    services: {
      database: "uninitialized",
      redis: "uninitialized",
    },
  };

  res.status(200).json(response);
}
