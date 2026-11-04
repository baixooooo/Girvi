import { ArrowLeftRight, ShieldCheck, Store } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import * as React from "react";

import { CurrencyAmount } from "../../../components/shared/currency-amount.js";
import { Reveal } from "../../../components/shared/reveal.js";
import { SectionContainer } from "../../../components/shared/section-container.js";
import { SectionHeading } from "../../../components/shared/section-heading.js";
import { DEMO_SHOPS } from "../data/demo-data.js";

export function MultiShopSection() {
  const [selectedShopId, setSelectedShopId] = React.useState<string>("shop-main");

  const shouldReduceMotion = useReducedMotion();

  const currentShop = DEMO_SHOPS.find((shop) => shop.id === selectedShopId) ?? DEMO_SHOPS[0];

  if (!currentShop) return null;

  return (
    <section className="bg-white py-20 sm:py-24 lg:py-32">
      <SectionContainer>
        <SectionHeading
          title="One account. All your shops."
          description="Manage every location, every team and every pledge from one workspace."
        />

        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-20">
          {/* Business explanation */}
          <div className="lg:col-span-5">
            <Reveal>
              <h3 className="font-heading text-3xl font-semibold leading-tight tracking-tight text-[#20211F] lg:text-4xl">
                Everything, under
                <span className="block">one account.</span>
              </h3>

              <p className="mt-5 max-w-md text-base leading-relaxed text-[#696D68]">
                Running more than one pawnshop shouldn't mean managing more than one account. Keep
                each shop organized, with everything within reach.
              </p>

              <div className="mt-9 space-y-7">
                <div className="flex items-start gap-4">
                  <ArrowLeftRight
                    className="mt-1 size-5 shrink-0 text-[#52765F]"
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />

                  <div>
                    <h4 className="text-base font-medium text-[#20211F]">Switch between shops</h4>

                    <p className="mt-1 max-w-sm text-sm leading-relaxed text-[#696D68]">
                      Move between locations without signing in again.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-4">
                  <ShieldCheck
                    className="mt-1 size-5 shrink-0 text-[#52765F]"
                    strokeWidth={1.6}
                    aria-hidden="true"
                  />

                  <div>
                    <h4 className="text-base font-medium text-[#20211F]">
                      Give your team the right access
                    </h4>

                    <p className="mt-1 max-w-sm text-sm leading-relaxed text-[#696D68]">
                      Decide which shops and operations each employee can access.
                    </p>
                  </div>
                </div>
              </div>
            </Reveal>
          </div>

          {/* Multi-shop demonstration */}
          <div className="min-w-0 lg:col-span-7">
            <Reveal>
              <div className="rounded-2xl border border-[#E4E4DF] bg-[#FAF9F6] p-6 sm:p-8">
                {/* Minimal shop selector */}
                <div
                  className="flex gap-7 overflow-x-auto border-b border-[#E4E4DF]"
                  role="group"
                  aria-label="Select a sample shop"
                >
                  {DEMO_SHOPS.map((shop) => {
                    const isSelected = shop.id === currentShop.id;

                    return (
                      <button
                        key={shop.id}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setSelectedShopId(shop.id)}
                        className={`relative shrink-0 px-1 pb-4 text-left text-sm transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#52765F] ${
                          isSelected
                            ? "font-semibold text-[#20211F]"
                            : "font-medium text-[#696D68] hover:text-[#20211F]"
                        }`}
                      >
                        {shop.name}

                        {isSelected && (
                          <motion.span
                            layoutId={shouldReduceMotion ? undefined : "multi-shop-selection"}
                            className="absolute inset-x-0 bottom-0 h-0.5 bg-[#365D49]"
                            transition={{
                              duration: shouldReduceMotion ? 0 : 0.25,
                              ease: "easeInOut",
                            }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Branch information */}
                <div aria-live="polite">
                  <AnimatePresence initial={false} mode="wait">
                    <motion.div
                      key={currentShop.id}
                      initial={shouldReduceMotion ? false : { opacity: 0, y: 5 }}
                      animate={{
                        opacity: 1,
                        y: 0,
                      }}
                      exit={shouldReduceMotion ? undefined : { opacity: 0, y: -5 }}
                      transition={{
                        duration: shouldReduceMotion ? 0 : 0.2,
                      }}
                      className="pt-7 sm:pt-8"
                    >
                      {/* Shop heading */}
                      <div className="flex items-start gap-3">
                        <Store
                          className="mt-1 size-5 shrink-0 text-[#52765F]"
                          strokeWidth={1.6}
                          aria-hidden="true"
                        />

                        <div>
                          <h4 className="font-heading text-lg font-semibold text-[#20211F]">
                            {currentShop.name}
                          </h4>

                          <p className="mt-0.5 text-sm text-[#696D68]">{currentShop.location}</p>
                        </div>
                      </div>

                      {/* Open financial metrics — no individual cards */}
                      <dl className="mt-9 grid grid-cols-1 gap-x-8 gap-y-9 sm:grid-cols-2">
                        <div className="min-w-0">
                          <dt className="text-sm text-[#696D68]">Active pawn tickets</dt>

                          <dd className="font-heading mt-2 text-3xl font-semibold tabular-nums tracking-tight text-[#20211F]">
                            {currentShop.activeTickets}
                          </dd>
                        </div>

                        <div className="min-w-0">
                          <dt className="text-sm text-[#696D68]">Total principal</dt>

                          <dd className="font-heading mt-2 text-3xl font-semibold tabular-nums tracking-tight text-[#20211F]">
                            <CurrencyAmount amount={currentShop.totalPrincipal} />
                          </dd>
                        </div>

                        <div className="min-w-0">
                          <dt className="text-sm text-[#696D68]">Monthly interest</dt>

                          <dd className="font-heading mt-2 text-3xl font-semibold tabular-nums tracking-tight text-[#365D49]">
                            <CurrencyAmount amount={currentShop.monthlyInterest} />
                          </dd>
                        </div>

                        <div className="min-w-0">
                          <dt className="text-sm text-[#696D68]">Today's collections</dt>

                          <dd className="font-heading mt-2 text-3xl font-semibold tabular-nums tracking-tight text-[#20211F]">
                            <CurrencyAmount amount={currentShop.todayCollection} />
                          </dd>
                        </div>
                      </dl>

                      {/* Minimal branch footer */}
                      <div className="mt-9 flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E4DF] pt-5 text-sm text-[#696D68]">
                        <span>
                          Manager:{" "}
                          <span className="font-medium text-[#20211F]">
                            {currentShop.managerName}
                          </span>
                        </span>

                        <span>{currentShop.staffCount} employees</span>
                      </div>
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>

              <p className="mt-3 text-right text-xs text-[#696D68]">
                Interactive preview · Sample data
              </p>
            </Reveal>
          </div>
        </div>
      </SectionContainer>
    </section>
  );
}
