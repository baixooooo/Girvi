import { useAuth, useClerk, useUser } from "@clerk/clerk-react";
import type {
  AuthShopMembership,
  AuthUser,
  CustomerRecord,
  DemoWorkspaceData,
  NotificationFeed,
  PawnDraft,
  PermissionCode,
} from "@girvii/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertCircle,
  Bell,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  CircleHelp,
  CreditCard,
  FileText,
  LogOut,
  Menu,
  PanelLeftClose,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Store,
  UserCheck,
  UserRound,
  X,
} from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useId, useState } from "react";
import {
  Link,
  Navigate,
  NavLink,
  Outlet,
  useLocation,
  useMatches,
  useNavigate,
  useOutletContext,
  useParams,
} from "react-router-dom";
import { toast } from "sonner";

import { Button, buttonVariants } from "../../components/ui/button.js";
import { apiClient } from "../../lib/api-client.js";
import { cn } from "../../lib/utils.js";
import { useUIStore } from "../../stores/ui-store.js";
import { useCurrentUser } from "../auth/hooks/use-current-user.js";
import { getRecords, listRecords, recordsPath, useDebounced } from "./operations-api.js";
import { can, sections, shopPath, supportHref } from "./workspace-navigation.js";
import {
  easing,
  field,
  iconButton,
  LoadingState,
  menuRow,
  panel,
  Popover,
  Retry,
  shopTimeZone,
  WorkspaceDialog,
  WorkspaceState,
} from "./workspace-ui.js";

type CurrentIdentity = ReturnType<typeof useCurrentUser>;
interface WorkspaceContext {
  shop: AuthShopMembership;
  user: AuthUser;
  demo: boolean;
}

export function useWorkspace(permission?: PermissionCode) {
  const context = useOutletContext<WorkspaceContext>();
  return { ...context, allowed: !permission || can(context.shop, permission) };
}

export function useDemoWorkspace({ shop, user, demo }: WorkspaceContext) {
  return useQuery({
    queryKey: ["workspace", user.id, shop.shopId, "demo"],
    enabled: demo,
    retry: false,
    queryFn: async ({ signal }) => {
      const response = await apiClient.get<{ data: DemoWorkspaceData }>("/api/v1/demo/workspace", {
        signal,
      });
      if (response.data.data.shop.id !== shop.shopId) throw new Error("Workspace mismatch");
      return response.data.data;
    },
  });
}

export function WorkspaceLoading() {
  return (
    <div className="workspace-theme bg-background text-foreground min-h-screen p-5 sm:p-8">
      <LoadingState />
    </div>
  );
}

function AccessState({
  title,
  description,
  retry,
  exit,
}: {
  title: string;
  description: string;
  retry?: () => void;
  exit?: () => void;
}) {
  return (
    <div className="workspace-theme bg-background text-foreground grid min-h-screen place-items-center p-4">
      <div className={cn(panel, "w-full max-w-lg")}>
        <WorkspaceState
          title={title}
          description={description}
          action={
            <>
              {retry && <Retry run={retry} />}
              {exit ? (
                <Button className="h-11" onClick={exit}>
                  Exit demo
                </Button>
              ) : (
                <Link className={buttonVariants({ variant: "link", className: "h-11" })} to="/">
                  Return to Girvii
                </Link>
              )}
            </>
          }
        />
      </div>
    </div>
  );
}

