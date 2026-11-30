import crypto from "node:crypto";

import type {
  CustomerRecord,
  DemoCustomer,
  DemoPawnTicket,
  DemoSessionData,
  DemoWorkspaceData,
  PawnDraft,
  PawnLoanRecord,
  PaymentRecord,
  WorkspaceNotification,
} from "@girvii/contracts";

// Standard sample dataset for the fictional Sri Lakshmi Pawn Brokers
function createSeedWorkspaceData(shopId: string, createdAt: string): DemoWorkspaceData {
  const sampleDate = (days: number) =>
    new Date(Date.parse(createdAt) + days * 86_400_000).toISOString();
  const customers: DemoCustomer[] = [
    {
      id: `cust_demo_${shopId}_1`,
      name: "Rajesh Kumar",
      phone: "+91 98765 43210",
      city: "Chennai",
      activePawnCount: 2,
    },
    {
      id: `cust_demo_${shopId}_2`,
      name: "Anitha Sundaram",
      phone: "+91 98765 43211",
      city: "Chennai",
      activePawnCount: 0,
    },
    {
      id: `cust_demo_${shopId}_3`,
      name: "M. Saravanan",
      phone: "+91 98765 43212",
      city: "Madurai",
      activePawnCount: 0,
    },
  ];

  const pawnTickets: DemoPawnTicket[] = [
    {
      id: `ticket_demo_${shopId}_1001`,
      ticketNumber: "SLP-1001",
      customerName: "Rajesh Kumar",
      itemName: "Gold Bangle 22K (Pair)",
      itemType: "gold",
      weightGrams: 24.5,
      purity: "916 (22K)",
      principalAmount: 75000,
      monthlyInterestRate: 1.5,
      status: "active",
      issueDate: sampleDate(-4),
      maturityDate: sampleDate(361),
    },
    {
      id: `ticket_demo_${shopId}_1002`,
      ticketNumber: "SLP-1002",
      customerName: "Rajesh Kumar",
      itemName: "Traditional Gold Rope Chain",
      itemType: "gold",
      weightGrams: 16.2,
      purity: "916 (22K)",
      principalAmount: 50000,
      monthlyInterestRate: 1.5,
      status: "active",
      issueDate: sampleDate(-2),
      maturityDate: sampleDate(363),
    },
    {
      id: `ticket_demo_${shopId}_1003`,
      ticketNumber: "SLP-1003",
      customerName: "Anitha Sundaram",
      itemName: "Silver Anklet / Kolusu (92.5%)",
      itemType: "silver",
      weightGrams: 120.0,
      purity: "925 (92.5%)",
      principalAmount: 12000,
      monthlyInterestRate: 2.0,
      status: "settled",
      issueDate: sampleDate(-116),
      maturityDate: sampleDate(249),
    },
  ];

  return {
    shop: {
      id: shopId,
      name: "Sri Lakshmi Pawn Brokers",
      code: "SLP",
      city: "Chennai",
      state: "Tamil Nadu",
    },
    customers,
    pawnTickets,
    dashboard: {
      outstandingPrincipalPaise: 12_500_000,
      pledgedItemCount: 2,
      heldTicketIds: ["ticket_demo_" + shopId + "_1001", "ticket_demo_" + shopId + "_1002"],
      payments: [
        {
          id: shopId + "_payment_1",
          ticketNumber: "SLP-1001",
          amountPaise: 112_500,
          receivedAt: sampleDate(-1),
          allocation: "interest",
        },
        {
          id: shopId + "_payment_2",
          ticketNumber: "SLP-1002",
          amountPaise: 75_000,
          receivedAt: sampleDate(-1),
          allocation: "interest",
        },
        {
          id: shopId + "_payment_3",
          ticketNumber: "SLP-1003",
          amountPaise: 2_622_000,
          receivedAt: sampleDate(-3),
          allocation: "settlement",
        },
      ],
    },
    stats: {
      activeLoansCount: 2,
      totalPrincipalRupees: 125000,
      totalInterestCollectedRupees: 16095,
      collateralGoldGrams: 40.7,
      collateralSilverGrams: 120.0,
    },
  };
}

