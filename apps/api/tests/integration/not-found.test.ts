import request from "supertest";
import { describe, expect, it } from "vitest";

import { createApp } from "../../src/app.js";

describe("404 Not Found Middleware", () => {
  const app = createApp();

  it("should return 404 for unknown endpoints", async () => {
    const res = await request(app).get("/api/v1/non-existent-route");

    expect(res.status).toBe(404);
    expect(res.body).toMatchObject({
      success: false,
      error: {
        code: "NOT_FOUND",
        statusCode: 404,
      },
    });
    expect(res.headers["x-request-id"]).toBeDefined();
    expect(res.body.meta.requestId).toBeDefined();
  });
});
