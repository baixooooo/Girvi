import { useClerk, useUser } from "@clerk/clerk-react";
import { shopSettingsInput } from "@girvii/contracts";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { Settings, ShieldAlert, UserRound } from "lucide-react";
import { useAnimate, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

import { Button } from "../../components/ui/button.js";
import { apiClient } from "../../lib/api-client.js";
import { cn } from "../../lib/utils.js";
import { useWorkspace } from "./app-layout.js";
import { recordsPath } from "./operations-api.js";
import { can, shopPath } from "./workspace-navigation.js";
import { field, PageHeader, panel, StatusBadge, WorkspaceDialog, WorkspaceState } from "./workspace-ui.js";

export function SettingsPage() {
  const { shop, user, demo, allowed } = useWorkspace("settings:read");
  const { openUserProfile } = useClerk();
  const { user: clerkUser } = useUser();
  const [dialog, setDialog] = useState<"edit" | "create">();

  if (!allowed)
    return (
      <div className={panel}>
        <WorkspaceState title="Settings access denied" icon={ShieldAlert} />
      </div>
    );
  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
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
      <section className={cn(panel, "max-w-3xl space-y-4 p-5 sm:p-6")}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="flex items-center gap-2 text-[18px] font-bold text-foreground">
            <Settings aria-hidden="true" size={18} className="text-muted-foreground" />
            Shop information
          </h2>
          {!demo && can(shop, "settings:update") && (
            <Button variant="outline" className="bg-surface h-10" onClick={() => setDialog("edit")}>
              Edit shop name
            </Button>
          )}
        </div>
        <dl className="grid gap-4 sm:grid-cols-3">
          {[
            ["Shop name", shop.shopName],
            ["Shop code", shop.shopCode ?? "—"],
            ["Shop role", demo ? "Guest" : shop.role],
          ].map(([label, value]) => (
            <div key={label} className={cn(panel, "p-4 bg-background/50")}>
              <dt className="text-muted-foreground text-[13px] font-medium">{label}</dt>
              <dd className="mt-1.5 break-words text-[15px] font-semibold text-foreground">
                {label === "Shop role" && value ? <StatusBadge status={value} /> : value || "—"}
              </dd>
            </div>
          ))}
        </dl>
      </section>
      {dialog && (
        <ShopNameDialog create={dialog === "create"} onClose={() => setDialog(undefined)} />
      )}
      {!demo && (
        <section
          className={cn(
            panel,
            "flex max-w-3xl flex-wrap items-center justify-between gap-4 p-5 sm:p-6",
          )}
        >
          <div>
            <h2 className="flex items-center gap-2 text-[18px] font-bold text-foreground">
              <UserRound aria-hidden="true" size={18} className="text-muted-foreground" />
              My account
            </h2>
            <p className="text-muted-foreground mt-1 break-all text-sm">
              {clerkUser?.primaryEmailAddress?.emailAddress || user.email}
            </p>
          </div>
          <Button variant="outline" className="bg-surface h-[44px]" onClick={() => openUserProfile()}>
            Manage account
          </Button>
        </section>
      )}
    </div>
  );
}

function ShopNameDialog({ create, onClose }: { create: boolean; onClose: () => void }) {
  const { shop } = useWorkspace();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [name, setName] = useState(create ? "" : shop.shopName);
  const title = create ? "Add shop" : "Edit shop name";
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  const reduced = useReducedMotion();
  const [scope, animate] = useAnimate<HTMLDivElement>();

  useEffect(() => {
    if (!error || reduced || !scope.current) return;
    const animation = animate(scope.current, { x: [0, -5, 5, -3, 3, 0] }, { duration: 0.28 });
    return () => animation.stop();
  }, [animate, attempt, error, reduced, scope]);

  const update = useMutation({
    mutationFn: async (shopName: string) => {
      if (create) {
        const response = await apiClient.post<{ data: { shopId: string } }>("/api/v1/auth/shops", {
          name: shopName,
        });
        return response.data.data.shopId;
      }
      await apiClient.patch(recordsPath(shop.shopId, "settings"), { name: shopName });
      return null;
    },
    onSuccess: async (newShopId) => {
      await queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
      toast.success(create ? "Shop added." : "Shop name updated.");
      onClose();
      if (newShopId) navigate(shopPath(newShopId));
    },
  });
  const close = () => {
    if (!update.isPending) onClose();
  };
  return (
    <WorkspaceDialog title={title} onClose={close}>
      <form
        className="space-y-4 p-5 sm:p-6"
        onSubmit={(event) => {
          event.preventDefault();
          const result = shopSettingsInput.safeParse({ name });
          setAttempt((c) => c + 1);
          setError(result.success ? "" : "Enter a shop name with at least two characters.");
          if (result.success && !update.isPending) update.mutate(result.data.name);
        }}
      >
        <h2 className="text-[18px] font-bold text-foreground">{title}</h2>
        <div ref={scope}>
          <label className="block text-[14px] font-medium text-foreground">
            Shop name
            <input
              autoFocus
              name="name"
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "shop-name-error" : undefined}
              maxLength={100}
              value={name}
              className={cn(field, "mt-1.5")}
              onChange={(event) => {
                setName(event.target.value);
                if (error) setError("");
              }}
            />
          </label>
        </div>
        {error && (
          <p id="shop-name-error" className="text-[#DC2626] text-[13px] font-medium">
            {error}
          </p>
        )}
        {update.isError && (
          <p role="alert" className="text-[#DC2626] text-sm font-semibold">
            {create ? "Could not add the shop." : "Could not update the shop name."}
          </p>
        )}
        <div className="flex justify-end gap-2.5 pt-2">
          <Button
            type="button"
            variant="outline"
            className="bg-surface h-[44px]"
            disabled={update.isPending}
            onClick={close}
          >
            Cancel
          </Button>
          <Button type="submit" className="h-[44px]" disabled={update.isPending}>
            {update.isPending ? "Saving…" : create ? "Add shop" : "Save changes"}
          </Button>
        </div>
      </form>
    </WorkspaceDialog>
  );
}
