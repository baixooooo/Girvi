import {
  Bell,
  CalendarDays,
  ChevronDown,
  ClipboardList,
  CreditCard,
  FileText,
  History,
  LayoutDashboard,
  Package,
  Search,
  Settings,
  Store,
  Users,
  UsersRound,
} from "lucide-react";
import { useInView, useReducedMotion } from "motion/react";
import * as React from "react";
import {
  Area,
  Bar,
  CartesianGrid,
  ComposedChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { AnimatedCurrency } from "../../../components/shared/animated-currency.js";
import { AnimatedNumber } from "../../../components/shared/animated-number.js";
import { CurrencyAmount } from "../../../components/shared/currency-amount.js";
import { Reveal } from "../../../components/shared/reveal.js";
import { SectionContainer } from "../../../components/shared/section-container.js";
import { SectionHeading } from "../../../components/shared/section-heading.js";
import { DEMO_TICKETS } from "../data/demo-data.js";

const CASH_FLOW = [
  { day: "14 Nov", collections: 24000, disbursements: 35000 },
  { day: "15 Nov", collections: 38000, disbursements: 20000 },
  { day: "16 Nov", collections: 18000, disbursements: 15000 },
  { day: "17 Nov", collections: 42000, disbursements: 50000 },
  { day: "18 Nov", collections: 31000, disbursements: 25000 },
  { day: "19 Nov", collections: 49000, disbursements: 30000 },
  { day: "20 Nov", collections: 34500, disbursements: 25000 },
];

// Independent fictional item counts, not an estimate of collateral value or weight.
const ITEMS = [
  { label: "Gold", count: 117, color: "#52765F" },
  { label: "Silver", count: 24, color: "#ADC6D9" },
  { label: "Other", count: 9, color: "#D4AC65" },
];
const ITEM_COUNT = ITEMS.reduce((sum, item) => sum + item.count, 0);
const REMINDERS = [
  { name: "Anandhi Ramanathan", ticket: "PN-1042", amount: 1250 },
  { name: "Ramesh Kumar Patel", ticket: "PN-1041", amount: 960 },
  { name: "Rajesh Verma", ticket: "PN-1039", amount: 370 },
];
const NAVIGATION = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Customers", icon: Users },
  { label: "Pawn tickets", icon: ClipboardList },
  { label: "Payments", icon: CreditCard },
  { label: "Inventory", icon: Package },
  { label: "Reminders", icon: Bell },
  { label: "Reports", icon: FileText },
  { label: "Team", icon: UsersRound },
  { label: "Audit", icon: History },
  { label: "Settings", icon: Settings },
];
const PANEL = "min-w-0 rounded-lg border border-[#E4E4DF] bg-white p-4 sm:p-5";

function Metric({
  label,
  amount,
  count,
  accent = false,
}: {
  label: string;
  amount?: number;
  count?: number;
  accent?: boolean;
}) {
  return (
    <div className="min-w-0 px-4 py-4 sm:px-5">
      <dt className="text-xs leading-relaxed text-[#696D68]">{label}</dt>
      <dd
        className={`font-heading mt-2 text-xl font-semibold tabular-nums tracking-tight xl:text-2xl ${accent ? "text-[#365D49]" : "text-[#20211F]"}`}
      >
        {amount !== undefined ? (
          <AnimatedCurrency amount={amount} />
        ) : count !== undefined ? (
          <AnimatedNumber value={count} />
        ) : null}
      </dd>
    </div>
  );
}

