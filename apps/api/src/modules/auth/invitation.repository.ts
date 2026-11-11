import { createHash, randomBytes } from "node:crypto";

import type { InvitationDetails, ShopMemberRole } from "@girvii/contracts";
import type { DatabaseInstance } from "@girvii/database";

import { ConflictError, ForbiddenError, ValidationError } from "../../common/errors/app-error.js";

type Database = DatabaseInstance["client"];
type InvitationInput = {
  shopId: string;
  email: string;
  role: ShopMemberRole;
  invitedBy: string;
  expiresInHours?: number;
};

export function createInvitationToken() {
  return "inv_" + randomBytes(32).toString("hex");
}

export function hashInvitationToken(token: string) {
  return createHash("sha256").update(token, "utf8").digest("hex");
}

export async function findShopInvitation(
  database: Database,
  token: string,
): Promise<InvitationDetails | null> {
  const [record] = await database<
    {
      id: string;
      email: string;
      shopId: string;
      shopName: string;
      role: ShopMemberRole;
      expiresAt: Date | string;
      isExpired: boolean;
      isAccepted: boolean;
      isRevoked: boolean;
    }[]
  >`
    SELECT i.id, i.email, i.shop_id AS "shopId", s.name AS "shopName", i.role,
      i.expires_at AS "expiresAt", i.expires_at <= now() AS "isExpired",
      i.accepted_at IS NOT NULL AS "isAccepted", i.revoked_at IS NOT NULL AS "isRevoked"
    FROM shop_invitations i
    JOIN shops s ON s.id = i.shop_id AND s.is_active
    WHERE i.token_hash = ${hashInvitationToken(token)}
  `;
  if (!record) return null;
  const { isRevoked, expiresAt, ...details } = record;
  return {
    ...details,
    expiresAt: (typeof expiresAt === "string" ? new Date(expiresAt) : expiresAt).toISOString(),
    isValid: !details.isExpired && !details.isAccepted && !isRevoked,
  };
}

export async function createShopInvitation(database: Database, data: InvitationInput) {
  return database.begin(async (sql) => {
    const [owner] = await sql`
      SELECT s.id FROM shops s
      JOIN shop_memberships m ON s.id = m.shop_id AND m.is_active AND m.user_id = s.owner_id
      JOIN users u ON u.id = s.owner_id AND u.is_active AND u.access_status = 'approved'
      WHERE s.id = ${data.shopId} AND s.owner_id = ${data.invitedBy} AND s.is_active
      FOR SHARE OF s, m, u
    `;
    if (!owner) throw new ForbiddenError("Only the active shop owner can invite team members.");

    const token = createInvitationToken();
    const expiresAt = new Date(Date.now() + (data.expiresInHours ?? 72) * 3600_000).toISOString();
    const [invitation] = await sql<{ id: string }[]>`
      INSERT INTO shop_invitations (shop_id, email, role, token_hash, invited_by, expires_at)
      VALUES (${data.shopId}, ${data.email.toLowerCase()}, ${data.role}, ${hashInvitationToken(token)}, ${data.invitedBy}, ${expiresAt})
      RETURNING id
    `;
    if (!invitation) throw new Error("Invitation was not created.");
    return { id: invitation.id, token, expiresAt };
  });
}

export async function acceptShopInvitation(
  database: Database,
  token: string,
  userId: string,
  verifiedEmail: string,
) {
  return database.begin(async (sql) => {
    const [account] =
      await sql`SELECT access_status, role FROM users WHERE id = ${userId} AND is_active FOR UPDATE`;
    if (!account || account.access_status === "rejected" || account.access_status === "suspended") {
      throw new ForbiddenError("This account cannot accept an invitation.");
    }
    const [invitation] = await sql<
      { id: string; shopId: string; shopName: string; role: ShopMemberRole; invitedBy: string }[]
    >`
      SELECT i.id, i.shop_id AS "shopId", s.name AS "shopName", i.role, i.invited_by AS "invitedBy"
      FROM shop_invitations i JOIN shops s ON s.id = i.shop_id AND s.is_active
      WHERE i.token_hash = ${hashInvitationToken(token)} AND lower(i.email) = ${verifiedEmail.toLowerCase()}
        AND i.accepted_at IS NULL AND i.revoked_at IS NULL AND i.expires_at > now()
      FOR UPDATE OF i FOR SHARE OF s
    `;
    if (!invitation) throw new ValidationError("This invitation is no longer valid.");
    const [member] = await sql`
      SELECT id FROM shop_memberships WHERE shop_id = ${invitation.shopId} AND user_id = ${userId}
    `;
    if (member) throw new ConflictError("This account already has a membership for this shop.");
    await sql`INSERT INTO shop_memberships (shop_id, user_id, role, permissions)
      VALUES (${invitation.shopId}, ${userId}, ${invitation.role}, '["dashboard:read", "pawns:read"]'::jsonb)`;
    await sql`UPDATE shop_invitations SET accepted_at = now() WHERE id = ${invitation.id}`;
    await sql`UPDATE users SET access_status = 'approved',
      role = CASE WHEN access_status IN ('draft', 'pending') AND role = 'shop_owner' THEN 'employee' ELSE role END,
      updated_at = now() WHERE id = ${userId}`;
    await sql`SELECT set_config('girvii.shop_id', ${invitation.shopId}, true),
      set_config('girvii.user_id', ${invitation.invitedBy}, true)`;
    await sql`INSERT INTO workspace_notifications (shop_id, user_id, kind, title, message, navigation_path)
      VALUES (${invitation.shopId}, ${invitation.invitedBy}, 'team_joined', 'Team member joined', 'A new team member accepted the invitation.', 'team')`;
    return {
      success: true,
      shopId: invitation.shopId,
      shopName: invitation.shopName,
      role: invitation.role,
    };
  });
}
