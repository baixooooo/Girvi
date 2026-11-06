import type { DemoWorkspaceData } from "@girvii/contracts";
import {
  Activity,
  CalendarDays,
  ClipboardList,
  Inbox,
  ShieldAlert,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";

import { buttonVariants } from "../../components/ui/button.js";
import { cn } from "../../lib/utils.js";
import { useDemoWorkspace, useWorkspace } from "./app-layout.js";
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
  StatusBadge,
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

function Summary({ data, received }: { data?: DemoWorkspaceData; received?: number }) {
  const metrics = [
    {
      title: "Outstanding principal",
      value: data && formatINR(data.dashboard.outstandingPrincipalPaise / 100),
      detail: "Current balance",
    },
    {
      title: "Active pawn tickets",
      value: data?.stats.activeLoansCount.toLocaleString("en-IN"),
      detail: "Open tickets",
    },
    {
      title: "Payments received",
      value: received === undefined ? undefined : formatINR(received / 100),
      detail: "Selected period",
    },
    {
      title: "Pledged items",
      value: data?.dashboard.pledgedItemCount.toLocaleString("en-IN"),
      detail: "Currently held",
    },
  ];
  return (
    <dl className="grid grid-cols-2 gap-3.5 sm:gap-4 xl:grid-cols-4" aria-label="Financial summary">
      {metrics.map(({ title, value, detail }) => (
        <div key={title} className={cn(panel, "flex flex-col p-5 sm:p-6")}>
          <dt className="text-muted-foreground text-[13px] font-medium tracking-normal">{title}</dt>
          <dd
            className="font-heading mt-2.5 break-words text-[30px] sm:text-[32px] font-bold tabular-nums tracking-tight text-foreground leading-none"
            aria-label={value ? undefined : "Unavailable"}
          >
            {value ?? "—"}
          </dd>
          <p className="text-[#98A2B3] mt-2 text-[13px]">
            {value === undefined ? "Data unavailable" : detail}
          </p>
        </div>
      ))}
    </dl>
  );
}

function CashFlow({ points }: { points?: ReturnType<typeof periodData> }) {
  const hasActivity = points?.some(({ disbursed, received }) => disbursed || received);
  return (
    <section className={panel} aria-labelledby="cash-flow">
      <div className="flex flex-wrap items-start justify-between gap-3 p-5 sm:p-6 pb-3">
        <h2 id="cash-flow" className="text-[18px] font-bold text-foreground">
          Cash flow
        </h2>
        {points && (
          <ul className="text-muted-foreground flex flex-wrap gap-x-4 gap-y-1 text-xs">
            <li className="inline-flex items-center gap-1.5 font-medium">
              <span className="size-2.5 rounded-xs bg-[var(--workspace-chart-disbursed)]" aria-hidden="true" />
              Principal disbursed
            </li>
            <li className="inline-flex items-center gap-1.5 font-medium">
              <span className="size-2.5 rounded-xs bg-[var(--workspace-brand)]" aria-hidden="true" />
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

function RecentActivity({
  data,
  ticketsVisible,
  paymentsVisible,
}: {
  data?: DemoWorkspaceData;
  ticketsVisible: boolean;
  paymentsVisible: boolean;
}) {
  const tickets =
    data &&
    [...data.pawnTickets].sort((a, b) => b.issueDate.localeCompare(a.issueDate)).slice(0, 5);
  const payments =
    data &&
    [...data.dashboard.payments]
      .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
      .slice(0, 5);
  const ticketMap = new Map(
    data?.pawnTickets.map((ticket) => [ticket.ticketNumber, ticket.customerName]),
  );

  return (
    <>
      {ticketsVisible && (
        <section className={panel} aria-labelledby="recent-pawn">
          <h2 className="p-5 sm:p-6 pb-4 text-[18px] font-bold text-foreground" id="recent-pawn">
            Recent pawn tickets
          </h2>
          {tickets?.length ? (
            <DataTable
              title="Recent pawn tickets"
              minWidth="min-w-[41rem]"
              columns={[
                { label: "Ticket" },
                { label: "Customer" },
                { label: "Pledged item" },
                { label: "Principal", numeric: true },
                { label: "Issued" },
                { label: "Status" },
              ]}
            >
              {tickets.map((ticket) => (
                <tr key={ticket.id}>
                  <td className="whitespace-nowrap font-semibold text-foreground">{ticket.ticketNumber}</td>
                  <td>{ticket.customerName}</td>
                  <td className="text-muted-foreground">{ticket.itemName}</td>
                  <td className="whitespace-nowrap text-right tabular-nums font-semibold">
                    {formatINR(ticket.principalAmount)}
                  </td>
                  <td className="whitespace-nowrap">
                    {dayLabel.format(new Date(ticket.issueDate))}
                  </td>
                  <td>
                    <StatusBadge status={ticket.status} />
                  </td>
                </tr>
              ))}
            </DataTable>
          ) : (
            <WorkspaceState
              icon={ClipboardList}
              title={tickets ? "No pawn tickets yet" : "Issued tickets unavailable"}
            />
          )}
        </section>
      )}
      {paymentsVisible && (
        <section className={panel} aria-labelledby="recent-payments">
          <h2 className="p-5 sm:p-6 pb-4 text-[18px] font-bold text-foreground" id="recent-payments">
            Recent payments
          </h2>
          {payments?.length ? (
            <DataTable
              title="Recent payments"
              columns={[
                { label: "Customer" },
                { label: "Ticket" },
                { label: "Received" },
                { label: "Allocation" },
                { label: "Amount", numeric: true },
              ]}
            >
              {payments.map((payment) => (
                <tr key={payment.id}>
                  <td>{ticketMap.get(payment.ticketNumber) ?? "—"}</td>
                  <td className="font-semibold text-foreground">{payment.ticketNumber}</td>
                  <td className="whitespace-nowrap">
                    {dayLabel.format(new Date(payment.receivedAt))}
                  </td>
                  <td>
                    <span className="inline-flex rounded-md bg-muted px-2 py-0.5 text-xs font-semibold capitalize text-muted-foreground">
                      {payment.allocation}
                    </span>
                  </td>
                  <td className="whitespace-nowrap text-right tabular-nums font-semibold">
                    {formatINR(payment.amountPaise / 100)}
                  </td>
                </tr>
              ))}
            </DataTable>
          ) : (
            <WorkspaceState
              icon={Inbox}
              title={payments ? "No payments yet" : "Payment history unavailable"}
            />
          )}
        </section>
      )}
    </>
  );
}

export function DashboardPage({ report = false }: { report?: boolean }) {
  const context = useWorkspace(report ? "reports:read" : "dashboard:read");
  const { shop, demo, allowed } = context;
  const query = useDemoWorkspace({ ...context, demo: demo && allowed });
  const [period, setPeriod] = useState<Period>("Last 7 days");
  const now = new Date();

  if (!allowed)
    return (
      <WorkspaceState
        icon={ShieldAlert}
        title={report ? "Reports access denied" : "Overview access denied"}
      />
    );
  if (report && !demo) return <WorkspaceState title="Financial reports unavailable" />;
  if (demo && query.isPending) return <LoadingState label="Loading overview" />;
  if (demo && query.isError)
    return (
      <div className={panel}>
        <WorkspaceState
          title="Could not load overview"
          description="The demo session may have expired."
          action={<Retry run={() => void query.refetch()} />}
        />
      </div>
    );

  const data = demo ? query.data : undefined;
  const days = reportDays(period, now);
  const points = data && periodData(data, days);
  const received = points?.reduce((sum, day) => sum + day.received, 0);
  const overdue = data?.pawnTickets.filter((ticket) => ticket.status === "overdue");
  return (
    <div className="space-y-6">
      <PageHeader
        title={report ? "Cash flow report" : "Overview"}
        description={
          data
            ? days.length === 1
              ? dayLabel.format(now)
              : days
                  .map((day) => tickFormatter.format(new Date(day)))
                  .filter((_, index) => index === 0 || index === days.length - 1)
                  .join(" – ")
            : dayLabel.format(now)
        }
        action={
          <div className="flex flex-wrap items-center gap-2.5">
            {data && (
              <label className="border-border bg-surface text-muted-foreground hover:text-foreground flex h-[44px] items-center gap-2 rounded-lg border px-3 text-sm transition-colors focus-within:ring-2 focus-within:ring-ring/25">
                <CalendarDays size={16} aria-hidden="true" className="text-[#98A2B3]" />
                <span className="sr-only">Reporting period</span>
                <select
                  value={period}
                  onChange={(event) => setPeriod(event.target.value as Period)}
                  className="text-foreground bg-transparent font-semibold outline-none cursor-pointer text-sm"
                >
                  {periods.map((option) => (
                    <option key={option}>{option}</option>
                  ))}
                </select>
              </label>
            )}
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
      <Summary data={data} received={received} />
      <div
        className={cn(
          "grid items-start gap-5 sm:gap-6",
          !report && "xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]",
        )}
      >
        <CashFlow points={points} />
        {!report && (
          <section className={panel} aria-labelledby="attention">
            <h2 className="border-border border-b px-5 py-4 text-[18px] font-bold text-foreground" id="attention">
              Requires attention
            </h2>
            {overdue?.length ? (
              <ul className="divide-border divide-y">
                {overdue.map((ticket) => (
                  <li
                    key={ticket.id}
                    className="flex items-center justify-between px-5 py-3.5 text-sm hover:bg-[#F7F8FA] transition-colors duration-150"
                  >
                    <span className="font-semibold text-foreground">{ticket.ticketNumber}</span>
                    <StatusBadge status="overdue" />
                  </li>
                ))}
              </ul>
            ) : (
              <WorkspaceState
                icon={Inbox}
                title={overdue ? "No flagged tickets" : "Attention feed unavailable"}
              />
            )}
          </section>
        )}
      </div>
      {!report && (
        <RecentActivity
          data={data}
          ticketsVisible={can(shop, "pawns:read")}
          paymentsVisible={can(shop, "payments:read")}
        />
      )}
    </div>
  );
}
