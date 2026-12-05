import { Link } from "react-router-dom";

import { GirviiLogo } from "./girvii-logo.js";
import { FOCUS_RING } from "./primitives.js";

export function LandingFooter() {
  return (
    <footer className="border-t border-[#E4E4DF] bg-[#FAF9F6] py-16">
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-4">
          <div className="lg:col-span-2">
            <GirviiLogo />
            <p className="mt-3 max-w-[340px] text-[14px] leading-[1.6] text-[#696D68]">
              Pawnshop management software for Indian gold and silver counters.
            </p>
            <p className="mt-3 text-[14px] text-[#696D68]">
              Contact:{" "}
              <a
                href="mailto:support@girvii.com"
                className={`font-medium text-[#20211F] hover:text-[#365D49] ${FOCUS_RING} rounded`}
              >
                support@girvii.com
              </a>
            </p>
          </div>

          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#696D68]">
              Product
            </p>
            <ul className="mt-3 space-y-2.5 text-[14px]">
              <li>
                <a
                  href="#product-showcase"
                  className={`text-[#20211F] hover:text-[#365D49] ${FOCUS_RING} rounded`}
                >
                  Live preview
                </a>
              </li>
              <li>
                <a
                  href="#capabilities"
                  className={`text-[#20211F] hover:text-[#365D49] ${FOCUS_RING} rounded`}
                >
                  Capabilities
                </a>
              </li>
              <li>
                <a
                  href="#pricing"
                  className={`text-[#20211F] hover:text-[#365D49] ${FOCUS_RING} rounded`}
                >
                  Pricing
                </a>
              </li>
            </ul>
          </div>

          <div>
            <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#696D68]">
              Account
            </p>
            <ul className="mt-3 space-y-2.5 text-[14px]">
              <li>
                <Link
                  to="/login"
                  className={`text-[#20211F] hover:text-[#365D49] ${FOCUS_RING} rounded`}
                >
                  Login
                </Link>
              </li>
              <li>
                <Link
                  to="/signup"
                  className={`text-[#20211F] hover:text-[#365D49] ${FOCUS_RING} rounded`}
                >
                  Get started
                </Link>
              </li>
              <li>
                <a
                  href="#faq"
                  className={`text-[#20211F] hover:text-[#365D49] ${FOCUS_RING} rounded`}
                >
                  FAQ
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-[#E4E4DF] pt-6 text-[12px] text-[#696D68]">
          <p>© {new Date().getFullYear()} Girvii. All rights reserved.</p>
          <p>Desktop browser first · Responsive on tablet and mobile browsers</p>
        </div>
      </div>
    </footer>
  );
}
