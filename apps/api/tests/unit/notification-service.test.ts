import { beforeEach, describe, expect, it } from "vitest";

import { authRepository } from "../../src/modules/auth/auth.repository.js";
import { demoService } from "../../src/modules/demo/demo.service.js";
import { notificationService } from "../../src/modules/notifications/notification.service.js";
import type { OperationsScope } from "../../src/modules/operations/operations.repository.js";

describe("NotificationService Unit Tests", () => {
  let demoShopId: string;
  let demoToken: string;
  let scope: OperationsScope;

  beforeEach(async () => {
    authRepository.resetMemoryStore();
    demoService.resetMemoryStore();
    const demo = await demoService.createSession();
    demoShopId = demo.shopId;
    demoToken = demo.token;
    scope = {
      shopId: demoShopId,
      user: {
        id: "demo_owner",
        email: "owner@example.test",
        displayName: "Shop Owner",
        role: "shop_owner",
        status: "active",
      },
      demoToken,
    };
  });

  it("creates typed operational notifications and verifies content", async () => {
    const created = await notificationService.createNotification({
      shopId: demoShopId,
      kind: "pawn_loan_issued",
      title: "New Pawn Loan Issued",
      message: "Ticket #TKT-001 issued for ₹10,000.00.",
      recordId: "loan-123",
      navigationPath: "/pawn-tickets/loan-123",
      metadata: { principalPaise: "1000000", ticketReference: "TKT-001" },
      dedupeKey: "loan_issued:loan-123",
      demoToken,
    });

    expect(created.count).toBe(1);
    expect(created.ids).toHaveLength(1);

    const feed = await notificationService.listNotifications(scope);

    expect(feed.items).toHaveLength(1);
    expect(feed.items[0].title).toBe("New Pawn Loan Issued");
    expect(feed.items[0].kind).toBe("pawn_loan_issued");
    expect(feed.items[0].navigationPath).toBe("/pawn-tickets/loan-123");
    expect(feed.unreadCount).toBe(1);
  });

  it("enforces deduplication when a dedupeKey is provided", async () => {
    const res1 = await notificationService.createNotification({
      shopId: demoShopId,
      kind: "pawn_inactivity_review_required",
      title: "Pawn Loan Inactive for 12 Months",
      message: "Ticket #TKT-001 has had no payment activity for 12 months.",
      recordId: "loan-123",
      dedupeKey: "inactivity_review:loan-123:2026-01-01",
      demoToken,
    });

    const res2 = await notificationService.createNotification({
      shopId: demoShopId,
      kind: "pawn_inactivity_review_required",
      title: "Pawn Loan Inactive for 12 Months",
      message: "Ticket #TKT-001 has had no payment activity for 12 months.",
      recordId: "loan-123",
      dedupeKey: "inactivity_review:loan-123:2026-01-01",
      demoToken,
    });

    expect(res1.count).toBe(1);
    expect(res2.count).toBe(0);

    const feed = await notificationService.listNotifications(scope);
    expect(feed.items).toHaveLength(1);
    expect(feed.unreadCount).toBe(1);
  });

  it("marks individual and all notifications as read", async () => {
    const n1 = await notificationService.createNotification({
      shopId: demoShopId,
      kind: "pawn_loan_issued",
      title: "Notification 1",
      message: "Message 1",
      demoToken,
    });

    await notificationService.createNotification({
      shopId: demoShopId,
      kind: "pawn_payment_received",
      title: "Notification 2",
      message: "Message 2",
      demoToken,
    });

    let feed = await notificationService.listNotifications(scope);
    expect(feed.unreadCount).toBe(2);

    // Mark single notification read
    await notificationService.markAsRead(scope, n1.ids[0]);

    feed = await notificationService.listNotifications(scope);
    expect(feed.unreadCount).toBe(1);
    expect(feed.items.find((n) => n.id === n1.ids[0])?.readAt).toBeTruthy();

    // Mark all read
    await notificationService.markAsRead(scope);

    feed = await notificationService.listNotifications(scope);
    expect(feed.unreadCount).toBe(0);
    expect(feed.items.every((n) => n.readAt)).toBe(true);
  });

  it("maintains strict shop isolation across tenants", async () => {
    await notificationService.createNotification({
      shopId: demoShopId,
      kind: "pawn_loan_issued",
      title: "Shop 1 Notification",
      message: "For Shop 1",
      demoToken,
    });

    const otherShop = await demoService.createSession();
    const otherScope: OperationsScope = {
      shopId: otherShop.shopId,
      user: {
        id: "demo_owner_2",
        email: "owner2@example.test",
        displayName: "Shop Owner 2",
        role: "shop_owner",
        status: "active",
      },
      demoToken: otherShop.token,
    };

    await notificationService.createNotification({
      shopId: otherShop.shopId,
      kind: "pawn_loan_issued",
      title: "Shop 2 Notification",
      message: "For Shop 2",
      demoToken: otherShop.token,
    });

    const feed1 = await notificationService.listNotifications(scope);
    expect(feed1.items).toHaveLength(1);
    expect(feed1.items[0].title).toBe("Shop 1 Notification");

    const feed2 = await notificationService.listNotifications(otherScope);
    expect(feed2.items).toHaveLength(1);
    expect(feed2.items[0].title).toBe("Shop 2 Notification");
  });

  it("paginates notifications according to limit while preserving total unread count", async () => {
    for (let i = 1; i <= 5; i++) {
      await notificationService.createNotification({
        shopId: demoShopId,
        kind: "pawn_loan_issued",
        title: `Loan Notification ${i}`,
        message: `Message for loan ${i}`,
        demoToken,
      });
    }

    const feed = await notificationService.listNotifications(scope, 2);
    expect(feed.items).toHaveLength(2);
    expect(feed.unreadCount).toBe(5);
  });

  it("validates notification ID format on markAsRead", async () => {
    await expect(notificationService.markAsRead(scope, "invalid-not-a-uuid")).rejects.toThrow(
      "Notification not found.",
    );
  });
});
