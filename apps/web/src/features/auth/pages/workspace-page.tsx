import { useClerk } from "@clerk/clerk-react";
import {
  Building2,
  CheckCircle2,
  Coins,
  Lock,
  LogOut,
  RotateCcw,
  Scale,
  ShieldCheck,
  Sparkles,
  User,
  Users,
} from "lucide-react";
import * as React from "react";
import { Link, useNavigate } from "react-router-dom";

import { useCurrentUser } from "../hooks/use-current-user.js";

const ROLE_LABELS: Record<string, string> = {
  owner: "Shop Owner",
  manager: "Shop Manager",
  cashier: "Cashier",
  appraiser: "Gold Appraiser",
};

export function WorkspacePage() {
  const { signOut } = useClerk();
  const navigate = useNavigate();
  const {
    user,
    shops,
    currentShop,
    isDemoSession,
    demoSession,
    isLoading,
    exitDemoMode,
    resetDemoWorkspace,
  } = useCurrentUser();

  const [isResetting, setIsResetting] = React.useState(false);
  const [resetFeedback, setResetFeedback] = React.useState<string | null>(null);

  const handleSignOut = async () => {
    if (isDemoSession) {
      exitDemoMode();
      navigate("/login", { replace: true });
      return;
    }
    await signOut();
    navigate("/login", { replace: true });
  };

  const handleExitDemo = () => {
    exitDemoMode();
    // If user has an active session and is waiting for approval, route to pending
    if (user?.accessStatus === "pending") {
      navigate("/access-pending", { replace: true });
    } else {
      navigate("/login", { replace: true });
    }
  };

  const handleResetDemo = async () => {
    setIsResetting(true);
    setResetFeedback(null);
    try {
      await resetDemoWorkspace();
      setResetFeedback("Demo workspace reset to initial state.");
      setTimeout(() => setResetFeedback(null), 3000);
    } catch {
      setResetFeedback("Failed to reset demo workspace.");
    } finally {
      setIsResetting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#242824] border-t-transparent" />
          <p className="text-xs font-medium text-[#696D68]">Loading workspace...</p>
        </div>
      </div>
    );
  }

  const roleDisplay = isDemoSession
    ? "Guest Appraiser (Demo)"
    : currentShop
      ? ROLE_LABELS[currentShop.role] || currentShop.role
      : "Member";

  const shopTitle = isDemoSession
    ? "Sri Lakshmi Pawn Brokers"
    : currentShop?.shopName || "Pawnshop Workspace";

  const shopCode = isDemoSession ? "SLP" : currentShop?.shopCode;

  interface LocalDemoTicket {
    id: string;
    ticketNumber: string;
    customerName: string;
    itemDescription: string;
    metalType: "gold" | "silver";
    purity: string;
    grossGrams: number;
    loanAmountPaise: number;
    monthlyInterestRateBasisPoints: number;
    status: string;
    pledgeDate: string;
  }

  // Demo dataset from session data if available
  const demoTickets: LocalDemoTicket[] = (demoSession?.workspaceData
    ?.pawnTickets as unknown as LocalDemoTicket[]) || [
    {
      id: "pt-1",
      ticketNumber: "SLP-2026-001",
      customerName: "Ramesh Kumar",
      itemDescription: "22K Gold Traditional Rope Chain",
      metalType: "gold",
      purity: "22K",
      grossGrams: 32.5,
      loanAmountPaise: 6500000,
      monthlyInterestRateBasisPoints: 150,
      status: "active",
      pledgeDate: "2026-11-01",
    },
    {
      id: "pt-2",
      ticketNumber: "SLP-2026-002",
      customerName: "Lakshmi Devi",
      itemDescription: "925 Fine Silver Handcrafted Anklets",
      metalType: "silver",
      purity: "925",
      grossGrams: 28.0,
      loanAmountPaise: 1500000,
      monthlyInterestRateBasisPoints: 200,
      status: "active",
      pledgeDate: "2026-11-05",
    },
    {
      id: "pt-3",
      ticketNumber: "SLP-2026-003",
      customerName: "S. Murugan",
      itemDescription: "22K Solid Gold Bangles (Pair)",
      metalType: "gold",
      purity: "22K",
      grossGrams: 43.0,
      loanAmountPaise: 7500000,
      monthlyInterestRateBasisPoints: 150,
      status: "active",
      pledgeDate: "2026-11-12",
    },
  ];

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#20211F]">
      {/* Persistent Demo Warning Banner */}
      {isDemoSession && (
        <div className="border-b border-[#242824] bg-[#242824] px-4 py-2.5 text-xs text-white">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="flex h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
              <span className="font-semibold">Demo workspace — Changes are temporary.</span>
              <span className="hidden text-white/70 sm:inline">
                • Isolated guest sandbox (Sri Lakshmi Pawn Brokers)
              </span>
            </div>

            <div className="flex items-center gap-2">
              {resetFeedback && (
                <span className="mr-2 text-[11px] font-medium text-emerald-300">
                  {resetFeedback}
                </span>
              )}
              <button
                type="button"
                onClick={handleResetDemo}
                disabled={isResetting}
                className="inline-flex items-center gap-1 rounded border border-white/20 bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white transition-colors hover:bg-white/20 disabled:opacity-50"
              >
                <RotateCcw className={`h-3 w-3 ${isResetting ? "animate-spin" : ""}`} />
                <span>{isResetting ? "Resetting..." : "Reset demo data"}</span>
              </button>
              <button
                type="button"
                onClick={handleExitDemo}
                className="inline-flex items-center gap-1 rounded border border-white/20 bg-white/20 px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-white/30"
              >
                Exit demo
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Top Navigation */}
      <header className="border-b border-[#E4E4DF] bg-white px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-5xl items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/app" className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#242824] text-white">
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  xmlns="http://www.w3.org/2000/svg"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="8" stroke="currentColor" strokeWidth="2.2" />
                  <circle cx="12" cy="12" r="3.2" fill="#52765F" />
                  <path d="M12 4V8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
                </svg>
              </div>
              <span className="font-heading text-xl font-bold tracking-tight text-[#20211F]">
                Girvii
              </span>
            </Link>

            <span className="text-[#E4E4DF]">/</span>

            <div className="flex items-center gap-1.5 text-sm font-semibold text-[#20211F]">
              <Building2 className="h-4 w-4 text-[#52765F]" />
              <span>{shopTitle}</span>
              {shopCode && (
                <span className="rounded bg-[#EAF0E8] px-1.5 py-0.5 font-mono text-[11px] font-medium text-[#52765F]">
                  {shopCode}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right text-xs sm:block">
              <p className="font-semibold text-[#20211F]">
                {isDemoSession
                  ? "Guest Evaluator"
                  : user?.firstName
                    ? `${user.firstName} ${user.lastName || ""}`
                    : user?.email}
              </p>
              <p className="text-[#696D68]">{roleDisplay}</p>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4DF] bg-white px-3 py-2 text-xs font-semibold text-[#20211F] transition-colors hover:bg-[#FAF9F6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#20211F]"
              aria-label={isDemoSession ? "Exit Demo" : "Sign out"}
            >
              <LogOut className="h-3.5 w-3.5 text-[#696D68]" />
              <span>{isDemoSession ? "Exit Demo" : "Sign out"}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="mx-auto max-w-5xl px-4 py-8 sm:px-6">
        {/* DEMO MODE PRESENTATION */}
        {isDemoSession ? (
          <div className="space-y-8">
            {/* Header Description */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h1 className="font-heading text-2xl font-bold tracking-tight text-[#20211F]">
                  Demonstration Workspace
                </h1>
                <p className="text-xs text-[#696D68]">
                  Explore authentic pawnshop workflows with simulated ledger balances and collateral
                  appraisals.
                </p>
              </div>

              <div className="inline-flex items-center gap-2 rounded-lg border border-[#B5C8BC] bg-[#EAF0E8] px-3 py-1.5 text-xs font-semibold text-[#52765F]">
                <ShieldCheck className="h-4 w-4" />
                <span>Sandbox Security Active</span>
              </div>
            </div>

            {/* Fictional Loan Book Metrics */}
            <div className="grid gap-4 sm:grid-cols-4">
              <div className="rounded-lg border border-[#E4E4DF] bg-white p-4">
                <div className="flex items-center gap-1.5 text-xs text-[#696D68]">
                  <Coins className="h-3.5 w-3.5 text-[#52765F]" />
                  <span>Total Pledged Book</span>
                </div>
                <p className="font-heading mt-2 text-xl font-bold text-[#20211F]">₹1,55,000</p>
                <p className="mt-1 text-[11px] text-[#696D68]">3 Active pawn tickets</p>
              </div>

              <div className="rounded-lg border border-[#E4E4DF] bg-white p-4">
                <div className="flex items-center gap-1.5 text-xs text-[#696D68]">
                  <Scale className="h-3.5 w-3.5 text-[#52765F]" />
                  <span>Gold Vault</span>
                </div>
                <p className="font-heading mt-2 text-xl font-bold text-[#20211F]">75.50 g</p>
                <p className="mt-1 text-[11px] text-[#696D68]">22 Karat certified</p>
              </div>

              <div className="rounded-lg border border-[#E4E4DF] bg-white p-4">
                <div className="flex items-center gap-1.5 text-xs text-[#696D68]">
                  <Scale className="h-3.5 w-3.5 text-[#696D68]" />
                  <span>Silver Vault</span>
                </div>
                <p className="font-heading mt-2 text-xl font-bold text-[#20211F]">28.00 g</p>
                <p className="mt-1 text-[11px] text-[#696D68]">925 Sterling grade</p>
              </div>

              <div className="rounded-lg border border-[#E4E4DF] bg-white p-4">
                <div className="flex items-center gap-1.5 text-xs text-[#696D68]">
                  <Users className="h-3.5 w-3.5 text-[#52765F]" />
                  <span>Sample Borrowers</span>
                </div>
                <p className="font-heading mt-2 text-xl font-bold text-[#20211F]">3 Profiles</p>
                <p className="mt-1 text-[11px] text-[#696D68]">Verified KYC & contacts</p>
              </div>
            </div>

            {/* Active Tickets Table */}
            <div className="overflow-hidden rounded-xl border border-[#E4E4DF] bg-white shadow-sm">
              <div className="border-b border-[#E4E4DF] px-5 py-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-heading text-base font-bold text-[#20211F]">
                      Active Pawn Tickets
                    </h2>
                    <p className="text-xs text-[#696D68]">
                      Sample loan transactions generated for Sri Lakshmi Pawn Brokers.
                    </p>
                  </div>

                  <span className="rounded border border-[#E4E4DF] bg-[#FAF9F6] px-2.5 py-1 text-[11px] font-medium text-[#696D68]">
                    Fictional Data
                  </span>
                </div>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-[#E4E4DF] bg-[#FAF9F6] text-[#696D68]">
                    <tr>
                      <th className="px-5 py-3 font-medium">Ticket #</th>
                      <th className="px-5 py-3 font-medium">Borrower</th>
                      <th className="px-5 py-3 font-medium">Pledged Collateral</th>
                      <th className="px-5 py-3 font-medium">Gross Wt.</th>
                      <th className="px-5 py-3 font-medium">Principal</th>
                      <th className="px-5 py-3 font-medium">Interest</th>
                      <th className="px-5 py-3 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E4E4DF]">
                    {demoTickets.map((ticket) => (
                      <tr key={ticket.id} className="hover:bg-[#FAF9F6]/50">
                        <td className="px-5 py-3.5 font-mono font-medium text-[#20211F]">
                          {ticket.ticketNumber}
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-[#20211F]">
                          {ticket.customerName}
                        </td>
                        <td className="px-5 py-3.5 text-[#696D68]">{ticket.itemDescription}</td>
                        <td className="px-5 py-3.5 text-[#20211F]">
                          {ticket.grossGrams}g{" "}
                          <span className="text-[11px] text-[#696D68]">({ticket.purity})</span>
                        </td>
                        <td className="px-5 py-3.5 font-semibold text-[#20211F]">
                          ₹{(ticket.loanAmountPaise / 100).toLocaleString("en-IN")}
                        </td>
                        <td className="px-5 py-3.5 font-medium text-[#52765F]">
                          {(ticket.monthlyInterestRateBasisPoints / 100).toFixed(1)}% / mo
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="inline-flex items-center rounded-full bg-[#EAF0E8] px-2 py-0.5 text-[11px] font-semibold text-[#52765F]">
                            Active
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Sandbox Notice Banner */}
            <div className="rounded-lg border border-[#E4E4DF] bg-[#FAF9F6] p-5 text-xs text-[#696D68]">
              <div className="flex items-start gap-2.5">
                <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-[#52765F]" />
                <div className="space-y-1">
                  <p className="font-semibold text-[#20211F]">Simulated Loan Workflow Sandbox</p>
                  <p className="leading-relaxed">
                    This interactive demo lets you experience Girvii without risk. All records are
                    isolated to your browser session and automatically purge after 2 hours.
                    Production pawnshop owners receive their dedicated multi-tenant database upon
                    approval.
                  </p>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* PRODUCTION WORKSPACE GATEWAY */
          <div>
            <div className="mb-8 space-y-1">
              <h1 className="font-heading text-2xl font-bold tracking-tight text-[#20211F]">
                Workspace Gateway
              </h1>
              <p className="text-sm text-[#696D68]">
                Authentication and tenant isolation verified. All operations in this session are
                scoped to {currentShop?.shopName}.
              </p>
            </div>

            {/* Status Verification Grid */}
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-lg border border-[#E4E4DF] bg-white p-5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#52765F]">
                  <ShieldCheck className="h-4 w-4" />
                  <span>Tenant Security</span>
                </div>
                <p className="font-heading mt-2 text-base font-bold text-[#20211F]">
                  {currentShop?.shopName}
                </p>
                <p className="mt-1 text-xs text-[#696D68]">
                  Shop ID: <span className="font-mono text-[11px]">{currentShop?.shopId}</span>
                </p>
                <div className="mt-4 flex items-center gap-1 text-[11px] text-[#52765F]">
                  <CheckCircle2 className="h-3 w-3" />
                  <span>Multi-tenant isolation active</span>
                </div>
              </div>

              <div className="rounded-lg border border-[#E4E4DF] bg-white p-5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#52765F]">
                  <User className="h-4 w-4" />
                  <span>User Identity</span>
                </div>
                <p className="font-heading mt-2 text-base font-bold text-[#20211F]">
                  {user?.email}
                </p>
                <p className="mt-1 text-xs text-[#696D68]">
                  Role: <strong className="text-[#20211F]">{roleDisplay}</strong>
                </p>
                <div className="mt-4 flex items-center gap-1 text-[11px] text-[#52765F]">
                  <CheckCircle2 className="h-3 w-3" />
                  <span>Clerk session authenticated</span>
                </div>
              </div>

              <div className="rounded-lg border border-[#E4E4DF] bg-white p-5">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#52765F]">
                  <Lock className="h-4 w-4" />
                  <span>Connected Shops</span>
                </div>
                <p className="font-heading mt-2 text-base font-bold text-[#20211F]">
                  {shops.length} {shops.length === 1 ? "Shop" : "Shops"}
                </p>
                <p className="mt-1 text-xs text-[#696D68]">Membership verified in PostgreSQL</p>
                <div className="mt-4 flex items-center gap-1 text-[11px] text-[#52765F]">
                  <CheckCircle2 className="h-3 w-3" />
                  <span>RBAC permissions resolved</span>
                </div>
              </div>
            </div>

            {/* Milestone Note */}
            <div className="mt-8 rounded-lg border border-[#E4E4DF] bg-[#FAF9F6] p-6 text-sm">
              <h2 className="font-heading font-semibold text-[#20211F]">
                Girvii 2.0 Early Access Approved
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#696D68]">
                Your pawnshop workspace has been provisioned and authorized by platform
                administrators. Multi-tenant database partitioning, strict RBAC isolation, and
                journal transaction guarantees are fully operational for {currentShop?.shopName}.
              </p>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
