import request from "supertest";
import { describe, expect, it } from "vitest";

import { createApp } from "../../src/app.js";

describe("GET /health", () => {
  const app = createApp();

  it("should return 200 OK with valid health status", async () => {
    const res = await request(app).get("/health");

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("status", "ok");
    expect(res.body).toHaveProperty("timestamp");
    expect(res.body).toHaveProperty("uptime");
    expect(res.body).toHaveProperty("environment");
    expect(res.body).toHaveProperty("version");
    expect(res.body).toHaveProperty("services");
  });
});
