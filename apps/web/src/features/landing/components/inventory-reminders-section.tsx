import { motion, useReducedMotion } from "motion/react";

import { SectionContainer } from "../../../components/shared/section-container.js";
import { SectionHeading } from "../../../components/shared/section-heading.js";
import { LANDING_IMAGES } from "../data/images.js";

const FEATURES = [
  {
    id: "inventory",
    title: "Know what you're holding.",
    description:
      "Keep pledged jewellery, item details and storage locations organized in one place.",
    image: LANDING_IMAGES.pledgedJewellery,
  },
  {
    id: "reminders",
    title: "Stay ahead of payment dates.",
    description: "Keep track of upcoming dues and remind your customers at the right time.",
    image: LANDING_IMAGES.customerReminder,
  },
];

export function InventoryRemindersSection() {
  const shouldReduceMotion = useReducedMotion();

  return (
    <section
      id="inventory-reminders"
      className="relative overflow-hidden bg-[#FAF9F6] py-16 sm:py-20 lg:py-24"
    >
      <SectionContainer>
        <SectionHeading
          title="Stay on top of what matters."
          description="Every pledged item. Every important payment."
        />

        <div className="mx-auto grid max-w-[1120px] grid-cols-1 gap-y-14 md:grid-cols-2 md:gap-x-10 lg:gap-x-16">
          {FEATURES.map((feature, index) => (
            <motion.article
              key={feature.id}
              initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
              whileInView={{
                opacity: 1,
                y: 0,
              }}
              viewport={{
                once: true,
                amount: 0.2,
              }}
              transition={{
                duration: shouldReduceMotion ? 0 : 0.6,
                delay: shouldReduceMotion ? 0 : index * 0.1,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="flex min-w-0 flex-col items-center"
            >
              {/* Borderless illustration */}
              <div className="flex aspect-[4/3] w-full max-w-[540px] items-end justify-center">
                <img
                  src={feature.image.src}
                  alt={feature.image.alt}
                  width={feature.image.width}
                  height={feature.image.height}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  className="block h-full w-full select-none object-contain object-bottom"
                />
              </div>

              {/* Feature narrative */}
              <div className="mt-6 flex max-w-[400px] flex-col items-center text-center sm:mt-8">
                <h3 className="font-heading text-2xl font-semibold leading-tight tracking-[-0.025em] text-[#20211F] lg:text-[28px]">
                  {feature.title}
                </h3>

                <p className="mt-3 text-base leading-[1.75] text-[#696D68]">
                  {feature.description}
                </p>
              </div>
            </motion.article>
          ))}
        </div>
      </SectionContainer>
    </section>
  );
}
