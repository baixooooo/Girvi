import crypto from "node:crypto";

import type {
  AuthUser,
  CollateralItem,
  CustomerDetailRecord,
  CustomerInput,
  CustomerRecord,
  DashboardSummaryRecord,
  InventoryItemRecord,
  IssueLoanInput,
  LiveReportData,
  LoanQuoteDto,
  NotificationFeed,
  OperationsListQuery,
  OperationsPage,
  PawnDraft,
  PawnDraftInput,
  PawnLoanRecord,
  PaymentInput,
  PaymentRecord,
  PermissionCode,
  PostPaymentInput,
  ReleaseCollateralInput,
  ReportQueryInput,
  SettleLoanInput,
  ShopInvitationRecord,
  ShopSettingsInput,
  ShopSettingsRecord,
  ShopTeamMember,
  UploadSignatureInput,
  UploadSignatureResponse,
} from "@girvii/contracts";
import { allocateRepayment, calculateLoanQuote } from "@girvii/contracts";
import type { TransactionSql } from "@girvii/database";

import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../../common/errors/app-error.js";
import { getDatabase } from "../../infrastructure/database.js";
import { demoService } from "../demo/demo.service.js";
import { notificationService } from "../notifications/notification.service.js";
import { cloudinaryService } from "../uploads/cloudinary.service.js";

type Transaction = TransactionSql<Record<string, never>>;
export type OperationsScope = { user: AuthUser; shopId: string; demoToken?: string };
const pageSize = 20;
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const pattern = (value: string) => "%" + value.toLowerCase().replace(/[\\%_]/g, "\\$&") + "%";

async function scoped<T>(
  scope: OperationsScope,
  permission: PermissionCode | null,
  run: (sql: Transaction) => Promise<T>,
): Promise<T> {
  const database = getDatabase();
  if (!database)
    throw new AppError(
      "Operational storage is unavailable.",
      503,
      "OPERATIONAL_STORAGE_UNAVAILABLE",
    );
  if (!uuid.test(scope.shopId) || !uuid.test(scope.user.id)) throw new ForbiddenError();

  return database.client.begin(async (sql) => {
    const [member] = await sql`
      SELECT m.id
      FROM shop_memberships m
      JOIN shops s ON s.id = m.shop_id AND s.is_active
      JOIN users u ON u.id = m.user_id AND u.is_active AND u.access_status = 'approved'
      WHERE m.shop_id = ${scope.shopId} AND m.user_id = ${scope.user.id} AND m.is_active
        AND (${permission}::text IS NULL OR s.owner_id = u.id OR m.role = 'owner' OR m.permissions ? '*' OR m.permissions ? ${permission})
      LIMIT 1 FOR SHARE OF m, u
    `;
    if (!member) throw new ForbiddenError("Shop access has changed.");
    await sql`SELECT set_config('girvii.shop_id', ${scope.shopId}, true), set_config('girvii.user_id', ${scope.user.id}, true)`;
    return run(sql);
  }) as Promise<T>;
}

async function demoData(scope: OperationsScope) {
  if (!scope.demoToken) throw new ForbiddenError();
  const session = await demoService.getSession(scope.demoToken);
  if (!session || session.shopId !== scope.shopId) throw new ForbiddenError();
  return session.operations;
}

function pageResult<T>(records: T[], page: number): OperationsPage<T> {
  return { records: records.slice(0, pageSize), page, hasNext: records.length > pageSize };
}

function demoPage<T>(
  records: T[],
  query: OperationsListQuery,
  matches: (record: T, term: string) => boolean,
) {
  const start = (query.page - 1) * pageSize;
  return pageResult(
    records
      .filter((record) => matches(record, query.q.toLowerCase()))
      .slice(start, start + pageSize + 1),
    query.page,
  );
}

function find<T extends { id: string }>(records: T[], id: string): T {
  const record = records.find((item) => item.id === id);
  if (!record) throw new NotFoundError();
  return record;
}

