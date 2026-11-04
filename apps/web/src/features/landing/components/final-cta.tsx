import { ArrowRight } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Link } from "react-router-dom";

import { SectionContainer } from "../../../components/shared/section-container.js";
import { LANDING_IMAGES } from "../data/images.js";
import { useAnalytics } from "../hooks/use-analytics.js";

export function FinalCTA() {
  const { track } = useAnalytics();
  const shouldReduceMotion = useReducedMotion();

  return (
    <section className="relative overflow-hidden bg-[#242824] py-20 sm:py-24 lg:py-28">
      <SectionContainer>
        <div className="grid items-center gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Closing statement */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.3 }}
            transition={{
              duration: shouldReduceMotion ? 0 : 0.6,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="lg:col-span-6"
          >
            <h2 className="font-heading max-w-[620px] text-4xl font-semibold leading-[1.12] tracking-[-0.035em] text-[#FAF9F6] sm:text-5xl lg:text-[56px]">
              Your business deserves a little more clarity.
            </h2>

            <p className="mt-6 max-w-md text-base leading-relaxed text-[#B9C0B8] sm:text-lg">
              Less time managing paperwork. More time running your business.
            </p>

            <div className="mt-9">
              <Link
                to="/signup"
                onClick={() =>
                  track({
                    type: "primary_cta_clicked",
                    location: "final_cta",
                  })
                }
                className="group inline-flex items-center justify-center gap-3 rounded-lg bg-[#FAF9F6] px-6 py-3.5 text-sm font-medium text-[#20211F] transition-colors duration-200 hover:bg-[#EAF0E8] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
              >
                Get started for free
                <ArrowRight
                  className="size-4 motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:translate-x-1"
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
              </Link>
            </div>
          </motion.div>

          {/* Seamless closing illustration */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.2 }}
            transition={{
              duration: shouldReduceMotion ? 0 : 0.7,
              delay: shouldReduceMotion ? 0 : 0.1,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="flex min-w-0 items-center justify-center lg:col-span-6"
          >
            <img
              src={LANDING_IMAGES.closingTheShop.src}
              alt={LANDING_IMAGES.closingTheShop.alt}
              width={LANDING_IMAGES.closingTheShop.width}
              height={LANDING_IMAGES.closingTheShop.height}
              loading="lazy"
              decoding="async"
              draggable={false}
              className="block h-auto w-full max-w-[560px] select-none object-contain"
            />
          </motion.div>
        </div>
      </SectionContainer>
    </section>
  );
}
