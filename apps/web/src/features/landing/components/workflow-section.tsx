import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  useScroll,
} from "motion/react";
import * as React from "react";

import { AnimatedCurrency } from "../../../components/shared/animated-currency.js";
import { EditorialImage } from "../../../components/shared/editorial-image.js";
import { SectionContainer } from "../../../components/shared/section-container.js";
import { SectionHeading } from "../../../components/shared/section-heading.js";
import { LANDING_IMAGES } from "../data/images.js";
import { WORKFLOW_STAGES } from "../data/workflow.js";

function StageVisual({ step }: { step: string }) {
  if (step === "01") {
    return (
      <div className="flex h-full w-full flex-col justify-between p-8 sm:p-10">
        <div className="flex items-center justify-between text-xs text-[#696D68]">
          <span>Customer Record</span>
          <span className="font-mono text-xs font-semibold text-[#52765F]">Verified</span>
        </div>
        <div className="my-auto space-y-2">
          <div className="text-xs uppercase tracking-wider text-[#696D68]">Borrower</div>
          <div className="font-heading text-2xl font-bold text-[#20211F] sm:text-3xl">
            Anandhi Ramanathan
          </div>
          <div className="text-xs text-[#696D68] sm:text-sm">
            +91 98401 23456 • 42 Bazaar Road, Chennai
          </div>
        </div>
        <div className="text-xs text-[#696D68]">Customer directory • Profile saved</div>
      </div>
    );
  }

  if (step === "02") {
    return (
      <div className="flex h-full w-full flex-col justify-between p-8 sm:p-10">
        <div className="flex items-center justify-between text-xs">
          <span className="font-mono font-bold text-[#52765F]">Ticket #PN-1042</span>
          <span className="text-[#696D68]">Safe Box A-14</span>
        </div>
        <div className="my-auto space-y-4">
          <div>
            <div className="text-xs text-[#696D68]">Pledged item</div>
            <div className="font-heading text-2xl font-bold text-[#20211F] sm:text-3xl">
              22K Gold Chain
            </div>
            <div className="mt-1 font-mono text-xs text-[#696D68]">23.8g net weight</div>
          </div>
          <div className="border-t border-[#E4E4DF] pt-4">
            <div className="text-xs text-[#696D68]">Principal loan amount</div>
            <div className="font-heading text-2xl font-bold text-[#20211F] sm:text-3xl">
              ₹25,000
            </div>
          </div>
        </div>
        <div className="text-xs text-[#696D68]">Borrower: Anandhi Ramanathan</div>
      </div>
    );
  }

  if (step === "03") {
    return (
      <div className="flex h-full w-full flex-col justify-between p-8 sm:p-10">
        <div className="flex items-center justify-between text-xs">
          <span className="font-mono font-bold text-[#20211F]">Receipt #REC-8841</span>
          <span className="font-semibold text-[#365D49]">Payment Recorded</span>
        </div>
        <div className="my-auto space-y-4">
          <div>
            <div className="text-xs text-[#696D68]">Payment amount</div>
            <div className="font-heading text-2xl font-bold text-[#365D49] sm:text-3xl">
              <AnimatedCurrency amount={2000} />
            </div>
          </div>
          <div className="border-t border-[#E4E4DF] pt-4">
            <div className="text-xs text-[#696D68]">Remaining balance</div>
            <div className="font-heading text-2xl font-bold text-[#20211F] sm:text-3xl">
              <AnimatedCurrency amount={24250} />
            </div>
          </div>
        </div>
        <div className="text-xs text-[#696D68]">Ticket #PN-1042 • Cash register updated</div>
      </div>
    );
  }

  // Stage 04: An illustration of jewellery being returned with one discreet confirmation: "Pawn ticket closed."
  return (
    <div className="relative h-full w-full overflow-hidden">
      <EditorialImage
        asset={LANDING_IMAGES.pledgedJewellery}
        className="h-full w-full"
        imageClassName="object-cover"
        bordered={false}
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#20211F]/70 via-transparent to-transparent" />
      <div className="absolute bottom-6 left-6 right-6 flex items-center justify-between rounded-xl border border-white/20 bg-white/95 px-5 py-3 text-xs shadow-sm backdrop-blur">
        <span className="font-semibold text-[#20211F]">22K Gold Chain returned</span>
        <span className="font-mono font-bold text-[#52765F]">Pawn ticket closed.</span>
      </div>
    </div>
  );
}

