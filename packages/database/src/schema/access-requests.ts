import { integer, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { shops } from "./shops.js";
import { users } from "./users.js";

export const accessRequests = pgTable("access_requests", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id),
  businessName: text("business_name").notNull(),
  city: text("city").notNull(),
  state: text("state").notNull(),
  shopCode: text("shop_code"),
  operationsData: jsonb("operations_data").notNull(),
  surveyData: jsonb("survey_data"),
  step: integer("step").notNull().default(1),
  status: text("status").notNull().default("draft"),
  reviewedBy: uuid("reviewed_by"),
  reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
  reviewNotes: text("review_notes"),
  createdShopId: uuid("created_shop_id").references(() => shops.id),
  submittedAt: timestamp("submitted_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export type AccessRequest = typeof accessRequests.$inferSelect;
export type NewAccessRequest = typeof accessRequests.$inferInsert;
