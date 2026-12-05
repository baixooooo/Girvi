import { z } from "zod";

import type { PawnLoanRecord } from "./financial-engine.js";

const optionalText = (max: number) => z.string().trim().max(max).default("");
const phone = z
  .string()
  .trim()
  .max(20)
  .refine((value) => {
    if (!value) return true;
    return /^(?:(?:\+91|0)?[6-9][0-9]{9}|\+91[1-5][0-9]{9}|0[1-5][0-9]{9})$/.test(
      value.replace(/[()\s-]/g, ""),
    );
  }, "Enter a valid Indian phone number.")
  .default("");

const pincode = z
  .string()
  .trim()
  .max(10)
  .refine((value) => {
    if (!value) return true;
    return /^[1-9][0-9]{5}$/.test(value);
  }, "Enter a valid 6-digit PIN code.")
  .default("");

const dateOfBirth = z
  .string()
  .trim()
  .max(10)
  .refine((value) => {
    if (!value) return true;
    return /^\d{4}-\d{2}-\d{2}$/.test(value);
  }, "Use YYYY-MM-DD format.")
  .default("");

export const customerInput = z
  .object({
    name: z.string().trim().min(1, "Enter the customer's name.").max(150),
    phone,
    alternatePhone: phone,
    address: optionalText(400),
    city: optionalText(100),
    state: optionalText(100),
    pincode,
    dateOfBirth,
    notes: optionalText(1000),
    photoUrl: optionalText(2048),
    identityType: z
      .enum(["", "pan", "voter_id", "driving_license", "ration_card", "other"])
      .default(""),
    identityNumberLast4: z
      .string()
      .trim()
      .max(4)
      .refine((value) => {
        if (!value) return true;
        return /^[A-Za-z0-9]{1,4}$/.test(value);
      }, "Up to 4 characters of identifier.")
      .default(""),
  })
  .strict();

export const shopSettingsInput = z
  .object({
    name: z.string().trim().min(2, "Enter a shop name.").max(100),
    code: optionalText(30),
    phone: phone,
    email: z.string().trim().email("Enter a valid email address.").or(z.literal("")).default(""),
    address: optionalText(250),
    city: optionalText(80),
    state: optionalText(80),
    pincode: pincode,
    licenseNumber: optionalText(80),
    gstin: optionalText(40),
    defaultMonthlyRate: z
      .string()
      .trim()
      .regex(/^(?:0|[1-9][0-9]{0,2})(?:\.[0-9]{1,4})?$/, "Enter a valid interest rate percentage.")
      .or(z.literal(""))
      .default(""),
    termsAndConditions: optionalText(2000),
  })
  .strict();

export const collateralItemInput = z
  .object({
    description: z.string().trim().min(1, "Describe the pledged item.").max(200),
    category: z
      .enum([
        "ring",
        "necklace",
        "bangle",
        "chain",
        "earring",
        "pendant",
        "coin",
        "bar",
        "utensils",
        "other",
      ])
      .default("other"),
    metal: z.enum(["gold", "silver", "other"]),
    grossWeight: z
      .string()
      .trim()
      .regex(/^(?:[0-9]{1,7}(?:\.[0-9]{1,3})?)?$/, "Use grams with up to three decimal places.")
      .default(""),
    netWeight: z
      .string()
      .trim()
      .regex(/^(?:[0-9]{1,7}(?:\.[0-9]{1,3})?)?$/, "Use grams with up to three decimal places.")
      .default(""),
    purity: optionalText(40),
    appraisedValuePaise: z
      .string()
      .trim()
      .regex(/^(?:[1-9][0-9]{0,13})?$/, "Enter a valid appraised value in paise.")
      .default(""),
    conditionNotes: optionalText(500),
    storageReference: optionalText(100),
    photos: z.array(z.string().max(2048)).max(10).default([]),
  })
  .strict();

export const pawnDraftInput = z
  .object({
    customerId: z.string().min(1).max(128),
    reference: z.string().trim().min(1, "Enter the ticket reference.").max(80),
    principalPaise: z.string().regex(/^[1-9][0-9]{0,13}$/, "Enter a positive principal amount."),
    rate: z
      .string()
      .trim()
      .regex(/^(?:0|[1-9][0-9]{0,2})(?:\.[0-9]{1,4})?$/, "Enter the agreed interest rate."),
    ratePeriod: z.enum(["monthly", "annual"]),
    pledgeDate: z.string().date(),
    items: z.array(collateralItemInput).min(1).max(20),
  })
  .strict();