function CashFlow() {
  const gradientId = React.useId();
  const [period, setPeriod] = React.useState<"3" | "7">("7");
  const data = period === "3" ? CASH_FLOW.slice(-3) : CASH_FLOW;
  const sectionRef = React.useRef<HTMLElement>(null);
  const isInView = useInView(sectionRef, { once: true, margin: "-20px" });
  const shouldReduceMotion = useReducedMotion();

  return (
    <section ref={sectionRef} className={PANEL} aria-label="Sample cash flow">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h4 className="text-sm font-semibold text-[#20211F]">Cash flow</h4>
        <label className="text-xs text-[#696D68]">
          <span className="sr-only">Chart period</span>
          <select
            value={period}
            onChange={(event) => setPeriod(event.target.value === "3" ? "3" : "7")}
            className="rounded-md border border-[#E4E4DF] bg-white px-2 py-1 transition-colors hover:border-[#D5D5CF] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#242824]"
          >
            <option value="7">7 days</option>
            <option value="3">3 days</option>
          </select>
        </label>
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-xs text-[#696D68]">
        <span className="flex items-center gap-2">
          <span className="size-2 rounded-full bg-[#52765F]" />
          Collections
        </span>
        <span className="flex items-center gap-2">
          <span className="size-2 rounded-sm bg-[#242824]" />
          Amount lent
        </span>
      </div>
      <div className="mt-4 h-52 min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#52765F" stopOpacity={0.2} />
                <stop offset="100%" stopColor="#52765F" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="#E4E4DF" strokeDasharray="3 3" />
            <XAxis dataKey="day" tickLine={false} axisLine={false} fontSize={11} stroke="#696D68" />
            <YAxis
              width={48}
              tickLine={false}
              axisLine={false}
              fontSize={11}
              stroke="#696D68"
              tickFormatter={(v: number) => `₹${v / 1000}k`}
            />
            <Tooltip
              content={({ active, payload, label }) => {
                if (active && payload && payload.length) {
                  return (
                    <div className="shadow-card rounded-lg border border-[#E4E4DF] bg-white p-2.5 text-xs">
                      <p className="font-semibold text-[#20211F]">{label}</p>
                      <div className="mt-1.5 space-y-1">
                        {payload.map((entry) => (
                          <div
                            key={entry.name}
                            className="flex items-center justify-between gap-4 py-0.5"
                          >
                            <span className="flex items-center gap-1.5 text-[#696D68]">
                              <span
                                className="size-2 rounded-full"
                                style={{ backgroundColor: entry.color }}
                              />
                              {entry.name}:
                            </span>
                            <span className="font-mono font-semibold tabular-nums text-[#20211F]">
                              ₹{Number(entry.value).toLocaleString("en-IN")}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                }
                return null;
              }}
              cursor={{ fill: "rgba(82, 118, 95, 0.05)" }}
            />
            <Bar
              dataKey="disbursements"
              name="Amount lent"
              fill="#242824"
              radius={[3, 3, 0, 0]}
              maxBarSize={18}
              isAnimationActive={!shouldReduceMotion && isInView}
              animationDuration={750}
              animationEasing="ease-out"
            />
            <Area
              type="monotone"
              dataKey="collections"
              name="Collections"
              stroke="#52765F"
              strokeWidth={2}
              fill={`url(#${gradientId})`}
              isAnimationActive={!shouldReduceMotion && isInView}
              animationDuration={850}
              animationEasing="ease-out"
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <details className="mt-2 text-xs text-[#696D68]">
        <summary className="cursor-pointer">Chart data</summary>
        <table className="mt-2 w-full text-left">
          <thead>
            <tr>
              <th>Date</th>
              <th>Collections</th>
              <th>Amount lent</th>
            </tr>
          </thead>
          <tbody>
            {data.map((row) => (
              <tr key={row.day}>
                <td>{row.day}</td>
                <td>
                  <CurrencyAmount amount={row.collections} />
                </td>
                <td>
                  <CurrencyAmount amount={row.disbursements} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

function ItemBreakdown() {
  let offset = 0;
  return (
    <section className={PANEL}>
      <h4 className="text-sm font-semibold text-[#20211F]">Pledged items</h4>
      <div className="relative mx-auto my-5 flex size-36 items-center justify-center">
        <svg viewBox="0 0 120 120" className="absolute inset-0 size-full" aria-hidden="true">
          {ITEMS.map((item) => {
            const length = (item.count / ITEM_COUNT) * 100;
            const start = offset;
            offset += length;
            return (
              <circle
                key={item.label}
                cx="60"
                cy="60"
                r="49"
                fill="none"
                stroke={item.color}
                strokeWidth="12"
                pathLength="100"
                strokeDasharray={`${length} ${100 - length}`}
                strokeDashoffset={-start}
                transform="rotate(-90 60 60)"
              />
            );
          })}
        </svg>
        <div className="text-center">
          <p className="font-heading text-2xl font-semibold tabular-nums">{ITEM_COUNT}</p>
          <p className="text-xs text-[#696D68]">Items held</p>
        </div>
      </div>
      <div className="space-y-2 text-xs">
        {ITEMS.map((item) => (
          <div key={item.label} className="flex items-center justify-between gap-3">
            <span className="flex items-center gap-2 text-[#696D68]">
              <span className="size-2 rounded-full" style={{ backgroundColor: item.color }} />
              {item.label}
            </span>
            <span className="font-medium tabular-nums text-[#20211F]">{item.count}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function RecentTickets({ query }: { query: string }) {
  const normalized = query.trim().toLowerCase();
  const tickets = DEMO_TICKETS.filter((ticket) =>
    `${ticket.ticketNumber} ${ticket.customerName} ${ticket.pledgedItem}`
      .toLowerCase()
      .includes(normalized),
  ).slice(0, 4);
  return (
    <section className={PANEL}>
      <h4 className="mb-4 text-sm font-semibold text-[#20211F]">Recent pawn tickets</h4>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[350px] text-left text-xs">
          <thead>
            <tr className="border-b border-[#E4E4DF] text-[#696D68]">
              {["Ticket", "Customer", "Principal", "Status"].map((label) => (
                <th key={label} scope="col" className="pb-3 pr-3 font-medium">
                  {label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E4E4DF]">
            {tickets.map((ticket) => (
              <tr key={ticket.ticketNumber}>
                <td className="whitespace-nowrap py-3 pr-3 font-medium">{ticket.ticketNumber}</td>
                <td className="py-3 pr-3">{ticket.customerName}</td>
                <td className="whitespace-nowrap py-3 pr-3 tabular-nums">
                  <CurrencyAmount amount={ticket.principalAmount} />
                </td>
                <td className="py-3 text-[#696D68]">{ticket.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {tickets.length === 0 && (
        <p className="py-5 text-sm text-[#696D68]">No matching sample tickets.</p>
      )}
    </section>
  );
}

function UpcomingReminders() {
  return (
    <section className={PANEL}>
      <h4 className="text-sm font-semibold text-[#20211F]">Today's reminders</h4>
      <div className="mt-2 divide-y divide-[#E4E4DF]">
        {REMINDERS.map((item) => (
          <div key={item.ticket} className="flex items-center justify-between gap-3 py-3 text-xs">
            <div className="min-w-0">
              <p className="font-medium text-[#20211F]">{item.name}</p>
              <p className="mt-1 text-[#696D68]">{item.ticket}</p>
            </div>
            <span className="shrink-0 tabular-nums text-[#365D49]">
              <CurrencyAmount amount={item.amount} />
            </span>
          </div>
        ))}
      </div>
    </section>
  );
}

export function ProductPreview() {
  const [query, setQuery] = React.useState("");
  return (
    <section id="product-demo" className="bg-white py-16 sm:py-24 lg:py-28">
      <SectionContainer wide>
        <SectionHeading
          title="Your entire business, in one place."
          description="See your pledges, payments and daily collections at a glance."
        />
        <Reveal>
          <div className="overflow-hidden rounded-xl border border-[#E4E4DF] bg-[#FAF9F6] text-[#20211F]">
            <div
              role="region"
              aria-label="Sample dashboard header"
              className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E4E4DF] bg-white px-4 py-3 sm:px-6"
            >
              <span className="font-heading text-xl font-semibold tracking-tight">girvii.</span>
              <div className="flex min-w-0 flex-wrap items-center gap-4">
                <label className="flex min-w-0 items-center gap-2 text-[#696D68]">
                  <Search className="size-4 shrink-0" aria-hidden="true" />
                  <span className="sr-only">Search sample tickets</span>
                  <input
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search tickets..."
                    className="w-36 min-w-0 bg-transparent py-1 text-xs outline-offset-4 sm:w-48"
                  />
                </label>
                <Bell className="size-4 text-[#696D68]" aria-hidden="true" />
                <span
                  className="flex size-8 items-center justify-center rounded-full bg-[#EAF0E8] text-xs font-medium text-[#365D49]"
                  aria-label="Sample owner R. Sundaram"
                >
                  RS
                </span>
              </div>
            </div>
            <div className="flex">
              <aside
                className="hidden w-48 shrink-0 border-r border-[#E4E4DF] bg-white p-3 lg:block"
                aria-label="Illustrative application navigation"
              >
                <div className="mb-5 flex items-center gap-2 px-2 py-2">
                  <Store className="size-4 shrink-0 text-[#52765F]" aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-semibold">Sri Lakshmi</p>
                    <p className="mt-1 text-xs text-[#696D68]">Main Bazaar</p>
                  </div>
                  <ChevronDown className="size-3 text-[#696D68]" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  {NAVIGATION.map(({ label, icon: Icon }, index) => (
                    <div
                      key={label}
                      className={`flex items-center gap-2.5 rounded-md px-3 py-2.5 text-xs ${index === 0 ? "bg-[#EAF0E8] font-medium text-[#365D49]" : "text-[#696D68]"}`}
                    >
                      <Icon className="size-4 shrink-0" strokeWidth={1.7} aria-hidden="true" />
                      {label}
                    </div>
                  ))}
                </div>
              </aside>
              <div className="min-w-0 flex-1 space-y-5 p-4 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-heading text-xl font-semibold tracking-tight">Overview</h3>
                    <p className="mt-1 text-xs text-[#696D68]">Your shop at a glance.</p>
                  </div>
                  <span className="flex items-center gap-2 text-xs text-[#696D68]">
                    <CalendarDays className="size-4" aria-hidden="true" />
                    November 2026
                  </span>
                </div>
                <dl className="grid grid-cols-2 divide-x divide-[#E4E4DF] rounded-lg border border-[#E4E4DF] bg-white xl:grid-cols-4">
                  <Metric label="Outstanding principal" amount={3840000} />
                  <Metric label="Interest collected (Nov)" amount={92400} accent />
                  <Metric label="Active pawn tickets" count={142} />
                  <Metric label="Today's collections" amount={34500} />
                </dl>
                <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
                  <CashFlow />
                  <ItemBreakdown />
                </div>
                <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
                  <RecentTickets query={query} />
                  <UpcomingReminders />
                </div>
              </div>
            </div>
          </div>
          <p className="mt-3 text-right text-xs text-[#696D68]">Product preview · Fictional data</p>
        </Reveal>
      </SectionContainer>
    </section>
  );
}
