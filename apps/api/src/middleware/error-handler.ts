import type { ApiErrorResponse } from "@girvii/contracts";
import type { ErrorRequestHandler } from "express";
import { ZodError } from "zod";

import { AppError } from "../common/errors/app-error.js";
import { logger } from "../infrastructure/logger.js";

interface PostgresErrorLike {
  name: string;
  code?: string;
  message?: string;
  detail?: string;
  table?: string;
  constraint?: string;
}

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  const requestId = (req.id as string) || "unknown";

  // 1. Operational AppErrors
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

  // 2. Zod Validation Errors
  if (err instanceof ZodError) {
    const payload: ApiErrorResponse = {
      success: false,
      error: {
        message: "Validation error: Check the submitted fields.",
        code: "VALIDATION_ERROR",
        statusCode: 400,
        details: err.issues.map((i) => ({
          field: i.path.join("."),
          message: i.message,
          code: i.code,
        })),
      },
      meta: {
        requestId,
        timestamp: new Date().toISOString(),
      },
    };

    res.status(400).json(payload);
    return;
  }

  // 3. PostgreSQL Database Errors (PostgresError or code-bearing driver errors)
  const isPostgres =
    err && typeof err === "object" && ("code" in err || err.name === "PostgresError");

  if (isPostgres) {
    const pgErr = err as PostgresErrorLike;
    const code = pgErr.code;

    // 22P02: invalid input syntax for type (e.g. invalid UUID or integer)
    if (code === "22P02") {
      res.status(400).json({
        success: false,
        error: {
          message: "Invalid input syntax or identifier format.",
          code: "INVALID_IDENTIFIER",
          statusCode: 400,
        },
        meta: { requestId, timestamp: new Date().toISOString() },
      });
      return;
    }

    // 23505: unique_violation
    if (code === "23505") {
      res.status(409).json({
        success: false,
        error: {
          message: "A record with this identifier or unique attribute already exists.",
          code: "DUPLICATE_RECORD",
          statusCode: 409,
        },
        meta: { requestId, timestamp: new Date().toISOString() },
      });
      return;
    }

    // 23503: foreign_key_violation
    if (code === "23503") {
      res.status(400).json({
        success: false,
        error: {
          message: "Referenced record does not exist or has been removed.",
          code: "FOREIGN_KEY_VIOLATION",
          statusCode: 400,
        },
        meta: { requestId, timestamp: new Date().toISOString() },
      });
      return;
    }

    // 23514: check_violation
    if (code === "23514") {
      res.status(422).json({
        success: false,
        error: {
          message: "Data constraint check violation.",
          code: "CONSTRAINT_VIOLATION",
          statusCode: 422,
        },
        meta: { requestId, timestamp: new Date().toISOString() },
      });
      return;
    }

    // 22003: numeric_value_out_of_range
    if (code === "22003") {
      res.status(400).json({
        success: false,
        error: {
          message: "Numeric value is out of permissible range.",
          code: "NUMERIC_OUT_OF_RANGE",
          statusCode: 400,
        },
        meta: { requestId, timestamp: new Date().toISOString() },
      });
      return;
    }
  }

  // 4. Unhandled / Unexpected Errors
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
