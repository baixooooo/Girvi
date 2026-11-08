import {
  bigint,
  boolean,
  date,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";

import { shops } from "./shops.js";
import { users } from "./users.js";

export const customers = pgTable(
  "customers",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .references(() => shops.id)
      .notNull(),
    name: text("name").notNull(),
    phone: text("phone").notNull().default(""),
    alternatePhone: text("alternate_phone").notNull().default(""),
    address: text("address").notNull().default(""),
    city: text("city").notNull().default(""),
    state: text("state").notNull().default(""),
    pincode: text("pincode").notNull().default(""),
    dateOfBirth: text("date_of_birth").notNull().default(""),
    notes: text("notes").notNull().default(""),
    photoUrl: text("photo_url").notNull().default(""),
    identityType: text("identity_type").notNull().default(""),
    identityNumberLast4: text("identity_number_last4").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("customers_shop_id_id_key").on(table.shopId, table.id),
    index("customers_shop_order_idx").on(table.shopId, table.createdAt, table.id),
  ],
);

export const pawnDrafts = pgTable(
  "pawn_drafts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .references(() => shops.id)
      .notNull(),
    customerId: uuid("customer_id").notNull(),
    reference: text("reference").notNull(),
    principalPaise: bigint("principal_paise", { mode: "bigint" }).notNull(),
    rate: text("rate").notNull(),
    ratePeriod: text("rate_period").notNull(),
    pledgeDate: date("pledge_date").notNull(),
    items: jsonb("items").notNull(),
    status: text("status").notNull().default("draft"), // 'draft' | 'issued' | 'cancelled'
    issuedLoanId: uuid("issued_loan_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("pawn_drafts_shop_reference_key").on(table.shopId, table.reference),
    index("pawn_drafts_shop_order_idx").on(table.shopId, table.createdAt, table.id),
    index("pawn_drafts_customer_idx").on(table.shopId, table.customerId),
    foreignKey({
      columns: [table.shopId, table.customerId],
      foreignColumns: [customers.shopId, customers.id],
      name: "pawn_drafts_shop_customer_fk",
    }),
  ],
);

export const pawnLoans = pgTable(
  "pawn_loans",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .references(() => shops.id)
      .notNull(),
    pawnDraftId: uuid("pawn_draft_id")
      .references(() => pawnDrafts.id)
      .notNull(),
    customerId: uuid("customer_id")
      .references(() => customers.id)
      .notNull(),
    ticketReference: text("ticket_reference").notNull(),
    originalPrincipalPaise: bigint("original_principal_paise", { mode: "bigint" }).notNull(),
    outstandingPrincipalPaise: bigint("outstanding_principal_paise", { mode: "bigint" }).notNull(),
    rate: text("rate").notNull(),
    ratePeriod: text("rate_period").notNull().default("monthly"),
    dayCountConvention: text("day_count_convention").notNull().default("actual_365"),
    pledgeDate: date("pledge_date").notNull(),
    maturityDate: date("maturity_date").notNull(),
    status: text("status").notNull().default("active"), // 'active' | 'settled' | 'renewed' | 'forfeited'
    issuedAt: timestamp("issued_at", { withTimezone: true }).notNull().defaultNow(),
    settledAt: timestamp("settled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("pawn_loans_shop_reference_key").on(table.shopId, table.ticketReference),
    unique("pawn_loans_shop_id_id_key").on(table.shopId, table.id),
    index("pawn_loans_shop_status_idx").on(table.shopId, table.status, table.createdAt),
    index("pawn_loans_customer_idx").on(table.shopId, table.customerId),
  ],
);

export const collateralItems = pgTable(
  "collateral_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .references(() => shops.id)
      .notNull(),
    loanId: uuid("loan_id").references(() => pawnLoans.id),
    pawnDraftId: uuid("pawn_draft_id")
      .references(() => pawnDrafts.id)
      .notNull(),
    description: text("description").notNull(),
    category: text("category").notNull().default("other"),
    metal: text("metal").notNull(),
    purity: text("purity").notNull().default(""),
    grossWeightGrams: text("gross_weight_grams").notNull().default(""),
    netWeightGrams: text("net_weight_grams").notNull().default(""),
    appraisedValuePaise: bigint("appraised_value_paise", { mode: "bigint" }).notNull().default(0n),
    storageReference: text("storage_reference").notNull().default(""),
    conditionNotes: text("condition_notes").notNull().default(""),
    photos: jsonb("photos").$type<string[]>().notNull().default([]),
    custodyStatus: text("custody_status").notNull().default("in_vault"), // 'in_draft' | 'in_vault' | 'released' | 'transferred'
    releasedAt: timestamp("released_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("collateral_items_shop_id_id_key").on(table.shopId, table.id),
    index("collateral_items_shop_loan_idx").on(table.shopId, table.loanId),
    index("collateral_items_custody_idx").on(table.shopId, table.custodyStatus),
  ],
);

