import { motion, useReducedMotion } from "motion/react";
import * as React from "react";

import { AnimatedCurrency } from "../../../components/shared/animated-currency.js";
import { SectionContainer } from "../../../components/shared/section-container.js";
import { SectionHeading } from "../../../components/shared/section-heading.js";
import { FEATURE_CAPABILITIES } from "../data/features.js";
import { useAnalytics } from "../hooks/use-analytics.js";

export interface FeatureShowcaseProps {
  initialTab?: string;
  onTabChange?: (tabId: string) => void;
}

/* -------------------------------------------------- */
/* Content                                            */
/* -------------------------------------------------- */

const FEATURE_COPY: Record<string, { title: string; description: string }> = {
  customers: {
    title: "Know your customers.",
    description: "Find customer details, previous pledges and outstanding balances in one place.",
  },
  tickets: {
    title: "Every pledge, accounted for.",
    description:
      "Keep pledged items, loan amounts and agreed terms together in a single pawn ticket.",
  },
  payments: {
    title: "Every payment, made clear.",
    description:
      "See what has been repaid, what went towards interest and how much is still outstanding.",
  },
  inventory: {
    title: "Know what you're holding.",
    description:
      "Find pledged jewellery, storage locations and item records without searching through registers.",
  },
  reminders: {
    title: "Stay ahead of payment dates.",
    description: "Keep track of upcoming dues and organize timely reminders for your customers.",
  },
  team: {
    title: "Let your team work together.",
    description:
      "Give employees access to the tasks they handle, while keeping your business in your control.",
  },
  reports: {
    title: "See how your business is doing.",
    description:
      "Understand your collections, lending activity and daily cash movement at a glance.",
  },
};

/* -------------------------------------------------- */
/* Shared preview components                          */
/* -------------------------------------------------- */

function PreviewHeader({
  title,
  subtitle,
  reference,
}: {
  title: string;
  subtitle?: string;
  reference?: string;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h4 className="font-heading text-lg font-semibold tracking-tight text-[#20211F]">
          {title}
        </h4>

        {subtitle && <p className="mt-1 text-sm text-[#696D68]">{subtitle}</p>}
      </div>

      {reference && <span className="text-xs font-medium text-[#696D68]">{reference}</span>}
    </div>
  );
}

