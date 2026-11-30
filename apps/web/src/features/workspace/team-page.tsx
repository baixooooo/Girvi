import { useUser } from "@clerk/clerk-react";
import type { ShopInvitationRecord, ShopTeamMember } from "@girvii/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, ShieldAlert, UserPlus, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { Button } from "../../components/ui/button.js";
import { apiClient } from "../../lib/api-client.js";
import { cn } from "../../lib/utils.js";
import { useWorkspace } from "./app-layout.js";
import { listRecords } from "./operations-api.js";
import { can } from "./workspace-navigation.js";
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

function Pager({
  page,
  next,
  setPage,
}: {
  page: number;
  next?: boolean;
  setPage: (page: number) => void;
}) {
  if (page === 1 && !next) return null;
  return (
    <div className="border-border flex justify-end gap-2 border-t p-4">
      <Button
        variant="outline"
        className="bg-surface"
        disabled={page === 1}
        onClick={() => setPage(page - 1)}
      >
        Previous
      </Button>
      <Button
        variant="outline"
        className="bg-surface"
        disabled={!next}
        onClick={() => setPage(page + 1)}
      >
        Next
      </Button>
    </div>
  );
}

export function TeamPage() {
  const { allowed, demo, user, shop } = useWorkspace("employees:read");
  const { user: clerkUser } = useUser();
  const [page, setPage] = useState(1);
  const [invitationPage, setInvitationPage] = useState(1);
  const [invite, setInvite] = useState(false);
  const query = useQuery({
    queryKey: ["workspace", user.id, shop.shopId, "team", page],
    queryFn: ({ signal }) => listRecords<ShopTeamMember>(shop.shopId, "team", "", page, signal),
    enabled: allowed && !demo,
    retry: false,
  });
  const invitations = useQuery({
    queryKey: ["workspace", user.id, shop.shopId, "team-invitations", invitationPage],
    queryFn: ({ signal }) =>
      listRecords<ShopInvitationRecord>(
        shop.shopId,
        "team/invitations",
        "",
        invitationPage,
        signal,
      ),
    enabled: allowed && !demo,
    retry: false,
  });
  if (!allowed) return <WorkspaceState icon={ShieldAlert} title="Team access denied" />;
  if (demo) return <WorkspaceState icon={Users} title="Team directory unavailable in demo" />;
  return (
    <div className="space-y-6">
      <PageHeader
        title="Team"
        description={shop.shopName}
        action={
          shop.isOwner &&
          can(shop, "employees:invite") && (
            <Button className="h-[44px] gap-2" type="button" onClick={() => setInvite(true)}>
              <UserPlus size={16} aria-hidden="true" />
              Invite employee
            </Button>
          )
        }
      />
      <section className={panel} aria-label="Shop team">
        <h2 className="text-foreground p-5 pb-4 text-[18px] font-bold sm:p-6">Shop members</h2>
        {query.isPending ? (
          <div className="p-5">
            <LoadingState label="Loading team" />
          </div>
        ) : query.isError ? (
          <WorkspaceState
            title="Could not load team members"
            action={<Retry run={() => void query.refetch()} />}
          />
        ) : query.data.records.length ? (
          <DataTable
            title="Shop members"
            columns={[{ label: "Name" }, { label: "Email" }, { label: "Shop role" }]}
          >
            {query.data.records.map((member) => {
              const isPlaceholder = member.email.includes("@workspace.girvii.com");
              const memberName =
                member.name ||
                (isPlaceholder && member.role === "owner"
                  ? clerkUser?.fullName || "Shop Owner"
                  : isPlaceholder
                    ? "Shop Member"
                    : "—");
              const memberEmail =
                isPlaceholder &&
                member.role === "owner" &&
                clerkUser?.primaryEmailAddress?.emailAddress
                  ? clerkUser.primaryEmailAddress.emailAddress
                  : isPlaceholder
                    ? "Primary Account"
                    : member.email;

              return (
                <tr key={member.id}>
                  <td className="text-foreground font-semibold">{memberName}</td>
                  <td className="text-muted-foreground">{memberEmail}</td>
                  <td>
                    <StatusBadge status={member.role} />
                  </td>
                </tr>
              );
            })}
          </DataTable>
        ) : (
          <WorkspaceState title="No active shop members" icon={Users} />
        )}
        <Pager page={page} next={query.data?.hasNext} setPage={setPage} />
      </section>
      <section className={panel} aria-label="Shop invitations">
        <h2 className="text-foreground p-5 pb-4 text-[18px] font-bold sm:p-6">Invitations</h2>
        {invitations.isPending ? (
          <div className="p-5">
            <LoadingState label="Loading invitations" />
          </div>
        ) : invitations.isError ? (
          <WorkspaceState
            title="Could not load invitations"
            action={<Retry run={() => void invitations.refetch()} />}
          />
        ) : invitations.data.records.length ? (
          <DataTable
            title="Team invitations"
            columns={[
              { label: "Email" },
              { label: "Role" },
              { label: "Expires" },
              { label: "Status" },
            ]}
          >
            {invitations.data.records.map((invitation) => (
              <tr key={invitation.id}>
                <td className="text-foreground font-semibold">{invitation.email}</td>
                <td>
                  <span className="bg-muted text-muted-foreground inline-flex rounded-md px-2 py-0.5 text-xs font-semibold capitalize">
                    {invitation.role}
                  </span>
                </td>
                <td className="whitespace-nowrap">
                  {dayLabel.format(new Date(invitation.expiresAt))}
                </td>
                <td>
                  <StatusBadge status={invitation.status} />
                </td>
              </tr>
            ))}
          </DataTable>
        ) : (
          <WorkspaceState title="No invitations yet" icon={UserPlus} />
        )}
        <Pager page={invitationPage} next={invitations.data?.hasNext} setPage={setInvitationPage} />
      </section>
      {invite && (
        <InviteDialog onClose={() => setInvite(false)} onCreated={() => setInvitationPage(1)} />
      )}
    </div>
  );
}

