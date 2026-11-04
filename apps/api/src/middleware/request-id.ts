import { randomUUID } from "node:crypto";

import type { NextFunction, Request, Response } from "express";

export function requestIdMiddleware(req: Request, res: Response, next: NextFunction): void {
  const reqId = (req.headers["x-request-id"] as string) || randomUUID();
  req.id = reqId;
  res.setHeader("X-Request-Id", reqId);
  next();
}