export const pawnPayments = pgTable(
  "pawn_payments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .references(() => shops.id)
      .notNull(),
    pawnDraftId: uuid("pawn_draft_id")
      .references(() => pawnDrafts.id)
      .notNull(),
    customerId: uuid("customer_id")
      .references(() => customers.id)
      .notNull(),
    loanId: uuid("loan_id").references(() => pawnLoans.id),
    amountPaise: bigint("amount_paise", { mode: "bigint" }).notNull(),
    paymentMethod: text("payment_method").notNull().default("cash"),
    paymentDate: date("payment_date").notNull(),
    transactionReference: text("transaction_reference").notNull().default(""),
    notes: text("notes").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("pawn_payments_shop_id_id_key").on(table.shopId, table.id),
    index("pawn_payments_shop_order_idx").on(table.shopId, table.createdAt, table.id),
    index("pawn_payments_pawn_idx").on(table.shopId, table.pawnDraftId),
    index("pawn_payments_customer_idx").on(table.shopId, table.customerId),
    index("pawn_payments_loan_idx").on(table.shopId, table.loanId),
  ],
);

export const pawnPaymentAllocations = pgTable(
  "pawn_payment_allocations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .references(() => shops.id)
      .notNull(),
    paymentId: uuid("payment_id")
      .references(() => pawnPayments.id)
      .notNull(),
    loanId: uuid("loan_id")
      .references(() => pawnLoans.id)
      .notNull(),
    principalPaidPaise: bigint("principal_paid_paise", { mode: "bigint" }).notNull().default(0n),
    interestPaidPaise: bigint("interest_paid_paise", { mode: "bigint" }).notNull().default(0n),
    interestPeriodStartDate: date("interest_period_start_date"),
    interestPeriodEndDate: date("interest_period_end_date"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("pawn_payment_allocations_shop_id_id_key").on(table.shopId, table.id),
    index("pawn_payment_alloc_payment_idx").on(table.shopId, table.paymentId),
    index("pawn_payment_alloc_loan_idx").on(table.shopId, table.loanId),
  ],
);

export const journalTransactions = pgTable(
  "journal_transactions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .references(() => shops.id)
      .notNull(),
    referenceType: text("reference_type").notNull(), // 'disbursement' | 'repayment' | 'reversal' | 'settlement_adjustment'
    referenceId: uuid("reference_id").notNull(),
    description: text("description").notNull(),
    transactionDate: date("transaction_date").notNull(),
    postedBy: uuid("posted_by")
      .references(() => users.id)
      .notNull(),
    isReversed: boolean("is_reversed").notNull().default(false),
    reversalOfId: uuid("reversal_of_id"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    unique("journal_transactions_shop_id_id_key").on(table.shopId, table.id),
    index("journal_tx_shop_date_idx").on(table.shopId, table.transactionDate, table.id),
    index("journal_tx_reference_idx").on(table.shopId, table.referenceType, table.referenceId),
  ],
);

export const journalEntries = pgTable(
  "journal_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .references(() => shops.id)
      .notNull(),
    transactionId: uuid("transaction_id")
      .references(() => journalTransactions.id)
      .notNull(),
    accountCode: text("account_code").notNull(), // 'cash' | 'bank' | 'loans_receivable' | 'interest_income'
    direction: text("direction").notNull(), // 'debit' | 'credit'
    amountPaise: bigint("amount_paise", { mode: "bigint" }).notNull(),
  },
  (table) => [
    unique("journal_entries_shop_id_id_key").on(table.shopId, table.id),
    index("journal_entries_tx_idx").on(table.shopId, table.transactionId),
  ],
);

export const idempotencyKeys = pgTable(
  "idempotency_keys",
  {
    shopId: uuid("shop_id")
      .references(() => shops.id)
      .notNull(),
    key: text("key").notNull(),
    operation: text("operation").notNull(),
    requestHash: text("request_hash").notNull(),
    statusCode: integer("status_code").notNull(),
    responseBody: jsonb("response_body").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.shopId, table.key, table.operation] }),
    index("idempotency_keys_created_idx").on(table.shopId, table.createdAt),
  ],
);

export const workspaceNotifications = pgTable(
  "workspace_notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    kind: text("kind").notNull(),
    title: text("title").notNull().default(""),
    message: text("message").notNull().default(""),
    recordId: text("record_id").notNull().default(""),
    navigationPath: text("navigation_path").notNull().default(""),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
    dedupeKey: text("dedupe_key").notNull().default(""),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("workspace_notifications_order_idx").on(
      table.shopId,
      table.userId,
      table.createdAt,
      table.id,
    ),
    index("workspace_notifications_dedupe_idx").on(
      table.shopId,
      table.userId,
      table.dedupeKey,
    ),
  ],
);

export const backgroundJobs = pgTable(
  "background_jobs",
  {
    name: text("name").primaryKey(),
    status: text("status").notNull().default("idle"),
    lastRunAt: timestamp("last_run_at", { withTimezone: true }),
    lastFinishedAt: timestamp("last_finished_at", { withTimezone: true }),
    lastSuccessAt: timestamp("last_success_at", { withTimezone: true }),
    lastError: text("last_error"),
    concurrencyToken: uuid("concurrency_token"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
);

export const backgroundJobLogs = pgTable(
  "background_job_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    jobName: text("job_name")
      .notNull()
      .references(() => backgroundJobs.name),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull().defaultNow(),
    finishedAt: timestamp("finished_at", { withTimezone: true }),
    status: text("status").notNull().default("running"),
    resultSummary: text("result_summary"),
    errorMessage: text("error_message"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>().notNull().default({}),
  },
  (table) => [
    index("background_job_logs_name_idx").on(table.jobName, table.startedAt),
  ],
);