function InviteDialog({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const { shop, user } = useWorkspace();
  const queryClient = useQueryClient();
  const [link, setLink] = useState("");
  const invitation = useMutation({
    mutationFn: async (data: { email: string; role: string }) => {
      const response = await apiClient.post<{ data: { token: string } }>(
        "/api/v1/auth/shops/" + encodeURIComponent(shop.shopId) + "/invitations",
        data,
      );
      return response.data.data;
    },
    onSuccess: ({ token }) => {
      const url = new URL("/accept-invite", window.location.origin);
      url.searchParams.set("token", token);
      setLink(url.href);
      onCreated();
      void queryClient.invalidateQueries({
        queryKey: ["workspace", user.id, shop.shopId, "team-invitations"],
      });
      toast.success("Invitation created.");
      invitation.reset();
    },
  });
  const close = () => {
    if (!invitation.isPending) onClose();
  };
  return (
    <WorkspaceDialog title="Invite employee" onClose={close}>
      {link ? (
        <div className="space-y-4 p-5 sm:p-6">
          <h2 className="text-foreground text-[18px] font-bold">Invitation created</h2>
          <p className="text-muted-foreground text-sm leading-relaxed">
            Share the link with the employee. They must sign in with the email you entered.
          </p>
          <label className="text-foreground block text-sm font-semibold">
            Invitation link
            <input
              autoFocus
              readOnly
              value={link}
              onFocus={(event) => event.target.select()}
              className={cn(field, "mt-1.5 font-mono text-xs")}
            />
          </label>
          <div className="flex flex-wrap justify-end gap-2.5 pt-2">
            <Button variant="outline" className="bg-surface h-[44px]" type="button" onClick={close}>
              Done
            </Button>
            <Button
              type="button"
              className="h-[44px] gap-2"
              onClick={() => {
                void navigator.clipboard.writeText(link).then(
                  () => toast.success("Link copied."),
                  () => toast.error("Could not copy the link."),
                );
              }}
            >
              <Copy size={16} aria-hidden="true" />
              Copy link
            </Button>
          </div>
        </div>
      ) : (
        <form
          className="space-y-4 p-5 sm:p-6"
          onSubmit={(event) => {
            event.preventDefault();
            const values = new FormData(event.currentTarget);
            if (!invitation.isPending)
              invitation.mutate({
                email: String(values.get("email") ?? ""),
                role: String(values.get("role") ?? ""),
              });
          }}
        >
          <h2 className="text-foreground text-[18px] font-bold">Invite employee</h2>
          <label className="text-foreground block text-[14px] font-medium">
            Email address
            <input
              autoFocus
              required
              name="email"
              type="email"
              autoComplete="off"
              maxLength={254}
              placeholder="employee@example.com"
              className={cn(field, "mt-1.5")}
            />
          </label>
          <label className="text-foreground block text-[14px] font-medium">
            Shop role
            <select name="role" className={cn(field, "mt-1.5")}>
              <option value="cashier">Cashier</option>
              <option value="manager">Manager</option>
              <option value="appraiser">Appraiser</option>
            </select>
          </label>
          {invitation.isError && (
            <p role="alert" className="text-sm font-semibold text-[#DC2626]">
              Could not create the invitation. Check the details and try again.
            </p>
          )}
          <div className="flex justify-end gap-2.5 pt-2">
            <Button
              type="button"
              className="bg-surface h-[44px]"
              variant="outline"
              onClick={close}
              disabled={invitation.isPending}
            >
              Cancel
            </Button>
            <Button type="submit" className="h-[44px]" disabled={invitation.isPending}>
              {invitation.isPending ? "Creating…" : "Create invitation"}
            </Button>
          </div>
        </form>
      )}
    </WorkspaceDialog>
  );
}
