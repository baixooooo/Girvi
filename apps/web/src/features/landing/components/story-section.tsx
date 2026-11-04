import { motion, useReducedMotion } from "motion/react";

import { SectionContainer } from "../../../components/shared/section-container.js";
import { SectionHeading } from "../../../components/shared/section-heading.js";
import { LANDING_IMAGES } from "../data/images.js";

const STORY_BENEFITS = [
  {
    title: "Find any customer.",
    description:
      "Look up customer details and previous pledges without searching through registers.",
  },
  {
    title: "Keep every pledge organized.",
    description: "Record jewellery, loan amounts and agreed terms in one place.",
  },
  {
    title: "Know what's paid and pending.",
    description: "Keep a clear history of every repayment and outstanding balance.",
  },
  {
    title: "Stay ahead of important dates.",
    description: "Track upcoming dues and organize timely customer reminders.",
  },
];

export function StorySection() {
  const shouldReduceMotion = useReducedMotion();

  return (
    <section
      id="our-story"
      className="relative overflow-hidden bg-[#FAF9F6] py-20 sm:py-24 lg:py-32"
    >
      <SectionContainer>
        <SectionHeading
          title="Running a pawnshop is enough work. Managing it shouldn't be."
          description="Less paperwork. More time for your business."
        />

        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Seamless editorial illustration */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, x: -12 }}
            whileInView={{
              opacity: 1,
              x: 0,
            }}
            viewport={{
              once: true,
              amount: 0.2,
            }}
            transition={{
              duration: shouldReduceMotion ? 0 : 0.7,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="relative flex min-w-0 items-center justify-center lg:col-span-7"
          >
            <img
              src={LANDING_IMAGES.traditionalLedger.src}
              alt={LANDING_IMAGES.traditionalLedger.alt}
              width={LANDING_IMAGES.traditionalLedger.width}
              height={LANDING_IMAGES.traditionalLedger.height}
              loading="lazy"
              decoding="async"
              draggable={false}
              className="block h-auto w-full max-w-[680px] select-none object-contain"
            />
          </motion.div>

          {/* Clean editorial content */}
          <div className="lg:col-span-5">
            <div className="space-y-8 sm:space-y-9">
              {STORY_BENEFITS.map((benefit, index) => (
                <motion.div
                  key={benefit.title}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
                  whileInView={{
                    opacity: 1,
                    y: 0,
                  }}
                  viewport={{
                    once: true,
                    amount: 0.3,
                  }}
                  transition={{
                    duration: shouldReduceMotion ? 0 : 0.5,
                    delay: shouldReduceMotion ? 0 : index * 0.07,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                >
                  <h3 className="font-heading text-xl font-semibold leading-snug tracking-tight text-[#20211F] sm:text-2xl">
                    {benefit.title}
                  </h3>

                  <p className="mt-2 max-w-sm text-sm leading-relaxed text-[#696D68] sm:text-base">
                    {benefit.description}
                  </p>
                </motion.div>
              ))}
            </div>
          </div>
        </div>

        {/* Closing statement */}
        <motion.p
          initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
          whileInView={{
            opacity: 1,
            y: 0,
          }}
          viewport={{ once: true }}
          transition={{
            duration: shouldReduceMotion ? 0 : 0.5,
          }}
          className="font-heading mx-auto mt-12 max-w-xl text-center text-lg font-medium tracking-tight text-[#52765F] sm:mt-16 sm:text-xl"
        >
          From paper registers to one simple workspace.
        </motion.p>
      </SectionContainer>
    </section>
  );
}
