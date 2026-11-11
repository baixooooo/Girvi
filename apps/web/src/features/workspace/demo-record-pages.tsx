import type { InventoryItemRecord, PaymentRecord } from "@girvii/contracts";
import { useQuery } from "@tanstack/react-query";
import { ClipboardList, CreditCard, Image as ImageIcon, Plus, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";

import { Button } from "../../components/ui/button.js";
import { cn } from "../../lib/utils.js";
import { useDemoWorkspace, useWorkspace } from "./app-layout.js";
import { listRecords, useDebounced } from "./operations-api.js";
import { RecordPaymentDialog } from "./repayment-dialog.js";
import { can, shopPath } from "./workspace-navigation.js";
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
  const { shop, user, allowed, demo } = context;
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebounced(search, 300);
  const [isRecordOpen, setIsRecordOpen] = useState(false);

  // 1. Live tenant query
  const liveQuery = useQuery({
    queryKey: ["workspace", user.id, shop.shopId, "payments", debouncedSearch],
    queryFn: ({ signal }) => listRecords<PaymentRecord>(shop.shopId, "payments", debouncedSearch, 1, signal),
    enabled: allowed && !demo,
  });

  // 2. Demo workspace query
  const demoQuery = useDemoWorkspace({ ...context, demo: demo && allowed });

  if (!allowed) return <WorkspaceState icon={ShieldAlert} title="Payment access denied" />;

  const isPending = demo ? demoQuery.isPending : liveQuery.isPending;
  const isError = demo ? demoQuery.isError : liveQuery.isError;
  const refetch = demo ? () => void demoQuery.refetch() : () => void liveQuery.refetch();

  if (isPending) return <LoadingState label="Loading payments" />;
  if (isError) return <WorkspaceState title="Could not load payments" action={<Retry run={refetch} />} />;

  let payments: {
    id: string;
    ticketNumber: string;
    customerName: string;
    receivedAt: string;
    allocation: string;
    amountPaise: number;
    paymentMethod?: string;
    reference?: string;
  }[] = [];

  let totalAmount = 0;

  if (demo && demoQuery.data) {
    const { dashboard, pawnTickets } = demoQuery.data;
    const customers = new Map(
      pawnTickets.map((ticket) => [ticket.ticketNumber, ticket.customerName]),
    );
    payments = dashboard.payments.map((p) => ({
      id: p.id,
      ticketNumber: p.ticketNumber,
      customerName: customers.get(p.ticketNumber) || "Customer",
      receivedAt: p.receivedAt,
      allocation: p.allocation,
      amountPaise: p.amountPaise,
      paymentMethod: "cash",
      reference: p.id.slice(0, 8),
    }));
    totalAmount = payments.reduce((sum, p) => sum + p.amountPaise, 0);
  } else if (liveQuery.data) {
    payments = liveQuery.data.records.map((p) => ({
      id: p.id,
      ticketNumber: p.ticketReference,
      customerName: p.customerName,
      receivedAt: p.paymentDate || p.createdAt,
      allocation: "principal & interest",
      amountPaise: Number(p.amountPaise),
      paymentMethod: p.paymentMethod,
      reference: p.transactionReference || p.id.slice(0, 8),
    }));
    totalAmount = payments.reduce((sum, p) => sum + p.amountPaise, 0);
  }

  const canRecord = can(shop, "payments:create") || can(shop, "pawns:update");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments"
        description="Repayment history recorded across pawnshop pledges."
        action={
          canRecord ? (
            <Button onClick={() => setIsRecordOpen(true)} className="h-[44px] gap-2">
              <Plus className="h-4 w-4" /> Record repayment
            </Button>
          ) : undefined
        }
      />

      <section className={panel}>
        <div className="flex flex-wrap items-center justify-between gap-3 p-5 sm:p-6 pb-4">
          <div className="flex items-center gap-3">
            <h2 className="text-[18px] font-bold text-foreground">Payment history</h2>
            <input
              aria-label="Search payments"
              placeholder="Search ticket, customer or ref..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className={cn(field, "h-9 text-xs sm:w-60")}
            />
          </div>
          <span className="text-sm font-bold tabular-nums text-foreground">
            {formatINR(totalAmount / 100)} total received
          </span>
        </div>

        {payments.length ? (
          <DataTable
            title="Payment history"
            columns={[
              { label: "Customer" },
              { label: "Ticket" },
              { label: "Method" },
              { label: "Reference" },
              { label: "Received" },
              { label: "Amount", numeric: true },
            ]}
          >
            {[...payments]
              .sort((a, b) => b.receivedAt.localeCompare(a.receivedAt))
              .map((payment) => (
                <tr key={payment.id}>
                  <td className="font-medium text-foreground">{payment.customerName}</td>
                  <td className="font-semibold text-foreground">{payment.ticketNumber}</td>
                  <td>
                    <span className="inline-flex rounded-md bg-muted px-2 py-0.5 text-xs font-semibold capitalize text-muted-foreground">
                      {payment.paymentMethod || "cash"}
                    </span>
                  </td>
                  <td className="text-xs text-muted-foreground tabular-nums">
                    {payment.reference || "—"}
                  </td>
                  <td className="whitespace-nowrap text-xs text-muted-foreground">
                    {dayLabel.format(new Date(payment.receivedAt))}
                  </td>
                  <td className="text-right tabular-nums font-semibold text-foreground">
                    {formatINR(payment.amountPaise / 100)}
                  </td>
                </tr>
              ))}
          </DataTable>
        ) : (
          <WorkspaceState
            icon={CreditCard}
            title={search ? "No matching payments found" : "No payments recorded yet"}
            description="When repayments are received towards pledged collateral, they will be tracked here."
          />
        )}
      </section>

      {/* Repayment Dialog */}
      <RecordPaymentDialog
        isOpen={isRecordOpen}
        onClose={() => setIsRecordOpen(false)}
      />
    </div>
  );
}

