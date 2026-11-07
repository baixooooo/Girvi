import { createHash, randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";

import { createDatabaseClient, type DatabaseInstance } from "@girvii/database";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

import { createApp } from "../../src/app.js";

const databaseState = vi.hoisted(() => ({ database: null as DatabaseInstance | null }));
vi.mock("../../src/infrastructure/database.js", () => ({
  getDatabase: () => databaseState.database,
}));

const testUrl = process.env.GIRVII_PG_TEST_URL;
const app = createApp();
const migrations = new URL("../../../../packages/database/drizzle/", import.meta.url);
const legacyToken = "inv_" + "a".repeat(32);
const ownerAId = crypto.randomUUID();
const ownerBId = crypto.randomUUID();
const employeeId = crypto.randomUUID();
const invitedId = crypto.randomUUID();
const adminId = crypto.randomUUID();
const applicantId = crypto.randomUUID();
const shopA = crypto.randomUUID();
const shopB = crypto.randomUUID();
const accessRequestId = crypto.randomUUID();
const base = (shop: string) => "/api/v1/shops/" + shop;
const identity = "x-test-clerk-user-id";
const hash = (token: string) => createHash("sha256").update(token).digest("hex");

function connect(url: URL, max = 1) {
  return createDatabaseClient({ connectionString: url.toString(), max });
}

describe.runIf(Boolean(testUrl))("PostgreSQL workspace", () => {
  const suffix = randomBytes(8).toString("hex");
  const name = "girvii_test_" + suffix;
  const role = "girvii_app_" + suffix;
  const password = randomBytes(24).toString("hex");
  let admin: DatabaseInstance | undefined;
  let scratch: DatabaseInstance | undefined;
  let restricted: DatabaseInstance | undefined;
  let databaseCreated = false;
  let roleCreated = false;

  beforeAll(async () => {
    const url = new URL(testUrl ?? "");
    if (
      !["postgres:", "postgresql:"].includes(url.protocol) ||
      !["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
    ) {
      throw new Error("GIRVII_PG_TEST_URL must target an isolated loopback PostgreSQL server.");
    }

    admin = connect(url);
    await admin.client`CREATE DATABASE ${admin.client(name)}`;
    databaseCreated = true;
    // These SQL identifiers and the password consist only of fixed prefixes and generated hex.
    await admin.client.unsafe(
      "CREATE ROLE " + role + " LOGIN NOSUPERUSER NOBYPASSRLS PASSWORD '" + password + "'",
    );
    roleCreated = true;
    url.pathname = "/" + name;
    scratch = connect(url);

    const journal = JSON.parse(
      await readFile(new URL("meta/_journal.json", migrations), "utf8"),
    ) as {
      entries: { tag: string }[];
    };
    for (const { tag } of journal.entries) {
      const migration = await readFile(new URL(tag + ".sql", migrations), "utf8");
      if (tag === "0002_invitation_token_hash") {
        await scratch.client`
          INSERT INTO users (id, clerk_user_id, email, access_status) VALUES
            (${ownerAId}, 'pg_owner_a', 'owner-a@example.test', 'approved'),
            (${ownerBId}, 'pg_owner_b', 'owner-b@example.test', 'approved'),
            (${employeeId}, 'pg_employee', 'employee@example.test', 'approved'),
            (${invitedId}, 'pg_invited', 'invitee@example.test', 'draft'),
            (${applicantId}, 'pg_applicant', 'applicant@example.test', 'pending')
        `;
        await scratch.client`
          INSERT INTO users (id, clerk_user_id, email, role, access_status)
            VALUES (${adminId}, 'pg_platform_admin', 'admin@example.test', 'platform_admin', 'approved')
        `;
        await scratch.client`
          INSERT INTO shops (id, name, owner_id) VALUES
            (${shopA}, 'Shop A', ${ownerAId}), (${shopB}, 'Shop B', ${ownerBId})
        `;
        await scratch.client`
          INSERT INTO shop_memberships (shop_id, user_id, role, permissions) VALUES
            (${shopA}, ${ownerAId}, 'owner', '["*"]'), (${shopB}, ${ownerBId}, 'owner', '["*"]'),
            (${shopA}, ${employeeId}, 'cashier', '["customers:read"]')
        `;
        await scratch.client`
          INSERT INTO access_requests (id, user_id, business_name, city, state, operations_data, status, submitted_at)
            VALUES (${accessRequestId}, ${applicantId}, 'Applicant shop', 'Chennai', 'Tamil Nadu', '{}', 'pending', now())
        `;
        await scratch.client`
          INSERT INTO shop_invitations (shop_id, email, role, token, invited_by, expires_at)
            VALUES (${shopA}, 'legacy@example.test', 'cashier', ${legacyToken}, ${ownerAId}, now() + interval '1 day')
        `;
      }
      await scratch.client.begin(async (sql) => {
        for (const statement of migration.split("--> statement-breakpoint")) {
          if (statement.trim()) await sql.unsafe(statement);
        }
      });
    }

    await scratch.client`GRANT USAGE ON SCHEMA public TO ${scratch.client(role)}`;
    await scratch.client`GRANT SELECT, INSERT, UPDATE ON ALL TABLES IN SCHEMA public TO ${scratch.client(role)}`;
    url.username = role;
    url.password = password;
    databaseState.database = connect(url, 4);
    restricted = connect(url);
  }, 30_000);

  afterAll(async () => {
    try {
      await Promise.all([scratch?.close(), databaseState.database?.close(), restricted?.close()]);
      databaseState.database = null;
      if (admin && databaseCreated) await admin.client`DROP DATABASE ${admin.client(name)}`;
      if (admin && roleCreated) await admin.client`DROP ROLE ${admin.client(role)}`;
    } finally {
      await admin?.close();
    }
  }, 30_000);

  it("preserves outstanding invitation links when migrating the stored token to a SHA-256 hash", async () => {
    const migrated = await scratch!
      .client`SELECT token_hash FROM shop_invitations WHERE email = 'legacy@example.test'`;
    expect(migrated).toEqual([{ token_hash: hash(legacyToken) }]);
    const invitation = await request(app).get("/api/v1/invitations/" + legacyToken);
    expect(invitation.status).toBe(200);
    expect(invitation.headers["cache-control"]).toBe("no-store");
    expect(invitation.body.data).toMatchObject({
      shopId: shopA,
      isValid: true,
      expiresAt: expect.stringMatching(/T\d{2}:\d{2}:\d{2}\.\d{3}Z$/),
    });
    expect(invitation.body.data).not.toHaveProperty("token");
    const digestLookup = await request(app).get("/api/v1/invitations/" + hash(legacyToken));
    expect(digestLookup.status).toBe(404);
  });

  it("enforces active membership and permissions and keeps customer records within one shop", async () => {
    const created = await request(app)
      .post(base(shopA) + "/customers")
      .set(identity, "pg_owner_a")
      .send({ name: "Scoped customer" });
    expect(created.status, JSON.stringify(created.body.error)).toBe(201);
    const customerId = created.body.data.id;
    const path = "/customers/" + customerId;
    expect(
      (
        await request(app)
          .get(base(shopA) + path)
          .set(identity, "pg_employee")
      ).status,
    ).toBe(200);
    expect(
      (
        await request(app)
          .get(base(shopA) + path)
          .set(identity, "pg_owner_b")
      ).status,
    ).toBe(403);
    expect(
      (
        await request(app)
          .get(base(shopB) + path)
          .set(identity, "pg_owner_b")
      ).status,
    ).toBe(404);
    expect(
      (
        await request(app)
          .post(base(shopA) + "/customers")
          .set(identity, "pg_employee")
          .send({ name: "Unauthorized write" })
      ).status,
    ).toBe(403);

    const draft = {
      customerId,
      reference: "000010",
      principalPaise: "105050",
      rate: "1.5",
      ratePeriod: "monthly",
      pledgeDate: "2026-11-21",
      items: [{ description: "Gold ring", metal: "gold" }],
    };
    const createDraft = (shop: string, owner: string) =>
      request(app)
        .post(base(shop) + "/pawns")
        .set(identity, owner)
        .send(draft);
    expect((await createDraft(shopB, "pg_owner_b")).status).toBe(404);
    const saved = await createDraft(shopA, "pg_owner_a");
    expect(saved.status, JSON.stringify(saved.body.error)).toBe(201);
    expect(saved.body.data).toMatchObject({ reference: "000010", principalPaise: "105050" });
    expect((await createDraft(shopA, "pg_owner_a")).status).toBe(409);

    await scratch!
      .client`UPDATE shop_memberships SET is_active = false WHERE user_id = ${employeeId} AND shop_id = ${shopA}`;
    expect(
      (
        await request(app)
          .get(base(shopA) + path)
          .set(identity, "pg_employee")
      ).status,
    ).toBe(403);
  });

  it("fails closed on a reused database connection and rejects writes and references across shops", async () => {
    const customerId = crypto.randomUUID();
    const sql = restricted!.client;
    const [account] =
      await sql`SELECT rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user`;
    expect(account).toMatchObject({ rolsuper: false, rolbypassrls: false });

    await sql.begin(async (tx) => {
      await tx`SELECT set_config('girvii.shop_id', ${shopA}, true)`;
      await tx`INSERT INTO customers (id, shop_id, name) VALUES (${customerId}, ${shopA}, 'Scoped connection record')`;
      expect(await tx`SELECT id FROM customers WHERE id = ${customerId}`).toHaveLength(1);
    });
    expect(await sql`SELECT id FROM customers WHERE id = ${customerId}`).toHaveLength(0);

    await expect(
      sql.begin(async (tx) => {
        await tx`SELECT set_config('girvii.shop_id', ${shopB}, true)`;
        expect(await tx`SELECT id FROM customers WHERE id = ${customerId}`).toHaveLength(0);
        await tx`INSERT INTO customers (shop_id, name) VALUES (${shopA}, 'Wrong shop')`;
      }),
    ).rejects.toMatchObject({ code: "42501" });
    await expect(
      sql.begin(async (tx) => {
        await tx`SELECT set_config('girvii.shop_id', ${shopB}, true)`;
        await tx`INSERT INTO pawn_drafts (shop_id, customer_id, reference, principal_paise, rate, rate_period, pledge_date, items)
        VALUES (${shopB}, ${customerId}, 'cross-shop-reference', 10000, '1.5', 'monthly', '2026-11-21', '[]')`;
      }),
    ).rejects.toMatchObject({ code: "23503" });
    expect(await sql`SELECT id FROM customers WHERE id = ${customerId}`).toHaveLength(0);
  });

  it("accepts an invitation once under concurrency and delivers a private notification to the inviter", async () => {
    const response = await request(app)
      .post("/api/v1/auth/shops/" + shopA + "/invitations")
      .set(identity, "pg_owner_a")
      .send({ email: "invitee@example.test", role: "cashier" });
    expect(response.status, JSON.stringify(response.body.error)).toBe(201);
    expect(response.headers["cache-control"]).toBe("no-store");
    const { id, token } = response.body.data as { id: string; token: string };
    expect(token).toMatch(/^inv_[a-f0-9]{64}$/);
    const records = await scratch!.client`SELECT token_hash FROM shop_invitations WHERE id = ${id}`;
    expect(records).toEqual([{ token_hash: hash(token) }]);

    const accept = () =>
      request(app)
        .post("/api/v1/invitations/" + token + "/accept")
        .set(identity, "pg_invited");
    const results = await Promise.all([accept(), accept()]);
    expect(results.map(({ status }) => status).sort()).toEqual([200, 400]);

    const members = await scratch!
      .client`SELECT id FROM shop_memberships WHERE shop_id = ${shopA} AND user_id = ${invitedId}`;
    expect(members).toHaveLength(1);
    const shopAFeed = await request(app)
      .get(base(shopA) + "/notifications")
      .set(identity, "pg_owner_a");
    expect(shopAFeed.body.data).toMatchObject({
      unreadCount: 1,
      items: [{ kind: "team_joined", readAt: null }],
    });
    const notificationId = shopAFeed.body.data.items[0].id;
    const staffFeed = await request(app)
      .get(base(shopA) + "/notifications")
      .set(identity, "pg_invited");
    expect(staffFeed.body.data).toEqual({ unreadCount: 0, items: [] });
    await request(app)
      .post(base(shopA) + "/notifications/" + notificationId + "/read")
      .set(identity, "pg_invited");
    const before = await request(app)
      .get(base(shopA) + "/notifications")
      .set(identity, "pg_owner_a");
    expect(before.body.data.unreadCount).toBe(1);
    const marked = await request(app)
      .post(base(shopA) + "/notifications/read")
      .set(identity, "pg_owner_a");
    expect(marked.status).toBe(200);
    const after = await request(app)
      .get(base(shopA) + "/notifications")
      .set(identity, "pg_owner_a");
    expect(after.body.data.unreadCount).toBe(0);
    expect(after.body.data.items[0].readAt).toEqual(expect.any(String));
  });

  it("provisions exactly one shop and audit record on concurrent platform approval", async () => {
    const approve = () =>
      request(app)
        .post("/api/v1/admin/access-requests/" + accessRequestId + "/approve")
        .set(identity, "pg_platform_admin")
        .send({ notes: "Verified in PostgreSQL" });
    const [first, second] = await Promise.all([approve(), approve()]);
    expect(first.status, JSON.stringify(first.body.error)).toBe(200);
    expect(second.status, JSON.stringify(second.body.error)).toBe(200);
    expect(first.body.data.createdShopId).toBe(second.body.data.createdShopId);
    const shops = await scratch!.client`SELECT id FROM shops WHERE owner_id = ${applicantId}`;
    expect(shops).toHaveLength(1);
    const entries = await scratch!
      .client`SELECT id FROM system_audit_log WHERE event::jsonb ->> 'requestId' = ${accessRequestId}`;
    expect(entries).toHaveLength(1);
  });

  it("executes core financial operations against isolated PostgreSQL: issuance, balanced journals, repayments, idempotency, RLS, settlement and release", async () => {
    // 1. Create a customer in Shop A
    const custRes = await request(app)
      .post(base(shopA) + "/customers")
      .set(identity, "pg_owner_a")
      .send({ name: "Financial PG Customer", phone: "+91 98401 99999", city: "Chennai" });
    expect(custRes.status).toBe(201);
    const customerId = custRes.body.data.id;

    // 2. Create Pawn Draft with fractional rate (1.75% monthly) and manual reference
    const draftRes = await request(app)
      .post(base(shopA) + "/pawns")
      .set(identity, "pg_owner_a")
      .send({
        customerId,
        reference: "MANUAL-PG-001",
        principalPaise: "105050", // ₹1,050.50
        rate: "1.75",
        ratePeriod: "monthly",
        pledgeDate: "2026-01-01",
        items: [
          {
            description: "22K Gold Ring",
            category: "ring",
            metal: "gold",
            purity: "22K",
            grossWeight: "4.500",
            appraisedValuePaise: "150000",
          },
        ],
      });
    expect(draftRes.status).toBe(201);
    const draftId = draftRes.body.data.id;
    expect(draftRes.body.data.status).toBe("draft");

    // 3. Issue Loan with Idempotency Key
    const issueRes = await request(app)
      .post(base(shopA) + "/pawns/" + draftId + "/issue")
      .set(identity, "pg_owner_a")
      .set("Idempotency-Key", "idemp-pg-issue-01")
      .send({
        maturityDate: "2026-12-31",
        notes: "Gold verified and vaulted.",
      });
    expect(issueRes.status).toBe(201);
    const loan = issueRes.body.data;
    expect(loan.ticketReference).toBe("MANUAL-PG-001");
    expect(loan.outstandingPrincipalPaise).toBe("105050");
    expect(loan.status).toBe("active");

    // 4. Verify balanced double-entry journal transaction for disbursement in PostgreSQL
    const sql = scratch!.client;
    const [disburseTx] = await sql<{ id: string; reference_type: string }[]>`
      SELECT id, reference_type FROM journal_transactions
      WHERE shop_id = ${shopA} AND reference_id = ${loan.id}
    `;
    expect(disburseTx).toBeDefined();
    expect(disburseTx.reference_type).toBe("disbursement");

    const disburseEntries = await sql<{ account_code: string; direction: string; amount_paise: string }[]>`
      SELECT account_code, direction, amount_paise::text AS amount_paise
      FROM journal_entries
      WHERE shop_id = ${shopA} AND transaction_id = ${disburseTx.id}
    `;
    expect(disburseEntries).toHaveLength(2);
    const debit = disburseEntries.find((e) => e.direction === "debit");
    const credit = disburseEntries.find((e) => e.direction === "credit");
    expect(debit).toMatchObject({ account_code: "loans_receivable", amount_paise: "105050" });
    expect(credit).toMatchObject({ account_code: "cash", amount_paise: "105050" });

    // 5. Verify RLS: Shop B cannot access Shop A's loan via API or direct SQL
    const shopBApi = await request(app)
      .get(base(shopB) + "/loans/" + loan.id)
      .set(identity, "pg_owner_b");
    expect(shopBApi.status).toBe(404);

    const restrictedSql = restricted!.client;
    await restrictedSql.begin(async (tx) => {
      await tx`SELECT set_config('girvii.shop_id', ${shopB}, true)`;
      const forbiddenLoan = await tx`SELECT id FROM pawn_loans WHERE id = ${loan.id}`;
      expect(forbiddenLoan).toHaveLength(0);
      const forbiddenJournals = await tx`SELECT id FROM journal_transactions WHERE id = ${disburseTx.id}`;
      expect(forbiddenJournals).toHaveLength(0);
    });

    // 6. Query Live Quote: fractional rate half-up rounding
    // 105,050 paise @ 1.75% monthly:
    // 105,050 * 0.0175 = 1,838.375 paise -> rounds half-up to 1,838 paise
    const quoteRes = await request(app)
      .get(base(shopA) + "/loans/" + loan.id + "/quote")
      .query({ asOfDate: "2026-01-31" }) // Day 30 -> 1 period
      .set(identity, "pg_owner_a");
    expect(quoteRes.status).toBe(200);
    expect(quoteRes.body.data.totalStartedPeriods).toBe(1);
    expect(quoteRes.body.data.totalAccruedInterestPaise).toBe("1838");
    expect(quoteRes.body.data.outstandingInterestDuePaise).toBe("1838");
    expect(quoteRes.body.data.totalPayablePaise).toBe("106888"); // 105,050 + 1,838

    // 7. Post Repayment with Idempotency Key
    const payRes = await request(app)
      .post(base(shopA) + "/payments")
      .set(identity, "pg_owner_a")
      .set("Idempotency-Key", "idemp-pg-pay-01")
      .send({
        loanId: loan.id,
        amountPaise: "50000", // ₹500.00
        paymentMethod: "cash",
        paymentDate: "2026-01-31",
      });
    expect(payRes.status).toBe(201);
    const paymentId = payRes.body.data.id;

    // Verify allocation in PostgreSQL: interest first (1,838 paise to interest, 48,162 paise to principal)
    const [alloc] = await sql<{ principal_paid_paise: string; interest_paid_paise: string }[]>`
      SELECT principal_paid_paise::text, interest_paid_paise::text
      FROM pawn_payment_allocations
      WHERE shop_id = ${shopA} AND payment_id = ${paymentId}
    `;
    expect(alloc.interest_paid_paise).toBe("1838");
    expect(alloc.principal_paid_paise).toBe("48162");

    // Verify journal entries for repayment: Debit cash ₹500, Credit loans_receivable ₹481.62 + interest_income ₹18.38
    const [repayTx] = await sql<{ id: string }[]>`
      SELECT id FROM journal_transactions
      WHERE shop_id = ${shopA} AND reference_id = ${paymentId}
    `;
    const repayEntries = await sql<{ account_code: string; direction: string; amount_paise: string }[]>`
      SELECT account_code, direction, amount_paise::text AS amount_paise
      FROM journal_entries
      WHERE shop_id = ${shopA} AND transaction_id = ${repayTx.id}
    `;
    const totalDebit = repayEntries
      .filter((e) => e.direction === "debit")
      .reduce((sum, e) => sum + BigInt(e.amount_paise), 0n);
    const totalCredit = repayEntries
      .filter((e) => e.direction === "credit")
      .reduce((sum, e) => sum + BigInt(e.amount_paise), 0n);
    expect(totalDebit).toBe(totalCredit); // Balanced!
    expect(totalDebit).toBe(50000n);

    // 8. Replay payment with same Idempotency-Key returns cached response without duplicate entries
    const replayPay = await request(app)
      .post(base(shopA) + "/payments")
      .set(identity, "pg_owner_a")
      .set("Idempotency-Key", "idemp-pg-pay-01")
      .send({
        loanId: loan.id,
        amountPaise: "50000",
        paymentMethod: "cash",
        paymentDate: "2026-01-31",
      });
    expect(replayPay.status).toBe(201);
    expect(replayPay.body.data.id).toBe(paymentId);

    // Check no duplicate journal transactions created
    const allRepayTxs = await sql<{ id: string }[]>`
      SELECT id FROM journal_transactions WHERE shop_id = ${shopA} AND reference_id = ${paymentId}
    `;
    expect(allRepayTxs).toHaveLength(1);

    // 9. Premature settlement rejected
    const earlySettle = await request(app)
      .post(base(shopA) + "/loans/" + loan.id + "/settle")
      .set(identity, "pg_owner_a")
      .send({ notes: "Attempt early settle" });
    expect(earlySettle.status).toBe(422);

    // 10. Pay remaining principal (105,050 - 48,162 = 56,888 paise)
    const clearRes = await request(app)
      .post(base(shopA) + "/payments")
      .set(identity, "pg_owner_a")
      .send({
        loanId: loan.id,
        amountPaise: "56888",
        paymentMethod: "cash",
        paymentDate: "2026-01-31",
      });
    expect(clearRes.status).toBe(201);

    // 11. Settlement now succeeds
    const settleRes = await request(app)
      .post(base(shopA) + "/loans/" + loan.id + "/settle")
      .set(identity, "pg_owner_a")
      .send({ notes: "Settled in PostgreSQL" });
    expect(settleRes.status).toBe(200);
    expect(settleRes.body.data.status).toBe("settled");

    // 12. Release collateral
    const [collateral] = await sql<{ id: string }[]>`
      SELECT id FROM collateral_items WHERE shop_id = ${shopA} AND loan_id = ${loan.id}
    `;
    expect(collateral).toBeDefined();

    const releaseRes = await request(app)
      .post(base(shopA) + "/loans/" + loan.id + "/release-collateral")
      .set(identity, "pg_owner_a")
      .send({
        itemIds: [collateral.id],
        recipientName: "Customer Owner",
        acknowledgmentConfirmed: true,
      });
    expect(releaseRes.status).toBe(200);
    expect(releaseRes.body.data.success).toBe(true);

    const [updatedItem] = await sql<{ custody_status: string }[]>`
      SELECT custody_status FROM collateral_items WHERE id = ${collateral.id}
    `;
    expect(updatedItem.custody_status).toBe("released");

    // 13. Historical drafts and payment records integrity
    const [originalDraft] = await sql<{ status: string; reference: string }[]>`
      SELECT status, reference FROM pawn_drafts WHERE id = ${draftId}
    `;
    expect(originalDraft.reference).toBe("MANUAL-PG-001");
    expect(originalDraft.status).toBe("issued");
  });
});
