CREATE TABLE "workspace_notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shop_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"read_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "workspace_notifications" ADD CONSTRAINT "workspace_notifications_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspace_notifications" ADD CONSTRAINT "workspace_notifications_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "workspace_notifications_order_idx" ON "workspace_notifications" USING btree ("shop_id","user_id","created_at","id");
--> statement-breakpoint
ALTER TABLE "workspace_notifications" ENABLE ROW LEVEL SECURITY;
--> statement-breakpoint
ALTER TABLE "workspace_notifications" FORCE ROW LEVEL SECURITY;
--> statement-breakpoint
CREATE POLICY "workspace_notifications_recipient" ON "workspace_notifications"
  USING (
    "shop_id"::text = current_setting('girvii.shop_id', true)
    AND "user_id"::text = current_setting('girvii.user_id', true)
  )
  WITH CHECK (
    "shop_id"::text = current_setting('girvii.shop_id', true)
    AND "user_id"::text = current_setting('girvii.user_id', true)
  );
