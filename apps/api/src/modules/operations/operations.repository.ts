import type {
  AuthUser,
  CustomerInput,
  CustomerRecord,
  NotificationFeed,
  OperationsListQuery,
  OperationsPage,
  PawnDraft,
  PawnDraftInput,
  PermissionCode,
  ShopInvitationRecord,
  ShopTeamMember,
  WorkspaceNotification,
} from "@girvii/contracts";
import type { TransactionSql } from "@girvii/database";

import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../common/errors/app-error.js";
import { getDatabase } from "../../infrastructure/database.js";
import { demoService } from "../demo/demo.service.js";

type Transaction = TransactionSql<Record<string, never>>;
export type OperationsScope = { user: AuthUser; shopId: string; demoToken?: string };
const pageSize = 20;
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const pattern = (value: string) => "%" + value.toLowerCase().replace(/[\\%_]/g, "\\$&") + "%";

async function scoped<T>(
  scope: OperationsScope,
  permission: PermissionCode | null,
  run: (sql: Transaction) => Promise<T>,
): Promise<T> {
  const database = getDatabase();
  if (!database)
    throw new AppError(
      "Operational storage is unavailable.",
      503,
      "OPERATIONAL_STORAGE_UNAVAILABLE",
    );
  if (!uuid.test(scope.shopId) || !uuid.test(scope.user.id)) throw new ForbiddenError();

  return database.client.begin(async (sql) => {
    const [member] = await sql`
      SELECT m.id
      FROM shop_memberships m
      JOIN shops s ON s.id = m.shop_id AND s.is_active
      JOIN users u ON u.id = m.user_id AND u.is_active AND u.access_status = 'approved'
      WHERE m.shop_id = ${scope.shopId} AND m.user_id = ${scope.user.id} AND m.is_active
        AND (${permission}::text IS NULL OR s.owner_id = u.id OR m.role = 'owner' OR m.permissions ? '*' OR m.permissions ? ${permission})
      LIMIT 1 FOR SHARE OF m, u
    `;
    if (!member) throw new ForbiddenError("Shop access has changed.");
    await sql`SELECT set_config('girvii.shop_id', ${scope.shopId}, true), set_config('girvii.user_id', ${scope.user.id}, true)`;
    return run(sql);
  }) as Promise<T>;
}

async function demoData(scope: OperationsScope) {
  if (!scope.demoToken) throw new ForbiddenError();
  const session = await demoService.getSession(scope.demoToken);
  if (!session || session.shopId !== scope.shopId) throw new ForbiddenError();
  return session.operations;
}

function pageResult<T>(records: T[], page: number): OperationsPage<T> {
  return { records: records.slice(0, pageSize), page, hasNext: records.length > pageSize };
}

function demoPage<T>(
  records: T[],
  query: OperationsListQuery,
  matches: (record: T, term: string) => boolean,
) {
  const start = (query.page - 1) * pageSize;
  return pageResult(
    records
      .filter((record) => matches(record, query.q.toLowerCase()))
      .slice(start, start + pageSize + 1),
    query.page,
  );
}

function find<T extends { id: string }>(records: T[], id: string): T {
  const record = records.find((item) => item.id === id);
  if (!record) throw new NotFoundError();
  return record;
}

const customerColumns = 'id, name, phone, address, city, notes, created_at AS "createdAt"';
const draftColumns =
  'id, customer_id AS "customerId", reference, principal_paise::text AS "principalPaise", rate, rate_period AS "ratePeriod", pledge_date::text AS "pledgeDate", items, created_at AS "createdAt"';

