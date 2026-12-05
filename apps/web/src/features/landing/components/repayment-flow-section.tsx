import { RotateCcw } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import * as React from "react";

import { useDemoWorkspace } from "../data/demo-context.js";
import {
  deriveTicketBalances,
  formatDate,
  formatINR,
  type PaymentMode,
} from "../data/demo-data.js";
import {
  AnimatedNumber,
  Button,
  Card,
  Chip,
  FOCUS_RING,
  MOTION_EASE,
  Reveal,
  Section,
  SectionHeading,
} from "./primitives.js";

export function RepaymentFlowSection() {
  const shouldReduceMotion = useReducedMotion();
  const { tickets, payments, recordPayment, resetDemo } = useDemoWorkspace();

  const targetTicket = tickets[0];
  const [amountInput, setAmountInput] = React.useState<number>(10000);
  const [mode, setMode] = React.useState<PaymentMode>("UPI");

  if (!targetTicket) return null;

  const { outstandingPrincipal, outstandingInterest, totalBalance } =
    deriveTicketBalances(targetTicket);

  const interestPreview = Math.min(amountInput, outstandingInterest);
  const principalPreview = Math.min(
    Math.max(0, amountInput - interestPreview),
    outstandingPrincipal,
  );

  const ticketPayments = payments.filter((p) => p.ticketNumber === targetTicket.ticketNumber);

  const handleRecord = () => {
    if (amountInput <= 0 || totalBalance <= 0) return;
    recordPayment({
      ticketNumber: targetTicket.ticketNumber,
      amount: amountInput,
      mode,
    });
  };

  return (
    <Section id="repayment-flow" className="border-t border-[#E4E4DF]">
      <div className="grid items-start gap-12 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <Reveal>
            <SectionHeading
              eyebrow="Repayment allocation"
              title="Interest-first math, settled in one click."
              description="Every rupee received settles accrued interest before reducing principal. Balances and printed receipts update together."
            />
          </Reveal>
        </div>

        <div className="lg:col-span-7">
          <Reveal delay={0.06}>
            <Card className="p-6">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4DF] pb-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[12px] font-semibold text-[#365D49]">
                      {targetTicket.ticketNumber}
                    </span>
                    <Chip tone={outstandingInterest === 0 ? "green" : "amber"}>
                      {outstandingInterest === 0 ? "Interest current" : "Interest due"}
                    </Chip>
                  </div>
                  <p className="mt-1 text-[16px] font-semibold text-[#20211F]">
                    {targetTicket.customerName}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={resetDemo}
                  className={`inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4DF] bg-[#FAF9F6] px-3 py-1.5 text-[12px] font-medium text-[#696D68] transition-colors hover:text-[#20211F] ${FOCUS_RING}`}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Reset
                </button>
              </div>

              {/* Animated balances */}
              <div className="mt-5 grid grid-cols-3 gap-3">
                <div className="rounded-xl border border-[#E4E4DF] bg-[#FAF9F6] p-3.5">
                  <p className="text-[12px] text-[#696D68]">Principal left</p>
                  <p className="mt-1 text-[18px] font-semibold text-[#20211F] sm:text-[24px]">
                    <AnimatedNumber value={outstandingPrincipal} format={formatINR} />
                  </p>
                </div>
                <div className="rounded-xl border border-[#E4E4DF] bg-[#FAF9F6] p-3.5">
                  <p className="text-[12px] text-[#696D68]">Interest due</p>
                  <p className="mt-1 text-[18px] font-semibold text-[#365D49] sm:text-[24px]">
                    <AnimatedNumber value={outstandingInterest} format={formatINR} />
                  </p>
                </div>
                <div className="rounded-xl border border-[#E4E4DF] bg-[#FAF9F6] p-3.5">
                  <p className="text-[12px] text-[#696D68]">Total payoff</p>
                  <p className="mt-1 text-[18px] font-semibold text-[#20211F] sm:text-[24px]">
                    <AnimatedNumber value={totalBalance} format={formatINR} />
                  </p>
                </div>
              </div>

              {/* Allocation controls */}
              <div className="mt-5 rounded-xl border border-[#E4E4DF] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[14px] font-medium text-[#20211F]">Payment amount</span>
                  <div className="flex flex-wrap gap-1.5">
                    {[
                      { label: "Interest only", val: Math.max(outstandingInterest, 2175) },
                      { label: "₹10,000", val: 10000 },
                      { label: "₹25,000", val: 25000 },
                    ].map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        aria-pressed={amountInput === preset.val}
                        onClick={() => setAmountInput(preset.val)}
                        className={`rounded-lg border px-2.5 py-1 text-[12px] font-medium transition-colors ${
                          amountInput === preset.val
                            ? "border-[#365D49] bg-[#EAF0E8] text-[#365D49]"
                            : "border-[#E4E4DF] bg-white text-[#696D68] hover:text-[#20211F]"
                        } ${FOCUS_RING}`}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <div className="flex flex-1 items-center rounded-lg border border-[#E4E4DF] bg-[#FAF9F6] px-3 py-2 text-[14px]">
                    <span className="mr-1 text-[#696D68]">₹</span>
                    <input
                      type="number"
                      min={0}
                      max={totalBalance || 200000}
                      value={amountInput}
                      onChange={(e) => setAmountInput(Math.max(0, Number(e.target.value)))}
                      aria-label="Repayment amount in rupees"
                      className="w-full bg-transparent font-medium tabular-nums text-[#20211F] focus:outline-none"
                    />
                  </div>

                  <div className="inline-flex rounded-lg border border-[#E4E4DF] bg-[#FAF9F6] p-0.5">
                    {(["UPI", "Cash"] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        aria-pressed={mode === m}
                        onClick={() => setMode(m)}
                        className={`rounded-md px-3 py-1.5 text-[12px] font-medium ${
                          mode === m ? "bg-white text-[#20211F]" : "text-[#696D68]"
                        } ${FOCUS_RING}`}
                      >
                        {m}
                      </button>
                    ))}
                  </div>

                  <Button onClick={handleRecord} disabled={totalBalance === 0 || amountInput <= 0}>
                    Record payment
                  </Button>
                </div>

                <p className="mt-3 text-[12px] tabular-nums text-[#696D68]">
                  Allocation preview: {formatINR(interestPreview)} to interest ·{" "}
                  {formatINR(principalPreview)} to principal
                </p>
              </div>

              {/* Sliding receipt history */}
              <div className="mt-5">
                <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#696D68]">
                  Receipt history
                </p>
                <div className="space-y-2">
                  <AnimatePresence initial={false}>
                    {ticketPayments.slice(0, 4).map((p) => (
                      <motion.div
                        key={p.id}
                        initial={shouldReduceMotion ? false : { opacity: 0, y: -8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={shouldReduceMotion ? undefined : { opacity: 0 }}
                        transition={{ duration: shouldReduceMotion ? 0 : 0.22, ease: MOTION_EASE }}
                        className="flex items-center justify-between rounded-xl border border-[#E4E4DF] bg-[#FAF9F6] px-3.5 py-2.5 text-[14px]"
                      >
                        <div className="flex items-center gap-3">
                          <span className="font-mono text-[12px] font-medium text-[#365D49]">
                            {p.receiptNumber}
                          </span>
                          <span className="text-[12px] text-[#696D68]">
                            {formatDate(p.date)} · {p.type} · {p.mode}
                          </span>
                        </div>
                        <span className="font-semibold tabular-nums text-[#20211F]">
                          {formatINR(p.amount)}
                        </span>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </div>
            </Card>
          </Reveal>
        </div>
      </div>
    </Section>
  );
}
