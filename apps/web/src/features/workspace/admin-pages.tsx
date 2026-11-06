import { useClerk } from "@clerk/clerk-react";
import type { AccessRequestSummary, AccountAccessStatus } from "@girvii/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { ClipboardList, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { Link, Navigate, Outlet, useOutletContext, useParams } from "react-router-dom";
import { toast } from "sonner";

import { Button, buttonVariants } from "../../components/ui/button.js";
import { apiClient } from "../../lib/api-client.js";
import { cn } from "../../lib/utils.js";
import { useCurrentUser } from "../auth/hooks/use-current-user.js";
import {
  DataTable,
  dayLabel,
  field,
  LoadingState,
  PageHeader,
  panel,
  Retry,
  StatusBadge,
  WorkspaceDialog,
  WorkspaceState,
} from "./workspace-ui.js";

const statuses = ["pending", "approved", "rejected", "suspended"] as const;
type ReviewAction = "approve" | "reject" | "suspend";
const labels: Record<ReviewAction, string> = {
  approve: "Approve",
  reject: "Reject",
  suspend: "Suspend",
};
const basePath = "/api/v1/admin/access-requests";
const adminPath = "/admin/access-requests";

export function AdminLayout() {
  const identity = useCurrentUser();
  const { signOut } = useClerk();
  const queryClient = useQueryClient();
  const [busy, setBusy] = useState(false);
  const permitted =
    !identity.isDemoSession &&
    !identity.isError &&
    identity.user?.role === "platform_admin" &&
    identity.user.isActive;

  async function endSession() {
    setBusy(true);
    try {
      await signOut({ redirectUrl: "/login" });
      await queryClient.cancelQueries();
      queryClient.clear();
    } catch {
      setBusy(false);
      toast.error("Could not sign out. Try again.");
    }
  }

  return (
    <div className="workspace-theme bg-background text-foreground min-h-screen">
      <header className="border-border bg-surface flex min-h-16 flex-wrap items-center justify-between gap-2 border-b px-4 sm:px-8">
        <Link to={adminPath} className="font-heading text-base font-bold">
          Platform administration
        </Link>
        <div className="flex items-center gap-2">
          <Link to="/app" className={buttonVariants({ variant: "ghost", className: "h-11" })}>
            Workspace
          </Link>
          {permitted && (
            <Button
              type="button"
              variant="ghost"
              className="h-11"
              onClick={() => void endSession()}
              disabled={busy}
            >
              Sign out
            </Button>
          )}
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-4 sm:p-8">
        {identity.isLoading || busy ? (
          <LoadingState />
        ) : identity.isError ? (
          <div className={panel}>
            <WorkspaceState
              title="Could not verify your session"
              action={<Retry run={identity.refetch} />}
            />
          </div>
        ) : permitted ? (
          <Outlet context={identity.user?.id} />
        ) : (
          <div className={panel}>
            <WorkspaceState icon={ShieldAlert} title="Platform access denied" />
          </div>
        )}
      </main>
    </div>
  );
}

function AdminError({ error, retry }: { error: unknown; retry: () => void }) {
  const status = isAxiosError(error) ? error.response?.status : undefined;
  return (
    <div className={panel}>
      <WorkspaceState
        icon={ShieldAlert}
        title={
          status === 403
            ? "Platform access denied"
            : status === 404
              ? "Access request not found"
              : "Could not load access requests"
        }
        description={
          status === 403
            ? "An administrator session with multi-factor authentication is required."
            : undefined
        }
        action={status === 403 || status === 404 ? undefined : <Retry run={retry} />}
      />
    </div>
  );
}

