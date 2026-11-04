import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";

import { AppError } from "../../src/common/errors/app-error.js";
import { errorHandler } from "../../src/middleware/error-handler.js";
import { requestIdMiddleware } from "../../src/middleware/request-id.js";

describe("Centralized Error Handler", () => {
  function createErrorApp() {
    const app = express();
    app.use(requestIdMiddleware);
    app.get("/test-app-error", (_req, _res, next) => {
      next(new AppError("Custom operational error", 400, "BAD_REQUEST_ERROR"));
    });
    app.get("/test-500", (_req, _res, next) => {
      next(new Error("Unexpected crash"));
    });
    app.use(errorHandler);
    return app;
  }

  it("should handle operational AppError correctly", async () => {
    const app = createErrorApp();
    const res = await request(app).get("/test-app-error");

    expect(res.status).toBe(400);
    expect(res.body).toMatchObject({
      success: false,
      error: {
        message: "Custom operational error",
        code: "BAD_REQUEST_ERROR",
        statusCode: 400,
      },
    });
    expect(res.body.meta.requestId).toBeDefined();
  });

  it("should handle unhandled native errors with 500 response", async () => {
    const app = createErrorApp();
    const res = await request(app).get("/test-500");

    expect(res.status).toBe(500);
    expect(res.body).toMatchObject({
      success: false,
      error: {
        message: "An unexpected internal server error occurred",
        code: "INTERNAL_SERVER_ERROR",
        statusCode: 500,
      },
    });
    expect(res.body.meta.requestId).toBeDefined();
  });
});
