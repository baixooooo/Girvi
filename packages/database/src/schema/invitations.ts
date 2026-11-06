import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

import { shops } from "./shops.js";
import { users } from "./users.js";

export const shopInvitations = pgTable("shop_invitations", {
  id: uuid("id").primaryKey().defaultRandom(),
  shopId: uuid("shop_id")
    .references(() => shops.id)
    .notNull(),
  email: text("email").notNull(),
  role: text("role").notNull().default("cashier"),
  tokenHash: text("token_hash").notNull().unique(),
  invitedBy: uuid("invited_by")
    .references(() => users.id)
    .notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  acceptedAt: timestamp("accepted_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export type ShopInvitation = typeof shopInvitations.$inferSelect;
export type NewShopInvitation = typeof shopInvitations.$inferInsert;
