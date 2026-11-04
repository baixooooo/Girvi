import { ArrowRight, Check } from "lucide-react";
import * as React from "react";
import { Link } from "react-router-dom";

import { Reveal } from "../../../components/shared/reveal.js";
import { SectionContainer } from "../../../components/shared/section-container.js";
import { SectionHeading } from "../../../components/shared/section-heading.js";
import { useAnalytics } from "../hooks/use-analytics.js";

const INCLUDED_CAPABILITIES = [
  "Unlimited customer records and pledge history",
  "Pawn ticket generation with custom book prefix numbering",
  "Gross weight, net gold weight and purity calculations",
  "Vault inventory tracking with safe box and locker locations",
  "Principal and monthly interest repayment journals",
  "Split repayment allocation (interest first, principal reduction)",
  "Customer payment due alerts and ready-to-send reminders",
  "Multi-shop branch management under one owner account",
  "Staff logins with role-based access for counter cashiers",
  "Daily closing cash register and ledger balance reports",
  "Works across desktop, tablet, and mobile browsers",
];

export function PricingSection() {
  const { track } = useAnalytics();

  React.useEffect(() => {
    track({ type: "pricing_viewed" });
  }, [track]);

  return (
    <section id="pricing" className="border-b border-[#E4E4DF] bg-white py-14 sm:py-20 lg:py-24">
      <SectionContainer>
        {/* Section Heading */}
        <SectionHeading
          eyebrow="Transparent Access"
          title="A simple beginning."
          description="No setup fees, no monthly subscriptions during our introductory period, and no complicated tiers."
        />

        {/* Clean Single Pricing Card */}
        <Reveal>
          <div className="shadow-card mx-auto max-w-xl rounded-2xl border border-[#E4E4DF] bg-[#FAF9F6] p-6 sm:p-10">
            <div className="border-b border-[#E4E4DF] pb-6 text-center">
              {/* Price Display */}
              <div className="flex items-baseline justify-center gap-1">
                <span className="font-heading text-5xl font-bold tracking-tight text-[#20211F] sm:text-6xl">
                  ₹0
                </span>
              </div>
              <div className="mt-1 text-sm font-semibold text-[#52765F]">Free to get started.</div>
              <p className="mt-2 text-xs text-[#696D68]">
                Get your pawnshop running on Girvii without financial commitment.
              </p>
            </div>

            {/* Included Capabilities List */}
            <div className="py-6">
              <div className="mb-4 text-xs font-semibold uppercase tracking-wider text-[#20211F]">
                Everything your shop needs is included:
              </div>
              <div className="space-y-3">
                {INCLUDED_CAPABILITIES.map((cap) => (
                  <div
                    key={cap}
                    className="flex items-start gap-3 text-xs text-[#20211F] sm:text-sm"
                  >
                    <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#EAF0E8] text-[#365D49]">
                      <Check className="h-3 w-3 stroke-[2.5]" />
                    </div>
                    <span>{cap}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* CTA Button */}
            <div className="space-y-3 border-t border-[#E4E4DF] pt-6 text-center">
              <Link
                to="/signup"
                onClick={() => track({ type: "primary_cta_clicked", location: "pricing" })}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#242824] px-6 py-3.5 text-base font-semibold text-white shadow-sm transition-all duration-150 hover:bg-[#1B1E1B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#242824] active:scale-[0.98]"
              >
                <span>Get started for free</span>
                <ArrowRight className="h-4 w-4" />
              </Link>

              <div className="text-xs text-[#696D68]">
                No credit card required • Instant setup • Designed for Indian pawnshops
              </div>

              <div className="pt-2 text-[11px] leading-relaxed text-[#696D68]/80">
                Girvii is initially free for early pawnshop owners. Additional premium services may
                be introduced in the future with advance notice.
              </div>
            </div>
          </div>
        </Reveal>
      </SectionContainer>
    </section>
  );
}