export function AccessRequestsPage() {
  const userId = useOutletContext<string>();
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState<AccountAccessStatus | "">("");
  const query = useQuery({
    queryKey: ["platform", userId, "access-requests"],
    queryFn: async ({ signal }) =>
      (await apiClient.get<{ data: AccessRequestSummary[] }>(basePath, { signal })).data.data,
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });

  if (query.isPending) return <LoadingState label="Loading access requests" />;
  if (query.isError) return <AdminError error={query.error} retry={() => void query.refetch()} />;
  const term = search.trim().toLowerCase();
  const requests = query.data.filter((request) => request.status !== "draft");
  const filtered = requests.filter(
    (request) =>
      (!status || request.status === status) &&
      [request.businessName, request.applicantEmail, request.city].some((part) =>
        part.toLowerCase().includes(term),
      ),
  );
  return (
    <div className="space-y-6">
      <PageHeader title="Access requests" />
      <dl className="grid grid-cols-2 gap-3.5 sm:gap-4 md:grid-cols-4">
        {statuses.map((value) => (
          <div key={value} className={cn(panel, "p-5 sm:p-6")}>
            <dt className="text-muted-foreground text-[13px] font-medium capitalize">{value}</dt>
            <dd className="font-heading mt-2 text-[28px] sm:text-[30px] font-bold tabular-nums text-foreground leading-none">
              {requests.filter((request) => request.status === value).length}
            </dd>
          </div>
        ))}
      </dl>
      <section className={panel}>
        <div className="flex flex-wrap gap-3 p-5 sm:p-6 pb-4">
          <input
            aria-label="Search access requests"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className={cn(field, "sm:max-w-xs")}
            placeholder="Search business, email or city"
          />
          <select
            aria-label="Filter by status"
            value={status}
            onChange={(event) => setStatus(event.target.value as AccountAccessStatus | "")}
            className={cn(field, "sm:w-40")}
          >
            <option value="">All statuses</option>
            {statuses.map((value) => (
              <option key={value} value={value}>
                {value.charAt(0).toUpperCase() + value.slice(1)}
              </option>
            ))}
          </select>
        </div>
        {filtered.length ? (
          <DataTable
            title="Access requests"
            columns={[
              { label: "Business" },
              { label: "Applicant" },
              { label: "Location" },
              { label: "Submitted" },
              { label: "Status" },
            ]}
          >
            {filtered.map((request) => (
              <tr key={request.id}>
                <td>
                  <Link className="font-semibold text-foreground hover:underline" to={adminPath + "/" + request.id}>
                    {request.businessName}
                  </Link>
                </td>
                <td className="break-all text-muted-foreground">{request.applicantEmail}</td>
                <td>
                  {request.city}, {request.state}
                </td>
                <td className="whitespace-nowrap">
                  {dayLabel.format(new Date(request.submittedAt))}
                </td>
                <td>
                  <StatusBadge status={request.status} />
                </td>
              </tr>
            ))}
          </DataTable>
        ) : (
          <WorkspaceState
            icon={ClipboardList}
            title={search || status ? "No matching requests" : "No submitted requests"}
          />
        )}
      </section>
    </div>
  );
}

