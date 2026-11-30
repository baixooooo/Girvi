import type {
  AccessRequestSummary,
  AccountAccessStatus,
  AuthShopMembership,
  AuthUser,
  InvitationDetails,
  OnboardingBusinessData,
  OnboardingOperationsData,
  OnboardingProgressData,
  OnboardingSurveyData,
  ShopMemberRole,
  UserRole,
} from "@girvii/contracts";

import {
  AppError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../common/errors/app-error.js";
import { env } from "../../config/env.js";
import { getDatabase } from "../../infrastructure/database.js";
import { emailService } from "../../infrastructure/email.js";
import { accessReviewRepository } from "../admin/access-review.repository.js";
import {
  acceptShopInvitation,
  createInvitationToken,
  createShopInvitation,
  findShopInvitation,
  hashInvitationToken,
} from "./invitation.repository.js";

// In-memory fallback store for development/testing when PostgreSQL is not connected
export interface MemoryStore {
  users: Map<string, AuthUser & { updatedAt?: string }>;
  shops: Map<
    string,
    {
      id: string;
      name: string;
      code?: string | null;
      ownerId: string;
      isActive: boolean;
      createdAt: string;
      updatedAt: string;
    }
  >;
  memberships: Map<
    string,
    {
      id: string;
      shopId: string;
      userId: string;
      role: ShopMemberRole;
      permissions: string[];
      isActive: boolean;
      createdAt: string;
      updatedAt: string;
    }
  >;
  invitations: Map<
    string,
    {
      id: string;
      shopId: string;
      email: string;
      role: ShopMemberRole;
      tokenHash: string;
      invitedBy: string;
      expiresAt: string;
      acceptedAt?: string | null;
      revokedAt?: string | null;
      createdAt: string;
    }
  >;
  accessRequests: Map<
    string,
    AccessRequestSummary & { step: number; userId: string; updatedAt?: string }
  >;
}

export const memoryStore: MemoryStore = {
  users: new Map(),
  shops: new Map(),
  memberships: new Map(),
  invitations: new Map(),
  accessRequests: new Map(),
};

/**
 * Checks whether the given user identifier or email matches the designated platform administrator.
 * Designated admin: username/id "idontknowniki" or email "admin@girvi.com" / "admin@girvii.com".
 */
export function isDesignatedPlatformAdmin(
  clerkUserId?: string | null,
  email?: string | null,
): boolean {
  const normEmail = email?.toLowerCase().trim();
  const normId = clerkUserId?.toLowerCase().trim();
  return (
    normEmail === "admin@girvi.com" ||
    normEmail === "admin@girvii.com" ||
    normEmail === "nikhilsonu2k7@gmail.com" ||
    normId === "idontknowniki" ||
    Boolean(normId && normId.includes("idontknowniki"))
  );
}

export class AuthRepository {
  async findUserByClerkId(clerkUserId: string): Promise<AuthUser | null> {
    const db = getDatabase();
    if (db) {
      try {
        const result = await db.client`
          SELECT id, clerk_user_id as "clerkUserId", email, first_name as "firstName", last_name as "lastName", role, access_status as "accessStatus", is_active as "isActive", created_at as "createdAt"
          FROM users
          WHERE clerk_user_id = ${clerkUserId}
          LIMIT 1
        `;
        if (result.length > 0) {
          const row = result[0]!;
          const isTargetAdmin = isDesignatedPlatformAdmin(
            String(row.clerkUserId),
            String(row.email),
          );
          const effectiveRole: UserRole = isTargetAdmin ? "platform_admin" : (row.role as UserRole);
          const effectiveStatus: AccountAccessStatus = isTargetAdmin
            ? "approved"
            : (row.accessStatus as AccountAccessStatus) || "draft";

          if (isTargetAdmin && (row.role !== "platform_admin" || row.accessStatus !== "approved")) {
            void db.client`
              UPDATE users
              SET role = 'platform_admin', access_status = 'approved', updated_at = NOW()
              WHERE id = ${row.id}
            `.catch(() => {});
          }

          const user: AuthUser = {
            id: String(row.id),
            clerkUserId: String(row.clerkUserId),
            email: String(row.email),
            firstName: row.firstName ? String(row.firstName) : null,
            lastName: row.lastName ? String(row.lastName) : null,
            role: effectiveRole,
            accessStatus: effectiveStatus,
            isActive: Boolean(row.isActive),
            createdAt: new Date(row.createdAt).toISOString(),
          };
          memoryStore.users.set(user.id, user);
          return user;
        }
      } catch {
        // Fallback to memory store if query fails
      }
    }

    // Memory store fallback
    for (const u of memoryStore.users.values()) {
      if (u.clerkUserId === clerkUserId) {
        if (isDesignatedPlatformAdmin(u.clerkUserId, u.email)) {
          u.role = "platform_admin";
          u.accessStatus = "approved";
        }
        return u;
      }
    }
    return null;
  }

  async findUserById(userId: string): Promise<AuthUser | null> {
    const db = getDatabase();
    if (db) {
      try {
        const result = await db.client`
          SELECT id, clerk_user_id as "clerkUserId", email, first_name as "firstName", last_name as "lastName", role, access_status as "accessStatus", is_active as "isActive", created_at as "createdAt"
          FROM users
          WHERE id = ${userId}
          LIMIT 1
        `;
        if (result.length > 0) {
          const row = result[0]!;
          const isTargetAdmin = isDesignatedPlatformAdmin(
            String(row.clerkUserId),
            String(row.email),
          );
          const effectiveRole: UserRole = isTargetAdmin ? "platform_admin" : (row.role as UserRole);
          const effectiveStatus: AccountAccessStatus = isTargetAdmin
            ? "approved"
            : (row.accessStatus as AccountAccessStatus) || "draft";

          return {
            id: String(row.id),
            clerkUserId: String(row.clerkUserId),
            email: String(row.email),
            firstName: row.firstName ? String(row.firstName) : null,
            lastName: row.lastName ? String(row.lastName) : null,
            role: effectiveRole,
            accessStatus: effectiveStatus,
            isActive: Boolean(row.isActive),
            createdAt: new Date(row.createdAt).toISOString(),
          };
        }
      } catch {
        // Fallback
      }
    }

    const memUser = memoryStore.users.get(userId);
    if (memUser && isDesignatedPlatformAdmin(memUser.clerkUserId, memUser.email)) {
      memUser.role = "platform_admin";
      memUser.accessStatus = "approved";
    }
    return memUser || null;
  }

  async findUserByEmail(email: string): Promise<AuthUser | null> {
    const normalized = email.toLowerCase().trim();
    const db = getDatabase();
    if (db) {
      try {
        const result = await db.client`
          SELECT id, clerk_user_id as "clerkUserId", email, first_name as "firstName", last_name as "lastName", role, access_status as "accessStatus", is_active as "isActive", created_at as "createdAt"
          FROM users
          WHERE LOWER(email) = ${normalized}
          LIMIT 1
        `;
        if (result.length > 0) {
          const row = result[0]!;
          const isTargetAdmin = isDesignatedPlatformAdmin(
            String(row.clerkUserId),
            String(row.email),
          );
          const effectiveRole: UserRole = isTargetAdmin ? "platform_admin" : (row.role as UserRole);
          const effectiveStatus: AccountAccessStatus = isTargetAdmin
            ? "approved"
            : (row.accessStatus as AccountAccessStatus) || "draft";

          return {
            id: String(row.id),
            clerkUserId: String(row.clerkUserId),
            email: String(row.email),
            firstName: row.firstName ? String(row.firstName) : null,
            lastName: row.lastName ? String(row.lastName) : null,
            role: effectiveRole,
            accessStatus: effectiveStatus,
            isActive: Boolean(row.isActive),
            createdAt: new Date(row.createdAt).toISOString(),
          };
        }
      } catch {
        // Fallback to memory store
      }
    }

    for (const u of memoryStore.users.values()) {
      if (u.email.toLowerCase() === normalized) {
        if (isDesignatedPlatformAdmin(u.clerkUserId, u.email)) {
          u.role = "platform_admin";
          u.accessStatus = "approved";
        }
        return u;
      }
    }
    return null;
  }

  async upsertUser(data: {
    clerkUserId: string;
    email: string;
    firstName?: string | null;
    lastName?: string | null;
    role?: UserRole;
    accessStatus?: AccountAccessStatus;
  }): Promise<AuthUser> {
    const existing = await this.findUserByClerkId(data.clerkUserId);
    const now = new Date().toISOString();

    const isTargetAdmin =
      isDesignatedPlatformAdmin(data.clerkUserId, data.email) ||
      (existing ? isDesignatedPlatformAdmin(existing.clerkUserId, existing.email) : false);

    const resolvedRole: UserRole = isTargetAdmin ? "platform_admin" : data.role || "shop_owner";
    const resolvedStatus: AccountAccessStatus = isTargetAdmin
      ? "approved"
      : data.accessStatus || (data.role === "platform_admin" ? "approved" : "draft");

    const db = getDatabase();
    if (db) {
      try {
        if (existing) {
          const updated: AuthUser = {
            ...existing,
            email: data.email || existing.email,
            firstName: data.firstName !== undefined ? data.firstName : existing.firstName,
            lastName: data.lastName !== undefined ? data.lastName : existing.lastName,
            role: isTargetAdmin ? "platform_admin" : data.role || existing.role,
            accessStatus: isTargetAdmin ? "approved" : data.accessStatus || existing.accessStatus,
          };

          await db.client`
            UPDATE users
            SET email = ${updated.email}, first_name = ${updated.firstName ?? null}, last_name = ${updated.lastName ?? null}, role = ${updated.role}, access_status = ${updated.accessStatus}, updated_at = NOW()
            WHERE id = ${existing.id}
          `;

          memoryStore.users.set(existing.id, updated);
          return updated;
        }

        const id = crypto.randomUUID();

        const [row] = await db.client`
          INSERT INTO users (id, clerk_user_id, email, first_name, last_name, role, access_status, is_active, created_at, updated_at)
          VALUES (${id}, ${data.clerkUserId}, ${data.email}, ${data.firstName ?? null}, ${data.lastName ?? null}, ${resolvedRole}, ${resolvedStatus}, true, NOW(), NOW())
          ON CONFLICT (clerk_user_id) DO UPDATE
          SET email = EXCLUDED.email,
              first_name = COALESCE(EXCLUDED.first_name, users.first_name),
              last_name = COALESCE(EXCLUDED.last_name, users.last_name),
              role = CASE WHEN EXCLUDED.role = 'platform_admin' THEN 'platform_admin' ELSE users.role END,
              access_status = CASE WHEN EXCLUDED.role = 'platform_admin' THEN 'approved' ELSE users.access_status END,
              updated_at = NOW()
          RETURNING id, clerk_user_id as "clerkUserId", email, first_name as "firstName", last_name as "lastName", role, access_status as "accessStatus", is_active as "isActive", created_at as "createdAt"
        `;

        const user: AuthUser = {
          id: String(row!.id),
          clerkUserId: String(row!.clerkUserId),
          email: String(row!.email),
          firstName: row!.firstName ? String(row!.firstName) : null,
          lastName: row!.lastName ? String(row!.lastName) : null,
          role: row!.role as UserRole,
          accessStatus: (row!.accessStatus as AccountAccessStatus) || "draft",
          isActive: Boolean(row!.isActive),
          createdAt: new Date(row!.createdAt).toISOString(),
        };

        memoryStore.users.set(user.id, user);
        return user;
      } catch (error) {
        if (env.NODE_ENV !== "test") {
          throw error;
        }
      }
    }

    if (env.NODE_ENV !== "test") {
      throw new AppError("Database storage is unavailable.", 503, "DATABASE_UNAVAILABLE");
    }

    // In-memory fallback strictly for isolated offline unit tests without database
    const memoryExisting =
      existing || [...memoryStore.users.values()].find((u) => u.clerkUserId === data.clerkUserId);

    if (memoryExisting) {
      const updated: AuthUser = {
        ...memoryExisting,
        email: data.email || memoryExisting.email,
        firstName: data.firstName !== undefined ? data.firstName : memoryExisting.firstName,
        lastName: data.lastName !== undefined ? data.lastName : memoryExisting.lastName,
        role: isTargetAdmin ? "platform_admin" : data.role || memoryExisting.role,
        accessStatus: isTargetAdmin ? "approved" : data.accessStatus || memoryExisting.accessStatus,
      };
      memoryStore.users.set(memoryExisting.id, updated);
      return updated;
    }

    const id = crypto.randomUUID();

    const newUser: AuthUser = {
      id,
      clerkUserId: data.clerkUserId,
      email: data.email,
      firstName: data.firstName || null,
      lastName: data.lastName || null,
      role: resolvedRole,
      accessStatus: resolvedStatus,
      isActive: true,
      createdAt: now,
    };

    const alreadyInserted = [...memoryStore.users.values()].find(
      (u) => u.clerkUserId === data.clerkUserId,
    );
    if (alreadyInserted) {
      return alreadyInserted;
    }

    memoryStore.users.set(id, newUser);
    return newUser;
  }

  async updateUserAccessStatus(userId: string, accessStatus: AccountAccessStatus): Promise<void> {
    const user = await this.findUserById(userId);
    if (!user) return;

    user.accessStatus = accessStatus;

    const db = getDatabase();
    if (db) {
      try {
        await db.client`
          UPDATE users
          SET access_status = ${accessStatus}, updated_at = NOW()
          WHERE id = ${userId}
        `;
      } catch (error) {
        if (env.NODE_ENV !== "test") throw error;
      }
    } else if (env.NODE_ENV !== "test") {
      throw new AppError("Database storage is unavailable.", 503, "DATABASE_UNAVAILABLE");
    }

    memoryStore.users.set(userId, user);
  }

  // --- Onboarding & Access Requests Lifecycle ---

  async saveOnboardingProgress(
    userId: string,
    data: {
      step: number;
      business: OnboardingBusinessData;
      operations?: OnboardingOperationsData | null;
      survey?: OnboardingSurveyData | null;
    },
  ): Promise<OnboardingProgressData> {
    const user = await this.findUserById(userId);
    const existingReq = await this.findAccessRequestByUserId(userId);
    const now = new Date().toISOString();

    const operationsData: OnboardingOperationsData = data.operations || {
      shopsCount: "1",
      teamSize: "1",
      recordMethod: "paper",
    };

    if (existingReq) {
      const updated: AccessRequestSummary & { step: number; userId: string; updatedAt?: string } = {
        ...existingReq,
        businessName: data.business.businessName,
        city: data.business.city,
        state: data.business.state,
        shopCode: data.business.shopCode || null,
        operationsData,
        surveyData: data.survey || null,
        step: data.step,
        updatedAt: now,
      };

      const db = getDatabase();
      if (db) {
        try {
          await db.client`
            UPDATE access_requests
            SET business_name = ${updated.businessName}, city = ${updated.city}, state = ${updated.state}, shop_code = ${updated.shopCode ?? null}, operations_data = ${JSON.stringify(updated.operationsData)}::jsonb, survey_data = ${JSON.stringify(updated.surveyData)}::jsonb, step = ${updated.step}, updated_at = NOW()
            WHERE id = ${existingReq.id}
          `;
        } catch (error) {
          if (env.NODE_ENV !== "test") throw error;
        }
      } else if (env.NODE_ENV !== "test") {
        throw new AppError("Database storage is unavailable.", 503, "DATABASE_UNAVAILABLE");
      }

      memoryStore.accessRequests.set(existingReq.id, updated);

      return {
        step: updated.step,
        business: {
          businessName: updated.businessName,
          city: updated.city,
          state: updated.state,
          shopCode: updated.shopCode,
        },
        operations: updated.operationsData,
        survey: updated.surveyData,
        status: updated.status,
      };
    }

    const id = crypto.randomUUID();
    const newReq: AccessRequestSummary & { step: number; userId: string; updatedAt?: string } = {
      id,
      userId,
      applicantEmail: user?.email || "",
      applicantName: user ? `${user.firstName || ""} ${user.lastName || ""}`.trim() : null,
      businessName: data.business.businessName,
      city: data.business.city,
      state: data.business.state,
      shopCode: data.business.shopCode || null,
      operationsData,
      surveyData: data.survey || null,
      status: "draft",
      step: data.step,
      submittedAt: now,
      updatedAt: now,
    };

    const db = getDatabase();
    if (db) {
      try {
        await db.client`
          INSERT INTO access_requests (id, user_id, business_name, city, state, shop_code, operations_data, survey_data, step, status, created_at, updated_at)
          VALUES (${newReq.id}, ${userId}, ${newReq.businessName}, ${newReq.city}, ${newReq.state}, ${newReq.shopCode ?? null}, ${JSON.stringify(newReq.operationsData)}::jsonb, ${JSON.stringify(newReq.surveyData)}::jsonb, ${newReq.step}, 'draft', NOW(), NOW())
        `;
      } catch (error) {
        if (env.NODE_ENV !== "test") throw error;
      }
    } else if (env.NODE_ENV !== "test") {
      throw new AppError("Database storage is unavailable.", 503, "DATABASE_UNAVAILABLE");
    }

    memoryStore.accessRequests.set(id, newReq);

    return {
      step: newReq.step,
      business: {
        businessName: newReq.businessName,
        city: newReq.city,
        state: newReq.state,
        shopCode: newReq.shopCode,
      },
      operations: newReq.operationsData,
      survey: newReq.surveyData,
      status: "draft",
    };
  }

  async findAccessRequestByUserId(
    userId: string,
  ): Promise<(AccessRequestSummary & { step: number }) | null> {
    const db = getDatabase();
    if (db) {
      try {
        const result = await db.client`
          SELECT r.id, r.user_id as "userId", u.email as "applicantEmail", u.first_name as "firstName", u.last_name as "lastName", r.business_name as "businessName", r.city, r.state, r.shop_code as "shopCode", r.operations_data as "operationsData", r.survey_data as "surveyData", r.step, r.status, r.submitted_at as "submittedAt", r.reviewed_at as "reviewedAt", r.review_notes as "reviewNotes", r.created_shop_id as "createdShopId"
          FROM access_requests r
          JOIN users u ON r.user_id = u.id
          WHERE r.user_id = ${userId}
          ORDER BY r.created_at DESC
          LIMIT 1
        `;
        if (result.length > 0) {
          const r = result[0]!;
          return {
            id: String(r.id),
            userId: String(r.userId),
            applicantEmail: String(r.applicantEmail),
            applicantName: `${r.firstName || ""} ${r.lastName || ""}`.trim() || null,
            businessName: String(r.businessName),
            city: String(r.city),
            state: String(r.state),
            shopCode: r.shopCode ? String(r.shopCode) : null,
            operationsData: r.operationsData as OnboardingOperationsData,
            surveyData: r.surveyData as OnboardingSurveyData,
            step: Number(r.step) || 1,
            status: r.status as AccountAccessStatus,
            submittedAt: r.submittedAt
              ? new Date(r.submittedAt).toISOString()
              : new Date().toISOString(),
            reviewedAt: r.reviewedAt ? new Date(r.reviewedAt).toISOString() : null,
            reviewNotes: r.reviewNotes ? String(r.reviewNotes) : null,
            createdShopId: r.createdShopId ? String(r.createdShopId) : null,
          };
        }
      } catch {
        // Fallback
      }
    }

    for (const req of memoryStore.accessRequests.values()) {
      if (req.userId === userId) {
        return req;
      }
    }
    return null;
  }

  async getOnboardingProgress(userId: string): Promise<OnboardingProgressData | null> {
    const req = await this.findAccessRequestByUserId(userId);
    if (!req) return null;

    return {
      step: req.step,
      business: {
        businessName: req.businessName,
        city: req.city,
        state: req.state,
        shopCode: req.shopCode,
      },
      operations: req.operationsData,
      survey: req.surveyData,
      status: req.status,
      submittedAt: req.submittedAt,
    };
  }

  async submitAccessRequest(userId: string): Promise<AccessRequestSummary> {
    const req = await this.findAccessRequestByUserId(userId);
    if (!req) {
      throw new Error(
        "No onboarding draft found to submit. Please complete your business details.",
      );
    }

    if (req.status === "approved") {
      throw new Error("Your early access application has already been approved.");
    }

    if (req.status === "pending") {
      return req; // Idempotent return
    }

    const now = new Date().toISOString();
    const updatedStatus: AccountAccessStatus = "pending";

    const db = getDatabase();
    if (db) {
      try {
        await db.client.begin(async (sql) => {
          await sql`
            UPDATE access_requests
            SET status = ${updatedStatus}, step = 4, submitted_at = NOW(), updated_at = NOW()
            WHERE id = ${req.id}
          `;
          await sql`
            UPDATE users
            SET access_status = ${updatedStatus}, updated_at = NOW()
            WHERE id = ${userId}
          `;
        });
      } catch (error) {
        if (env.NODE_ENV !== "test") throw error;
      }
    } else if (env.NODE_ENV !== "test") {
      throw new AppError("Database storage is unavailable.", 503, "DATABASE_UNAVAILABLE");
    }

    // Update in-memory fallback
    const user = await this.findUserById(userId);
    if (user) {
      user.accessStatus = updatedStatus;
      memoryStore.users.set(userId, user);
    }

    const memoryReq = memoryStore.accessRequests.get(req.id);
    if (memoryReq) {
      memoryReq.status = updatedStatus;
      memoryReq.step = 4;
      memoryReq.submittedAt = now;
    }

    return {
      id: req.id,
      userId: req.userId,
      applicantEmail: req.applicantEmail,
      applicantName: req.applicantName,
      businessName: req.businessName,
      city: req.city,
      state: req.state,
      shopCode: req.shopCode,
      operationsData: req.operationsData,
      surveyData: req.surveyData,
      status: updatedStatus,
      submittedAt: now,
      reviewedAt: req.reviewedAt,
      reviewNotes: req.reviewNotes,
      createdShopId: req.createdShopId,
    };
  }

  async listAccessRequests(statusFilter?: AccountAccessStatus): Promise<AccessRequestSummary[]> {
    const db = getDatabase();
    if (db) {
      try {
        const query = statusFilter
          ? db.client`
              SELECT r.id, r.user_id as "userId", u.email as "applicantEmail", u.first_name as "firstName", u.last_name as "lastName", r.business_name as "businessName", r.city, r.state, r.shop_code as "shopCode", r.operations_data as "operationsData", r.survey_data as "surveyData", r.status, r.submitted_at as "submittedAt", r.reviewed_at as "reviewedAt", r.review_notes as "reviewNotes", r.created_shop_id as "createdShopId"
              FROM access_requests r
              JOIN users u ON r.user_id = u.id
              WHERE r.status = ${statusFilter}
              ORDER BY r.submitted_at DESC
            `
          : db.client`
              SELECT r.id, r.user_id as "userId", u.email as "applicantEmail", u.first_name as "firstName", u.last_name as "lastName", r.business_name as "businessName", r.city, r.state, r.shop_code as "shopCode", r.operations_data as "operationsData", r.survey_data as "surveyData", r.status, r.submitted_at as "submittedAt", r.reviewed_at as "reviewedAt", r.review_notes as "reviewNotes", r.created_shop_id as "createdShopId"
              FROM access_requests r
              JOIN users u ON r.user_id = u.id
              ORDER BY r.submitted_at DESC
            `;

        const result = await query;
        return result.map((r) => ({
          id: String(r.id),
          userId: String(r.userId),
          applicantEmail: String(r.applicantEmail),
          applicantName: `${r.firstName || ""} ${r.lastName || ""}`.trim() || null,
          businessName: String(r.businessName),
          city: String(r.city),
          state: String(r.state),
          shopCode: r.shopCode ? String(r.shopCode) : null,
          operationsData: r.operationsData as OnboardingOperationsData,
          surveyData: r.surveyData as OnboardingSurveyData,
          status: r.status as AccountAccessStatus,
          submittedAt: r.submittedAt
            ? new Date(r.submittedAt).toISOString()
            : new Date().toISOString(),
          reviewedAt: r.reviewedAt ? new Date(r.reviewedAt).toISOString() : null,
          reviewNotes: r.reviewNotes ? String(r.reviewNotes) : null,
          createdShopId: r.createdShopId ? String(r.createdShopId) : null,
        }));
      } catch {
        // Fallback
      }
    }

    const list: AccessRequestSummary[] = [];
    for (const req of memoryStore.accessRequests.values()) {
      if (!statusFilter || req.status === statusFilter) {
        list.push(req);
      }
    }
    return list;
  }

  async getAccessRequestById(id: string): Promise<AccessRequestSummary | null> {
    const db = getDatabase();
    if (db) {
      try {
        const result = await db.client`
          SELECT r.id, r.user_id as "userId", u.email as "applicantEmail", u.first_name as "firstName", u.last_name as "lastName", r.business_name as "businessName", r.city, r.state, r.shop_code as "shopCode", r.operations_data as "operationsData", r.survey_data as "surveyData", r.status, r.submitted_at as "submittedAt", r.reviewed_at as "reviewedAt", r.review_notes as "reviewNotes", r.created_shop_id as "createdShopId"
          FROM access_requests r
          JOIN users u ON r.user_id = u.id
          WHERE r.id = ${id}
          LIMIT 1
        `;
        if (result.length > 0) {
          const r = result[0]!;
          return {
            id: String(r.id),
            userId: String(r.userId),
            applicantEmail: String(r.applicantEmail),
            applicantName: `${r.firstName || ""} ${r.lastName || ""}`.trim() || null,
            businessName: String(r.businessName),
            city: String(r.city),
            state: String(r.state),
            shopCode: r.shopCode ? String(r.shopCode) : null,
            operationsData: r.operationsData as OnboardingOperationsData,
            surveyData: r.surveyData as OnboardingSurveyData,
            status: r.status as AccountAccessStatus,
            submittedAt: r.submittedAt
              ? new Date(r.submittedAt).toISOString()
              : new Date().toISOString(),
            reviewedAt: r.reviewedAt ? new Date(r.reviewedAt).toISOString() : null,
            reviewNotes: r.reviewNotes ? String(r.reviewNotes) : null,
            createdShopId: r.createdShopId ? String(r.createdShopId) : null,
          };
        }
      } catch {
        // Fallback
      }
    }

    return memoryStore.accessRequests.get(id) || null;
  }

  private readonly approvals = new Map<
    string,
    ReturnType<AuthRepository["approveAccessRequestOnce"]>
  >();

  async approveAccessRequest(id: string, reviewerId: string, notes?: string) {
    const database = getDatabase();
    if (database) {
      const result = await accessReviewRepository.approve(database, id, reviewerId, notes);
      if (!result.replay) {
        await emailService.sendApprovalNotification({
          email: result.user.email,
          businessName: result.businessName,
          recipientName: [result.user.firstName, result.user.lastName].filter(Boolean).join(" "),
        });
      }
      return {
        success: true,
        status: "approved" as const,
        createdShopId: result.shopId,
        shopId: result.shopId,
        user: result.user,
      };
    }
    if (env.NODE_ENV === "production")
      throw new AppError("Review storage is unavailable.", 503, "REVIEW_STORAGE_UNAVAILABLE");

    const pending = this.approvals.get(id);
    if (pending) return pending;
    const approval = this.approveAccessRequestOnce(id, notes);
    this.approvals.set(id, approval);
    try {
      return await approval;
    } finally {
      this.approvals.delete(id);
    }
  }

  private async approveAccessRequestOnce(
    id: string,
    notes?: string,
  ): Promise<{
    success: boolean;
    status: "approved";
    createdShopId: string;
    shopId: string;
    user: AuthUser;
  }> {
    const req = await this.getAccessRequestById(id);
    if (!req) {
      throw new NotFoundError("Access request not found.");
    }

    // Idempotent safeguard: if already approved and shop exists, return existing
    if (req.status === "approved" && req.createdShopId) {
      const user = (await this.findUserById(req.userId))!;
      return {
        success: true,
        status: "approved" as const,
        createdShopId: req.createdShopId,
        shopId: req.createdShopId,
        user,
      };
    }

    if (req.status !== "pending") throw new ConflictError("Only pending requests can be approved.");
    const now = new Date().toISOString();

    // 1. Provision the shop and owner membership for local development.
    const { shopId } = await this.createShopWithOwner({
      name: req.businessName,
      code: req.shopCode || undefined,
      ownerId: req.userId,
    });

    // 2. Update user status to approved
    await this.updateUserAccessStatus(req.userId, "approved");
    const user = (await this.findUserById(req.userId))!;

    // 3. Update access request record
    const memoryReq = memoryStore.accessRequests.get(id);
    if (memoryReq) {
      memoryReq.status = "approved";
      memoryReq.reviewedAt = now;
      memoryReq.reviewNotes = notes || null;
      memoryReq.createdShopId = shopId;
    }

    // 4. Send approval notification via transactional email service boundary
    await emailService.sendApprovalNotification({
      email: req.applicantEmail,
      businessName: req.businessName,
      recipientName: req.applicantName,
    });

    return { success: true, status: "approved" as const, createdShopId: shopId, shopId, user };
  }

  async rejectAccessRequest(id: string, reviewerId: string, notes?: string): Promise<boolean> {
    const database = getDatabase();
    if (database) return accessReviewRepository.update(database, id, reviewerId, "rejected", notes);
    if (env.NODE_ENV === "production")
      throw new AppError("Review storage is unavailable.", 503, "REVIEW_STORAGE_UNAVAILABLE");
    const req = await this.getAccessRequestById(id);
    if (!req) return false;

    const now = new Date().toISOString();
    await this.updateUserAccessStatus(req.userId, "rejected");

    const db = getDatabase();
    if (db) {
      try {
        await db.client`
          UPDATE access_requests
          SET status = 'rejected', reviewed_by = ${reviewerId}, reviewed_at = NOW(), review_notes = ${notes || null}, updated_at = NOW()
          WHERE id = ${id}
        `;
      } catch {
        // ignore
      }
    }

    const memoryReq = memoryStore.accessRequests.get(id);
    if (memoryReq) {
      memoryReq.status = "rejected";
      memoryReq.reviewedAt = now;
      memoryReq.reviewNotes = notes || null;
    }

    return true;
  }

  async suspendAccessRequest(id: string, reviewerId: string, notes?: string): Promise<boolean> {
    const database = getDatabase();
    if (database)
      return accessReviewRepository.update(database, id, reviewerId, "suspended", notes);
    if (env.NODE_ENV === "production")
      throw new AppError("Review storage is unavailable.", 503, "REVIEW_STORAGE_UNAVAILABLE");
    const req = await this.getAccessRequestById(id);
    if (!req) return false;

    const now = new Date().toISOString();
    await this.updateUserAccessStatus(req.userId, "suspended");

    const db = getDatabase();
    if (db) {
      try {
        await db.client`
          UPDATE access_requests
          SET status = 'suspended', reviewed_by = ${reviewerId}, reviewed_at = NOW(), review_notes = ${notes || null}, updated_at = NOW()
          WHERE id = ${id}
        `;
      } catch {
        // ignore
      }
    }

    const memoryReq = memoryStore.accessRequests.get(id);
    if (memoryReq) {
      memoryReq.status = "suspended";
      memoryReq.reviewedAt = now;
      memoryReq.reviewNotes = notes || null;
    }

    return true;
  }

  // --- Shops, Memberships & Invitations ---

  async findUserShops(userId: string): Promise<AuthShopMembership[]> {
    const db = getDatabase();
    if (db) {
      try {
        const result = await db.client`
          SELECT s.id as "shopId", s.name as "shopName", s.code as "shopCode", m.role, m.permissions, (s.owner_id = ${userId}) as "isOwner"
          FROM shop_memberships m
          JOIN shops s ON m.shop_id = s.id
          WHERE m.user_id = ${userId} AND m.is_active = true AND s.is_active = true
        `;
        return result.map((r) => ({
          shopId: String(r.shopId),
          shopName: String(r.shopName),
          shopCode: r.shopCode ? String(r.shopCode) : null,
          role: r.role as ShopMemberRole,
          permissions: Array.isArray(r.permissions) ? r.permissions : [],
          isOwner: Boolean(r.isOwner),
        }));
      } catch {
        // Fallback to memory store
      }
    }

    const memberships: AuthShopMembership[] = [];
    for (const m of memoryStore.memberships.values()) {
      if (m.userId === userId && m.isActive) {
        const shop = memoryStore.shops.get(m.shopId);
        if (shop && shop.isActive) {
          memberships.push({
            shopId: shop.id,
            shopName: shop.name,
            shopCode: shop.code || null,
            role: m.role,
            permissions: m.permissions,
            isOwner: shop.ownerId === userId,
          });
        }
      }
    }
    return memberships;
  }

  async createShopWithOwner(data: {
    name: string;
    code?: string;
    ownerId: string;
  }): Promise<{ shopId: string; membershipId: string }> {
    const shopId = crypto.randomUUID();
    const membershipId = crypto.randomUUID();
    const now = new Date().toISOString();

    const db = getDatabase();
    if (db) {
      try {
        await db.client.begin(async (sql) => {
          const [owner] = await sql`
            SELECT u.id FROM users u JOIN shops s ON s.owner_id = u.id AND s.is_active
            JOIN shop_memberships m ON m.shop_id = s.id AND m.user_id = u.id AND m.is_active
            WHERE u.id = ${data.ownerId} AND u.role = 'shop_owner' AND u.access_status = 'approved' AND u.is_active
            LIMIT 1 FOR SHARE OF u, m
          `;
          if (!owner)
            throw new ForbiddenError("An approved shop owner is required to add another shop.");
          await sql`
            INSERT INTO shops (id, name, code, owner_id, is_active, created_at, updated_at)
            VALUES (${shopId}, ${data.name}, ${data.code || null}, ${data.ownerId}, true, NOW(), NOW())
          `;
          await sql`
            INSERT INTO shop_memberships (id, shop_id, user_id, role, permissions, is_active, created_at, updated_at)
            VALUES (${membershipId}, ${shopId}, ${data.ownerId}, 'owner', '["*"]'::jsonb, true, NOW(), NOW())
          `;
        });
        return { shopId, membershipId };
      } catch (error) {
        if (error && typeof error === "object" && "code" in error && error.code === "23505") {
          throw new ConflictError("This shop code is already in use.");
        }
        throw error;
      }
    }
    if (env.NODE_ENV === "production")
      throw new AppError("Shop storage is unavailable.", 503, "SHOP_STORAGE_UNAVAILABLE");

    memoryStore.shops.set(shopId, {
      id: shopId,
      name: data.name,
      code: data.code || null,
      ownerId: data.ownerId,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });

    memoryStore.memberships.set(membershipId, {
      id: membershipId,
      shopId,
      userId: data.ownerId,
      role: "owner",
      permissions: ["*"],
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });

    return { shopId, membershipId };
  }

  async findInvitationByToken(token: string): Promise<InvitationDetails | null> {
    const database = getDatabase();
    if (database) return findShopInvitation(database.client, token);
    if (env.NODE_ENV !== "test") {
      throw new AppError(
        "Invitation storage is unavailable.",
        503,
        "INVITATION_STORAGE_UNAVAILABLE",
      );
    }

    const tokenHash = hashInvitationToken(token);
    const invitation = [...memoryStore.invitations.values()].find(
      (record) => record.tokenHash === tokenHash,
    );
    if (!invitation) return null;
    const shop = memoryStore.shops.get(invitation.shopId);
    if (!shop?.isActive) return null;
    const isExpired = Date.parse(invitation.expiresAt) <= Date.now();
    const isAccepted = Boolean(invitation.acceptedAt);
    return {
      id: invitation.id,
      email: invitation.email,
      shopId: invitation.shopId,
      shopName: shop.name,
      role: invitation.role,
      expiresAt: invitation.expiresAt,
      isValid: !isExpired && !isAccepted && !invitation.revokedAt,
      isExpired,
      isAccepted,
    };
  }

  async createInvitation(data: {
    shopId: string;
    email: string;
    role: ShopMemberRole;
    invitedBy: string;
    expiresInHours?: number;
  }) {
    const database = getDatabase();
    if (database) return createShopInvitation(database.client, data);
    if (env.NODE_ENV !== "test") {
      throw new AppError(
        "Invitation storage is unavailable.",
        503,
        "INVITATION_STORAGE_UNAVAILABLE",
      );
    }

    const id = crypto.randomUUID();
    const token = createInvitationToken();
    const expiresAt = new Date(Date.now() + (data.expiresInHours ?? 72) * 3600_000).toISOString();
    memoryStore.invitations.set(id, {
      id,
      shopId: data.shopId,
      email: data.email.toLowerCase(),
      role: data.role,
      tokenHash: hashInvitationToken(token),
      invitedBy: data.invitedBy,
      expiresAt,
      createdAt: new Date().toISOString(),
    });
    return { id, token, expiresAt };
  }

  async acceptInvitation(token: string, userId: string, verifiedEmail: string) {
    const database = getDatabase();
    if (database) return acceptShopInvitation(database.client, token, userId, verifiedEmail);
    if (env.NODE_ENV !== "test") {
      throw new AppError(
        "Invitation storage is unavailable.",
        503,
        "INVITATION_STORAGE_UNAVAILABLE",
      );
    }
    const invitation = await this.findInvitationByToken(token);
    if (!invitation?.isValid || invitation.email.toLowerCase() !== verifiedEmail.toLowerCase()) {
      return null;
    }

    const record = memoryStore.invitations.get(invitation.id);
    const user = memoryStore.users.get(userId);
    const now = new Date().toISOString();
    if (
      !record ||
      record.acceptedAt ||
      record.revokedAt ||
      Date.parse(record.expiresAt) <= Date.now()
    )
      return null;
    if (!user?.isActive || user.accessStatus === "suspended" || user.accessStatus === "rejected") {
      throw new ForbiddenError("This account cannot accept an invitation.");
    }
    if (
      [...memoryStore.memberships.values()].some(
        (member) => member.shopId === invitation.shopId && member.userId === userId,
      )
    ) {
      throw new ConflictError("This account already has a membership for this shop.");
    }

    const membershipId = crypto.randomUUID();
    record.acceptedAt = now;
    memoryStore.memberships.set(membershipId, {
      id: membershipId,
      shopId: invitation.shopId,
      userId,
      role: invitation.role,
      permissions: ["dashboard:read", "pawns:read"],
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
    if (
      user.role === "shop_owner" &&
      (user.accessStatus === "draft" || user.accessStatus === "pending")
    ) {
      user.role = "employee";
    }
    user.accessStatus = "approved";
    return {
      success: true,
      shopId: invitation.shopId,
      shopName: invitation.shopName,
      role: invitation.role,
    };
  }

  // Clear memory store for test isolation
  resetMemoryStore() {
    memoryStore.users.clear();
    memoryStore.shops.clear();
    memoryStore.memberships.clear();
    memoryStore.invitations.clear();
    memoryStore.accessRequests.clear();
  }
}

export const authRepository = new AuthRepository();
