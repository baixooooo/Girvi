import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Bell,
  Building2,
  Check,
  ChevronDown,
  FileText,
  IndianRupee,
  LayoutDashboard,
  PieChart,
  Search,
  Send,
  ShieldCheck,
  Users,
  Vault,
  X,
} from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import * as React from "react";

import { useDemoWorkspace } from "../data/demo-context.js";
import {
  CASH_FLOW_7D,
  CASH_FLOW_30D,
  DEMO_TODAY,
  type DemoTicket,
  deriveTicketBalances,
  formatDate,
  formatINR,
  type ItemCategory,
} from "../data/demo-data.js";
import { GirviiLogo } from "./girvii-logo.js";
import { AnimatedNumber, Chip, FOCUS_RING, MOTION_EASE } from "./primitives.js";

type ShowcaseView =
  | "overview"
  | "customers"
  | "tickets"
  | "payments"
  | "inventory"
  | "reminders"
  | "reports"
  | "team";

const NAV_ITEMS: {
  id: ShowcaseView;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "customers", label: "Customers", icon: Users },
  { id: "tickets", label: "Pawn tickets", icon: FileText },
  { id: "payments", label: "Payments", icon: IndianRupee },
  { id: "inventory", label: "Inventory", icon: Vault },
  { id: "reminders", label: "Reminders", icon: Bell },
  { id: "reports", label: "Reports", icon: PieChart },
  { id: "team", label: "Team", icon: ShieldCheck },
];

const VAULT_CELLS = [
  "A-01",
  "A-02",
  "A-03",
  "A-04",
  "A-09",
  "A-12",
  "B-01",
  "B-02",
  "B-05",
  "B-06",
  "T-01",
  "T-03",
];

function HighlightMatch({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded bg-[var(--workspace-active-nav)] px-0.5 text-[var(--workspace-primary-text)]">
        {text.slice(idx, idx + q.length)}
      </mark>
      {text.slice(idx + q.length)}
    </>
  );
}

function statusTone(status: DemoTicket["status"]) {
  if (status === "Active") return "green" as const;
  if (status === "Due soon") return "amber" as const;
  return "red" as const;
}

