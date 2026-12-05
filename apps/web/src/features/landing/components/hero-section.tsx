import { ArrowRight } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import * as React from "react";
import { Link } from "react-router-dom";

import { FOCUS_RING, MOTION_EASE } from "./primitives.js";

const ProductShowcase = React.lazy(() =>
  import("./product-showcase.js").then((m) => ({ default: m.ProductShowcase })),
);

export function HeroSection() {
  const shouldReduceMotion = useReducedMotion();

  const handleExploreClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    document.getElementById("product-showcase")?.scrollIntoView({
      behavior: shouldReduceMotion ? "auto" : "smooth",
      block: "start",
    });
  };

  return (
    <section className="py-20 sm:py-28 lg:py-32">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="max-w-[780px]">
          <motion.h1
            initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.3, ease: MOTION_EASE }}
            className="font-heading text-[32px] font-semibold leading-[1.08] tracking-[-0.035em] text-[#20211F] sm:text-[48px] lg:text-[64px]"
          >
            Your pawnshop, all together.
          </motion.h1>

          <motion.p
            initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: shouldReduceMotion ? 0 : 0.3,
              delay: shouldReduceMotion ? 0 : 0.06,
              ease: MOTION_EASE,
            }}
            className="mt-5 max-w-[560px] text-[16px] leading-[1.65] text-[#696D68] sm:text-[18px]"
          >
            Customers, pledges, payments and inventory. One workspace for everything that keeps your
            business running.
          </motion.p>

          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              duration: shouldReduceMotion ? 0 : 0.3,
              delay: shouldReduceMotion ? 0 : 0.12,
              ease: MOTION_EASE,
            }}
            className="mt-8 flex flex-wrap items-center gap-6"
          >
            <Link
              to="/signup"
              className={`group inline-flex h-11 items-center gap-2 rounded-lg bg-[#242824] px-5 text-[14px] font-medium text-white transition-all duration-200 hover:-translate-y-[1px] hover:bg-[#323832] active:scale-[0.98] ${FOCUS_RING}`}
            >
              Get started
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-[2px]" />
            </Link>

            <a
              href="#product-showcase"
              onClick={handleExploreClick}
              className={`group inline-flex items-center gap-1.5 rounded-lg py-1 text-[14px] font-medium text-[#20211F] underline decoration-[#E4E4DF] underline-offset-4 transition-colors hover:text-[#365D49] hover:decoration-[#365D49] ${FOCUS_RING}`}
            >
              Explore live preview
              <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-[2px]" />
            </a>
          </motion.div>
        </div>

        {/* Live interactive product showcase directly below in the hero */}
        <div id="product-showcase" className="mt-12 scroll-mt-20 sm:mt-14">
          <React.Suspense
            fallback={
              <div className="flex min-h-[540px] items-center justify-center rounded-2xl border border-[#E4E4DF] bg-white text-[14px] text-[#696D68]">
                Loading interactive workspace...
              </div>
            }
          >
            <ProductShowcase />
          </React.Suspense>
          <p className="mt-3 text-center text-[12px] text-[#696D68]">
            Interactive preview with sample data.
          </p>
        </div>
      </div>
    </section>
  );
}
