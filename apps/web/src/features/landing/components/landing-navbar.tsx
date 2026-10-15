import {
  Bell,
  CheckCircle2,
  ChevronDown,
  FileText,
  Menu,
  PieChart,
  ShieldCheck,
  Users,
  Vault,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import * as React from "react";
import { Link } from "react-router-dom";

import { useAnalytics } from "../hooks/use-analytics.js";

const PRODUCT_MENU_ITEMS = [
  {
    title: "Customers",
    description: "Borrower records, verified contacts and pledge histories",
    href: "#capabilities",
    tabId: "customers",
    icon: Users,
  },
  {
    title: "Pawn tickets",
    description: "Pledges, collateral weights and receipt terms",
    href: "#capabilities",
    tabId: "tickets",
    icon: FileText,
  },
  {
    title: "Payments",
    description: "Interest, partial reductions and settlement receipts",
    href: "#capabilities",
    tabId: "payments",
    icon: CheckCircle2,
  },
  {
    title: "Inventory",
    description: "Safe & locker locations, gross/net gold weights",
    href: "#capabilities",
    tabId: "inventory",
    icon: Vault,
  },
  {
    title: "Reminders",
    description: "Due date alerts and polite WhatsApp/SMS notices",
    href: "#capabilities",
    tabId: "reminders",
    icon: Bell,
  },
  {
    title: "Team management",
    description: "Role-based counter staff, manager and owner access",
    href: "#capabilities",
    tabId: "team",
    icon: ShieldCheck,
  },
  {
    title: "Reports",
    description: "Daily cash register, interest accruals and loan aging",
    href: "#capabilities",
    tabId: "reports",
    icon: PieChart,
  },
];

export interface LandingNavbarProps {
  onSelectFeatureTab?: (tabId: string) => void;
}

export function LandingNavbar({ onSelectFeatureTab }: LandingNavbarProps) {
  const [isScrolled, setIsScrolled] = React.useState(false);
  const [isProductOpen, setIsProductOpen] = React.useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = React.useState(false);
  const dropdownRef = React.useRef<HTMLDivElement>(null);
  const { track } = useAnalytics();
  const shouldReduceMotion = useReducedMotion();

  React.useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  // Handle click outside dropdown
  React.useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsProductOpen(false);
      }
    };
    if (isProductOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [isProductOpen]);

  // Handle escape key
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsProductOpen(false);
        setIsMobileMenuOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleProductItemClick = (tabId: string) => {
    setIsProductOpen(false);
    setIsMobileMenuOpen(false);
    onSelectFeatureTab?.(tabId);
    track({ type: "feature_tab_selected", tabId });
    const target = document.getElementById("capabilities");
    if (target) {
      target.scrollIntoView({ behavior: shouldReduceMotion ? "instant" : "smooth" });
    }
  };

  const handleNavAnchorClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (href.startsWith("#")) {
      e.preventDefault();
      const id = href.slice(1);
      const target = document.getElementById(id);
      if (target) {
        target.scrollIntoView({ behavior: shouldReduceMotion ? "instant" : "smooth" });
      }
    }
  };

  return (
    <header
      className={`sticky top-0 z-50 w-full transition-all duration-200 ${
        isScrolled
          ? "shadow-subtle border-b border-[#E4E4DF] bg-[#FAF9F6]/95 backdrop-blur-md"
          : "border-b border-transparent bg-[#FAF9F6]"
      }`}
    >
      <div className="sm:h-18 mx-auto flex h-16 max-w-[1240px] items-center justify-between px-4 sm:px-6 lg:px-8">
        {/* Brand Logo & Wordmark */}
        <Link
          to="/"
          className="flex items-center gap-2.5 rounded-md px-1 py-0.5 text-[#20211F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#242824]"
          aria-label="Girvii homepage"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#242824] text-white">
            {/* Minimal pledge ring & balance monogram */}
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
              <path d="M12 4V8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          </div>
          <span className="font-heading text-xl font-bold tracking-tight text-[#20211F]">
            Girvii
          </span>
        </Link>

        {/* Desktop Navigation Links */}
        <nav
          className="hidden items-center gap-1 text-sm font-medium text-[#696D68] md:flex lg:gap-2"
          aria-label="Main Navigation"
        >
          {/* Product Dropdown */}
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              id="product-dropdown-trigger"
              aria-expanded={isProductOpen}
              aria-haspopup="true"
              aria-controls="product-dropdown-menu"
              onClick={() => setIsProductOpen((prev) => !prev)}
              onKeyDown={(e) => {
                if (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setIsProductOpen(true);
                }
              }}
              className="flex items-center gap-1.5 rounded-md px-3 py-2 transition-colors hover:text-[#20211F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#242824]"
            >
              <span>Product</span>
              <ChevronDown
                className={`h-4 w-4 transition-transform duration-150 ${
                  isProductOpen ? "rotate-180 text-[#20211F]" : ""
                }`}
                aria-hidden="true"
              />
            </button>

            {/* Accessible Two-Column Dropdown Menu */}
            <AnimatePresence>
              {isProductOpen && (
                <motion.div
                  id="product-dropdown-menu"
                  role="menu"
                  aria-labelledby="product-dropdown-trigger"
                  initial={shouldReduceMotion ? false : { opacity: 0, y: -4, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={shouldReduceMotion ? undefined : { opacity: 0, y: -4, scale: 0.98 }}
                  transition={{
                    duration: shouldReduceMotion ? 0 : 0.18,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="shadow-dropdown absolute left-0 top-full z-50 mt-1.5 w-[560px] rounded-xl border border-[#E4E4DF] bg-white p-3"
                >
                  <div className="grid grid-cols-2 gap-1.5">
                    {PRODUCT_MENU_ITEMS.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.title}
                          role="menuitem"
                          type="button"
                          onClick={() => handleProductItemClick(item.tabId)}
                          className="flex items-start gap-3 rounded-lg p-2.5 text-left transition-colors hover:bg-[#FAF9F6] focus-visible:bg-[#FAF9F6] focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-[#242824]"
                        >
                          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-[#EAF0E8] text-[#52765F]">
                            <Icon className="h-4 w-4" aria-hidden="true" />
                          </div>
                          <div>
                            <div className="text-sm font-semibold text-[#20211F]">{item.title}</div>
                            <div className="line-clamp-2 text-xs leading-snug text-[#696D68]">
                              {item.description}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-2.5 flex items-center justify-between border-t border-[#E4E4DF] px-2 pt-2.5 text-xs text-[#696D68]">
                    <span>Designed specifically for Indian pawnshop operations</span>
                    <a
                      href="#workflow"
                      onClick={(e) => {
                        handleNavAnchorClick(e, "#workflow");
                        setIsProductOpen(false);
                      }}
                      className="font-medium text-[#52765F] hover:underline"
                    >
                      View daily workflow →
                    </a>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <a
            href="#workflow"
            onClick={(e) => handleNavAnchorClick(e, "#workflow")}
            className="rounded-md px-3 py-2 transition-colors hover:text-[#20211F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#242824]"
          >
            How it works
          </a>
          <a
            href="#pricing"
            onClick={(e) => handleNavAnchorClick(e, "#pricing")}
            className="rounded-md px-3 py-2 transition-colors hover:text-[#20211F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#242824]"
          >
            Pricing
          </a>
        </nav>

        {/* Action Buttons: Login + Get Started */}
        <div className="hidden items-center gap-3 sm:flex">
          <Link
            to="/login"
            className="rounded-md px-3 py-2 text-sm font-semibold text-[#20211F] transition-colors hover:text-[#52765F] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#242824]"
          >
            Login
          </Link>
          <Link
            to="/signup"
            onClick={() => track({ type: "primary_cta_clicked", location: "nav" })}
            className="inline-flex items-center justify-center rounded-lg bg-[#242824] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-all hover:bg-[#1B1E1B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#242824] focus-visible:ring-offset-2 active:scale-[0.98]"
          >
            Get started
          </Link>
        </div>

        {/* Mobile Hamburger Button */}
        <div className="flex items-center gap-2 md:hidden">
          <Link
            to="/signup"
            className="rounded-lg bg-[#242824] px-3 py-1.5 text-xs font-semibold text-white"
          >
            Get started
          </Link>
          <button
            type="button"
            id="mobile-menu-trigger"
            aria-expanded={isMobileMenuOpen}
            aria-controls="mobile-navigation-menu"
            aria-label={isMobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
            onClick={() => setIsMobileMenuOpen((prev) => !prev)}
            className="rounded-md p-2 text-[#20211F] transition-colors hover:bg-[#EAF0E8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#242824]"
          >
            {isMobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      <AnimatePresence>
        {isMobileMenuOpen && (
          <motion.div
            id="mobile-navigation-menu"
            initial={shouldReduceMotion ? false : { opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, height: 0 }}
            transition={{
              duration: shouldReduceMotion ? 0 : 0.22,
              ease: [0.16, 1, 0.3, 1],
            }}
            className="overflow-hidden border-b border-[#E4E4DF] bg-white px-4 pb-6 pt-2 md:hidden"
          >
            <div className="space-y-1">
              <div className="px-2 py-1 text-xs font-semibold uppercase tracking-wider text-[#696D68]">
                Capabilities
              </div>
              <div className="grid grid-cols-1 gap-1">
                {PRODUCT_MENU_ITEMS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.title}
                      type="button"
                      onClick={() => handleProductItemClick(item.tabId)}
                      className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-left text-sm font-medium text-[#20211F] hover:bg-[#FAF9F6]"
                    >
                      <Icon className="h-4 w-4 text-[#52765F]" />
                      <span>{item.title}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-1 border-t border-[#E4E4DF] pt-3">
              <a
                href="#workflow"
                onClick={(e) => {
                  handleNavAnchorClick(e, "#workflow");
                  setIsMobileMenuOpen(false);
                }}
                className="block rounded-md px-3 py-2 text-sm font-medium text-[#20211F] hover:bg-[#FAF9F6]"
              >
                How it works
              </a>
              <a
                href="#pricing"
                onClick={(e) => {
                  handleNavAnchorClick(e, "#pricing");
                  setIsMobileMenuOpen(false);
                }}
                className="block rounded-md px-3 py-2 text-sm font-medium text-[#20211F] hover:bg-[#FAF9F6]"
              >
                Pricing
              </a>
              <a
                href="#faq"
                onClick={(e) => {
                  handleNavAnchorClick(e, "#faq");
                  setIsMobileMenuOpen(false);
                }}
                className="block rounded-md px-3 py-2 text-sm font-medium text-[#20211F] hover:bg-[#FAF9F6]"
              >
                FAQ
              </a>
            </div>

            <div className="flex flex-col gap-2 border-t border-[#E4E4DF] pt-4">
              <Link
                to="/login"
                onClick={() => setIsMobileMenuOpen(false)}
                className="flex items-center justify-center rounded-lg border border-[#E4E4DF] py-2.5 text-sm font-semibold text-[#20211F] hover:bg-[#FAF9F6]"
              >
                Login
              </Link>
              <Link
                to="/signup"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  track({ type: "primary_cta_clicked", location: "nav" });
                }}
                className="flex items-center justify-center rounded-lg bg-[#242824] py-2.5 text-sm font-semibold text-white hover:bg-[#1B1E1B]"
              >
                Get started for free
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
