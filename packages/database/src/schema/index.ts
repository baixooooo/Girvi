// Girvii 2.0 Database Schema
// Phase 01: Foundation only. Production business tables TBD pending requirements approval.

import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

/**
 * Foundation ping / system health table for testing and connectivity verification.
 * Business entities (tenants, pawn tickets, items, customers) will be designed in Phase 02+.
 */
export const systemAuditLog = pgTable("system_audit_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  event: text("event").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export type SystemAuditLog = typeof systemAuditLog.$inferSelect;
export type NewSystemAuditLog = typeof systemAuditLog.$inferInsert;