export function WorkflowSection() {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [activeIndex, setActiveIndex] = React.useState(0);
  const shouldReduceMotion = useReducedMotion();

  const { scrollYProgress } = useScroll({
    target: containerRef,
    offset: ["start start", "end end"],
  });

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    if (latest < 0.25) {
      setActiveIndex(0);
    } else if (latest < 0.5) {
      setActiveIndex(1);
    } else if (latest < 0.75) {
      setActiveIndex(2);
    } else {
      setActiveIndex(3);
    }
  });

  const activeStage = WORKFLOW_STAGES[activeIndex] || WORKFLOW_STAGES[0]!;

  return (
    <section
      id="workflow"
      className="border-b border-[#E4E4DF] bg-[#FAF9F6] py-14 sm:py-20 lg:py-24"
    >
      <SectionContainer>
        {/* Centered Section Heading */}
        <SectionHeading
          title="From the first pledge to the final payment."
          description="Four simple steps that match your natural counter routine from opening to closing."
        />

        {/* Desktop Layout: Sticky Two-Column Scroll Storytelling */}
        <div ref={containerRef} className="relative hidden min-h-[260vh] md:block">
          <div className="sticky top-24 flex h-[calc(100vh-8rem)] items-center">
            <div className="grid w-full grid-cols-12 items-center gap-10 lg:gap-16">
              {/* Left Column: Four Numbered Stages with Plain Typography */}
              <div className="col-span-5 space-y-8 lg:space-y-10">
                {WORKFLOW_STAGES.map((stage, idx) => {
                  const isActive = activeIndex === idx;
                  return (
                    <div
                      key={stage.step}
                      role="button"
                      tabIndex={0}
                      aria-pressed={isActive}
                      onClick={() => setActiveIndex(idx)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setActiveIndex(idx);
                        }
                      }}
                      className="-ml-2 cursor-pointer select-none rounded-lg p-2 transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#365D49]"
                    >
                      <h3
                        className={`font-heading text-xl font-bold tracking-tight transition-colors duration-200 sm:text-2xl lg:text-[26px] ${
                          isActive ? "text-[#20211F]" : "text-[#9CA3AF] hover:text-[#696D68]"
                        }`}
                      >
                        <span className="font-mono text-lg font-medium tracking-normal sm:text-xl">
                          {stage.step}
                        </span>
                        <span className="mx-2.5 opacity-40">—</span>
                        <span>{stage.title}</span>
                      </h3>

                      <div className="mt-2 min-h-[44px]">
                        <p
                          className={`max-w-md text-sm leading-relaxed text-[#696D68] transition-opacity duration-200 sm:text-base ${
                            isActive ? "opacity-100" : "pointer-events-none select-none opacity-0"
                          }`}
                        >
                          {stage.description}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Right Column: One Large, Centered, Changing 4:3 Visual */}
              <div className="col-span-7 flex justify-center">
                <div className="shadow-card relative aspect-[4/3] w-full max-w-[500px] overflow-hidden rounded-2xl border border-[#E4E4DF] bg-white">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={activeStage.step}
                      initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                      transition={{
                        duration: shouldReduceMotion ? 0 : 0.35,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                      className="h-full w-full"
                    >
                      <StageVisual step={activeStage.step} />
                    </motion.div>
                  </AnimatePresence>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Mobile / Small Screens: Natural Vertical Sequence */}
        <div className="space-y-12 md:hidden">
          {WORKFLOW_STAGES.map((stage) => (
            <div key={stage.step} className="space-y-4">
              <div>
                <h3 className="font-heading text-xl font-bold tracking-tight text-[#20211F]">
                  <span className="font-mono font-medium">{stage.step}</span>
                  <span className="mx-2 opacity-40">—</span>
                  <span>{stage.title}</span>
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-[#696D68]">{stage.description}</p>
              </div>

              <div className="shadow-card relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-[#E4E4DF] bg-white">
                <StageVisual step={stage.step} />
              </div>
            </div>
          ))}
        </div>
      </SectionContainer>
    </section>
  );
}
