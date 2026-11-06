import type { AuthUser } from "@girvii/contracts";
import type { TransactionSql } from "@girvii/database";

import { ConflictError, ForbiddenError, NotFoundError } from "../../common/errors/app-error.js";
import { type getDatabase } from "../../infrastructure/database.js";

interface ReviewRequest {
  userId: string;
  businessName: string;
  shopCode: string | null;
  status: string;
  createdShopId: string | null;
}

async function lockRequest(sql: TransactionSql, id: string, reviewerId: string) {
  const [reviewer] = await sql`
    SELECT id FROM users WHERE id = ${reviewerId} AND role = 'platform_admin' AND is_active FOR SHARE
  `;
  if (!reviewer) throw new ForbiddenError("Platform administrator access has changed.");
  const [request] = await sql<ReviewRequest[]>`
    SELECT user_id AS "userId", business_name AS "businessName", shop_code AS "shopCode",
      status, created_shop_id AS "createdShopId" FROM access_requests WHERE id = ${id} FOR UPDATE
  `;
  if (!request) throw new NotFoundError("Access request not found.");
  return request;
}

async function recordReview(
  sql: TransactionSql,
  requestId: string,
  userId: string,
  reviewerId: string,
  status: "approved" | "rejected" | "suspended",
  notes: string | undefined,
  shopId: string | null,
) {
  await sql`UPDATE users SET access_status = ${status}, updated_at = now() WHERE id = ${userId}`;
  await sql`
    UPDATE access_requests SET status = ${status}, created_shop_id = ${shopId}, reviewed_by = ${reviewerId},
      reviewed_at = now(), review_notes = ${notes ?? null}, updated_at = now()
    WHERE id = ${requestId}
  `;
  await sql`INSERT INTO system_audit_log (event) VALUES (
    ${JSON.stringify({ action: "access_request." + status, requestId, actorId: reviewerId })}
  )`;
}

export const accessReviewRepository = {
  async approve(
    database: NonNullable<ReturnType<typeof getDatabase>>,
    id: string,
    reviewerId: string,
    notes?: string,
  ) {
    return database.client.begin(async (sql) => {
      const request = await lockRequest(sql, id, reviewerId);
      const replay = request.status === "approved" && request.createdShopId;
      if (!replay && request.status !== "pending")
        throw new ConflictError("Only pending requests can be approved.");
      const shopId = request.createdShopId ?? crypto.randomUUID();
      if (!replay) {
        await sql`INSERT INTO shops (id, name, code, owner_id) VALUES (
          ${shopId}, ${request.businessName}, ${request.shopCode}, ${request.userId}
        )`;
        await sql`INSERT INTO shop_memberships (shop_id, user_id, role, permissions)
          VALUES (${shopId}, ${request.userId}, 'owner', '["*"]'::jsonb)`;
        await recordReview(sql, id, request.userId, reviewerId, "approved", notes, shopId);
      }
      const [user] = await sql<AuthUser[]>`SELECT id, clerk_user_id AS "clerkUserId", email,
        first_name AS "firstName", last_name AS "lastName", role, access_status AS "accessStatus",
        is_active AS "isActive", created_at AS "createdAt" FROM users WHERE id = ${request.userId}`;
      if (!user) throw new NotFoundError("Applicant account not found.");
      return { shopId, user, businessName: request.businessName, replay: Boolean(replay) };
    });
  },

  async update(
    database: NonNullable<ReturnType<typeof getDatabase>>,
    id: string,
    reviewerId: string,
    status: "rejected" | "suspended",
    notes?: string,
  ) {
    return database.client.begin(async (sql) => {
      const request = await lockRequest(sql, id, reviewerId);
      if (request.status === status) return true;
      if (request.status === "draft" || (status === "rejected" && request.status !== "pending")) {
        throw new ConflictError("This request is no longer eligible for that action.");
      }
      await recordReview(sql, id, request.userId, reviewerId, status, notes, request.createdShopId);
      return true;
    });
  },
};
