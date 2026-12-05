import { Check, Search } from "lucide-react";
import * as React from "react";

import {
  CASH_FLOW_7D,
  DEMO_TEAM,
  formatDate,
  formatINR,
  INITIAL_REMINDERS,
  INITIAL_TICKETS,
} from "../data/demo-data.js";
import { Card, Chip, FOCUS_RING, Reveal, Section, SectionHeading } from "./primitives.js";

/* Mini Live Module 1: Customers lookup */
function CustomersLiveModule() {
  const [query, setQuery] = React.useState("");
  const rows = INITIAL_TICKETS.slice(0, 4).filter(
    (t) => t.customerName.toLowerCase().includes(query.toLowerCase()) || t.phone.includes(query),
  );

  return (
    <Card className="p-5">
      <div className="relative mb-3">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#696D68]" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Filter borrowers by name or phone..."
          aria-label="Filter borrowers"
          className={`h-9 w-full rounded-lg border border-[#E4E4DF] bg-[#FAF9F6] pl-9 pr-3 text-[14px] text-[#20211F] placeholder:text-[#696D68] ${FOCUS_RING}`}
        />
      </div>
      <div className="divide-y divide-[#E4E4DF]">
        {rows.map((t) => (
          <div key={t.id} className="flex items-center justify-between py-2.5 text-[14px]">
            <div>
              <p className="font-medium text-[#20211F]">{t.customerName}</p>
              <p className="text-[12px] text-[#696D68]">{t.phone}</p>
            </div>
            <Chip tone="green">KYC verified</Chip>
          </div>
        ))}
      </div>
    </Card>
  );
}