/* SVG Cash-Flow Chart: collections line + amount-lent bars + hover tooltip + 7d/30d toggle */
function CashFlowChart() {
  const shouldReduceMotion = useReducedMotion();
  const [range, setRange] = React.useState<"7d" | "30d">("7d");
  const [hoverIdx, setHoverIdx] = React.useState<number | null>(null);

  const data = range === "7d" ? CASH_FLOW_7D : CASH_FLOW_30D;
  const maxVal = Math.max(...data.flatMap((d) => [d.collected, d.lent]), 1);

  const width = 460;
  const height = 180;
  const padX = 28;
  const padTop = 16;
  const padBottom = 26;
  const plotW = width - padX * 2;
  const plotH = height - padTop - padBottom;

  const points = data.map((d, i) => {
    const x = padX + (data.length === 1 ? plotW / 2 : (i / (data.length - 1)) * plotW);
    const barH = (d.lent / maxVal) * plotH;
    const lineY = padTop + plotH - (d.collected / maxVal) * plotH;
    return { ...d, x, barH, barY: padTop + plotH - barH, lineY };
  });

  const linePath = points.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x} ${p.lineY}`).join(" ");

  return (
    <div className="rounded-2xl border border-[var(--workspace-border)] bg-white p-4">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <p className="text-[14px] font-semibold text-[var(--workspace-primary-text)]">
            Cash flow
          </p>
          <p className="text-[12px] text-[var(--workspace-secondary-text)]">
            Collections line vs. amount lent
          </p>
        </div>
        <div className="inline-flex rounded-lg border border-[var(--workspace-border)] bg-[var(--workspace-bg)] p-0.5">
          {(["7d", "30d"] as const).map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={range === r}
              onClick={() => setRange(r)}
              className={`rounded-md px-2.5 py-1 text-[12px] font-medium transition-colors ${
                range === r
                  ? "shadow-subtle bg-white text-[var(--workspace-primary-text)]"
                  : "text-[var(--workspace-secondary-text)] hover:text-[var(--workspace-primary-text)]"
              } ${FOCUS_RING}`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      <div className="relative">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="h-[180px] w-full overflow-visible"
          role="img"
          aria-label={`Cash flow chart for last ${range}`}
        >
          {/* Baseline */}
          <line
            x1={padX}
            y1={padTop + plotH}
            x2={width - padX}
            y2={padTop + plotH}
            stroke="var(--workspace-border)"
            strokeWidth="1"
          />

          {/* Bars (amount lent — workspace disbursed blue #6482B5) */}
          {points.map((p, idx) => (
            <g key={p.label}>
              <rect
                x={p.x - 10}
                y={p.barY}
                width={20}
                height={p.barH}
                rx={4}
                fill={hoverIdx === idx ? "#6482B5" : "#D6E0EE"}
                className="transition-colors duration-150"
              />
              <text
                x={p.x}
                y={height - 6}
                textAnchor="middle"
                className="fill-[var(--workspace-secondary-text)] text-[12px]"
              >
                {p.label}
              </text>
            </g>
          ))}

          {/* Collections line */}
          <motion.path
            key={range}
            d={linePath}
            fill="none"
            stroke="var(--workspace-accent-text)"
            strokeWidth="2.25"
            strokeLinecap="round"
            strokeLinejoin="round"
            initial={shouldReduceMotion ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: shouldReduceMotion ? 0 : 0.45, ease: MOTION_EASE }}
          />

          {/* Interactive hit targets & dots */}
          {points.map((p, idx) => (
            <g
              key={`dot-${p.label}`}
              onMouseEnter={() => setHoverIdx(idx)}
              onMouseLeave={() => setHoverIdx(null)}
              className="cursor-pointer"
            >
              <circle
                cx={p.x}
                cy={p.lineY}
                r={hoverIdx === idx ? 5 : 3.5}
                fill="#FFFFFF"
                stroke="var(--workspace-accent-text)"
                strokeWidth="2"
              />
              <rect x={p.x - 22} y={padTop} width={44} height={plotH + 10} fill="transparent" />
            </g>
          ))}
        </svg>

        {/* Pointer tooltip */}
        {hoverIdx !== null && points[hoverIdx] && (
          <div
            style={{
              boxShadow: "var(--girvii-shadow-float)",
              left: `${Math.min(76, Math.max(8, (points[hoverIdx].x / width) * 100))}%`,
            }}
            className="pointer-events-none absolute top-1 z-10 -translate-x-1/2 rounded-lg border border-[var(--workspace-border)] bg-white px-3 py-2 text-[12px]"
          >
            <p className="font-semibold text-[var(--workspace-primary-text)]">
              {points[hoverIdx].label}
            </p>
            <p className="tabular-nums text-[var(--workspace-accent-text)]">
              Collected: {formatINR(points[hoverIdx].collected)}
            </p>
            <p className="tabular-nums text-[var(--workspace-secondary-text)]">
              Lent: {formatINR(points[hoverIdx].lent)}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

/* SVG Pledged Items Donut */
function PledgedItemsDonut({ counts }: { counts: Record<ItemCategory, number> }) {
  const [hovered, setHovered] = React.useState<ItemCategory | null>(null);
  const total = counts.Gold + counts.Silver + counts.Diamond || 1;

  const segments: { key: ItemCategory; count: number; color: string }[] = [
    { key: "Gold", count: counts.Gold, color: "var(--workspace-accent-text)" },
    { key: "Silver", count: counts.Silver, color: "var(--workspace-chart-disbursed)" },
    { key: "Diamond", count: counts.Diamond, color: "#E7BD69" },
  ];

  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  let cumulative = 0;

  return (
    <div className="flex flex-col justify-between rounded-2xl border border-[var(--workspace-border)] bg-white p-4">
      <div>
        <p className="text-[14px] font-semibold text-[var(--workspace-primary-text)]">
          Pledged items
        </p>
        <p className="text-[12px] text-[var(--workspace-secondary-text)]">Active collateral mix</p>
      </div>

      <div className="my-3 flex items-center justify-center">
        <div className="relative h-[132px] w-[132px]">
          <svg
            viewBox="0 0 132 132"
            className="h-full w-full -rotate-90"
            role="img"
            aria-label="Pledged items breakdown"
          >
            {segments.map((seg) => {
              const frac = seg.count / total;
              const dash = frac * circumference;
              const offset = -cumulative * circumference;
              cumulative += frac;
              const isActive = hovered === seg.key;

              return (
                <circle
                  key={seg.key}
                  cx="66"
                  cy="66"
                  r={radius}
                  fill="none"
                  stroke={seg.color}
                  strokeWidth={isActive ? 16 : 13}
                  strokeDasharray={`${dash} ${circumference}`}
                  strokeDashoffset={offset}
                  onMouseEnter={() => setHovered(seg.key)}
                  onMouseLeave={() => setHovered(null)}
                  className="cursor-pointer transition-all duration-150"
                />
              );
            })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-[24px] font-semibold tabular-nums leading-none text-[var(--workspace-primary-text)]">
              {hovered ? counts[hovered] : total}
            </span>
            <span className="mt-1 text-[12px] text-[var(--workspace-secondary-text)]">
              {hovered ?? "Total"}
            </span>
          </div>
        </div>
      </div>

      <div className="space-y-1.5">
        {segments.map((seg) => (
          <div
            key={seg.key}
            onMouseEnter={() => setHovered(seg.key)}
            onMouseLeave={() => setHovered(null)}
            className={`flex cursor-pointer items-center justify-between rounded-lg px-2 py-1 text-[12px] transition-colors ${
              hovered === seg.key ? "bg-[var(--workspace-bg)]" : ""
            }`}
          >
            <span className="flex items-center gap-2 text-[var(--workspace-primary-text)]">
              <span
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: seg.color }}
                aria-hidden="true"
              />
              {seg.key}
            </span>
            <span className="font-medium tabular-nums text-[var(--workspace-secondary-text)]">
              {seg.count}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function ProductShowcase() {
  const shouldReduceMotion = useReducedMotion();
  const {
    shops,
    activeShopId,
    setActiveShopId,
    activeShop,
    tickets,
    payments,
    reminders,
    team,
    metrics,
    recordPayment,
    markReminderSent,
  } = useDemoWorkspace();

  const [activeView, setActiveView] = React.useState<ShowcaseView>("overview");
  const [searchInput, setSearchInput] = React.useState("");
  const [debouncedQuery, setDebouncedQuery] = React.useState("");
  const [sortKey, setSortKey] = React.useState<
    "ticketNumber" | "customerName" | "principalAmount" | "dueDate"
  >("ticketNumber");
  const [sortDir, setSortDir] = React.useState<"asc" | "desc">("desc");
  const [selectedTicketId, setSelectedTicketId] = React.useState<string | null>(null);
  const [highlightedTicketId, setHighlightedTicketId] = React.useState<string | null>(null);
  const [hoveredVaultCell, setHoveredVaultCell] = React.useState<string | null>(null);
  const [draftReminderId, setDraftReminderId] = React.useState<string | null>(null);
  const [mobileTab, setMobileTab] = React.useState<"tickets" | "reminders">("tickets");

  const navButtonRefs = React.useRef<(HTMLButtonElement | null)[]>([]);

  // Debounce search input (180ms)
  React.useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(searchInput), 180);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  // Esc closes detail panel or reminder popover
  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (selectedTicketId) setSelectedTicketId(null);
        if (draftReminderId) setDraftReminderId(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selectedTicketId, draftReminderId]);

  const filteredTickets = React.useMemo(() => {
    const q = debouncedQuery.trim().toLowerCase();
    const list = q
      ? tickets.filter(
          (t) =>
            t.ticketNumber.toLowerCase().includes(q) ||
            t.customerName.toLowerCase().includes(q) ||
            t.pledgedItem.toLowerCase().includes(q) ||
            t.vaultSlot.toLowerCase().includes(q),
        )
      : tickets;

    return [...list].sort((a, b) => {
      const mul = sortDir === "asc" ? 1 : -1;
      if (sortKey === "principalAmount") {
        return (a.principalAmount - b.principalAmount) * mul;
      }
      return a[sortKey].localeCompare(b[sortKey]) * mul;
    });
  }, [tickets, debouncedQuery, sortKey, sortDir]);

  const selectedTicket = React.useMemo(
    () => tickets.find((t) => t.id === selectedTicketId) ?? null,
    [tickets, selectedTicketId],
  );

  const selectedTicketPayments = React.useMemo(
    () =>
      selectedTicket ? payments.filter((p) => p.ticketNumber === selectedTicket.ticketNumber) : [],
    [payments, selectedTicket],
  );

  const handleSort = (key: typeof sortKey) => {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  };

  const handleSidebarKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      const next = (idx + 1) % NAV_ITEMS.length;
      const nextItem = NAV_ITEMS[next];
      if (nextItem) {
        setActiveView(nextItem.id);
        navButtonRefs.current[next]?.focus();
      }
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      const prev = (idx - 1 + NAV_ITEMS.length) % NAV_ITEMS.length;
      const prevItem = NAV_ITEMS[prev];
      if (prevItem) {
        setActiveView(prevItem.id);
        navButtonRefs.current[prev]?.focus();
      }
    }
  };

  const kpis = [
    {
      label: "Outstanding principal",
      detail: "Current balance",
      value: metrics.outstandingPrincipal,
      format: formatINR,
    },
    {
      label: "Interest collected",
      detail: "Selected period",
      value: metrics.interestCollected,
      format: formatINR,
    },
    {
      label: "Active tickets",
      detail: "Open tickets",
      value: metrics.activeTicketsCount,
      format: (n: number) => String(Math.round(n)),
    },
    {
      label: "Today's collections",
      detail: "Cash & UPI",
      value: metrics.todaysCollections,
      format: formatINR,
    },
  ];

  return (
    <div className="workspace-theme rounded-2xl border border-[var(--workspace-border)] bg-[var(--workspace-surface)] text-[var(--workspace-primary-text)]">
      {/* Simplified Mobile View (< lg) */}
      <div className="p-4 lg:hidden">
        <div className="mb-4 flex items-center justify-between border-b border-[var(--workspace-border)] pb-3">
          <GirviiLogo size="sm" />
          <select
            aria-label="Select shop"
            value={activeShopId}
            onChange={(e) => {
              setActiveShopId(e.target.value);
              setSelectedTicketId(null);
            }}
            className={`rounded-lg border border-[var(--workspace-border)] bg-[var(--workspace-bg)] px-2.5 py-1.5 text-[12px] font-medium text-[var(--workspace-primary-text)] ${FOCUS_RING}`}
          >
            {shops.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          {kpis.map((kpi) => (
            <div
              key={kpi.label}
              className="shadow-subtle rounded-xl border border-[var(--workspace-border)] bg-[var(--workspace-surface)] p-3"
            >
              <p className="text-[12px] text-[var(--workspace-secondary-text)]">{kpi.label}</p>
              <p className="mt-1 text-[18px] font-semibold text-[var(--workspace-primary-text)]">
                <AnimatedNumber value={kpi.value} format={kpi.format} />
              </p>
            </div>
          ))}
        </div>

        <div className="mt-4 flex gap-2 border-b border-[var(--workspace-border)] pb-2">
          {(["tickets", "reminders"] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              aria-pressed={mobileTab === tab}
              onClick={() => setMobileTab(tab)}
              className={`rounded-lg px-3 py-1.5 text-[14px] font-medium capitalize ${
                mobileTab === tab
                  ? "bg-[var(--workspace-active-nav)] text-[var(--workspace-accent-text)]"
                  : "text-[var(--workspace-secondary-text)] hover:text-[var(--workspace-primary-text)]"
              } ${FOCUS_RING}`}
            >
              {tab}
            </button>
          ))}
        </div>

        <div className="mt-3 space-y-2">
          {mobileTab === "tickets"
            ? tickets.slice(0, 4).map((t) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-xl border border-[var(--workspace-border)] p-3"
                >
                  <div>
                    <p className="font-mono text-[12px] font-medium text-[var(--workspace-accent-text)]">
                      {t.ticketNumber}
                    </p>
                    <p className="text-[14px] font-medium text-[var(--workspace-primary-text)]">
                      {t.customerName}
                    </p>
                    <p className="text-[12px] text-[var(--workspace-secondary-text)]">
                      {t.pledgedItem}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[14px] font-semibold tabular-nums text-[var(--workspace-primary-text)]">
                      {formatINR(deriveTicketBalances(t).outstandingPrincipal)}
                    </p>
                    <Chip tone={statusTone(t.status)} className="mt-1">
                      {t.status}
                    </Chip>
                  </div>
                </div>
              ))
            : reminders.map((r) => (
                <div
                  key={r.id}
                  className="flex items-center justify-between rounded-xl border border-[var(--workspace-border)] p-3"
                >
                  <div>
                    <p className="text-[14px] font-medium text-[var(--workspace-primary-text)]">
                      {r.customerName}
                    </p>
                    <p className="text-[12px] text-[var(--workspace-secondary-text)]">
                      Due {formatDate(r.dueDate)} · {formatINR(r.interestDue)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => markReminderSent(r.id)}
                    disabled={r.status === "Sent"}
                    className={`rounded-lg px-3 py-1.5 text-[12px] font-medium ${
                      r.status === "Sent"
                        ? "bg-[var(--workspace-active-nav)] text-[var(--workspace-accent-text)]"
                        : "bg-[var(--workspace-button)] text-white"
                    } ${FOCUS_RING}`}
                  >
                    {r.status === "Sent" ? "Sent" : "Send"}
                  </button>
                </div>
              ))}
        </div>
      </div>

      {/* Desktop App-Like Workspace (>= lg) */}
      <div className="relative hidden min-h-[600px] overflow-hidden rounded-2xl border border-[var(--workspace-border)] bg-[var(--workspace-bg)] lg:grid lg:grid-cols-[224px_1fr]">
        {/* Left Sidebar — matches workspace white sidebar + var(--workspace-active-nav) active nav */}
        <aside className="flex flex-col border-r border-[var(--workspace-border)] bg-white p-3">
          <div className="mb-3 px-2 py-1.5">
            <GirviiLogo size="sm" />
          </div>

          {/* Shop Switcher */}
          <div className="relative mb-4">
            <Building2 className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--workspace-secondary-text)]" />
            <select
              aria-label="Active shop"
              value={activeShopId}
              onChange={(e) => {
                setActiveShopId(e.target.value);
                setSelectedTicketId(null);
              }}
              className={`w-full appearance-none rounded-lg border border-[var(--workspace-border)] bg-[var(--workspace-bg)] py-2 pl-8 pr-7 text-[12px] font-medium text-[var(--workspace-primary-text)] transition-colors hover:border-[#C9CAC3] ${FOCUS_RING}`}
            >
              {shops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--workspace-secondary-text)]" />
          </div>

          {/* Sidebar Nav with Arrow-Key Support */}
          <nav aria-label="Dashboard sections" className="flex flex-col gap-0.5">
            {NAV_ITEMS.map((item, idx) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  ref={(el) => {
                    navButtonRefs.current[idx] = el;
                  }}
                  type="button"
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => {
                    setActiveView(item.id);
                    setSelectedTicketId(null);
                  }}
                  onKeyDown={(e) => handleSidebarKeyDown(e, idx)}
                  className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[14px] font-medium transition-colors ${
                    isActive
                      ? "bg-[var(--workspace-active-nav)] text-[var(--workspace-accent-text)]"
                      : "text-[var(--workspace-secondary-text)] hover:bg-[var(--workspace-bg)] hover:text-[var(--workspace-primary-text)]"
                  } ${FOCUS_RING}`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="mt-auto rounded-xl border border-[var(--workspace-border)] bg-[var(--workspace-bg)] p-3">
            <p className="text-[12px] font-medium text-[var(--workspace-primary-text)]">
              {activeShop.city}
            </p>
            <p className="mt-0.5 text-[12px] text-[var(--workspace-secondary-text)]">
              Manager: {activeShop.managerName}
            </p>
          </div>
        </aside>

        {/* Main Content Area */}
        <div className="flex min-w-0 flex-col bg-[var(--workspace-bg)]">
          {/* Top Bar */}
          <div className="flex items-center justify-between gap-4 border-b border-[var(--workspace-border)] bg-white px-5 py-3">
            <div className="relative w-full max-w-[340px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--workspace-secondary-text)]" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  if (e.target.value.trim() && activeView === "overview") {
                    setActiveView("tickets");
                  }
                }}
                placeholder="Search ticket, customer, or vault slot..."
                aria-label="Search tickets and customers"
                className={`h-9 w-full rounded-lg border border-[var(--workspace-border)] bg-[var(--workspace-bg)] pl-9 pr-3 text-[14px] text-[var(--workspace-primary-text)] placeholder:text-[var(--workspace-secondary-text)] ${FOCUS_RING}`}
              />
            </div>

            <div className="flex items-center gap-3 text-[12px] text-[var(--workspace-secondary-text)]">
              <span className="rounded-lg border border-[var(--workspace-border)] bg-[var(--workspace-bg)] px-2.5 py-1 font-medium text-[var(--workspace-primary-text)]">
                {formatDate(DEMO_TODAY)}
              </span>
              <span
                aria-hidden="true"
                className="grid size-8 place-items-center rounded-full bg-[var(--workspace-active-nav)] text-[12px] font-semibold text-[var(--workspace-accent-text)]"
              >
                RV
              </span>
            </div>
          </div>

          {/* Animated View Content */}
          <div className="flex-1 p-5">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeView}
                initial={shouldReduceMotion ? false : { opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={shouldReduceMotion ? undefined : { opacity: 0, y: -6 }}
                transition={{ duration: shouldReduceMotion ? 0 : 0.18, ease: MOTION_EASE }}
              >
                {activeView === "overview" && (
                  <div className="space-y-4">
                    <div className="grid grid-cols-4 gap-3">
                      {kpis.map((kpi) => (
                        <div
                          key={kpi.label}
                          className="shadow-subtle rounded-2xl border border-[var(--workspace-border)] bg-white p-4"
                        >
                          <p className="text-[12px] font-medium text-[var(--workspace-secondary-text)]">
                            {kpi.label}
                          </p>
                          <p className="mt-1.5 text-[24px] font-semibold tracking-tight text-[var(--workspace-primary-text)]">
                            <AnimatedNumber value={kpi.value} format={kpi.format} />
                          </p>
                          <p className="mt-1 text-[12px] text-[var(--workspace-secondary-text)]">
                            {kpi.detail}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-[1.65fr_1fr] gap-4">
                      <CashFlowChart />
                      <PledgedItemsDonut counts={metrics.categoryCounts} />
                    </div>
                  </div>
                )}

                {activeView === "tickets" && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-[16px] font-semibold text-[var(--workspace-primary-text)]">
                        Pawn tickets ({filteredTickets.length})
                      </p>
                      <p className="text-[12px] text-[var(--workspace-secondary-text)]">
                        Click or press Enter on a row to inspect details
                      </p>
                    </div>

                    <div className="shadow-subtle overflow-hidden rounded-2xl border border-[var(--workspace-border)] bg-[var(--workspace-surface)]">
                      <table className="w-full border-collapse text-left">
                        <thead className="border-b border-[var(--workspace-border)] bg-[var(--workspace-bg)] text-[12px] font-medium text-[var(--workspace-secondary-text)]">
                          <tr>
                            {(
                              [
                                { key: "ticketNumber", label: "Ticket" },
                                { key: "customerName", label: "Customer" },
                                { key: "principalAmount", label: "Balance" },
                                { key: "dueDate", label: "Due date" },
                              ] as const
                            ).map((col) => (
                              <th key={col.key} className="px-3.5 py-2.5">
                                <button
                                  type="button"
                                  onClick={() => handleSort(col.key)}
                                  className={`inline-flex items-center gap-1 rounded px-1 py-0.5 hover:text-[var(--workspace-primary-text)] ${FOCUS_RING}`}
                                >
                                  {col.label}
                                  {sortKey === col.key ? (
                                    sortDir === "asc" ? (
                                      <ArrowUp className="h-3.5 w-3.5 text-[var(--workspace-accent-text)]" />
                                    ) : (
                                      <ArrowDown className="h-3.5 w-3.5 text-[var(--workspace-accent-text)]" />
                                    )
                                  ) : (
                                    <ArrowUpDown className="h-3.5 w-3.5 opacity-50" />
                                  )}
                                </button>
                              </th>
                            ))}
                            <th className="px-3.5 py-2.5">Vault</th>
                            <th className="px-3.5 py-2.5">Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--workspace-border)] text-[14px]">
                          {filteredTickets.map((t) => {
                            const bal = deriveTicketBalances(t);
                            const isHighlighted = highlightedTicketId === t.id;
                            return (
                              <tr
                                key={t.id}
                                tabIndex={0}
                                onClick={() => setSelectedTicketId(t.id)}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    setSelectedTicketId(t.id);
                                  }
                                }}
                                className={`cursor-pointer transition-colors hover:bg-[var(--workspace-bg)] ${
                                  isHighlighted ? "bg-[var(--workspace-active-nav)]/60" : ""
                                } ${FOCUS_RING}`}
                              >
                                <td className="px-3.5 py-2.5 font-mono text-[12px] font-medium text-[var(--workspace-accent-text)]">
                                  <HighlightMatch text={t.ticketNumber} query={debouncedQuery} />
                                </td>
                                <td className="px-3.5 py-2.5">
                                  <p className="font-medium text-[var(--workspace-primary-text)]">
                                    <HighlightMatch text={t.customerName} query={debouncedQuery} />
                                  </p>
                                  <p className="text-[12px] text-[var(--workspace-secondary-text)]">
                                    <HighlightMatch text={t.pledgedItem} query={debouncedQuery} /> ·{" "}
                                    {t.netWeight}g net
                                  </p>
                                </td>
                                <td className="px-3.5 py-2.5 font-medium tabular-nums text-[var(--workspace-primary-text)]">
                                  {formatINR(bal.totalBalance)}
                                </td>
                                <td className="px-3.5 py-2.5 text-[12px] text-[var(--workspace-secondary-text)]">
                                  {formatDate(t.dueDate)}
                                </td>
                                <td className="px-3.5 py-2.5 font-mono text-[12px] text-[var(--workspace-primary-text)]">
                                  {t.vaultSlot}
                                </td>
                                <td className="px-3.5 py-2.5">
                                  <Chip tone={statusTone(t.status)}>{t.status}</Chip>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {activeView === "payments" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-[16px] font-semibold text-[var(--workspace-primary-text)]">
                          Repayment receipts
                        </p>
                        <p className="text-[12px] text-[var(--workspace-secondary-text)]">
                          Recording a receipt here updates Overview KPIs live
                        </p>
                      </div>
                      {tickets[0] && (
                        <button
                          type="button"
                          onClick={() => {
                            const firstTicket = tickets[0];
                            if (firstTicket) {
                              recordPayment({
                                ticketNumber: firstTicket.ticketNumber,
                                amount: 2500,
                                mode: "UPI",
                              });
                            }
                          }}
                          className={`rounded-lg bg-[var(--workspace-button)] px-3.5 py-2 text-[12px] font-medium text-white transition-colors hover:bg-[#323832] ${FOCUS_RING}`}
                        >
                          Record {formatINR(2500)} on {tickets[0].ticketNumber}
                        </button>
                      )}
                    </div>

                    <div className="shadow-subtle overflow-hidden rounded-2xl border border-[var(--workspace-border)] bg-[var(--workspace-surface)]">
                      <table className="w-full border-collapse text-left">
                        <thead className="border-b border-[var(--workspace-border)] bg-[var(--workspace-bg)] text-[12px] font-medium text-[var(--workspace-secondary-text)]">
                          <tr>
                            <th className="px-3.5 py-2.5">Receipt</th>
                            <th className="px-3.5 py-2.5">Ticket</th>
                            <th className="px-3.5 py-2.5">Customer</th>
                            <th className="px-3.5 py-2.5">Allocation</th>
                            <th className="px-3.5 py-2.5 text-right">Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[var(--workspace-border)] text-[14px]">
                          {payments.slice(0, 6).map((p) => (
                            <tr key={p.id}>
                              <td className="px-3.5 py-2.5 font-mono text-[12px] text-[var(--workspace-primary-text)]">
                                {p.receiptNumber}
                              </td>
                              <td className="px-3.5 py-2.5 font-mono text-[12px] text-[var(--workspace-accent-text)]">
                                {p.ticketNumber}
                              </td>
                              <td className="px-3.5 py-2.5 text-[var(--workspace-primary-text)]">
                                {p.customerName}
                              </td>
                              <td className="px-3.5 py-2.5 text-[12px] text-[var(--workspace-secondary-text)]">
                                {p.type} · {p.mode}
                              </td>
                              <td className="px-3.5 py-2.5 text-right font-semibold tabular-nums text-[var(--workspace-accent-text)]">
                                {formatINR(p.amount)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}

                {activeView === "inventory" && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-[16px] font-semibold text-[var(--workspace-primary-text)]">
                          Vault safe-box grid
                        </p>
                        <p className="text-[12px] text-[var(--workspace-secondary-text)]">
                          Hover a cell to inspect weight; click an occupied slot to open its ticket
                        </p>
                      </div>
                      {hoveredVaultCell && (
                        <span className="rounded-lg border border-[var(--workspace-border)] bg-[var(--workspace-bg)] px-3 py-1 text-[12px] text-[var(--workspace-primary-text)]">
                          {(() => {
                            const match = tickets.find((t) => t.vaultSlot === hoveredVaultCell);
                            return match
                              ? `${hoveredVaultCell}: ${match.pledgedItem} (${match.netWeight}g net)`
                              : `${hoveredVaultCell}: Empty slot`;
                          })()}
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-4 gap-3">
                      {VAULT_CELLS.map((cell) => {
                        const occupant = tickets.find((t) => t.vaultSlot === cell);
                        return (
                          <button
                            key={cell}
                            type="button"
                            onMouseEnter={() => setHoveredVaultCell(cell)}
                            onMouseLeave={() => setHoveredVaultCell(null)}
                            onClick={() => {
                              if (occupant) {
                                setHighlightedTicketId(occupant.id);
                                setSelectedTicketId(occupant.id);
                              }
                            }}
                            disabled={!occupant}
                            className={`rounded-2xl border p-3.5 text-left transition-all ${
                              occupant
                                ? "shadow-subtle border-[var(--workspace-border)] bg-[var(--workspace-surface)] hover:border-[var(--workspace-accent-text)] hover:bg-[var(--workspace-bg)]"
                                : "border-dashed border-[var(--workspace-border)] bg-white opacity-60"
                            } ${FOCUS_RING}`}
                          >
                            <div className="flex items-center justify-between">
                              <span className="font-mono text-[12px] font-semibold text-[var(--workspace-primary-text)]">
                                {cell}
                              </span>
                              {occupant && (
                                <span className="font-mono text-[12px] text-[var(--workspace-accent-text)]">
                                  {occupant.ticketNumber}
                                </span>
                              )}
                            </div>
                            <p className="mt-2 truncate text-[12px] font-medium text-[var(--workspace-primary-text)]">
                              {occupant ? occupant.pledgedItem : "Available"}
                            </p>
                            <p className="mt-0.5 text-[12px] tabular-nums text-[var(--workspace-secondary-text)]">
                              {occupant ? `${occupant.netWeight}g net` : "—"}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {activeView === "reminders" && (
                  <div className="space-y-3">
                    <div>
                      <p className="text-[16px] font-semibold text-[var(--workspace-primary-text)]">
                        Upcoming & overdue reminders
                      </p>
                      <p className="text-[12px] text-[var(--workspace-secondary-text)]">
                        Sorted by due date with polite WhatsApp message drafts
                      </p>
                    </div>

                    <div className="space-y-2.5">
                      {[...reminders]
                        .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
                        .map((r) => (
                          <div
                            key={r.id}
                            className="shadow-subtle relative flex items-center justify-between rounded-2xl border border-[var(--workspace-border)] bg-[var(--workspace-surface)] p-3.5"
                          >
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-[12px] font-medium text-[var(--workspace-accent-text)]">
                                  {r.ticketNumber}
                                </span>
                                <span className="text-[14px] font-medium text-[var(--workspace-primary-text)]">
                                  {r.customerName}
                                </span>
                              </div>
                              <p className="mt-0.5 text-[12px] text-[var(--workspace-secondary-text)]">
                                Due {formatDate(r.dueDate)} · Interest {formatINR(r.interestDue)} ·{" "}
                                {r.phone}
                              </p>
                            </div>

                            <div className="flex items-center gap-2">
                              {r.status === "Sent" ? (
                                <Chip tone="green">
                                  <Check className="h-3 w-3" />
                                  Sent
                                </Chip>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraftReminderId(draftReminderId === r.id ? null : r.id)
                                  }
                                  className={`inline-flex items-center gap-1.5 rounded-lg bg-[var(--workspace-button)] px-3 py-1.5 text-[12px] font-medium text-white hover:bg-[#323832] ${FOCUS_RING}`}
                                >
                                  <Send className="h-3.5 w-3.5" />
                                  Send reminder
                                </button>
                              )}
                            </div>

                            {draftReminderId === r.id && (
                              <div
                                style={{ boxShadow: "var(--girvii-shadow-float)" }}
                                className="absolute right-3 top-14 z-20 w-[320px] rounded-2xl border border-[var(--workspace-border)] bg-white p-4"
                              >
                                <p className="text-[12px] font-semibold text-[var(--workspace-accent-text)]">
                                  WhatsApp draft
                                </p>
                                <p className="bg-[var(--workspace-active-nav)]/60 mt-2 rounded-xl p-3 text-[12px] leading-[1.55] text-[var(--workspace-primary-text)]">
                                  Namaste {r.customerName}, gentle reminder for pawn ticket{" "}
                                  {r.ticketNumber}. Monthly interest of {formatINR(r.interestDue)}{" "}
                                  is due on {formatDate(r.dueDate)}. — {activeShop.name}
                                </p>
                                <div className="mt-3 flex justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setDraftReminderId(null)}
                                    className={`rounded-lg border border-[var(--workspace-border)] px-2.5 py-1 text-[12px] text-[var(--workspace-secondary-text)] ${FOCUS_RING}`}
                                  >
                                    Cancel
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      markReminderSent(r.id);
                                      setDraftReminderId(null);
                                    }}
                                    className={`rounded-lg bg-[var(--workspace-accent-text)] px-3 py-1 text-[12px] font-medium text-white ${FOCUS_RING}`}
                                  >
                                    Confirm & mark sent
                                  </button>
                                </div>
                              </div>
                            )}
                          </div>
                        ))}
                    </div>
                  </div>
                )}

                {activeView === "customers" && (
                  <div className="space-y-3">
                    <p className="text-[16px] font-semibold text-[var(--workspace-primary-text)]">
                      Customers ({tickets.length})
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                      {tickets.map((t) => (
                        <div
                          key={t.customerId}
                          className="shadow-subtle rounded-2xl border border-[var(--workspace-border)] bg-[var(--workspace-surface)] p-3.5"
                        >
                          <div className="flex items-center justify-between">
                            <p className="text-[14px] font-semibold text-[var(--workspace-primary-text)]">
                              <HighlightMatch text={t.customerName} query={debouncedQuery} />
                            </p>
                            <Chip tone="green">KYC verified</Chip>
                          </div>
                          <p className="mt-1 text-[12px] text-[var(--workspace-secondary-text)]">
                            {t.phone}
                          </p>
                          <p className="mt-2 text-[12px] text-[var(--workspace-primary-text)]">
                            Ticket{" "}
                            <span className="font-mono text-[var(--workspace-accent-text)]">
                              {t.ticketNumber}
                            </span>{" "}
                            · {formatINR(deriveTicketBalances(t).totalBalance)} due
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {activeView === "reports" && (
                  <div className="space-y-4">
                    <p className="text-[16px] font-semibold text-[var(--workspace-primary-text)]">
                      Day-end register summary
                    </p>
                    <div className="grid grid-cols-3 gap-3">
                      <div className="shadow-subtle rounded-2xl border border-[var(--workspace-border)] bg-[var(--workspace-surface)] p-4">
                        <p className="text-[12px] text-[var(--workspace-secondary-text)]">
                          Today&apos;s collections
                        </p>
                        <p className="mt-1 text-[24px] font-semibold tabular-nums text-[var(--workspace-primary-text)]">
                          {formatINR(metrics.todaysCollections)}
                        </p>
                      </div>
                      <div className="shadow-subtle rounded-2xl border border-[var(--workspace-border)] bg-[var(--workspace-surface)] p-4">
                        <p className="text-[12px] text-[var(--workspace-secondary-text)]">
                          Total interest earned
                        </p>
                        <p className="mt-1 text-[24px] font-semibold tabular-nums text-[var(--workspace-accent-text)]">
                          {formatINR(metrics.interestCollected)}
                        </p>
                      </div>
                      <div className="shadow-subtle rounded-2xl border border-[var(--workspace-border)] bg-[var(--workspace-surface)] p-4">
                        <p className="text-[12px] text-[var(--workspace-secondary-text)]">
                          Principal book
                        </p>
                        <p className="mt-1 text-[24px] font-semibold tabular-nums text-[var(--workspace-primary-text)]">
                          {formatINR(metrics.outstandingPrincipal)}
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {activeView === "team" && (
                  <div className="space-y-3">
                    <p className="text-[16px] font-semibold text-[var(--workspace-primary-text)]">
                      Role-based counter access
                    </p>
                    <div className="space-y-2.5">
                      {team.map((m) => (
                        <div
                          key={m.id}
                          className="shadow-subtle flex items-center justify-between rounded-2xl border border-[var(--workspace-border)] bg-[var(--workspace-surface)] p-3.5"
                        >
                          <div>
                            <p className="text-[14px] font-semibold text-[var(--workspace-primary-text)]">
                              {m.name}
                            </p>
                            <p className="text-[12px] text-[var(--workspace-secondary-text)]">
                              {m.permissions}
                            </p>
                          </div>
                          <div className="text-right">
                            <Chip tone={m.role === "Owner" ? "green" : "neutral"}>{m.role}</Chip>
                            <p className="mt-1 text-[12px] text-[var(--workspace-secondary-text)]">
                              {m.lastActive}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Right-side Slide-in Ticket Detail Panel */}
        <AnimatePresence>
          {selectedTicket && (
            <motion.aside
              aria-label="Ticket details"
              initial={shouldReduceMotion ? { opacity: 1 } : { x: "100%" }}
              animate={{ x: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { x: "100%" }}
              transition={{ duration: shouldReduceMotion ? 0 : 0.24, ease: MOTION_EASE }}
              style={{ boxShadow: "var(--girvii-shadow-float)" }}
              className="absolute inset-y-0 right-0 z-30 flex w-[360px] flex-col border-l border-[var(--workspace-border)] bg-white p-5"
            >
              <div className="flex items-start justify-between border-b border-[var(--workspace-border)] pb-3">
                <div>
                  <span className="font-mono text-[12px] font-semibold text-[var(--workspace-accent-text)]">
                    {selectedTicket.ticketNumber}
                  </span>
                  <h3 className="mt-0.5 text-[18px] font-semibold text-[var(--workspace-primary-text)]">
                    {selectedTicket.customerName}
                  </h3>
                  <p className="text-[12px] text-[var(--workspace-secondary-text)]">
                    {selectedTicket.phone}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedTicketId(null)}
                  aria-label="Close ticket details"
                  className={`rounded-lg border border-[var(--workspace-border)] p-1.5 text-[var(--workspace-secondary-text)] hover:text-[var(--workspace-primary-text)] ${FOCUS_RING}`}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 flex-1 space-y-4 overflow-y-auto text-[14px]">
                <div className="shadow-subtle rounded-xl border border-[var(--workspace-border)] bg-[var(--workspace-surface)] p-3">
                  <p className="text-[12px] text-[var(--workspace-secondary-text)]">
                    Pledged item & vault
                  </p>
                  <p className="mt-1 font-medium text-[var(--workspace-primary-text)]">
                    {selectedTicket.pledgedItem}
                  </p>
                  <p className="mt-0.5 text-[12px] tabular-nums text-[var(--workspace-secondary-text)]">
                    Gross {selectedTicket.grossWeight}g · Net {selectedTicket.netWeight}g · Slot{" "}
                    <span className="font-mono text-[var(--workspace-primary-text)]">
                      {selectedTicket.vaultSlot}
                    </span>
                  </p>
                </div>

                {(() => {
                  const bal = deriveTicketBalances(selectedTicket);
                  return (
                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="rounded-xl border border-[var(--workspace-border)] p-3">
                        <p className="text-[12px] text-[var(--workspace-secondary-text)]">
                          Principal left
                        </p>
                        <p className="mt-1 text-[16px] font-semibold tabular-nums text-[var(--workspace-primary-text)]">
                          {formatINR(bal.outstandingPrincipal)}
                        </p>
                      </div>
                      <div className="rounded-xl border border-[var(--workspace-border)] p-3">
                        <p className="text-[12px] text-[var(--workspace-secondary-text)]">
                          Interest due
                        </p>
                        <p className="mt-1 text-[16px] font-semibold tabular-nums text-[var(--workspace-accent-text)]">
                          {formatINR(bal.outstandingInterest)}
                        </p>
                      </div>
                    </div>
                  );
                })()}

                <div>
                  <p className="mb-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-[var(--workspace-secondary-text)]">
                    Payment timeline
                  </p>
                  {selectedTicketPayments.length === 0 ? (
                    <p className="text-[12px] text-[var(--workspace-secondary-text)]">
                      No payments recorded yet.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {selectedTicketPayments.map((p) => (
                        <div
                          key={p.id}
                          className="flex items-center justify-between rounded-xl border border-[var(--workspace-border)] px-3 py-2 text-[12px]"
                        >
                          <div>
                            <p className="font-mono font-medium text-[var(--workspace-primary-text)]">
                              {p.receiptNumber}
                            </p>
                            <p className="text-[var(--workspace-secondary-text)]">
                              {formatDate(p.date)} · {p.type}
                            </p>
                          </div>
                          <span className="font-semibold tabular-nums text-[var(--workspace-accent-text)]">
                            {formatINR(p.amount)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-4 border-t border-[var(--workspace-border)] pt-3 text-[12px] text-[var(--workspace-secondary-text)]">
                Press Esc to close
              </div>
            </motion.aside>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
