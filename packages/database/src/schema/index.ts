// Girvii 2.0 Database Schema
// Phase 01 & 02: Foundation, Auth, Shops, Memberships, Invitations, Access Requests, Demo Sessions.

import { pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";

export * from "./access-requests.js";
export * from "./demo-sessions.js";
export * from "./invitations.js";
export * from "./memberships.js";
export * from "./operations.js";
export * from "./shops.js";
export * from "./users.js";

/**
 * Foundation ping / system health table for testing and connectivity verification.
 */
export const systemAuditLog = pgTable("system_audit_log", {
  id: uuid("id").primaryKey().defaultRandom(),
  event: text("event").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export type SystemAuditLog = typeof systemAuditLog.$inferSelect;
export type NewSystemAuditLog = typeof systemAuditLog.$inferInsert;
