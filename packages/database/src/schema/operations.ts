import {
  bigint,
  date,
  foreignKey,
  index,
  jsonb,
  pgTable,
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
    address: text("address").notNull().default(""),
    city: text("city").notNull().default(""),
    notes: text("notes").notNull().default(""),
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
  ],
);
