-- Migration: 0004_financial_core_lifecycle
-- Non-destructive additive migration for active pawn loans, collateral items, allocations, journal ledger, and idempotency.

CREATE TABLE IF NOT EXISTS "idempotency_keys" (
	"shop_id" uuid NOT NULL,
	"key" text NOT NULL,
	"operation" text NOT NULL,
	"request_hash" text NOT NULL,
	"status_code" integer NOT NULL,
	"response_body" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "idempotency_keys_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE no action ON UPDATE no action,
	CONSTRAINT "idempotency_keys_pkey" PRIMARY KEY ("shop_id","key","operation")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idempotency_keys_created_idx" ON "idempotency_keys" USING btree ("shop_id","created_at");
--> statement-breakpoint
ALTER TABLE "pawn_drafts" ADD COLUMN IF NOT EXISTS "status" text DEFAULT 'draft' NOT NULL;
--> statement-breakpoint
ALTER TABLE "pawn_drafts" ADD COLUMN IF NOT EXISTS "issued_loan_id" uuid;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "pawn_loans" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shop_id" uuid NOT NULL,
	"pawn_draft_id" uuid NOT NULL,
	"customer_id" uuid NOT NULL,
	"ticket_reference" text NOT NULL,
	"original_principal_paise" bigint NOT NULL,
	"outstanding_principal_paise" bigint NOT NULL,
	"rate" text NOT NULL,
	"rate_period" text DEFAULT 'monthly' NOT NULL,
	"day_count_convention" text DEFAULT 'actual_365' NOT NULL,
	"pledge_date" date NOT NULL,
	"maturity_date" date NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"issued_at" timestamp with time zone DEFAULT now() NOT NULL,
	"settled_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pawn_loans_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE no action ON UPDATE no action,
	CONSTRAINT "pawn_loans_pawn_draft_id_pawn_drafts_id_fk" FOREIGN KEY ("pawn_draft_id") REFERENCES "public"."pawn_drafts"("id") ON DELETE no action ON UPDATE no action,
	CONSTRAINT "pawn_loans_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action,
	CONSTRAINT "pawn_loans_shop_reference_key" UNIQUE ("shop_id","ticket_reference"),
	CONSTRAINT "pawn_loans_shop_id_id_key" UNIQUE ("shop_id","id")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "pawn_loans_shop_status_idx" ON "pawn_loans" USING btree ("shop_id","status","created_at");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "pawn_loans_customer_idx" ON "pawn_loans" USING btree ("shop_id","customer_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "collateral_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shop_id" uuid NOT NULL,
	"loan_id" uuid,
	"pawn_draft_id" uuid NOT NULL,
	"description" text NOT NULL,
	"category" text DEFAULT 'other' NOT NULL,
	"metal" text NOT NULL,
	"purity" text DEFAULT '' NOT NULL,
	"gross_weight_grams" text DEFAULT '' NOT NULL,
	"net_weight_grams" text DEFAULT '' NOT NULL,
	"appraised_value_paise" bigint DEFAULT 0 NOT NULL,
	"storage_reference" text DEFAULT '' NOT NULL,
	"condition_notes" text DEFAULT '' NOT NULL,
	"photos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"custody_status" text DEFAULT 'in_vault' NOT NULL,
	"released_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "collateral_items_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE no action ON UPDATE no action,
	CONSTRAINT "collateral_items_loan_id_pawn_loans_id_fk" FOREIGN KEY ("loan_id") REFERENCES "public"."pawn_loans"("id") ON DELETE no action ON UPDATE no action,
	CONSTRAINT "collateral_items_pawn_draft_id_pawn_drafts_id_fk" FOREIGN KEY ("pawn_draft_id") REFERENCES "public"."pawn_drafts"("id") ON DELETE no action ON UPDATE no action,
	CONSTRAINT "collateral_items_shop_id_id_key" UNIQUE ("shop_id","id")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "collateral_items_shop_loan_idx" ON "collateral_items" USING btree ("shop_id","loan_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "collateral_items_custody_idx" ON "collateral_items" USING btree ("shop_id","custody_status");
--> statement-breakpoint
ALTER TABLE "pawn_payments" ADD COLUMN IF NOT EXISTS "loan_id" uuid;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "pawn_payments" ADD CONSTRAINT "pawn_payments_loan_id_pawn_loans_id_fk" FOREIGN KEY ("loan_id") REFERENCES "public"."pawn_loans"("id") ON DELETE no action ON UPDATE no action;
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "pawn_payments_loan_idx" ON "pawn_payments" USING btree ("shop_id","loan_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "pawn_payment_allocations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shop_id" uuid NOT NULL,
	"payment_id" uuid NOT NULL,
	"loan_id" uuid NOT NULL,
	"principal_paid_paise" bigint DEFAULT 0 NOT NULL,
	"interest_paid_paise" bigint DEFAULT 0 NOT NULL,
	"interest_period_start_date" date,
	"interest_period_end_date" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pawn_payment_allocations_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE no action ON UPDATE no action,
	CONSTRAINT "pawn_payment_allocations_payment_id_pawn_payments_id_fk" FOREIGN KEY ("payment_id") REFERENCES "public"."pawn_payments"("id") ON DELETE no action ON UPDATE no action,
	CONSTRAINT "pawn_payment_allocations_loan_id_pawn_loans_id_fk" FOREIGN KEY ("loan_id") REFERENCES "public"."pawn_loans"("id") ON DELETE no action ON UPDATE no action,
	CONSTRAINT "pawn_payment_allocations_shop_id_id_key" UNIQUE ("shop_id","id")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "pawn_payment_alloc_payment_idx" ON "pawn_payment_allocations" USING btree ("shop_id","payment_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "pawn_payment_alloc_loan_idx" ON "pawn_payment_allocations" USING btree ("shop_id","loan_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "journal_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shop_id" uuid NOT NULL,
	"reference_type" text NOT NULL,
	"reference_id" uuid NOT NULL,
	"description" text NOT NULL,
	"transaction_date" date NOT NULL,
	"posted_by" uuid NOT NULL,
	"is_reversed" boolean DEFAULT false NOT NULL,
	"reversal_of_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "journal_transactions_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE no action ON UPDATE no action,
	CONSTRAINT "journal_transactions_posted_by_users_id_fk" FOREIGN KEY ("posted_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action,
	CONSTRAINT "journal_transactions_shop_id_id_key" UNIQUE ("shop_id","id")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "journal_tx_shop_date_idx" ON "journal_transactions" USING btree ("shop_id","transaction_date","id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "journal_tx_reference_idx" ON "journal_transactions" USING btree ("shop_id","reference_type","reference_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "journal_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shop_id" uuid NOT NULL,
	"transaction_id" uuid NOT NULL,
	"account_code" text NOT NULL,
	"direction" text NOT NULL,
	"amount_paise" bigint NOT NULL,
	CONSTRAINT "journal_entries_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE no action ON UPDATE no action,
	CONSTRAINT "journal_entries_transaction_id_journal_transactions_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."journal_transactions"("id") ON DELETE no action ON UPDATE no action,
	CONSTRAINT "journal_entries_shop_id_id_key" UNIQUE ("shop_id","id")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "journal_entries_tx_idx" ON "journal_entries" USING btree ("shop_id","transaction_id");
--> statement-breakpoint
ALTER TABLE "idempotency_keys" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "idempotency_keys" FORCE ROW LEVEL SECURITY;
DO $$ BEGIN
	CREATE POLICY "idempotency_keys_shop" ON "idempotency_keys"
		USING ("shop_id"::text = current_setting('girvii.shop_id', true))
		WITH CHECK ("shop_id"::text = current_setting('girvii.shop_id', true));
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
ALTER TABLE "pawn_loans" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pawn_loans" FORCE ROW LEVEL SECURITY;
DO $$ BEGIN
	CREATE POLICY "pawn_loans_shop" ON "pawn_loans"
		USING ("shop_id"::text = current_setting('girvii.shop_id', true))
		WITH CHECK ("shop_id"::text = current_setting('girvii.shop_id', true));
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
ALTER TABLE "collateral_items" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "collateral_items" FORCE ROW LEVEL SECURITY;
DO $$ BEGIN
	CREATE POLICY "collateral_items_shop" ON "collateral_items"
		USING ("shop_id"::text = current_setting('girvii.shop_id', true))
		WITH CHECK ("shop_id"::text = current_setting('girvii.shop_id', true));
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
ALTER TABLE "pawn_payment_allocations" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pawn_payment_allocations" FORCE ROW LEVEL SECURITY;
DO $$ BEGIN
	CREATE POLICY "pawn_payment_allocations_shop" ON "pawn_payment_allocations"
		USING ("shop_id"::text = current_setting('girvii.shop_id', true))
		WITH CHECK ("shop_id"::text = current_setting('girvii.shop_id', true));
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
ALTER TABLE "journal_transactions" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "journal_transactions" FORCE ROW LEVEL SECURITY;
DO $$ BEGIN
	CREATE POLICY "journal_transactions_shop" ON "journal_transactions"
		USING ("shop_id"::text = current_setting('girvii.shop_id', true))
		WITH CHECK ("shop_id"::text = current_setting('girvii.shop_id', true));
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
ALTER TABLE "journal_entries" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "journal_entries" FORCE ROW LEVEL SECURITY;
DO $$ BEGIN
	CREATE POLICY "journal_entries_shop" ON "journal_entries"
		USING ("shop_id"::text = current_setting('girvii.shop_id', true))
		WITH CHECK ("shop_id"::text = current_setting('girvii.shop_id', true));
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
ALTER TABLE "pawn_payments" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pawn_payments" FORCE ROW LEVEL SECURITY;
DO $$ BEGIN
	CREATE POLICY "pawn_payments_shop" ON "pawn_payments"
		USING ("shop_id"::text = current_setting('girvii.shop_id', true))
		WITH CHECK ("shop_id"::text = current_setting('girvii.shop_id', true));
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;
