import type { LoanQuoteDto, PawnDraft, PostPaymentInput } from "@girvii/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { AlertCircle, CheckCircle2, CreditCard, X } from "lucide-react";
import { type FormEvent, useMemo, useState } from "react";
import { toast } from "sonner";

import { Button } from "../../components/ui/button.js";
import { apiClient } from "../../lib/api-client.js";
import { cn } from "../../lib/utils.js";
import { useWorkspace } from "./app-layout.js";
import { getRecords, listRecords, recordsPath } from "./operations-api.js";
import { PrintablePaymentReceiptDialog, type PrintableReceiptData } from "./printable-documents.js";
import { field, formatINR, panel } from "./workspace-ui.js";

export interface RecordPaymentDialogProps {
  isOpen: boolean;
  onClose: () => void;
  defaultDraft?: PawnDraft;
  customerName?: string;
}

function paiseFromRupees(value: string) {
  const clean = value.trim();
  if (!/^[0-9]{1,12}(?:\.[0-9]{1,2})?$/.test(clean)) return "";
  const [whole, fraction = ""] = clean.split(".");
  return (whole + fraction.padEnd(2, "0")).replace(/^0+(?=\d)/, "");
}

export function RecordPaymentDialog({
  isOpen,
  onClose,
  defaultDraft,
  customerName,
}: RecordPaymentDialogProps) {
  const { shop, user } = useWorkspace();
  const queryClient = useQueryClient();
  const today = new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());

  const [selectedDraftId, setSelectedDraftId] = useState<string>(defaultDraft?.id || "");
  const [amountRupees, setAmountRupees] = useState("");
  const [paymentDate, setPaymentDate] = useState(today);
  const [paymentMethod, setPaymentMethod] = useState<"cash" | "upi" | "bank_transfer" | "other">(
    "cash",
  );
  const [transactionReference, setTransactionReference] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string>("");
  const [lastReceiptData, setLastReceiptData] = useState<PrintableReceiptData | null>(null);

  const draftsQuery = useQuery({
    queryKey: ["workspace", user.id, shop.shopId, "pawns", "all"],
    queryFn: ({ signal }) => listRecords<PawnDraft>(shop.shopId, "pawns", "", 1, signal),
    enabled: isOpen && !defaultDraft,
  });

  const activeDrafts = draftsQuery.data?.records || [];
  const currentDraft = defaultDraft || activeDrafts.find((d) => d.id === selectedDraftId);
  const loanId = currentDraft?.issuedLoanId || currentDraft?.loan?.id;

  // Query live interest quote when active loan exists
  const quoteQuery = useQuery({
    queryKey: ["workspace", user.id, shop.shopId, "loans", loanId, "quote", paymentDate],
    queryFn: ({ signal }) =>
      getRecords<LoanQuoteDto>(
        shop.shopId,
        `loans/${loanId}/quote?asOfDate=${paymentDate}`,
        signal,
      ),
    enabled: isOpen && Boolean(loanId),
  });

  const quote = quoteQuery.data;

  // Real-time calculation of interest-first allocation preview
  const allocationPreview = useMemo(() => {
    const paiseStr = paiseFromRupees(amountRupees);
    if (!paiseStr || Number(paiseStr) <= 0) return null;

    const amountPaise = BigInt(paiseStr);
    const unpaidInterest = quote ? BigInt(quote.outstandingInterestDuePaise) : 0n;
    const principalBal = quote
      ? BigInt(quote.outstandingPrincipalPaise)
      : BigInt(currentDraft?.principalPaise || "0");

    let interestPortion = 0n;
    let principalPortion = 0n;

    if (amountPaise <= unpaidInterest) {
      interestPortion = amountPaise;
      principalPortion = 0n;
    } else {
      interestPortion = unpaidInterest;
      principalPortion = amountPaise - unpaidInterest;
    }

    const remainingPrincipal =
      principalBal > principalPortion ? principalBal - principalPortion : 0n;
    const remainingInterest =
      unpaidInterest > interestPortion ? unpaidInterest - interestPortion : 0n;

    return {
      amountPaise,
      interestPortion,
      principalPortion,
      remainingPrincipal,
      remainingInterest,
      isOverpayment: quote ? amountPaise > BigInt(quote.totalPayablePaise) : false,
    };
  }, [amountRupees, quote, currentDraft]);

  const mutation = useMutation({
    mutationFn: async (payload: PostPaymentInput) => {
      const idempotencyKey = crypto.randomUUID();
      const response = await apiClient.post(recordsPath(shop.shopId, "payments"), payload, {
        headers: { "Idempotency-Key": idempotencyKey },
      });
      return response.data;
    },
    onSuccess: (data: unknown) => {
      void queryClient.invalidateQueries({ queryKey: ["workspace", user.id, shop.shopId] });
      toast.success("Repayment recorded successfully.");
      const paiseStr = paiseFromRupees(amountRupees);
      const res = data as { payment?: { id?: string } } | undefined;
      setLastReceiptData({
        shopName: shop.shopName,
        receiptNumber: res?.payment?.id
          ? String(res.payment.id).slice(0, 8).toUpperCase()
          : `RCT-${Date.now().toString().slice(-6)}`,
        paymentDate,
        ticketReference: currentDraft?.reference || "TICKET",
        customerName: customerName || "Customer",
        paymentMethod,
        transactionReference: transactionReference || undefined,
        amountPaise: paiseStr || "0",
        principalPaidPaise: allocationPreview
          ? String(allocationPreview.principalPortion)
          : undefined,
        interestPaidPaise: allocationPreview
          ? String(allocationPreview.interestPortion)
          : undefined,
        remainingPrincipalPaise: allocationPreview
          ? String(allocationPreview.remainingPrincipal)
          : undefined,
        isSettled: allocationPreview ? allocationPreview.remainingPrincipal === 0n : false,
      });
      // Reset form fields
      setAmountRupees("");
      setTransactionReference("");
      setNotes("");
      setError("");
    },
    onError: (err: unknown) => {
      let msg = "Failed to record payment.";
      if (isAxiosError(err)) {
        msg = err.response?.data?.message || err.message;
      } else if (err instanceof Error) {
        msg = err.message;
      }
      setError(msg);
    },
  });

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError("");

    const targetDraftId = currentDraft?.id;
    if (!targetDraftId) {
      setError("Please select a pawn ticket.");
      return;
    }

    const paise = paiseFromRupees(amountRupees);
    if (!paise || Number(paise) <= 0) {
      setError("Enter a valid repayment amount.");
      return;
    }

    if (allocationPreview?.isOverpayment) {
      setError("Payment exceeds total balance due.");
      return;
    }

    mutation.mutate({
      loanId: loanId || undefined,
      pawnDraftId: targetDraftId,
      amountPaise: paise,
      paymentMethod,
      paymentDate,
      transactionReference,
      notes,
    });
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="bg-foreground/40 backdrop-blur-xs animate-in fade-in-0 fixed inset-0 z-50 flex items-center justify-center p-4 duration-200"
    >
      <div
        className={cn(
          panel,
          "bg-surface animate-in zoom-in-95 duration-220 flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden shadow-2xl",
        )}
      >
        <div className="border-border flex shrink-0 items-center justify-between border-b px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="bg-accent/15 text-accent-foreground flex h-9 w-9 items-center justify-center rounded-lg">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-foreground text-[17px] font-bold">Record Repayment</h2>
              <p className="text-muted-foreground text-xs">
                Post customer payment towards active pledge
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-muted-foreground hover:bg-muted hover:text-foreground rounded-lg p-1.5"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto p-6">
          {/* Ticket info / selector */}
          {defaultDraft ? (
            <div className="border-border bg-background/50 rounded-xl border p-4">
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">
                    Ticket Reference
                  </span>
                  <div className="text-foreground mt-0.5 text-base font-bold">
                    {defaultDraft.reference}
                  </div>
                </div>
                <div className="text-right">
                  <span className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">
                    {loanId ? "Outstanding Principal" : "Original Principal"}
                  </span>
                  <div className="text-foreground mt-0.5 text-base font-bold tabular-nums">
                    {formatINR(
                      Number(
                        quote ? quote.outstandingPrincipalPaise : defaultDraft.principalPaise,
                      ) / 100,
                    )}
                  </div>
                </div>
              </div>
              {customerName && (
                <div className="border-border/60 text-muted-foreground mt-2 border-t pt-2 text-xs">
                  Borrower: <span className="text-foreground font-semibold">{customerName}</span>
                </div>
              )}
            </div>
          ) : (
            <div>
              <label
                htmlFor="pawnDraftId"
                className="text-foreground mb-1.5 block text-[14px] font-medium"
              >
                Select Pawn Ticket
              </label>
              <select
                id="pawnDraftId"
                value={selectedDraftId}
                onChange={(e) => setSelectedDraftId(e.target.value)}
                required
                className={field}
              >
                <option value="">Choose an active ticket...</option>
                {activeDrafts.map((d: PawnDraft) => (
                  <option key={d.id} value={d.id}>
                    {d.reference} — {formatINR(Number(d.principalPaise) / 100)} (Pledged:{" "}
                    {d.pledgeDate})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Dues breakdown banner when active loan quote is available */}
          {quote && (
            <div className="border-border bg-muted/30 grid grid-cols-3 gap-2.5 rounded-xl border p-3 text-center">
              <div>
                <span className="text-muted-foreground text-[11px] font-medium">Principal Due</span>
                <div className="text-foreground mt-0.5 text-sm font-bold tabular-nums">
                  {formatINR(Number(quote.outstandingPrincipalPaise) / 100)}
                </div>
              </div>
              <div>
                <span className="text-muted-foreground text-[11px] font-medium">
                  Unpaid Interest
                </span>
                <div className="text-foreground mt-0.5 text-sm font-bold tabular-nums text-amber-600">
                  {formatINR(Number(quote.outstandingInterestDuePaise) / 100)}
                </div>
              </div>
              <div>
                <span className="text-muted-foreground text-[11px] font-medium">Total Dues</span>
                <div className="text-foreground mt-0.5 text-sm font-bold tabular-nums">
                  {formatINR(Number(quote.totalPayablePaise) / 100)}
                </div>
              </div>
            </div>
          )}

          {/* Amount and Date */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="amount"
                className="text-foreground mb-1.5 block text-[14px] font-medium"
              >
                Payment Amount (₹)
              </label>
              <div className="relative">
                <span className="text-muted-foreground absolute left-3.5 top-1/2 -translate-y-1/2 font-semibold">
                  ₹
                </span>
                <input
                  id="amount"
                  type="text"
                  placeholder="0.00"
                  value={amountRupees}
                  onChange={(e) => setAmountRupees(e.target.value)}
                  required
                  className={cn(field, "pl-8 font-semibold tabular-nums")}
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="paymentDate"
                className="text-foreground mb-1.5 block text-[14px] font-medium"
              >
                Payment Date
              </label>
              <input
                id="paymentDate"
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                required
                className={field}
              />
            </div>
          </div>

          {/* Server-authoritative Interest-First Allocation Preview */}
          {allocationPreview && (
            <div
              className={cn(
                "animate-in fade-in-50 space-y-1.5 rounded-xl border p-3.5 text-xs duration-150",
                allocationPreview.isOverpayment
                  ? "border-destructive/40 bg-destructive/10 text-destructive"
                  : "border-accent/40 bg-accent/5 text-foreground",
              )}
            >
              <div className="flex items-center justify-between font-semibold">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="text-accent h-3.5 w-3.5" />
                  Repayment Split Preview:
                </span>
                <span className="tabular-nums">
                  {formatINR(Number(allocationPreview.amountPaise) / 100)}
                </span>
              </div>
              <div className="border-border/50 grid grid-cols-2 gap-2 border-t pt-1">
                <div>
                  <span className="text-muted-foreground">To Interest:</span>{" "}
                  <span className="font-bold tabular-nums text-amber-600">
                    {formatINR(Number(allocationPreview.interestPortion) / 100)}
                  </span>
                </div>
                <div>
                  <span className="text-muted-foreground">To Principal:</span>{" "}
                  <span className="text-foreground font-bold tabular-nums">
                    {formatINR(Number(allocationPreview.principalPortion) / 100)}
                  </span>
                </div>
              </div>
              <div className="text-muted-foreground pt-0.5 text-[11px]">
                Remaining Principal Balance:{" "}
                <span className="text-foreground font-semibold tabular-nums">
                  {formatINR(Number(allocationPreview.remainingPrincipal) / 100)}
                </span>
              </div>
            </div>
          )}

          {/* Payment Method & Transaction Reference */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="paymentMethod"
                className="text-foreground mb-1.5 block text-[14px] font-medium"
              >
                Payment Method
              </label>
              <select
                id="paymentMethod"
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value as "cash" | "upi" | "bank_transfer" | "other")
                }
                className={field}
              >
                <option value="cash">Cash</option>
                <option value="upi">UPI</option>
                <option value="bank_transfer">Bank Transfer / NEFT</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="txRef"
                className="text-foreground mb-1.5 block text-[14px] font-medium"
              >
                Reference / UTR / Receipt
              </label>
              <input
                id="txRef"
                type="text"
                placeholder="Optional ref or UTR"
                value={transactionReference}
                onChange={(e) => setTransactionReference(e.target.value)}
                className={field}
              />
            </div>
          </div>

          {/* Notes */}
          <div>
            <label htmlFor="notes" className="text-foreground mb-1.5 block text-[14px] font-medium">
              Notes
            </label>
            <input
              id="notes"
              type="text"
              placeholder="e.g. Cleared 2 months interest + partial principal"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className={field}
            />
          </div>

          {error && (
            <div className="border-destructive/40 bg-destructive/10 text-destructive flex items-center gap-2 rounded-xl border p-3 text-xs font-semibold">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="border-border flex items-center justify-end gap-2.5 border-t pt-3">
            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              disabled={mutation.isPending}
              className="bg-surface h-[44px]"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={mutation.isPending || Boolean(allocationPreview?.isOverpayment)}
              className="h-[44px] min-w-[120px]"
            >
              {mutation.isPending ? "Recording…" : "Post Payment"}
            </Button>
          </div>
        </form>
      </div>

      {lastReceiptData && (
        <PrintablePaymentReceiptDialog
          data={lastReceiptData}
          onClose={() => {
            setLastReceiptData(null);
            onClose();
          }}
        />
      )}
    </div>
  );
}
