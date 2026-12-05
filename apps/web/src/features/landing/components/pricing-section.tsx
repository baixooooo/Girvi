import { ArrowRight, Check, Database, Lock, Mail, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";

import { Card, FOCUS_RING, Reveal, Section, SectionHeading } from "./primitives.js";

const INCLUDED_ITEMS = [
  "Unlimited customers, pawn tickets, and receipts",
  "Vault locker mapping and due-date reminders",
  "Role-based access for owners, managers, and counter staff",
  "Desktop-first workspace, responsive on tablet and mobile browsers",
];

export function PricingSection() {
  return (
    <Section id="pricing" className="border-t border-[#E4E4DF]">
      <Reveal>
        <SectionHeading
          align="center"
          eyebrow="Pricing"
          title="Simple terms during our introductory period."
          description="Girvii is free to use during our introductory period while we onboard early pawnshops across India. We will share advance notice before any paid plan begins."
        />
      </Reveal>

      <div className="mx-auto mt-12 grid max-w-[920px] gap-6 lg:grid-cols-12">
        <Reveal delay={0.04} className="lg:col-span-7">
          <Card className="flex h-full flex-col justify-between p-8">
            <div>
              <span className="inline-block rounded-lg border border-[#C7DBC9] bg-[#EAF0E8] px-2.5 py-1 text-[12px] font-medium text-[#365D49]">
                Introductory access
              </span>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="font-heading text-[48px] font-semibold tabular-nums leading-none tracking-tight text-[#20211F]">
                  ₹0
                </span>
                <span className="text-[14px] text-[#696D68]">per month during intro period</span>
              </div>
              <p className="mt-3 text-[14px] leading-[1.6] text-[#696D68]">
                Set up your shop, invite counter staff, and manage daily pledges with no card
                required.
              </p>

              <ul className="mt-6 space-y-3 border-t border-[#E4E4DF] pt-6">
                {INCLUDED_ITEMS.map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-[14px] text-[#20211F]">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#365D49]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8">
              <Link
                to="/signup"
                className={`group inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#242824] px-5 text-[14px] font-medium text-white transition-all duration-200 hover:-translate-y-[1px] hover:bg-[#323832] active:scale-[0.98] ${FOCUS_RING}`}
              >
                Create your shop workspace
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-[2px]" />
              </Link>
            </div>
          </Card>
        </Reveal>

        {/* Trust & Data Privacy Block */}
        <Reveal delay={0.1} className="lg:col-span-5">
          <Card className="flex h-full flex-col justify-between bg-[#FAF9F6] p-7">
            <div>
              <h3 className="font-heading text-[18px] font-semibold text-[#20211F]">
                Shop data & security
              </h3>
              <p className="mt-2 text-[14px] leading-[1.6] text-[#696D68]">
                Built with straightforward safeguards for family-run and multi-branch pawnshops.
              </p>

              <div className="mt-6 space-y-4">
                <div className="flex items-start gap-3">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#365D49]" />
                  <div>
                    <p className="text-[14px] font-medium text-[#20211F]">Private to your shop</p>
                    <p className="text-[12px] text-[#696D68]">
                      Customer and ticket records are isolated per shop and never shared.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#365D49]" />
                  <div>
                    <p className="text-[14px] font-medium text-[#20211F]">Role-based access</p>
                    <p className="text-[12px] text-[#696D68]">
                      Separate permissions for owners, managers, and counter staff.
                    </p>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Database className="mt-0.5 h-4 w-4 shrink-0 text-[#365D49]" />
                  <div>
                    <p className="text-[14px] font-medium text-[#20211F]">Daily backups</p>
                    <p className="text-[12px] text-[#696D68]">
                      Automated daily PostgreSQL backups so your register stays recoverable.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="mt-6 border-t border-[#E4E4DF] pt-4">
              <a
                href="mailto:support@girvii.com"
                className={`inline-flex items-center gap-2 text-[14px] font-medium text-[#365D49] hover:underline ${FOCUS_RING} rounded`}
              >
                <Mail className="h-4 w-4" />
                support@girvii.com
              </a>
            </div>
          </Card>
        </Reveal>
      </div>
    </Section>
  );
}
