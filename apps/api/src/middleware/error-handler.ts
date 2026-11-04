import type { ApiErrorResponse } from "@girvii/contracts";
import type { ErrorRequestHandler } from "express";

import { AppError } from "../common/errors/app-error.js";
import { logger } from "../infrastructure/logger.js";

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const requestId = (req.id as string) || "unknown";

  if (err instanceof AppError) {
    if (!err.isOperational) {
      logger.error({ err, requestId }, "Non-operational application error");
    }

    const payload: ApiErrorResponse = {
      success: false,
      error: {
        message: err.message,
        code: err.code,
        details: err.details,
        statusCode: err.statusCode,
      },
      meta: {
        requestId,
        timestamp: new Date().toISOString(),
      },
    };

    res.status(err.statusCode).json(payload);
    return;
  }

  // Unhandled / Unexpected Errors
  logger.error({ err, requestId }, "Unhandled internal server error");

  const fallbackPayload: ApiErrorResponse = {
    success: false,
    error: {
      message: "An unexpected internal server error occurred",
      code: "INTERNAL_SERVER_ERROR",
      statusCode: 500,
    },
    meta: {
      requestId,
      timestamp: new Date().toISOString(),
    },
  };

  res.status(500).json(fallbackPayload);
};
