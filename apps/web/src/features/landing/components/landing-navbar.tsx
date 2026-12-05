import { ArrowRight, Menu, X } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import * as React from "react";
import { Link } from "react-router-dom";

import { GirviiLogo } from "./girvii-logo.js";
import { FOCUS_RING, MOTION_EASE } from "./primitives.js";

const NAV_LINKS = [
  { id: "product-showcase", label: "Product", href: "#product-showcase" },
  { id: "capabilities", label: "Capabilities", href: "#capabilities" },
  { id: "pricing", label: "Pricing", href: "#pricing" },
] as const;

export function LandingNavbar() {
  const shouldReduceMotion = useReducedMotion();
  const [isScrolled, setIsScrolled] = React.useState(false);
  const [activeNav, setActiveNav] = React.useState<string>("product-showcase");
  const [mobileOpen, setMobileOpen] = React.useState(false);

  React.useEffect(() => {
    const onScroll = () => setIsScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const handleNavClick = (id: string, href: string) => {
    setActiveNav(id);
    setMobileOpen(false);
    const el = document.querySelector(href);
    if (el) {
      el.scrollIntoView({ behavior: shouldReduceMotion ? "auto" : "smooth", block: "start" });
    }
  };

  return (
    <header
      className={`sticky top-0 z-40 transition-colors duration-200 ${
        isScrolled ? "bg-[#FAF9F6]/95 backdrop-blur-sm" : "bg-[#FAF9F6]"
      }`}
    >
      <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between px-4 sm:px-6 lg:px-8">
        <a
          href="#main-content"
          className={`rounded-lg py-1 ${FOCUS_RING}`}
          aria-label="Girvii home"
        >
          <GirviiLogo />
        </a>

        {/* Desktop navigation: 3 links */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-8 md:flex">
          {NAV_LINKS.map((item) => {
            const isActive = activeNav === item.id;
            return (
              <a
                key={item.id}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  handleNavClick(item.id, item.href);
                }}
                className={`relative py-2 text-[14px] font-medium transition-colors duration-200 ${
                  isActive ? "text-[#20211F]" : "text-[#696D68] hover:text-[#20211F]"
                } ${FOCUS_RING} rounded-lg px-1`}
              >
                {item.label}
                {isActive && (
                  <motion.span
                    layoutId="navbar-active-underline"
                    transition={{ duration: shouldReduceMotion ? 0 : 0.22, ease: MOTION_EASE }}
                    className="absolute inset-x-1 bottom-0.5 h-[2px] rounded-full bg-[#365D49]"
                  />
                )}
              </a>
            );
          })}
        </nav>

        {/* Actions */}
        <div className="hidden items-center gap-3 md:flex">
          <Link
            to="/login"
            className={`rounded-lg px-3.5 py-2 text-[14px] font-medium text-[#20211F] transition-colors hover:bg-[#EAF0E8]/60 hover:text-[#365D49] ${FOCUS_RING}`}
          >
            Login
          </Link>
          <Link
            to="/signup"
            className={`group inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#242824] px-4 text-[14px] font-medium text-white transition-all duration-200 hover:-translate-y-[1px] hover:bg-[#323832] active:scale-[0.98] ${FOCUS_RING}`}
          >
            Get started
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-[2px]" />
          </Link>
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label={mobileOpen ? "Close menu" : "Open menu"}
          className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border border-[#E4E4DF] bg-white text-[#20211F] md:hidden ${FOCUS_RING}`}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Animated scroll border */}
      <motion.div
        aria-hidden="true"
        initial={false}
        animate={{ opacity: isScrolled ? 1 : 0 }}
        transition={{ duration: shouldReduceMotion ? 0 : 0.2, ease: MOTION_EASE }}
        className="h-px w-full bg-[#E4E4DF]"
      />

      {/* Mobile drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={shouldReduceMotion ? { opacity: 1 } : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={shouldReduceMotion ? { opacity: 0 } : { opacity: 0, height: 0 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.22, ease: MOTION_EASE }}
            className="overflow-hidden border-b border-[#E4E4DF] bg-[#FAF9F6] md:hidden"
          >
            <div className="mx-auto flex max-w-[1200px] flex-col gap-2 px-4 py-4">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.id}
                  href={item.href}
                  onClick={(e) => {
                    e.preventDefault();
                    handleNavClick(item.id, item.href);
                  }}
                  className={`rounded-lg px-3 py-2.5 text-[16px] font-medium text-[#20211F] hover:bg-white ${FOCUS_RING}`}
                >
                  {item.label}
                </a>
              ))}
              <div className="mt-2 flex items-center gap-3 border-t border-[#E4E4DF] pt-3">
                <Link
                  to="/login"
                  className={`flex-1 rounded-lg border border-[#E4E4DF] bg-white py-2.5 text-center text-[14px] font-medium text-[#20211F] ${FOCUS_RING}`}
                >
                  Login
                </Link>
                <Link
                  to="/signup"
                  className={`flex-1 rounded-lg bg-[#242824] py-2.5 text-center text-[14px] font-medium text-white ${FOCUS_RING}`}
                >
                  Get started
                </Link>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
