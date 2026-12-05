import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import * as React from "react";

import {
  DEMO_SHOPS,
  deriveShopMetrics,
  formatINR,
  INITIAL_PAYMENTS,
  INITIAL_TICKETS,
} from "../data/demo-data.js";
import {
  AnimatedNumber,
  Card,
  FOCUS_RING,
  MOTION_EASE,
  Reveal,
  Section,
  SectionHeading,
} from "./primitives.js";

export function MultiShopSection() {
  const shouldReduceMotion = useReducedMotion();
  const [selectedShopId, setSelectedShopId] = React.useState(DEMO_SHOPS[0]?.id ?? "");

  const selectedShop = DEMO_SHOPS.find((s) => s.id === selectedShopId) ?? DEMO_SHOPS[0];
  const metrics = React.useMemo(
    () => deriveShopMetrics(selectedShop?.id ?? "", INITIAL_TICKETS, INITIAL_PAYMENTS),
    [selectedShop?.id],
  );
  if (!selectedShop) return null;

  return (
    <Section id="multi-shop" className="border-t border-[#E4E4DF]">
      <div className="grid items-center gap-12 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <Reveal>
            <SectionHeading
              eyebrow="Multi-shop"
              title="Run one counter or switch across branches."
              description="Each branch keeps its own vault, ticket sequence, and staff permissions while owners view every shop from one login."
            />
          </Reveal>
        </div>

        <div className="lg:col-span-7">
          <Reveal delay={0.06}>
            <Card className="p-6">
              <div
                className="flex flex-wrap gap-2 border-b border-[#E4E4DF] pb-4"
                role="tablist"
                aria-label="Select branch"
              >
                {DEMO_SHOPS.map((shop) => {
                  const active = shop.id === selectedShop.id;
                  return (
                    <button
                      key={shop.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedShopId(shop.id)}
                      className={`rounded-lg border px-3.5 py-2 text-left transition-colors ${
                        active
                          ? "border-[#365D49] bg-[#EAF0E8] text-[#20211F]"
                          : "border-[#E4E4DF] bg-[#FAF9F6] text-[#696D68] hover:text-[#20211F]"
                      } ${FOCUS_RING}`}
                    >
                      <p className="text-[14px] font-semibold">{shop.name}</p>
                      <p className="text-[12px] text-[#696D68]">{shop.city}</p>
                    </button>
                  );
                })}
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={selectedShop.id}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4 }}
                  transition={{ duration: shouldReduceMotion ? 0 : 0.18, ease: MOTION_EASE }}
                  className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4"
                >
                  <div className="rounded-xl border border-[#E4E4DF] bg-[#FAF9F6] p-3.5">
                    <p className="text-[12px] text-[#696D68]">Principal book</p>
                    <p className="mt-1 text-[18px] font-semibold text-[#20211F]">
                      <AnimatedNumber value={metrics.outstandingPrincipal} format={formatINR} />
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E4E4DF] bg-[#FAF9F6] p-3.5">
                    <p className="text-[12px] text-[#696D68]">Interest collected</p>
                    <p className="mt-1 text-[18px] font-semibold text-[#365D49]">
                      <AnimatedNumber value={metrics.interestCollected} format={formatINR} />
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E4E4DF] bg-[#FAF9F6] p-3.5">
                    <p className="text-[12px] text-[#696D68]">Active tickets</p>
                    <p className="mt-1 text-[18px] font-semibold text-[#20211F]">
                      <AnimatedNumber value={metrics.activeTicketsCount} />
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#E4E4DF] bg-[#FAF9F6] p-3.5">
                    <p className="text-[12px] text-[#696D68]">Staff</p>
                    <p className="mt-1 text-[18px] font-semibold text-[#20211F]">
                      <AnimatedNumber value={selectedShop.staffCount} />
                    </p>
                  </div>
                </motion.div>
              </AnimatePresence>

              <p className="mt-4 text-[12px] text-[#696D68]">
                Branch manager: {selectedShop.managerName}
              </p>
            </Card>
          </Reveal>
        </div>
      </div>
    </Section>
  );
}
