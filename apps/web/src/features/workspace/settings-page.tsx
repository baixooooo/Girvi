import { useClerk, useUser } from "@clerk/clerk-react";
import type { ShopSettingsRecord } from "@girvii/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Building2, ShieldAlert, UserRound } from "lucide-react";
import { type FormEvent, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { Button } from "../../components/ui/button.js";
import { apiClient } from "../../lib/api-client.js";
import { cn } from "../../lib/utils.js";
import { useWorkspace } from "./app-layout.js";
import { getRecords, recordsPath } from "./operations-api.js";
import { can, shopPath } from "./workspace-navigation.js";
import {
  field,
  PageHeader,
  panel,
  StatusBadge,
  WorkspaceDialog,
  WorkspaceState,
} from "./workspace-ui.js";

export function SettingsPage() {
  const { shop, user, demo, allowed } = useWorkspace("settings:read");
  const { openUserProfile } = useClerk();
  const { user: clerkUser } = useUser();
  const [dialog, setDialog] = useState<"edit" | "create">();

  // Query live shop profile & statutory settings
  const settingsQuery = useQuery({
    queryKey: ["workspace", user.id, shop.shopId, "settings"],
    queryFn: ({ signal }) => getRecords<ShopSettingsRecord>(shop.shopId, "settings", signal),
    enabled: allowed,
  });

  if (!allowed)
    return (
      <div className={panel}>
        <WorkspaceState title="Settings access denied" icon={ShieldAlert} />
      </div>
    );

  const settings = settingsQuery.data;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Shop profile, statutory pawnbroking licenses, contact information, and defaults."
        action={
          !demo &&
          shop.isOwner &&
          user.role === "shop_owner" && (
            <Button className="h-[44px]" onClick={() => setDialog("create")}>
              Add shop
            </Button>
          )
        }
      />

      {/* Shop Profile & Statutory Licensing */}
      <section className={cn(panel, "max-w-4xl space-y-5 p-5 sm:p-6")}>
        <div className="border-border flex flex-wrap items-center justify-between gap-2 border-b pb-3">
          <h2 className="text-foreground flex items-center gap-2 text-[18px] font-bold">
            <Building2 aria-hidden="true" size={18} className="text-muted-foreground" />
            Shop profile & statutory details
          </h2>
          {!demo && can(shop, "settings:update") && (
            <Button variant="outline" className="bg-surface h-10" onClick={() => setDialog("edit")}>
              Edit details
            </Button>
          )}
        </div>

        <dl className="grid gap-4 sm:grid-cols-3">
          {[
            ["Shop name", settings?.name || shop.shopName],
            ["Shop code", settings?.code || shop.shopCode || "—"],
            ["Shop role", demo ? "Guest" : shop.role],
            ["License number", settings?.licenseNumber || "—"],
            ["GSTIN", settings?.gstin || "—"],
            [
              "Default monthly interest",
              settings?.defaultMonthlyRate
                ? `${settings.defaultMonthlyRate}% / month`
                : "2.0% / month",
            ],
            ["Phone", settings?.phone || "—"],
            ["Email", settings?.email || "—"],
            [
              "Address",
              settings?.address
                ? `${settings.address}, ${settings.city || ""}, ${settings.state || ""} ${settings.pincode || ""}`.trim()
                : "—",
            ],
          ].map(([label, value]) => (
            <div key={label} className={cn(panel, "bg-background/50 p-4")}>
              <dt className="text-muted-foreground text-[12px] font-semibold uppercase tracking-wider">
                {label}
              </dt>
              <dd className="text-foreground mt-1 break-words text-[14px] font-medium">
                {label === "Shop role" && value ? <StatusBadge status={value} /> : value || "—"}
              </dd>
            </div>
          ))}
        </dl>

        {settings?.termsAndConditions && (
          <div className="border-border mt-4 border-t pt-3">
            <span className="text-muted-foreground text-xs font-semibold uppercase tracking-wider">
              Terms & Conditions / Ticket Note
            </span>
            <p className="text-foreground bg-background/60 border-border mt-1 rounded-lg border p-3 text-xs">
              {settings.termsAndConditions}
            </p>
          </div>
        )}
      </section>

      {dialog && (
        <ShopEditDialog
          create={dialog === "create"}
          initialSettings={settings}
          onClose={() => setDialog(undefined)}
        />
      )}

      {!demo && (
        <section
          className={cn(
            panel,
            "flex max-w-4xl flex-wrap items-center justify-between gap-4 p-5 sm:p-6",
          )}
        >
          <div>
            <h2 className="text-foreground flex items-center gap-2 text-[18px] font-bold">
              <UserRound aria-hidden="true" size={18} className="text-muted-foreground" />
              My account
            </h2>
            <p className="text-muted-foreground mt-1 break-all text-sm">
              {clerkUser?.primaryEmailAddress?.emailAddress ||
                (user.email.includes("@workspace.girvii.com") ? "Owner Account" : user.email)}
            </p>
          </div>
          <Button
            variant="outline"
            className="bg-surface h-[44px]"
            onClick={() => openUserProfile()}
          >
            Manage account
          </Button>
        </section>
      )}
    </div>
  );
}

