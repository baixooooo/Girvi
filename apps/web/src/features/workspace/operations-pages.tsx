import {
  type CollateralItem,
  type CustomerDetailRecord,
  customerInput,
  type CustomerRecord,
  type LoanQuoteDto,
  type PawnDraft,
  type PawnDraftInput,
  pawnDraftInput,
} from "@girvii/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import {
  CheckCircle2,
  ClipboardList,
  CreditCard,
  FileCheck,
  Image as ImageIcon,
  Lock,
  MapPin,
  Package,
  Phone,
  Plus,
  Printer,
  Search,
  ShieldAlert,
  Trash2,
  Unlock,
  UserCheck,
  Users,
} from "lucide-react";
import { useAnimate, useReducedMotion } from "motion/react";
import { type FormEvent, type ReactNode, useEffect, useId, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import type { ZodIssue } from "zod";

import { Button, buttonVariants } from "../../components/ui/button.js";
import { ImageUploader } from "../../components/ui/image-uploader.js";
import { apiClient } from "../../lib/api-client.js";
import { cn } from "../../lib/utils.js";
import { useWorkspace } from "./app-layout.js";
import { getRecords, listRecords, recordsPath, useDebounced } from "./operations-api.js";
import { PrintablePawnTicketDialog } from "./printable-documents.js";
import { RecordPaymentDialog } from "./repayment-dialog.js";
import { can, shopPath } from "./workspace-navigation.js";
import {
  DataTable,
  dayLabel,
  field,
  formatINR,
  iconButton,
  LoadingState,
  PageHeader,
  panel,
  Retry,
  shopTimeZone,
  StatusBadge,
  WorkspaceState,
} from "./workspace-ui.js";

function recordError(error: unknown) {
  if (isAxiosError(error)) {
    const status = error.response?.status;
    if (status === 403) return "You do not have access to this operation.";
    if (status === 404) return "This record could not be found.";
    if (status === 409) return "This ticket reference is already in use.";
    if (status === 503) return "Operational storage is unavailable.";
  }
  return error instanceof Error ? error.message : "The requested action could not be completed.";
}

function Denied() {
  return (
    <WorkspaceState
      icon={ShieldAlert}
      title="Access restricted"
      description="You do not have the required permissions for this operational view."
    />
  );
}

function ReadError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <WorkspaceState
      title="Could not load records"
      description={recordError(error)}
      action={<Retry run={retry} />}
    />
  );
}

function useRecords<T>(resource: string, allowed: boolean, customerId?: string) {
  const { shop, user } = useWorkspace();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const debounced = useDebounced(search);
  const query = useQuery({
    queryKey: ["workspace", user.id, shop.shopId, resource, debounced, page, customerId],
    queryFn: ({ signal }) =>
      listRecords<T>(shop.shopId, resource, debounced, page, signal, customerId),
    enabled: allowed,
  });
  return { query, search, setSearch, page, setPage };
}

function useRecord<T>(resource: string, id: string | undefined, allowed: boolean) {
  const { shop, user } = useWorkspace();
  return useQuery({
    queryKey: ["workspace", user.id, shop.shopId, resource, id],
    queryFn: ({ signal }) => getRecords<T>(shop.shopId, resource + "/" + id, signal),
    enabled: allowed && Boolean(id),
  });
}

function SearchInput({
  value,
  setValue,
  label,
}: {
  value: string;
  setValue: (value: string) => void;
  label: string;
}) {
  return (
    <div className="relative">
      <Search
        size={17}
        className="text-muted-foreground pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2"
        aria-hidden="true"
      />
      <input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={label}
        aria-label={label}
        className={cn(field, "pl-10 text-sm")}
      />
    </div>
  );
}