function PreviewMetric({
  label,
  value,
  emphasis = false,
}: {
  label: string;
  value: React.ReactNode;
  emphasis?: boolean;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-sm text-[#696D68]">{label}</dt>

      <dd
        className={`font-heading mt-2 text-2xl font-semibold tabular-nums tracking-tight sm:text-3xl ${
          emphasis ? "text-[#365D49]" : "text-[#20211F]"
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

function DetailRow({
  label,
  value,
  emphasis = false,
}: {
  label: string;
  value: string;
  emphasis?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 py-3">
      <dt className="text-sm text-[#696D68]">{label}</dt>

      <dd
        className={`text-right text-sm font-medium tabular-nums ${
          emphasis ? "text-[#365D49]" : "text-[#20211F]"
        }`}
      >
        {value}
      </dd>
    </div>
  );
}

function PreviewDivider() {
  return <div className="h-px bg-[#E4E4DF]" aria-hidden="true" />;
}

/* -------------------------------------------------- */
/* Customer preview                                   */
/* -------------------------------------------------- */

function CustomerPreview() {
  return (
    <div className="space-y-7">
      <PreviewHeader title="Anandhi Ramanathan" subtitle="Customer details" reference="#C-1042" />

      <dl className="grid grid-cols-2 gap-6">
        <PreviewMetric label="Active pledges" value="1" />

        <PreviewMetric label="Outstanding principal" value={<AnimatedCurrency amount={25000} />} />
      </dl>

      <PreviewDivider />

      <div>
        <p className="mb-3 text-sm font-medium text-[#20211F]">Current pawn ticket</p>

        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-[#20211F]">22K Gold Chain</p>

            <p className="mt-1 text-xs text-[#696D68]">PN-1042 · 24.5g</p>
          </div>

          <span className="text-sm font-medium text-[#365D49]">Active</span>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------- */
/* Pawn ticket preview                                */
/* -------------------------------------------------- */

function PawnPreview() {
  return (
    <div className="space-y-7">
      <PreviewHeader title="Pawn ticket" subtitle="Anandhi Ramanathan" reference="PN-1042" />

      <div>
        <p className="text-sm text-[#696D68]">Principal amount</p>

        <p className="font-heading mt-2 text-4xl font-semibold tabular-nums tracking-tight text-[#20211F]">
          ₹25,000
        </p>
      </div>

      <PreviewDivider />

      <dl className="divide-y divide-[#E4E4DF]">
        <DetailRow label="Pledged item" value="22K Gold Chain" />

        <DetailRow label="Gross weight" value="24.5g" />

        <DetailRow label="Interest rate" value="2% per month" />

        <DetailRow label="Storage" value="Safe Box A-14" />
      </dl>
    </div>
  );
}

/* -------------------------------------------------- */
/* Payment preview                                    */
/* -------------------------------------------------- */

function PaymentPreview() {
  return (
    <div className="space-y-7">
      <PreviewHeader title="Payment details" subtitle="Anandhi Ramanathan" reference="REC-8841" />

      <div>
        <p className="text-sm text-[#696D68]">Payment received</p>

        <p className="font-heading mt-2 text-4xl font-semibold tabular-nums tracking-tight text-[#365D49]">
          ₹6,250
        </p>
      </div>

      <dl>
        <DetailRow label="Interest paid" value="₹1,250" />

        <DetailRow label="Principal repaid" value="₹5,000" />
      </dl>

      <PreviewDivider />

      <dl>
        <DetailRow label="Remaining principal" value="₹20,000" emphasis />
      </dl>
    </div>
  );
}

/* -------------------------------------------------- */
/* Inventory preview                                  */
/* -------------------------------------------------- */

const INVENTORY_ITEMS = [
  {
    name: "Gold chain",
    ticket: "PN-1042",
    weight: "24.5g",
    storage: "A-14",
  },
  {
    name: "Gold bangles",
    ticket: "PN-1041",
    weight: "42g",
    storage: "B-02",
  },
];

function InventoryPreview() {
  return (
    <div className="space-y-7">
      <PreviewHeader title="Pledged items" subtitle="Physical collateral register" />

      <div className="overflow-x-auto">
        <table className="w-full min-w-[340px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[#E4E4DF] text-xs text-[#696D68]">
              <th scope="col" className="pb-3 pr-4 font-medium">
                Item
              </th>
              <th scope="col" className="pb-3 pr-4 font-medium">
                Weight
              </th>
              <th scope="col" className="pb-3 font-medium">
                Storage
              </th>
            </tr>
          </thead>

          <tbody>
            {INVENTORY_ITEMS.map((item) => (
              <tr key={item.ticket} className="border-b border-[#E4E4DF] last:border-0">
                <td className="py-4 pr-4">
                  <p className="font-medium text-[#20211F]">{item.name}</p>

                  <p className="mt-1 text-xs text-[#696D68]">{item.ticket}</p>
                </td>

                <td className="py-4 pr-4 tabular-nums text-[#20211F]">{item.weight}</td>

                <td className="py-4 text-[#696D68]">{item.storage}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="text-sm text-[#696D68]">Every item linked to its pawn ticket.</p>
    </div>
  );
}

/* -------------------------------------------------- */
/* Reminder preview                                   */
/* -------------------------------------------------- */

function ReminderPreview() {
  return (
    <div className="space-y-7">
      <PreviewHeader title="Payment reminders" subtitle="Upcoming customer dues" />

      <div>
        <p className="font-heading text-4xl font-semibold tabular-nums tracking-tight text-[#20211F]">
          3
        </p>

        <p className="mt-2 text-sm text-[#696D68]">Reminders due today</p>
      </div>

      <PreviewDivider />

      <div>
        <div className="mb-3 flex items-center justify-between gap-3">
          <p className="text-sm font-medium text-[#20211F]">Anandhi Ramanathan</p>

          <span className="text-xs text-[#696D68]">PN-1042</span>
        </div>

        <p className="rounded-r-md border-l-2 border-[#52765F] bg-[#FAF9F6] py-3 pl-4 pr-3 text-sm leading-relaxed text-[#696D68]">
          Hello Anandhi, a friendly reminder that your interest payment of ₹1,250 is due. Thank you.
        </p>

        <p className="mt-3 text-xs text-[#696D68]">Example reminder message</p>
      </div>
    </div>
  );
}

/* -------------------------------------------------- */
/* Team preview                                       */
/* -------------------------------------------------- */

const TEAM_MEMBERS = [
  {
    name: "R. Sundaram",
    initials: "RS",
    role: "Owner",
    access: "Full access",
  },
  {
    name: "K. Murugan",
    initials: "KM",
    role: "Cashier",
    access: "Pawns and payments",
  },
];

function TeamPreview() {
  return (
    <div className="space-y-7">
      <PreviewHeader title="Your team" subtitle="People and their access" />

      <div className="divide-y divide-[#E4E4DF]">
        {TEAM_MEMBERS.map((member) => (
          <div key={member.name} className="flex flex-wrap items-center gap-4 py-5">
            <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#EAF0E8] text-xs font-medium text-[#365D49]">
              {member.initials}
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-sm font-medium text-[#20211F]">{member.name}</p>

              <p className="mt-1 text-xs text-[#696D68]">{member.access}</p>
            </div>

            <span className="text-sm text-[#696D68]">{member.role}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* -------------------------------------------------- */
/* Reports preview                                    */
/* -------------------------------------------------- */

function ReportsPreview() {
  return (
    <div className="space-y-7">
      <PreviewHeader title="Daily summary" subtitle="20 November 2026" />

      <dl className="grid grid-cols-2 gap-6">
        <PreviewMetric label="Collections" value={<AnimatedCurrency amount={34500} />} emphasis />

        <PreviewMetric label="Amount lent" value={<AnimatedCurrency amount={25000} />} />
      </dl>

      {/* Simple proportional comparison */}
      <div className="space-y-4">
        <div>
          <p className="mb-2 text-xs text-[#696D68]">Collections</p>

          <div className="h-2.5 w-full rounded-sm bg-[#EAF0E8]">
            <div className="h-full w-full rounded-sm bg-[#52765F]" />
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs text-[#696D68]">Amount lent</p>

          <div className="h-2.5 w-full rounded-sm bg-[#E4E4DF]">
            <div className="h-full w-[72.46%] rounded-sm bg-[#A4ACA3]" />
          </div>
        </div>
      </div>

      <PreviewDivider />

      <dl>
        <DetailRow label="Net cash movement" value="+₹9,500" emphasis />
      </dl>
    </div>
  );
}

/* -------------------------------------------------- */
/* Preview registry                                   */
/* -------------------------------------------------- */

const FEATURE_PREVIEWS: Record<string, React.ComponentType> = {
  customers: CustomerPreview,
  tickets: PawnPreview,
  payments: PaymentPreview,
  inventory: InventoryPreview,
  reminders: ReminderPreview,
  team: TeamPreview,
  reports: ReportsPreview,
};

/* -------------------------------------------------- */
/* Main feature showcase                              */
/* -------------------------------------------------- */

export function FeatureShowcase({ initialTab = "customers", onTabChange }: FeatureShowcaseProps) {
  const [activeTabId, setActiveTabId] = React.useState(initialTab);

  const { track } = useAnalytics();
  const shouldReduceMotion = useReducedMotion();

  const tabRefs = React.useRef<Record<string, HTMLButtonElement | null>>({});

  React.useEffect(() => {
    setActiveTabId(initialTab);
  }, [initialTab]);

  const currentFeature =
    FEATURE_CAPABILITIES.find((feature) => feature.id === activeTabId) ?? FEATURE_CAPABILITIES[0];

  if (!currentFeature) return null;

  const copy = FEATURE_COPY[currentFeature.id] ?? {
    title: currentFeature.tagline,
    description: currentFeature.description,
  };

  const CurrentPreview = FEATURE_PREVIEWS[currentFeature.id];

  function handleTabChange(tabId: string) {
    if (tabId === currentFeature?.id) return;

    setActiveTabId(tabId);
    onTabChange?.(tabId);

    track({
      type: "feature_tab_selected",
      tabId,
    });
  }

  function handleTabKeyDown(event: React.KeyboardEvent<HTMLButtonElement>, index: number) {
    const total = FEATURE_CAPABILITIES.length;
    let nextIndex = index;

    switch (event.key) {
      case "ArrowRight":
        nextIndex = (index + 1) % total;
        break;

      case "ArrowLeft":
        nextIndex = (index - 1 + total) % total;
        break;

      case "Home":
        nextIndex = 0;
        break;

      case "End":
        nextIndex = total - 1;
        break;

      default:
        return;
    }

    event.preventDefault();

    const nextTab = FEATURE_CAPABILITIES[nextIndex];

    if (nextTab) {
      handleTabChange(nextTab.id);
      tabRefs.current[nextTab.id]?.focus();
    }
  }

  return (
    <section id="capabilities" className="bg-white py-20 sm:py-24 lg:py-32">
      <SectionContainer>
        <SectionHeading
          title="Everything your shop needs."
          description="The tools you need for your everyday business."
        />

        {/* Open navigation — no enclosing card */}
        <div className="mb-12 overflow-x-auto lg:mb-16">
          <div
            role="tablist"
            aria-label="Product capabilities"
            className="mx-auto flex w-max min-w-full items-center justify-center gap-6 border-b border-[#E4E4DF] sm:gap-9"
          >
            {FEATURE_CAPABILITIES.map((tab, index) => {
              const isActive = currentFeature.id === tab.id;

              return (
                <button
                  key={tab.id}
                  ref={(element) => {
                    tabRefs.current[tab.id] = element;
                  }}
                  type="button"
                  role="tab"
                  id={`tab-${tab.id}`}
                  aria-controls={`tabpanel-${tab.id}`}
                  aria-selected={isActive}
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => handleTabChange(tab.id)}
                  onKeyDown={(event) => handleTabKeyDown(event, index)}
                  className={`relative shrink-0 whitespace-nowrap px-1 pb-4 text-sm transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#52765F] ${
                    isActive
                      ? "font-semibold text-[#20211F]"
                      : "font-medium text-[#696D68] hover:text-[#20211F]"
                  }`}
                >
                  {tab.label}

                  {isActive && (
                    <motion.span
                      layoutId={shouldReduceMotion ? undefined : "feature-tab-underline"}
                      className="absolute inset-x-0 bottom-0 h-0.5 bg-[#365D49]"
                      transition={{
                        duration: shouldReduceMotion ? 0 : 0.3,
                        ease: [0.16, 1, 0.3, 1],
                      }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Content panels */}
        {FEATURE_CAPABILITIES.map((feature) => {
          const isActive = feature.id === currentFeature.id;

          return (
            <div
              key={feature.id}
              role="tabpanel"
              id={`tabpanel-${feature.id}`}
              aria-labelledby={`tab-${feature.id}`}
              hidden={!isActive}
              tabIndex={0}
            >
              {isActive && (
                <motion.div
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{
                    duration: shouldReduceMotion ? 0 : 0.35,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="grid items-center gap-10 lg:min-h-[400px] lg:grid-cols-12 lg:gap-20"
                >
                  {/* Minimal editorial copy */}
                  <div className="lg:col-span-5">
                    <h3 className="font-heading max-w-md text-3xl font-semibold leading-tight tracking-tight text-[#20211F] sm:text-4xl lg:text-[42px]">
                      {copy.title}
                    </h3>

                    <p className="mt-5 max-w-sm text-base leading-relaxed text-[#696D68]">
                      {copy.description}
                    </p>
                  </div>

                  {/* Single interface surface */}
                  <div className="min-w-0 lg:col-span-7">
                    <div className="flex min-h-[350px] flex-col justify-center rounded-xl border border-[#E4E4DF] bg-[#FAF9F6] p-6 sm:min-h-[400px] sm:p-9">
                      {CurrentPreview ? (
                        <CurrentPreview />
                      ) : (
                        <p className="text-sm text-[#696D68]">Preview coming soon.</p>
                      )}
                    </div>

                    <p className="mt-3 text-right text-xs text-[#696D68]">Sample data</p>
                  </div>
                </motion.div>
              )}
            </div>
          );
        })}
      </SectionContainer>
    </section>
  );
}
