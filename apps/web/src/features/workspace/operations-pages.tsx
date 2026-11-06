import {
  customerInput,
  type CustomerRecord,
  type PawnDraft,
  type PawnDraftInput,
  pawnDraftInput,
} from "@girvii/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { ClipboardList, Plus, Search, ShieldAlert, Trash2, Users } from "lucide-react";
import { useAnimate, useReducedMotion } from "motion/react";
import { type FormEvent, type ReactNode, useEffect, useId, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { toast } from "sonner";
import type { ZodIssue } from "zod";

import { Button, buttonVariants } from "../../components/ui/button.js";
import { apiClient } from "../../lib/api-client.js";
import { cn } from "../../lib/utils.js";
import { useWorkspace } from "./app-layout.js";
import { getRecords, listRecords, recordsPath, useDebounced } from "./operations-api.js";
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
  return "The request could not be completed.";
}

function ReadError({ error, retry }: { error: unknown; retry: () => void }) {
  const status = isAxiosError(error) && error.response?.status;
  return (
    <div className={panel}>
      <WorkspaceState
        title={recordError(error)}
        action={status === 403 || status === 404 ? undefined : <Retry run={retry} />}
      />
    </div>
  );
}

function Denied() {
  return (
    <div className={panel}>
      <WorkspaceState
        icon={ShieldAlert}
        title="Access denied"
        description="Your shop role does not allow this action."
      />
    </div>
  );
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
    <label className="relative block max-w-sm">
      <span className="sr-only">{label}</span>
      <Search
        size={16}
        className="text-muted-foreground absolute left-3 top-3.5"
        aria-hidden="true"
      />
      <input
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder={label}
        maxLength={150}
        className={cn(field, "pl-9")}
      />
    </label>
  );
}

function Pagination({
  page,
  hasNext,
  setPage,
}: {
  page: number;
  hasNext: boolean;
  setPage: (page: number) => void;
}) {
  if (page === 1 && !hasNext) return null;
  return (
    <div className="border-border flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-sm sm:px-5">
      <span className="text-muted-foreground font-medium">Page {page}</span>
      <div className="flex gap-2">
        <Button
          variant="outline"
          className="bg-surface h-10"
          disabled={page === 1}
          onClick={() => setPage(page - 1)}
        >
          Previous
        </Button>
        <Button
          variant="outline"
          className="bg-surface h-10"
          disabled={!hasNext}
          onClick={() => setPage(page + 1)}
        >
          Next
        </Button>
      </div>
    </div>
  );
}

function useRecords<T>(resource: string, allowed: boolean, customerId?: string) {
  const { user, shop, demo } = useWorkspace();
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const q = useDebounced(search.trim());
  const query = useQuery({
    queryKey: ["workspace", user.id, shop.shopId, demo, resource, q, page, customerId],
    queryFn: ({ signal }) => listRecords<T>(shop.shopId, resource, q, page, signal, customerId),
    enabled: allowed,
    retry: false,
  });
  return {
    query,
    search,
    setSearch: (value: string) => {
      setSearch(value);
      setPage(1);
    },
    page,
    setPage,
  };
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
          <SearchInput value={search} setValue={setSearch} label="Search name, phone or city" />
        </div>
        {query.isPending ? (
          <div className="p-5">
            <LoadingState label="Loading customers" />
          </div>
        ) : query.isError ? (
          <ReadError error={query.error} retry={() => void query.refetch()} />
        ) : query.data.records.length ? (
          <DataTable
            title="Customer records"
            columns={[
              { label: "Customer" },
              { label: "Phone" },
              { label: "City" },
              { label: "Added" },
            ]}
          >
            {query.data.records.map((record) => (
              <tr key={record.id}>
                <td>
                  <Link
                    to={shopPath(shop.shopId, "customers/" + record.id)}
                    className="font-semibold hover:underline"
                  >
                    {record.name}
                  </Link>
                </td>
                <td>{record.phone || "—"}</td>
                <td>{record.city || "—"}</td>
                <td className="text-muted-foreground whitespace-nowrap">
                  {dayLabel.format(new Date(record.createdAt))}
                </td>
              </tr>
            ))}
          </DataTable>
        ) : (
          <WorkspaceState
            icon={Users}
            title={search ? "No matching customers" : "No customers yet"}
          />
        )}
        {query.data && <Pagination page={page} hasNext={query.data.hasNext} setPage={setPage} />}
      </section>
    </div>
  );
}