function createDemoOperations(workspace: DemoWorkspaceData, createdAt: string) {
  return {
    customers: workspace.customers.map(({ id, name, phone, city }): CustomerRecord => ({
      id,
      name,
      phone,
      alternatePhone: "",
      city,
      address: "",
      state: "",
      pincode: "",
      dateOfBirth: "",
      notes: "",
      photoUrl: "",
      identityType: "",
      identityNumberLast4: "",
      createdAt,
    })),
    drafts: [] as PawnDraft[],
    payments: [] as PaymentRecord[],
    loans: [] as PawnLoanRecord[],
    allocations: [] as Array<{
      loanId: string;
      principalPaidPaise: bigint;
      interestPaidPaise: bigint;
      paymentDate: string;
    }>,
    idempotencyKeys: {} as Record<string, { hash: string; statusCode: number; response: unknown }>,
    notifications: [] as WorkspaceNotification[],
    settings: {
      id: workspace.shop.id,
      name: workspace.shop.name,
      code: workspace.shop.code,
      phone: "+91 98401 23456",
      email: "contact@srilakshmipawn.test",
      address: "12, South Usman Road, T. Nagar",
      city: workspace.shop.city,
      state: workspace.shop.state,
      pincode: "600017",
      licenseNumber: "PB-TN-CHN-2024-8842",
      gstin: "33AAAAA0000A1Z5",
      defaultMonthlyRate: "1.5",
      termsAndConditions:
        "1. Pledged articles are redeemable within 12 months from pledge date with statutory grace period.\n2. Original pawn ticket must be presented at the time of payment or redemption.\n3. Simple interest is charged on a 30-day monthly billing period basis.",
      updatedAt: createdAt,
    },
  };
}

interface StoredDemoSession {
  operations: ReturnType<typeof createDemoOperations>;
  token: string;
  sessionId: string;
  shopId: string;
  shopName: string;
  shopCode: string;
  userId?: string;
  workspaceData: DemoWorkspaceData;
  expiresAt: string;
  createdAt: string;
}

export class DemoService {
  private sessions = new Map<string, StoredDemoSession>();
  private creationTimestamps: number[] = [];

  resetMemoryStore(): void {
    this.sessions.clear();
    this.creationTimestamps = [];
  }

  /**
   * Rate limiting: max 30 demo sessions per minute across the instance.
   */
  private checkRateLimit(): boolean {
    const now = Date.now();
    this.creationTimestamps = this.creationTimestamps.filter((ts) => now - ts < 60000);
    if (this.creationTimestamps.length >= 30) {
      return false;
    }
    this.creationTimestamps.push(now);
    return true;
  }

  async createSession(userId?: string): Promise<DemoSessionData> {
    if (!this.checkRateLimit()) {
      throw new Error("Demo session creation rate limit exceeded. Please try again shortly.");
    }

    const sessionId = `demo_sess_${crypto.randomUUID().replace(/-/g, "")}`;
    const token = `dmtk_${crypto.randomUUID().replace(/-/g, "")}`;
    const shopId = `demo_shop_${crypto.randomUUID().replace(/-/g, "")}`;
    const expiresAt = new Date(Date.now() + 2 * 60 * 60 * 1000).toISOString(); // 2 hours TTL

    const createdAt = new Date().toISOString();
    const workspaceData = createSeedWorkspaceData(shopId, createdAt);
    const session: StoredDemoSession = {
      operations: createDemoOperations(workspaceData, createdAt),
      token,
      sessionId,
      shopId,
      shopName: "Sri Lakshmi Pawn Brokers",
      shopCode: "SLP",
      userId,
      workspaceData,
      expiresAt,
      createdAt,
    };

    this.sessions.set(token, session);

    return {
      token,
      sessionId,
      shopId,
      shopName: session.shopName,
      shopCode: session.shopCode,
      expiresAt,
      isDemo: true,
      workspaceData: session.workspaceData,
    };
  }

  async getSession(token: string): Promise<StoredDemoSession | null> {
    const session = this.sessions.get(token);
    if (!session) return null;

    if (new Date(session.expiresAt).getTime() < Date.now()) {
      this.sessions.delete(token);
      return null;
    }

    return session;
  }

  async getWorkspace(token: string): Promise<DemoWorkspaceData | null> {
    const session = await this.getSession(token);
    if (!session) return null;
    return session.workspaceData;
  }

  async resetWorkspace(token: string): Promise<DemoWorkspaceData | null> {
    const session = await this.getSession(token);
    if (!session) return null;

    // Reset isolated data for this visitor's session only
    session.workspaceData = createSeedWorkspaceData(session.shopId, session.createdAt);
    session.operations = createDemoOperations(session.workspaceData, session.createdAt);
    return session.workspaceData;
  }

  async clearAll(): Promise<void> {
    this.sessions.clear();
    this.creationTimestamps = [];
  }
}

export const demoService = new DemoService();
