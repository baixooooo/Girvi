import type { IncomingMessage, ServerResponse } from "node:http";

import { pinoHttp } from "pino-http";

import { logger } from "../infrastructure/logger.js";

export const httpLoggerMiddleware = pinoHttp({
  logger,
  serializers: {
    req(req) {
      return { id: req.id, method: req.method, url: (req as IncomingMessage).url };
    },
    res(res) {
      return { statusCode: res.statusCode };
    },
  },
  genReqId: (req: IncomingMessage) =>
    (req as unknown as { id?: string }).id || (req.headers["x-request-id"] as string) || "unknown",
  customLogLevel: (_req: IncomingMessage, res: ServerResponse, err?: Error) => {
    if (res.statusCode >= 500 || err) return "error";
    if (res.statusCode >= 400) return "warn";
    return "info";
  },
  autoLogging: {
    ignore: (req: IncomingMessage) => req.url === "/health",
  },
});
