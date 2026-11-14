ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "alternate_phone" text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "state" text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "pincode" text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "date_of_birth" text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "photo_url" text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "identity_type" text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "customers" ADD COLUMN IF NOT EXISTS "identity_number_last4" text DEFAULT '' NOT NULL;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "pawn_payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shop_id" uuid NOT NULL,
	"pawn_draft_id" uuid NOT NULL,
	"customer_id" uuid NOT NULL,
	"amount_paise" bigint NOT NULL,
	"payment_method" text DEFAULT 'cash' NOT NULL,
	"payment_date" date NOT NULL,
	"transaction_reference" text DEFAULT '' NOT NULL,
	"notes" text DEFAULT '' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pawn_payments_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE no action ON UPDATE no action,
	CONSTRAINT "pawn_payments_pawn_draft_id_pawn_drafts_id_fk" FOREIGN KEY ("pawn_draft_id") REFERENCES "public"."pawn_drafts"("id") ON DELETE no action ON UPDATE no action,
	CONSTRAINT "pawn_payments_customer_id_customers_id_fk" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE no action ON UPDATE no action
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "pawn_payments_shop_order_idx" ON "pawn_payments" USING btree ("shop_id","created_at","id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "pawn_payments_pawn_idx" ON "pawn_payments" USING btree ("shop_id","pawn_draft_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "pawn_payments_customer_idx" ON "pawn_payments" USING btree ("shop_id","customer_id");