function Pagination({
  page,
  hasNext,
  setPage,
}: {
  page: number;
  hasNext: boolean;
  setPage: (updater: (page: number) => number) => void;
}) {
  if (page === 1 && !hasNext) return null;
  return (
    <div className="border-border flex items-center justify-between border-t p-4 text-xs font-semibold sm:px-5">
      <span className="text-muted-foreground">Page {page}</span>
      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          className="bg-surface h-9 text-xs"
          disabled={page <= 1}
          onClick={() => setPage((current) => Math.max(1, current - 1))}
        >
          Previous
        </Button>
        <Button
          variant="outline"
          size="sm"
          className="bg-surface h-9 text-xs"
          disabled={!hasNext}
          onClick={() => setPage((current) => current + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}

export function CustomersPage() {
  const { shop, allowed } = useWorkspace("customers:read");
  const { query, search, setSearch, page, setPage } = useRecords<CustomerRecord>(
    "customers",
    allowed,
  );
  if (!allowed) return <Denied />;
  return (
    <div className="space-y-5">
      <PageHeader
        title="Customers"
        description="Pawnshop patrons and contact records."
        action={
          can(shop, "customers:create") && (
            <Link
              to={shopPath(shop.shopId, "customers/new")}
              className={buttonVariants({ className: "h-[44px] gap-2" })}
            >
              <Plus size={17} aria-hidden="true" />
              Add customer
            </Link>
          )
        }
      />
      <section className={panel} aria-label="Customer records">
        <div className="p-4 sm:p-5">
          <SearchInput
            value={search}
            setValue={setSearch}
            label="Search customers by name, phone or city..."
          />
        </div>
        {query.isPending ? (
          <div className="p-5">
            <LoadingState label="Loading customers" />
          </div>
        ) : query.isError ? (
          <ReadError error={query.error} retry={() => void query.refetch()} />
        ) : query.data.records.length ? (
          <DataTable
            title="Customers"
            columns={[
              { label: "Customer" },
              { label: "Phone" },
              { label: "Location" },
              { label: "Added" },
            ]}
          >
            {query.data.records.map((customer) => (
              <tr key={customer.id}>
                <td>
                  <div className="flex items-center gap-3">
                    {customer.photoUrl ? (
                      <img
                        src={customer.photoUrl}
                        alt={customer.name}
                        className="border-border h-9 w-9 shrink-0 rounded-full border object-cover"
                      />
                    ) : (
                      <div className="bg-accent/15 text-accent-foreground flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-bold">
                        {customer.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <Link
                        to={shopPath(shop.shopId, "customers/" + customer.id)}
                        className="text-foreground font-bold hover:underline"
                      >
                        {customer.name}
                      </Link>
                      {customer.identityType && (
                        <div className="text-muted-foreground text-[11px] uppercase tracking-wider">
                          {customer.identityType}{" "}
                          {customer.identityNumberLast4
                            ? `••••${customer.identityNumberLast4}`
                            : ""}
                        </div>
                      )}
                    </div>
                  </div>
                </td>
                <td className="text-foreground whitespace-nowrap font-medium tabular-nums">
                  {customer.phone || customer.alternatePhone || "—"}
                </td>
                <td>
                  {customer.city ? (
                    <span>
                      {customer.city}
                      {customer.state ? `, ${customer.state}` : ""}
                    </span>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="text-muted-foreground whitespace-nowrap text-xs">
                  {dayLabel.format(new Date(customer.createdAt))}
                </td>
              </tr>
            ))}
          </DataTable>
        ) : (
          <WorkspaceState
            icon={Users}
            title={search ? "No matching customers found" : "No customers registered yet"}
            description="Register customers to issue pawn tickets, track collateral, and log repayments."
          />
        )}
        {query.data && <Pagination page={page} hasNext={query.data.hasNext} setPage={setPage} />}
      </section>
    </div>
  );
}

export function CustomerPage() {
  const { customerId } = useParams();
  const { shop, allowed } = useWorkspace("customers:read");
  const query = useRecord<CustomerDetailRecord>("customers", customerId, allowed);
  const [activeTab, setActiveTab] = useState<"tickets" | "collateral" | "payments" | "overview">(
    "tickets",
  );

  if (!allowed) return <Denied />;
  if (query.isPending) return <LoadingState label="Loading customer profile" />;
  if (query.isError) return <ReadError error={query.error} retry={() => void query.refetch()} />;

  const customer = query.data;
  const pawnTickets = customer.pawnTickets || [];
  const collateralItems = customer.collateralItems || [];
  const payments = customer.payments || [];
  const totalPrincipal = Number(customer.totalPrincipalPaise || "0");

  return (
    <div className="space-y-6">
      {/* Customer Hero Card */}
      <section className={cn(panel, "relative overflow-hidden p-6 sm:p-7")}>
        <div className="flex flex-col items-start justify-between gap-5 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            {customer.photoUrl ? (
              <img
                src={customer.photoUrl}
                alt={customer.name}
                className="border-border shadow-xs h-16 w-16 shrink-0 rounded-2xl border-2 object-cover sm:h-20 sm:w-20"
              />
            ) : (
              <div className="bg-accent/20 text-accent-foreground flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl text-2xl font-extrabold sm:h-20 sm:w-20">
                {customer.name.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-foreground text-2xl font-extrabold tracking-tight sm:text-3xl">
                  {customer.name}
                </h1>
                <span className="inline-flex rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                  Active Patron
                </span>
              </div>
              <div className="text-muted-foreground mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                {customer.phone && (
                  <span className="text-foreground inline-flex items-center gap-1.5 font-medium tabular-nums">
                    <Phone className="text-muted-foreground h-3.5 w-3.5" /> {customer.phone}
                  </span>
                )}
                {customer.alternatePhone && (
                  <span className="text-muted-foreground text-xs tabular-nums">
                    Alt: {customer.alternatePhone}
                  </span>
                )}
                {(customer.city || customer.state) && (
                  <span className="inline-flex items-center gap-1 text-xs">
                    <MapPin className="text-muted-foreground h-3.5 w-3.5" />
                    {customer.city}
                    {customer.state ? `, ${customer.state}` : ""}
                    {customer.pincode ? ` - ${customer.pincode}` : ""}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto">
            {can(shop, "pawns:create") && (
              <Link
                to={shopPath(shop.shopId, `pawns/new?customerId=${customer.id}`)}
                className={buttonVariants({ className: "h-[44px] flex-1 gap-2 sm:flex-initial" })}
              >
                <Plus className="h-4 w-4" /> New pawn ticket
              </Link>
            )}
            {can(shop, "customers:update") && (
              <Link
                to={shopPath(shop.shopId, `customers/${customer.id}/edit`)}
                className={buttonVariants({
                  variant: "outline",
                  className: "bg-surface h-[44px] flex-1 sm:flex-initial",
                })}
              >
                Edit customer
              </Link>
            )}
          </div>
        </div>

        {/* Financial Highlights */}
        <div className="border-border mt-6 grid grid-cols-2 gap-4 border-t pt-6 sm:grid-cols-4">
          <div className="border-border bg-background/50 rounded-xl border p-4">
            <span className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">
              Active Tickets
            </span>
            <div className="text-foreground mt-1 text-2xl font-bold tabular-nums">
              {customer.activeTicketCount ?? pawnTickets.length}
            </div>
          </div>

          <div className="border-border bg-background/50 rounded-xl border p-4">
            <span className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">
              Total Principal
            </span>
            <div className="text-foreground mt-1 text-2xl font-bold tabular-nums">
              {formatINR(totalPrincipal / 100)}
            </div>
          </div>

          <div className="border-border bg-background/50 rounded-xl border p-4">
            <span className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">
              Pledged Collateral
            </span>
            <div className="text-foreground mt-1 text-2xl font-bold tabular-nums">
              {collateralItems.length} {collateralItems.length === 1 ? "item" : "items"}
            </div>
          </div>

          <div className="border-border bg-background/50 rounded-xl border p-4">
            <span className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">
              Repayments Logged
            </span>
            <div className="text-foreground mt-1 text-2xl font-bold tabular-nums">
              {payments.length}
            </div>
          </div>
        </div>
      </section>

      {/* Tabs navigation */}
      <div className="border-border flex gap-2 border-b">
        {(
          [
            { id: "tickets", label: `Active Tickets (${pawnTickets.length})` },
            { id: "collateral", label: `Pledged Collateral (${collateralItems.length})` },
            { id: "payments", label: `Payment History (${payments.length})` },
            { id: "overview", label: "Identity & Notes" },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={cn(
              "-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold transition-all",
              activeTab === tab.id
                ? "border-foreground text-foreground"
                : "text-muted-foreground hover:text-foreground border-transparent",
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab 1: Pawn Tickets */}
      {activeTab === "tickets" && (
        <section className={panel}>
          {pawnTickets.length ? (
            <DataTable
              title="Active pawn tickets"
              columns={[
                { label: "Ticket Reference" },
                { label: "Pledged Items" },
                { label: "Principal", numeric: true },
                { label: "Interest Rate" },
                { label: "Pledge Date" },
                { label: "Status" },
              ]}
            >
              {pawnTickets.map((ticket) => (
                <tr key={ticket.id}>
                  <td>
                    <Link
                      to={shopPath(shop.shopId, `pawns/${ticket.id}`)}
                      className="text-foreground font-bold hover:underline"
                    >
                      {ticket.reference}
                    </Link>
                  </td>
                  <td>
                    {ticket.items.length === 1
                      ? ticket.items[0]?.description
                      : `${ticket.items.length} items`}
                  </td>
                  <td className="text-foreground text-right font-semibold tabular-nums">
                    {formatINR(Number(ticket.principalPaise) / 100)}
                  </td>
                  <td className="text-muted-foreground text-xs">
                    {ticket.rate}% {ticket.ratePeriod}
                  </td>
                  <td className="text-muted-foreground whitespace-nowrap text-xs">
                    {dayLabel.format(new Date(ticket.pledgeDate))}
                  </td>
                  <td>
                    <StatusBadge
                      status={
                        ticket.status === "settled" || ticket.status === "closed"
                          ? ticket.status
                          : ticket.status === "issued" || ticket.issuedLoanId
                            ? "active"
                            : ticket.status || "draft"
                      }
                    />
                  </td>
                </tr>
              ))}
            </DataTable>
          ) : (
            <WorkspaceState
              icon={ClipboardList}
              title="No active pawn tickets"
              description="This customer does not have any active pledges on record."
              action={
                can(shop, "pawns:create") ? (
                  <Link
                    to={shopPath(shop.shopId, `pawns/new?customerId=${customer.id}`)}
                    className={buttonVariants({ size: "sm", className: "h-9 gap-1.5" })}
                  >
                    <Plus className="h-4 w-4" /> Create pawn ticket
                  </Link>
                ) : undefined
              }
            />
          )}
        </section>
      )}

      {/* Tab 2: Pledged Collateral */}
      {activeTab === "collateral" && (
        <section className={panel}>
          {collateralItems.length ? (
            <DataTable
              title="Pledged collateral"
              columns={[
                { label: "Item Description" },
                { label: "Ticket" },
                { label: "Metal / Purity" },
                { label: "Gross / Net Weight", numeric: true },
                { label: "Storage Location" },
                { label: "Condition Notes" },
              ]}
            >
              {collateralItems.map((item) => (
                <tr key={item.id}>
                  <td>
                    <div className="flex items-center gap-3">
                      {item.photos && item.photos[0] ? (
                        <img
                          src={item.photos[0]}
                          alt={item.description}
                          className="border-border h-10 w-10 shrink-0 rounded-lg border object-cover"
                        />
                      ) : (
                        <div className="bg-muted text-muted-foreground flex h-10 w-10 shrink-0 items-center justify-center rounded-lg">
                          <ImageIcon className="h-5 w-5" />
                        </div>
                      )}
                      <div>
                        <div className="text-foreground font-semibold">{item.description}</div>
                        {item.category && item.category !== "other" && (
                          <div className="text-muted-foreground text-[11px] capitalize">
                            {item.category}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td>
                    <Link
                      to={shopPath(shop.shopId, `pawns/${item.pawnDraftId}`)}
                      className="text-foreground font-medium hover:underline"
                    >
                      {item.reference}
                    </Link>
                  </td>
                  <td>
                    <div className="flex items-center gap-1.5">
                      <span className="bg-muted text-muted-foreground inline-flex rounded-md px-2 py-0.5 text-xs font-semibold capitalize">
                        {item.metal}
                      </span>
                      <span className="text-muted-foreground text-xs">{item.purity}</span>
                    </div>
                  </td>
                  <td className="text-right font-semibold tabular-nums">
                    {item.grossWeight ? `${item.grossWeight} g` : "—"}
                    {item.netWeight ? ` (${item.netWeight} g net)` : ""}
                  </td>
                  <td className="text-muted-foreground text-xs">
                    {item.storageReference || "Main Safe"}
                  </td>
                  <td className="text-muted-foreground max-w-xs truncate text-xs">
                    {item.conditionNotes || "—"}
                  </td>
                </tr>
              ))}
            </DataTable>
          ) : (
            <WorkspaceState
              icon={Package}
              title="No collateral currently held"
              description="Pledged items associated with this customer will appear here."
            />
          )}
        </section>
      )}

      {/* Tab 3: Payment History */}
      {activeTab === "payments" && (
        <section className={panel}>
          {payments.length ? (
            <DataTable
              title="Customer payments"
              columns={[
                { label: "Ticket" },
                { label: "Payment Date" },
                { label: "Method" },
                { label: "Transaction Reference" },
                { label: "Notes" },
                { label: "Amount", numeric: true },
              ]}
            >
              {payments.map((p) => (
                <tr key={p.id}>
                  <td className="text-foreground font-semibold">{p.ticketReference}</td>
                  <td className="text-muted-foreground whitespace-nowrap text-xs">
                    {dayLabel.format(new Date(p.paymentDate || p.createdAt))}
                  </td>
                  <td>
                    <span className="bg-muted text-muted-foreground inline-flex rounded-md px-2 py-0.5 text-xs font-semibold capitalize">
                      {p.paymentMethod}
                    </span>
                  </td>
                  <td className="text-muted-foreground text-xs tabular-nums">
                    {p.transactionReference || "—"}
                  </td>
                  <td className="text-muted-foreground text-xs">{p.notes || "—"}</td>
                  <td className="text-foreground text-right font-semibold tabular-nums">
                    {formatINR(Number(p.amountPaise) / 100)}
                  </td>
                </tr>
              ))}
            </DataTable>
          ) : (
            <WorkspaceState
              icon={CreditCard}
              title="No repayments recorded"
              description="No repayments have been posted for this customer yet."
            />
          )}
        </section>
      )}

      {/* Tab 4: Overview & Notes */}
      {activeTab === "overview" && (
        <section className={cn(panel, "space-y-6 p-6")}>
          <div>
            <h2 className="text-foreground mb-4 text-[17px] font-bold">
              Contact & Identity Details
            </h2>
            <dl className="grid gap-5 sm:grid-cols-2 md:grid-cols-3">
              {[
                ["Primary Mobile", customer.phone],
                ["Alternate Mobile", customer.alternatePhone],
                ["Date of Birth", customer.dateOfBirth],
                ["Street Address", customer.address],
                ["City", customer.city],
                ["State", customer.state],
                ["PIN Code", customer.pincode],
                [
                  "Identity Verification",
                  customer.identityType
                    ? `${customer.identityType.toUpperCase()}${customer.identityNumberLast4 ? ` ending in ${customer.identityNumberLast4}` : ""}`
                    : undefined,
                ],
                ["Customer Since", dayLabel.format(new Date(customer.createdAt))],
              ].map(([label, value]) => (
                <div key={label} className="border-border bg-background/50 rounded-xl border p-3.5">
                  <dt className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">
                    {label}
                  </dt>
                  <dd className="text-foreground mt-1 text-[15px] font-medium">{value || "—"}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="border-border border-t pt-5">
            <h3 className="text-foreground mb-2 text-sm font-bold">Customer Notes</h3>
            <p className="text-foreground bg-background/50 border-border whitespace-pre-wrap rounded-xl border p-4 text-sm leading-relaxed">
              {customer.notes || "No notes recorded for this customer."}
            </p>
          </div>
        </section>
      )}
    </div>
  );
}

export function EditCustomerPage() {
  const { customerId } = useParams();
  const { allowed } = useWorkspace("customers:update");
  const query = useRecord<CustomerRecord>("customers", customerId, allowed);
  if (!allowed) return <Denied />;
  if (query.isPending) return <LoadingState label="Loading customer" />;
  if (query.isError) return <ReadError error={query.error} retry={() => void query.refetch()} />;
  return <CustomerForm key={query.data.id} original={query.data} />;
}

export function NewCustomerPage() {
  const { allowed } = useWorkspace("customers:create");
  return allowed ? <CustomerForm /> : <Denied />;
}

function InputLabel({
  label,
  name,
  error,
  attempt,
  children,
}: {
  label: string;
  name: string;
  error?: string;
  attempt: number;
  children: (errorId?: string) => ReactNode;
}) {
  const id = useId();
  const reduced = useReducedMotion();
  const [scope, animate] = useAnimate<HTMLDivElement>();
  useEffect(() => {
    if (!error || reduced || !scope.current) return;
    const animation = animate(scope.current, { x: [0, -5, 5, -3, 3, 0] }, { duration: 0.28 });
    return () => animation.stop();
  }, [animate, attempt, error, reduced, scope]);
  return (
    <div>
      <div ref={scope}>
        <label htmlFor={name} className="text-foreground mb-1.5 block text-[14px] font-medium">
          {label}
        </label>
        {children(error ? id : undefined)}
      </div>
      {error && (
        <p className="mt-1.5 text-[13px] font-medium text-[#DC2626]" id={id}>
          {error}
        </p>
      )}
    </div>
  );
}

function getErrors(issues: ZodIssue[]) {
  return Object.fromEntries(issues.map(({ path, message }) => [path.join("."), message]));
}

function CustomerForm({ original }: { original?: CustomerRecord }) {
  const { shop, user } = useWorkspace();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [photoUrl, setPhotoUrl] = useState<string>(original?.photoUrl || "");
  const [identityType, setIdentityType] = useState<string>(original?.identityType || "");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [attempt, setAttempt] = useState(0);

  const mutation = useMutation({
    mutationFn: async (data: ReturnType<typeof customerInput.parse>) => {
      const path = recordsPath(shop.shopId, "customers" + (original ? "/" + original.id : ""));
      const response = await apiClient.request<{ data: CustomerRecord }>({
        url: path,
        method: original ? "PATCH" : "POST",
        data: {
          ...data,
          photoUrl,
        },
      });
      return response.data.data;
    },
    onSuccess: (record) => {
      void queryClient.invalidateQueries({ queryKey: ["workspace", user.id, shop.shopId] });
      toast.success(original ? "Customer updated." : "Customer added.");
      navigate(
        shopPath(shop.shopId, can(shop, "customers:read") ? "customers/" + record.id : "customers"),
      );
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending) return;
    const raw = Object.fromEntries(new FormData(event.currentTarget));
    const parsed = customerInput.safeParse({
      ...raw,
      photoUrl,
      identityType,
    });
    setAttempt((count) => count + 1);
    setErrors(parsed.success ? {} : getErrors(parsed.error.issues));
    if (parsed.success) mutation.mutate(parsed.data);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title={original ? "Edit customer" : "Add customer"}
        description="Register borrower contact details, identity metadata and optional photograph."
      />

      <form noValidate className="space-y-6" onSubmit={submit}>
        {/* Section 1: Photograph & Primary Identity */}
        <section className={cn(panel, "space-y-5 p-6")}>
          <h2 className="text-foreground text-[17px] font-bold">Basic Information</h2>

          <div className="grid items-start gap-5 sm:grid-cols-2">
            <InputLabel label="Full Name *" name="name" error={errors.name} attempt={attempt}>
              {(errorId) => (
                <input
                  id="name"
                  name="name"
                  type="text"
                  required
                  defaultValue={original?.name}
                  maxLength={150}
                  placeholder="e.g. Ramesh Kumar"
                  aria-invalid={Boolean(errorId)}
                  aria-describedby={errorId}
                  className={field}
                />
              )}
            </InputLabel>

            <InputLabel
              label="Date of Birth"
              name="dateOfBirth"
              error={errors.dateOfBirth}
              attempt={attempt}
            >
              {(errorId) => (
                <input
                  id="dateOfBirth"
                  name="dateOfBirth"
                  type="date"
                  defaultValue={original?.dateOfBirth}
                  aria-invalid={Boolean(errorId)}
                  aria-describedby={errorId}
                  className={field}
                />
              )}
            </InputLabel>
          </div>

          <div>
            <ImageUploader
              label="Customer Photograph (Optional)"
              description="PNG, JPG or WebP up to 5MB. Captures with camera supported."
              value={photoUrl}
              onChange={(val) => setPhotoUrl(val as string)}
              multiple={false}
            />
          </div>
        </section>

        {/* Section 2: Contact & Address */}
        <section className={cn(panel, "space-y-5 p-6")}>
          <h2 className="text-foreground text-[17px] font-bold">Contact & Address</h2>

          <div className="grid gap-5 sm:grid-cols-2">
            <InputLabel label="Mobile Number" name="phone" error={errors.phone} attempt={attempt}>
              {(errorId) => (
                <input
                  id="phone"
                  name="phone"
                  type="tel"
                  defaultValue={original?.phone}
                  maxLength={20}
                  placeholder="+91 98765 43210"
                  aria-invalid={Boolean(errorId)}
                  aria-describedby={errorId}
                  className={field}
                />
              )}
            </InputLabel>

            <InputLabel
              label="Alternate Mobile"
              name="alternatePhone"
              error={errors.alternatePhone}
              attempt={attempt}
            >
              {(errorId) => (
                <input
                  id="alternatePhone"
                  name="alternatePhone"
                  type="tel"
                  defaultValue={original?.alternatePhone}
                  maxLength={20}
                  placeholder="+91 98765 00000"
                  aria-invalid={Boolean(errorId)}
                  aria-describedby={errorId}
                  className={field}
                />
              )}
            </InputLabel>
          </div>

          <InputLabel
            label="Street Address"
            name="address"
            error={errors.address}
            attempt={attempt}
          >
            {(errorId) => (
              <textarea
                id="address"
                name="address"
                defaultValue={original?.address}
                maxLength={400}
                placeholder="Street address, building, or landmark"
                aria-invalid={Boolean(errorId)}
                aria-describedby={errorId}
                className={cn(field, "h-20 resize-none py-2.5")}
              />
            )}
          </InputLabel>

          <div className="grid gap-4 sm:grid-cols-3">
            <InputLabel label="City / Locality" name="city" error={errors.city} attempt={attempt}>
              {(errorId) => (
                <input
                  id="city"
                  name="city"
                  type="text"
                  defaultValue={original?.city}
                  maxLength={100}
                  placeholder="e.g. Madurai"
                  aria-invalid={Boolean(errorId)}
                  aria-describedby={errorId}
                  className={field}
                />
              )}
            </InputLabel>

            <InputLabel label="State" name="state" error={errors.state} attempt={attempt}>
              {(errorId) => (
                <input
                  id="state"
                  name="state"
                  type="text"
                  defaultValue={original?.state}
                  maxLength={100}
                  placeholder="e.g. Tamil Nadu"
                  aria-invalid={Boolean(errorId)}
                  aria-describedby={errorId}
                  className={field}
                />
              )}
            </InputLabel>

            <InputLabel label="PIN Code" name="pincode" error={errors.pincode} attempt={attempt}>
              {(errorId) => (
                <input
                  id="pincode"
                  name="pincode"
                  type="text"
                  defaultValue={original?.pincode}
                  maxLength={10}
                  placeholder="e.g. 625001"
                  aria-invalid={Boolean(errorId)}
                  aria-describedby={errorId}
                  className={field}
                />
              )}
            </InputLabel>
          </div>
        </section>

        {/* Section 3: Identity Verification (Privacy-safe) */}
        <section className={cn(panel, "space-y-5 p-6")}>
          <div className="flex items-center justify-between">
            <h2 className="text-foreground text-[17px] font-bold">Identity Verification</h2>
            <span className="text-muted-foreground text-xs font-medium">
              Privacy-safe: Last 4 digits only
            </span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="identityType"
                className="text-foreground mb-1.5 block text-[14px] font-medium"
              >
                Document Type
              </label>
              <select
                id="identityType"
                name="identityType"
                value={identityType}
                onChange={(e) => setIdentityType(e.target.value)}
                className={field}
              >
                <option value="">No document specified</option>
                <option value="pan">PAN Card</option>
                <option value="voter_id">Voter ID</option>
                <option value="driving_license">Driving License</option>
                <option value="ration_card">Ration Card</option>
                <option value="other">Other Official ID</option>
              </select>
            </div>

            <InputLabel
              label="Document Last 4 Characters"
              name="identityNumberLast4"
              error={errors.identityNumberLast4}
              attempt={attempt}
            >
              {(errorId) => (
                <input
                  id="identityNumberLast4"
                  name="identityNumberLast4"
                  type="text"
                  maxLength={4}
                  placeholder="e.g. 1234 or 91A2"
                  defaultValue={original?.identityNumberLast4}
                  aria-invalid={Boolean(errorId)}
                  aria-describedby={errorId}
                  className={field}
                />
              )}
            </InputLabel>
          </div>
        </section>

        {/* Section 4: Notes */}
        <section className={cn(panel, "space-y-4 p-6")}>
          <h2 className="text-foreground text-[17px] font-bold">Notes & References</h2>
          <InputLabel label="Customer Notes" name="notes" error={errors.notes} attempt={attempt}>
            {(errorId) => (
              <textarea
                id="notes"
                name="notes"
                defaultValue={original?.notes}
                maxLength={1000}
                placeholder="Introduced by, family references, or specific customer instructions"
                aria-invalid={Boolean(errorId)}
                aria-describedby={errorId}
                className={cn(field, "h-24 resize-none py-2.5")}
              />
            )}
          </InputLabel>
        </section>

        {mutation.isError && (
          <p role="alert" className="text-sm font-semibold text-[#DC2626]">
            {recordError(mutation.error)}
          </p>
        )}

        <div className="border-border flex flex-wrap justify-end gap-2.5 border-t pt-5">
          <Link
            to={shopPath(shop.shopId, original ? "customers/" + original.id : "customers")}
            className={buttonVariants({ variant: "outline", className: "bg-surface h-[44px]" })}
          >
            Cancel
          </Link>
          <Button type="submit" className="h-[44px]" disabled={mutation.isPending}>
            {mutation.isPending ? "Saving…" : original ? "Save changes" : "Add customer"}
          </Button>
        </div>
      </form>
    </div>
  );
}

export function PawnsPage() {
  const { shop, allowed } = useWorkspace("pawns:read");
  const [params] = useSearchParams();
  const [printingTicket, setPrintingTicket] = useState<PawnDraft | null>(null);
  const { query, search, setSearch, page, setPage } = useRecords<PawnDraft>(
    "pawns",
    allowed,
    params.get("customer") ?? undefined,
  );
  if (!allowed) return <Denied />;
  return (
    <div className="space-y-5">
      <PageHeader
        title="Pawn tickets"
        description="Review active pawn tickets, settled loans, and drafts."
        action={
          can(shop, "pawns:create") &&
          can(shop, "customers:read") && (
            <Link
              to={shopPath(shop.shopId, "pawns/new")}
              className={buttonVariants({ className: "h-[44px] gap-2" })}
            >
              <Plus size={17} aria-hidden="true" />
              New pawn ticket
            </Link>
          )
        }
      />
      <section className={panel} aria-label="Pawn ticket drafts">
        <div className="p-4 sm:p-5">
          <SearchInput value={search} setValue={setSearch} label="Search ticket references" />
        </div>
        {query.isPending ? (
          <div className="p-5">
            <LoadingState label="Loading pawn tickets" />
          </div>
        ) : query.isError ? (
          <ReadError error={query.error} retry={() => void query.refetch()} />
        ) : query.data.records.length ? (
          <DataTable
            title="Pawn tickets"
            columns={[
              { label: "Ticket" },
              { label: "Collateral" },
              { label: "Principal", numeric: true },
              { label: "Pledge date" },
              { label: "Status" },
              { label: "Print", numeric: true },
            ]}
          >
            {query.data.records.map((record) => {
              const ticketStatus =
                record.status === "settled" || record.status === "closed"
                  ? record.status
                  : record.status === "issued" || record.issuedLoanId
                    ? "active"
                    : record.status || "draft";

              return (
                <tr key={record.id}>
                  <td>
                    <Link
                      to={shopPath(shop.shopId, "pawns/" + record.id)}
                      className="text-foreground font-bold hover:underline"
                    >
                      {record.reference}
                    </Link>
                  </td>
                  <td>
                    {record.items.length === 1
                      ? record.items[0]?.description
                      : `${record.items.length} items`}
                  </td>
                  <td className="whitespace-nowrap text-right font-semibold tabular-nums">
                    {formatINR(Number(record.principalPaise) / 100)}
                  </td>
                  <td className="text-muted-foreground whitespace-nowrap text-xs">
                    {dayLabel.format(new Date(record.pledgeDate))}
                  </td>
                  <td>
                    <StatusBadge status={ticketStatus} />
                  </td>
                  <td className="whitespace-nowrap text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-8 gap-1.5 px-2.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
                      title={`Print ticket ${record.reference}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setPrintingTicket(record);
                      }}
                    >
                      <Printer className="h-3.5 w-3.5" />
                      <span>Print</span>
                    </Button>
                  </td>
                </tr>
              );
            })}
          </DataTable>
        ) : (
          <WorkspaceState
            icon={ClipboardList}
            title={search ? "No matching tickets" : "No pawn tickets issued yet"}
          />
        )}
        {query.data && <Pagination page={page} hasNext={query.data.hasNext} setPage={setPage} />}
      </section>

      {printingTicket && (
        <PrintablePawnTicketDialog
          data={{
            shopName: shop.shopName,
            shopCode: shop.shopCode ?? undefined,
            ticketReference: printingTicket.reference,
            pledgeDate: printingTicket.pledgeDate,
            status: printingTicket.status,
            customerName: "Customer",
            principalPaise: printingTicket.principalPaise,
            rate: printingTicket.rate,
            ratePeriod: printingTicket.ratePeriod,
            items: printingTicket.items.map((it) => ({
              description: it.description,
              category: it.category,
              metal: it.metal,
              purity: it.purity,
              grossWeight: it.grossWeight,
              netWeight: it.netWeight,
              appraisedValuePaise: it.appraisedValuePaise,
              storageReference: it.storageReference,
            })),
          }}
          onClose={() => setPrintingTicket(null)}
        />
      )}
    </div>
  );
}

export function PawnPage() {
  const { pawnId } = useParams();
  const { shop, user, allowed } = useWorkspace("pawns:read");
  const queryClient = useQueryClient();
  const [isRepayOpen, setIsRepayOpen] = useState(false);
  const [isPrintOpen, setIsPrintOpen] = useState(false);
  const [isIssuePending, setIsIssuePending] = useState(false);
  const [isSettlePending, setIsSettlePending] = useState(false);
  const [isReleasePending, setIsReleasePending] = useState(false);

  const query = useRecord<PawnDraft>("pawns", pawnId, allowed);
  const customer = useRecord<CustomerRecord>(
    "customers",
    query.data?.customerId,
    allowed && can(shop, "customers:read"),
  );

  const draft = query.data;
  const loan = draft?.loan;
  const loanId = draft?.issuedLoanId || loan?.id;

  // Live interest quote query for active loans
  const quoteQuery = useQuery({
    queryKey: ["workspace", user.id, shop.shopId, "loans", loanId, "quote"],
    queryFn: ({ signal }) => getRecords<LoanQuoteDto>(shop.shopId, `loans/${loanId}/quote`, signal),
    enabled: allowed && Boolean(loanId) && loan?.status === "active",
  });

  if (!allowed) return <Denied />;
  if (query.isPending) return <LoadingState label="Loading pawn ticket" />;
  if (query.isError) return <ReadError error={query.error} retry={() => void query.refetch()} />;
  if (!draft) return <WorkspaceState title="Pawn ticket not found" />;

  const items = (draft.items as CollateralItem[]) || [];
  const canRecordPayment = can(shop, "pawns:update") || can(shop, "payments:create");
  const canIssueLoan = can(shop, "pawns:create") || can(shop, "pawns:update");
  const canSettle = can(shop, "pawns:update");
  const canRelease = can(shop, "inventory:release") || can(shop, "pawns:update");

  const quote = quoteQuery.data;
  const isEligibleToSettle =
    loan?.status === "active" &&
    loan.outstandingPrincipalPaise === "0" &&
    (quote?.outstandingInterestDuePaise === "0" || !quote);

  // Issue loan handler
  const handleIssueLoan = async () => {
    if (
      !confirm(
        "Confirm loan issuance? This will lock in agreed terms and record cash disbursement.",
      )
    )
      return;
    setIsIssuePending(true);
    try {
      const maturity = new Date();
      maturity.setFullYear(maturity.getFullYear() + 1);
      const maturityDate = maturity.toISOString().slice(0, 10);
      await apiClient.post(
        recordsPath(shop.shopId, `pawns/${draft.id}/issue`),
        { maturityDate, notes: "Issued via workspace" },
        { headers: { "Idempotency-Key": crypto.randomUUID() } },
      );
      toast.success("Active loan issued successfully.");
      void queryClient.invalidateQueries({ queryKey: ["workspace", user.id, shop.shopId] });
    } catch (err: unknown) {
      toast.error(recordError(err));
    } finally {
      setIsIssuePending(false);
    }
  };

  // Settle loan handler
  const handleSettleLoan = async () => {
    if (!confirm("Confirm loan settlement? All principal and accrued interest have been cleared."))
      return;
    setIsSettlePending(true);
    try {
      await apiClient.post(
        recordsPath(shop.shopId, `loans/${loanId}/settle`),
        { notes: "Settled in full" },
        { headers: { "Idempotency-Key": crypto.randomUUID() } },
      );
      toast.success("Loan settled successfully.");
      void queryClient.invalidateQueries({ queryKey: ["workspace", user.id, shop.shopId] });
    } catch (err: unknown) {
      toast.error(recordError(err));
    } finally {
      setIsSettlePending(false);
    }
  };

  // Release collateral handler
  const handleReleaseCollateral = async () => {
    if (
      !confirm(
        "Confirm collateral release? Verify customer identity and collect signed physical receipt.",
      )
    )
      return;
    setIsReleasePending(true);
    try {
      await apiClient.post(
        recordsPath(shop.shopId, `loans/${loanId}/release-collateral`),
        {
          itemIds: [draft.id],
          acknowledgmentConfirmed: true,
          notes: "Customer signed handover acknowledgment.",
        },
        { headers: { "Idempotency-Key": crypto.randomUUID() } },
      );
      toast.success("Collateral custody released to customer.");
      void queryClient.invalidateQueries({ queryKey: ["workspace", user.id, shop.shopId] });
    } catch (err: unknown) {
      toast.error(recordError(err));
    } finally {
      setIsReleasePending(false);
    }
  };

  const details = [
    {
      label: loan ? "Outstanding Principal" : "Initial Principal",
      value: formatINR(Number(loan ? loan.outstandingPrincipalPaise : draft.principalPaise) / 100),
    },
    {
      label: "Interest Rate",
      value: draft.rate + "% " + draft.ratePeriod,
    },
    {
      label: "Accrued Interest",
      value: quote ? formatINR(Number(quote.outstandingInterestDuePaise) / 100) : "₹0.00",
    },
    {
      label: "Total Dues",
      value: quote
        ? formatINR(Number(quote.totalPayablePaise) / 100)
        : formatINR(Number(draft.principalPaise) / 100),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title={draft.reference}
        description="Pawn ticket details, loan terms, and pledged collateral custody."
        action={
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Print pawn ticket button */}
            <Button
              variant="outline"
              onClick={() => setIsPrintOpen(true)}
              className="h-[44px] gap-2 border-emerald-800/30 font-semibold text-emerald-800 shadow-sm transition-colors hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/40"
            >
              <Printer className="h-4 w-4" />
              <span>Print Form F Ticket</span>
            </Button>

            {/* 1. Unissued draft: show Issue button */}
            {!loan && canIssueLoan && (
              <Button
                onClick={handleIssueLoan}
                disabled={isIssuePending}
                className="bg-accent text-accent-foreground hover:bg-accent/90 h-[44px] gap-2"
              >
                <FileCheck className="h-4 w-4" />
                {isIssuePending ? "Issuing…" : "Issue Active Loan"}
              </Button>
            )}

            {/* 2. Active loan: show Repay button */}
            {loan && loan.status === "active" && canRecordPayment && (
              <Button onClick={() => setIsRepayOpen(true)} className="h-[44px] gap-2">
                <CreditCard className="h-4 w-4" /> Record repayment
              </Button>
            )}

            {/* 3. Fully paid loan: show Settle button */}
            {isEligibleToSettle && canSettle && (
              <Button
                onClick={handleSettleLoan}
                disabled={isSettlePending}
                className="h-[44px] gap-2 bg-emerald-700 text-white hover:bg-emerald-800"
              >
                <CheckCircle2 className="h-4 w-4" />
                {isSettlePending ? "Settling…" : "Settle Loan"}
              </Button>
            )}

            {/* 4. Settled loan: show Release Collateral button */}
            {loan && loan.status === "settled" && canRelease && (
              <Button
                onClick={handleReleaseCollateral}
                disabled={isReleasePending}
                className="h-[44px] gap-2 bg-emerald-700 text-white hover:bg-emerald-800"
              >
                <Unlock className="h-4 w-4" />
                {isReleasePending ? "Releasing…" : "Release Collateral"}
              </Button>
            )}

            <StatusBadge
              status={
                loan?.status === "settled" ||
                loan?.status === "closed" ||
                draft.status === "settled" ||
                draft.status === "closed"
                  ? loan?.status || draft.status || "settled"
                  : loan
                    ? loan.status
                    : draft.status || "draft"
              }
            />
          </div>
        }
      />

      {/* Terms & Customer card */}
      <section className={cn(panel, "p-5 sm:p-6")}>
        <div className="border-border flex flex-wrap items-center justify-between gap-3 border-b pb-4">
          <div className="flex items-center gap-2.5">
            <h2 className="text-foreground text-[18px] font-bold">
              {loan ? "Active Loan Agreement" : "Loan Draft Terms"}
            </h2>
            {loan?.status === "settled" && (
              <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-3 w-3" /> Fully Settled
              </span>
            )}
          </div>
          {customer.data && (
            <div className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">Borrower:</span>
              <Link
                to={shopPath(shop.shopId, "customers/" + customer.data.id)}
                className="text-foreground inline-flex items-center gap-1.5 font-bold hover:underline"
              >
                {customer.data.photoUrl ? (
                  <img
                    src={customer.data.photoUrl}
                    alt=""
                    className="h-5 w-5 rounded-full object-cover"
                  />
                ) : null}
                {customer.data.name}
              </Link>
            </div>
          )}
        </div>

        <dl className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
          {details.map(({ label, value }) => (
            <div key={label} className={cn(panel, "bg-background/50 p-4")}>
              <dt className="text-muted-foreground text-[13px] font-medium">{label}</dt>
              <dd className="text-foreground mt-1.5 text-[18px] font-bold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>

        <div className="border-border/60 text-muted-foreground mt-4 flex flex-wrap items-center justify-between gap-2 border-t pt-3 text-xs">
          <div>
            Pledged:{" "}
            <span className="text-foreground font-semibold">
              {dayLabel.format(new Date(draft.pledgeDate))}
            </span>
            {loan && (
              <>
                {" • "}Maturity:{" "}
                <span className="text-foreground font-semibold">
                  {dayLabel.format(new Date(loan.maturityDate))}
                </span>
              </>
            )}
          </div>
          <div>
            Billing Policy:{" "}
            <span className="text-foreground font-semibold">
              30-Day Started Period Simple Interest
            </span>
          </div>
        </div>
      </section>

      {/* Pledged Items */}
      <section className={panel}>
        <div className="flex items-center justify-between p-5 pb-4 sm:p-6">
          <h2 className="text-foreground text-[18px] font-bold">
            Pledged Collateral ({items.length})
          </h2>
          <span className="text-muted-foreground flex items-center gap-1 text-xs">
            {loan?.status === "settled" ? (
              <span className="flex items-center gap-1 font-semibold text-emerald-700">
                <Unlock className="h-3.5 w-3.5" /> Eligible for Customer Handover
              </span>
            ) : (
              <span className="flex items-center gap-1">
                <Lock className="h-3.5 w-3.5" /> Custody: Held in Safe Vault
              </span>
            )}
          </span>
        </div>

        <DataTable
          title="Collateral items"
          columns={[
            { label: "Description" },
            { label: "Metal / Purity" },
            { label: "Gross Weight", numeric: true },
            { label: "Net Weight", numeric: true },
            { label: "Storage" },
            { label: "Condition Notes" },
          ]}
        >
          {items.map((item, index) => (
            <tr key={index}>
              <td>
                <div className="flex items-center gap-3">
                  {item.photos && item.photos[0] ? (
                    <img
                      src={item.photos[0]}
                      alt={item.description}
                      className="border-border h-10 w-10 shrink-0 rounded-lg border object-cover"
                    />
                  ) : (
                    <div className="bg-muted text-muted-foreground flex h-10 w-10 shrink-0 items-center justify-center rounded-lg">
                      <ImageIcon className="h-5 w-5" />
                    </div>
                  )}
                  <div>
                    <div className="text-foreground font-semibold">{item.description}</div>
                    {item.category && item.category !== "other" && (
                      <div className="text-muted-foreground text-[11px] capitalize">
                        {item.category}
                      </div>
                    )}
                  </div>
                </div>
              </td>
              <td>
                <div className="flex items-center gap-1.5">
                  <span className="bg-muted text-muted-foreground inline-flex rounded-md px-2 py-0.5 text-xs font-semibold capitalize">
                    {item.metal}
                  </span>
                  <span className="text-muted-foreground text-xs">{item.purity || "—"}</span>
                </div>
              </td>
              <td className="text-right font-semibold tabular-nums">
                {item.grossWeight ? item.grossWeight + " g" : "—"}
              </td>
              <td className="text-muted-foreground text-right text-xs tabular-nums">
                {item.netWeight ? item.netWeight + " g" : "—"}
              </td>
              <td className="text-muted-foreground text-xs">
                {item.storageReference || "Locker Safe"}
              </td>
              <td className="text-muted-foreground max-w-xs truncate text-xs">
                {item.conditionNotes || "—"}
              </td>
            </tr>
          ))}
        </DataTable>
      </section>

      {/* Repayment Dialog */}
      <RecordPaymentDialog
        isOpen={isRepayOpen}
        onClose={() => setIsRepayOpen(false)}
        defaultDraft={draft}
        customerName={customer.data?.name}
      />

      {/* Printable Pawn Ticket Dialog */}
      {isPrintOpen && (
        <PrintablePawnTicketDialog
          data={{
            shopName: shop.shopName,
            shopCode: shop.shopCode ?? undefined,
            ticketReference: draft.reference,
            pledgeDate: draft.pledgeDate,
            maturityDate: loan?.maturityDate,
            status: loan?.status || draft.status,
            customerName: customer.data?.name || "Customer",
            customerPhone: customer.data?.phone ?? undefined,
            customerAddress: customer.data?.address ?? undefined,
            customerCity: customer.data?.city ?? undefined,
            customerState: customer.data?.state ?? undefined,
            customerPincode: customer.data?.pincode ?? undefined,
            principalPaise: draft.principalPaise,
            rate: draft.rate,
            ratePeriod: draft.ratePeriod,
            items: items.map((it) => ({
              description: it.description,
              category: it.category,
              metal: it.metal,
              purity: it.purity,
              grossWeight: it.grossWeight,
              netWeight: it.netWeight,
              appraisedValuePaise: it.appraisedValuePaise,
              storageReference: it.storageReference,
            })),
          }}
          onClose={() => setIsPrintOpen(false)}
        />
      )}
    </div>
  );
}

type ItemField = CollateralItem & { key: string };
const newItem = (): ItemField => ({
  key: crypto.randomUUID(),
  description: "",
  category: "other",
  metal: "gold",
  grossWeight: "",
  netWeight: "",
  purity: "",
  appraisedValuePaise: "",
  conditionNotes: "",
  storageReference: "",
  photos: [],
});

function paise(value: string) {
  const clean = value.trim();
  if (!/^[0-9]{1,12}(?:\.[0-9]{1,2})?$/.test(clean)) return "";
  const [whole, fraction = ""] = clean.split(".");
  return (whole + fraction.padEnd(2, "0")).replace(/^0+(?=\d)/, "");
}

export function NewPawnPage() {
  const { shop, user, allowed } = useWorkspace("pawns:create");
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const preselectedCustomerId = searchParams.get("customerId") || searchParams.get("customer");

  const customers = useRecords<CustomerRecord>("customers", allowed && can(shop, "customers:read"));
  const [selected, setSelected] = useState<CustomerRecord>();
  const [items, setItems] = useState<ItemField[]>(() => [newItem()]);
  const [terms, setTerms] = useState(() => ({
    reference: `TKT-${Math.floor(100000 + Math.random() * 900000)}`,
    principal: "",
    rate: "2.0",
    ratePeriod: "monthly",
    pledgeDate: new Intl.DateTimeFormat("sv-SE", {
      timeZone: shopTimeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date()),
  }));
  const [review, setReview] = useState<PawnDraftInput>();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [attempt, setAttempt] = useState(0);
  const [isIssuing, setIsIssuing] = useState(false);

  // Auto-select customer if preselectedCustomerId is in URL
  useEffect(() => {
    if (preselectedCustomerId && !selected && customers.query.data) {
      const match = customers.query.data.records.find((c) => c.id === preselectedCustomerId);
      if (match) setSelected(match);
    }
  }, [preselectedCustomerId, selected, customers.query.data]);

  const mutation = useMutation({
    mutationFn: async (data: PawnDraftInput) => {
      const response = await apiClient.post<{ data: PawnDraft }>(
        recordsPath(shop.shopId, "pawns"),
        data,
      );
      return response.data.data;
    },
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ["workspace", user.id, shop.shopId] });
      toast.success("Pawn ticket draft saved.");
      navigate(shopPath(shop.shopId, can(shop, "pawns:read") ? "pawns/" + data.id : "dashboard"));
    },
  });

  async function handleIssueDirectly(draftInput: PawnDraftInput) {
    setIsIssuing(true);
    try {
      const draftResponse = await apiClient.post<{ data: PawnDraft }>(
        recordsPath(shop.shopId, "pawns"),
        draftInput,
      );
      const createdDraft = draftResponse.data.data;

      const pledge = new Date(draftInput.pledgeDate);
      pledge.setFullYear(pledge.getFullYear() + 1);
      const maturityDate = pledge.toISOString().slice(0, 10);

      await apiClient.post(
        recordsPath(shop.shopId, `pawns/${createdDraft.id}/issue`),
        { maturityDate, notes: "Issued directly upon ticket creation" },
        { headers: { "Idempotency-Key": crypto.randomUUID() } },
      );

      void queryClient.invalidateQueries({ queryKey: ["workspace", user.id, shop.shopId] });
      toast.success("Pawn ticket issued and collateral items stored in vault inventory!");
      navigate(
        shopPath(shop.shopId, can(shop, "pawns:read") ? "pawns/" + createdDraft.id : "inventory"),
      );
    } catch (err: unknown) {
      toast.error(recordError(err));
    } finally {
      setIsIssuing(false);
    }
  }

  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) {
      setErrors((prev) => ({ ...prev, customerId: "Please choose a customer." }));
      toast.error("Please select a customer before continuing.");
      return;
    }
    const { principal, ...rest } = terms;
    const finalReference =
      (rest.reference || "").trim() || `TKT-${Math.floor(100000 + Math.random() * 900000)}`;
    const parsed = pawnDraftInput.safeParse({
      ...rest,
      reference: finalReference,
      principalPaise: paise(principal),
      customerId: selected.id,
      items: items.map((item) => ({
        description: item.description.trim(),
        category: item.category || "other",
        metal: item.metal,
        grossWeight: item.grossWeight || "",
        netWeight: item.netWeight || "",
        purity: item.purity || "",
        appraisedValuePaise: item.appraisedValuePaise || "",
        conditionNotes: item.conditionNotes || "",
        storageReference: item.storageReference || "",
        photos: item.photos || [],
      })),
    });
    setAttempt((count) => count + 1);
    if (!parsed.success) {
      const fieldErrors = getErrors(parsed.error.issues);
      setErrors(fieldErrors);
      const firstIssue = parsed.error.issues[0];
      toast.error(firstIssue?.message || "Please complete all required fields.");
      return;
    }
    setErrors({});
    setReview(parsed.data);
  }

  function updateItem(key: string, values: Partial<ItemField>) {
    setItems((previous) =>
      previous.map((item) => (item.key === key ? { ...item, ...values } : item)),
    );
  }

  if (!allowed || !can(shop, "customers:read")) return <Denied />;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="New pawn ticket"
        description="Record customer pledge, collateral details and agreed loan terms."
      />

      {review ? (
        <section className={cn(panel, "space-y-6 p-6 sm:p-7")}>
          <h2 className="text-foreground text-[18px] font-bold">Review Draft Terms</h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            {[
              ["Customer", selected?.name],
              ["Ticket reference", review.reference],
              ["Principal", formatINR(Number(review.principalPaise) / 100)],
              ["Interest rate", review.rate + "% " + review.ratePeriod],
              ["Pledge date", dayLabel.format(new Date(review.pledgeDate))],
            ].map(([label, value]) => (
              <div key={label} className={cn(panel, "bg-background/50 p-4")}>
                <dt className="text-muted-foreground text-[13px] font-medium">{label}</dt>
                <dd className="text-foreground mt-1 text-[17px] font-bold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="border-border border-t pt-5">
            <h3 className="text-foreground mb-3 text-sm font-semibold">
              Pledged Collateral ({review.items.length} items)
            </h3>
            <div className="space-y-2.5">
              {review.items.map((item, index) => (
                <div
                  key={index}
                  className="border-border bg-background/40 flex items-center justify-between gap-3 rounded-xl border p-3.5"
                >
                  <div className="flex items-center gap-3">
                    {item.photos && item.photos[0] ? (
                      <img
                        src={item.photos[0]}
                        alt=""
                        className="border-border h-10 w-10 rounded-lg border object-cover"
                      />
                    ) : (
                      <div className="bg-muted text-muted-foreground flex h-10 w-10 items-center justify-center rounded-lg">
                        <ImageIcon className="h-5 w-5" />
                      </div>
                    )}
                    <div>
                      <div className="text-foreground text-sm font-semibold">
                        {item.description}
                      </div>
                      <div className="text-muted-foreground mt-0.5 flex items-center gap-2 text-xs">
                        <span className="capitalize">{item.metal}</span>
                        <span>•</span>
                        <span>{item.purity || "No purity"}</span>
                        {item.grossWeight ? (
                          <>
                            <span>•</span>
                            <span className="tabular-nums">{item.grossWeight} g</span>
                          </>
                        ) : null}
                      </div>
                    </div>
                  </div>
                  {item.storageReference && (
                    <span className="text-muted-foreground bg-muted rounded-md px-2 py-1 text-xs">
                      {item.storageReference}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {mutation.isError && (
            <p role="alert" className="text-sm font-semibold text-[#DC2626]">
              {recordError(mutation.error)}
            </p>
          )}

          <div className="border-border flex flex-wrap justify-end gap-2.5 border-t pt-5">
            <Button
              variant="outline"
              className="bg-surface h-[44px]"
              disabled={mutation.isPending || isIssuing}
              onClick={() => {
                mutation.reset();
                setReview(undefined);
              }}
            >
              Edit details
            </Button>
            <Button
              variant="outline"
              className="bg-surface h-[44px]"
              disabled={mutation.isPending || isIssuing}
              onClick={() => mutation.mutate(review)}
            >
              {mutation.isPending ? "Saving draft…" : "Save as draft"}
            </Button>
            <Button
              className="h-[44px]"
              disabled={mutation.isPending || isIssuing}
              onClick={() => void handleIssueDirectly(review)}
            >
              {isIssuing ? "Issuing loan…" : "Issue loan & store collateral"}
            </Button>
          </div>
        </section>
      ) : (
        <form noValidate onSubmit={prepare} className="space-y-6">
          {/* Customer Selection */}
          <section className={cn(panel, "space-y-4 p-5 sm:p-6")}>
            <h2 className="text-foreground text-[18px] font-bold">Customer</h2>
            {selected ? (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#EDF3EE] px-4 py-3.5 text-sm text-[#365D49]">
                <div className="flex items-center gap-3">
                  {selected.photoUrl ? (
                    <img
                      src={selected.photoUrl}
                      alt=""
                      className="h-8 w-8 rounded-full border border-[#365D49]/30 object-cover"
                    />
                  ) : (
                    <UserCheck className="h-5 w-5" />
                  )}
                  <div>
                    <span className="text-[15px] font-bold">{selected.name}</span>
                    <span className="ml-2 text-xs opacity-80">
                      {selected.phone || selected.city}
                    </span>
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="h-8 px-2.5 text-xs font-semibold text-[#365D49] hover:bg-[#EDF3EE]/80"
                  onClick={() => setSelected(undefined)}
                >
                  Change
                </Button>
              </div>
            ) : (
              <>
                <SearchInput
                  label="Find an existing customer by name or phone..."
                  value={customers.search}
                  setValue={customers.setSearch}
                />
                {customers.query.isPending && (
                  <p role="status" className="text-muted-foreground text-sm">
                    Loading customers…
                  </p>
                )}
                {customers.query.isError && (
                  <ReadError
                    error={customers.query.error}
                    retry={() => void customers.query.refetch()}
                  />
                )}
                {customers.query.data && (
                  <ul className="divide-border border-border max-h-52 divide-y overflow-y-auto rounded-xl border">
                    {customers.query.data.records.map((customer) => (
                      <li key={customer.id}>
                        <button
                          type="button"
                          className="hover:bg-muted/70 focus-visible:outline-ring flex min-h-[44px] w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-sm transition-colors"
                          onClick={() => setSelected(customer)}
                        >
                          <span className="text-foreground font-semibold">{customer.name}</span>
                          <span className="text-muted-foreground text-xs">
                            {customer.phone || customer.city}
                          </span>
                        </button>
                      </li>
                    ))}
                    {customers.query.data.records.length === 0 && (
                      <li className="text-muted-foreground p-4 text-center text-sm">
                        No matching customers.
                      </li>
                    )}
                  </ul>
                )}
                <div className="flex items-center gap-2 pt-1">
                  {can(shop, "customers:create") && (
                    <Link
                      to={shopPath(shop.shopId, "customers/new")}
                      target="_blank"
                      rel="noopener"
                      className="text-accent-foreground inline-flex text-sm font-semibold hover:underline"
                    >
                      Add customer in a new tab
                    </Link>
                  )}
                  <Button
                    variant="ghost"
                    type="button"
                    size="sm"
                    className="ml-auto text-xs"
                    onClick={() => void customers.query.refetch()}
                  >
                    Refresh list
                  </Button>
                </div>
              </>
            )}
            {errors.customerId && (
              <p role="alert" className="text-sm font-semibold text-[#DC2626]">
                Choose a customer.
              </p>
            )}
          </section>

          {/* Ticket and Loan Terms */}
          <section className={cn(panel, "space-y-4 p-5 sm:p-6")}>
            <h2 className="text-foreground text-[18px] font-bold">Loan Terms</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <InputLabel
                label="Ticket reference *"
                name="reference"
                attempt={attempt}
                error={errors.reference}
              >
                {(errorId) => (
                  <input
                    id="reference"
                    type="text"
                    required
                    placeholder="e.g. TKT-2026-001"
                    maxLength={80}
                    value={terms.reference}
                    aria-invalid={Boolean(errorId)}
                    aria-describedby={errorId}
                    onChange={(event) => setTerms({ ...terms, reference: event.target.value })}
                    className={field}
                  />
                )}
              </InputLabel>

              <InputLabel
                label="Pledge date *"
                name="pledgeDate"
                attempt={attempt}
                error={errors.pledgeDate}
              >
                {(errorId) => (
                  <input
                    id="pledgeDate"
                    type="date"
                    required
                    value={terms.pledgeDate}
                    aria-invalid={Boolean(errorId)}
                    aria-describedby={errorId}
                    onChange={(event) => setTerms({ ...terms, pledgeDate: event.target.value })}
                    className={field}
                  />
                )}
              </InputLabel>

              <InputLabel
                label="Principal Amount (₹) *"
                name="principal"
                attempt={attempt}
                error={errors.principalPaise}
              >
                {(errorId) => (
                  <input
                    id="principal"
                    type="text"
                    required
                    placeholder="e.g. 50000"
                    maxLength={15}
                    value={terms.principal}
                    inputMode="decimal"
                    aria-invalid={Boolean(errorId)}
                    aria-describedby={errorId}
                    onChange={(event) => setTerms({ ...terms, principal: event.target.value })}
                    className={field}
                  />
                )}
              </InputLabel>

              <div className="grid grid-cols-2 gap-2">
                <InputLabel
                  label="Interest (%) *"
                  name="rate"
                  attempt={attempt}
                  error={errors.rate}
                >
                  {(errorId) => (
                    <input
                      id="rate"
                      type="text"
                      required
                      placeholder="e.g. 1.5"
                      maxLength={8}
                      value={terms.rate}
                      inputMode="decimal"
                      aria-invalid={Boolean(errorId)}
                      aria-describedby={errorId}
                      onChange={(event) => setTerms({ ...terms, rate: event.target.value })}
                      className={field}
                    />
                  )}
                </InputLabel>

                <div>
                  <label
                    htmlFor="ratePeriod"
                    className="text-foreground mb-1.5 block text-[14px] font-medium"
                  >
                    Period
                  </label>
                  <select
                    id="ratePeriod"
                    value={terms.ratePeriod}
                    onChange={(e) =>
                      setTerms({ ...terms, ratePeriod: e.target.value as "monthly" | "annual" })
                    }
                    className={field}
                  >
                    <option value="monthly">Monthly</option>
                    <option value="annual">Annual</option>
                  </select>
                </div>
              </div>
            </div>
          </section>

          {/* Multi-collateral Items */}
          <section className={cn(panel, "space-y-5 p-5 sm:p-6")}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-foreground text-[18px] font-bold">Pledged Collateral Items</h2>
                <p className="text-muted-foreground text-xs">
                  Add all ornaments and items pledged under this ticket
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="bg-surface h-10 gap-1.5"
                disabled={items.length >= 20}
                onClick={() => setItems([...items, newItem()])}
              >
                <Plus size={16} aria-hidden="true" />
                Add collateral item
              </Button>
            </div>

            {items.map((item, index) => (
              <fieldset
                key={item.key}
                className="border-border bg-background/30 grid gap-4 rounded-xl border p-5 sm:grid-cols-2"
              >
                <legend className="text-foreground px-2 text-sm font-bold">
                  Collateral Item {index + 1}
                </legend>

                <div className="sm:col-span-2">
                  <InputLabel
                    label="Item Description *"
                    name={item.key + "-description"}
                    attempt={attempt}
                    error={errors[`items.${index}.description`]}
                  >
                    {(errorId) => (
                      <input
                        required
                        id={item.key + "-description"}
                        className={field}
                        placeholder="e.g. 22K Traditional Gold Rope Chain"
                        maxLength={200}
                        value={item.description}
                        aria-invalid={Boolean(errorId)}
                        aria-describedby={errorId}
                        onChange={(event) =>
                          updateItem(item.key, { description: event.target.value })
                        }
                      />
                    )}
                  </InputLabel>
                </div>

                <div>
                  <label
                    htmlFor={`${item.key}-category`}
                    className="text-foreground mb-1.5 block text-sm font-medium"
                  >
                    Category
                  </label>
                  <select
                    id={`${item.key}-category`}
                    className={field}
                    value={item.category}
                    onChange={(event) =>
                      updateItem(item.key, {
                        category: event.target.value as CollateralItem["category"],
                      })
                    }
                  >
                    <option value="ring">Ring</option>
                    <option value="necklace">Necklace</option>
                    <option value="bangle">Bangle</option>
                    <option value="chain">Chain</option>
                    <option value="earring">Earring</option>
                    <option value="pendant">Pendant</option>
                    <option value="coin">Coin</option>
                    <option value="bar">Bar</option>
                    <option value="utensils">Utensils</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor={`${item.key}-metal`}
                    className="text-foreground mb-1.5 block text-sm font-medium"
                  >
                    Metal
                  </label>
                  <select
                    id={`${item.key}-metal`}
                    className={field}
                    value={item.metal}
                    onChange={(event) =>
                      updateItem(item.key, { metal: event.target.value as ItemField["metal"] })
                    }
                  >
                    <option value="gold">Gold</option>
                    <option value="silver">Silver</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <InputLabel
                  label="Gross Weight (g)"
                  name={item.key + "-grossWeight"}
                  attempt={attempt}
                  error={errors[`items.${index}.grossWeight`]}
                >
                  {(errorId) => (
                    <input
                      id={item.key + "-grossWeight"}
                      className={field}
                      inputMode="decimal"
                      placeholder="e.g. 16.500"
                      value={item.grossWeight}
                      maxLength={11}
                      aria-invalid={Boolean(errorId)}
                      aria-describedby={errorId}
                      onChange={(event) =>
                        updateItem(item.key, { grossWeight: event.target.value })
                      }
                    />
                  )}
                </InputLabel>

                <div>
                  <label
                    htmlFor={`${item.key}-netWeight`}
                    className="text-foreground mb-1.5 block text-sm font-medium"
                  >
                    Net Weight (g) (Optional)
                  </label>
                  <input
                    id={`${item.key}-netWeight`}
                    className={field}
                    inputMode="decimal"
                    placeholder="e.g. 15.800"
                    value={item.netWeight || ""}
                    maxLength={11}
                    onChange={(event) => updateItem(item.key, { netWeight: event.target.value })}
                  />
                </div>

                <div>
                  <label
                    htmlFor={`${item.key}-purity`}
                    className="text-foreground mb-1.5 block text-sm font-medium"
                  >
                    Purity / Fineness
                  </label>
                  <input
                    id={`${item.key}-purity`}
                    className={field}
                    placeholder="e.g. 916 (22K) or 925"
                    value={item.purity}
                    maxLength={40}
                    onChange={(event) => updateItem(item.key, { purity: event.target.value })}
                  />
                </div>

                <div>
                  <label
                    htmlFor={`${item.key}-storage`}
                    className="text-foreground mb-1.5 block text-sm font-medium"
                  >
                    Storage Reference / Locker
                  </label>
                  <input
                    id={`${item.key}-storage`}
                    className={field}
                    placeholder="e.g. Safe 1 - Tray C - Box 14"
                    value={item.storageReference || ""}
                    maxLength={100}
                    onChange={(event) =>
                      updateItem(item.key, { storageReference: event.target.value })
                    }
                  />
                </div>

                <div className="sm:col-span-2">
                  <label
                    htmlFor={`${item.key}-notes`}
                    className="text-foreground mb-1.5 block text-sm font-medium"
                  >
                    Condition Notes
                  </label>
                  <input
                    id={`${item.key}-notes`}
                    className={field}
                    placeholder="e.g. Good condition, intact hallmark stamp"
                    value={item.conditionNotes || ""}
                    maxLength={500}
                    onChange={(event) =>
                      updateItem(item.key, { conditionNotes: event.target.value })
                    }
                  />
                </div>

                {/* Photos for this collateral item */}
                <div className="border-border/60 border-t pt-2 sm:col-span-2">
                  <ImageUploader
                    label={`Item ${index + 1} Photographs`}
                    description="Upload item photos or capture with camera (up to 4 images)"
                    multiple={true}
                    maxFiles={4}
                    value={item.photos}
                    onChange={(urls) =>
                      updateItem(item.key, { photos: Array.isArray(urls) ? urls : [urls] })
                    }
                  />
                </div>

                {items.length > 1 && (
                  <div className="flex justify-end pt-2 sm:col-span-2">
                    <button
                      type="button"
                      aria-label={"Remove item " + (index + 1)}
                      className={cn(iconButton, "text-[#DC2626] hover:bg-[#DC2626]/10")}
                      onClick={() => setItems(items.filter((record) => record.key !== item.key))}
                    >
                      <Trash2 size={17} aria-hidden="true" />
                    </button>
                  </div>
                )}
              </fieldset>
            ))}
          </section>

          <div className="flex flex-wrap justify-end gap-2.5 pt-2">
            <Link
              to={shopPath(shop.shopId, "pawns")}
              className={buttonVariants({ variant: "outline", className: "bg-surface h-[44px]" })}
            >
              Cancel
            </Link>
            <Button type="submit" className="h-[44px]">
              Review draft
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
