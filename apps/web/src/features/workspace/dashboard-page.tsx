import type { DashboardSummaryRecord, DemoWorkspaceData, LiveReportData } from "@girvii/contracts";
import { useQuery } from "@tanstack/react-query";
import { Activity, CalendarDays, Inbox, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { buttonVariants } from "../../components/ui/button.js";
import { cn } from "../../lib/utils.js";
import { useDemoWorkspace, useWorkspace } from "./app-layout.js";
import { getRecords } from "./operations-api.js";
import { can, shopPath } from "./workspace-navigation.js";
import {
  DataTable,
  dayLabel,
  formatINR,
  LoadingState,
  PageHeader,
  panel,
  Retry,
  shopTimeZone,
  WorkspaceState,
} from "./workspace-ui.js";

const dateKeyFormatter = new Intl.DateTimeFormat("sv-SE", {
  timeZone: shopTimeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
const tickFormatter = new Intl.DateTimeFormat("en-IN", {
  timeZone: "UTC",
  day: "numeric",
  month: "short",
});
const compactRupees = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
  notation: "compact",
  maximumFractionDigits: 1,
});
const periods = ["Today", "Last 7 days", "This month", "Last month"] as const;
type Period = (typeof periods)[number];
const dayMs = 86_400_000;

function toPeriodSlug(period: Period): string {
  switch (period) {
    case "Today":
      return "today";
    case "Last 7 days":
      return "last_7_days";
    case "This month":
      return "this_month";
    case "Last month":
      return "last_month";
    default:
      return "last_7_days";
  }
}

function reportDays(period: Period, date: Date) {
  const today = new Date(dateKeyFormatter.format(date) + "T00:00:00Z");
  const year = today.getUTCFullYear();
  const month = today.getUTCMonth();
  const start = {
    Today: +today,
    "Last 7 days": +today - 6 * dayMs,
    "This month": Date.UTC(year, month, 1),
    "Last month": Date.UTC(year, month - 1, 1),
  }[period];
  const end = period === "Last month" ? Date.UTC(year, month, 1) - dayMs : +today;
  return Array.from({ length: (end - start) / dayMs + 1 }, (_, index) =>
    new Date(start + index * dayMs).toISOString().slice(0, 10),
  );
}

function periodData(data: DemoWorkspaceData, days: string[]) {
  const byDate = new Map(days.map((date) => [date, { date, disbursed: 0, received: 0 }]));
  for (const ticket of data.pawnTickets) {
    const day = byDate.get(dateKeyFormatter.format(new Date(ticket.issueDate)));
    if (day) day.disbursed += Math.round(ticket.principalAmount * 100);
  }
  for (const payment of data.dashboard.payments) {
    const day = byDate.get(dateKeyFormatter.format(new Date(payment.receivedAt)));
    if (day) day.received += payment.amountPaise;
  }
  return [...byDate.values()];
}

function Summary({
  outstandingPrincipalRupees,
  activeCount,
  receivedRupees,
  heldCount,
}: {
  outstandingPrincipalRupees?: number;
  activeCount?: number;
  receivedRupees?: number;
  heldCount?: number;
}) {
  const metrics = [
    {
      title: "Outstanding principal",
      value:
        outstandingPrincipalRupees === undefined
          ? undefined
          : formatINR(outstandingPrincipalRupees),
      detail: "Current balance",
    },
    {
      title: "Active pawn tickets",
      value: activeCount?.toLocaleString("en-IN"),
      detail: "Open tickets",
    },
    {
      title: "Payments received",
      value: receivedRupees === undefined ? undefined : formatINR(receivedRupees),
      detail: "Selected period",
    },
    {
      title: "Pledged items",
      value: heldCount?.toLocaleString("en-IN"),
      detail: "Currently held",
    },
  ];
  return (
    <dl className="grid grid-cols-2 gap-3.5 sm:gap-4 xl:grid-cols-4" aria-label="Financial summary">
      {metrics.map(({ title, value, detail }) => (
        <div key={title} className={cn(panel, "flex flex-col p-5 sm:p-6")}>
          <dt className="text-muted-foreground text-[13px] font-medium tracking-normal">{title}</dt>
          <dd
            className="font-heading text-foreground mt-2.5 break-words text-[30px] font-bold tabular-nums leading-none tracking-tight sm:text-[32px]"
            aria-label={value ? undefined : "Unavailable"}
          >
            {value ?? "—"}
          </dd>
          <p className="mt-2 text-[13px] text-[#98A2B3]">
            {value === undefined ? "Data unavailable" : detail}
          </p>
        </div>
      ))}
    </dl>
  );
}

function CashFlow({
  points,
}: {
  points?: { date: string; disbursed: number; received: number }[];
}) {
  const hasActivity = points?.some(({ disbursed, received }) => disbursed || received);
  return (
    <section className={panel} aria-labelledby="cash-flow">
      <div className="flex flex-wrap items-start justify-between gap-3 p-5 pb-3 sm:p-6">
        <h2 id="cash-flow" className="text-foreground text-[18px] font-bold">
          Cash flow
        </h2>
        {points && (
          <ul className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs">
            <li className="inline-flex items-center gap-1.5 font-medium">
              <span
                className="rounded-xs size-2.5 bg-[var(--workspace-chart-disbursed)]"
                aria-hidden="true"
              />
              Principal disbursed
            </li>
            <li className="inline-flex items-center gap-1.5 font-medium">
              <span
                className="rounded-xs size-2.5 bg-[var(--workspace-brand)]"
                aria-hidden="true"
              />
              Repayments received
            </li>
          </ul>
        )}
      </div>
      {hasActivity ? (
        <div className="h-64 min-w-0 px-3 pb-5 sm:px-6">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart
              data={points}
              accessibilityLayer
              margin={{ top: 8, left: 0, right: 8, bottom: 0 }}
            >
              <CartesianGrid vertical={false} stroke="hsl(var(--border))" strokeDasharray="3 3" />
              <XAxis
                dataKey="date"
                axisLine={false}
                tickLine={false}
                minTickGap={16}
                tickMargin={8}
                tickFormatter={(date: string) => tickFormatter.format(new Date(date))}
                tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
              />
              <YAxis
                width={56}
                axisLine={false}
                tickLine={false}
                tickFormatter={(paise: number) => compactRupees.format(paise / 100)}
                tick={{ fontSize: 11, fill: "hsl(var(--muted-foreground))" }}
              />
              <Tooltip
                cursor={{ fill: "hsl(var(--background))" }}
                formatter={(value) => formatINR(Number(value) / 100)}
                labelFormatter={(date) => tickFormatter.format(new Date(String(date)))}
                contentStyle={{
                  backgroundColor: "hsl(var(--surface))",
                  border: "1px solid hsl(var(--border))",
                  borderRadius: "10px",
                  fontSize: 12,
                  boxShadow: "0 10px 25px -5px rgba(0, 0, 0, 0.07)",
                }}
              />
              <Bar
                dataKey="disbursed"
                name="Principal disbursed"
                fill="var(--workspace-chart-disbursed)"
                radius={[4, 4, 0, 0]}
                maxBarSize={24}
                isAnimationActive={false}
              />
              <Bar
                dataKey="received"
                name="Repayments received"
                fill="var(--workspace-brand)"
                radius={[4, 4, 0, 0]}
                maxBarSize={24}
                isAnimationActive={false}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      ) : (
        <WorkspaceState
          icon={Activity}
          title={points ? "No cash activity in this period" : "Cash flow unavailable"}
        />
      )}
    </section>
  );
}

export function DashboardPage({ report = false }: { report?: boolean }) {
  const context = useWorkspace(report ? "reports:read" : "dashboard:read");
  const { shop, user, demo, allowed } = context;
  const [period, setPeriod] = useState<Period>("Last 7 days");
  const now = new Date();

  // 1. Live tenant query
  const livePeriodSlug = toPeriodSlug(period);

  const liveDashboardQuery = useQuery({
    queryKey: ["workspace", user.id, shop.shopId, "dashboard", livePeriodSlug],
    queryFn: ({ signal }) =>
      getRecords<DashboardSummaryRecord>(shop.shopId, `dashboard?period=${livePeriodSlug}`, signal),
    enabled: allowed && !demo && !report,
  });

  const liveReportQuery = useQuery({
    queryKey: ["workspace", user.id, shop.shopId, "reports", livePeriodSlug],
    queryFn: ({ signal }) =>
      getRecords<LiveReportData>(shop.shopId, `reports?period=${livePeriodSlug}`, signal),
    enabled: allowed && !demo && report,
  });

  // 2. Demo workspace query
  const demoQuery = useDemoWorkspace({ ...context, demo: demo && allowed });

  if (!allowed)
    return (
      <WorkspaceState
        icon={ShieldAlert}
        title={report ? "Reports access denied" : "Overview access denied"}
      />
    );

  const activeLiveQuery = report ? liveReportQuery : liveDashboardQuery;
  const isPending = demo ? demoQuery.isPending : activeLiveQuery.isPending;
  const isError = demo ? demoQuery.isError : activeLiveQuery.isError;
  const refetch = demo ? () => void demoQuery.refetch() : () => void activeLiveQuery.refetch();

  if (isPending) return <LoadingState label={report ? "Loading report" : "Loading overview"} />;
  if (isError)
    return (
      <div className={panel}>
        <WorkspaceState
          title={report ? "Could not load report" : "Could not load overview"}
          description="Operational metrics could not be retrieved."
          action={<Retry run={refetch} />}
        />
      </div>
    );

  let outstandingPrincipalRupees = 0;
  let activeLoansCount = 0;
  let paymentsReceivedRupees = 0;
  let pledgedItemCount = 0;
  let points: { date: string; disbursed: number; received: number }[] = [];
  let recentActivityList: Array<{
    id: string;
    type: string;
    ticketReference: string;
    customerName: string;
    amountPaise: string;
    timestamp: string;
  }> = [];

  const days = reportDays(period, now);

  if (demo && demoQuery.data) {
    const data = demoQuery.data;
    outstandingPrincipalRupees = data.dashboard.outstandingPrincipalPaise / 100;
    activeLoansCount = data.stats.activeLoansCount;
    pledgedItemCount = data.dashboard.pledgedItemCount;
    points = periodData(data, days);
    paymentsReceivedRupees = points.reduce((sum, day) => sum + day.received, 0) / 100;

    for (const l of data.pawnTickets.slice(0, 5)) {
      recentActivityList.push({
        id: `loan_${l.id}`,
        type: "loan_issued",
        ticketReference: l.ticketNumber,
        customerName: l.customerName,
        amountPaise: String(Math.round(l.principalAmount * 100)),
        timestamp: l.issueDate,
      });
    }
    const ticketMap = new Map(data.pawnTickets.map((t) => [t.ticketNumber, t.customerName]));
    for (const p of data.dashboard.payments.slice(0, 5)) {
      recentActivityList.push({
        id: `pay_${p.id}`,
        type: "payment_received",
        ticketReference: p.ticketNumber,
        customerName: ticketMap.get(p.ticketNumber) || "Customer",
        amountPaise: String(p.amountPaise),
        timestamp: p.receivedAt,
      });
    }
    recentActivityList.sort((a, b) => b.timestamp.localeCompare(a.timestamp));
  } else if (report && liveReportQuery.data) {
    const rep = liveReportQuery.data;
    outstandingPrincipalRupees = 0;
    activeLoansCount = rep.totalDisbursedCount;
    paymentsReceivedRupees = Number(rep.totalCollectedPaise) / 100;
    pledgedItemCount = rep.heldCollateralCount;
    points = (rep.dailyPoints || []).map((pt) => ({
      date: pt.date,
      disbursed: Number(pt.disbursedPaise),
      received: Number(pt.collectedPaise),
    }));
  } else if (!report && liveDashboardQuery.data) {
    const d = liveDashboardQuery.data;
    outstandingPrincipalRupees = Number(d.outstandingPrincipalPaise) / 100;
    activeLoansCount = d.activeLoansCount;
    paymentsReceivedRupees = Number(d.paymentsReceivedPeriodPaise) / 100;
    pledgedItemCount = d.heldPledgedItemsCount;
    points = (d.timeSeries || []).map((pt) => ({
      date: pt.date,
      disbursed: Number(pt.disbursedPaise),
      received: Number(pt.receivedPaise),
    }));
    recentActivityList = d.recentActivity || [];
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={report ? "Cash flow report" : "Overview"}
        description={
          days.length === 1
            ? dayLabel.format(now)
            : days
                .map((day) => tickFormatter.format(new Date(day)))
                .filter((_, index) => index === 0 || index === days.length - 1)
                .join(" – ")
        }
        action={
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="border-border bg-surface text-muted-foreground hover:text-foreground focus-within:ring-ring/25 flex h-[44px] items-center gap-2 rounded-lg border px-3 text-sm transition-colors focus-within:ring-2">
              <CalendarDays size={16} aria-hidden="true" className="text-[#98A2B3]" />
              <span className="sr-only">Reporting period</span>
              <select
                value={period}
                onChange={(event) => setPeriod(event.target.value as Period)}
                className="text-foreground cursor-pointer bg-transparent text-sm font-semibold outline-none"
              >
                {periods.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </label>
            {!report && can(shop, "pawns:create") && can(shop, "customers:read") && (
              <Link
                className={buttonVariants({ className: "h-[44px]" })}
                to={shopPath(shop.shopId, "pawns/new")}
              >
                New pawn ticket
              </Link>
            )}
          </div>
        }
      />

      <Summary
        outstandingPrincipalRupees={outstandingPrincipalRupees}
        activeCount={activeLoansCount}
        receivedRupees={paymentsReceivedRupees}
        heldCount={pledgedItemCount}
      />

      <div
        className={cn(
          "grid items-start gap-5 sm:gap-6",
          !report && "xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]",
        )}
      >
        <CashFlow points={points} />
        {!report && (
          <section className={panel} aria-labelledby="attention">
            <h2
              className="border-border text-foreground border-b px-5 py-4 text-[18px] font-bold"
              id="attention"
            >
              Operational Status
            </h2>
            <div className="space-y-3 p-5 text-sm">
              <div className="border-border/60 flex items-center justify-between border-b py-1">
                <span className="text-muted-foreground">Gold Held in Vault</span>
                <span className="text-foreground font-bold">
                  {liveDashboardQuery.data?.totalCollateralGoldGrams || "0.000"} g
                </span>
              </div>
              <div className="border-border/60 flex items-center justify-between border-b py-1">
                <span className="text-muted-foreground">Silver Held in Vault</span>
                <span className="text-foreground font-bold">
                  {liveDashboardQuery.data?.totalCollateralSilverGrams || "0.000"} g
                </span>
              </div>
              <div className="flex items-center justify-between py-1">
                <span className="text-muted-foreground">Aged Pledges (&gt;12 mos)</span>
                <span className="font-bold text-amber-600">
                  {liveDashboardQuery.data?.inactivityReviewCount || 0}
                </span>
              </div>
            </div>
          </section>
        )}
      </div>

      {!report && can(shop, "pawns:read") && (
        <section className={panel} aria-labelledby="recent-activity">
          <h2
            className="text-foreground p-5 pb-4 text-[18px] font-bold sm:p-6"
            id="recent-activity"
          >
            Recent activity
          </h2>
          {recentActivityList.length ? (
            <DataTable
              title="Recent activity"
              minWidth="min-w-[41rem]"
              columns={[
                { label: "Event" },
                { label: "Ticket" },
                { label: "Customer" },
                { label: "Amount", numeric: true },
                { label: "Date & Time" },
              ]}
            >
              {recentActivityList.map((item) => (
                <tr key={item.id}>
                  <td>
                    <span className="bg-muted text-muted-foreground inline-flex rounded-md px-2 py-0.5 text-xs font-semibold capitalize">
                      {item.type.replace(/_/g, " ")}
                    </span>
                  </td>
                  <td className="text-foreground whitespace-nowrap font-semibold">
                    {item.ticketReference}
                  </td>
                  <td>{item.customerName}</td>
                  <td className="whitespace-nowrap text-right font-semibold tabular-nums">
                    {formatINR(Number(item.amountPaise) / 100)}
                  </td>
                  <td className="text-muted-foreground whitespace-nowrap text-xs">
                    {dayLabel.format(new Date(item.timestamp))}
                  </td>
                </tr>
              ))}
            </DataTable>
          ) : (
            <WorkspaceState icon={Inbox} title="No operational events recorded yet" />
          )}
        </section>
      )}
    </div>
  );
}