/* Mini Live Module 2: Pawn ticket rate & weight calculator */
function PawnTicketLiveModule() {
  const [netWeight, setNetWeight] = React.useState(24);
  const [ratePct, setRatePct] = React.useState(1.5);
  const principal = netWeight * 5500;
  const monthlyInterest = Math.round((principal * ratePct) / 100);

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between border-b border-[#E4E4DF] pb-3">
        <span className="font-mono text-[12px] font-semibold text-[#365D49]">PN-1043 (Draft)</span>
        <span className="text-[12px] text-[#696D68]">22K Gold</span>
      </div>
      <div className="mt-4 space-y-3">
        <div>
          <div className="flex justify-between text-[14px]">
            <label htmlFor="weight-range" className="text-[#696D68]">
              Net gold weight
            </label>
            <span className="font-semibold tabular-nums text-[#20211F]">{netWeight}g</span>
          </div>
          <input
            id="weight-range"
            type="range"
            min={5}
            max={60}
            value={netWeight}
            onChange={(e) => setNetWeight(Number(e.target.value))}
            className="mt-1.5 w-full accent-[#365D49]"
          />
        </div>

        <div className="flex items-center justify-between text-[14px]">
          <span className="text-[#696D68]">Monthly rate</span>
          <div className="flex gap-1.5">
            {[1.25, 1.5, 2.0].map((r) => (
              <button
                key={r}
                type="button"
                aria-pressed={ratePct === r}
                onClick={() => setRatePct(r)}
                className={`rounded-lg border px-2.5 py-1 text-[12px] font-medium ${
                  ratePct === r
                    ? "border-[#365D49] bg-[#EAF0E8] text-[#365D49]"
                    : "border-[#E4E4DF] text-[#696D68]"
                } ${FOCUS_RING}`}
              >
                {r}%
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 pt-2">
          <div className="rounded-xl border border-[#E4E4DF] bg-[#FAF9F6] p-3">
            <p className="text-[12px] text-[#696D68]">Sanctioned loan</p>
            <p className="mt-1 text-[18px] font-semibold tabular-nums text-[#20211F]">
              {formatINR(principal)}
            </p>
          </div>
          <div className="rounded-xl border border-[#E4E4DF] bg-[#FAF9F6] p-3">
            <p className="text-[12px] text-[#696D68]">Monthly interest</p>
            <p className="mt-1 text-[18px] font-semibold tabular-nums text-[#365D49]">
              {formatINR(monthlyInterest)}
            </p>
          </div>
        </div>
      </div>
    </Card>
  );
}

/* Mini Live Module 3: Inventory / Vault slot inspector */
function InventoryLiveModule() {
  const slots = INITIAL_TICKETS.slice(0, 6);
  const [selectedId, setSelectedId] = React.useState(slots[0]?.id ?? "");
  const active = slots.find((s) => s.id === selectedId) ?? slots[0];
  if (!active) return null;

  return (
    <Card className="p-5">
      <div className="grid grid-cols-3 gap-2">
        {slots.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={selectedId === s.id}
            onClick={() => setSelectedId(s.id)}
            className={`rounded-xl border p-3 text-left transition-colors ${
              selectedId === s.id
                ? "border-[#365D49] bg-[#EAF0E8]/60"
                : "border-[#E4E4DF] bg-[#FAF9F6] hover:border-[#C9CAC3]"
            } ${FOCUS_RING}`}
          >
            <p className="font-mono text-[12px] font-semibold text-[#20211F]">{s.vaultSlot}</p>
            <p className="mt-0.5 text-[12px] tabular-nums text-[#696D68]">{s.netWeight}g</p>
          </button>
        ))}
      </div>
      <div className="mt-3 rounded-xl border border-[#E4E4DF] bg-[#FAF9F6] p-3 text-[14px]">
        <p className="font-medium text-[#20211F]">{active.pledgedItem}</p>
        <p className="mt-0.5 text-[12px] text-[#696D68]">
          Ticket <span className="font-mono text-[#365D49]">{active.ticketNumber}</span> · Gross{" "}
          {active.grossWeight}g · Net {active.netWeight}g
        </p>
      </div>
    </Card>
  );
}

/* Mini Live Module 4: Reminders toggle */
function RemindersLiveModule() {
  const [sentIds, setSentIds] = React.useState<Record<string, boolean>>({});
  const items = INITIAL_REMINDERS.slice(0, 3);

  return (
    <Card className="divide-y divide-[#E4E4DF] p-5">
      {items.map((r) => {
        const sent = Boolean(sentIds[r.id]);
        return (
          <div key={r.id} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
            <div>
              <p className="text-[14px] font-medium text-[#20211F]">{r.customerName}</p>
              <p className="text-[12px] text-[#696D68]">
                {formatDate(r.dueDate)} · {formatINR(r.interestDue)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setSentIds((prev) => ({ ...prev, [r.id]: true }))}
              disabled={sent}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-[12px] font-medium ${
                sent ? "bg-[#EAF0E8] text-[#365D49]" : "bg-[#242824] text-white"
              } ${FOCUS_RING}`}
            >
              {sent && <Check className="h-3.5 w-3.5" />}
              {sent ? "Sent" : "Send notice"}
            </button>
          </div>
        );
      })}
    </Card>
  );
}

/* Mini Live Module 5: Team & roles switcher */
function TeamLiveModule() {
  const [roleFilter, setRoleFilter] = React.useState<"All" | "Owner" | "Manager" | "Counter Staff">(
    "All",
  );
  const filtered = DEMO_TEAM.filter((m) => roleFilter === "All" || m.role === roleFilter);

  return (
    <Card className="p-5">
      <div className="mb-3 flex flex-wrap gap-1.5">
        {(["All", "Owner", "Manager", "Counter Staff"] as const).map((r) => (
          <button
            key={r}
            type="button"
            aria-pressed={roleFilter === r}
            onClick={() => setRoleFilter(r)}
            className={`rounded-lg border px-2.5 py-1 text-[12px] font-medium ${
              roleFilter === r
                ? "border-[#365D49] bg-[#EAF0E8] text-[#365D49]"
                : "border-[#E4E4DF] text-[#696D68]"
            } ${FOCUS_RING}`}
          >
            {r}
          </button>
        ))}
      </div>
      <div className="divide-y divide-[#E4E4DF]">
        {filtered.map((m) => (
          <div key={m.id} className="flex items-center justify-between py-2.5 text-[14px]">
            <div>
              <p className="font-medium text-[#20211F]">{m.name}</p>
              <p className="text-[12px] text-[#696D68]">{m.permissions}</p>
            </div>
            <Chip tone={m.role === "Owner" ? "green" : "neutral"}>{m.role}</Chip>
          </div>
        ))}
      </div>
    </Card>
  );
}

/* Mini Live Module 6: Reports day-end bar summary */
function ReportsLiveModule() {
  const maxCollected = Math.max(...CASH_FLOW_7D.map((d) => d.collected));
  const totalWeek = CASH_FLOW_7D.reduce((sum, d) => sum + d.collected, 0);

  return (
    <Card className="p-5">
      <div className="flex items-baseline justify-between border-b border-[#E4E4DF] pb-3">
        <div>
          <p className="text-[12px] text-[#696D68]">7-day collections</p>
          <p className="text-[24px] font-semibold tabular-nums text-[#20211F]">
            {formatINR(totalWeek)}
          </p>
        </div>
        <Chip tone="green">Tally balanced</Chip>
      </div>
      <div className="mt-4 flex h-[96px] items-end gap-2">
        {CASH_FLOW_7D.map((d) => (
          <div key={d.label} className="flex flex-1 flex-col items-center gap-1.5">
            <div
              className="w-full rounded-t bg-[#365D49]"
              style={{ height: `${Math.round((d.collected / maxCollected) * 72)}px` }}
              title={`${d.label}: ${formatINR(d.collected)}`}
            />
            <span className="text-[12px] text-[#696D68]">{d.label.split(" ")[0]}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

const FEATURE_ROWS = [
  {
    eyebrow: "Customers",
    title: "Verified borrower records at the counter",
    description:
      "Search phone numbers, KYC status, and active pledges in one lookup without flipping through paper ledgers.",
    component: CustomersLiveModule,
  },
  {
    eyebrow: "Pawn tickets",
    title: "Gross and net weights on every ticket",
    description:
      "Calculate sanctioned principal and monthly interest directly from gold weight and agreed rate.",
    component: PawnTicketLiveModule,
  },
  {
    eyebrow: "Inventory & vault",
    title: "Know which safe box holds every ornament",
    description: "Map every pledged packet to a numbered locker slot so release day takes seconds.",
    component: InventoryLiveModule,
  },
  {
    eyebrow: "Reminders",
    title: "Polite due-date notices before accounts age",
    description:
      "Review upcoming interest dues by date and send clear WhatsApp-ready reminders from one queue.",
    component: RemindersLiveModule,
  },
  {
    eyebrow: "Team & roles",
    title: "Separate owner controls from counter staff",
    description:
      "Assign counter clerks to issue tickets and collect interest while reserving rate overrides for owners.",
    component: TeamLiveModule,
  },
  {
    eyebrow: "Reports",
    title: "Day-end cash register without manual totals",
    description:
      "Close every evening with exact principal disbursed, interest collected, and UPI versus cash splits.",
    component: ReportsLiveModule,
  },
];

export function FeatureSections() {
  return (
    <Section id="capabilities" className="border-t border-[#E4E4DF]">
      <Reveal>
        <SectionHeading
          eyebrow="Capabilities"
          title="Built for the daily rhythm of a pawn counter."
          description="Six focused tools that replace loose notebooks, spreadsheets, and end-of-day guesswork."
        />
      </Reveal>

      <div className="mt-16 space-y-20">
        {FEATURE_ROWS.map((row, idx) => {
          const Module = row.component;
          const reverse = idx % 2 === 1;
          return (
            <Reveal key={row.eyebrow} delay={0.04}>
              <div className="grid items-center gap-10 lg:grid-cols-12">
                <div className={`lg:col-span-5 ${reverse ? "lg:order-2" : ""}`}>
                  <span className="text-[12px] font-semibold uppercase tracking-[0.08em] text-[#365D49]">
                    {row.eyebrow}
                  </span>
                  <h3 className="font-heading mt-2 text-[24px] font-semibold leading-[1.2] tracking-[-0.02em] text-[#20211F] sm:text-[32px]">
                    {row.title}
                  </h3>
                  <p className="mt-3 text-[16px] leading-[1.65] text-[#696D68]">
                    {row.description}
                  </p>
                </div>
                <div className={`lg:col-span-7 ${reverse ? "lg:order-1" : ""}`}>
                  <Module />
                </div>
              </div>
            </Reveal>
          );
        })}
      </div>
    </Section>
  );
}
