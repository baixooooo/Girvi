import crypto from "node:crypto";

import type {
  DemoCustomer,
  DemoPawnTicket,
  DemoSessionData,
  DemoWorkspaceData,
} from "@girvii/contracts";

// Standard sample dataset for the fictional Sri Lakshmi Pawn Brokers
function createSeedWorkspaceData(shopId: string): DemoWorkspaceData {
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
      activePawnCount: 1,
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
      issueDate: "2026-10-05T10:30:00.000Z",
      maturityDate: "2027-10-05T10:30:00.000Z",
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
      issueDate: "2026-10-25T14:15:00.000Z",
      maturityDate: "2027-10-25T14:15:00.000Z",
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
      issueDate: "2026-09-15T11:00:00.000Z",
      maturityDate: "2027-09-15T11:00:00.000Z",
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
    stats: {
      activeLoansCount: 2,
      totalPrincipalRupees: 125000,
      totalInterestCollectedRupees: 16095,
      collateralGoldGrams: 40.7,
      collateralSilverGrams: 120.0,
    },
  };
}

interface StoredDemoSession {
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

    const session: StoredDemoSession = {
      token,
      sessionId,
      shopId,
      shopName: "Sri Lakshmi Pawn Brokers",
      shopCode: "SLP",
      userId,
      workspaceData: createSeedWorkspaceData(shopId),
      expiresAt,
      createdAt: new Date().toISOString(),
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
    session.workspaceData = createSeedWorkspaceData(session.shopId);
    return session.workspaceData;
  }

  async clearAll(): Promise<void> {
    this.sessions.clear();
    this.creationTimestamps = [];
  }
}

export const demoService = new DemoService();
