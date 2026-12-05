import { ChevronDown } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import * as React from "react";

import { FOCUS_RING, MOTION_EASE, Reveal, Section, SectionHeading } from "./primitives.js";

const FAQ_ITEMS = [
  {
    q: "What devices does Girvii run on?",
    a: "Girvii works in a desktop browser first and is responsive on tablet and mobile browsers, so counter staff can work on a shop PC while owners check balances from a phone.",
  },
  {
    q: "How does Girvii allocate partial repayments?",
    a: "Every payment settles accrued interest first before reducing principal, matching standard Indian pawnshop accounting and keeping every receipt consistent.",
  },
  {
    q: "Can we track multiple branches under one owner account?",
    a: "Yes. Each branch keeps its own ticket numbering, vault slots, and cash register, and owners can switch branches from the sidebar.",
  },
  {
    q: "Who can see our customer and pledge data?",
    a: "Your records stay private to your shop. Access is restricted by role (Owner, Manager, Counter Staff) and backed up daily.",
  },
  {
    q: "What does it cost right now?",
    a: "Girvii is free during our introductory period with no credit card required. We will give advance notice before introducing any subscription pricing.",
  },
];

export function FAQSection() {
  const shouldReduceMotion = useReducedMotion();
  const [openIdx, setOpenIdx] = React.useState<number | null>(0);

  return (
    <Section id="faq" className="border-t border-[#E4E4DF]">
      <div className="mx-auto max-w-[780px]">
        <Reveal>
          <SectionHeading align="center" eyebrow="FAQ" title="Common questions from shop owners." />
        </Reveal>

        <div className="mt-12 divide-y divide-[#E4E4DF] rounded-2xl border border-[#E4E4DF] bg-white">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIdx === idx;
            const panelId = `faq-panel-${idx}`;
            const buttonId = `faq-button-${idx}`;
            return (
              <div key={item.q} className="px-6 py-4">
                <button
                  id={buttonId}
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={panelId}
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                  className={`flex w-full items-center justify-between gap-4 py-1 text-left text-[16px] font-semibold text-[#20211F] ${FOCUS_RING} rounded-lg`}
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-[#696D68] transition-transform duration-200 ${
                      isOpen ? "rotate-180 text-[#365D49]" : ""
                    }`}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {isOpen && (
                    <motion.div
                      id={panelId}
                      role="region"
                      aria-labelledby={buttonId}
                      initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
                      transition={{ duration: shouldReduceMotion ? 0 : 0.22, ease: MOTION_EASE }}
                      className="overflow-hidden"
                    >
                      <p className="pt-3 text-[14px] leading-[1.65] text-[#696D68]">{item.a}</p>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>
      </div>
    </Section>
  );
}
