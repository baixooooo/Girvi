import type { AccessRequestSummary, AccountAccessStatus } from "@girvii/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { ClipboardList, KeyRound, ShieldAlert } from "lucide-react";
import React, { useState } from "react";
import { Link, Navigate, Outlet, useOutletContext, useParams } from "react-router-dom";
import { toast } from "sonner";

import { Button, buttonVariants } from "../../components/ui/button.js";
import { apiClient, getAdminToken, setAdminToken } from "../../lib/api-client.js";
import { cn } from "../../lib/utils.js";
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
  const queryClient = useQueryClient();
  const [token, setToken] = useState<string | null>(() => getAdminToken());
  const [email, setEmail] = useState("admin@girvi.com");
  const [pin, setPin] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleAdminLogin(event: React.FormEvent) {
    event.preventDefault();
    setSubmitting(true);
    try {
      const res = await apiClient.post<{ data: { token: string } }>("/api/v1/admin/login", {
        email: email.trim(),
        pin: pin.trim(),
      });
      const receivedToken = res.data.data.token;
      setAdminToken(receivedToken);
      setToken(receivedToken);
      toast.success("Administrator session verified");
    } catch (err) {
      const message = isAxiosError(err) ? err.response?.data?.error?.message : null;
      toast.error(message || "Invalid administrator email or PIN");
    } finally {
      setSubmitting(false);
    }
  }

  function endSession() {
    setAdminToken(null);
    setToken(null);
    void queryClient.cancelQueries();
    queryClient.clear();
    toast.success("Signed out of platform administration");
  }

  if (!token) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] p-4">
        <div className="w-full max-w-md rounded-2xl border border-[#E5E7EB] bg-white p-8 shadow-sm">
          <div className="mb-6 flex flex-col items-center text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-[#242824] text-white">
              <KeyRound size={22} />
            </div>
            <h1 className="text-xl font-bold tracking-tight text-[#1F2937]">
              Platform Administration
            </h1>
            <p className="mt-1.5 text-xs text-[#6B7280]">
              Enter the administrator email and PIN key to unlock access request approvals.
            </p>
          </div>

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">
                Administrator Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@girvi.com"
                className={cn(field, "w-full")}
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#374151]">
                Administrator PIN / Key
              </label>
              <input
                type="password"
                required
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="e.g. iouwberiwuberiuwber"
                className={cn(field, "w-full")}
                autoFocus
              />
            </div>
            <Button type="submit" disabled={submitting} className="h-11 w-full">
              {submitting ? "Verifying..." : "Unlock Dashboard"}
            </Button>
          </form>

          <div className="mt-6 border-t border-[#E5E7EB] pt-4 text-center">
            <Link to="/app" className="text-xs text-[#6B7280] hover:underline">
              Return to standard workspace
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="workspace-theme bg-background text-foreground min-h-screen">
      <header className="border-border bg-surface flex min-h-16 flex-wrap items-center justify-between gap-2 border-b px-4 sm:px-8">
        <div className="flex items-center gap-3">
          <Link to={adminPath} className="font-heading text-base font-bold">
            Platform administration
          </Link>
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300">
            admin@girvi.com
          </span>
        </div>
        <div className="flex items-center gap-2">
          <Link to="/app" className={buttonVariants({ variant: "ghost", className: "h-11" })}>
            Workspace
          </Link>
          <Button type="button" variant="ghost" className="h-11" onClick={endSession}>
            Sign out
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-4 sm:p-8">
        <Outlet context="idontknowniki" />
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
  const [approvingId, setApprovingId] = useState<string | null>(null);

  const query = useQuery({
    queryKey: ["platform", userId, "access-requests"],
    queryFn: async ({ signal }) =>
      (await apiClient.get<{ data: AccessRequestSummary[] }>(basePath, { signal })).data.data,
    retry: false,
    staleTime: 0,
    gcTime: 0,
  });

  async function quickApprove(requestId: string, businessName: string) {
    setApprovingId(requestId);
    try {
      await apiClient.post(`${basePath}/${requestId}/approve`, {});
      await query.refetch();
      toast.success(`Approved access for ${businessName}`);
    } catch (err) {
      const msg = isAxiosError(err) ? err.response?.data?.error?.message : null;
      toast.error(msg || "Failed to approve access request");
    } finally {
      setApprovingId(null);
    }
  }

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
            <dd className="font-heading text-foreground mt-2 text-[28px] font-bold tabular-nums leading-none sm:text-[30px]">
              {requests.filter((request) => request.status === value).length}
            </dd>
          </div>
        ))}
      </dl>
      <section className={panel}>
        <div className="flex flex-wrap gap-3 p-5 pb-4 sm:p-6">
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
              { label: "Action" },
            ]}
          >
            {filtered.map((request) => (
              <tr key={request.id}>
                <td>
                  <Link
                    className="text-foreground font-semibold hover:underline"
                    to={adminPath + "/" + request.id}
                  >
                    {request.businessName}
                  </Link>
                </td>
                <td className="text-muted-foreground break-all">
                  {request.applicantEmail.includes("@workspace.girvii.com")
                    ? request.applicantName
                      ? `${request.applicantName} (Clerk Account)`
                      : "Applicant Account"
                    : request.applicantEmail}
                </td>
                <td>
                  {request.city}, {request.state}
                </td>
                <td className="whitespace-nowrap">
                  {dayLabel.format(new Date(request.submittedAt))}
                </td>
                <td>
                  <StatusBadge status={request.status} />
                </td>
                <td>
                  <div className="flex items-center gap-2">
                    {request.status === "pending" && (
                      <Button
                        size="sm"
                        className="h-8 bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
                        onClick={() => void quickApprove(request.id, request.businessName)}
                        disabled={approvingId === request.id}
                      >
                        {approvingId === request.id ? "Approving..." : "Approve"}
                      </Button>
                    )}
                    <Link
                      to={adminPath + "/" + request.id}
                      className={buttonVariants({
                        variant: "ghost",
                        size: "sm",
                        className: "h-8 text-xs font-medium",
                      })}
                    >
                      Review
                    </Link>
                  </div>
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
    [
      "Email",
      record.applicantEmail.includes("@workspace.girvii.com")
        ? record.applicantName
          ? `${record.applicantName} (Clerk Account)`
          : "Applicant Account"
        : record.applicantEmail,
    ],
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
        <h2 className="text-foreground text-[18px] font-bold">Application details</h2>
        <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {details.map(([label, value]) => (
            <div key={label} className={cn(panel, "bg-background/50 p-4")}>
              <dt className="text-muted-foreground text-[13px] font-medium">{label}</dt>
              <dd className="text-foreground mt-1.5 whitespace-pre-wrap break-words text-[15px] font-semibold">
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
            <h2 className="text-foreground text-[18px] font-bold">
              {labels[action]} {record.businessName}?
            </h2>
            <label className="text-foreground block text-[14px] font-medium">
              Review notes
              <textarea
                autoFocus
                className={cn(field, "mt-2 h-24 resize-none py-2.5")}
                maxLength={1000}
                placeholder="Optional notes regarding this action…"
                value={notes}
                onChange={(event) => setNotes(event.target.value)}
              />
            </label>
            {review.isError && (
              <p role="alert" className="text-sm font-semibold text-[#DC2626]">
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
