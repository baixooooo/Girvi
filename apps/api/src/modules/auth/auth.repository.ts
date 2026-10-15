import type {
  AccessRequestSummary,
  AccountAccessStatus,
  AuthShopMembership,
  AuthUser,
  OnboardingBusinessData,
  OnboardingOperationsData,
  OnboardingProgressData,
  OnboardingSurveyData,
  ShopMemberRole,
  UserRole,
} from "@girvii/contracts";

import { getDatabase } from "../../infrastructure/database.js";
import { emailService } from "../../infrastructure/email.js";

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
      token: string;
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
          return {
            id: String(row.id),
            clerkUserId: String(row.clerkUserId),
            email: String(row.email),
            firstName: row.firstName ? String(row.firstName) : null,
            lastName: row.lastName ? String(row.lastName) : null,
            role: row.role as UserRole,
            accessStatus: (row.accessStatus as AccountAccessStatus) || "draft",
            isActive: Boolean(row.isActive),
            createdAt: new Date(row.createdAt).toISOString(),
          };
        }
      } catch {
        // Fallback to memory store if query fails
      }
    }

    // Memory store fallback
    for (const u of memoryStore.users.values()) {
      if (u.clerkUserId === clerkUserId) {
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
          return {
            id: String(row.id),
            clerkUserId: String(row.clerkUserId),
            email: String(row.email),
            firstName: row.firstName ? String(row.firstName) : null,
            lastName: row.lastName ? String(row.lastName) : null,
            role: row.role as UserRole,
            accessStatus: (row.accessStatus as AccountAccessStatus) || "draft",
            isActive: Boolean(row.isActive),
            createdAt: new Date(row.createdAt).toISOString(),
          };
        }
      } catch {
        // Fallback
      }
    }

    return memoryStore.users.get(userId) || null;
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
          return {
            id: String(row.id),
            clerkUserId: String(row.clerkUserId),
            email: String(row.email),
            firstName: row.firstName ? String(row.firstName) : null,
            lastName: row.lastName ? String(row.lastName) : null,
            role: row.role as UserRole,
            accessStatus: (row.accessStatus as AccountAccessStatus) || "draft",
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

    if (existing) {
      const updated: AuthUser = {
        ...existing,
        email: data.email || existing.email,
        firstName: data.firstName !== undefined ? data.firstName : existing.firstName,
        lastName: data.lastName !== undefined ? data.lastName : existing.lastName,
        role: data.role || existing.role,
        accessStatus: data.accessStatus || existing.accessStatus,
      };

      const db = getDatabase();
      if (db) {
        try {
          await db.client`
            UPDATE users
            SET email = ${updated.email}, first_name = ${updated.firstName ?? null}, last_name = ${updated.lastName ?? null}, role = ${updated.role}, access_status = ${updated.accessStatus}, updated_at = NOW()
            WHERE id = ${existing.id}
          `;
        } catch {
          // ignore
        }
      }

      memoryStore.users.set(existing.id, updated);
      return updated;
    }

    const id = crypto.randomUUID();
    const isPlatformAdmin = data.role === "platform_admin";
    const initialStatus: AccountAccessStatus =
      data.accessStatus || (isPlatformAdmin ? "approved" : "draft");

    const newUser: AuthUser = {
      id,
      clerkUserId: data.clerkUserId,
      email: data.email,
      firstName: data.firstName || null,
      lastName: data.lastName || null,
      role: data.role || "shop_owner",
      accessStatus: initialStatus,
      isActive: true,
      createdAt: now,
    };

    const db = getDatabase();
    if (db) {
      try {
        await db.client`
          INSERT INTO users (id, clerk_user_id, email, first_name, last_name, role, access_status, is_active, created_at, updated_at)
          VALUES (${newUser.id}, ${newUser.clerkUserId}, ${newUser.email}, ${newUser.firstName ?? null}, ${newUser.lastName ?? null}, ${newUser.role}, ${newUser.accessStatus}, ${newUser.isActive}, NOW(), NOW())
        `;
      } catch {
        // ignore
      }
    }

    memoryStore.users.set(id, newUser);
    return newUser;
  }

  async updateUserAccessStatus(userId: string, accessStatus: AccountAccessStatus): Promise<void> {
    const user = await this.findUserById(userId);
    if (!user) return;

    user.accessStatus = accessStatus;
    memoryStore.users.set(userId, user);

    const db = getDatabase();
    if (db) {
      try {
        await db.client`
          UPDATE users
          SET access_status = ${accessStatus}, updated_at = NOW()
          WHERE id = ${userId}
        `;
      } catch {
        // ignore
      }
    }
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
        } catch {
          // ignore
        }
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
      } catch {
        // ignore
      }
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
        await db.client`
          UPDATE access_requests
          SET status = ${updatedStatus}, step = 4, submitted_at = NOW(), updated_at = NOW()
          WHERE id = ${req.id}
        `;
      } catch {
        // ignore
      }
    }

    // Update user access status in DB and memory
    await this.updateUserAccessStatus(userId, updatedStatus);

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

  async approveAccessRequest(
    id: string,
    reviewerId: string,
    notes?: string,
  ): Promise<{
    success: boolean;
    shopId: string;
    user: AuthUser;
    status?: string;
    createdShopId?: string;
  }> {
    const req = await this.getAccessRequestById(id);
    if (!req) {
      throw new Error("Access request not found");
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

    const now = new Date().toISOString();

    // 1. Provision the real production pawnshop and owner membership
    const { shopId } = await this.createShopWithOwner({
      name: req.businessName,
      code: req.shopCode || undefined,
      ownerId: req.userId,
    });

    // 2. Update user status to approved
    await this.updateUserAccessStatus(req.userId, "approved");
    const user = (await this.findUserById(req.userId))!;

    // 3. Update access request record
    const db = getDatabase();
    if (db) {
      try {
        await db.client`
          UPDATE access_requests
          SET status = 'approved', reviewed_by = ${reviewerId}, reviewed_at = NOW(), review_notes = ${notes || null}, created_shop_id = ${shopId}, updated_at = NOW()
          WHERE id = ${id}
        `;
      } catch {
        // ignore
      }
    }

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
          await sql`
            INSERT INTO shops (id, name, code, owner_id, is_active, created_at, updated_at)
            VALUES (${shopId}, ${data.name}, ${data.code || null}, ${data.ownerId}, true, NOW(), NOW())
          `;
          await sql`
            INSERT INTO shop_memberships (id, shop_id, user_id, role, permissions, is_active, created_at, updated_at)
            VALUES (${membershipId}, ${shopId}, ${data.ownerId}, 'owner', '["*"]'::jsonb, true, NOW(), NOW())
          `;
        });
      } catch {
        // ignore
      }
    }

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

  async findInvitationByToken(token: string) {
    const db = getDatabase();
    if (db) {
      try {
        const result = await db.client`
          SELECT i.id, i.token, i.email, i.shop_id as "shopId", s.name as "shopName", i.role, i.expires_at as "expiresAt", i.accepted_at as "acceptedAt", i.revoked_at as "revokedAt"
          FROM shop_invitations i
          JOIN shops s ON i.shop_id = s.id
          WHERE i.token = ${token}
          LIMIT 1
        `;
        if (result.length > 0) {
          const r = result[0]!;
          const expiresAt = new Date(r.expiresAt);
          const now = new Date();
          const isExpired = expiresAt < now;
          const isAccepted = Boolean(r.acceptedAt);
          const isRevoked = Boolean(r.revokedAt);
          const isValid = !isExpired && !isAccepted && !isRevoked;

          return {
            id: String(r.id),
            token: String(r.token),
            email: String(r.email),
            shopId: String(r.shopId),
            shopName: String(r.shopName),
            role: r.role as ShopMemberRole,
            expiresAt: expiresAt.toISOString(),
            isValid,
            isExpired,
            isAccepted,
          };
        }
      } catch {
        // Fallback
      }
    }

    for (const inv of memoryStore.invitations.values()) {
      if (inv.token === token) {
        const shop = memoryStore.shops.get(inv.shopId);
        const expiresAt = new Date(inv.expiresAt);
        const now = new Date();
        const isExpired = expiresAt < now;
        const isAccepted = Boolean(inv.acceptedAt);
        const isRevoked = Boolean(inv.revokedAt);
        const isValid = !isExpired && !isAccepted && !isRevoked;

        return {
          id: inv.id,
          token: inv.token,
          email: inv.email,
          shopId: inv.shopId,
          shopName: shop ? shop.name : "Girvii Pawnshop",
          role: inv.role,
          expiresAt: inv.expiresAt,
          isValid,
          isExpired,
          isAccepted,
        };
      }
    }

    return null;
  }

  async createInvitation(data: {
    shopId: string;
    email: string;
    role: ShopMemberRole;
    invitedBy: string;
    expiresInHours?: number;
  }) {
    const id = crypto.randomUUID();
    const token = `inv_${crypto.randomUUID().replace(/-/g, "")}`;
    const expiresAt = new Date(
      Date.now() + (data.expiresInHours || 72) * 3600 * 1000,
    ).toISOString();
    const now = new Date().toISOString();

    const db = getDatabase();
    if (db) {
      try {
        await db.client`
          INSERT INTO shop_invitations (id, shop_id, email, role, token, invited_by, expires_at, created_at)
          VALUES (${id}, ${data.shopId}, ${data.email.toLowerCase()}, ${data.role}, ${token}, ${data.invitedBy}, ${expiresAt}, NOW())
        `;
      } catch {
        // ignore
      }
    }

    memoryStore.invitations.set(id, {
      id,
      shopId: data.shopId,
      email: data.email.toLowerCase(),
      role: data.role,
      token,
      invitedBy: data.invitedBy,
      expiresAt,
      createdAt: now,
    });

    return { id, token, expiresAt };
  }

  async acceptInvitation(token: string, userId: string) {
    const invitation = await this.findInvitationByToken(token);
    if (!invitation || !invitation.isValid) {
      return null;
    }

    const membershipId = crypto.randomUUID();
    const now = new Date().toISOString();

    const db = getDatabase();
    if (db) {
      try {
        await db.client.begin(async (sql) => {
          await sql`
            UPDATE shop_invitations
            SET accepted_at = NOW()
            WHERE id = ${invitation.id}
          `;
          await sql`
            INSERT INTO shop_memberships (id, shop_id, user_id, role, permissions, is_active, created_at, updated_at)
            VALUES (${membershipId}, ${invitation.shopId}, ${userId}, ${invitation.role}, '["dashboard:read", "pawns:read"]'::jsonb, true, NOW(), NOW())
          `;
          await sql`
            UPDATE users
            SET access_status = 'approved', role = 'employee', updated_at = NOW()
            WHERE id = ${userId}
          `;
        });
      } catch {
        // ignore
      }
    }

    const memoryInv = memoryStore.invitations.get(invitation.id);
    if (memoryInv) {
      memoryInv.acceptedAt = now;
    }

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

    // An invited employee joining an existing approved shop has their accessStatus set to approved
    const user = memoryStore.users.get(userId);
    if (user) {
      user.accessStatus = "approved";
      user.role = "employee";
    }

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
