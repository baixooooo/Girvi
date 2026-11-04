import { ArrowDown, ArrowRight } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { Link } from "react-router-dom";

import { SectionContainer } from "../../../components/shared/section-container.js";
import { LANDING_IMAGES } from "../data/images.js";
import { useAnalytics } from "../hooks/use-analytics.js";

export function HeroSection() {
  const { track } = useAnalytics();
  const shouldReduceMotion = useReducedMotion();

  const handleTourClick = () => {
    track({ type: "product_tour_clicked" });

    document.getElementById("product-demo")?.scrollIntoView({
      behavior: shouldReduceMotion ? "instant" : "smooth",
      block: "start",
    });
  };

  return (
    <section className="relative overflow-hidden pb-16 pt-12 sm:pb-20 sm:pt-16 lg:pb-24 lg:pt-20">
      <SectionContainer as="div">
        <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-8">
          {/* Hero content */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: shouldReduceMotion ? 0 : 0.65,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="relative z-10 flex flex-col items-start lg:col-span-5"
          >
            <h1 className="font-heading max-w-[640px] text-[42px] font-semibold leading-[1.08] tracking-[-0.045em] text-[#20211F] sm:text-[54px] lg:text-[60px] xl:text-[68px]">
              A better way to run your pawnshop.
            </h1>

            <p className="mt-6 max-w-[440px] text-base leading-[1.8] text-[#696D68] sm:text-lg">
              Manage customers, pawn tickets and payments. Everything your business needs, in one
              simple workspace.
            </p>

            {/* Primary and secondary actions */}
            <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-4">
              <Link
                to="/signup"
                onClick={() =>
                  track({
                    type: "primary_cta_clicked",
                    location: "hero",
                  })
                }
                className="group inline-flex items-center justify-center gap-3 rounded-lg bg-[#242824] px-6 py-3.5 text-sm font-medium text-white transition-colors duration-200 hover:bg-[#365D49] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#365D49] focus-visible:ring-offset-4"
              >
                Get started for free
                <ArrowRight
                  className="size-4 motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:translate-x-1"
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
              </Link>

              <button
                type="button"
                onClick={handleTourClick}
                className="group inline-flex items-center gap-2 py-3 text-sm font-medium text-[#20211F] transition-colors duration-200 hover:text-[#52765F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#365D49] focus-visible:ring-offset-4"
              >
                Explore Girvii
                <ArrowDown
                  className="size-4 motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:translate-y-0.5"
                  strokeWidth={1.8}
                  aria-hidden="true"
                />
              </button>
            </div>

            <p className="mt-5 text-xs text-[#696D68]">Free to get started.</p>
          </motion.div>

          {/* Seamless editorial illustration */}
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: shouldReduceMotion ? 0 : 0.7,
              delay: shouldReduceMotion ? 0 : 0.1,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="relative flex min-w-0 items-center justify-center lg:col-span-7"
          >
            <img
              src={LANDING_IMAGES.hero.src}
              alt={LANDING_IMAGES.hero.alt}
              width={LANDING_IMAGES.hero.width}
              height={LANDING_IMAGES.hero.height}
              loading="eager"
              decoding="async"
              fetchPriority="high"
              className="block h-auto w-full max-w-[680px] select-none object-contain"
              draggable={false}
            />
          </motion.div>
        </div>
      </SectionContainer>
    </section>
  );
}