export function InventoryPage() {
  const context = useWorkspace("inventory:read");
  const { shop, user, allowed, demo } = context;
  const [search, setSearch] = useState("");
  const [metal, setMetal] = useState("");
  const [category, setCategory] = useState("");
  const debouncedSearch = useDebounced(search, 300);

  // 1. Live tenant query
  const liveQuery = useQuery({
    queryKey: ["workspace", user.id, shop.shopId, "inventory", debouncedSearch, metal, category],
    queryFn: ({ signal }) =>
      listRecords<InventoryItemRecord>(
        shop.shopId,
        "inventory",
        debouncedSearch,
        1,
        signal,
        undefined,
        { metal: metal || undefined, category: category || undefined },
      ),
    enabled: allowed && !demo,
  });

  // 2. Demo workspace query
  const demoQuery = useDemoWorkspace({ ...context, demo: demo && allowed });

  if (!allowed) return <WorkspaceState icon={ShieldAlert} title="Inventory access denied" />;

  const isPending = demo ? demoQuery.isPending : liveQuery.isPending;
  const isError = demo ? demoQuery.isError : liveQuery.isError;
  const refetch = demo ? () => void demoQuery.refetch() : () => void liveQuery.refetch();

  if (isPending) return <LoadingState label="Loading inventory" />;
  if (isError) return <WorkspaceState title="Could not load inventory" action={<Retry run={refetch} />} />;

  let items: {
    id: string;
    itemName: string;
    category?: string;
    ticketNumber: string;
    pawnDraftId?: string;
    customerName: string;
    itemType: string;
    purity: string;
    weightGrams: number | string;
    issueDate: string;
    storageReference?: string;
    photos?: string[];
  }[] = [];

  if (demo && demoQuery.data) {
    const { dashboard, pawnTickets } = demoQuery.data;
    const searchTerm = debouncedSearch.trim().toLowerCase();
    items = pawnTickets
      .filter(
        (ticket) =>
          dashboard.heldTicketIds.includes(ticket.id) &&
          (!metal || ticket.itemType === metal) &&
          [ticket.itemName, ticket.ticketNumber, ticket.customerName].some((value) =>
            value.toLowerCase().includes(searchTerm),
          ),
      )
      .map((t) => ({
        id: t.id,
        itemName: t.itemName,
        category: "ornament",
        ticketNumber: t.ticketNumber,
        customerName: t.customerName,
        itemType: t.itemType,
        purity: t.purity,
        weightGrams: t.weightGrams,
        issueDate: t.issueDate,
        storageReference: "Main Safe",
      }));
  } else if (liveQuery.data) {
    items = liveQuery.data.records.map((item) => ({
      id: item.id,
      itemName: item.description,
      category: item.category,
      ticketNumber: item.reference,
      pawnDraftId: item.pawnDraftId,
      customerName: item.customerName,
      itemType: item.metal,
      purity: item.purity || "—",
      weightGrams: item.grossWeight ? `${item.grossWeight} g` : "—",
      issueDate: item.pledgeDate,
      storageReference: item.storageReference || "Locker",
      photos: item.photos,
    }));
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory"
        description="Custody and collateral items held against active pawn tickets."
      />

      <section className={panel}>
        <div className="flex flex-wrap gap-3 p-5 sm:p-6 pb-4">
          <input
            aria-label="Search pledged items"
            placeholder="Search item, ticket or customer..."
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
            <option value="other">Other</option>
          </select>

          <select
            aria-label="Filter by category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className={cn(field, "sm:w-36")}
          >
            <option value="">All categories</option>
            <option value="ring">Rings</option>
            <option value="necklace">Necklaces</option>
            <option value="bangle">Bangles</option>
            <option value="chain">Chains</option>
            <option value="earring">Earrings</option>
            <option value="coin">Coins</option>
            <option value="bar">Bars</option>
            <option value="other">Other</option>
          </select>
        </div>

        {items.length ? (
          <DataTable
            title="Held collateral"
            minWidth="min-w-[44rem]"
            columns={[
              { label: "Item" },
              { label: "Ticket" },
              { label: "Customer" },
              { label: "Metal / Purity" },
              { label: "Weight", numeric: true },
              { label: "Storage" },
              { label: "Pledged" },
            ]}
          >
            {items.map((item) => (
              <tr key={item.id}>
                <td>
                  <div className="flex items-center gap-2.5">
                    {item.photos && item.photos[0] ? (
                      <img
                        src={item.photos[0]}
                        alt={item.itemName}
                        className="h-8 w-8 rounded-md object-cover border border-border shrink-0"
                      />
                    ) : (
                      <div className="flex h-8 w-8 items-center justify-center rounded-md bg-muted text-muted-foreground shrink-0">
                        <ImageIcon className="h-4 w-4" />
                      </div>
                    )}
                    <div>
                      <div className="font-semibold text-foreground">{item.itemName}</div>
                      {item.category && item.category !== "other" && (
                        <div className="text-[11px] text-muted-foreground capitalize">
                          {item.category}
                        </div>
                      )}
                    </div>
                  </div>
                </td>
                <td>
                  {item.pawnDraftId ? (
                    <Link
                      to={shopPath(shop.shopId, `pawns/${item.pawnDraftId}`)}
                      className="font-medium text-foreground hover:underline"
                    >
                      {item.ticketNumber}
                    </Link>
                  ) : (
                    <span className="font-medium text-foreground">{item.ticketNumber}</span>
                  )}
                </td>
                <td className="font-medium">{item.customerName}</td>
                <td>
                  <div className="flex items-center gap-1.5">
                    <span className="inline-flex rounded-md bg-muted px-2 py-0.5 text-xs font-semibold capitalize text-muted-foreground">
                      {item.itemType}
                    </span>
                    <span className="text-xs text-muted-foreground">{item.purity}</span>
                  </div>
                </td>
                <td className="whitespace-nowrap text-right tabular-nums font-semibold">
                  {typeof item.weightGrams === "number"
                    ? `${item.weightGrams.toLocaleString("en-IN")} g`
                    : item.weightGrams}
                </td>
                <td className="text-xs text-muted-foreground">{item.storageReference || "—"}</td>
                <td className="whitespace-nowrap text-xs text-muted-foreground">
                  {dayLabel.format(new Date(item.issueDate))}
                </td>
              </tr>
            ))}
          </DataTable>
        ) : (
          <WorkspaceState
            icon={ClipboardList}
            title={search || metal || category ? "No matching items found" : "No pledged items held in custody"}
            description="When pawn tickets are recorded, pledged items and their custody location will be displayed here."
          />
        )}
      </section>
    </div>
  );
}
