import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

import { createApp } from "../../src/app.js";
import { authRepository } from "../../src/modules/auth/auth.repository.js";
import { demoService } from "../../src/modules/demo/demo.service.js";

const app = createApp();
const customer = { name: "Test Customer", phone: "+91 98765 43210", city: "Chennai" };
const draft = {
  reference: "00017",
  principalPaise: "105050",
  rate: "1.5",
  ratePeriod: "monthly",
  pledgeDate: "2026-11-21",
  items: [{ description: "Gold ring", metal: "gold", grossWeight: "9.250" }],
};

async function demo() {
  const response = await request(app).post("/api/v1/demo/session");
  expect(response.status).toBe(201);
  const { token, shopId } = response.body.data as { token: string; shopId: string };
  return { token, shopId, base: "/api/v1/shops/" + shopId };
}

beforeEach(() => {
  authRepository.resetMemoryStore();
  demoService.resetMemoryStore();
});

describe("Shop operational records", () => {
  it("applies authentication, approval and shop authorization before reading records", async () => {
    expect((await request(app).get("/api/v1/shops/shop/customers")).status).toBe(401);
    expect(
      (
        await request(app)
          .get("/api/v1/shops/shop/customers")
          .set("x-test-clerk-user-id", "draft_account")
      ).status,
    ).toBe(403);

    const approved = await authRepository.upsertUser({
      clerkUserId: "approved_owner",
      email: "owner@example.test",
      accessStatus: "approved",
    });
    const { shopId } = await authRepository.createShopWithOwner({
      name: "Authorized shop",
      ownerId: approved.id,
    });
    expect(
      (
        await request(app)
          .get("/api/v1/shops/unassigned/customers")
          .set("x-test-clerk-user-id", approved.clerkUserId)
      ).status,
    ).toBe(403);

    const previous = await demo();
    demoService.resetMemoryStore();
    expect(
      (
        await request(app)
          .get("/api/v1/shops/" + shopId + "/customers")
          .set("x-test-clerk-user-id", approved.clerkUserId)
          .set("x-demo-token", previous.token)
      ).status,
    ).toBe(401);
  });

  it("creates, searches and edits customers only within the current demo", async () => {
    const first = await demo();
    const second = await demo();
    const created = await request(app)
      .post(first.base + "/customers")
      .set("x-demo-token", first.token)
      .send(customer);
    expect(created.status).toBe(201);
    const id = created.body.data.id;
    const edited = await request(app)
      .patch(first.base + "/customers/" + id)
      .set("x-demo-token", first.token)
      .send({ ...customer, name: "Updated Customer" });
    expect(edited.status).toBe(200);
    const search = await request(app)
      .get(first.base + "/customers")
      .query({ q: "updated" })
      .set("x-demo-token", first.token);
    expect(search.status).toBe(200);
    expect(search.body.data.records).toMatchObject([{ id, name: "Updated Customer" }]);
    expect(
      (
        await request(app)
          .get(first.base + "/customers/" + id)
          .set("x-demo-token", second.token)
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .get(second.base + "/customers/" + id)
          .set("x-demo-token", second.token)
      ).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .post(first.base + "/customers")
          .set("x-demo-token", first.token)
          .send({ ...customer, aadhaar: "unsupported" })
      ).status,
    ).toBe(400);
  });

  it("keeps demo notifications and live-only team or settings controls isolated", async () => {
    const session = await demo();
    const feed = await request(app)
      .get(session.base + "/notifications")
      .set("x-demo-token", session.token);
    expect(feed.status).toBe(200);
    expect(feed.body.data).toEqual({ items: [], unreadCount: 0 });
    expect(
      (
        await request(app)
          .post(session.base + "/notifications/read")
          .set("x-demo-token", session.token)
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .get(session.base + "/team")
          .set("x-demo-token", session.token)
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .patch(session.base + "/settings")
          .set("x-demo-token", session.token)
          .send({ name: "Handover" })
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .post("/api/v1/auth/shops/" + session.shopId + "/invitations")
          .set("x-demo-token", session.token)
          .send({ email: "invite@example.test", role: "cashier" })
      ).status,
    ).toBe(403);
  });

  it("saves exact draft terms, requires a shop-local customer and rejects duplicate references", async () => {
    const first = await demo();
    const second = await demo();
    const created = await request(app)
      .post(first.base + "/customers")
      .set("x-demo-token", first.token)
      .send(customer);
    const body = { ...draft, customerId: created.body.data.id };
    expect(
      (
        await request(app)
          .post(second.base + "/pawns")
          .set("x-demo-token", second.token)
          .send(body)
      ).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .post(first.base + "/pawns")
          .set("x-demo-token", first.token)
          .send({ ...body, principalPaise: "105.05" })
      ).status,
    ).toBe(400);
    const record = await request(app)
      .post(first.base + "/pawns")
      .set("x-demo-token", first.token)
      .send(body);
    expect(record.status).toBe(201);
    const stored = await request(app)
      .get(first.base + "/pawns/" + record.body.data.id)
      .set("x-demo-token", first.token);
    expect(stored.body.data).toMatchObject(draft);
    expect(
      (
        await request(app)
          .post(first.base + "/pawns")
          .set("x-demo-token", first.token)
          .send(body)
      ).status,
    ).toBe(409);

    const reset = await request(app).post("/api/v1/demo/reset").set("x-demo-token", first.token);
    expect(reset.status).toBe(200);
    expect(reset.body.data.dashboard.payments).toHaveLength(3);
    expect(
      (
        await request(app)
          .get(first.base + "/pawns/" + record.body.data.id)
          .set("x-demo-token", first.token)
      ).status,
    ).toBe(404);
    expect(
      (await request(app).get("/api/v1/demo/workspace").set("x-demo-token", second.token)).body.data
        .shop.id,
    ).toBe(second.shopId);
  });
});
