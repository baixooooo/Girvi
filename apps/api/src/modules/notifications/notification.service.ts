import crypto from "node:crypto";

import type {
  NotificationFeed,
  WorkspaceNotification,
  WorkspaceNotificationKind,
} from "@girvii/contracts";
import type { TransactionSql } from "@girvii/database";

import { AppError, NotFoundError } from "../../common/errors/app-error.js";
import { getDatabase } from "../../infrastructure/database.js";
import { demoService } from "../demo/demo.service.js";
import type { OperationsScope } from "../operations/operations.repository.js";

type Transaction = TransactionSql<Record<string, never>>;
const uuidRegex = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export interface CreateNotificationParams {
  shopId: string;
  kind: WorkspaceNotificationKind;
  title: string;
  message: string;
  recordId?: string;
  navigationPath?: string;
  targetUserIds?: string[];
  metadata?: Record<string, unknown>;
  dedupeKey?: string;
  sql?: Transaction;
  demoToken?: string;
}

export class NotificationService {
  async createNotification(
    params: CreateNotificationParams,
  ): Promise<{ count: number; ids: string[] }> {
    const {
      shopId,
      kind,
      title,
      message,
      recordId = "",
      navigationPath = "",
      targetUserIds,
      metadata = {},
      dedupeKey = "",
      sql,
      demoToken,
    } = params;

    // Handle demo session storage
    if (demoToken) {
      const session = await demoService.getSession(demoToken);
      if (!session || session.shopId !== shopId) return { count: 0, ids: [] };

      const recipientId = session.userId || "demo_owner";
      const existing = dedupeKey
        ? session.operations.notifications.find(
            (n) =>
              n.shopId === shopId &&
              n.userId === recipientId &&
              (n.metadata as Record<string, unknown> | undefined)?._dedupeKey === dedupeKey,
          )
        : null;

      if (existing) {
        return { count: 0, ids: [] };
      }

      const notifId = crypto.randomUUID();
      const notification: WorkspaceNotification = {
        id: notifId,
        shopId,
        userId: recipientId,
        kind,
        title,
        message,
        recordId,
        navigationPath,
        metadata: dedupeKey ? { ...metadata, _dedupeKey: dedupeKey } : metadata,
        readAt: null,
        createdAt: new Date().toISOString(),
      };

      session.operations.notifications.unshift(notification);
      return { count: 1, ids: [notifId] };
    }

    // Production / PostgreSQL storage
    const runInTx = async (tx: Transaction) => {
      let recipientIds = targetUserIds;
      if (!recipientIds || recipientIds.length === 0) {
        // Query shop owner and managers
        const recipients = await tx<{ userId: string }[]>`
          SELECT DISTINCT user_id AS "userId" FROM (
            SELECT owner_id AS user_id FROM shops WHERE id = ${shopId}
            UNION
            SELECT user_id FROM shop_memberships
            WHERE shop_id = ${shopId} AND role IN ('owner', 'manager') AND is_active
          ) r
        `;
        recipientIds = recipients.map((r) => r.userId);
      }

      if (recipientIds.length === 0) return { count: 0, ids: [] };

      const insertedIds: string[] = [];
      for (const userId of recipientIds) {
        if (dedupeKey) {
          const [existing] = await tx<{ id: string }[]>`
            SELECT id FROM workspace_notifications
            WHERE shop_id = ${shopId} AND user_id = ${userId} AND dedupe_key = ${dedupeKey}
            LIMIT 1
          `;
          if (existing) continue;
        }

        const [created] = await tx<{ id: string }[]>`
          INSERT INTO workspace_notifications (
            shop_id, user_id, kind, title, message, record_id, navigation_path, metadata, dedupe_key
          )
          VALUES (
            ${shopId}, ${userId}, ${kind}, ${title}, ${message}, ${recordId}, ${navigationPath},
            ${JSON.stringify(metadata)}::jsonb, ${dedupeKey}
          )
          RETURNING id
        `;
        if (created) insertedIds.push(created.id);
      }

      return { count: insertedIds.length, ids: insertedIds };
    };

    if (sql) {
      return runInTx(sql);
    }

    const database = getDatabase();
    if (!database) {
      return { count: 0, ids: [] };
    }

    return database.client.begin(runInTx);
  }

  async listNotifications(scope: OperationsScope, limit = 30): Promise<NotificationFeed> {
    if (scope.demoToken) {
      const session = await demoService.getSession(scope.demoToken);
      if (!session) return { items: [], unreadCount: 0 };
      const items = (session.operations.notifications || []).filter(
        (n) => n.shopId === scope.shopId,
      );
      const unreadCount = items.filter((n) => !n.readAt).length;
      return { items: items.slice(0, limit), unreadCount };
    }

    const database = getDatabase();
    if (!database) throw new AppError("Operational storage is unavailable.", 503);

    return database.client.begin(async (sql) => {
      await sql`SELECT set_config('girvii.shop_id', ${scope.shopId}, true), set_config('girvii.user_id', ${scope.user.id}, true)`;
      const items = await sql<WorkspaceNotification[]>`
        SELECT id, shop_id AS "shopId", user_id AS "userId", kind, title, message,
               record_id AS "recordId", navigation_path AS "navigationPath",
               metadata, created_at AS "createdAt", read_at AS "readAt"
        FROM workspace_notifications
        WHERE shop_id = ${scope.shopId} AND user_id = ${scope.user.id}
        ORDER BY created_at DESC, id DESC
        LIMIT ${limit}
      `;

      const [count] = await sql<{ unreadCount: number }[]>`
        SELECT count(*)::int AS "unreadCount"
        FROM workspace_notifications
        WHERE shop_id = ${scope.shopId} AND user_id = ${scope.user.id} AND read_at IS NULL
      `;

      return { items, unreadCount: count?.unreadCount ?? 0 };
    });
  }

  async markAsRead(scope: OperationsScope, id?: string): Promise<{ success: boolean }> {
    if (id !== undefined && !uuidRegex.test(id)) {
      throw new NotFoundError("Notification not found.");
    }

    if (scope.demoToken) {
      const session = await demoService.getSession(scope.demoToken);
      if (!session) return { success: true };
      const now = new Date().toISOString();
      for (const item of session.operations.notifications || []) {
        if (item.shopId === scope.shopId && (id === undefined || item.id === id)) {
          if (!item.readAt) item.readAt = now;
        }
      }
      return { success: true };
    }

    const database = getDatabase();
    if (!database) throw new AppError("Operational storage is unavailable.", 503);

    const cleanId = id && uuidRegex.test(id) ? id : null;

    return database.client.begin(async (sql) => {
      await sql`SELECT set_config('girvii.shop_id', ${scope.shopId}, true), set_config('girvii.user_id', ${scope.user.id}, true)`;
      await sql`
        UPDATE workspace_notifications
        SET read_at = now()
        WHERE shop_id = ${scope.shopId} AND user_id = ${scope.user.id} AND read_at IS NULL
          AND (${cleanId}::uuid IS NULL OR id = ${cleanId}::uuid)
      `;
      return { success: true };
    });
  }
}

export const notificationService = new NotificationService();