export function AppLayout() {
  const identity = useCurrentUser();
  const { isSignedIn } = useAuth();
  const { shopId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  function exitDemo() {
    identity.exitDemoMode();
    queryClient.removeQueries({ queryKey: ["workspace"] });
    navigate(isSignedIn ? "/app" : "/login", { replace: true });
  }

  if (
    identity.isLoading ||
    (identity.isDemoSession && !identity.demoSession && !identity.isError)
  ) {
    return <WorkspaceLoading />;
  }
  if (identity.isError || !identity.user) {
    return (
      <AccessState
        title="Workspace unavailable"
        description={
          identity.isDemoSession
            ? "The demo session could not be loaded. It may have expired."
            : "We could not verify your workspace access."
        }
        retry={identity.refetch}
        exit={identity.isDemoSession ? exitDemo : undefined}
      />
    );
  }
  if (
    (!identity.isDemoSession && identity.accessStatus !== "approved") ||
    !identity.user.isActive
  ) {
    return <Navigate to="/access-pending" replace />;
  }

  const shops = identity.isDemoSession
    ? identity.shops.filter((membership) => membership.shopId === identity.demoSession?.shopId)
    : identity.shops;
  const defaultShop = shops.find((membership) => can(membership, "dashboard:read")) ?? shops[0];
  if (!shopId && defaultShop) return <Navigate to={shopPath(defaultShop.shopId)} replace />;
  const shop = shops.find((membership) => membership.shopId === shopId);
  if (!shop) {
    return (
      <AccessState
        title={defaultShop ? "Shop access denied" : "No shops assigned"}
        description={
          defaultShop
            ? "This shop is outside your authorized workspace."
            : "An active shop membership is required."
        }
        retry={
          defaultShop
            ? () => navigate(shopPath(defaultShop.shopId), { replace: true })
            : identity.refetch
        }
        exit={identity.isDemoSession ? exitDemo : undefined}
      />
    );
  }

  return (
    <ShopShell
      key={[identity.user.id, shop.shopId, Boolean(identity.isDemoSession)].join(":")}
      context={{ shop, user: identity.user, demo: identity.isDemoSession }}
      shops={shops}
      identity={identity}
      exitDemo={exitDemo}
    />
  );
}

function ShopShell({
  context,
  shops,
  identity,
  exitDemo,
}: {
  context: WorkspaceContext;
  shops: AuthShopMembership[];
  identity: CurrentIdentity;
  exitDemo: () => void;
}) {
  const { shop, user, demo } = context;
  const { signOut, openUserProfile } = useClerk();
  const { user: clerkUser } = useUser();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { pathname } = useLocation();
  const matches = useMatches();
  const reduced = useReducedMotion();
  const expanded = useUIStore((state) => state.isSidebarOpen);
  const toggleSidebar = useUIStore((state) => state.toggleSidebar);
  const [drawer, setDrawer] = useState(false);
  const [command, setCommand] = useState(false);
  const [reset, setReset] = useState(false);
  const [busy, setBusy] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const pages = sections.map((section) => ({
    ...section,
    pages: section.pages
      .filter((page) => can(shop, page.permission))
      .map((page) => ({
        ...page,
        live:
          page.mode === "all" ||
          (demo ? (page.mode as string) === "demo" : (page.mode as string) === "member"),
      })),
  }));
  const activeBreadcrumbs = matches.flatMap(({ handle, pathname: path }) =>
    typeof handle === "string" ? [{ label: handle, path }] : [],
  );
  const accountName = demo
    ? "Demo visitor"
    : clerkUser?.fullName ||
      [user.firstName, user.lastName].filter(Boolean).join(" ") ||
      (user.email.includes("@workspace.girvii.com") ? "Shop Owner" : user.email);
  const initials = demo
    ? "D"
    : accountName
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((word) => word[0])
        .join("")
        .toUpperCase();

  useEffect(() => {
    function shortcut(event: KeyboardEvent) {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k" &&
        !event.repeat &&
        !drawer &&
        !reset &&
        !signingOut
      ) {
        event.preventDefault();
        setCommand((wasOpen) => !wasOpen);
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [drawer, reset, signingOut]);

  useEffect(() => {
    if (!drawer) return;
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => {
      if (desktop.matches) setDrawer(false);
    };
    desktop.addEventListener("change", closeOnDesktop);
    return () => desktop.removeEventListener("change", closeOnDesktop);
  }, [drawer]);

  useEffect(() => {
    const key = ["workspace", user.id, shop.shopId];
    return () => {
      void queryClient.cancelQueries({ queryKey: key });
      queryClient.removeQueries({ queryKey: key });
    };
  }, [queryClient, user.id, shop.shopId]);

  async function endSession() {
    setSigningOut(true);
    try {
      await signOut();
      await queryClient.cancelQueries();
      queryClient.clear();
      navigate("/login", { replace: true });
    } catch {
      setSigningOut(false);
      toast.error("Could not sign out. Try again.");
    }
  }

  async function resetDemo() {
    setBusy(true);
    try {
      await identity.resetDemoWorkspace();
      await queryClient.invalidateQueries({ queryKey: ["workspace", user.id, shop.shopId] });
      toast.success("Demo workspace reset.");
      setReset(false);
    } catch {
      toast.error("Could not reset the demo.");
    } finally {
      setBusy(false);
    }
  }

  function sidebar(open: boolean, mobile = false) {
    return (
      <div className="bg-surface flex h-full min-h-0 flex-col">
        <div
          className={cn(
            "border-border flex h-16 shrink-0 items-center gap-3 border-b",
            open ? "px-4" : "justify-center",
          )}
        >
          <Link
            to={shopPath(shop.shopId)}
            onClick={() => setDrawer(false)}
            aria-label="Girvii overview"
            className="focus-visible:ring-ring flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2"
          >
            <span className="bg-primary text-primary-foreground grid size-9 shrink-0 place-items-center rounded-lg shadow-sm">
              <svg width="21" height="21" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="2.2" />
                <circle cx="12" cy="12" r="3.2" fill="var(--workspace-brand)" />
                <path d="M12 4V8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              </svg>
            </span>
            {open && (
              <span className="font-heading text-foreground text-[18px] font-bold tracking-tight">
                Girvii
              </span>
            )}
          </Link>
          {mobile && (
            <button
              autoFocus
              type="button"
              aria-label="Close navigation"
              onClick={() => setDrawer(false)}
              className={cn(iconButton, "ml-auto")}
            >
              <X size={18} />
            </button>
          )}
        </div>
        <div className="px-3 pb-4 pt-4">
          <Popover
            label={"Switch shop. Current shop: " + shop.shopName}
            className={cn(
              "border-border bg-background hover:bg-muted/80 focus-visible:ring-ring flex min-h-[46px] w-full items-center gap-2 rounded-lg border text-left transition-colors focus-visible:outline-none focus-visible:ring-2",
              open ? "px-3" : "justify-center",
            )}
            placement="left-0 w-64 max-w-[calc(100vw-2rem)]"
            trigger={
              <>
                <Store size={18} className="text-accent-foreground shrink-0" aria-hidden="true" />
                {open && (
                  <>
                    <span className="min-w-0 flex-1 py-1">
                      <span className="text-foreground block truncate text-[13px] font-bold">
                        {shop.shopName}
                      </span>
                      {shop.shopCode && (
                        <span className="text-muted-foreground block truncate text-xs">
                          {shop.shopCode}
                        </span>
                      )}
                    </span>
                    <ChevronDown size={14} className="text-muted-foreground shrink-0" />
                  </>
                )}
              </>
            }
          >
            {(close) => (
              <ShopOptions
                shops={shops}
                selected={shop.shopId}
                select={(id) => {
                  close();
                  setDrawer(false);
                  navigate(shopPath(id));
                }}
              />
            )}
          </Popover>
        </div>
        <nav
          aria-label="Workspace navigation"
          className="min-h-0 flex-1 space-y-5 overflow-y-auto px-3 pb-5"
        >
          {pages.map(
            (section) =>
              section.pages.length > 0 && (
                <div key={section.label}>
                  <p
                    className={cn(
                      "text-muted-foreground mb-1.5 px-3 text-xs font-semibold uppercase tracking-wider",
                      !open && "sr-only",
                    )}
                  >
                    {section.label}
                  </p>
                  <ul className="space-y-1">
                    {section.pages.map(({ title, path, icon: Icon, live }) => (
                      <li key={path}>
                        {live ? (
                          <NavLink
                            to={shopPath(shop.shopId, path)}
                            end={path === "dashboard"}
                            title={!open ? title : undefined}
                            aria-label={title}
                            onClick={() => setDrawer(false)}
                            className={({ isActive }) =>
                              cn(
                                menuRow,
                                "text-[14px]",
                                !open ? "justify-center px-0" : "px-3",
                                isActive
                                  ? "bg-accent text-accent-foreground font-semibold"
                                  : "text-muted-foreground hover:text-foreground font-medium",
                              )
                            }
                          >
                            <span className="grid size-5 shrink-0 place-items-center">
                              <Icon size={18} aria-hidden="true" />
                            </span>
                            {open && <SidebarLabel>{title}</SidebarLabel>}
                          </NavLink>
                        ) : (
                          <span
                            title={title + " is unavailable"}
                            className={cn(
                              menuRow,
                              "text-muted-foreground/60 cursor-not-allowed font-medium hover:bg-transparent",
                              !open ? "justify-center px-0" : "px-3",
                            )}
                          >
                            <span className="grid size-5 shrink-0 place-items-center">
                              <Icon size={18} aria-hidden="true" />
                            </span>
                            {open && <SidebarLabel>{title}</SidebarLabel>}
                            <span className="sr-only">
                              {open ? " unavailable" : title + ", unavailable"}
                            </span>
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ),
          )}
        </nav>
        <div className="border-border mt-auto space-y-1 border-t p-3">
          <a
            href={supportHref}
            title={!open ? "Help and support" : undefined}
            aria-label="Help and support"
            className={cn(
              menuRow,
              "text-muted-foreground hover:text-foreground text-[14px] font-medium",
              !open ? "justify-center px-0" : "px-3",
            )}
          >
            <span className="grid size-5 shrink-0 place-items-center">
              <CircleHelp size={18} aria-hidden="true" />
            </span>
            {open && <SidebarLabel>Help and support</SidebarLabel>}
          </a>
          {!mobile && (
            <button
              type="button"
              title={open ? "Collapse sidebar" : "Expand sidebar"}
              aria-label={open ? "Collapse sidebar" : "Expand sidebar"}
              aria-expanded={open}
              onClick={toggleSidebar}
              className={cn(
                menuRow,
                "text-muted-foreground hover:text-foreground text-[14px] font-medium",
                !open ? "justify-center px-0" : "px-3",
              )}
            >
              <span className="grid size-5 shrink-0 place-items-center">
                <PanelLeftClose
                  size={18}
                  aria-hidden="true"
                  className={cn(
                    "duration-220 shrink-0 transition-transform",
                    !open && "rotate-180",
                  )}
                />
              </span>
              {open && <SidebarLabel>Collapse sidebar</SidebarLabel>}
            </button>
          )}
        </div>
      </div>
    );
  }

  if (signingOut) return <WorkspaceLoading />;

  return (
    <div className="workspace-theme bg-background text-foreground flex min-h-screen">
      <a
        href="#workspace-content"
        className="bg-primary text-primary-foreground sr-only z-50 rounded-lg p-3 font-semibold shadow-md focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to content
      </a>
      <aside
        className={cn(
          "border-border bg-surface duration-220 ease-spring sticky top-0 z-30 hidden h-screen shrink-0 border-r transition-[width] lg:block",
          expanded ? "w-[248px]" : "w-[72px]",
        )}
      >
        {sidebar(expanded)}
      </aside>
      <div className="min-w-0 flex-1">
        <header className="border-border bg-surface sticky top-0 z-20 grid h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b px-4 sm:px-7 lg:px-8">
          <div className="flex min-w-0 items-center gap-2">
            <button
              type="button"
              aria-label="Open navigation"
              className={cn(iconButton, "lg:hidden")}
              onClick={() => setDrawer(true)}
            >
              <Menu size={20} aria-hidden="true" />
            </button>
            <nav aria-label="Breadcrumb" className="min-w-0">
              <ol className="flex min-w-0 items-center gap-2 text-sm">
                {activeBreadcrumbs.map(({ label, path }, index) => {
                  const current = index === activeBreadcrumbs.length - 1;
                  return (
                    <li
                      className={cn(
                        "flex min-w-0 items-center gap-2",
                        !current && "hidden sm:flex",
                      )}
                      key={path}
                    >
                      {index > 0 && (
                        <ChevronRight
                          size={13}
                          className="hidden shrink-0 text-[#98A2B3] sm:block"
                          aria-hidden="true"
                        />
                      )}
                      {current ? (
                        <span
                          aria-current="page"
                          className="text-foreground truncate font-semibold"
                        >
                          {label}
                        </span>
                      ) : (
                        <Link
                          to={path}
                          className="text-muted-foreground hover:text-foreground truncate font-medium transition-colors"
                        >
                          {label}
                        </Link>
                      )}
                    </li>
                  );
                })}
              </ol>
            </nav>
          </div>
          <div className="flex items-center gap-1 sm:gap-2">
            <button
              type="button"
              aria-label="Search workspace"
              onClick={() => setCommand(true)}
              className="text-muted-foreground hover:text-foreground hover:bg-muted/70 focus-visible:ring-ring sm:border-border sm:bg-background flex h-[42px] items-center gap-2.5 rounded-lg border border-transparent px-3 text-sm transition-all duration-150 focus-visible:outline-none focus-visible:ring-2"
            >
              <Search size={16} aria-hidden="true" />
              <span className="hidden text-[13px] font-medium sm:block">Search</span>
              <kbd className="border-border bg-surface ml-3 hidden rounded border px-1.5 py-0.5 font-mono text-[11px] text-[#98A2B3] md:block">
                Ctrl / ⌘ K
              </kbd>
            </button>
            <NotificationMenu context={context} />
            <Popover
              label="Profile and account"
              className={cn(iconButton, "w-auto gap-1.5 px-1.5 sm:px-2")}
              placement="right-0 w-[min(16rem,calc(100vw-1.5rem))]"
              trigger={
                <>
                  <span className="bg-accent text-accent-foreground shadow-xs grid size-8 place-items-center rounded-full text-xs font-bold">
                    {initials}
                  </span>
                  <ChevronDown
                    size={14}
                    className="text-muted-foreground hidden sm:block"
                    aria-hidden="true"
                  />
                </>
              }
            >
              {(close) => (
                <>
                  <div className="border-border border-b px-3.5 py-3">
                    <p className="text-foreground break-words text-sm font-bold">{accountName}</p>
                    {!demo && (
                      <p className="text-muted-foreground mt-0.5 break-all text-xs">
                        {clerkUser?.primaryEmailAddress?.emailAddress ||
                          (user.email.includes("@workspace.girvii.com")
                            ? "Owner Account"
                            : user.email)}
                      </p>
                    )}
                    <p className="text-accent-foreground mt-1 text-xs font-semibold capitalize">
                      {demo ? "Guest workspace" : shop.role}
                    </p>
                  </div>
                  <div className="pt-1">
                    {!demo && (
                      <button
                        className={menuRow}
                        type="button"
                        onClick={() => {
                          close();
                          openUserProfile();
                        }}
                      >
                        <UserRound size={16} aria-hidden="true" />
                        My account
                      </button>
                    )}
                    {can(shop, "settings:read") && (
                      <Link
                        className={menuRow}
                        to={shopPath(shop.shopId, "settings")}
                        onClick={close}
                      >
                        <Settings size={16} aria-hidden="true" />
                        Settings
                      </Link>
                    )}
                    <button
                      className={cn(menuRow, "text-[#DC2626] hover:bg-[#DC2626]/10")}
                      type="button"
                      onClick={() => {
                        close();
                        if (demo) exitDemo();
                        else void endSession();
                      }}
                    >
                      <LogOut size={16} aria-hidden="true" />
                      {demo ? "Exit demo" : "Sign out"}
                    </button>
                  </div>
                </>
              )}
            </Popover>
          </div>
        </header>
        {demo && (
          <div className="border-border bg-accent text-accent-foreground flex flex-wrap items-center justify-between gap-x-4 gap-y-1 border-b px-4 py-2 text-sm sm:px-7 lg:px-8">
            <p>
              <strong className="font-bold">Demo workspace</strong>
              <span className="ml-2 text-[13px] opacity-90">
                Changes are temporary and reset automatically.
              </span>
            </p>
            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-accent-foreground hover:bg-accent/80 h-8 gap-1.5 px-2.5 text-xs font-semibold"
                onClick={() => setReset(true)}
              >
                <RotateCcw size={13} aria-hidden="true" />
                Reset demo
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="text-accent-foreground hover:bg-accent/80 h-8 px-2.5 text-xs font-semibold"
                onClick={exitDemo}
              >
                Exit demo
              </Button>
            </div>
          </div>
        )}
        <main
          id="workspace-content"
          tabIndex={-1}
          className="mx-auto max-w-[94rem] px-5 py-6 outline-none sm:px-7 sm:py-7 lg:px-8 lg:py-8"
        >
          <motion.div
            key={pathname}
            initial={reduced ? false : { opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: reduced ? 0 : 0.25, ease: easing }}
          >
            <Outlet context={context} />
          </motion.div>
        </main>
      </div>
      {drawer && (
        <WorkspaceDialog title="Workspace navigation" onClose={() => setDrawer(false)} drawer>
          {sidebar(true, true)}
        </WorkspaceDialog>
      )}
      {command && (
        <CommandDialog
          context={context}
          onClose={() => setCommand(false)}
          actions={pages.flatMap((section) =>
            section.pages
              .filter((page) => page.live)
              .map((page) => ({
                label: page.title,
                action: () => navigate(shopPath(shop.shopId, page.path)),
              })),
          )}
        />
      )}
      {reset && (
        <WorkspaceDialog
          title="Reset demo workspace"
          onClose={() => {
            if (!busy) setReset(false);
          }}
        >
          <div className="space-y-4 p-5">
            <h3 className="text-lg font-bold">Reset demo workspace?</h3>
            <p className="text-muted-foreground text-sm">
              This clears changes in this demo and restores its original sample records.
            </p>
            <div className="flex justify-end gap-2">
              <Button
                variant="outline"
                className="bg-surface h-11"
                disabled={busy}
                onClick={() => setReset(false)}
              >
                Cancel
              </Button>
              <Button className="h-11" disabled={busy} onClick={() => void resetDemo()}>
                {busy ? "Resetting…" : "Reset demo"}
              </Button>
            </div>
          </div>
        </WorkspaceDialog>
      )}
    </div>
  );
}

function SidebarLabel({ children }: { children: string }) {
  const reduced = useReducedMotion();
  return (
    <motion.span
      initial={reduced ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: reduced ? 0 : 0.16 }}
      className="min-w-0 truncate whitespace-nowrap"
    >
      {children}
    </motion.span>
  );
}

function ShopOptions({
  shops,
  selected,
  select,
}: {
  shops: AuthShopMembership[];
  selected: string;
  select: (id: string) => void;
}) {
  const [search, setSearch] = useState("");
  const visible = shops.filter((shop) =>
    (shop.shopName + " " + (shop.shopCode ?? ""))
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  return (
    <>
      <p className="text-muted-foreground px-3 pb-1 pt-2 text-xs font-semibold">Your shops</p>
      {shops.length > 7 && (
        <input
          aria-label="Filter shops"
          className={cn(field, "my-2")}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      )}
      <ul className="max-h-64 overflow-y-auto">
        {visible.map((shop) => (
          <li key={shop.shopId}>
            <button
              type="button"
              className={menuRow}
              aria-current={shop.shopId === selected ? "true" : undefined}
              onClick={() => select(shop.shopId)}
            >
              <Store size={16} className="text-muted-foreground shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1 break-words font-semibold">
                {shop.shopName}
                {shop.shopCode && (
                  <span className="text-muted-foreground block text-xs font-normal">
                    {shop.shopCode}
                  </span>
                )}
              </span>
              {shop.shopId === selected && (
                <Check className="text-accent-foreground shrink-0" size={16} aria-hidden="true" />
              )}
            </button>
          </li>
        ))}
      </ul>
      {visible.length === 0 && (
        <p className="text-muted-foreground px-3 py-2 text-sm">No matching shops.</p>
      )}
    </>
  );
}

const notificationTime = new Intl.DateTimeFormat("en-IN", {
  timeZone: shopTimeZone,
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
});

function NotificationIcon({ kind }: { kind: string }) {
  switch (kind) {
    case "pawn_loan_issued":
      return <FileText size={16} className="text-primary shrink-0" />;
    case "pawn_payment_received":
      return <CreditCard size={16} className="shrink-0 text-emerald-600 dark:text-emerald-400" />;
    case "pawn_loan_settled":
      return <CheckCircle2 size={16} className="shrink-0 text-emerald-600 dark:text-emerald-400" />;
    case "pawn_collateral_released":
      return <ShieldCheck size={16} className="shrink-0 text-blue-600 dark:text-blue-400" />;
    case "pawn_inactivity_review_required":
      return <AlertCircle size={16} className="shrink-0 text-amber-600 dark:text-amber-400" />;
    case "team_joined":
    case "team_member_joined":
      return <UserCheck size={16} className="text-primary shrink-0" />;
    default:
      return <Bell size={16} className="text-muted-foreground shrink-0" />;
  }
}

function formatRelativeTime(dateStr: string): string {
  const diffMs = Date.now() - new Date(dateStr).getTime();
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return "Just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return notificationTime.format(new Date(dateStr));
}

function NotificationSkeletons() {
  return (
    <div className="space-y-3 p-3">
      {[1, 2, 3].map((i) => (
        <div key={i} className="flex animate-pulse items-start gap-2.5">
          <div className="bg-muted h-7 w-7 shrink-0 rounded-full" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="bg-muted h-3.5 w-3/4 rounded" />
            <div className="bg-muted/60 h-3 w-1/2 rounded" />
          </div>
        </div>
      ))}
    </div>
  );
}

function NotificationMenu({ context }: { context: WorkspaceContext }) {
  const { shop, user, demo } = context;
  const client = useQueryClient();
  const key = ["workspace", user.id, shop.shopId, demo, "notifications"];
  const feed = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => getRecords<NotificationFeed>(shop.shopId, "notifications", signal),
    retry: 2,
    refetchOnWindowFocus: true,
    refetchInterval: 30_000,
    staleTime: 15_000,
  });
  const read = useMutation({
    mutationFn: (id?: string) =>
      apiClient.post(
        recordsPath(
          shop.shopId,
          "notifications/" + (id ? encodeURIComponent(id) + "/" : "") + "read",
        ),
      ),
    onSuccess: () => client.invalidateQueries({ queryKey: key }),
    onError: () => toast.error("Could not update notifications."),
  });
  const count = feed.data?.unreadCount ?? 0;
  return (
    <Popover
      label={count > 0 ? "Notifications, " + count + " unread" : "Notifications"}
      trigger={
        <span className="relative">
          <Bell size={19} aria-hidden="true" />
          {count > 0 && (
            <span
              aria-hidden="true"
              className="bg-accent-foreground absolute -right-2 -top-2 grid min-w-4 place-items-center rounded-full px-1 text-[10px] font-bold text-white"
            >
              {count > 99 ? "99+" : count}
            </span>
          )}
        </span>
      }
      className={iconButton}
      placement="right-[-2.75rem] w-[min(23rem,calc(100vw-1.5rem))] sm:right-0"
    >
      {(close) => (
        <section aria-label="Notifications">
          <div className="border-border flex min-h-10 items-center justify-between gap-2 border-b px-3">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-bold">Notifications</h2>
              {count > 0 && (
                <span className="bg-muted text-muted-foreground rounded px-1.5 py-0.5 text-[10px] font-bold">
                  {count} unread
                </span>
              )}
            </div>
            {count > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 px-2 text-xs"
                disabled={read.isPending}
                onClick={() => read.mutate(undefined)}
              >
                Mark all as read
              </Button>
            )}
          </div>
          {feed.isPending ? (
            <NotificationSkeletons />
          ) : feed.isError ? (
            <WorkspaceState
              icon={Bell}
              title="Notifications unavailable"
              action={<Retry run={() => void feed.refetch()} />}
            />
          ) : feed.data.items.length ? (
            <ul className="divide-border max-h-80 divide-y overflow-y-auto">
              {feed.data.items.map((item) => (
                <li
                  key={item.id}
                  className={cn(
                    "flex items-start justify-between gap-2.5 px-3 py-2.5 transition-colors",
                    !item.readAt ? "bg-accent/50 hover:bg-accent/70" : "hover:bg-muted/40",
                  )}
                >
                  <div className="mt-0.5">
                    <NotificationIcon kind={item.kind} />
                  </div>
                  <div className="min-w-0 flex-1">
                    {item.navigationPath ? (
                      <Link
                        to={shopPath(shop.shopId, item.navigationPath)}
                        onClick={() => {
                          if (!item.readAt) read.mutate(item.id);
                          close();
                        }}
                        className="text-foreground block truncate text-sm font-semibold hover:underline"
                      >
                        {item.title || "Notification"}
                      </Link>
                    ) : (
                      <p className="text-foreground truncate text-sm font-semibold">
                        {item.title || "Notification"}
                      </p>
                    )}
                    {item.message && (
                      <p className="text-muted-foreground mt-0.5 line-clamp-2 text-xs leading-relaxed">
                        {item.message}
                      </p>
                    )}
                    <p className="text-muted-foreground/80 mt-1 flex items-center gap-1.5 text-[11px]">
                      <time dateTime={item.createdAt}>{formatRelativeTime(item.createdAt)}</time>
                      {!item.readAt && (
                        <span className="py-0.2 bg-primary/10 text-primary inline-flex items-center rounded-full px-1.5 text-[10px] font-medium">
                          New
                        </span>
                      )}
                    </p>
                  </div>
                  {!item.readAt && (
                    <button
                      type="button"
                      aria-label="Mark notification as read"
                      className={cn(
                        iconButton,
                        "text-muted-foreground hover:text-foreground mt-0.5 h-7 w-7",
                      )}
                      disabled={read.isPending}
                      onClick={() => read.mutate(item.id)}
                    >
                      <Check size={14} aria-hidden="true" />
                    </button>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <WorkspaceState
              icon={Bell}
              title="You’re all caught up"
              description="No new notifications."
            />
          )}
        </section>
      )}
    </Popover>
  );
}

function CommandDialog({
  onClose,
  actions,
  context,
}: {
  onClose: () => void;
  actions: { label: string; action: () => void; group?: string }[];
  context: WorkspaceContext;
}) {
  const [text, setText] = useState("");
  const [index, setIndex] = useState(0);
  const id = useId();
  const navigate = useNavigate();
  const { user, shop, demo } = context;
  const term = text.trim();
  const debounced = useDebounced(term);
  const scope = ["workspace", user.id, shop.shopId, demo, "command"];
  const customers = useQuery({
    queryKey: [...scope, "customers", debounced],
    queryFn: ({ signal }) =>
      listRecords<CustomerRecord>(shop.shopId, "customers", debounced, 1, signal),
    enabled: term.length >= 2 && term === debounced && can(shop, "customers:read"),
    retry: false,
  });
  const pawns = useQuery({
    queryKey: [...scope, "pawns", debounced],
    queryFn: ({ signal }) => listRecords<PawnDraft>(shop.shopId, "pawns", debounced, 1, signal),
    enabled: term.length >= 2 && term === debounced && can(shop, "pawns:read"),
    retry: false,
  });
  const commands = [...actions];
  if (can(shop, "customers:create")) {
    commands.push({
      label: "Add customer",
      group: "Action",
      action: () => navigate(shopPath(shop.shopId, "customers/new")),
    });
  }
  if (can(shop, "pawns:create") && can(shop, "customers:read")) {
    commands.push({
      label: "New pawn ticket",
      group: "Action",
      action: () => navigate(shopPath(shop.shopId, "pawns/new")),
    });
  }
  const rows = commands.filter(({ label }) => label.toLowerCase().includes(term.toLowerCase()));
  if (term.length >= 2 && term === debounced) {
    if (can(shop, "customers:read"))
      for (const record of customers.data?.records.slice(0, 5) ?? []) {
        rows.push({
          label: record.name,
          group: "Customer",
          action: () => navigate(shopPath(shop.shopId, "customers/" + record.id)),
        });
      }
    if (can(shop, "pawns:read"))
      for (const record of pawns.data?.records.slice(0, 5) ?? []) {
        rows.push({
          label: record.reference,
          group: "Pawn ticket draft",
          action: () => navigate(shopPath(shop.shopId, "pawns/" + record.id)),
        });
      }
  }
  const activeIndex = Math.min(index, Math.max(0, rows.length - 1));
  const pending =
    term.length >= 2 && (term !== debounced || customers.isFetching || pawns.isFetching);
  function select(action: () => void) {
    onClose();
    action();
  }

  return (
    <WorkspaceDialog title="Search workspace" onClose={onClose}>
      <div className="border-border flex items-center gap-3 border-b px-4">
        <Search size={18} className="text-[#98A2B3]" aria-hidden="true" />
        <input
          autoFocus
          aria-label="Search workspace"
          role="combobox"
          aria-expanded="true"
          aria-controls={id}
          aria-activedescendant={rows[activeIndex] ? id + "-" + activeIndex : undefined}
          autoComplete="off"
          value={text}
          maxLength={150}
          onChange={(event) => {
            setText(event.target.value);
            setIndex(0);
          }}
          onKeyDown={(event) => {
            if (!rows.length) return;
            if (event.key === "ArrowDown" || event.key === "ArrowUp") {
              event.preventDefault();
              setIndex(
                (activeIndex + (event.key === "ArrowDown" ? 1 : rows.length - 1)) % rows.length,
              );
            } else if (event.key === "Enter" && rows[activeIndex]) {
              event.preventDefault();
              const active = rows[activeIndex];
              if (active) select(active.action);
            }
          }}
          placeholder="Find a page, customer or ticket…"
          className="text-foreground h-[48px] min-w-0 flex-1 bg-transparent px-2 text-[15px] outline-none placeholder:text-[#98A2B3]"
        />
        <button type="button" aria-label="Close search" onClick={onClose} className={iconButton}>
          <X size={17} aria-hidden="true" />
        </button>
      </div>
      <div className="max-h-[60vh] overflow-y-auto p-2">
        <ul id={id} role="listbox" aria-label="Search results" className="space-y-0.5">
          {rows.map(({ label, action, group }, offset) => (
            <li
              key={(group ?? "Page") + "-" + label + "-" + offset}
              id={id + "-" + offset}
              role="option"
              aria-selected={offset === activeIndex}
              onPointerMove={() => setIndex(offset)}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => select(action)}
              className={cn(
                "flex min-h-[44px] cursor-pointer items-center justify-between rounded-lg px-3.5 text-[14px] transition-colors duration-150",
                offset === activeIndex
                  ? "bg-accent text-accent-foreground font-semibold"
                  : "text-foreground hover:bg-muted/70",
              )}
            >
              <span className="min-w-0 break-words">{label}</span>
              <span className="bg-muted text-muted-foreground ml-2 shrink-0 rounded-md px-2 py-0.5 text-xs font-medium">
                {group ?? "Page"}
              </span>
            </li>
          ))}
        </ul>
        {pending && (
          <p role="status" className="text-muted-foreground px-3.5 py-3 text-sm">
            Searching workspace…
          </p>
        )}
        {!pending && rows.length === 0 && (
          <p role="status" className="text-muted-foreground px-3.5 py-6 text-center text-sm">
            {customers.isError || pawns.isError
              ? "Could not search records."
              : "No matching results."}
          </p>
        )}
      </div>
    </WorkspaceDialog>
  );
}