export const operationsRepository = {
  async notifications(scope: OperationsScope): Promise<NotificationFeed> {
    if (scope.demoToken) return { items: [], unreadCount: 0 };
    return scoped(scope, null, async (sql) => {
      const items = await sql<WorkspaceNotification[]>`
        SELECT id, kind, created_at AS "createdAt", read_at AS "readAt" FROM workspace_notifications
        WHERE shop_id = ${scope.shopId} AND user_id = ${scope.user.id}
        ORDER BY created_at DESC, id DESC LIMIT 30
      `;
      const [count] = await sql<{ unreadCount: number }[]>`
        SELECT count(*)::int AS "unreadCount" FROM workspace_notifications
          WHERE shop_id = ${scope.shopId} AND user_id = ${scope.user.id} AND read_at IS NULL
      `;
      return { items, unreadCount: count?.unreadCount ?? 0 };
    });
  },

  async readNotifications(scope: OperationsScope, id?: string) {
    if (id !== undefined && !uuid.test(id)) throw new NotFoundError();
    return scoped(scope, null, async (sql) => {
      await sql`
        UPDATE workspace_notifications SET read_at = now()
          WHERE shop_id = ${scope.shopId} AND user_id = ${scope.user.id} AND read_at IS NULL
          AND (${id ?? null}::uuid IS NULL OR id = ${id ?? null}::uuid)
      `;
      return { success: true };
    });
  },
  async updateShopName(scope: OperationsScope, name: string) {
    return scoped(scope, "settings:update", async (sql) => {
      const [shop] = await sql<{ name: string }[]>`
        UPDATE shops SET name = ${name}, updated_at = now()
        WHERE id = ${scope.shopId} AND is_active RETURNING name
      `;
      if (!shop) throw new NotFoundError("Shop not found.");
      return shop;
    });
  },
  async listInvitations(scope: OperationsScope, { page }: OperationsListQuery) {
    return scoped(scope, "employees:read", async (sql) => {
      const invitations = await sql<ShopInvitationRecord[]>`
        SELECT id, email, role, expires_at AS "expiresAt", CASE WHEN revoked_at IS NOT NULL THEN 'revoked'
          WHEN accepted_at IS NOT NULL THEN 'accepted'
          WHEN expires_at <= now() THEN 'expired' ELSE 'pending' END AS status
        FROM shop_invitations WHERE shop_id = ${scope.shopId}
        ORDER BY created_at DESC, id DESC LIMIT ${pageSize + 1} OFFSET ${(page - 1) * pageSize}
      `;
      return pageResult(invitations, page);
    });
  },

  async listTeam(scope: OperationsScope, { page }: OperationsListQuery) {
    return scoped(scope, "employees:read", async (sql) => {
      const members = await sql<ShopTeamMember[]>`
        SELECT m.id, concat_ws(' ', u.first_name, u.last_name) AS name, u.email, m.role
        FROM shop_memberships m JOIN users u ON u.id = m.user_id
        WHERE m.shop_id = ${scope.shopId} AND m.is_active AND u.is_active AND u.access_status = 'approved'
        ORDER BY m.created_at, m.id LIMIT ${pageSize + 1} OFFSET ${(page - 1) * pageSize}
      `;
      return pageResult(members, page);
    });
  },
  async listCustomers(scope: OperationsScope, query: OperationsListQuery) {
    if (scope.demoToken) {
      const data = await demoData(scope);
      return demoPage(data.customers, query, (record, term) =>
        [record.name, record.phone, record.city].some((value) =>
          value.toLowerCase().includes(term),
        ),
      );
    }
    return scoped(scope, "customers:read", async (sql) => {
      const match = pattern(query.q);
      const records = await sql<CustomerRecord[]>`
        SELECT ${sql.unsafe(customerColumns)} FROM customers WHERE shop_id = ${scope.shopId}
          AND (lower(name) LIKE ${match} OR lower(phone) LIKE ${match} OR lower(city) LIKE ${match})
        ORDER BY created_at DESC, id DESC LIMIT ${pageSize + 1} OFFSET ${(query.page - 1) * pageSize}
      `;
      return pageResult(records, query.page);
    });
  },

  async getCustomer(scope: OperationsScope, id: string) {
    if (scope.demoToken) return find((await demoData(scope)).customers, id);
    if (!uuid.test(id)) throw new NotFoundError();
    return scoped(scope, "customers:read", async (sql) =>
      find(
        await sql<CustomerRecord[]>`
      SELECT ${sql.unsafe(customerColumns)} FROM customers WHERE shop_id = ${scope.shopId} AND id = ${id}
    `,
        id,
      ),
    );
  },

  async createCustomer(scope: OperationsScope, input: CustomerInput) {
    if (scope.demoToken) {
      const data = await demoData(scope);
      const record = { ...input, id: crypto.randomUUID(), createdAt: new Date().toISOString() };
      data.customers.unshift(record);
      return record;
    }
    return scoped(scope, "customers:create", async (sql) => {
      const [record] = await sql<CustomerRecord[]>`
        INSERT INTO customers (shop_id, name, phone, address, city, notes)
        VALUES (${scope.shopId}, ${input.name}, ${input.phone}, ${input.address}, ${input.city}, ${input.notes})
        RETURNING ${sql.unsafe(customerColumns)}
      `;
      return record;
    });
  },

  async updateCustomer(scope: OperationsScope, id: string, input: CustomerInput) {
    if (scope.demoToken) return Object.assign(find((await demoData(scope)).customers, id), input);
    if (!uuid.test(id)) throw new NotFoundError();
    return scoped(scope, "customers:update", async (sql) =>
      find(
        await sql<CustomerRecord[]>`
      UPDATE customers SET name = ${input.name}, phone = ${input.phone},
        address = ${input.address}, city = ${input.city}, notes = ${input.notes}, updated_at = now()
      WHERE shop_id = ${scope.shopId} AND id = ${id} RETURNING ${sql.unsafe(customerColumns)}
    `,
        id,
      ),
    );
  },

  async listPawns(scope: OperationsScope, query: OperationsListQuery) {
    if (scope.demoToken)
      return demoPage(
        (await demoData(scope)).drafts,
        query,
        (draft, term) =>
          (!query.customerId || draft.customerId === query.customerId) &&
          draft.reference.toLowerCase().includes(term),
      );
    if (query.customerId && !uuid.test(query.customerId)) throw new NotFoundError();
    return scoped(scope, "pawns:read", async (sql) => {
      const records = await sql<PawnDraft[]>`
        SELECT ${sql.unsafe(draftColumns)} FROM pawn_drafts WHERE shop_id = ${scope.shopId}
          AND lower(reference) LIKE ${pattern(query.q)}
          AND (${query.customerId ?? null}::uuid IS NULL OR customer_id = ${query.customerId ?? null}::uuid)
        ORDER BY created_at DESC, id DESC LIMIT ${pageSize + 1} OFFSET ${(query.page - 1) * pageSize}
      `;
      return pageResult(records, query.page);
    });
  },

  async getPawn(scope: OperationsScope, id: string) {
    if (scope.demoToken) return find((await demoData(scope)).drafts, id);
    if (!uuid.test(id)) throw new NotFoundError();
    return scoped(scope, "pawns:read", async (sql) =>
      find(
        await sql<PawnDraft[]>`
      SELECT ${sql.unsafe(draftColumns)} FROM pawn_drafts WHERE shop_id = ${scope.shopId} AND id = ${id}
    `,
        id,
      ),
    );
  },

  async createPawn(scope: OperationsScope, input: PawnDraftInput) {
    if (scope.demoToken) {
      const data = await demoData(scope);
      find(data.customers, input.customerId);
      if (data.drafts.some((draft) => draft.reference === input.reference))
        throw new ConflictError("This ticket reference is already in use.");
      const record = { ...input, id: crypto.randomUUID(), createdAt: new Date().toISOString() };
      data.drafts.unshift(record);
      return record;
    }
    if (!uuid.test(input.customerId)) throw new NotFoundError("Customer not found.");
    try {
      return await scoped(scope, "pawns:create", async (sql) => {
        find(
          await sql<
            { id: string }[]
          >`SELECT id FROM customers WHERE shop_id = ${scope.shopId} AND id = ${input.customerId}`,
          input.customerId,
        );
        const [record] = await sql<PawnDraft[]>`
          INSERT INTO pawn_drafts (shop_id, customer_id, reference, principal_paise, rate, rate_period, pledge_date, items)
          VALUES (${scope.shopId}, ${input.customerId}, ${input.reference}, ${input.principalPaise}, ${input.rate}, ${input.ratePeriod}, ${input.pledgeDate}, ${JSON.stringify(input.items)}::jsonb)
          RETURNING ${sql.unsafe(draftColumns)}
        `;
        return record;
      });
    } catch (error) {
      if (error && typeof error === "object" && "code" in error && error.code === "23505") {
        throw new ConflictError("This ticket reference is already in use.");
      }
      throw error;
    }
  },
};
