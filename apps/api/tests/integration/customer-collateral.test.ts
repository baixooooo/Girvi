import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";

import { createApp } from "../../src/app.js";
import { authRepository } from "../../src/modules/auth/auth.repository.js";
import { demoService } from "../../src/modules/demo/demo.service.js";

const app = createApp();

async function createDemoShop() {
  const response = await request(app).post("/api/v1/demo/session");
  expect(response.status).toBe(201);
  const { token, shopId } = response.body.data as { token: string; shopId: string };
  return { token, shopId, base: `/api/v1/shops/${shopId}` };
}

beforeEach(() => {
  authRepository.resetMemoryStore();
  demoService.resetMemoryStore();
});

describe("Customer Management, Multi-Collateral & Repayments", () => {
  it("creates customer with expanded fields and performs strict validation", async () => {
    const shop = await createDemoShop();

    // 1. Valid customer with full metadata
    const validCustomer = {
      name: "Lakshmi Narayanan",
      phone: "+91 98765 43210",
      alternatePhone: "+91 98765 00000",
      address: "124 South Car Street",
      city: "Madurai",
      state: "Tamil Nadu",
      pincode: "625001",
      dateOfBirth: "1988-06-15",
      notes: "Known patron introduced by shop elder",
      photoUrl: "data:image/jpeg;base64,samplephoto",
      identityType: "pan",
      identityNumberLast4: "5678",
    };

    const res = await request(app)
      .post(`${shop.base}/customers`)
      .set("x-demo-token", shop.token)
      .send(validCustomer);

    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      name: "Lakshmi Narayanan",
      phone: "+91 98765 43210",
      alternatePhone: "+91 98765 00000",
      address: "124 South Car Street",
      city: "Madurai",
      state: "Tamil Nadu",
      pincode: "625001",
      dateOfBirth: "1988-06-15",
      identityType: "pan",
      identityNumberLast4: "5678",
    });

    const customerId = res.body.data.id;

    // 2. Invalid phone number fails with 400
    const invalidPhoneRes = await request(app)
      .post(`${shop.base}/customers`)
      .set("x-demo-token", shop.token)
      .send({ ...validCustomer, phone: "12345" });
    expect(invalidPhoneRes.status).toBe(400);

    // 3. Invalid pincode fails with 400
    const invalidPinRes = await request(app)
      .post(`${shop.base}/customers`)
      .set("x-demo-token", shop.token)
      .send({ ...validCustomer, pincode: "INVALID" });
    expect(invalidPinRes.status).toBe(400);

    // 4. Missing required name fails with 400
    const missingNameRes = await request(app)
      .post(`${shop.base}/customers`)
      .set("x-demo-token", shop.token)
      .send({ ...validCustomer, name: "" });
    expect(missingNameRes.status).toBe(400);

    // 5. Update customer
    const updateRes = await request(app)
      .patch(`${shop.base}/customers/${customerId}`)
      .set("x-demo-token", shop.token)
      .send({ ...validCustomer, city: "Coimbatore", notes: "Updated address and city" });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.city).toBe("Coimbatore");
    expect(updateRes.body.data.notes).toBe("Updated address and city");
  });

  it("handles multi-collateral items, retrieves inventory, and isolates collateral between shops", async () => {
    const shop1 = await createDemoShop();
    const shop2 = await createDemoShop();

    // Create customer in shop 1
    const custRes = await request(app)
      .post(`${shop1.base}/customers`)
      .set("x-demo-token", shop1.token)
      .send({ name: "Saravanan", phone: "+91 98765 11111", city: "Madurai" });
    const customerId = custRes.body.data.id;

    // Create multi-item pawn ticket in shop 1
    const multiItemTicket = {
      customerId,
      reference: "TKT-MULTI-101",
      principalPaise: "15000000", // 1,50,000 INR
      rate: "1.5",
      ratePeriod: "monthly",
      pledgeDate: "2026-11-21",
      items: [
        {
          description: "22K Gold Bangles (Pair)",
          category: "bangle",
          metal: "gold",
          grossWeight: "32.400",
          netWeight: "31.800",
          purity: "916 (22K)",
          appraisedValuePaise: "18000000",
          conditionNotes: "Intact hallmark, no stones",
          storageReference: "Safe 1 - Tray A - Box 12",
          photos: ["data:image/jpeg;base64,banglephoto"],
        },
        {
          description: "22K Gold Rope Chain",
          category: "chain",
          metal: "gold",
          grossWeight: "16.200",
          netWeight: "16.200",
          purity: "916 (22K)",
          appraisedValuePaise: "9000000",
          conditionNotes: "Sturdy clasp",
          storageReference: "Safe 1 - Tray A - Box 13",
          photos: [],
        },
      ],
    };

    const ticketRes = await request(app)
      .post(`${shop1.base}/pawns`)
      .set("x-demo-token", shop1.token)
      .send(multiItemTicket);
    expect(ticketRes.status).toBe(201);

    // Retrieve inventory in shop 1
    const invRes1 = await request(app)
      .get(`${shop1.base}/inventory`)
      .set("x-demo-token", shop1.token);
    expect(invRes1.status).toBe(200);
    expect(invRes1.body.data.records.length).toBeGreaterThanOrEqual(2);

    const foundBangle = invRes1.body.data.records.find(
      (item: { description: string }) => item.description === "22K Gold Bangles (Pair)",
    );
    expect(foundBangle).toBeDefined();
    expect(foundBangle.category).toBe("bangle");
    expect(foundBangle.storageReference).toBe("Safe 1 - Tray A - Box 12");
    expect(foundBangle.photos).toHaveLength(1);

    // Verify shop 2 inventory does not leak shop 1 items
    const invRes2 = await request(app)
      .get(`${shop2.base}/inventory`)
      .set("x-demo-token", shop2.token);
    expect(invRes2.status).toBe(200);
    const leakedItem = invRes2.body.data.records.find(
      (item: { description: string }) => item.description === "22K Gold Bangles (Pair)",
    );
    expect(leakedItem).toBeUndefined();

    // Verify customer profile in shop 1 includes pawnTickets and collateralItems
    const profileRes = await request(app)
      .get(`${shop1.base}/customers/${customerId}`)
      .set("x-demo-token", shop1.token);
    expect(profileRes.status).toBe(200);
    expect(profileRes.body.data.pawnTickets).toHaveLength(1);
    expect(profileRes.body.data.collateralItems).toHaveLength(2);
    expect(profileRes.body.data.activeTicketCount).toBe(1);
    expect(profileRes.body.data.totalPrincipalPaise).toBe("15000000");

    // Shop 2 cannot view shop 1 customer profile
    const foreignProfileRes = await request(app)
      .get(`${shop2.base}/customers/${customerId}`)
      .set("x-demo-token", shop2.token);
    expect(foreignProfileRes.status).toBe(404);
  });

  it("records repayments, lists shop payment history, and rejects invalid tickets", async () => {
    const shop = await createDemoShop();

    // Register customer and ticket
    const custRes = await request(app)
      .post(`${shop.base}/customers`)
      .set("x-demo-token", shop.token)
      .send({ name: "Anitha", phone: "+91 98765 22222", city: "Chennai" });
    const customerId = custRes.body.data.id;

    const ticketRes = await request(app)
      .post(`${shop.base}/pawns`)
      .set("x-demo-token", shop.token)
      .send({
        customerId,
        reference: "TKT-PAY-001",
        principalPaise: "5000000",
        rate: "1.5",
        ratePeriod: "monthly",
        pledgeDate: "2026-11-21",
        items: [{ description: "Silver Kolusu", metal: "silver", grossWeight: "80.000" }],
      });
    const draftId = ticketRes.body.data.id;

    // Post repayment
    const paymentPayload = {
      pawnDraftId: draftId,
      amountPaise: "250000", // 2,500 INR
      paymentMethod: "upi",
      paymentDate: "2026-11-21",
      transactionReference: "UPI-REF-998877",
      notes: "Part interest repayment",
    };

    const payRes = await request(app)
      .post(`${shop.base}/payments`)
      .set("x-demo-token", shop.token)
      .send(paymentPayload);
    expect(payRes.status).toBe(201);
    expect(payRes.body.data).toMatchObject({
      amountPaise: "250000",
      paymentMethod: "upi",
      transactionReference: "UPI-REF-998877",
      notes: "Part interest repayment",
    });

    // List payments
    const listRes = await request(app)
      .get(`${shop.base}/payments`)
      .set("x-demo-token", shop.token);
    expect(listRes.status).toBe(200);
    expect(listRes.body.data.records).toHaveLength(1);
    expect(listRes.body.data.records[0].amountPaise).toBe("250000");

    // Invalid ticket ID rejected
    const invalidPayRes = await request(app)
      .post(`${shop.base}/payments`)
      .set("x-demo-token", shop.token)
      .send({ ...paymentPayload, pawnDraftId: "non-existent-ticket-id" });
    expect(invalidPayRes.status).toBe(404);
  });
});
