import { ClipboardList, CreditCard, Package, ShieldAlert } from "lucide-react";
import { useState } from "react";

import { cn } from "../../lib/utils.js";
import { useDemoWorkspace, useWorkspace } from "./app-layout.js";
import {
  DataTable,
  dayLabel,
  field,
  formatINR,
  LoadingState,
  PageHeader,
  panel,
  Retry,
  WorkspaceState,
} from "./workspace-ui.js";

export function PaymentsPage() {
  const context = useWorkspace("payments:read");
  const { allowed, demo } = context;
  const query = useDemoWorkspace({ ...context, demo: demo && allowed });
  if (!allowed) return <WorkspaceState icon={ShieldAlert} title="Payment access denied" />;
  if (!demo) return <WorkspaceState icon={CreditCard} title="Payment history unavailable" />;
  if (query.isPending) return <LoadingState label="Loading payments" />;
  if (query.isError)
    return (
      <WorkspaceState
        title="Could not load payments"
        action={<Retry run={() => void query.refetch()} />}
      />
    );
  const { dashboard, pawnTickets } = query.data;
  const customers = new Map(
    pawnTickets.map((ticket) => [ticket.ticketNumber, ticket.customerName]),
  );
  const amount = dashboard.payments.reduce((total, payment) => total + payment.amountPaise, 0);
  return (
    <div className="space-y-6">
      <PageHeader title="Payments" description="Repayments recorded in this demo workspace." />
      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-5 sm:p-6 pb-4">
          <h2 className="text-[18px] font-bold text-foreground">Payment history</h2>
          <span className="text-sm font-bold tabular-nums text-foreground">
            {formatINR(amount / 100)} received
          </span>
        </div>
        {dashboard.payments.length ? (
          <DataTable
            title="Payment history"
            columns={[
              { label: "Customer" },
              { label: "Ticket" },
              { label: "Received" },
              { label: "Allocation" },
              { label: "Amount", numeric: true },
            ]}
          >
            {[...dashboard.payments]
              .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
              .map((payment) => (
                <tr key={payment.id}>
                  <td>{customers.get(payment.ticketNumber) ?? "—"}</td>
                  <td className="font-semibold text-foreground">{payment.ticketNumber}</td>
                  <td className="whitespace-nowrap">
                    {dayLabel.format(new Date(payment.receivedAt))}
                  </td>
                  <td>
                    <span className="inline-flex rounded-md bg-muted px-2 py-0.5 text-xs font-semibold capitalize text-muted-foreground">
                      {payment.allocation}
                    </span>
                  </td>
                  <td className="text-right tabular-nums font-semibold text-foreground">
                    {formatINR(payment.amountPaise / 100)}
                  </td>
                </tr>
              ))}
          </DataTable>
        ) : (
          <WorkspaceState icon={CreditCard} title="No payments recorded" />
        )}
      </section>
    </div>
  );
}

export function InventoryPage() {
  const context = useWorkspace("inventory:read");
  const { allowed, demo } = context;
  const query = useDemoWorkspace({ ...context, demo: demo && allowed });
  const [search, setSearch] = useState("");
  const [metal, setMetal] = useState("");
  if (!allowed) return <WorkspaceState icon={ShieldAlert} title="Inventory access denied" />;
  if (!demo) return <WorkspaceState icon={Package} title="Live inventory unavailable" />;
  if (query.isPending) return <LoadingState label="Loading inventory" />;
  if (query.isError)
    return (
      <WorkspaceState
        title="Could not load inventory"
        action={<Retry run={() => void query.refetch()} />}
      />
    );
  const { dashboard, pawnTickets } = query.data;
  const searchTerm = search.trim().toLowerCase();
  const items = pawnTickets.filter(
    (ticket) =>
      dashboard.heldTicketIds.includes(ticket.id) &&
      (!metal || ticket.itemType === metal) &&
      [ticket.itemName, ticket.ticketNumber, ticket.customerName].some((value) =>
        value.toLowerCase().includes(searchTerm),
      ),
  );

  return (
    <div className="space-y-6">
      <PageHeader title="Inventory" description="Collateral held in this demo workspace." />
      <section className={panel}>
        <div className="flex flex-wrap gap-3 p-5 sm:p-6 pb-4">
          <input
            aria-label="Search pledged items"
            placeholder="Search item, ticket or customer"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className={cn(field, "sm:max-w-xs")}
          />
          <select
            aria-label="Filter by metal"
            value={metal}
            onChange={(event) => setMetal(event.target.value)}
            className={cn(field, "sm:w-36")}
          >
            <option value="">All metals</option>
            <option value="gold">Gold</option>
            <option value="silver">Silver</option>
          </select>
        </div>
        {items.length ? (
          <DataTable
            title="Held collateral"
            minWidth="min-w-[40rem]"
            columns={[
              { label: "Pledged item" },
              { label: "Ticket" },
              { label: "Customer" },
              { label: "Purity" },
              { label: "Weight", numeric: true },
              { label: "Pledged" },
            ]}
          >
            {items.map((ticket) => (
              <tr key={ticket.id}>
                <td className="font-semibold text-foreground">{ticket.itemName}</td>
                <td>{ticket.ticketNumber}</td>
                <td>{ticket.customerName}</td>
                <td>{ticket.purity}</td>
                <td className="whitespace-nowrap text-right tabular-nums font-semibold">
                  {ticket.weightGrams.toLocaleString("en-IN")} g
                </td>
                <td className="whitespace-nowrap">{dayLabel.format(new Date(ticket.issueDate))}</td>
              </tr>
            ))}
          </DataTable>
        ) : (
          <WorkspaceState
            icon={ClipboardList}
            title={search || metal ? "No matching items" : "No pledged items held"}
          />
        )}
      </section>
    </div>
  );
}
