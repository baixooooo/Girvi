import { ArrowRight, Check, RotateCcw } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import * as React from "react";

import { AnimatedCurrency } from "../../../components/shared/animated-currency.js";
import { CurrencyAmount } from "../../../components/shared/currency-amount.js";
import { Reveal } from "../../../components/shared/reveal.js";
import { SectionContainer } from "../../../components/shared/section-container.js";
import { SectionHeading } from "../../../components/shared/section-heading.js";
import { useAnalytics } from "../hooks/use-analytics.js";

const INITIAL_PRINCIPAL = 25000;
const INITIAL_INTEREST = 1250;
const DEFAULT_PAYMENT = 2000;

interface PaymentRecord {
  receipt: string;
  amount: number;
  interestCleared: number;
  principalReduced: number;
  timestamp: string;
}

interface DemoState {
  principal: number;
  interest: number;
  history: PaymentRecord[];
}

function createInitialState(): DemoState {
  return {
    principal: INITIAL_PRINCIPAL,
    interest: INITIAL_INTEREST,
    history: [
      {
        receipt: "REC-8840",
        amount: 1250,
        interestCleared: 1250,
        principalReduced: 0,
        timestamp: "18 Oct 2026",
      },
    ],
  };
}

function getPaymentDescription(payment: PaymentRecord) {
  if (payment.interestCleared && payment.principalReduced) {
    return (
      `Interest ₹${payment.interestCleared.toLocaleString("en-IN")}` +
      ` · Principal ₹${payment.principalReduced.toLocaleString("en-IN")}`
    );
  }

  return payment.interestCleared ? "Interest payment" : "Principal payment";
}