export function AccessRequestPage() {
  const userId = useOutletContext<string>();
  const { requestId } = useParams();
  const queryClient = useQueryClient();
  const [action, setAction] = useState<ReviewAction>();
  const [notes, setNotes] = useState("");
  const url = basePath + "/" + encodeURIComponent(requestId ?? "");
  const query = useQuery({
    queryKey: ["platform", userId, "access-requests", requestId],
    queryFn: async ({ signal }) =>
      (await apiClient.get<{ data: AccessRequestSummary }>(url, { signal })).data.data,
    enabled: Boolean(requestId),
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });
  const review = useMutation({
    mutationFn: (operation: ReviewAction) =>
      apiClient.post(url + "/" + operation, { notes: notes.trim() || undefined }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["platform", userId, "access-requests"] });
      setAction(undefined);
      setNotes("");
      toast.success("Access request updated.");
    },
  });
  if (!requestId) return <Navigate to={adminPath} replace />;
  if (query.isPending) return <LoadingState label="Loading access request" />;
  if (query.isError) return <AdminError error={query.error} retry={() => void query.refetch()} />;
  const record = query.data;
  const operations = record.operationsData;
  const buttons: ReviewAction[] =
    record.status === "pending"
      ? ["reject", "approve"]
      : record.status === "approved"
        ? ["suspend"]
        : [];
  const details: [string, string | null | undefined][] = [
    ["Status", record.status],
    ["Applicant", record.applicantName],
    ["Email", record.applicantEmail],
    ["Location", [record.city, record.state].filter(Boolean).join(", ")],
    ["Shop code", record.shopCode],
    ["Submitted", dayLabel.format(new Date(record.submittedAt))],
    ["Reviewed", record.reviewedAt ? dayLabel.format(new Date(record.reviewedAt)) : undefined],
    ["Number of shops", operations?.shopsCount],
    ["Team size", operations?.teamSize],
    ["Record method", operations?.recordMethod],
    ["Pawn volume", operations?.pawnVolume],
    ["Interested in", record.surveyData?.interestedFeatures.join(", ")],
    ["How they heard about Girvii", record.surveyData?.discoverySource],
    ["Challenges", record.surveyData?.challenges],
    ["Latest review notes", record.reviewNotes],
  ];

  function close() {
    if (!review.isPending) {
      setAction(undefined);
      setNotes("");
      review.reset();
    }
  }

  return (
    <div className="space-y-5">
      <nav aria-label="Breadcrumb" className="text-sm">
        <Link to={adminPath} className="text-accent-foreground font-semibold hover:underline">
          Access requests
        </Link>
        <span className="text-muted-foreground mx-2">/</span>
        <span aria-current="page">Review</span>
      </nav>
      <PageHeader
        title={record.businessName}
        description="Access request"
        action={
          <div className="flex flex-wrap gap-2.5">
            {buttons.map((operation) => (
              <Button
                key={operation}
                type="button"
                className={cn("h-[44px]", operation === "reject" && "bg-surface")}
                variant={
                  operation === "approve"
                    ? "default"
                    : operation === "suspend"
                      ? "destructive"
                      : "outline"
                }
                onClick={() => setAction(operation)}
              >
                {labels[operation]}
              </Button>
            ))}
          </div>
        }
      />
      <section className={cn(panel, "space-y-4 p-5 sm:p-6")}>
        <h2 className="text-[18px] font-bold text-foreground">Application details</h2>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {details.map(([label, value]) => (
            <div key={label} className={cn(panel, "p-4 bg-background/50")}>
              <dt className="text-muted-foreground text-[13px] font-medium">{label}</dt>
              <dd className="mt-1.5 whitespace-pre-wrap break-words text-[15px] font-semibold text-foreground">
                {label === "Status" && value ? <StatusBadge status={value} /> : value || "—"}
              </dd>
            </div>
          ))}
        </dl>
      </section>
      {action && (
        <WorkspaceDialog title={labels[action] + " access request"} onClose={close}>
          <form
            className="space-y-4 p-5 sm:p-6"
            onSubmit={(event) => {
              event.preventDefault();
              if (!review.isPending) review.mutate(action);
            }}
          >
            <h2 className="text-[18px] font-bold text-foreground">
              {labels[action]} {record.businessName}?
            </h2>
            <label className="block text-[14px] font-medium text-foreground">
              Review notes
              <textarea
                autoFocus
                className={cn(field, "mt-2 h-24 py-2.5 resize-none")}
                maxLength={1000}
                placeholder="Optional notes regarding this action…"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </label>
            {review.isError && (
              <p role="alert" className="text-[#DC2626] text-sm font-semibold">
                Could not update this request. Refresh the request and try again.
              </p>
            )}
            <div className="flex flex-wrap justify-end gap-2.5 pt-2">
              <Button
                type="button"
                variant="outline"
                className="bg-surface h-[44px]"
                disabled={review.isPending}
                onClick={close}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="h-[44px]"
                variant={action === "suspend" ? "destructive" : "default"}
                disabled={review.isPending}
              >
                {review.isPending ? "Updating…" : labels[action]}
              </Button>
            </div>
          </form>
        </WorkspaceDialog>
      )}
    </div>
  );
}