function useRecord<T>(resource: string, id: string | undefined, allowed: boolean) {
  const { shop, user, demo } = useWorkspace();
  return useQuery({
    queryKey: ["workspace", user.id, shop.shopId, demo, resource, "record", id],
    queryFn: ({ signal }) =>
      getRecords<T>(shop.shopId, resource + "/" + encodeURIComponent(id ?? ""), signal),
    enabled: allowed && Boolean(id),
    retry: false,
  });
}

export function CustomerPage() {
  const { customerId } = useParams();
  const { shop, allowed } = useWorkspace("customers:read");
  const query = useRecord<CustomerRecord>("customers", customerId, allowed);
  if (!allowed) return <Denied />;
  if (query.isPending) return <LoadingState label="Loading customer" />;
  if (query.isError) return <ReadError error={query.error} retry={() => void query.refetch()} />;
  const customer = query.data;
  const details = [
    ["Phone", customer.phone],
    ["City", customer.city],
    ["Address", customer.address],
    ["Added", dayLabel.format(new Date(customer.createdAt))],
    ["Notes", customer.notes],
  ];
  return (
    <div className="space-y-5">
      <PageHeader
        title={customer.name}
        action={
          <div className="flex flex-wrap gap-2.5">
            {can(shop, "pawns:read") && (
              <Link
                to={shopPath(shop.shopId, "pawns?customer=" + encodeURIComponent(customer.id))}
                className={buttonVariants({ variant: "outline", className: "bg-surface h-[44px]" })}
              >
                Pawn ticket drafts
              </Link>
            )}
            {can(shop, "customers:update") && (
              <Link
                to={shopPath(shop.shopId, "customers/" + customer.id + "/edit")}
                className={buttonVariants({ className: "h-[44px]" })}
              >
                Edit customer
              </Link>
            )}
          </div>
        }
      />
      <section className={cn(panel, "max-w-3xl p-5 sm:p-6")}>
        <h2 className="mb-4 text-[18px] font-bold text-foreground">Customer information</h2>
        <dl className="grid gap-5 sm:grid-cols-2">
          {details.map(([label, value]) => (
            <div key={label} className="min-w-0">
              <dt className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">{label}</dt>
              <dd className="mt-1 whitespace-pre-wrap break-words text-[15px] font-medium text-foreground">{value || "—"}</dd>
            </div>
          ))}
        </dl>
      </section>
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
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [attempt, setAttempt] = useState(0);
  const mutation = useMutation({
    mutationFn: async (data: ReturnType<typeof customerInput.parse>) => {
      const path = recordsPath(shop.shopId, "customers" + (original ? "/" + original.id : ""));
      const response = await apiClient.request<{ data: CustomerRecord }>({
        url: path,
        method: original ? "PATCH" : "POST",
        data,
      });
      return response.data.data;
    },
    onSuccess: (record) => {
      void queryClient.invalidateQueries({ queryKey: ["workspace", user.id, shop.shopId] });
      toast.success(original ? "Customer updated." : "Customer added.");
      navigate(
        shopPath(shop.shopId, can(shop, "customers:read") ? "customers/" + record.id : "dashboard"),
      );
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mutation.isPending) return;
    const parsed = customerInput.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    setAttempt((count) => count + 1);
    setErrors(parsed.success ? {} : getErrors(parsed.error.issues));
    if (parsed.success) mutation.mutate(parsed.data);
  }

  const fields = [
    { name: "name", label: "Full name", type: "text", max: 150 },
    { name: "phone", label: "Phone", type: "tel", max: 20 },
    { name: "city", label: "City", type: "text", max: 100 },
    { name: "address", label: "Address", type: "textarea", max: 400 },
    { name: "notes", label: "Notes", type: "textarea", max: 1000 },
  ] as const;

  return (
    <div className="space-y-5">
      <PageHeader title={original ? "Edit customer" : "Add customer"} />
      <form noValidate className={cn(panel, "max-w-2xl space-y-5 p-5 sm:p-6")} onSubmit={submit}>
        {fields.map(({ name, label, type, max }) => (
          <InputLabel key={name} label={label} name={name} error={errors[name]} attempt={attempt}>
            {(errorId) =>
              type === "textarea" ? (
                <textarea
                  id={name}
                  name={name}
                  defaultValue={original?.[name]}
                  maxLength={max}
                  aria-invalid={Boolean(errorId)}
                  aria-describedby={errorId}
                  className={cn(field, "h-24 py-2.5 resize-none")}
                />
              ) : (
                <input
                  id={name}
                  name={name}
                  type={type}
                  defaultValue={original?.[name]}
                  maxLength={max}
                  aria-invalid={Boolean(errorId)}
                  aria-describedby={errorId}
                  required={name === "name"}
                  className={field}
                />
              )
            }
          </InputLabel>
        ))}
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
        description="Review saved drafts."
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
            <LoadingState label="Loading pawn ticket drafts" />
          </div>
        ) : query.isError ? (
          <ReadError error={query.error} retry={() => void query.refetch()} />
        ) : query.data.records.length ? (
          <DataTable
            title="Pawn ticket drafts"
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
                    className="font-semibold text-foreground hover:underline"
                  >
                    {record.reference}
                  </Link>
                </td>
                <td>
                  {record.items.length === 1
                    ? record.items[0]?.description
                    : record.items.length + " items"}
                </td>
                <td className="whitespace-nowrap text-right tabular-nums font-semibold">
                  {formatINR(Number(record.principalPaise) / 100)}
                </td>
                <td className="whitespace-nowrap">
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
            title={search ? "No matching drafts" : "No pawn ticket drafts yet"}
          />
        )}
        {query.data && <Pagination page={page} hasNext={query.data.hasNext} setPage={setPage} />}
      </section>
    </div>
  );
}

