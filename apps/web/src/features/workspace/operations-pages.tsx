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
          <SearchInput value={search} setValue={setSearch} label="Search customers by name, phone or city..." />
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
                        className="h-9 w-9 rounded-full object-cover border border-border shrink-0"
                      />
                    ) : (
                      <div className="flex h-9 w-9 items-center justify-center rounded-full bg-accent/15 text-accent-foreground font-bold text-xs shrink-0">
                        {customer.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div>
                      <Link
                        to={shopPath(shop.shopId, "customers/" + customer.id)}
                        className="font-bold text-foreground hover:underline"
                      >
                        {customer.name}
                      </Link>
                      {customer.identityType && (
                        <div className="text-[11px] text-muted-foreground uppercase tracking-wider">
                          {customer.identityType} {customer.identityNumberLast4 ? `••••${customer.identityNumberLast4}` : ""}
                        </div>
                      )}
                    </div>
                  </div>
                </td>
                <td className="whitespace-nowrap tabular-nums text-foreground font-medium">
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
                <td className="whitespace-nowrap text-xs text-muted-foreground">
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
  const [activeTab, setActiveTab] = useState<"tickets" | "collateral" | "payments" | "overview">("tickets");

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
      <section className={cn(panel, "p-6 sm:p-7 relative overflow-hidden")}>
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            {customer.photoUrl ? (
              <img
                src={customer.photoUrl}
                alt={customer.name}
                className="h-16 w-16 sm:h-20 sm:w-20 rounded-2xl object-cover border-2 border-border shadow-xs shrink-0"
              />
            ) : (
              <div className="flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-2xl bg-accent/20 text-accent-foreground font-extrabold text-2xl shrink-0">
                {customer.name.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-foreground tracking-tight">
                  {customer.name}
                </h1>
                <span className="inline-flex rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 text-xs font-semibold">
                  Active Patron
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                {customer.phone && (
                  <span className="inline-flex items-center gap-1.5 font-medium tabular-nums text-foreground">
                    <Phone className="h-3.5 w-3.5 text-muted-foreground" /> {customer.phone}
                  </span>
                )}
                {customer.alternatePhone && (
                  <span className="text-xs text-muted-foreground tabular-nums">
                    Alt: {customer.alternatePhone}
                  </span>
                )}
                {(customer.city || customer.state) && (
                  <span className="inline-flex items-center gap-1 text-xs">
                    <MapPin className="h-3.5 w-3.5 text-muted-foreground" />
                    {customer.city}
                    {customer.state ? `, ${customer.state}` : ""}
                    {customer.pincode ? ` - ${customer.pincode}` : ""}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 w-full sm:w-auto">
            {can(shop, "pawns:create") && (
              <Link
                to={shopPath(shop.shopId, `pawns/new?customerId=${customer.id}`)}
                className={buttonVariants({ className: "h-[44px] gap-2 flex-1 sm:flex-initial" })}
              >
                <Plus className="h-4 w-4" /> New pawn ticket
              </Link>
            )}
            {can(shop, "customers:update") && (
              <Link
                to={shopPath(shop.shopId, `customers/${customer.id}/edit`)}
                className={buttonVariants({ variant: "outline", className: "h-[44px] bg-surface flex-1 sm:flex-initial" })}
              >
                Edit customer
              </Link>
            )}
          </div>
        </div>

        {/* Financial Highlights */}
        <div className="mt-6 pt-6 border-t border-border grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="rounded-xl border border-border bg-background/50 p-4">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Active Tickets
            </span>
            <div className="mt-1 text-2xl font-bold tabular-nums text-foreground">
              {customer.activeTicketCount ?? pawnTickets.length}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-background/50 p-4">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Total Principal
            </span>
            <div className="mt-1 text-2xl font-bold tabular-nums text-foreground">
              {formatINR(totalPrincipal / 100)}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-background/50 p-4">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Pledged Collateral
            </span>
            <div className="mt-1 text-2xl font-bold tabular-nums text-foreground">
              {collateralItems.length} {collateralItems.length === 1 ? "item" : "items"}
            </div>
          </div>

          <div className="rounded-xl border border-border bg-background/50 p-4">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Repayments Logged
            </span>
            <div className="mt-1 text-2xl font-bold tabular-nums text-foreground">
              {payments.length}
            </div>
          </div>
        </div>
      </section>

      {/* Tabs navigation */}
      <div className="flex border-b border-border gap-2">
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
              "px-4 py-2.5 text-sm font-semibold transition-all border-b-2 -mb-px",
              activeTab === tab.id
                ? "border-foreground text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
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
                      className="font-bold text-foreground hover:underline"
                    >
                      {ticket.reference}
                    </Link>
                  </td>
                  <td>
                    {ticket.items.length === 1
                      ? ticket.items[0]?.description
                      : `${ticket.items.length} items`}
                  </td>
                  <td className="text-right tabular-nums font-semibold text-foreground">
                    {formatINR(Number(ticket.principalPaise) / 100)}
                  </td>
                  <td className="text-xs text-muted-foreground">
                    {ticket.rate}% {ticket.ratePeriod}
                  </td>
                  <td className="text-xs text-muted-foreground whitespace-nowrap">
                    {dayLabel.format(new Date(ticket.pledgeDate))}
                  </td>
                  <td>
                    <StatusBadge status="draft" />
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
                          className="h-10 w-10 rounded-lg object-cover border border-border shrink-0"
                        />
                      ) : (
                        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted text-muted-foreground shrink-0">
                          <ImageIcon className="h-5 w-5" />
                        </div>
                      )}
                      <div>
                        <div className="font-semibold text-foreground">{item.description}</div>
                        {item.category && item.category !== "other" && (
                          <div className="text-[11px] text-muted-foreground capitalize">
                            {item.category}
                          </div>
                        )}
                      </div>
                    </div>
                  </td>
                  <td>
                    <Link
                      to={shopPath(shop.shopId, `pawns/${item.pawnDraftId}`)}
                      className="font-medium text-foreground hover:underline"
                    >
                      {item.reference}
                    </Link>
                  </td>
                  <td>
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex rounded-md bg-muted px-2 py-0.5 text-xs font-semibold capitalize text-muted-foreground">
                        {item.metal}
                      </span>
                      <span className="text-xs text-muted-foreground">{item.purity}</span>
                    </div>
                  </td>
                  <td className="text-right tabular-nums font-semibold">
                    {item.grossWeight ? `${item.grossWeight} g` : "—"}
                    {item.netWeight ? ` (${item.netWeight} g net)` : ""}
                  </td>
                  <td className="text-xs text-muted-foreground">
                    {item.storageReference || "Main Safe"}
                  </td>
                  <td className="text-xs text-muted-foreground max-w-xs truncate">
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
                  <td className="font-semibold text-foreground">{p.ticketReference}</td>
                  <td className="text-xs text-muted-foreground whitespace-nowrap">
                    {dayLabel.format(new Date(p.paymentDate || p.createdAt))}
                  </td>
                  <td>
                    <span className="inline-flex rounded-md bg-muted px-2 py-0.5 text-xs font-semibold capitalize text-muted-foreground">
                      {p.paymentMethod}
                    </span>
                  </td>
                  <td className="text-xs text-muted-foreground tabular-nums">
                    {p.transactionReference || "—"}
                  </td>
                  <td className="text-xs text-muted-foreground">{p.notes || "—"}</td>
                  <td className="text-right tabular-nums font-semibold text-foreground">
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
        <section className={cn(panel, "p-6 space-y-6")}>
          <div>
            <h2 className="text-[17px] font-bold text-foreground mb-4">Contact & Identity Details</h2>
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
                <div key={label} className="rounded-xl border border-border bg-background/50 p-3.5">
                  <dt className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">{label}</dt>
                  <dd className="mt-1 text-[15px] font-medium text-foreground">{value || "—"}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="border-t border-border pt-5">
            <h3 className="text-sm font-bold text-foreground mb-2">Customer Notes</h3>
            <p className="text-sm text-foreground bg-background/50 rounded-xl border border-border p-4 whitespace-pre-wrap leading-relaxed">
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
        <label htmlFor={name} className="mb-1.5 block text-[14px] font-medium text-foreground">
          {label}
        </label>
        {children(error ? id : undefined)}
      </div>
      {error && (
        <p className="text-[#DC2626] mt-1.5 text-[13px] font-medium" id={id}>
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
    <div className="space-y-6">
      <PageHeader
        title={original ? "Edit customer" : "Add customer"}
        description="Register borrower contact details, identity metadata and optional photograph."
      />

      <form noValidate className="max-w-3xl space-y-6" onSubmit={submit}>
        {/* Section 1: Photograph & Primary Identity */}
        <section className={cn(panel, "p-6 space-y-5")}>
          <h2 className="text-[17px] font-bold text-foreground">Basic Information</h2>

          <div className="grid gap-5 sm:grid-cols-2 items-start">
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

            <InputLabel label="Date of Birth" name="dateOfBirth" error={errors.dateOfBirth} attempt={attempt}>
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
        <section className={cn(panel, "p-6 space-y-5")}>
          <h2 className="text-[17px] font-bold text-foreground">Contact & Address</h2>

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

            <InputLabel label="Alternate Mobile" name="alternatePhone" error={errors.alternatePhone} attempt={attempt}>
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

          <InputLabel label="Street Address" name="address" error={errors.address} attempt={attempt}>
            {(errorId) => (
              <textarea
                id="address"
                name="address"
                defaultValue={original?.address}
                maxLength={400}
                placeholder="Street address, building, or landmark"
                aria-invalid={Boolean(errorId)}
                aria-describedby={errorId}
                className={cn(field, "h-20 py-2.5 resize-none")}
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
        <section className={cn(panel, "p-6 space-y-5")}>
          <div className="flex items-center justify-between">
            <h2 className="text-[17px] font-bold text-foreground">Identity Verification</h2>
            <span className="text-xs text-muted-foreground font-medium">Privacy-safe: Last 4 digits only</span>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="identityType" className="mb-1.5 block text-[14px] font-medium text-foreground">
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
        <section className={cn(panel, "p-6 space-y-4")}>
          <h2 className="text-[17px] font-bold text-foreground">Notes & References</h2>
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
                className={cn(field, "h-24 py-2.5 resize-none")}
              />
            )}
          </InputLabel>
        </section>

        {mutation.isError && (
          <p role="alert" className="text-[#DC2626] text-sm font-semibold">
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
        description="Review active pawn tickets and drafts."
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
            ]}
          >
            {query.data.records.map((record) => (
              <tr key={record.id}>
                <td>
                  <Link
                    to={shopPath(shop.shopId, "pawns/" + record.id)}
                    className="font-bold text-foreground hover:underline"
                  >
                    {record.reference}
                  </Link>
                </td>
                <td>
                  {record.items.length === 1
                    ? record.items[0]?.description
                    : `${record.items.length} items`}
                </td>
                <td className="whitespace-nowrap text-right tabular-nums font-semibold">
                  {formatINR(Number(record.principalPaise) / 100)}
                </td>
                <td className="whitespace-nowrap text-xs text-muted-foreground">
                  {dayLabel.format(new Date(record.pledgeDate))}
                </td>
                <td>
                  <StatusBadge status="draft" />
                </td>
              </tr>
            ))}
          </DataTable>
        ) : (
          <WorkspaceState
            icon={ClipboardList}
            title={search ? "No matching tickets" : "No pawn tickets issued yet"}
          />
        )}
        {query.data && <Pagination page={page} hasNext={query.data.hasNext} setPage={setPage} />}
      </section>
    </div>
  );
}

export function PawnPage() {
  const { pawnId } = useParams();
  const { shop, user, allowed } = useWorkspace("pawns:read");
  const queryClient = useQueryClient();
  const [isRepayOpen, setIsRepayOpen] = useState(false);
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
    queryFn: ({ signal }) =>
      getRecords<LoanQuoteDto>(
        shop.shopId,
        `loans/${loanId}/quote`,
        signal,
      ),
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
    if (!confirm("Confirm loan issuance? This will lock in agreed terms and record cash disbursement."))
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
      value: formatINR(
        Number(loan ? loan.outstandingPrincipalPaise : draft.principalPaise) / 100,
      ),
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
            {/* 1. Unissued draft: show Issue button */}
            {!loan && canIssueLoan && (
              <Button
                onClick={handleIssueLoan}
                disabled={isIssuePending}
                className="h-[44px] gap-2 bg-accent text-accent-foreground hover:bg-accent/90"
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

            <StatusBadge status={loan ? loan.status : "draft"} />
          </div>
        }
      />

      {/* Terms & Customer card */}
      <section className={cn(panel, "p-5 sm:p-6")}>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-border">
          <div className="flex items-center gap-2.5">
            <h2 className="text-[18px] font-bold text-foreground">
              {loan ? "Active Loan Agreement" : "Loan Draft Terms"}
            </h2>
            {loan?.status === "settled" && (
              <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-700 border border-emerald-200">
                <CheckCircle2 className="h-3 w-3" /> Fully Settled
              </span>
            )}
          </div>
          {customer.data && (
            <div className="flex items-center gap-2 text-sm">
              <span className="text-muted-foreground">Borrower:</span>
              <Link
                to={shopPath(shop.shopId, "customers/" + customer.data.id)}
                className="font-bold text-foreground hover:underline inline-flex items-center gap-1.5"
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
            <div key={label} className={cn(panel, "p-4 bg-background/50")}>
              <dt className="text-muted-foreground text-[13px] font-medium">{label}</dt>
              <dd className="mt-1.5 font-bold text-[18px] tabular-nums text-foreground">{value}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-4 pt-3 border-t border-border/60 flex flex-wrap items-center justify-between text-xs text-muted-foreground gap-2">
          <div>
            Pledged: <span className="font-semibold text-foreground">{dayLabel.format(new Date(draft.pledgeDate))}</span>
            {loan && (
              <>
                {" • "}Maturity: <span className="font-semibold text-foreground">{dayLabel.format(new Date(loan.maturityDate))}</span>
              </>
            )}
          </div>
          <div>
            Billing Policy: <span className="font-semibold text-foreground">30-Day Started Period Simple Interest</span>
          </div>
        </div>
      </section>

      {/* Pledged Items */}
      <section className={panel}>
        <div className="p-5 sm:p-6 pb-4 flex items-center justify-between">
          <h2 className="text-[18px] font-bold text-foreground">
            Pledged Collateral ({items.length})
          </h2>
          <span className="text-xs text-muted-foreground flex items-center gap-1">
            {loan?.status === "settled" ? (
              <span className="text-emerald-700 font-semibold flex items-center gap-1">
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
                      className="h-10 w-10 rounded-lg object-cover border border-border shrink-0"
                    />
                  ) : (
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted text-muted-foreground shrink-0">
                      <ImageIcon className="h-5 w-5" />
                    </div>
                  )}
                  <div>
                    <div className="font-semibold text-foreground">{item.description}</div>
                    {item.category && item.category !== "other" && (
                      <div className="text-[11px] text-muted-foreground capitalize">
                        {item.category}
                      </div>
                    )}
                  </div>
                </div>
              </td>
              <td>
                <div className="flex items-center gap-1.5">
                  <span className="inline-flex rounded-md bg-muted px-2 py-0.5 text-xs font-semibold capitalize text-muted-foreground">
                    {item.metal}
                  </span>
                  <span className="text-xs text-muted-foreground">{item.purity || "—"}</span>
                </div>
              </td>
              <td className="text-right tabular-nums font-semibold">
                {item.grossWeight ? item.grossWeight + " g" : "—"}
              </td>
              <td className="text-right tabular-nums text-xs text-muted-foreground">
                {item.netWeight ? item.netWeight + " g" : "—"}
              </td>
              <td className="text-xs text-muted-foreground">{item.storageReference || "Locker Safe"}</td>
              <td className="text-xs text-muted-foreground max-w-xs truncate">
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
    reference: "",
    principal: "",
    rate: "",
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

  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { principal, ...rest } = terms;
    const parsed = pawnDraftInput.safeParse({
      ...rest,
      principalPaise: paise(principal),
      customerId: selected?.id ?? "",
      items: items.map((item) => ({
        description: item.description,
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
    setErrors(parsed.success ? {} : getErrors(parsed.error.issues));
    if (parsed.success) setReview(parsed.data);
  }

  function updateItem(key: string, values: Partial<ItemField>) {
    setItems((previous) =>
      previous.map((item) => (item.key === key ? { ...item, ...values } : item)),
    );
  }

  if (!allowed || !can(shop, "customers:read")) return <Denied />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="New pawn ticket"
        description="Record customer pledge, collateral details and agreed loan terms."
      />

      {review ? (
        <section className={cn(panel, "max-w-3xl space-y-6 p-6 sm:p-7")}>
          <h2 className="text-[18px] font-bold text-foreground">Review Draft Terms</h2>
          <dl className="grid gap-4 sm:grid-cols-2">
            {[
              ["Customer", selected?.name],
              ["Ticket reference", review.reference],
              ["Principal", formatINR(Number(review.principalPaise) / 100)],
              ["Interest rate", review.rate + "% " + review.ratePeriod],
              ["Pledge date", dayLabel.format(new Date(review.pledgeDate))],
            ].map(([label, value]) => (
              <div key={label} className={cn(panel, "p-4 bg-background/50")}>
                <dt className="text-muted-foreground text-[13px] font-medium">{label}</dt>
                <dd className="mt-1 font-bold text-[17px] tabular-nums text-foreground">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="border-border border-t pt-5">
            <h3 className="text-sm font-semibold text-foreground mb-3">
              Pledged Collateral ({review.items.length} items)
            </h3>
            <div className="space-y-2.5">
              {review.items.map((item, index) => (
                <div
                  key={index}
                  className="rounded-xl border border-border bg-background/40 p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    {item.photos && item.photos[0] ? (
                      <img
                        src={item.photos[0]}
                        alt=""
                        className="h-10 w-10 rounded-lg object-cover border border-border"
                      />
                    ) : (
                      <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                        <ImageIcon className="h-5 w-5" />
                      </div>
                    )}
                    <div>
                      <div className="font-semibold text-sm text-foreground">{item.description}</div>
                      <div className="flex items-center gap-2 mt-0.5 text-xs text-muted-foreground">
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
                    <span className="text-xs text-muted-foreground bg-muted px-2 py-1 rounded-md">
                      {item.storageReference}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {mutation.isError && (
            <p role="alert" className="text-[#DC2626] text-sm font-semibold">
              {recordError(mutation.error)}
            </p>
          )}

          <div className="border-border flex flex-wrap justify-end gap-2.5 border-t pt-5">
            <Button
              variant="outline"
              className="bg-surface h-[44px]"
              disabled={mutation.isPending}
              onClick={() => {
                mutation.reset();
                setReview(undefined);
              }}
            >
              Edit draft
            </Button>
            <Button
              className="h-[44px]"
              disabled={mutation.isPending}
              onClick={() => mutation.mutate(review)}
            >
              {mutation.isPending ? "Saving…" : "Save draft"}
            </Button>
          </div>
        </section>
      ) : (
        <form noValidate onSubmit={prepare} className="max-w-3xl space-y-6">
          {/* Customer Selection */}
          <section className={cn(panel, "space-y-4 p-5 sm:p-6")}>
            <h2 className="text-[18px] font-bold text-foreground">Customer</h2>
            {selected ? (
              <div className="bg-[#EDF3EE] text-[#365D49] flex flex-wrap items-center justify-between gap-3 rounded-xl px-4 py-3.5 text-sm">
                <div className="flex items-center gap-3">
                  {selected.photoUrl ? (
                    <img
                      src={selected.photoUrl}
                      alt=""
                      className="h-8 w-8 rounded-full object-cover border border-[#365D49]/30"
                    />
                  ) : (
                    <UserCheck className="h-5 w-5" />
                  )}
                  <div>
                    <span className="font-bold text-[15px]">{selected.name}</span>
                    <span className="text-xs ml-2 opacity-80">{selected.phone || selected.city}</span>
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
                          <span className="font-semibold text-foreground">{customer.name}</span>
                          <span className="text-muted-foreground text-xs">
                            {customer.phone || customer.city}
                          </span>
                        </button>
                      </li>
                    ))}
                    {customers.query.data.records.length === 0 && (
                      <li className="text-muted-foreground p-4 text-sm text-center">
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
              <p role="alert" className="text-[#DC2626] text-sm font-semibold">
                Choose a customer.
              </p>
            )}
          </section>

          {/* Ticket and Loan Terms */}
          <section className={cn(panel, "space-y-4 p-5 sm:p-6")}>
            <h2 className="text-[18px] font-bold text-foreground">Loan Terms</h2>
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
                  <label htmlFor="ratePeriod" className="mb-1.5 block text-[14px] font-medium text-foreground">
                    Period
                  </label>
                  <select
                    id="ratePeriod"
                    value={terms.ratePeriod}
                    onChange={(e) => setTerms({ ...terms, ratePeriod: e.target.value as "monthly" | "annual" })}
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
                <h2 className="text-[18px] font-bold text-foreground">Pledged Collateral Items</h2>
                <p className="text-xs text-muted-foreground">Add all ornaments and items pledged under this ticket</p>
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
                className="border-border grid gap-4 rounded-xl border p-5 sm:grid-cols-2 bg-background/30"
              >
                <legend className="px-2 text-sm font-bold text-foreground">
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
                  <label htmlFor={`${item.key}-category`} className="text-sm font-medium text-foreground block mb-1.5">
                    Category
                  </label>
                  <select
                    id={`${item.key}-category`}
                    className={field}
                    value={item.category}
                    onChange={(event) =>
                      updateItem(item.key, { category: event.target.value as CollateralItem["category"] })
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
                  <label htmlFor={`${item.key}-metal`} className="text-sm font-medium text-foreground block mb-1.5">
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
                  <label htmlFor={`${item.key}-netWeight`} className="text-sm font-medium text-foreground block mb-1.5">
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
                  <label htmlFor={`${item.key}-purity`} className="text-sm font-medium text-foreground block mb-1.5">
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
                  <label htmlFor={`${item.key}-storage`} className="text-sm font-medium text-foreground block mb-1.5">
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
                  <label htmlFor={`${item.key}-notes`} className="text-sm font-medium text-foreground block mb-1.5">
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
                <div className="sm:col-span-2 pt-2 border-t border-border/60">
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
                  <div className="sm:col-span-2 flex justify-end pt-2">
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