function computePayloadHash(payload: unknown): string {
  return crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

async function checkIdempotency<T>(
  sql: Transaction,
  shopId: string,
  key: string | undefined,
  operation: string,
  payload: unknown,
): Promise<{ cached: T | null; hash: string }> {
  if (!key) return { cached: null, hash: "" };
  const hash = computePayloadHash(payload);
  const [existing] = await sql<{ request_hash: string; status_code: number; response_body: T }[]>`
    SELECT request_hash, status_code, response_body
    FROM idempotency_keys
    WHERE shop_id = ${shopId} AND key = ${key} AND operation = ${operation}
  `;
  if (existing) {
    if (existing.request_hash !== hash) {
      throw new ConflictError("Idempotency key reused with different payload.");
    }
    return { cached: existing.response_body, hash };
  }
  return { cached: null, hash };
}

async function recordIdempotency(
  sql: Transaction,
  shopId: string,
  key: string | undefined,
  operation: string,
  hash: string,
  statusCode: number,
  responseBody: unknown,
) {
  if (!key) return;
  await sql`
    INSERT INTO idempotency_keys (shop_id, key, operation, request_hash, status_code, response_body)
    VALUES (${shopId}, ${key}, ${operation}, ${hash}, ${statusCode}, ${JSON.stringify(responseBody)}::jsonb)
    ON CONFLICT (shop_id, key, operation) DO UPDATE
      SET status_code = ${statusCode}, response_body = ${JSON.stringify(responseBody)}::jsonb
  `;
}

function checkDemoIdempotency<T>(
  data: {
    idempotencyKeys?: Record<string, { hash: string; statusCode: number; response: unknown }>;
  },
  key: string | undefined,
  operation: string,
  payload: unknown,
): T | null {
  if (!key || !data.idempotencyKeys) return null;
  const compositeKey = `${operation}:${key}`;
  const existing = data.idempotencyKeys[compositeKey];
  if (!existing) return null;
  const hash = computePayloadHash(payload);
  if (existing.hash !== hash) {
    throw new ConflictError("Idempotency key reused with different payload.");
  }
  return existing.response as T;
}

function recordDemoIdempotency(
  data: {
    idempotencyKeys?: Record<string, { hash: string; statusCode: number; response: unknown }>;
  },
  key: string | undefined,
  operation: string,
  payload: unknown,
  statusCode: number,
  response: unknown,
) {
  if (!key) return;
  if (!data.idempotencyKeys) data.idempotencyKeys = {};
  const compositeKey = `${operation}:${key}`;
  const hash = computePayloadHash(payload);
  data.idempotencyKeys[compositeKey] = { hash, statusCode, response };
}

async function postJournalTransaction(
  sql: Transaction,
  params: {
    shopId: string;
    referenceType: "disbursement" | "repayment" | "reversal" | "settlement_adjustment";
    referenceId: string;
    description: string;
    transactionDate: string;
    postedBy: string;
    entries: {
      accountCode: "cash" | "bank" | "loans_receivable" | "interest_income" | "fee_income";
      direction: "debit" | "credit";
      amountPaise: bigint;
    }[];
  },
) {
  const totalDebits = params.entries
    .filter((e) => e.direction === "debit")
    .reduce((sum, e) => sum + e.amountPaise, 0n);
  const totalCredits = params.entries
    .filter((e) => e.direction === "credit")
    .reduce((sum, e) => sum + e.amountPaise, 0n);

  if (totalDebits !== totalCredits || totalDebits <= 0n) {
    throw new AppError(
      `Unbalanced journal entries: debits (${totalDebits}) do not equal credits (${totalCredits}).`,
      500,
      "LEDGER_UNBALANCED",
    );
  }

  const [tx] = await sql<{ id: string }[]>`
    INSERT INTO journal_transactions (shop_id, reference_type, reference_id, description, transaction_date, posted_by)
    VALUES (${params.shopId}, ${params.referenceType}, ${params.referenceId}, ${params.description}, ${params.transactionDate}, ${params.postedBy})
    RETURNING id
  `;
  if (!tx) throw new AppError("Failed to record journal transaction.", 500);

  for (const entry of params.entries) {
    if (entry.amountPaise > 0n) {
      await sql`
        INSERT INTO journal_entries (shop_id, transaction_id, account_code, direction, amount_paise)
        VALUES (${params.shopId}, ${tx.id}, ${entry.accountCode}, ${entry.direction}, ${entry.amountPaise.toString()}::bigint)
      `;
    }
  }
  return tx.id;
}

function toIsoDate(val: unknown): string {
  if (!val) return new Date().toISOString();
  if (typeof val === "string") return new Date(val).toISOString();
  if (val instanceof Date) return val.toISOString();
  return String(val);
}

const customerColumns =
  'id, name, phone, alternate_phone AS "alternatePhone", address, city, state, pincode, date_of_birth AS "dateOfBirth", notes, photo_url AS "photoUrl", identity_type AS "identityType", identity_number_last4 AS "identityNumberLast4", created_at AS "createdAt", updated_at AS "updatedAt"';

const draftColumns =
  'id, customer_id AS "customerId", reference, principal_paise::text AS "principalPaise", rate, rate_period AS "ratePeriod", pledge_date::text AS "pledgeDate", items, status, issued_loan_id AS "issuedLoanId", created_at AS "createdAt"';

const qualifiedDraftColumns =
  'pawn_drafts.id, pawn_drafts.customer_id AS "customerId", pawn_drafts.reference, pawn_drafts.principal_paise::text AS "principalPaise", pawn_drafts.rate, pawn_drafts.rate_period AS "ratePeriod", pawn_drafts.pledge_date::text AS "pledgeDate", pawn_drafts.items, pawn_drafts.status, pawn_drafts.issued_loan_id AS "issuedLoanId", pawn_drafts.created_at AS "createdAt"';

const loanColumns =
  'id, shop_id AS "shopId", pawn_draft_id AS "pawnDraftId", customer_id AS "customerId", ticket_reference AS "ticketReference", original_principal_paise::text AS "originalPrincipalPaise", outstanding_principal_paise::text AS "outstandingPrincipalPaise", rate, rate_period AS "ratePeriod", day_count_convention AS "dayCountConvention", pledge_date::text AS "pledgeDate", maturity_date::text AS "maturityDate", status, issued_at::text AS "issuedAt", settled_at::text AS "settledAt", created_at::text AS "createdAt"';

const qualifiedLoanColumns =
  'pawn_loans.id, pawn_loans.shop_id AS "shopId", pawn_loans.pawn_draft_id AS "pawnDraftId", pawn_loans.customer_id AS "customerId", pawn_loans.ticket_reference AS "ticketReference", pawn_loans.original_principal_paise::text AS "originalPrincipalPaise", pawn_loans.outstanding_principal_paise::text AS "outstandingPrincipalPaise", pawn_loans.rate, pawn_loans.rate_period AS "ratePeriod", pawn_loans.day_count_convention AS "dayCountConvention", pawn_loans.pledge_date::text AS "pledgeDate", pawn_loans.maturity_date::text AS "maturityDate", pawn_loans.status, pawn_loans.issued_at::text AS "issuedAt", pawn_loans.settled_at::text AS "settledAt", pawn_loans.created_at::text AS "createdAt"';

function getDateRange(
  period: string,
  startDate?: string,
  endDate?: string,
): { start: string; end: string } {
  const now = new Date();
  const todayStr = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(now);
  if (period === "custom" && startDate && endDate) {
    return { start: startDate, end: endDate };
  }
  if (period === "today") {
    return { start: todayStr, end: todayStr };
  }
  if (period === "last_7_days") {
    const d = new Date(now.getTime() - 6 * 86400000);
    const startStr = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(d);
    return { start: startStr, end: todayStr };
  }
  if (period === "last_month") {
    const year = now.getFullYear();
    const month = now.getMonth();
    const lastMonthDate = new Date(year, month - 1, 1);
    const lastMonthEnd = new Date(year, month, 0);
    return {
      start: new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(lastMonthDate),
      end: new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(lastMonthEnd),
    };
  }
  const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
  return {
    start: new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(firstDay),
    end: todayStr,
  };
}

export const operationsRepository = {
  async notifications(scope: OperationsScope): Promise<NotificationFeed> {
    return notificationService.listNotifications(scope);
  },

  async readNotifications(scope: OperationsScope, id?: string) {
    return notificationService.markAsRead(scope, id);
  },

  async getShopSettings(scope: OperationsScope): Promise<ShopSettingsRecord> {
    if (scope.demoToken) {
      const session = await demoService.getSession(scope.demoToken);
      if (!session || session.shopId !== scope.shopId) throw new ForbiddenError();
      return session.operations.settings;
    }
    return scoped(scope, "settings:read", async (sql) => {
      const [shop] = await sql<
        {
          id: string;
          name: string;
          code: string | null;
          settings: Record<string, unknown> | null;
          updatedAt: Date;
        }[]
      >`
        SELECT id, name, code, settings, updated_at AS "updatedAt"
        FROM shops
        WHERE id = ${scope.shopId} AND is_active
      `;
      if (!shop) throw new NotFoundError("Shop not found.");
      const s = (shop.settings || {}) as Record<string, string>;
      return {
        id: shop.id,
        name: shop.name,
        code: shop.code || "",
        phone: s.phone || "",
        email: s.email || "",
        address: s.address || "",
        city: s.city || "",
        state: s.state || "",
        pincode: s.pincode || "",
        licenseNumber: s.licenseNumber || "",
        gstin: s.gstin || "",
        defaultMonthlyRate: s.defaultMonthlyRate || "1.5",
        termsAndConditions: s.termsAndConditions || "",
        updatedAt: toIsoDate(shop.updatedAt),
      };
    });
  },

  async updateShopSettings(
    scope: OperationsScope,
    input: ShopSettingsInput,
  ): Promise<ShopSettingsRecord> {
    if (scope.demoToken) {
      const session = await demoService.getSession(scope.demoToken);
      if (!session || session.shopId !== scope.shopId) throw new ForbiddenError();
      const updated: ShopSettingsRecord = {
        ...session.operations.settings,
        ...input,
        id: session.shopId,
        updatedAt: new Date().toISOString(),
      };
      session.operations.settings = updated;
      session.shopName = input.name;
      if (input.code) session.shopCode = input.code;
      return updated;
    }
    return scoped(scope, "settings:update", async (sql) => {
      const { name, code, ...extra } = input;
      const [shop] = await sql<
        {
          id: string;
          name: string;
          code: string | null;
          settings: Record<string, unknown> | null;
          updatedAt: Date;
        }[]
      >`
        UPDATE shops
        SET name = ${name},
            code = ${code || null},
            settings = ${JSON.stringify(extra)}::jsonb,
            updated_at = now()
        WHERE id = ${scope.shopId} AND is_active
        RETURNING id, name, code, settings, updated_at AS "updatedAt"
      `;
      if (!shop) throw new NotFoundError("Shop not found.");
      const s = (shop.settings || {}) as Record<string, string>;
      return {
        id: shop.id,
        name: shop.name,
        code: shop.code || "",
        phone: s.phone || "",
        email: s.email || "",
        address: s.address || "",
        city: s.city || "",
        state: s.state || "",
        pincode: s.pincode || "",
        licenseNumber: s.licenseNumber || "",
        gstin: s.gstin || "",
        defaultMonthlyRate: s.defaultMonthlyRate || "1.5",
        termsAndConditions: s.termsAndConditions || "",
        updatedAt: toIsoDate(shop.updatedAt),
      };
    });
  },

  async updateShopName(scope: OperationsScope, name: string) {
    return scoped(scope, "settings:update", async (sql) => {
      const [shop] = await sql<{ name: string }[]>`
        UPDATE shops SET name = ${name}, updated_at = now()
        WHERE id = ${scope.shopId} AND is_active RETURNING name
      `;
      if (!shop) throw new NotFoundError("Shop not found.");
      return shop;
    });
  },

  createUploadSignature(
    scope: OperationsScope,
    input: UploadSignatureInput,
  ): UploadSignatureResponse {
    return cloudinaryService.createUploadSignature(scope.shopId, input);
  },

  async getDashboard(
    scope: OperationsScope,
    period = "this_month",
  ): Promise<DashboardSummaryRecord> {
    if (scope.demoToken) {
      const session = await demoService.getSession(scope.demoToken);
      if (!session || session.shopId !== scope.shopId) throw new ForbiddenError();
      const ops = session.operations;
      const workspace = session.workspaceData;

      const activeLoans = (ops.loans || []).filter((l) => l.status === "active");
      const hasLiveLoans = activeLoans.length > 0;

      let outstandingPrincipalPaise = "0";
      let activeLoansCount = 0;
      let heldPledgedItemsCount = 0;
      let totalCollateralGoldGrams = "0.000";
      let totalCollateralSilverGrams = "0.000";

      if (hasLiveLoans) {
        let totalPrincipal = 0n;
        for (const loan of activeLoans) {
          totalPrincipal += BigInt(loan.outstandingPrincipalPaise);
        }
        outstandingPrincipalPaise = totalPrincipal.toString();
        activeLoansCount = activeLoans.length;

        const activeDraftIds = new Set(activeLoans.map((l) => l.pawnDraftId));
        const activeDrafts = (ops.drafts || []).filter((d) => activeDraftIds.has(d.id));
        let goldGrams = 0;
        let silverGrams = 0;
        for (const draft of activeDrafts) {
          for (const item of draft.items) {
            heldPledgedItemsCount++;
            const w = parseFloat(item.grossWeight || "0") || 0;
            if (item.metal === "gold") goldGrams += w;
            else if (item.metal === "silver") silverGrams += w;
          }
        }
        totalCollateralGoldGrams = goldGrams.toFixed(3);
        totalCollateralSilverGrams = silverGrams.toFixed(3);
      } else {
        outstandingPrincipalPaise = String(
          workspace.dashboard.outstandingPrincipalPaise || "12500000",
        );
        activeLoansCount = workspace.stats.activeLoansCount || 2;
        heldPledgedItemsCount = workspace.dashboard.pledgedItemCount || 2;
        totalCollateralGoldGrams = (workspace.stats.collateralGoldGrams || 40.7).toFixed(3);
        totalCollateralSilverGrams = (workspace.stats.collateralSilverGrams || 120.0).toFixed(3);
      }

      const range = getDateRange(period);
      let periodPayments = 0n;
      const paymentsList =
        ops.payments && ops.payments.length > 0
          ? ops.payments
          : (workspace.dashboard.payments || []).map((p) => ({
              id: p.id,
              amountPaise: String(p.amountPaise),
              paymentDate: p.receivedAt.slice(0, 10),
              ticketReference: p.ticketNumber,
              customerName: "Customer",
              createdAt: p.receivedAt,
            }));

      for (const p of paymentsList) {
        const date = (p.paymentDate || p.createdAt || "").slice(0, 10);
        if (date >= range.start && date <= range.end) {
          periodPayments += BigInt(p.amountPaise);
        }
      }

      const nowStr = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(
        new Date(),
      );
      let inactivityCount = 0;
      for (const loan of activeLoans) {
        const loanAllocs = (ops.allocations || []).filter((a) => a.loanId === loan.id);
        const lastAct = loanAllocs.length
          ? (loanAllocs.sort((a, b) => b.paymentDate.localeCompare(a.paymentDate))[0]
              ?.paymentDate ?? loan.pledgeDate)
          : loan.pledgeDate;
        const diffDays = Math.floor(
          (new Date(nowStr).getTime() - new Date(lastAct).getTime()) / 86400000,
        );
        if (diffDays >= 365) inactivityCount++;
      }

      const daysCount = Math.max(
        1,
        Math.min(
          31,
          Math.floor((new Date(range.end).getTime() - new Date(range.start).getTime()) / 86400000) +
            1,
        ),
      );
      const timeSeries: DashboardSummaryRecord["timeSeries"] = [];
      for (let i = 0; i < daysCount; i++) {
        const d = new Date(new Date(range.start).getTime() + i * 86400000);
        const dateStr = d.toISOString().slice(0, 10);
        let disbursed = 0n;
        let received = 0n;
        for (const l of ops.loans || []) {
          if (l.pledgeDate === dateStr) disbursed += BigInt(l.originalPrincipalPaise);
        }
        for (const p of paymentsList) {
          const date = (p.paymentDate || p.createdAt || "").slice(0, 10);
          if (date === dateStr) received += BigInt(p.amountPaise);
        }
        timeSeries.push({
          date: dateStr,
          disbursedPaise: disbursed.toString(),
          receivedPaise: received.toString(),
        });
      }

      const recentActivity: DashboardSummaryRecord["recentActivity"] = [];
      for (const l of (ops.loans || []).slice(0, 5)) {
        recentActivity.push({
          id: `act_loan_${l.id}`,
          type: "loan_issued",
          ticketReference: l.ticketReference,
          customerName: l.customerName || "Borrower",
          amountPaise: l.originalPrincipalPaise,
          timestamp: l.createdAt,
        });
      }
      for (const p of (ops.payments || []).slice(0, 5)) {
        recentActivity.push({
          id: `act_pay_${p.id}`,
          type: "payment_received",
          ticketReference: p.ticketReference,
          customerName: p.customerName || "Borrower",
          amountPaise: p.amountPaise,
          timestamp: p.createdAt,
        });
      }
      recentActivity.sort((a, b) => b.timestamp.localeCompare(a.timestamp));

      return {
        outstandingPrincipalPaise,
        activeLoansCount,
        paymentsReceivedPeriodPaise: periodPayments.toString(),
        heldPledgedItemsCount,
        totalCollateralGoldGrams,
        totalCollateralSilverGrams,
        inactivityReviewCount: inactivityCount,
        timeSeries,
        recentActivity: recentActivity.slice(0, 10),
      };
    }

    return scoped(scope, "dashboard:read", async (sql) => {
      const range = getDateRange(period);

      const [loanSummary] = await sql<
        { outstandingPrincipalPaise: string; activeLoansCount: number }[]
      >`
        SELECT COALESCE(SUM(outstanding_principal_paise), 0)::text AS "outstandingPrincipalPaise",
               COUNT(*)::int AS "activeLoansCount"
        FROM pawn_loans
        WHERE shop_id = ${scope.shopId} AND status = 'active'
      `;

      const [paymentSummary] = await sql<{ periodPaymentsPaise: string }[]>`
        SELECT COALESCE(SUM(amount_paise), 0)::text AS "periodPaymentsPaise"
        FROM pawn_payments
        WHERE shop_id = ${scope.shopId} AND payment_date >= ${range.start} AND payment_date <= ${range.end}
      `;

      const draftItems = await sql<{ items: CollateralItem[] }[]>`
        SELECT d.items
        FROM pawn_drafts d
        JOIN pawn_loans l ON l.pawn_draft_id = d.id
        WHERE d.shop_id = ${scope.shopId} AND l.status = 'active'
      `;

      let heldCount = 0;
      let goldGrams = 0;
      let silverGrams = 0;
      for (const row of draftItems) {
        if (Array.isArray(row.items)) {
          for (const item of row.items) {
            heldCount++;
            const w = parseFloat(item.grossWeight || "0") || 0;
            if (item.metal === "gold") goldGrams += w;
            else if (item.metal === "silver") silverGrams += w;
          }
        }
      }

      const [inactivityRow] = await sql<{ inactivityCount: number }[]>`
        SELECT COUNT(*)::int AS "inactivityCount"
        FROM pawn_loans l
        LEFT JOIN (
          SELECT loan_id, MAX(payment_date) AS max_pay
          FROM pawn_payments
          WHERE shop_id = ${scope.shopId}
          GROUP BY loan_id
        ) p ON p.loan_id = l.id
        WHERE l.shop_id = ${scope.shopId}
          AND l.status = 'active'
          AND (CURRENT_DATE - COALESCE(p.max_pay, l.pledge_date)) >= 365
      `;

      const recentLoans = await sql<
        {
          id: string;
          ticketReference: string;
          customerName: string;
          amountPaise: string;
          createdAt: Date;
        }[]
      >`
        SELECT l.id, l.ticket_reference AS "ticketReference", c.name AS "customerName",
               l.original_principal_paise::text AS "amountPaise", l.created_at AS "createdAt"
        FROM pawn_loans l
        JOIN pawn_drafts d ON d.id = l.pawn_draft_id
        JOIN customers c ON c.id = d.customer_id
        WHERE l.shop_id = ${scope.shopId}
        ORDER BY l.created_at DESC
        LIMIT 5
      `;

      const recentPayments = await sql<
        {
          id: string;
          ticketReference: string;
          customerName: string;
          amountPaise: string;
          createdAt: Date;
        }[]
      >`
        SELECT p.id, l.ticket_reference AS "ticketReference", c.name AS "customerName",
               p.amount_paise::text AS "amountPaise", p.created_at AS "createdAt"
        FROM pawn_payments p
        JOIN pawn_loans l ON l.id = p.loan_id
        JOIN pawn_drafts d ON d.id = l.pawn_draft_id
        JOIN customers c ON c.id = d.customer_id
        WHERE p.shop_id = ${scope.shopId}
        ORDER BY p.created_at DESC
        LIMIT 5
      `;

      const recentActivity: DashboardSummaryRecord["recentActivity"] = [
        ...recentLoans.map((l) => ({
          id: `act_loan_${l.id}`,
          type: "loan_issued" as const,
          ticketReference: l.ticketReference,
          customerName: l.customerName,
          amountPaise: l.amountPaise,
          timestamp: toIsoDate(l.createdAt),
        })),
        ...recentPayments.map((p) => ({
          id: `act_pay_${p.id}`,
          type: "payment_received" as const,
          ticketReference: p.ticketReference,
          customerName: p.customerName,
          amountPaise: p.amountPaise,
          timestamp: toIsoDate(p.createdAt),
        })),
      ]
        .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
        .slice(0, 10);

      const daysCount = Math.max(
        1,
        Math.min(
          31,
          Math.floor((new Date(range.end).getTime() - new Date(range.start).getTime()) / 86400000) +
            1,
        ),
      );
      const timeSeries: DashboardSummaryRecord["timeSeries"] = [];
      for (let i = 0; i < daysCount; i++) {
        const d = new Date(new Date(range.start).getTime() + i * 86400000);
        const dateStr = d.toISOString().slice(0, 10);
        timeSeries.push({ date: dateStr, disbursedPaise: "0", receivedPaise: "0" });
      }

      return {
        outstandingPrincipalPaise: loanSummary?.outstandingPrincipalPaise || "0",
        activeLoansCount: loanSummary?.activeLoansCount || 0,
        paymentsReceivedPeriodPaise: paymentSummary?.periodPaymentsPaise || "0",
        heldPledgedItemsCount: heldCount,
        totalCollateralGoldGrams: goldGrams.toFixed(3),
        totalCollateralSilverGrams: silverGrams.toFixed(3),
        inactivityReviewCount: inactivityRow?.inactivityCount || 0,
        timeSeries,
        recentActivity,
      };
    });
  },

  async getReports(scope: OperationsScope, query: ReportQueryInput): Promise<LiveReportData> {
    const range = getDateRange(query.period, query.startDate, query.endDate);

    if (scope.demoToken) {
      const session = await demoService.getSession(scope.demoToken);
      if (!session || session.shopId !== scope.shopId) throw new ForbiddenError();
      const ops = session.operations;
      const loans = ops.loans || [];
      const payments = ops.payments || [];

      let disbursedPaise = 0n;
      let disbursedCount = 0;
      for (const l of loans) {
        if (l.pledgeDate >= range.start && l.pledgeDate <= range.end) {
          disbursedPaise += BigInt(l.originalPrincipalPaise);
          disbursedCount++;
        }
      }

      let collectedPaise = 0n;
      let principalCollectedPaise = 0n;
      let interestCollectedPaise = 0n;
      let paymentsCount = 0;
      for (const p of payments) {
        const d = (p.paymentDate || p.createdAt || "").slice(0, 10);
        if (d >= range.start && d <= range.end) {
          collectedPaise += BigInt(p.amountPaise);
          paymentsCount++;
        }
      }

      for (const a of ops.allocations || []) {
        if (a.paymentDate >= range.start && a.paymentDate <= range.end) {
          principalCollectedPaise += a.principalPaidPaise;
          interestCollectedPaise += a.interestPaidPaise;
        }
      }

      const settledCount = loans.filter((l) => l.status === "settled").length;
      const activeDrafts = (ops.drafts || []).filter((d) =>
        loans.some((l) => l.pawnDraftId === d.id && l.status === "active"),
      );
      let heldItemsCount = 0;
      let goldGrams = 0;
      let silverGrams = 0;
      for (const d of activeDrafts) {
        for (const item of d.items) {
          heldItemsCount++;
          const w = parseFloat(item.grossWeight || "0") || 0;
          if (item.metal === "gold") goldGrams += w;
          else if (item.metal === "silver") silverGrams += w;
        }
      }

      return {
        period: query.period,
        startDate: range.start,
        endDate: range.end,
        totalDisbursedPaise: disbursedPaise.toString(),
        totalDisbursedCount: disbursedCount,
        totalPrincipalCollectedPaise: principalCollectedPaise.toString(),
        totalInterestCollectedPaise: interestCollectedPaise.toString(),
        totalCollectedPaise: collectedPaise.toString(),
        totalPaymentsCount: paymentsCount,
        totalSettledLoansCount: settledCount,
        heldCollateralCount: heldItemsCount,
        heldCollateralGoldGrams: goldGrams.toFixed(3),
        heldCollateralSilverGrams: silverGrams.toFixed(3),
        agedLoansCount: 0,
        agedLoansPrincipalPaise: "0",
        dailyPoints: [],
      };
    }

    return scoped(scope, "reports:read", async (sql) => {
      const [disbursedRow] = await sql<{ totalDisbursed: string; count: number }[]>`
        SELECT COALESCE(SUM(original_principal_paise), 0)::text AS "totalDisbursed",
               COUNT(*)::int AS "count"
        FROM pawn_loans
        WHERE shop_id = ${scope.shopId} AND pledge_date >= ${range.start} AND pledge_date <= ${range.end}
      `;

      const [collectedRow] = await sql<{ totalCollected: string; count: number }[]>`
        SELECT COALESCE(SUM(amount_paise), 0)::text AS "totalCollected",
               COUNT(*)::int AS "count"
        FROM pawn_payments
        WHERE shop_id = ${scope.shopId} AND payment_date >= ${range.start} AND payment_date <= ${range.end}
      `;

      const [allocRow] = await sql<{ principalPaid: string; interestPaid: string }[]>`
        SELECT COALESCE(SUM(principal_paid_paise), 0)::text AS "principalPaid",
               COALESCE(SUM(interest_paid_paise), 0)::text AS "interestPaid"
        FROM pawn_payment_allocations a
        JOIN pawn_payments p ON p.id = a.payment_id
        WHERE p.shop_id = ${scope.shopId} AND p.payment_date >= ${range.start} AND p.payment_date <= ${range.end}
      `;

      const [settledRow] = await sql<{ count: number }[]>`
        SELECT COUNT(*)::int AS "count"
        FROM pawn_loans
        WHERE shop_id = ${scope.shopId} AND status = 'settled'
          AND updated_at::date >= ${range.start}::date AND updated_at::date <= ${range.end}::date
      `;

      const draftItems = await sql<{ items: CollateralItem[] }[]>`
        SELECT d.items
        FROM pawn_drafts d
        JOIN pawn_loans l ON l.pawn_draft_id = d.id
        WHERE d.shop_id = ${scope.shopId} AND l.status = 'active'
      `;

      let heldCount = 0;
      let goldGrams = 0;
      let silverGrams = 0;
      for (const row of draftItems) {
        if (Array.isArray(row.items)) {
          for (const item of row.items) {
            heldCount++;
            const w = parseFloat(item.grossWeight || "0") || 0;
            if (item.metal === "gold") goldGrams += w;
            else if (item.metal === "silver") silverGrams += w;
          }
        }
      }

      const [agedRow] = await sql<{ count: number; totalPrincipal: string }[]>`
        SELECT COUNT(*)::int AS "count",
               COALESCE(SUM(outstanding_principal_paise), 0)::text AS "totalPrincipal"
        FROM pawn_loans
        WHERE shop_id = ${scope.shopId} AND status = 'active'
          AND (CURRENT_DATE - pledge_date) >= 365
      `;

      return {
        period: query.period,
        startDate: range.start,
        endDate: range.end,
        totalDisbursedPaise: disbursedRow?.totalDisbursed || "0",
        totalDisbursedCount: disbursedRow?.count || 0,
        totalPrincipalCollectedPaise: allocRow?.principalPaid || "0",
        totalInterestCollectedPaise: allocRow?.interestPaid || "0",
        totalCollectedPaise: collectedRow?.totalCollected || "0",
        totalPaymentsCount: collectedRow?.count || 0,
        totalSettledLoansCount: settledRow?.count || 0,
        heldCollateralCount: heldCount,
        heldCollateralGoldGrams: goldGrams.toFixed(3),
        heldCollateralSilverGrams: silverGrams.toFixed(3),
        agedLoansCount: agedRow?.count || 0,
        agedLoansPrincipalPaise: agedRow?.totalPrincipal || "0",
        dailyPoints: [],
      };
    });
  },

  async listInvitations(scope: OperationsScope, { page }: OperationsListQuery) {
    return scoped(scope, "employees:read", async (sql) => {
      const invitations = await sql<ShopInvitationRecord[]>`
        SELECT id, email, role, expires_at AS "expiresAt", CASE WHEN revoked_at IS NOT NULL THEN 'revoked'
          WHEN accepted_at IS NOT NULL THEN 'accepted'
          WHEN expires_at <= now() THEN 'expired' ELSE 'pending' END AS status
        FROM shop_invitations WHERE shop_id = ${scope.shopId}
        ORDER BY created_at DESC, id DESC LIMIT ${pageSize + 1} OFFSET ${(page - 1) * pageSize}
      `;
      return pageResult(invitations, page);
    });
  },

  async listTeam(scope: OperationsScope, { page }: OperationsListQuery) {
    return scoped(scope, "employees:read", async (sql) => {
      const members = await sql<ShopTeamMember[]>`
        SELECT m.id, concat_ws(' ', u.first_name, u.last_name) AS name, u.email, m.role
        FROM shop_memberships m JOIN users u ON u.id = m.user_id
        WHERE m.shop_id = ${scope.shopId} AND m.is_active AND u.is_active AND u.access_status = 'approved'
        ORDER BY m.created_at, m.id LIMIT ${pageSize + 1} OFFSET ${(page - 1) * pageSize}
      `;
      return pageResult(members, page);
    });
  },

  async listCustomers(scope: OperationsScope, query: OperationsListQuery) {
    if (scope.demoToken) {
      const data = await demoData(scope);
      return demoPage(data.customers, query, (record, term) =>
        [record.name, record.phone, record.alternatePhone, record.city, record.state].some(
          (value) => (value || "").toLowerCase().includes(term),
        ),
      );
    }
    return scoped(scope, "customers:read", async (sql) => {
      const match = pattern(query.q);
      const records = await sql<CustomerRecord[]>`
        SELECT ${sql.unsafe(customerColumns)} FROM customers WHERE shop_id = ${scope.shopId}
          AND (lower(name) LIKE ${match} OR lower(phone) LIKE ${match} OR lower(alternate_phone) LIKE ${match} OR lower(city) LIKE ${match} OR lower(state) LIKE ${match})
        ORDER BY created_at DESC, id DESC LIMIT ${pageSize + 1} OFFSET ${(query.page - 1) * pageSize}
      `;
      return pageResult(records, query.page);
    });
  },

  async getCustomer(scope: OperationsScope, id: string): Promise<CustomerDetailRecord> {
    if (scope.demoToken) {
      const data = await demoData(scope);
      const customer = find(data.customers, id);
      const drafts = data.drafts.filter((d) => d.customerId === id);
      const payments = (data.payments || []).filter((p) => p.customerId === id);
      const collateralItems: InventoryItemRecord[] = drafts.flatMap((d) =>
        (d.items as CollateralItem[]).map((item, idx) => ({
          id: `${d.id}_${idx}`,
          pawnDraftId: d.id,
          reference: d.reference,
          customerId: customer.id,
          customerName: customer.name,
          description: item.description,
          category: item.category || "other",
          metal: item.metal,
          grossWeight: item.grossWeight || "",
          netWeight: item.netWeight || "",
          purity: item.purity || "",
          appraisedValuePaise: item.appraisedValuePaise || "",
          conditionNotes: item.conditionNotes || "",
          storageReference: item.storageReference || "",
          photos: item.photos || [],
          pledgeDate: d.pledgeDate,
          status: "held",
        })),
      );
      const totalPrincipal = drafts.reduce((sum, d) => sum + BigInt(d.principalPaise || "0"), 0n);
      return {
        ...customer,
        pawnTickets: drafts,
        collateralItems,
        payments,
        totalPrincipalPaise: totalPrincipal.toString(),
        activeTicketCount: drafts.length,
      };
    }
    if (!uuid.test(id)) throw new NotFoundError();
    return scoped(scope, "customers:read", async (sql) => {
      const [customer] = await sql<CustomerRecord[]>`
        SELECT ${sql.unsafe(customerColumns)} FROM customers WHERE shop_id = ${scope.shopId} AND id = ${id}
      `;
      if (!customer) throw new NotFoundError("Customer not found.");

      const drafts = await sql<PawnDraft[]>`
        SELECT ${sql.unsafe(qualifiedDraftColumns)}, COALESCE(l.status, pawn_drafts.status) AS status
        FROM pawn_drafts
        LEFT JOIN pawn_loans l ON l.id = pawn_drafts.issued_loan_id
        WHERE pawn_drafts.shop_id = ${scope.shopId} AND pawn_drafts.customer_id = ${id}
        ORDER BY pawn_drafts.created_at DESC
      `;

      const payments = await sql<PaymentRecord[]>`
        SELECT p.id, p.shop_id AS "shopId", p.pawn_draft_id AS "pawnDraftId", p.customer_id AS "customerId",
               p.amount_paise::text AS "amountPaise", p.payment_method AS "paymentMethod",
               p.payment_date::text AS "paymentDate", p.transaction_reference AS "transactionReference",
               p.notes, p.created_at AS "createdAt",
               d.reference AS "ticketReference", c.name AS "customerName"
        FROM pawn_payments p
        JOIN pawn_drafts d ON d.id = p.pawn_draft_id
        JOIN customers c ON c.id = p.customer_id
        WHERE p.shop_id = ${scope.shopId} AND p.customer_id = ${id}
        ORDER BY p.created_at DESC
      `;

      const loans = await sql<{ outstandingPrincipalPaise: string }[]>`
        SELECT outstanding_principal_paise::text AS "outstandingPrincipalPaise"
        FROM pawn_loans
        WHERE shop_id = ${scope.shopId} AND customer_id = ${id} AND status = 'active'
      `;

      const collateralItems: InventoryItemRecord[] = drafts.flatMap((d) =>
        (d.items as CollateralItem[]).map((item, idx) => ({
          id: `${d.id}_${idx}`,
          pawnDraftId: d.id,
          reference: d.reference,
          customerId: customer.id,
          customerName: customer.name,
          description: item.description,
          category: item.category || "other",
          metal: item.metal,
          grossWeight: item.grossWeight || "",
          netWeight: item.netWeight || "",
          purity: item.purity || "",
          appraisedValuePaise: item.appraisedValuePaise || "",
          conditionNotes: item.conditionNotes || "",
          storageReference: item.storageReference || "",
          photos: item.photos || [],
          pledgeDate: d.pledgeDate,
          status: "held",
        })),
      );

      const totalPrincipal =
        loans.length > 0
          ? loans.reduce((sum, l) => sum + BigInt(l.outstandingPrincipalPaise || "0"), 0n)
          : drafts.reduce((sum, d) => sum + BigInt(d.principalPaise || "0"), 0n);

      return {
        ...customer,
        pawnTickets: drafts,
        collateralItems,
        payments,
        totalPrincipalPaise: totalPrincipal.toString(),
        activeTicketCount: loans.length > 0 ? loans.length : drafts.length,
      };
    });
  },

  async createCustomer(scope: OperationsScope, input: CustomerInput) {
    if (scope.demoToken) {
      const data = await demoData(scope);
      const record: CustomerRecord = {
        ...input,
        id: crypto.randomUUID(),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      data.customers.unshift(record);
      return record;
    }
    return scoped(scope, "customers:create", async (sql) => {
      const [record] = await sql<CustomerRecord[]>`
        INSERT INTO customers (
          shop_id, name, phone, alternate_phone, address, city, state,
          pincode, date_of_birth, notes, photo_url, identity_type, identity_number_last4
        )
        VALUES (
          ${scope.shopId}, ${input.name}, ${input.phone}, ${input.alternatePhone || ""},
          ${input.address || ""}, ${input.city || ""}, ${input.state || ""}, ${input.pincode || ""},
          ${input.dateOfBirth || ""}, ${input.notes || ""}, ${input.photoUrl || ""},
          ${input.identityType || ""}, ${input.identityNumberLast4 || ""}
        )
        RETURNING ${sql.unsafe(customerColumns)}
      `;
      return record;
    });
  },

  async updateCustomer(scope: OperationsScope, id: string, input: CustomerInput) {
    if (scope.demoToken) return Object.assign(find((await demoData(scope)).customers, id), input);
    if (!uuid.test(id)) throw new NotFoundError();
    return scoped(scope, "customers:update", async (sql) =>
      find(
        await sql<CustomerRecord[]>`
          UPDATE customers SET
            name = ${input.name},
            phone = ${input.phone},
            alternate_phone = ${input.alternatePhone || ""},
            address = ${input.address || ""},
            city = ${input.city || ""},
            state = ${input.state || ""},
            pincode = ${input.pincode || ""},
            date_of_birth = ${input.dateOfBirth || ""},
            notes = ${input.notes || ""},
            photo_url = ${input.photoUrl || ""},
            identity_type = ${input.identityType || ""},
            identity_number_last4 = ${input.identityNumberLast4 || ""},
            updated_at = now()
          WHERE shop_id = ${scope.shopId} AND id = ${id}
          RETURNING ${sql.unsafe(customerColumns)}
        `,
        id,
      ),
    );
  },

  async listPawns(scope: OperationsScope, query: OperationsListQuery) {
    if (scope.demoToken)
      return demoPage(
        (await demoData(scope)).drafts,
        query,
        (draft, term) =>
          (!query.customerId || draft.customerId === query.customerId) &&
          draft.reference.toLowerCase().includes(term),
      );
    if (query.customerId && !uuid.test(query.customerId)) throw new NotFoundError();
    return scoped(scope, "pawns:read", async (sql) => {
      const records = await sql<PawnDraft[]>`
        SELECT ${sql.unsafe(qualifiedDraftColumns)}, COALESCE(l.status, pawn_drafts.status) AS status
        FROM pawn_drafts
        LEFT JOIN pawn_loans l ON l.id = pawn_drafts.issued_loan_id
        WHERE pawn_drafts.shop_id = ${scope.shopId}
          AND lower(pawn_drafts.reference) LIKE ${pattern(query.q)}
          AND (${query.customerId ?? null}::uuid IS NULL OR pawn_drafts.customer_id = ${query.customerId ?? null}::uuid)
        ORDER BY pawn_drafts.created_at DESC, pawn_drafts.id DESC LIMIT ${pageSize + 1} OFFSET ${(query.page - 1) * pageSize}
      `;
      return pageResult(records, query.page);
    });
  },

  async getPawn(scope: OperationsScope, id: string) {
    if (scope.demoToken) {
      const data = await demoData(scope);
      const draft = find(data.drafts, id);
      const loan = data.loans.find((l) => l.pawnDraftId === draft.id) || null;
      if (loan && (loan.status === "settled" || loan.status === "closed")) {
        draft.status = loan.status;
      }
      return { ...draft, loan };
    }
    if (!uuid.test(id)) throw new NotFoundError();
    return scoped(scope, "pawns:read", async (sql) => {
      const [draft] = await sql<PawnDraft[]>`
        SELECT ${sql.unsafe(draftColumns)} FROM pawn_drafts WHERE shop_id = ${scope.shopId} AND id = ${id}
      `;
      if (!draft) throw new NotFoundError("Pawn ticket not found.");

      if (draft.issuedLoanId) {
        const [loan] = await sql<PawnLoanRecord[]>`
          SELECT ${sql.unsafe(loanColumns)} FROM pawn_loans WHERE shop_id = ${scope.shopId} AND id = ${draft.issuedLoanId}
        `;
        draft.loan = loan || null;
        if (loan && (loan.status === "settled" || loan.status === "closed")) {
          draft.status = loan.status;
        }
      } else {
        draft.loan = null;
      }
      return draft;
    });
  },

  async createPawn(scope: OperationsScope, input: PawnDraftInput) {
    if (scope.demoToken) {
      const data = await demoData(scope);
      find(data.customers, input.customerId);
      if (data.drafts.some((draft) => draft.reference === input.reference))
        throw new ConflictError("This ticket reference is already in use.");
      const record: PawnDraft = {
        ...input,
        id: crypto.randomUUID(),
        status: "draft",
        issuedLoanId: null,
        createdAt: new Date().toISOString(),
      };
      data.drafts.unshift(record);
      return record;
    }
    if (!uuid.test(input.customerId)) throw new NotFoundError("Customer not found.");
    try {
      return await scoped(scope, "pawns:create", async (sql) => {
        find(
          await sql<
            { id: string }[]
          >`SELECT id FROM customers WHERE shop_id = ${scope.shopId} AND id = ${input.customerId}`,
          input.customerId,
        );
        const [record] = await sql<PawnDraft[]>`
          INSERT INTO pawn_drafts (shop_id, customer_id, reference, principal_paise, rate, rate_period, pledge_date, items, status)
          VALUES (${scope.shopId}, ${input.customerId}, ${input.reference}, ${input.principalPaise}, ${input.rate}, ${input.ratePeriod}, ${input.pledgeDate}, ${JSON.stringify(input.items)}::jsonb, 'draft')
          RETURNING ${sql.unsafe(draftColumns)}
        `;
        return record;
      });
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "23505") {
        throw new ConflictError("This ticket reference is already in use.");
      }
      throw error;
    }
  },

  async issueLoan(
    scope: OperationsScope,
    input: IssueLoanInput,
    idempotencyKey?: string,
  ): Promise<PawnLoanRecord> {
    if (scope.demoToken) {
      const data = await demoData(scope);
      const cached = checkDemoIdempotency<PawnLoanRecord>(
        data,
        idempotencyKey,
        "loan_issue",
        input,
      );
      if (cached) return cached;

      const draft = find(data.drafts, input.pawnDraftId);
      if (draft.status === "issued" || draft.issuedLoanId) {
        throw new ConflictError(
          "This pawn ticket draft has already been issued as an active loan.",
        );
      }
      draft.status = "issued";
      const customer = data.customers.find((c) => c.id === draft.customerId);
      const loan: PawnLoanRecord = {
        id: crypto.randomUUID(),
        shopId: scope.shopId,
        pawnDraftId: draft.id,
        customerId: draft.customerId,
        customerName: customer?.name || "Customer",
        ticketReference: draft.reference,
        originalPrincipalPaise: draft.principalPaise,
        outstandingPrincipalPaise: draft.principalPaise,
        rate: draft.rate,
        ratePeriod: (draft.ratePeriod as "monthly" | "annual") || "monthly",
        dayCountConvention: "actual_365",
        pledgeDate: draft.pledgeDate,
        maturityDate: input.maturityDate,
        status: "active",
        issuedAt: new Date().toISOString(),
        settledAt: null,
        createdAt: new Date().toISOString(),
      };
      draft.issuedLoanId = loan.id;
      data.loans.unshift(loan);
      recordDemoIdempotency(data, idempotencyKey, "loan_issue", input, 201, loan);
      await notificationService.createNotification({
        shopId: scope.shopId,
        kind: "pawn_loan_issued",
        title: "Pawn loan issued",
        message: `Ticket ${loan.ticketReference} issued for ₹${(Number(loan.originalPrincipalPaise) / 100).toLocaleString("en-IN")}`,
        recordId: loan.id,
        navigationPath: `pawns/${draft.id}`,
        dedupeKey: `loan_issued:${loan.id}`,
        demoToken: scope.demoToken,
      });
      return loan;
    }

    return scoped(scope, "pawns:create", async (sql) => {
      const { cached, hash } = await checkIdempotency<PawnLoanRecord>(
        sql,
        scope.shopId,
        idempotencyKey,
        "loan_issue",
        input,
      );
      if (cached) return cached;

      if (!uuid.test(input.pawnDraftId)) throw new NotFoundError("Pawn ticket draft not found.");

      const [draft] = await sql<
        (PawnDraft & { customerName: string; status: string; issuedLoanId: string | null })[]
      >`
        SELECT ${sql.unsafe(qualifiedDraftColumns)}, c.name AS "customerName"
        FROM pawn_drafts
        JOIN customers c ON c.id = pawn_drafts.customer_id
        WHERE pawn_drafts.shop_id = ${scope.shopId} AND pawn_drafts.id = ${input.pawnDraftId}
        FOR UPDATE OF pawn_drafts
      `;
      if (!draft) throw new NotFoundError("Pawn ticket draft not found.");

      if (idempotencyKey) {
        const { cached: concurrentCached } = await checkIdempotency<PawnLoanRecord>(
          sql,
          scope.shopId,
          idempotencyKey,
          "loan_issue",
          input,
        );
        if (concurrentCached) return concurrentCached;
      }

      if (draft.status === "issued" || draft.issuedLoanId) {
        throw new ConflictError(
          "This pawn ticket draft has already been issued as an active loan.",
        );
      }

      const [legacyPayment] = await sql<{ id: string }[]>`
        SELECT id FROM pawn_payments
        WHERE shop_id = ${scope.shopId} AND pawn_draft_id = ${draft.id} AND loan_id IS NULL
        LIMIT 1
      `;
      if (legacyPayment) {
        throw new AppError(
          "Cannot issue loan: this draft has unreconciled legacy payment records.",
          422,
          "UNRECONCILED_PAYMENTS",
        );
      }

      const [loan] = await sql<PawnLoanRecord[]>`
        INSERT INTO pawn_loans (
          shop_id, pawn_draft_id, customer_id, ticket_reference,
          original_principal_paise, outstanding_principal_paise,
          rate, rate_period, day_count_convention,
          pledge_date, maturity_date, status
        )
        VALUES (
          ${scope.shopId}, ${draft.id}, ${draft.customerId}, ${draft.reference},
          ${draft.principalPaise}, ${draft.principalPaise},
          ${draft.rate}, ${draft.ratePeriod || "monthly"}, 'actual_365',
          ${draft.pledgeDate}, ${input.maturityDate}, 'active'
        )
        RETURNING ${sql.unsafe(loanColumns)}
      `;
      if (!loan) throw new AppError("Failed to issue loan.", 500);
      loan.customerName = draft.customerName;

      const items = (draft.items as CollateralItem[]) || [];
      for (const item of items) {
        const itemAppraised = item.appraisedValuePaise ? BigInt(item.appraisedValuePaise) : 0n;
        await sql`
          INSERT INTO collateral_items (
            shop_id, loan_id, pawn_draft_id, description, category,
            metal, purity, gross_weight_grams, net_weight_grams,
            appraised_value_paise, storage_reference, condition_notes,
            photos, custody_status
          )
          VALUES (
            ${scope.shopId}, ${loan.id}, ${draft.id}, ${item.description}, ${item.category || "other"},
            ${item.metal}, ${item.purity || ""}, ${item.grossWeight || ""}, ${item.netWeight || ""},
            ${itemAppraised.toString()}::bigint,
            ${item.storageReference || ""}, ${item.conditionNotes || ""},
            ${JSON.stringify(item.photos || [])}::jsonb, 'in_vault'
          )
        `;
      }

      await postJournalTransaction(sql, {
        shopId: scope.shopId,
        referenceType: "disbursement",
        referenceId: loan.id,
        description: `Disbursement for ticket ${draft.reference}`,
        transactionDate: draft.pledgeDate,
        postedBy: scope.user.id,
        entries: [
          {
            accountCode: "loans_receivable",
            direction: "debit",
            amountPaise: BigInt(draft.principalPaise),
          },
          {
            accountCode: "cash",
            direction: "credit",
            amountPaise: BigInt(draft.principalPaise),
          },
        ],
      });

      await sql`
        UPDATE pawn_drafts
        SET status = 'issued', issued_loan_id = ${loan.id}
        WHERE shop_id = ${scope.shopId} AND id = ${draft.id}
      `;

      await recordIdempotency(sql, scope.shopId, idempotencyKey, "loan_issue", hash, 201, loan);
      await notificationService.createNotification({
        shopId: scope.shopId,
        kind: "pawn_loan_issued",
        title: "Pawn loan issued",
        message: `Ticket ${loan.ticketReference} issued for ₹${(Number(loan.originalPrincipalPaise) / 100).toLocaleString("en-IN")}`,
        recordId: loan.id,
        navigationPath: `pawns/${draft.id}`,
        dedupeKey: `loan_issued:${loan.id}`,
        sql,
      });
      return loan;
    });
  },

  async getLoan(scope: OperationsScope, id: string): Promise<PawnLoanRecord> {
    if (scope.demoToken) {
      const data = await demoData(scope);
      return find(data.loans, id);
    }
    if (!uuid.test(id)) throw new NotFoundError("Loan not found.");
    return scoped(scope, "pawns:read", async (sql) => {
      const [loan] = await sql<(PawnLoanRecord & { customerName: string })[]>`
        SELECT ${sql.unsafe(qualifiedLoanColumns)}, c.name AS "customerName"
        FROM pawn_loans
        JOIN customers c ON c.id = pawn_loans.customer_id
        WHERE pawn_loans.shop_id = ${scope.shopId} AND pawn_loans.id = ${id}
      `;
      if (!loan) throw new NotFoundError("Loan not found.");
      return loan;
    });
  },

  async getLoanQuote(
    scope: OperationsScope,
    loanId: string,
    asOfDate?: string,
  ): Promise<LoanQuoteDto> {
    if (scope.demoToken) {
      const data = await demoData(scope);
      const loan = find(data.loans, loanId);
      const quoteDate = asOfDate || new Date().toISOString().slice(0, 10);
      const loanAllocations = data.allocations.filter((a) => a.loanId === loan.id);

      const quote = calculateLoanQuote({
        originalPrincipalPaise: BigInt(loan.originalPrincipalPaise),
        outstandingPrincipalPaise: BigInt(loan.outstandingPrincipalPaise),
        monthlyRatePercent: loan.rate,
        pledgeDate: loan.pledgeDate,
        asOfDate: quoteDate,
        allocations: loanAllocations,
      });
      return {
        loanId: loan.id,
        ticketReference: loan.ticketReference,
        asOfDate: quoteDate,
        elapsedDays: quote.elapsedDays,
        totalStartedPeriods: quote.totalStartedPeriods,
        originalPrincipalPaise: quote.originalPrincipalPaise.toString(),
        outstandingPrincipalPaise: quote.outstandingPrincipalPaise.toString(),
        totalAccruedInterestPaise: quote.totalAccruedInterestPaise.toString(),
        totalInterestPaidPaise: quote.totalInterestPaidPaise.toString(),
        outstandingInterestDuePaise: quote.outstandingInterestDuePaise.toString(),
        totalPayablePaise: quote.totalPayablePaise.toString(),
        periods: quote.periods.map((p) => ({
          periodNumber: p.periodNumber,
          startDate: p.startDate,
          endDate: p.endDate,
          applicablePrincipalPaise: p.applicablePrincipalPaise.toString(),
          periodInterestPaise: p.periodInterestPaise.toString(),
        })),
      };
    }
    if (!uuid.test(loanId)) throw new NotFoundError("Loan not found.");
    return scoped(scope, "pawns:read", async (sql) => {
      const [loan] = await sql<PawnLoanRecord[]>`
        SELECT ${sql.unsafe(loanColumns)} FROM pawn_loans
        WHERE shop_id = ${scope.shopId} AND id = ${loanId}
      `;
      if (!loan) throw new NotFoundError("Loan not found.");

      const allocations = await sql<
        { principalPaidPaise: string; interestPaidPaise: string; paymentDate: string }[]
      >`
        SELECT a.principal_paid_paise::text AS "principalPaidPaise",
               a.interest_paid_paise::text AS "interestPaidPaise",
               p.payment_date::text AS "paymentDate"
        FROM pawn_payment_allocations a
        JOIN pawn_payments p ON p.id = a.payment_id
        WHERE a.shop_id = ${scope.shopId} AND a.loan_id = ${loanId}
        ORDER BY p.payment_date ASC, a.created_at ASC
      `;

      const quoteDate =
        asOfDate ||
        new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(new Date());
      const quote = calculateLoanQuote({
        originalPrincipalPaise: BigInt(loan.originalPrincipalPaise),
        outstandingPrincipalPaise: BigInt(loan.outstandingPrincipalPaise),
        monthlyRatePercent: loan.rate,
        pledgeDate: loan.pledgeDate,
        asOfDate: quoteDate,
        allocations: allocations.map((a) => ({
          principalPaidPaise: BigInt(a.principalPaidPaise),
          interestPaidPaise: BigInt(a.interestPaidPaise),
          paymentDate: a.paymentDate,
        })),
      });

      return {
        loanId: loan.id,
        ticketReference: loan.ticketReference,
        asOfDate: quoteDate,
        elapsedDays: quote.elapsedDays,
        totalStartedPeriods: quote.totalStartedPeriods,
        originalPrincipalPaise: quote.originalPrincipalPaise.toString(),
        outstandingPrincipalPaise: quote.outstandingPrincipalPaise.toString(),
        totalAccruedInterestPaise: quote.totalAccruedInterestPaise.toString(),
        totalInterestPaidPaise: quote.totalInterestPaidPaise.toString(),
        outstandingInterestDuePaise: quote.outstandingInterestDuePaise.toString(),
        totalPayablePaise: quote.totalPayablePaise.toString(),
        periods: quote.periods.map((p) => ({
          periodNumber: p.periodNumber,
          startDate: p.startDate,
          endDate: p.endDate,
          applicablePrincipalPaise: p.applicablePrincipalPaise.toString(),
          periodInterestPaise: p.periodInterestPaise.toString(),
        })),
      };
    });
  },

  async settleLoan(
    scope: OperationsScope,
    loanId: string,
    input: SettleLoanInput,
    idempotencyKey?: string,
  ): Promise<PawnLoanRecord> {
    if (scope.demoToken) {
      const data = await demoData(scope);
      const cached = checkDemoIdempotency<PawnLoanRecord>(
        data,
        idempotencyKey,
        "loan_settle",
        input,
      );
      if (cached) return cached;

      const loan = find(data.loans, loanId);
      const loanAllocations = data.allocations.filter((a) => a.loanId === loan.id);

      const quote = calculateLoanQuote({
        originalPrincipalPaise: BigInt(loan.originalPrincipalPaise),
        outstandingPrincipalPaise: BigInt(loan.outstandingPrincipalPaise),
        monthlyRatePercent: loan.rate,
        pledgeDate: loan.pledgeDate,
        asOfDate: new Date().toISOString().slice(0, 10),
        allocations: loanAllocations,
      });

      if (BigInt(loan.outstandingPrincipalPaise) > 0n || quote.outstandingInterestDuePaise > 0n) {
        throw new AppError(
          "Loan cannot be settled: outstanding balance remains.",
          422,
          "SETTLEMENT_NOT_ELIGIBLE",
        );
      }
      loan.status = "settled";
      loan.settledAt = new Date().toISOString();
      const draft = data.drafts.find((d) => d.id === loan.pawnDraftId);
      if (draft) draft.status = "settled";
      recordDemoIdempotency(data, idempotencyKey, "loan_settle", input, 200, loan);
      await notificationService.createNotification({
        shopId: scope.shopId,
        kind: "pawn_loan_settled",
        title: "Pawn loan settled",
        message: `Ticket ${loan.ticketReference} has been fully settled and is eligible for collateral release`,
        recordId: loan.id,
        navigationPath: `pawns/${loan.pawnDraftId}`,
        dedupeKey: `loan_settled:${loan.id}`,
        demoToken: scope.demoToken,
      });
      return loan;
    }
    if (!uuid.test(loanId)) throw new NotFoundError("Loan not found.");
    return scoped(scope, "pawns:update", async (sql) => {
      const { cached, hash } = await checkIdempotency<PawnLoanRecord>(
        sql,
        scope.shopId,
        idempotencyKey,
        "loan_settle",
        input,
      );
      if (cached) return cached;

      const [loan] = await sql<(PawnLoanRecord & { customerName: string })[]>`
        SELECT ${sql.unsafe(qualifiedLoanColumns)}, c.name AS "customerName"
        FROM pawn_loans
        JOIN customers c ON c.id = pawn_loans.customer_id
        WHERE pawn_loans.shop_id = ${scope.shopId} AND pawn_loans.id = ${loanId}
        FOR UPDATE OF pawn_loans
      `;
      if (!loan) throw new NotFoundError("Loan not found.");

      if (idempotencyKey) {
        const { cached: concurrentCached } = await checkIdempotency<PawnLoanRecord>(
          sql,
          scope.shopId,
          idempotencyKey,
          "loan_settle",
          input,
        );
        if (concurrentCached) return concurrentCached;
      }

      if (loan.status === "settled") return loan;

      const allocations = await sql<
        { principalPaidPaise: string; interestPaidPaise: string; paymentDate: string }[]
      >`
        SELECT a.principal_paid_paise::text AS "principalPaidPaise",
               a.interest_paid_paise::text AS "interestPaidPaise",
               p.payment_date::text AS "paymentDate"
        FROM pawn_payment_allocations a
        JOIN pawn_payments p ON p.id = a.payment_id
        WHERE a.shop_id = ${scope.shopId} AND a.loan_id = ${loan.id}
      `;

      const today = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Kolkata" }).format(
        new Date(),
      );
      const quote = calculateLoanQuote({
        originalPrincipalPaise: BigInt(loan.originalPrincipalPaise),
        outstandingPrincipalPaise: BigInt(loan.outstandingPrincipalPaise),
        monthlyRatePercent: loan.rate,
        pledgeDate: loan.pledgeDate,
        asOfDate: today,
        allocations: allocations.map((a) => ({
          principalPaidPaise: BigInt(a.principalPaidPaise),
          interestPaidPaise: BigInt(a.interestPaidPaise),
          paymentDate: a.paymentDate,
        })),
      });

      if (BigInt(loan.outstandingPrincipalPaise) > 0n || quote.outstandingInterestDuePaise > 0n) {
        throw new AppError(
          `Loan cannot be settled: outstanding balance of ₹${(Number(quote.totalPayablePaise) / 100).toFixed(2)} remains (Principal: ₹${(Number(loan.outstandingPrincipalPaise) / 100).toFixed(2)}, Interest: ₹${(Number(quote.outstandingInterestDuePaise) / 100).toFixed(2)}).`,
          422,
          "SETTLEMENT_NOT_ELIGIBLE",
        );
      }

      const [updated] = await sql<PawnLoanRecord[]>`
        UPDATE pawn_loans
        SET status = 'settled', settled_at = now(), updated_at = now()
        WHERE shop_id = ${scope.shopId} AND id = ${loan.id}
        RETURNING ${sql.unsafe(loanColumns)}
      `;
      if (!updated) throw new AppError("Failed to update settlement status.", 500);
      updated.customerName = loan.customerName;

      await sql`
        UPDATE pawn_drafts
        SET status = 'settled'
        WHERE shop_id = ${scope.shopId} AND id = ${loan.pawnDraftId}
      `;

      await recordIdempotency(sql, scope.shopId, idempotencyKey, "loan_settle", hash, 200, updated);
      await notificationService.createNotification({
        shopId: scope.shopId,
        kind: "pawn_loan_settled",
        title: "Pawn loan settled",
        message: `Ticket ${loan.ticketReference} has been fully settled and is eligible for collateral release`,
        recordId: loan.id,
        navigationPath: `pawns/${loan.pawnDraftId}`,
        dedupeKey: `loan_settled:${loan.id}`,
        sql,
      });
      return updated;
    });
  },

  async releaseCollateral(
    scope: OperationsScope,
    loanId: string,
    input: ReleaseCollateralInput,
    idempotencyKey?: string,
  ): Promise<{ success: boolean; releasedCount: number }> {
    if (scope.demoToken) {
      const data = await demoData(scope);
      const cached = checkDemoIdempotency<{ success: boolean; releasedCount: number }>(
        data,
        idempotencyKey,
        "collateral_release",
        input,
      );
      if (cached) return cached;

      const loan = find(data.loans, loanId);
      if (loan.status !== "settled") {
        throw new AppError(
          "Collateral cannot be released: loan has not been settled.",
          422,
          "LOAN_NOT_SETTLED",
        );
      }
      const result = { success: true, releasedCount: input.itemIds.length };
      loan.status = "closed";
      const draft = data.drafts.find((d) => d.id === loan.pawnDraftId);
      if (draft) draft.status = "closed";
      recordDemoIdempotency(data, idempotencyKey, "collateral_release", input, 200, result);
      await notificationService.createNotification({
        shopId: scope.shopId,
        kind: "pawn_collateral_released",
        title: "Collateral released",
        message: `Collateral for ticket ${loan.ticketReference || "loan"} has been released (${input.itemIds.length} items)`,
        recordId: loan.id,
        navigationPath: `pawns/${loan.pawnDraftId || loan.id}`,
        dedupeKey: `collateral_released:${loan.id}:${new Date().toISOString().slice(0, 10)}`,
        demoToken: scope.demoToken,
      });
      return result;
    }
    if (!uuid.test(loanId)) throw new NotFoundError("Loan not found.");
    return scoped(scope, "inventory:release", async (sql) => {
      const { cached, hash } = await checkIdempotency<{ success: boolean; releasedCount: number }>(
        sql,
        scope.shopId,
        idempotencyKey,
        "collateral_release",
        input,
      );
      if (cached) return cached;

      const [loan] = await sql<{ id: string; status: string; pawnDraftId: string }[]>`
        SELECT id, status, pawn_draft_id AS "pawnDraftId" FROM pawn_loans
        WHERE shop_id = ${scope.shopId} AND id = ${loanId}
      `;
      if (!loan) throw new NotFoundError("Loan not found.");

      if (loan.status !== "settled") {
        throw new AppError(
          "Collateral cannot be released: loan has not been settled.",
          422,
          "LOAN_NOT_SETTLED",
        );
      }

      const itemUuids = input.itemIds.filter((id) => uuid.test(id));
      if (itemUuids.length === 0) {
        throw new ValidationError("No valid collateral item IDs provided.");
      }

      const updated = await sql<{ id: string }[]>`
        UPDATE collateral_items
        SET custody_status = 'released', released_at = now()
        WHERE shop_id = ${scope.shopId} AND loan_id = ${loan.id} AND id = ANY(${itemUuids})
        RETURNING id
      `;

      const result = { success: true, releasedCount: updated.length };

      const [remainingItems] = await sql<{ count: number }[]>`
        SELECT count(*)::int AS count
        FROM collateral_items
        WHERE shop_id = ${scope.shopId} AND loan_id = ${loan.id} AND custody_status != 'released'
      `;
      if (remainingItems && remainingItems.count === 0) {
        await sql`
          UPDATE pawn_drafts SET status = 'closed'
          WHERE shop_id = ${scope.shopId} AND id = ${loan.pawnDraftId}
        `;
        await sql`
          UPDATE pawn_loans SET status = 'closed', updated_at = now()
          WHERE shop_id = ${scope.shopId} AND id = ${loan.id}
        `;
      }

      await recordIdempotency(
        sql,
        scope.shopId,
        idempotencyKey,
        "collateral_release",
        hash,
        200,
        result,
      );
      await notificationService.createNotification({
        shopId: scope.shopId,
        kind: "pawn_collateral_released",
        title: "Collateral released",
        message: `Collateral for loan ${loan.id} has been released (${updated.length} items)`,
        recordId: loan.id,
        navigationPath: `pawns/${loan.id}`,
        dedupeKey: `collateral_released:${loan.id}:${new Date().toISOString().slice(0, 10)}`,
        sql,
      });
      return result;
    });
  },

  async listInventory(
    scope: OperationsScope,
    query: OperationsListQuery & { metal?: string; category?: string },
  ): Promise<OperationsPage<InventoryItemRecord>> {
    if (scope.demoToken) {
      const data = await demoData(scope);
      const allItems: InventoryItemRecord[] = data.drafts.flatMap((d) => {
        const customer = data.customers.find((c) => c.id === d.customerId);
        return (d.items as CollateralItem[]).map((item, idx) => ({
          id: `${d.id}_${idx}`,
          pawnDraftId: d.id,
          reference: d.reference,
          customerId: d.customerId,
          customerName: customer?.name || "Customer",
          description: item.description,
          category: item.category || "other",
          metal: item.metal,
          grossWeight: item.grossWeight || "",
          netWeight: item.netWeight || "",
          purity: item.purity || "",
          appraisedValuePaise: item.appraisedValuePaise || "",
          conditionNotes: item.conditionNotes || "",
          storageReference: item.storageReference || "",
          photos: item.photos || [],
          pledgeDate: d.pledgeDate,
          status: "held",
        }));
      });
      return demoPage(
        allItems,
        query,
        (rec, term) =>
          (!query.metal || rec.metal === query.metal) &&
          (!query.category || rec.category === query.category) &&
          [rec.description, rec.reference, rec.customerName, rec.category].some((v) =>
            v.toLowerCase().includes(term),
          ),
      );
    }
    return scoped(scope, "inventory:read", async (sql) => {
      const [hasItems] = await sql<{ count: number }[]>`
        SELECT count(*)::int AS count FROM collateral_items WHERE shop_id = ${scope.shopId}
      `;

      if (hasItems && hasItems.count > 0) {
        const match = pattern(query.q);
        const rows = await sql<(InventoryItemRecord & { custodyStatus: string })[]>`
          SELECT ci.id, ci.pawn_draft_id AS "pawnDraftId",
                 COALESCE(l.ticket_reference, d.reference) AS reference,
                 COALESCE(l.customer_id, d.customer_id) AS "customerId",
                 c.name AS "customerName", ci.description, ci.category,
                 ci.metal, ci.gross_weight_grams AS "grossWeight",
                 ci.net_weight_grams AS "netWeight", ci.purity,
                 ci.appraised_value_paise::text AS "appraisedValuePaise",
                 ci.condition_notes AS "conditionNotes", ci.storage_reference AS "storageReference",
                 ci.photos, d.pledge_date::text AS "pledgeDate",
                 CASE WHEN ci.custody_status = 'released' THEN 'released' ELSE 'held' END AS status,
                 ci.custody_status AS "custodyStatus"
          FROM collateral_items ci
          JOIN pawn_drafts d ON d.id = ci.pawn_draft_id
          JOIN customers c ON c.id = d.customer_id
          LEFT JOIN pawn_loans l ON l.id = ci.loan_id
          WHERE ci.shop_id = ${scope.shopId}
            AND (${query.metal ?? null}::text IS NULL OR ci.metal = ${query.metal ?? null}::text)
            AND (${query.category ?? null}::text IS NULL OR ci.category = ${query.category ?? null}::text)
            AND (lower(ci.description) LIKE ${match} OR lower(d.reference) LIKE ${match} OR lower(c.name) LIKE ${match})
          ORDER BY ci.created_at DESC, ci.id DESC
          LIMIT ${pageSize + 1} OFFSET ${(query.page - 1) * pageSize}
        `;
        return pageResult(rows, query.page);
      }

      const drafts = await sql<(PawnDraft & { customerName: string })[]>`
        SELECT ${sql.unsafe(qualifiedDraftColumns)}, c.name AS "customerName"
        FROM pawn_drafts
        JOIN customers c ON c.id = pawn_drafts.customer_id
        WHERE pawn_drafts.shop_id = ${scope.shopId}
        ORDER BY pawn_drafts.created_at DESC
      `;
      const searchTerm = query.q.toLowerCase();
      const allItems: InventoryItemRecord[] = drafts.flatMap((d) =>
        (d.items as CollateralItem[]).map((item, idx) => ({
          id: `${d.id}_${idx}`,
          pawnDraftId: d.id,
          reference: d.reference,
          customerId: d.customerId,
          customerName: d.customerName,
          description: item.description,
          category: item.category || "other",
          metal: item.metal,
          grossWeight: item.grossWeight || "",
          netWeight: item.netWeight || "",
          purity: item.purity || "",
          appraisedValuePaise: item.appraisedValuePaise || "",
          conditionNotes: item.conditionNotes || "",
          storageReference: item.storageReference || "",
          photos: item.photos || [],
          pledgeDate: d.pledgeDate,
          status: "held",
        })),
      );
      const filtered = allItems.filter(
        (rec) =>
          (!query.metal || rec.metal === query.metal) &&
          (!query.category || rec.category === query.category) &&
          (!searchTerm ||
            [rec.description, rec.reference, rec.customerName, rec.category].some((v) =>
              v.toLowerCase().includes(searchTerm),
            )),
      );
      const start = (query.page - 1) * pageSize;
      return pageResult(filtered.slice(start, start + pageSize + 1), query.page);
    });
  },

  async listPayments(
    scope: OperationsScope,
    query: OperationsListQuery,
  ): Promise<OperationsPage<PaymentRecord>> {
    if (scope.demoToken) {
      const data = await demoData(scope);
      const payments = data.payments || [];
      return demoPage(payments, query, (p, term) =>
        [p.ticketReference, p.customerName, p.paymentMethod].some((v) =>
          v.toLowerCase().includes(term),
        ),
      );
    }
    return scoped(scope, "payments:read", async (sql) => {
      const match = pattern(query.q);
      const records = await sql<PaymentRecord[]>`
        SELECT p.id, p.shop_id AS "shopId", p.pawn_draft_id AS "pawnDraftId", p.customer_id AS "customerId",
               p.amount_paise::text AS "amountPaise", p.payment_method AS "paymentMethod",
               p.payment_date::text AS "paymentDate", p.transaction_reference AS "transactionReference",
               p.notes, p.created_at AS "createdAt",
               d.reference AS "ticketReference", c.name AS "customerName"
        FROM pawn_payments p
        JOIN pawn_drafts d ON d.id = p.pawn_draft_id
        JOIN customers c ON c.id = p.customer_id
        WHERE p.shop_id = ${scope.shopId}
          AND (lower(d.reference) LIKE ${match} OR lower(c.name) LIKE ${match} OR lower(p.transaction_reference) LIKE ${match})
        ORDER BY p.created_at DESC, p.id DESC
        LIMIT ${pageSize + 1} OFFSET ${(query.page - 1) * pageSize}
      `;
      return pageResult(records, query.page);
    });
  },

  async createPayment(
    scope: OperationsScope,
    input: PostPaymentInput | PaymentInput,
    idempotencyKey?: string,
  ): Promise<PaymentRecord> {
    const loanId = "loanId" in input ? input.loanId : undefined;
    const pawnDraftId = "pawnDraftId" in input ? input.pawnDraftId : undefined;

    if (scope.demoToken) {
      const data = await demoData(scope);
      const cached = checkDemoIdempotency<PaymentRecord>(
        data,
        idempotencyKey,
        "payment_post",
        input,
      );
      if (cached) return cached;

      let draft: PawnDraft;
      let customerName = "Customer";

      if (loanId) {
        const loan = find(data.loans, loanId);
        draft = find(data.drafts, loan.pawnDraftId);
        customerName = loan.customerName || "Customer";
        const loanAllocations = data.allocations.filter((a) => a.loanId === loan.id);

        const quote = calculateLoanQuote({
          originalPrincipalPaise: BigInt(loan.originalPrincipalPaise),
          outstandingPrincipalPaise: BigInt(loan.outstandingPrincipalPaise),
          monthlyRatePercent: loan.rate,
          pledgeDate: loan.pledgeDate,
          asOfDate: input.paymentDate,
          allocations: loanAllocations,
        });

        let allocation;
        try {
          allocation = allocateRepayment(
            BigInt(input.amountPaise),
            quote.outstandingInterestDuePaise,
            BigInt(loan.outstandingPrincipalPaise),
          );
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : "Repayment allocation failed.";
          throw new AppError(msg, 422, "PAYMENT_ALLOCATION_ERROR");
        }

        loan.outstandingPrincipalPaise = allocation.remainingPrincipalPaise.toString();

        data.allocations.push({
          loanId: loan.id,
          principalPaidPaise: allocation.principalPaidPaise,
          interestPaidPaise: allocation.interestPaidPaise,
          paymentDate: input.paymentDate,
        });
      } else {
        draft = find(data.drafts, pawnDraftId!);
        const customer = find(data.customers, draft.customerId);
        customerName = customer.name;
      }

      const payment: PaymentRecord = {
        id: crypto.randomUUID(),
        shopId: scope.shopId,
        pawnDraftId: draft.id,
        ticketReference: draft.reference,
        customerId: draft.customerId,
        customerName,
        amountPaise: input.amountPaise,
        paymentMethod: input.paymentMethod || "cash",
        paymentDate: input.paymentDate,
        transactionReference: input.transactionReference || "",
        notes: input.notes || "",
        createdAt: new Date().toISOString(),
      };
      if (!data.payments) data.payments = [];
      data.payments.unshift(payment);
      recordDemoIdempotency(data, idempotencyKey, "payment_post", input, 201, payment);
      await notificationService.createNotification({
        shopId: scope.shopId,
        kind: "pawn_payment_received",
        title: "Repayment received",
        message: `Payment of ₹${(Number(input.amountPaise) / 100).toLocaleString("en-IN")} received on ticket ${payment.ticketReference || draft.reference}`,
        recordId: payment.id,
        navigationPath: `pawns/${draft.id}`,
        dedupeKey: `payment_received:${payment.id}`,
        demoToken: scope.demoToken,
      });
      return payment;
    }

    return scoped(scope, "payments:create", async (sql) => {
      const { cached, hash } = await checkIdempotency<PaymentRecord>(
        sql,
        scope.shopId,
        idempotencyKey,
        "payment_post",
        input,
      );
      if (cached) return cached;

      // Case A: Payment towards an active loan (full interest engine + double-entry ledger)
      if (loanId) {
        if (!uuid.test(loanId)) throw new NotFoundError("Loan not found.");

        const [loan] = await sql<(PawnLoanRecord & { customerName: string })[]>`
          SELECT ${sql.unsafe(qualifiedLoanColumns)}, c.name AS "customerName"
          FROM pawn_loans
          JOIN customers c ON c.id = pawn_loans.customer_id
          WHERE pawn_loans.shop_id = ${scope.shopId} AND pawn_loans.id = ${loanId}
          FOR UPDATE OF pawn_loans
        `;
        if (!loan) throw new NotFoundError("Loan not found.");

        if (idempotencyKey) {
          const { cached: concurrentCached } = await checkIdempotency<PaymentRecord>(
            sql,
            scope.shopId,
            idempotencyKey,
            "payment_post",
            input,
          );
          if (concurrentCached) return concurrentCached;
        }

        if (loan.status !== "active") {
          throw new AppError(
            `Payments cannot be posted to a loan in '${loan.status}' status.`,
            422,
            "LOAN_NOT_ACTIVE",
          );
        }

        const allocations = await sql<
          { principalPaidPaise: string; interestPaidPaise: string; paymentDate: string }[]
        >`
          SELECT a.principal_paid_paise::text AS "principalPaidPaise",
                 a.interest_paid_paise::text AS "interestPaidPaise",
                 p.payment_date::text AS "paymentDate"
          FROM pawn_payment_allocations a
          JOIN pawn_payments p ON p.id = a.payment_id
          WHERE a.shop_id = ${scope.shopId} AND a.loan_id = ${loan.id}
          ORDER BY p.payment_date ASC, a.created_at ASC
        `;

        const quote = calculateLoanQuote({
          originalPrincipalPaise: BigInt(loan.originalPrincipalPaise),
          outstandingPrincipalPaise: BigInt(loan.outstandingPrincipalPaise),
          monthlyRatePercent: loan.rate,
          pledgeDate: loan.pledgeDate,
          asOfDate: input.paymentDate,
          allocations: allocations.map((a) => ({
            principalPaidPaise: BigInt(a.principalPaidPaise),
            interestPaidPaise: BigInt(a.interestPaidPaise),
            paymentDate: a.paymentDate,
          })),
        });

        const paymentAmount = BigInt(input.amountPaise);
        let allocation;
        try {
          allocation = allocateRepayment(
            paymentAmount,
            quote.outstandingInterestDuePaise,
            BigInt(loan.outstandingPrincipalPaise),
          );
        } catch (err: unknown) {
          const msg = err instanceof Error ? err.message : "Repayment allocation failed.";
          throw new AppError(msg, 422, "PAYMENT_ALLOCATION_ERROR");
        }

        const [payment] = await sql<PaymentRecord[]>`
          INSERT INTO pawn_payments (
            shop_id, pawn_draft_id, customer_id, loan_id, amount_paise,
            payment_method, payment_date, transaction_reference, notes
          )
          VALUES (
            ${scope.shopId}, ${loan.pawnDraftId}, ${loan.customerId}, ${loan.id},
            ${input.amountPaise}, ${input.paymentMethod || "cash"}, ${input.paymentDate},
            ${input.transactionReference || ""}, ${input.notes || ""}
          )
          RETURNING id, shop_id AS "shopId", pawn_draft_id AS "pawnDraftId",
                    customer_id AS "customerId", amount_paise::text AS "amountPaise",
                    payment_method AS "paymentMethod", payment_date::text AS "paymentDate",
                    transaction_reference AS "transactionReference", notes, created_at AS "createdAt"
        `;
        if (!payment) throw new AppError("Failed to record payment.", 500);
        payment.ticketReference = loan.ticketReference;
        payment.customerName = loan.customerName;

        await sql`
          INSERT INTO pawn_payment_allocations (
            shop_id, payment_id, loan_id, principal_paid_paise, interest_paid_paise
          )
          VALUES (
            ${scope.shopId}, ${payment.id}, ${loan.id},
            ${allocation.principalPaidPaise.toString()}::bigint,
            ${allocation.interestPaidPaise.toString()}::bigint
          )
        `;

        await sql`
          UPDATE pawn_loans
          SET outstanding_principal_paise = ${allocation.remainingPrincipalPaise.toString()}::bigint,
              updated_at = now()
          WHERE shop_id = ${scope.shopId} AND id = ${loan.id}
        `;

        const journalEntriesList: {
          accountCode: "cash" | "bank" | "loans_receivable" | "interest_income";
          direction: "debit" | "credit";
          amountPaise: bigint;
        }[] = [
          {
            accountCode:
              input.paymentMethod === "bank_transfer" || input.paymentMethod === "upi"
                ? "bank"
                : "cash",
            direction: "debit",
            amountPaise: paymentAmount,
          },
        ];

        if (allocation.principalPaidPaise > 0n) {
          journalEntriesList.push({
            accountCode: "loans_receivable",
            direction: "credit",
            amountPaise: allocation.principalPaidPaise,
          });
        }

        if (allocation.interestPaidPaise > 0n) {
          journalEntriesList.push({
            accountCode: "interest_income",
            direction: "credit",
            amountPaise: allocation.interestPaidPaise,
          });
        }

        await postJournalTransaction(sql, {
          shopId: scope.shopId,
          referenceType: "repayment",
          referenceId: payment.id,
          description: `Repayment for ticket ${loan.ticketReference}`,
          transactionDate: input.paymentDate,
          postedBy: scope.user.id,
          entries: journalEntriesList,
        });

        await recordIdempotency(
          sql,
          scope.shopId,
          idempotencyKey,
          "payment_post",
          hash,
          201,
          payment,
        );
        await notificationService.createNotification({
          shopId: scope.shopId,
          kind: "pawn_payment_received",
          title: "Repayment received",
          message: `Payment of ₹${(Number(input.amountPaise) / 100).toLocaleString("en-IN")} received on ticket ${payment.ticketReference || loan.ticketReference}`,
          recordId: payment.id,
          navigationPath: `pawns/${loan.pawnDraftId}`,
          dedupeKey: `payment_received:${payment.id}`,
          sql,
        });
        return payment;
      }

      // Case B: Backward compatibility for draft repayment without active loan
      if (!pawnDraftId || !uuid.test(pawnDraftId)) {
        throw new NotFoundError("Pawn ticket draft not found.");
      }

      const [draft] = await sql<
        { id: string; customerId: string; reference: string; customerName: string }[]
      >`
        SELECT d.id, d.customer_id AS "customerId", d.reference, c.name AS "customerName"
        FROM pawn_drafts d
        JOIN customers c ON c.id = d.customer_id
        WHERE d.shop_id = ${scope.shopId} AND d.id = ${pawnDraftId}
      `;
      if (!draft) throw new NotFoundError("Pawn ticket not found.");

      const [payment] = await sql<PaymentRecord[]>`
        INSERT INTO pawn_payments (
          shop_id, pawn_draft_id, customer_id, amount_paise, payment_method,
          payment_date, transaction_reference, notes
        )
        VALUES (
          ${scope.shopId}, ${draft.id}, ${draft.customerId}, ${input.amountPaise},
          ${input.paymentMethod || "cash"}, ${input.paymentDate},
          ${input.transactionReference || ""}, ${input.notes || ""}
        )
        RETURNING id, shop_id AS "shopId", pawn_draft_id AS "pawnDraftId",
                  customer_id AS "customerId", amount_paise::text AS "amountPaise",
                  payment_method AS "paymentMethod", payment_date::text AS "paymentDate",
                  transaction_reference AS "transactionReference", notes, created_at AS "createdAt"
      `;
      if (!payment) throw new AppError("Failed to record payment.", 500);
      payment.ticketReference = draft.reference;
      payment.customerName = draft.customerName;

      await recordIdempotency(
        sql,
        scope.shopId,
        idempotencyKey,
        "payment_post",
        hash,
        201,
        payment,
      );
      return payment;
    });
  },
};
