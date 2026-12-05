import { beforeEach, describe, expect, it } from "vitest";

import { env } from "../../src/config/env.js";
import { authRepository } from "../../src/modules/auth/auth.repository.js";
import { demoService } from "../../src/modules/demo/demo.service.js";
import {
  operationsRepository,
  type OperationsScope,
} from "../../src/modules/operations/operations.repository.js";
import { s3Service } from "../../src/modules/uploads/s3.service.js";

describe("Milestone 2B Operations & Uploads Unit Tests", () => {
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

  describe("Shop Settings Management", () => {
    it("retrieves default shop settings", async () => {
      const settings = await operationsRepository.getShopSettings(scope);
      expect(settings).toBeDefined();
      expect(settings.name).toBe("Sri Lakshmi Pawn Brokers");
      expect(settings.code).toBe("SLP");
      expect(settings.defaultMonthlyRate).toBe("1.5");
    });

    it("updates shop profile, statutory license and address fields", async () => {
      const updated = await operationsRepository.updateShopSettings(scope, {
        name: "Sri Krishna Jewellers & Pawnbrokers",
        code: "SKP",
        phone: "9876543210",
        email: "contact@krishnajewellers.test",
        licenseNumber: "TN/PBL/2026/889",
        gstin: "33ABCDE1234F1Z5",
        address: "42 Bazaar Street",
        city: "Madurai",
        state: "Tamil Nadu",
        pincode: "625001",
        defaultMonthlyRate: "1.75",
        termsAndConditions: "Pledged items subject to statutory 12-month redemption period.",
      });

      expect(updated.name).toBe("Sri Krishna Jewellers & Pawnbrokers");
      expect(updated.licenseNumber).toBe("TN/PBL/2026/889");
      expect(updated.gstin).toBe("33ABCDE1234F1Z5");
      expect(updated.phone).toBe("9876543210");
      expect(updated.defaultMonthlyRate).toBe("1.75");
      expect(updated.termsAndConditions).toContain("statutory 12-month redemption period");

      // Verify persistence
      const retrieved = await operationsRepository.getShopSettings(scope);
      expect(retrieved.licenseNumber).toBe("TN/PBL/2026/889");
      expect(retrieved.defaultMonthlyRate).toBe("1.75");
    });
  });

  describe("Dashboard and Reports Summary", () => {
    it("calculates live dashboard summary with metrics and timeSeries", async () => {
      const dashboard = await operationsRepository.getDashboard(scope, "last_7_days");

      expect(dashboard).toBeDefined();
      expect(dashboard.outstandingPrincipalPaise).toBeDefined();
      expect(typeof dashboard.activeLoansCount).toBe("number");
      expect(typeof dashboard.heldPledgedItemsCount).toBe("number");
      expect(Array.isArray(dashboard.timeSeries)).toBe(true);
      expect(Array.isArray(dashboard.recentActivity)).toBe(true);
    });

    it("generates cash flow reports for different time periods", async () => {
      const todayReport = await operationsRepository.getReports(scope, { period: "today" });
      expect(todayReport.period).toBe("today");
      expect(todayReport.totalDisbursedPaise).toBeDefined();
      expect(todayReport.totalCollectedPaise).toBeDefined();

      const monthReport = await operationsRepository.getReports(scope, { period: "this_month" });
      expect(monthReport.period).toBe("this_month");
      expect(monthReport.startDate).toBeDefined();
      expect(monthReport.endDate).toBeDefined();
    });
  });

  describe("S3 Upload Security & Invariants", () => {
    it("generates upload ticket for collateral photographs with correct folder structure", async () => {
      const ticket = await s3Service.createUploadSignature(demoShopId, {
        target: "collateral",
        folder: `girvii/shops/${demoShopId}/collateral`,
      });

      expect(ticket).toBeDefined();
      expect(ticket.mode).toBe("mock"); // Offline / no env vars set in tests
      expect(ticket.folder).toBe(`girvii/shops/${demoShopId}/collateral`);
      expect(ticket.key).toContain(`girvii/shops/${demoShopId}/collateral/`);
    });

    it("generates presigned S3 uploadUrl and viewUrl when S3 credentials are configured", async () => {
      const prevKeyId = env.AWS_ACCESS_KEY_ID;
      const prevSecret = env.AWS_SECRET_ACCESS_KEY;
      const prevRegion = env.AWS_REGION;
      const prevEndpoint = env.AWS_ENDPOINT_URL_S3;
      const prevBucket = env.S3_BUCKET;

      try {
        env.AWS_ACCESS_KEY_ID = "test-access-key";
        env.AWS_SECRET_ACCESS_KEY = "test-secret-key";
        env.AWS_REGION = "us-east-1";
        env.AWS_ENDPOINT_URL_S3 = "https://s3.example.test";
        env.S3_BUCKET = "assets";

        const ticket = await s3Service.createUploadSignature(demoShopId, {
          target: "collateral",
          folder: `girvii/shops/${demoShopId}/collateral`,
          fileName: "ring.jpg",
          contentType: "image/jpeg",
        });

        expect(ticket.mode).toBe("s3");
        expect(ticket.bucket).toBe("assets");
        expect(ticket.key).toMatch(
          new RegExp(`^girvii/shops/${demoShopId}/collateral/.+-ring\\.jpg$`),
        );
        expect(ticket.uploadUrl).toContain("https://s3.example.test/assets/");
        expect(ticket.uploadUrl).toContain("X-Amz-Signature=");
        expect(ticket.viewUrl).toContain("https://s3.example.test/assets/");
        expect(ticket.viewUrl).toContain("X-Amz-Signature=");
      } finally {
        env.AWS_ACCESS_KEY_ID = prevKeyId;
        env.AWS_SECRET_ACCESS_KEY = prevSecret;
        env.AWS_REGION = prevRegion;
        env.AWS_ENDPOINT_URL_S3 = prevEndpoint;
        env.S3_BUCKET = prevBucket;
      }
    });

    it("strictly blocks customer portrait uploads under AGENTS.md compliance rules", async () => {
      await expect(
        s3Service.createUploadSignature(demoShopId, {
          target: "customer_portrait" as unknown as "collateral",
          folder: `girvii/shops/${demoShopId}/portraits`,
        }),
      ).rejects.toThrow(
        "Customer portrait storage is prohibited under compliance safeguards (AGENTS.md).",
      );
    });
  });
});
