import { z } from "zod";

/**
 * Parses a YYYY-MM-DD date string into UTC calendar day timestamp.
 */
export function parseDateToUtc(dateStr: string): Date {
  const parts = dateStr.trim().split("-").map(Number);
  const year = parts[0];
  const month = parts[1];
  const day = parts[2];
  if (
    year === undefined ||
    month === undefined ||
    day === undefined ||
    isNaN(year) ||
    isNaN(month) ||
    isNaN(day)
  ) {
    throw new Error(`Invalid date format: ${dateStr}. Expected YYYY-MM-DD.`);
  }
  return new Date(Date.UTC(year, month - 1, day));
}

/**
 * Returns integer elapsed days between two YYYY-MM-DD calendar dates.
 * start-inclusive / end-exclusive difference.
 */
export function calculateElapsedDays(startDateStr: string, endDateStr: string): number {
  const start = parseDateToUtc(startDateStr);
  const end = parseDateToUtc(endDateStr);
  const diffMs = end.getTime() - start.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * Adds integer days to a YYYY-MM-DD calendar date string.
 */
export function addDaysToDate(dateStr: string, days: number): string {
  const d = parseDateToUtc(dateStr);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * Determines the number of started 30-day billing periods.
 * Any started 30-day billing period counts as a full period.
 * Day 0 to 30 -> 1 period.
 * Day 31 to 60 -> 2 periods.
 * Day 61 to 90 -> 3 periods.
 */
export function calculateBillingPeriods(elapsedDays: number): number {
  if (elapsedDays <= 0) return 1;
  return Math.max(1, Math.ceil(elapsedDays / 30));
}

/**
 * Converts a monthly percentage string (e.g. "2", "1.5", "1.75")
 * to a numerator and denominator representing (rate / 100).
 */
export function parseMonthlyRate(rateStr: string): { numerator: bigint; denominator: bigint } {
  const clean = rateStr.trim();
  if (!/^(?:0|[1-9][0-9]{0,2})(?:\.[0-9]{1,4})?$/.test(clean)) {
    throw new Error(`Invalid monthly rate: ${rateStr}`);
  }
  const [whole, frac = ""] = clean.split(".");
  const decimals = frac.length;
  const numInt = BigInt(whole + frac);
  const denom = 100n * 10n ** BigInt(decimals);
  return { numerator: numInt, denominator: denom };
}

/**
 * Calculates monthly simple interest on a principal amount in paise.
 * Rounds half-up to integer paise.
 */
export function monthlyInterestPaise(
  principalPaise: bigint,
  monthlyRatePercentStr: string,
): bigint {
  if (principalPaise <= 0n) return 0n;
  const { numerator, denominator } = parseMonthlyRate(monthlyRatePercentStr);
  // Half-up rounding: (P * num + denom / 2) / denom
  return (principalPaise * numerator + denominator / 2n) / denominator;
}

export interface PaymentAllocationRecord {
  principalPaidPaise: bigint;
  interestPaidPaise: bigint;
  paymentDate: string; // YYYY-MM-DD
}

export interface BillingPeriodDetail {
  periodNumber: number;
  startDate: string;
  endDate: string;
  applicablePrincipalPaise: bigint;
  periodInterestPaise: bigint;
}

export interface LoanQuote {
  asOfDate: string;
  elapsedDays: number;
  totalStartedPeriods: number;
  originalPrincipalPaise: bigint;
  outstandingPrincipalPaise: bigint;
  totalAccruedInterestPaise: bigint;
  totalInterestPaidPaise: bigint;
  outstandingInterestDuePaise: bigint;
  totalPayablePaise: bigint;
  periods: BillingPeriodDetail[];
}

/**
 * Computes an authoritative deterministic loan quote as of a given calendar date.
 * Does not mutate any state.
 */
export function calculateLoanQuote(params: {
  originalPrincipalPaise: bigint;
  outstandingPrincipalPaise: bigint;
  monthlyRatePercent: string;
  pledgeDate: string;
  asOfDate: string;
  allocations: PaymentAllocationRecord[];
}): LoanQuote {
  const {
    originalPrincipalPaise,
    outstandingPrincipalPaise,
    monthlyRatePercent,
    pledgeDate,
    asOfDate,
    allocations,
  } = params;

  const elapsedDays = Math.max(0, calculateElapsedDays(pledgeDate, asOfDate));
  const totalStartedPeriods = calculateBillingPeriods(elapsedDays);

  const periods: BillingPeriodDetail[] = [];
  let totalAccruedInterestPaise = 0n;

  for (let p = 1; p <= totalStartedPeriods; p++) {
    const periodStartOffset = (p - 1) * 30;
    const periodEndOffset = p * 30;
    const periodStartDate = addDaysToDate(pledgeDate, periodStartOffset);
    const periodEndDate = addDaysToDate(pledgeDate, periodEndOffset);

    // Outstanding principal applicable to this period is original principal
    // minus any principal payments made strictly on or before this period's start date
    // (except for period 1 which starts on pledgeDate).
    let applicablePrincipal = originalPrincipalPaise;
    if (p > 1) {
      const principalPaidBeforePeriod = allocations
        .filter((alloc) => alloc.paymentDate <= periodStartDate)
        .reduce((sum, alloc) => sum + alloc.principalPaidPaise, 0n);
      applicablePrincipal = originalPrincipalPaise - principalPaidBeforePeriod;
      if (applicablePrincipal < 0n) applicablePrincipal = 0n;
    }

    const periodInterest = monthlyInterestPaise(applicablePrincipal, monthlyRatePercent);
    totalAccruedInterestPaise += periodInterest;

    periods.push({
      periodNumber: p,
      startDate: periodStartDate,
      endDate: periodEndDate,
      applicablePrincipalPaise: applicablePrincipal,
      periodInterestPaise: periodInterest,
    });
  }

  const totalInterestPaidPaise = allocations.reduce(
    (sum, alloc) => sum + alloc.interestPaidPaise,
    0n,
  );

  const outstandingInterestDuePaise =
    totalAccruedInterestPaise > totalInterestPaidPaise
      ? totalAccruedInterestPaise - totalInterestPaidPaise
      : 0n;

  const totalPayablePaise = outstandingPrincipalPaise + outstandingInterestDuePaise;

  return {
    asOfDate,
    elapsedDays,
    totalStartedPeriods,
    originalPrincipalPaise,
    outstandingPrincipalPaise,
    totalAccruedInterestPaise,
    totalInterestPaidPaise,
    outstandingInterestDuePaise,
    totalPayablePaise,
    periods,
  };
}

/**
 * Calculates interest-first repayment allocation.
 * Outstanding interest must be cleared before principal is reduced.
 * Throws if payment exceeds total payable balance.
 */
export function allocateRepayment(
  paymentAmountPaise: bigint,
  outstandingInterestPaise: bigint,
  outstandingPrincipalPaise: bigint,
): {
  interestPaidPaise: bigint;
  principalPaidPaise: bigint;
  remainingPrincipalPaise: bigint;
  remainingInterestPaise: bigint;
} {
  if (paymentAmountPaise <= 0n) {
    throw new Error("Payment amount must be greater than zero.");
  }

  const totalDue = outstandingInterestPaise + outstandingPrincipalPaise;
  if (paymentAmountPaise > totalDue) {
    throw new Error(
      `Payment amount of ₹${(Number(paymentAmountPaise) / 100).toFixed(2)} exceeds total balance due of ₹${(Number(totalDue) / 100).toFixed(2)}.`,
    );
  }

  if (paymentAmountPaise <= outstandingInterestPaise) {
    return {
      interestPaidPaise: paymentAmountPaise,
      principalPaidPaise: 0n,
      remainingInterestPaise: outstandingInterestPaise - paymentAmountPaise,
      remainingPrincipalPaise: outstandingPrincipalPaise,
    };
  }

  const interestPaid = outstandingInterestPaise;
  const principalPaid = paymentAmountPaise - interestPaid;

  return {
    interestPaidPaise: interestPaid,
    principalPaidPaise: principalPaid,
    remainingInterestPaise: 0n,
    remainingPrincipalPaise: outstandingPrincipalPaise - principalPaid,
  };
}

// ==========================================
// Zod Schemas & Wire Types
// ==========================================

export const issueLoanInput = z
  .object({
    pawnDraftId: z.string().uuid("Invalid pawn draft ID."),
    maturityDate: z.string().date("Maturity date must be YYYY-MM-DD."),
    notes: z.string().max(500).default(""),
  })
  .strict();

export type IssueLoanInput = z.infer<typeof issueLoanInput>;

export interface PawnLoanRecord {
  id: string;
  shopId: string;
  pawnDraftId: string;
  customerId: string;
  customerName: string;
  ticketReference: string;
  originalPrincipalPaise: string;
  outstandingPrincipalPaise: string;
  rate: string;
  ratePeriod: "monthly" | "annual";
  dayCountConvention: string;
  pledgeDate: string;
  maturityDate: string;
  status: "active" | "settled" | "closed" | "renewed" | "forfeited";
  issuedAt: string;
  settledAt: string | null;
  createdAt: string;
}

export interface LoanQuoteDto {
  loanId: string;
  ticketReference: string;
  asOfDate: string;
  elapsedDays: number;
  totalStartedPeriods: number;
  originalPrincipalPaise: string;
  outstandingPrincipalPaise: string;
  totalAccruedInterestPaise: string;
  totalInterestPaidPaise: string;
  outstandingInterestDuePaise: string;
  totalPayablePaise: string;
  periods: {
    periodNumber: number;
    startDate: string;
    endDate: string;
    applicablePrincipalPaise: string;
    periodInterestPaise: string;
  }[];
}

export const postPaymentInput = z
  .object({
    loanId: z.string().min(1).max(128).optional(),
    pawnDraftId: z.string().min(1).max(128).optional(),
    amountPaise: z.string().regex(/^[1-9][0-9]{0,13}$/, "Enter a valid positive repayment amount."),
    paymentMethod: z.enum(["cash", "upi", "bank_transfer", "other"]).default("cash"),
    paymentDate: z.string().date("Payment date must be YYYY-MM-DD."),
    transactionReference: z.string().max(100).default(""),
    notes: z.string().max(500).default(""),
  })
  .strict()
  .refine((data) => Boolean(data.loanId || data.pawnDraftId), {
    message: "Either loanId or pawnDraftId must be provided.",
  });

export type PostPaymentInput = z.infer<typeof postPaymentInput>;

export const settleLoanInput = z
  .object({
    notes: z.string().max(500).default(""),
  })
  .strict();

export type SettleLoanInput = z.infer<typeof settleLoanInput>;

export const releaseCollateralInput = z
  .object({
    itemIds: z.array(z.string().uuid()).min(1, "Select at least one collateral item to release."),
    acknowledgmentConfirmed: z.literal(true, {
      errorMap: () => ({ message: "Customer signature/acknowledgment is required." }),
    }),
    notes: z.string().max(500).default(""),
  })
  .strict();

export type ReleaseCollateralInput = z.infer<typeof releaseCollateralInput>;

export interface CollateralItemRecord {
  id: string;
  shopId: string;
  loanId: string | null;
  pawnDraftId: string;
  description: string;
  category: string;
  metal: "gold" | "silver" | "other";
  purity: string;
  grossWeightGrams: string;
  netWeightGrams: string;
  appraisedValuePaise: string;
  storageReference: string;
  conditionNotes: string;
  photos: string[];
  custodyStatus: "in_draft" | "in_vault" | "released" | "transferred";
  releasedAt: string | null;
  createdAt: string;
}
