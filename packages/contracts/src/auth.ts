export type UserRole = "platform_admin" | "shop_owner" | "employee";

export type ShopMemberRole = "owner" | "manager" | "cashier" | "appraiser";

export type AccountAccessStatus = "draft" | "pending" | "approved" | "rejected" | "suspended";

export type PermissionCode =
  | "dashboard:read"
  | "customers:read"
  | "customers:create"
  | "customers:update"
  | "customers:archive"
  | "kyc:read"
  | "kyc:manage"
  | "pawns:read"
  | "pawns:create"
  | "pawns:update"
  | "pawns:issue"
  | "loans:read"
  | "loans:renew"
  | "loans:settle"
  | "payments:read"
  | "payments:create"
  | "payments:reverse"
  | "inventory:read"
  | "inventory:release"
  | "employees:read"
  | "employees:invite"
  | "employees:manage"
  | "roles:read"
  | "roles:manage"
  | "reports:read"
  | "reports:export"
  | "reminders:read"
  | "reminders:manage"
  | "notices:approve"
  | "audit:read"
  | "settings:read"
  | "settings:update"
  | "support:chat"
  | "support:history:read";

export interface AuthUser {
  id: string;
  clerkUserId: string;
  email: string;
  firstName?: string | null;
  lastName?: string | null;
  role: UserRole;
  accessStatus: AccountAccessStatus;
  isActive: boolean;
  createdAt: string;
}

export interface AuthShopMembership {
  shopId: string;
  shopName: string;
  shopCode?: string | null;
  role: ShopMemberRole;
  permissions: string[];
  isOwner: boolean;
}

export interface OnboardingBusinessData {
  businessName: string;
  city: string;
  state: string;
  shopCode?: string | null;
}

export interface OnboardingOperationsData {
  shopsCount: "1" | "2-5" | "6-10" | "10+";
  teamSize: "1" | "2-5" | "6-10" | "10+";
  recordMethod: "paper" | "excel" | "software" | "other";
  pawnVolume?: "<500" | "500-2000" | "2000-5000" | "5000+" | null;
}

export interface OnboardingSurveyData {
  interestedFeatures: string[];
  discoverySource: "google" | "referral" | "social" | "whatsapp" | "other";
  challenges?: string | null;
}

export interface OnboardingProgressData {
  step: number; // 1 to 4
  business: OnboardingBusinessData;
  operations?: OnboardingOperationsData | null;
  survey?: OnboardingSurveyData | null;
  status: AccountAccessStatus;
  submittedAt?: string | null;
}

export interface AccessRequestSummary {
  id: string;
  userId: string;
  applicantEmail: string;
  applicantName?: string | null;
  businessName: string;
  city: string;
  state: string;
  shopCode?: string | null;
  operationsData: OnboardingOperationsData;
  surveyData?: OnboardingSurveyData | null;
  status: AccountAccessStatus;
  submittedAt: string;
  reviewedAt?: string | null;
  reviewNotes?: string | null;
  createdShopId?: string | null;
}

export interface DemoSessionData {
  token: string;
  sessionId: string;
  shopId: string;
  shopName: string;
  shopCode: string;
  expiresAt: string;
  isDemo: true;
  workspaceData?: DemoWorkspaceData;
}

export interface DemoCustomer {
  id: string;
  name: string;
  phone: string;
  city: string;
  activePawnCount: number;
}

export interface DemoPawnTicket {
  id: string;
  ticketNumber: string;
  customerName: string;
  itemName: string;
  itemType: "gold" | "silver";
  weightGrams: number;
  purity: string;
  principalAmount: number; // in rupees
  monthlyInterestRate: number; // e.g. 1.5%
  status: "active" | "settled" | "overdue";
  issueDate: string;
  maturityDate: string;
}

export interface DemoWorkspaceData {
  shop: {
    id: string;
    name: string;
    code: string;
    city: string;
    state: string;
  };
  customers: DemoCustomer[];
  pawnTickets: DemoPawnTicket[];
  dashboard: {
    outstandingPrincipalPaise: number;
    pledgedItemCount: number;
    heldTicketIds: string[];
    payments: {
      id: string;
      ticketNumber: string;
      amountPaise: number;
      receivedAt: string;
      allocation: "interest" | "settlement";
    }[];
  };
  stats: {
    activeLoansCount: number;
    totalPrincipalRupees: number;
    totalInterestCollectedRupees: number;
    collateralGoldGrams: number;
    collateralSilverGrams: number;
  };
}

export interface AuthMeResponse {
  user: AuthUser;
  shops: AuthShopMembership[];
  needsOnboarding: boolean;
  accessStatus: AccountAccessStatus;
  onboardingProgress?: OnboardingProgressData | null;
  isDemoSession?: boolean;
  demoSession?: DemoSessionData | null;
}

export interface SyncUserRequest {
  clerkUserId: string;
  email: string;
  firstName?: string;
  lastName?: string;
}

export interface InvitationDetails {
  id: string;
  email: string;
  shopId: string;
  shopName: string;
  role: ShopMemberRole;
  expiresAt: string;
  isValid: boolean;
  isExpired: boolean;
  isAccepted: boolean;
}

export interface AcceptInvitationResponse {
  success: boolean;
  shopId: string;
  shopName: string;
  role: ShopMemberRole;
}
