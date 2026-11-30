import { useAuth } from "@clerk/clerk-react";
import * as React from "react";
import { Navigate, useSearchParams } from "react-router-dom";

import { getDemoToken } from "../../../lib/api-client.js";
import { useCurrentUser } from "../hooks/use-current-user.js";
import { getSafeRedirectUrl } from "../utils/redirect.js";

interface GuestGuardProps {
  children: React.ReactNode;
}

export function GuestGuard({ children }: GuestGuardProps) {
  const { isLoaded, isSignedIn } = useAuth();
  const { accessStatus, isLoading, isError, refetch } = useCurrentUser();
  const [searchParams] = useSearchParams();
  const demoToken = getDemoToken();

  // If demo session is active, route to workspace
  if (demoToken) {
    return <Navigate to="/app" replace />;
  }

  if (!isLoaded || (isSignedIn && isLoading)) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#242824] border-t-transparent" />
          <p className="text-xs font-medium text-[#696D68]">Loading...</p>
        </div>
      </div>
    );
  }

  if (isSignedIn) {
    if (isError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6]">
          <div className="flex max-w-sm flex-col items-center gap-3 rounded-xl border border-[#E5E7EB] bg-white p-6 text-center shadow-sm">
            <p className="text-sm font-semibold text-[#1F2937]">Session verification error</p>
            <p className="text-xs text-[#6B7280]">
              Could not verify account status. Please check your connection and try again.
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

    const rawRedirect = searchParams.get("redirect");
    // If user has a draft onboarding status, send directly to /onboarding instead of /app
    const defaultTarget =
      accessStatus === "draft"
        ? "/onboarding"
        : accessStatus === "pending"
          ? "/access-pending"
          : "/app";
    const safeTarget = getSafeRedirectUrl(rawRedirect, defaultTarget);
    return <Navigate to={safeTarget} replace />;
  }

  return <>{children}</>;
}
