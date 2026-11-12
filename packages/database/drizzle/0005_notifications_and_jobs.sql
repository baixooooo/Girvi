-- Migration: 0005_notifications_and_jobs
-- Non-destructive additive migration for rich notifications and background job infrastructure.

ALTER TABLE "workspace_notifications" ADD COLUMN IF NOT EXISTS "title" text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "workspace_notifications" ADD COLUMN IF NOT EXISTS "message" text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "workspace_notifications" ADD COLUMN IF NOT EXISTS "record_id" text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "workspace_notifications" ADD COLUMN IF NOT EXISTS "navigation_path" text DEFAULT '' NOT NULL;
--> statement-breakpoint
ALTER TABLE "workspace_notifications" ADD COLUMN IF NOT EXISTS "metadata" jsonb DEFAULT '{}'::jsonb NOT NULL;
--> statement-breakpoint
ALTER TABLE "workspace_notifications" ADD COLUMN IF NOT EXISTS "dedupe_key" text DEFAULT '' NOT NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "workspace_notifications_dedupe_idx" ON "workspace_notifications" USING btree ("shop_id","user_id","dedupe_key");
--> statement-breakpoint
DO $$ BEGIN
	DROP POLICY IF EXISTS "workspace_notifications_recipient" ON "workspace_notifications";
	CREATE POLICY "workspace_notifications_recipient" ON "workspace_notifications"
		USING (
			"shop_id"::text = current_setting('girvii.shop_id', true)
			AND "user_id"::text = current_setting('girvii.user_id', true)
		)
		WITH CHECK (
			"shop_id"::text = current_setting('girvii.shop_id', true)
		);
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "background_jobs" (
	"name" text PRIMARY KEY NOT NULL,
	"status" text DEFAULT 'idle' NOT NULL,
	"last_run_at" timestamp with time zone,
	"last_finished_at" timestamp with time zone,
	"last_success_at" timestamp with time zone,
	"last_error" text,
	"concurrency_token" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "background_job_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"job_name" text NOT NULL,
	"started_at" timestamp with time zone DEFAULT now() NOT NULL,
	"finished_at" timestamp with time zone,
	"status" text DEFAULT 'running' NOT NULL,
	"result_summary" text,
	"error_message" text,
	"metadata" jsonb DEFAULT '{}'::jsonb NOT NULL,
	CONSTRAINT "background_job_logs_job_name_background_jobs_name_fk" FOREIGN KEY ("job_name") REFERENCES "public"."background_jobs"("name") ON DELETE no action ON UPDATE no action
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "background_job_logs_name_idx" ON "background_job_logs" USING btree ("job_name","started_at");