function ShopEditDialog({
  create,
  initialSettings,
  onClose,
}: {
  create: boolean;
  initialSettings?: ShopSettingsRecord;
  onClose: () => void;
}) {
  const { shop } = useWorkspace();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const title = create ? "Add new shop" : "Edit shop settings";

  const [form, setForm] = useState({
    name: create ? "" : initialSettings?.name || shop.shopName,
    phone: initialSettings?.phone || "",
    email: initialSettings?.email || "",
    address: initialSettings?.address || "",
    city: initialSettings?.city || "",
    state: initialSettings?.state || "",
    pincode: initialSettings?.pincode || "",
    licenseNumber: initialSettings?.licenseNumber || "",
    gstin: initialSettings?.gstin || "",
    defaultMonthlyRate: initialSettings?.defaultMonthlyRate || "2.0",
    termsAndConditions: initialSettings?.termsAndConditions || "",
  });

  const [error, setError] = useState("");

  const update = useMutation({
    mutationFn: async (payload: typeof form) => {
      if (create) {
        const response = await apiClient.post<{ data: { shopId: string } }>("/api/v1/auth/shops", {
          name: payload.name,
        });
        return response.data.data.shopId;
      }
      await apiClient.patch(recordsPath(shop.shopId, "settings"), payload);
      return null;
    },
    onSuccess: async (newShopId) => {
      await queryClient.invalidateQueries({ queryKey: ["workspace"] });
      await queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
      toast.success(create ? "Shop created." : "Settings updated.");
      onClose();
      if (newShopId) navigate(shopPath(newShopId));
    },
    onError: (err: unknown) => {
      setError(err instanceof Error ? err.message : "Failed to update settings.");
    },
  });

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError("");

    if (form.name.trim().length < 2) {
      setError("Shop name must have at least 2 characters.");
      return;
    }

    update.mutate(form);
  };

  return (
    <WorkspaceDialog title={title} onClose={onClose}>
      <form onSubmit={handleSubmit} className="max-h-[80vh] space-y-4 overflow-y-auto p-5 sm:p-6">
        <h2 className="text-foreground text-[18px] font-bold">{title}</h2>

        <div>
          <label className="text-foreground block text-[13px] font-medium">
            Shop name *
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className={cn(field, "mt-1")}
            />
          </label>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="text-foreground block text-[13px] font-medium">
              Pawnbroking license number
              <input
                value={form.licenseNumber}
                onChange={(e) => setForm({ ...form, licenseNumber: e.target.value })}
                placeholder="e.g. TN/PBL/2026/042"
                className={cn(field, "mt-1")}
              />
            </label>
          </div>
          <div>
            <label className="text-foreground block text-[13px] font-medium">
              GSTIN
              <input
                value={form.gstin}
                onChange={(e) => setForm({ ...form, gstin: e.target.value })}
                placeholder="e.g. 33AAAAA0000A1Z5"
                className={cn(field, "mt-1")}
              />
            </label>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="text-foreground block text-[13px] font-medium">
              Shop phone
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="10-digit number"
                className={cn(field, "mt-1")}
              />
            </label>
          </div>
          <div>
            <label className="text-foreground block text-[13px] font-medium">
              Shop email
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="shop@example.com"
                className={cn(field, "mt-1")}
              />
            </label>
          </div>
        </div>

        <div>
          <label className="text-foreground block text-[13px] font-medium">
            Street address
            <input
              value={form.address}
              onChange={(e) => setForm({ ...form, address: e.target.value })}
              placeholder="Shop door number and street name"
              className={cn(field, "mt-1")}
            />
          </label>
        </div>

        <div className="grid grid-cols-3 gap-2">
          <div>
            <label className="text-foreground block text-[12px] font-medium">
              City
              <input
                value={form.city}
                onChange={(e) => setForm({ ...form, city: e.target.value })}
                className={cn(field, "mt-1")}
              />
            </label>
          </div>
          <div>
            <label className="text-foreground block text-[12px] font-medium">
              State
              <input
                value={form.state}
                onChange={(e) => setForm({ ...form, state: e.target.value })}
                className={cn(field, "mt-1")}
              />
            </label>
          </div>
          <div>
            <label className="text-foreground block text-[12px] font-medium">
              Pincode
              <input
                value={form.pincode}
                onChange={(e) => setForm({ ...form, pincode: e.target.value })}
                className={cn(field, "mt-1")}
              />
            </label>
          </div>
        </div>

        <div>
          <label className="text-foreground block text-[13px] font-medium">
            Default monthly simple interest rate (%)
            <input
              value={form.defaultMonthlyRate}
              onChange={(e) => setForm({ ...form, defaultMonthlyRate: e.target.value })}
              placeholder="2.0"
              className={cn(field, "mt-1")}
            />
          </label>
        </div>

        <div>
          <label className="text-foreground block text-[13px] font-medium">
            Statutory terms & conditions / notes (printed on tickets)
            <textarea
              rows={2}
              value={form.termsAndConditions}
              onChange={(e) => setForm({ ...form, termsAndConditions: e.target.value })}
              placeholder="Statutory notice regarding 1-year pledge redemption period..."
              className={cn(field, "mt-1")}
            />
          </label>
        </div>

        {error && <p className="text-destructive text-[13px] font-semibold">{error}</p>}

        <div className="border-border flex justify-end gap-2.5 border-t pt-2">
          <Button
            type="button"
            variant="outline"
            className="bg-surface h-[44px]"
            disabled={update.isPending}
            onClick={onClose}
          >
            Cancel
          </Button>
          <Button type="submit" className="h-[44px]" disabled={update.isPending}>
            {update.isPending ? "Saving…" : create ? "Create shop" : "Save settings"}
          </Button>
        </div>
      </form>
    </WorkspaceDialog>
  );
}
