import { calculateElapsedDays } from "@girvii/contracts";

import { getDatabase } from "../../../infrastructure/database.js";
import { demoService } from "../../demo/demo.service.js";
import { notificationService } from "../../notifications/notification.service.js";
import type { JobContext, JobHandler, JobResult } from "../job.types.js";

export interface LoanInactivityRecord {
  id: string;
  shopId: string;
  pawnDraftId: string;
  ticketReference: string;
  pledgeDate: string;
  lastPaymentDate: string | null;
}

export const pawnInactivityReviewHandler: JobHandler = async (
  context: JobContext,
): Promise<JobResult> => {
  const asOfDate = context.asOfDate;
  const inactivityDays =
    typeof context.options?.inactivityDays === "number"
      ? context.options.inactivityDays
      : 365;

  let loansToEvaluate: LoanInactivityRecord[] = [];

  if (context.options?.mockLoans && Array.isArray(context.options.mockLoans)) {
    // Injectable mock for unit testing
    loansToEvaluate = context.options.mockLoans as LoanInactivityRecord[];
  } else if (context.demoToken) {
    const session = await demoService.getSession(context.demoToken);
    if (!session) {
      return { success: true, summary: "No active demo session found.", details: { evaluated: 0, flagged: 0 } };
    }

    loansToEvaluate = (session.operations.loans || [])
      .filter((l) => l.status === "active")
      .map((l) => {
        const loanAllocations = (session.operations.allocations || []).filter((a) => a.loanId === l.id);
        const lastPayment = loanAllocations.length
          ? loanAllocations.sort((a, b) => b.paymentDate.localeCompare(a.paymentDate))[0]?.paymentDate ?? null
          : null;
        return {
          id: l.id,
          shopId: l.shopId,
          pawnDraftId: l.pawnDraftId,
          ticketReference: l.ticketReference,
          pledgeDate: l.pledgeDate,
          lastPaymentDate: lastPayment,
        };
      });
  } else {
    const database = getDatabase();
    if (!database) {
      return { success: false, summary: "Operational database unavailable.", details: { error: "NO_DB" } };
    }

    loansToEvaluate = await database.client<LoanInactivityRecord[]>`
      SELECT l.id, l.shop_id AS "shopId", l.pawn_draft_id AS "pawnDraftId",
             l.ticket_reference AS "ticketReference", l.pledge_date::text AS "pledgeDate",
             MAX(p.payment_date)::text AS "lastPaymentDate"
      FROM pawn_loans l
      LEFT JOIN pawn_payments p ON p.loan_id = l.id
      WHERE l.status = 'active'
      GROUP BY l.id, l.shop_id, l.pawn_draft_id, l.ticket_reference, l.pledge_date
    `;
  }

  let flaggedCount = 0;
  let notificationsCreated = 0;

  for (const loan of loansToEvaluate) {
    const lastActivityDate = loan.lastPaymentDate || loan.pledgeDate;
    const elapsedDays = calculateElapsedDays(lastActivityDate, asOfDate);

    if (elapsedDays >= inactivityDays) {
      flaggedCount++;
      const dedupeKey = `inactivity_review:${loan.id}:${lastActivityDate}`;

      const notifResult = await notificationService.createNotification({
        shopId: loan.shopId,
        kind: "pawn_inactivity_review_required",
        title: "Inactivity review required",
        message: `Ticket ${loan.ticketReference} has had no payment activity for ${elapsedDays} days (over 12 months). Please review loan status.`,
        recordId: loan.id,
        navigationPath: `pawns/${loan.pawnDraftId}`,
        dedupeKey,
        demoToken: context.demoToken,
        metadata: {
          loanId: loan.id,
          ticketReference: loan.ticketReference,
          lastActivityDate,
          elapsedDays,
          inactivityDays,
        },
      });

      notificationsCreated += notifResult.count;
    }
  }

  return {
    success: true,
    summary: `Evaluated ${loansToEvaluate.length} active loans: ${flaggedCount} flagged for review, ${notificationsCreated} new notifications created.`,
    details: {
      evaluated: loansToEvaluate.length,
      flagged: flaggedCount,
      notificationsCreated,
      asOfDate,
      inactivityDays,
    },
  };
};