export const paymentInput = z
  .object({
    pawnDraftId: z.string().min(1).max(128),
    amountPaise: z.string().regex(/^[1-9][0-9]{0,13}$/, "Enter a positive repayment amount."),
    paymentMethod: z.enum(["cash", "upi", "bank_transfer", "other"]).default("cash"),
    paymentDate: z.string().date(),
    transactionReference: optionalText(100),
    notes: optionalText(500),
  })
  .strict();

export const operationsListQuery = z.object({
  q: z.string().trim().max(150).default(""),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  customerId: z.string().min(1).max(128).optional(),
});

export type CustomerInput = z.infer<typeof customerInput>;
export type CustomerRecord = CustomerInput & {
  id: string;
  createdAt: string;
  updatedAt?: string;
};

export type CollateralItem = z.infer<typeof collateralItemInput>;
export type PawnDraftInput = z.infer<typeof pawnDraftInput>;
export type PawnDraft = PawnDraftInput & {
  id: string;
  createdAt: string;
  status?: "draft" | "issued" | "settled" | "closed" | "cancelled";
  issuedLoanId?: string | null;
  loan?: PawnLoanRecord | null;
};
export type PaymentInput = z.infer<typeof paymentInput>;

export interface PaymentRecord {
  id: string;
  shopId: string;
  pawnDraftId: string;
  ticketReference: string;
  customerId: string;
  customerName: string;
  amountPaise: string;
  paymentMethod: "cash" | "upi" | "bank_transfer" | "other";
  paymentDate: string;
  transactionReference: string;
  notes: string;
  createdAt: string;
}

export interface InventoryItemRecord {
  id: string;
  pawnDraftId: string;
  reference: string;
  customerId: string;
  customerName: string;
  description: string;
  category: string;
  metal: "gold" | "silver" | "other";
  grossWeight: string;
  netWeight?: string;
  purity: string;
  appraisedValuePaise?: string;
  conditionNotes?: string;
  storageReference?: string;
  photos: string[];
  pledgeDate: string;
  status: "held" | "released";
}

export interface CustomerDetailRecord extends CustomerRecord {
  pawnTickets: PawnDraft[];
  collateralItems: InventoryItemRecord[];
  payments: PaymentRecord[];
  totalPrincipalPaise: string;
  activeTicketCount: number;
}

export type OperationsListQuery = z.infer<typeof operationsListQuery>;

export interface ShopTeamMember {
  id: string;
  name: string;
  email: string;
  role: string;
}

export interface ShopInvitationRecord {
  id: string;
  email: string;
  role: "manager" | "cashier" | "appraiser";
  expiresAt: string;
  status: "pending" | "accepted" | "revoked" | "expired";
}

export type WorkspaceNotificationKind =
  | "team_joined"
  | "team_member_joined"
  | "pawn_loan_issued"
  | "pawn_payment_received"
  | "pawn_loan_settled"
  | "pawn_collateral_released"
  | "pawn_inactivity_review_required";

export interface WorkspaceNotification {
  id: string;
  shopId?: string;
  userId?: string;
  kind: WorkspaceNotificationKind;
  title?: string;
  message?: string;
  recordId?: string;
  navigationPath?: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
  readAt: string | null;
}

export interface NotificationFeed {
  items: WorkspaceNotification[];
  unreadCount: number;
}

export const runJobInput = z.object({
  jobName: z.enum(["pawn_inactivity_review", "pawn-inactivity-review"]),
  asOfDate: z.string().optional(),
  inactivityDays: z.number().int().positive().optional(),
});
export type RunJobInput = z.infer<typeof runJobInput>;

export interface BackgroundJobRecord {
  name: string;
  status: "idle" | "running" | "failed";
  lastRunAt: string | null;
  lastFinishedAt: string | null;
  lastSuccessAt: string | null;
  lastError: string | null;
}

export interface BackgroundJobLogRecord {
  id: string;
  jobName: string;
  startedAt: string;
  finishedAt: string | null;
  status: "running" | "success" | "failed";
  resultSummary: string | null;
  errorMessage: string | null;
  metadata?: Record<string, unknown>;
}

export interface OperationsPage<T> {
  records: T[];
  page: number;
  hasNext: boolean;
}

export type ShopSettingsInput = z.infer<typeof shopSettingsInput>;
export type ShopSettingsRecord = ShopSettingsInput & {
  id: string;
  updatedAt: string;
};