export function PawnPage() {
  const { pawnId } = useParams();
  const { shop, allowed } = useWorkspace("pawns:read");
  const query = useRecord<PawnDraft>("pawns", pawnId, allowed);
  const customer = useRecord<CustomerRecord>(
    "customers",
    query.data?.customerId,
    allowed && can(shop, "customers:read"),
  );
  if (!allowed) return <Denied />;
  if (query.isPending) return <LoadingState label="Loading pawn ticket" />;
  if (query.isError) return <ReadError error={query.error} retry={() => void query.refetch()} />;
  const draft = query.data;
  const details = [
    { label: "Principal", value: formatINR(Number(draft.principalPaise) / 100) },
    { label: "Interest rate", value: draft.rate + "% " + draft.ratePeriod },
    { label: "Pledge date", value: dayLabel.format(new Date(draft.pledgeDate)) },
    { label: "Recorded", value: dayLabel.format(new Date(draft.createdAt)) },
  ];
  return (
    <div className="space-y-5">
      <PageHeader
        title={draft.reference}
        description="Draft pawn ticket"
        action={<StatusBadge status="draft" />}
      />
      <section className={cn(panel, "p-5 sm:p-6")}>
        <h2 className="text-[18px] font-bold text-foreground">Pledge terms</h2>
        {customer.data && (
          <p className="mt-2 text-sm">
            <span className="text-muted-foreground mr-1.5">Customer:</span>
            <Link
              to={shopPath(shop.shopId, "customers/" + customer.data.id)}
              className="font-semibold text-foreground underline hover:text-accent-foreground"
            >
              {customer.data.name}
            </Link>
          </p>
        )}
        <dl className="mt-4 grid grid-cols-2 gap-4 md:grid-cols-4">
          {details.map(({ label, value }) => (
            <div key={label} className={cn(panel, "p-4 bg-background/50")}>
              <dt className="text-muted-foreground text-[13px] font-medium">{label}</dt>
              <dd className="mt-1.5 font-bold text-[18px] tabular-nums text-foreground">{value}</dd>
            </div>
          ))}
        </dl>
      </section>
      <section className={panel}>
        <h2 className="p-5 sm:p-6 pb-4 text-[18px] font-bold text-foreground">Pledged items</h2>
        <DataTable
          title="Draft collateral"
          columns={[
            { label: "Description" },
            { label: "Metal" },
            { label: "Purity" },
            { label: "Gross weight", numeric: true },
          ]}
        >
          {draft.items.map((item, index) => (
            <tr key={index}>
              <td className="font-semibold text-foreground">{item.description}</td>
              <td className="capitalize">
                <span className="inline-flex rounded-md bg-muted px-2 py-0.5 text-xs font-semibold capitalize text-muted-foreground">
                  {item.metal}
                </span>
              </td>
              <td>{item.purity || "—"}</td>
              <td className="text-right tabular-nums font-semibold">
                {item.grossWeight ? item.grossWeight + " g" : "—"}
              </td>
            </tr>
          ))}
        </DataTable>
      </section>
    </div>
  );
}

