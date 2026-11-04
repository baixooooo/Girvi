import { ArrowUp } from "lucide-react";
import { useReducedMotion } from "motion/react";
import { Link } from "react-router-dom";

import { SectionContainer } from "../../../components/shared/section-container.js";

const PRODUCT_LINKS = [
  { label: "Features", href: "#capabilities" },
  { label: "Product tour", href: "#product-demo" },
  { label: "Pricing", href: "#pricing" },
];

const RESOURCE_LINKS = [
  { label: "How it works", href: "#workflow" },
  { label: "FAQ", href: "#faq" },
];

const FOOTER_LINK_CLASS =
  "inline-block text-sm text-[#696D68] transition-colors duration-200 hover:text-[#20211F] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#52765F]";

export function LandingFooter() {
  const shouldReduceMotion = useReducedMotion();

  const handleBackToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: shouldReduceMotion ? "instant" : "smooth",
    });
  };

  return (
    <footer className="bg-[#FAF9F6] pb-8 pt-14 sm:pt-20">
      <SectionContainer>
        <div className="grid grid-cols-2 gap-x-8 gap-y-12 pb-14 lg:grid-cols-12 lg:gap-x-12 lg:pb-16">
          {/* Brand */}
          <div className="col-span-2 lg:col-span-6">
            <Link to="/" aria-label="Girvii home" className="inline-flex items-center gap-2.5">
              <div className="flex size-8 items-center justify-center rounded-lg bg-[#242824] text-white">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="2.2" />

                  <circle cx="12" cy="12" r="3.2" fill="#52765F" />
                </svg>
              </div>

              <span className="font-heading text-2xl font-semibold tracking-[-0.04em] text-[#20211F]">
                Girvii
              </span>
            </Link>

            <p className="mt-5 max-w-[280px] text-sm leading-relaxed text-[#696D68]">
              A simpler way to manage your pawnshop. Built for everyday business.
            </p>
          </div>

          {/* Product */}
          <nav aria-label="Product links" className="lg:col-span-2">
            <h2 className="text-sm font-semibold text-[#20211F]">Product</h2>

            <ul className="mt-5 space-y-3">
              {PRODUCT_LINKS.map((link) => (
                <li key={link.href}>
                  <a href={link.href} className={FOOTER_LINK_CLASS}>
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {/* Resources */}
          <nav aria-label="Resource links" className="lg:col-span-2">
            <h2 className="text-sm font-semibold text-[#20211F]">Resources</h2>

            <ul className="mt-5 space-y-3">
              {RESOURCE_LINKS.map((link) => (
                <li key={link.href}>
                  <a href={link.href} className={FOOTER_LINK_CLASS}>
                    {link.label}
                  </a>
                </li>
              ))}

              <li>
                <a href="mailto:support@girvii.com" className={FOOTER_LINK_CLASS}>
                  Contact support
                </a>
              </li>
            </ul>
          </nav>

          {/* Legal */}
          <nav aria-label="Legal links" className="lg:col-span-2">
            <h2 className="text-sm font-semibold text-[#20211F]">Legal</h2>

            <ul className="mt-5 space-y-3">
              <li>
                <Link to="/privacy" className={FOOTER_LINK_CLASS}>
                  Privacy policy
                </Link>
              </li>

              <li>
                <Link to="/terms" className={FOOTER_LINK_CLASS}>
                  Terms of service
                </Link>
              </li>
            </ul>
          </nav>
        </div>

        {/* Bottom row */}
        <div className="flex flex-wrap items-center justify-between gap-5 border-t border-[#E4E4DF] pt-6">
          <p className="text-xs text-[#696D68]">
            © {new Date().getFullYear()} Girvii. All rights reserved.
          </p>

          <button
            type="button"
            onClick={handleBackToTop}
            className="group inline-flex items-center gap-2 text-xs font-medium text-[#696D68] transition-colors duration-200 hover:text-[#20211F] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#52765F]"
          >
            Back to top
            <ArrowUp
              className="size-3.5 motion-safe:transition-transform motion-safe:duration-200 motion-safe:group-hover:-translate-y-1"
              strokeWidth={1.7}
              aria-hidden="true"
            />
          </button>
        </div>
      </SectionContainer>
    </footer>
  );
}
