import { jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { users } from "./users.js";

export const demoSessions = pgTable("demo_sessions", {
  id: text("id").primaryKey(),
  userId: uuid("user_id").references(() => users.id),
  shopId: text("shop_id").notNull(),
  shopName: text("shop_name").notNull(),
  shopCode: text("shop_code").notNull(),
  workspaceData: jsonb("workspace_data").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export type DemoSession = typeof demoSessions.$inferSelect;
export type NewDemoSession = typeof demoSessions.$inferInsert;
