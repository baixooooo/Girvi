import * as React from "react";
import { Navigate, useLocation } from "react-router-dom";

import { useCurrentUser } from "../hooks/use-current-user.js";

interface OnboardingGuardProps {
  children: React.ReactNode;
  workspaceLoading?: React.ReactNode;
}

export function OnboardingGuard({ children, workspaceLoading }: OnboardingGuardProps) {
  const { isDemoSession, accessStatus, isLoading, isError, refetch } = useCurrentUser();
  const location = useLocation();

  if (workspaceLoading && isError) return <>{children}</>;

  if (isError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6]">
        <div className="flex max-w-sm flex-col items-center gap-3 rounded-xl border border-[#E5E7EB] bg-white p-6 text-center shadow-sm">
          <p className="text-sm font-semibold text-[#1F2937]">Unable to verify workspace access</p>
          <p className="text-xs text-[#6B7280]">
            We could not load your account status. Please check your network connection and try
            again.
          </p>
          <button
            onClick={() => refetch()}
            className="mt-2 rounded-lg bg-[#242824] px-4 py-2 text-xs font-medium text-white transition hover:bg-[#343834]"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (isLoading) {
    if (workspaceLoading) return <>{workspaceLoading}</>;
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#242824] border-t-transparent" />
          <p className="text-xs font-medium text-[#696D68]">Loading workspace...</p>
        </div>
      </div>
    );
  }

  const pathname = location.pathname;
  const isOnboardingRoute = pathname.startsWith("/onboarding");
  const isPendingRoute = pathname.startsWith("/access-pending");

  // 1. Guest demonstration mode bypasses early access lifecycle
  if (isDemoSession) {
    if (isOnboardingRoute || isPendingRoute) {
      return <Navigate to="/app" replace />;
    }
    return <>{children}</>;
  }

  // 2. Draft lifecycle status: must complete multi-step business onboarding
  if (accessStatus === "draft") {
    if (!isOnboardingRoute) {
      return <Navigate to="/onboarding" replace />;
    }
    return <>{children}</>;
  }

  // 3. Awaiting approval or non-approved: route to /access-pending
  if (accessStatus === "pending" || accessStatus === "rejected" || accessStatus === "suspended") {
    if (!isPendingRoute) {
      return <Navigate to="/access-pending" replace />;
    }
    return <>{children}</>;
  }

  // 4. Approved: granted operational access to /app
  if (accessStatus === "approved") {
    if (isOnboardingRoute || isPendingRoute) {
      return <Navigate to="/app" replace />;
    }
    return <>{children}</>;
  }

  return <>{children}</>;
}