export const uploadSignatureInput = z.object({
  folder: z.string().trim().min(1).max(200).default("collateral"),
  target: z.enum(["collateral", "customer_portrait"]).default("collateral"),
  fileName: z.string().trim().min(1).max(255).optional(),
  contentType: z.string().trim().min(1).max(120).optional(),
});
export type UploadSignatureInput = z.infer<typeof uploadSignatureInput>;

export interface UploadSignatureResponse {
  mode: "s3" | "mock";
  bucket?: string;
  key?: string;
  folder?: string;
  uploadUrl?: string;
  viewUrl?: string;
}

export const reportQueryInput = z.object({
  period: z
    .enum(["today", "last_7_days", "this_month", "last_month", "custom"])
    .default("this_month"),
  startDate: z.string().date().optional(),
  endDate: z.string().date().optional(),
});
export type ReportQueryInput = z.infer<typeof reportQueryInput>;

export interface DashboardSummaryRecord {
  outstandingPrincipalPaise: string;
  activeLoansCount: number;
  paymentsReceivedPeriodPaise: string;
  heldPledgedItemsCount: number;
  totalCollateralGoldGrams: string;
  totalCollateralSilverGrams: string;
  inactivityReviewCount: number;
  timeSeries: {
    date: string;
    disbursedPaise: string;
    receivedPaise: string;
  }[];
  recentActivity: {
    id: string;
    type: "loan_issued" | "payment_received" | "loan_settled" | "collateral_released";
    ticketReference: string;
    customerName: string;
    amountPaise: string;
    timestamp: string;
  }[];
}

export interface LiveReportData {
  period: string;
  startDate: string;
  endDate: string;
  totalDisbursedPaise: string;
  totalDisbursedCount: number;
  totalPrincipalCollectedPaise: string;
  totalInterestCollectedPaise: string;
  totalCollectedPaise: string;
  totalPaymentsCount: number;
  totalSettledLoansCount: number;
  heldCollateralCount: number;
  heldCollateralGoldGrams: string;
  heldCollateralSilverGrams: string;
  agedLoansCount: number;
  agedLoansPrincipalPaise: string;
  dailyPoints: {
    date: string;
    disbursedPaise: string;
    collectedPaise: string;
    interestPaise: string;
  }[];
}

export function formatIndianRupeesInWords(amountPaiseOrRupees: number | bigint | string): string {
  let num: number;
  if (typeof amountPaiseOrRupees === "string") {
    num = Number(amountPaiseOrRupees);
  } else if (typeof amountPaiseOrRupees === "bigint") {
    num = Number(amountPaiseOrRupees);
  } else {
    num = amountPaiseOrRupees;
  }
  const rupees = Math.floor(num > 10000000 ? num / 100 : num);
  if (rupees <= 0) return "Zero Rupees";

  const units = [
    "",
    "One",
    "Two",
    "Three",
    "Four",
    "Five",
    "Six",
    "Seven",
    "Eight",
    "Nine",
    "Ten",
    "Eleven",
    "Twelve",
    "Thirteen",
    "Fourteen",
    "Fifteen",
    "Sixteen",
    "Seventeen",
    "Eighteen",
    "Nineteen",
  ];
  const tens = [
    "",
    "",
    "Twenty",
    "Thirty",
    "Forty",
    "Fifty",
    "Sixty",
    "Seventy",
    "Eighty",
    "Ninety",
  ];

  function convertTwoDigits(n: number): string {
    if (n < 20) return units[n] ?? "";
    const t = tens[Math.floor(n / 10)] ?? "";
    const u = units[n % 10] ?? "";
    return u ? `${t} ${u}` : t;
  }

  function convertThreeDigits(n: number): string {
    const hundred = Math.floor(n / 100);
    const rest = n % 100;
    const hStr = hundred > 0 ? `${units[hundred]} Hundred` : "";
    const rStr = rest > 0 ? convertTwoDigits(rest) : "";
    return hStr && rStr ? `${hStr} and ${rStr}` : hStr || rStr;
  }

  const crore = Math.floor(rupees / 10000000);
  let rem = rupees % 10000000;
  const lakh = Math.floor(rem / 100000);
  rem %= 100000;
  const thousand = Math.floor(rem / 1000);
  rem %= 1000;
  const hundreds = rem;

  const parts: string[] = [];
  if (crore > 0) parts.push(`${convertThreeDigits(crore)} Crore`);
  if (lakh > 0) parts.push(`${convertTwoDigits(lakh)} Lakh`);
  if (thousand > 0) parts.push(`${convertTwoDigits(thousand)} Thousand`);
  if (hundreds > 0) parts.push(convertThreeDigits(hundreds));

  return `Rupees ${parts.join(" ")} Only`;
}