export function PaymentDemo() {
  const [demo, setDemo] = React.useState(createInitialState);

  const [paymentAmount, setPaymentAmount] = React.useState<number | "">(DEFAULT_PAYMENT);

  const [successMessage, setSuccessMessage] = React.useState<string | null>(null);

  const { track } = useAnalytics();
  const shouldReduceMotion = useReducedMotion();

  const totalOutstanding = demo.principal + demo.interest;
  const amount = Number(paymentAmount);

  const isSettled = totalOutstanding === 0;

  const isValidPayment =
    Number.isFinite(amount) && Number.isInteger(amount) && amount > 0 && amount <= totalOutstanding;

  const handleRecordPayment = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!isValidPayment || isSettled) return;

    const interestCleared = Math.min(amount, demo.interest);

    const principalReduced = Math.min(amount - interestCleared, demo.principal);

    const newInterest = demo.interest - interestCleared;
    const newPrincipal = demo.principal - principalReduced;
    const newTotal = newPrincipal + newInterest;

    const payment: PaymentRecord = {
      receipt: `REC-${8840 + demo.history.length}`,
      amount,
      interestCleared,
      principalReduced,
      timestamp: "Just now",
    };

    setDemo({
      principal: newPrincipal,
      interest: newInterest,
      history: [payment, ...demo.history],
    });

    setSuccessMessage(
      newTotal === 0
        ? `Payment of ₹${amount.toLocaleString("en-IN")} recorded successfully.`
        : `Payment of ₹${amount.toLocaleString("en-IN")} recorded successfully.`,
    );

    setPaymentAmount(newTotal > 0 ? Math.min(DEFAULT_PAYMENT, newTotal) : "");

    track({
      type: "demo_payment_completed",
      amount,
      remainingPrincipal: newPrincipal,
    });
  };

  const handleQuickPayment = (payAmount: number) => {
    if (isSettled || payAmount <= 0) return;

    const interestCleared = Math.min(payAmount, demo.interest);
    const principalReduced = Math.min(payAmount - interestCleared, demo.principal);

    const newInterest = demo.interest - interestCleared;
    const newPrincipal = demo.principal - principalReduced;
    const newTotal = newPrincipal + newInterest;

    const payment: PaymentRecord = {
      receipt: `REC-${8840 + demo.history.length}`,
      amount: payAmount,
      interestCleared,
      principalReduced,
      timestamp: "Just now",
    };

    setDemo({
      principal: newPrincipal,
      interest: newInterest,
      history: [payment, ...demo.history],
    });

    setSuccessMessage(`Payment of ₹${payAmount.toLocaleString("en-IN")} recorded successfully.`);
    setPaymentAmount(newTotal > 0 ? Math.min(DEFAULT_PAYMENT, newTotal) : "");

    track({
      type: "demo_payment_completed",
      amount: payAmount,
      remainingPrincipal: newPrincipal,
    });
  };

  const handleResetDemo = () => {
    setDemo(createInitialState());
    setPaymentAmount(DEFAULT_PAYMENT);
    setSuccessMessage(null);

    track({ type: "demo_payment_reset" });
  };

  return (
    <section id="payment-demo" className="bg-white py-20 sm:py-24 lg:py-32">
      <SectionContainer>
        <SectionHeading
          title="Try recording a repayment."
          description="See how a payment updates the outstanding balance."
        />

        <div className="mx-auto max-w-[720px]">
          <Reveal>
            <div className="rounded-2xl border border-[#E4E4DF] bg-[#FAF9F6] p-6 sm:p-10">
              {/* Customer and ticket */}
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 className="font-heading text-lg font-semibold tracking-tight text-[#20211F]">
                    Anandhi Ramanathan
                  </h3>

                  <p className="mt-1 text-sm text-[#696D68]">Pawn ticket PN-1042</p>
                </div>

                <button
                  type="button"
                  onClick={handleResetDemo}
                  className="group inline-flex items-center gap-2 py-1 text-sm text-[#696D68] transition-colors hover:text-[#20211F] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#52765F]"
                >
                  <RotateCcw
                    className="size-3.5 motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:-rotate-45"
                    strokeWidth={1.7}
                    aria-hidden="true"
                  />
                  Reset demo
                </button>
              </div>

              {/* Primary financial balance */}
              <div className="mt-10">
                <p className="text-sm text-[#696D68]">Outstanding balance</p>

                <div
                  data-testid="total-outstanding"
                  aria-live="polite"
                  className="font-heading mt-2 text-4xl font-semibold tabular-nums tracking-tight text-[#20211F] sm:text-5xl"
                >
                  <AnimatedCurrency amount={totalOutstanding} duration={0.6} />
                </div>
              </div>

              {/* Open financial breakdown — principal and interest animate independently */}
              <dl className="mt-8 grid grid-cols-2 gap-6">
                <div>
                  <dt className="text-sm text-[#696D68]">Principal</dt>

                  <dd
                    data-testid="principal-outstanding"
                    className="font-heading mt-2 text-2xl font-medium tabular-nums tracking-tight text-[#20211F]"
                  >
                    <AnimatedCurrency amount={demo.principal} duration={0.6} />
                  </dd>
                </div>

                <div>
                  <dt className="text-sm text-[#696D68]">Interest</dt>

                  <dd
                    data-testid="interest-outstanding"
                    className="font-heading mt-2 text-2xl font-medium tabular-nums tracking-tight text-[#365D49]"
                  >
                    <AnimatedCurrency amount={demo.interest} duration={0.6} />
                  </dd>
                </div>
              </dl>

              {/* Payment action */}
              <div className="mt-8 border-t border-[#E4E4DF] pt-7">
                {!isSettled ? (
                  <form onSubmit={handleRecordPayment}>
                    <label
                      htmlFor="demo-payment-amount"
                      className="text-sm font-medium text-[#20211F]"
                    >
                      Payment amount
                    </label>

                    <div className="mt-3 flex flex-col gap-3 sm:flex-row">
                      <div className="relative min-w-0 flex-1">
                        <span
                          className="absolute left-4 top-1/2 -translate-y-1/2 text-[#696D68]"
                          aria-hidden="true"
                        >
                          ₹
                        </span>

                        <input
                          id="demo-payment-amount"
                          type="number"
                          inputMode="numeric"
                          min={1}
                          max={totalOutstanding}
                          step={1}
                          required
                          value={paymentAmount}
                          onChange={(event) => {
                            const value = event.target.value;

                            setPaymentAmount(value === "" ? "" : Number(value));

                            setSuccessMessage(null);
                          }}
                          className="h-12 w-full rounded-lg border border-[#E4E4DF] bg-white pl-9 pr-4 text-base tabular-nums text-[#20211F] transition-colors focus:border-[#52765F] focus:outline-none focus:ring-1 focus:ring-[#52765F]"
                        />
                      </div>

                      <button
                        type="submit"
                        disabled={!isValidPayment}
                        className="group inline-flex h-12 shrink-0 items-center justify-center gap-3 rounded-lg bg-[#242824] px-5 text-sm font-medium text-white transition-colors hover:bg-[#365D49] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#52765F] disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Record payment
                        <ArrowRight
                          className="size-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
                          aria-hidden="true"
                        />
                      </button>
                    </div>

                    {/* Quick payment shortcuts */}
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      {demo.interest > 0 && (
                        <button
                          type="button"
                          onClick={() => handleQuickPayment(demo.interest)}
                          className="rounded-md border border-[#E4E4DF] bg-white px-2.5 py-1 text-xs font-medium text-[#20211F] transition-colors hover:border-[#D5D5CF] hover:bg-[#FAF9F6] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#52765F]"
                        >
                          Pay interest (₹{demo.interest.toLocaleString("en-IN")})
                        </button>
                      )}
                      {totalOutstanding > 0 && (
                        <button
                          type="button"
                          onClick={() => handleQuickPayment(totalOutstanding)}
                          className="rounded-md border border-[#E4E4DF] bg-white px-2.5 py-1 text-xs font-medium text-[#20211F] transition-colors hover:border-[#D5D5CF] hover:bg-[#FAF9F6] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#52765F]"
                        >
                          Full settlement (₹{totalOutstanding.toLocaleString("en-IN")})
                        </button>
                      )}
                    </div>

                    <p className="mt-3 text-xs leading-relaxed text-[#696D68]">
                      {amount > totalOutstanding
                        ? "Enter an amount within the outstanding balance."
                        : "Interest is paid first in this example."}
                    </p>
                  </form>
                ) : (
                  <div className="flex items-center gap-2 text-sm text-[#365D49]">
                    <Check className="size-4" aria-hidden="true" />
                    No outstanding dues.
                  </div>
                )}

                {/* Minimal payment confirmation */}
                <div role="status" className="min-h-7 pt-3">
                  {successMessage && !isSettled && (
                    <motion.p
                      initial={shouldReduceMotion ? false : { opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="flex items-center gap-2 text-sm text-[#365D49]"
                    >
                      <Check className="size-4" aria-hidden="true" />

                      {successMessage}
                    </motion.p>
                  )}
                </div>
              </div>

              {/* Simplified repayment history */}
              <div className="mt-5 border-t border-[#E4E4DF] pt-6">
                <h4 className="text-sm font-medium text-[#20211F]">Recent payments</h4>

                <div className="mt-2 divide-y divide-[#E4E4DF]">
                  {demo.history.slice(0, 3).map((payment) => (
                    <motion.div
                      key={payment.receipt}
                      initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: shouldReduceMotion ? 0 : 0.2,
                      }}
                      className="flex items-start justify-between gap-4 py-4"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-[#20211F]">{payment.timestamp}</p>

                        <p className="mt-1 text-xs leading-relaxed text-[#696D68]">
                          {getPaymentDescription(payment)}
                        </p>
                      </div>

                      <div className="shrink-0 text-sm font-medium tabular-nums text-[#20211F]">
                        <CurrencyAmount amount={payment.amount} />
                      </div>
                    </motion.div>
                  ))}
                </div>

                {demo.history.length > 3 && (
                  <p className="mt-2 text-xs text-[#696D68]">Showing the last 3 payments.</p>
                )}
              </div>
            </div>

            <p className="mt-4 text-center text-xs text-[#696D68]">
              Interactive demonstration · Sample data only
            </p>
          </Reveal>
        </div>
      </SectionContainer>
    </section>
  );
}
