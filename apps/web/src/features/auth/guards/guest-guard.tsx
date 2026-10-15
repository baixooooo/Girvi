import { useAuth } from "@clerk/clerk-react";
import * as React from "react";
import { Navigate, useSearchParams } from "react-router-dom";

import { getDemoToken } from "../../../lib/api-client.js";
import { getSafeRedirectUrl } from "../utils/redirect.js";

interface GuestGuardProps {
  children: React.ReactNode;
}

export function GuestGuard({ children }: GuestGuardProps) {
  const { isLoaded, isSignedIn } = useAuth();
  const [searchParams] = useSearchParams();
  const demoToken = getDemoToken();

  // If demo session is active, route to workspace
  if (demoToken) {
    return <Navigate to="/app" replace />;
  }

  if (!isLoaded) {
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
    const rawRedirect = searchParams.get("redirect");
    const safeTarget = getSafeRedirectUrl(rawRedirect, "/app");
    return <Navigate to={safeTarget} replace />;
  }

  return <>{children}</>;
}