type ItemField = PawnDraftInput["items"][number] & { key: string };
const newItem = (): ItemField => ({
  key: crypto.randomUUID(),
  description: "",
  metal: "gold",
  grossWeight: "",
  purity: "",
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
  const customers = useRecords<CustomerRecord>("customers", allowed && can(shop, "customers:read"));
  const [selected, setSelected] = useState<CustomerRecord>();
  const [items, setItems] = useState<ItemField[]>(() => [newItem()]);
  const [terms, setTerms] = useState(() => ({
    reference: "",
    principal: "",
    rate: "",
    ratePeriod: "",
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
      items: items.map(({ description, metal, grossWeight, purity }) => ({
        description,
        metal,
        grossWeight,
        purity,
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
    <div className="space-y-5">
      <PageHeader
        title="New pawn ticket"
        description="Save customer, collateral and agreed terms for review."
      />
      {review ? (
        <section className={cn(panel, "max-w-3xl space-y-5 p-5 sm:p-6")}>
          <h2 className="text-[18px] font-bold text-foreground">Review draft</h2>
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
          <div className="border-border border-t pt-4">
            <h3 className="text-sm font-semibold text-foreground">Pledged items ({review.items.length})</h3>
            <ul className="text-muted-foreground mt-2 space-y-1.5 text-sm">
              {review.items.map((item, index) => (
                <li key={index} className="flex items-center gap-2">
                  <span className="font-medium text-foreground">{item.description}</span>
                  <span className="inline-flex rounded-md bg-muted px-2 py-0.5 text-xs font-semibold capitalize text-muted-foreground">{item.metal}</span>
                  {item.grossWeight ? <span className="text-xs tabular-nums text-muted-foreground">{item.grossWeight} g</span> : null}
                  {item.purity ? <span className="text-xs text-muted-foreground">{item.purity}</span> : null}
                </li>
              ))}
            </ul>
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
        <form noValidate onSubmit={prepare} className="max-w-3xl space-y-5">
          <section className={cn(panel, "space-y-4 p-5 sm:p-6")}>
            <h2 className="text-[18px] font-bold text-foreground">Customer</h2>
            {selected ? (
              <div className="bg-[#EDF3EE] text-[#365D49] flex flex-wrap items-center justify-between gap-3 rounded-lg px-4 py-3 text-sm">
                <span className="font-bold text-[15px]">{selected.name}</span>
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
                  label="Find an existing customer"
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
                  <ul className="divide-border border-border max-h-52 divide-y overflow-y-auto rounded-lg border">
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
                      <li className="text-muted-foreground p-4 text-sm text-center">No matching customers.</li>
                    )}
                  </ul>
                )}
                {customers.query.data && (
                  <Pagination
                    page={customers.page}
                    hasNext={customers.query.data.hasNext}
                    setPage={customers.setPage}
                  />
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
          <section className={cn(panel, "space-y-4 p-5 sm:p-6")}>
            <h2 className="text-[18px] font-bold text-foreground">Ticket and terms</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              {(
                [
                  { name: "reference", label: "Ticket reference", kind: "text", max: 80 },
                  { name: "pledgeDate", label: "Pledge date", kind: "date" },
                  { name: "principal", label: "Principal (₹)", kind: "text", max: 15 },
                  { name: "rate", label: "Interest rate (%)", kind: "text", max: 8 },
                ] as const
              ).map(({ name, label, kind, ...rest }) => (
                <InputLabel
                  key={name}
                  label={label}
                  name={name}
                  attempt={attempt}
                  error={errors[name === "principal" ? "principalPaise" : name]}
                >
                  {(errorId) => (
                    <input
                      id={name}
                      type={kind}
                      required
                      maxLength={"max" in rest ? rest.max : undefined}
                      value={terms[name]}
                      inputMode={name === "principal" || name === "rate" ? "decimal" : undefined}
                      aria-invalid={Boolean(errorId)}
                      aria-describedby={errorId}
                      onChange={(event) => setTerms({ ...terms, [name]: event.target.value })}
                      className={field}
                    />
                  )}
                </InputLabel>
              ))}
              <InputLabel
                label="Rate period"
                name="rate-period"
                attempt={attempt}
                error={errors.ratePeriod ? "Choose a rate period." : undefined}
              >
                {(errorId) => (
                  <select
                    id="rate-period"
                    required
                    value={terms.ratePeriod}
                    aria-invalid={Boolean(errorId)}
                    aria-describedby={errorId}
                    className={field}
                    onChange={(event) => setTerms({ ...terms, ratePeriod: event.target.value })}
                  >
                    <option value="">Select rate period</option>
                    <option value="monthly">Monthly</option>
                    <option value="annual">Annual</option>
                  </select>
                )}
              </InputLabel>
            </div>
          </section>
          <section className={cn(panel, "space-y-4 p-5 sm:p-6")}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-[18px] font-bold text-foreground">Pledged items</h2>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="bg-surface h-10 gap-1.5"
                disabled={items.length >= 20}
                onClick={() => setItems([...items, newItem()])}
              >
                <Plus size={16} aria-hidden="true" />
                Add item
              </Button>
            </div>
            {items.map((item, index) => (
              <fieldset
                key={item.key}
                className="border-border grid gap-4 rounded-xl border p-4 sm:p-5 sm:grid-cols-2 bg-background/30"
              >
                <legend className="px-1 text-sm font-semibold text-foreground">Item {index + 1}</legend>
                <InputLabel
                  label="Description"
                  name={item.key + "-description"}
                  attempt={attempt}
                  error={errors["items." + index + ".description"]}
                >
                  {(errorId) => (
                    <input
                      required
                      id={item.key + "-description"}
                      className={field}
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
                <label className="text-sm font-semibold text-foreground">
                  Metal
                  <select
                    className={cn(field, "mt-1.5")}
                    value={item.metal}
                    onChange={(event) =>
                      updateItem(item.key, { metal: event.target.value as ItemField["metal"] })
                    }
                  >
                    <option value="gold">Gold</option>
                    <option value="silver">Silver</option>
                    <option value="other">Other</option>
                  </select>
                </label>
                <InputLabel
                  label="Gross weight (g)"
                  name={item.key + "-weight"}
                  attempt={attempt}
                  error={errors["items." + index + ".grossWeight"]}
                >
                  {(errorId) => (
                    <input
                      id={item.key + "-weight"}
                      className={field}
                      inputMode="decimal"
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
                <label className="text-sm font-semibold text-foreground">
                  Purity
                  <input
                    className={cn(field, "mt-1.5")}
                    value={item.purity}
                    maxLength={40}
                    onChange={(event) => updateItem(item.key, { purity: event.target.value })}
                  />
                </label>
                {items.length > 1 && (
                  <div className="sm:col-span-2 flex justify-end">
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
