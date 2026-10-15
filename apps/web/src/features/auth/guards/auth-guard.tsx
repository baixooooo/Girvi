import { useAuth } from "@clerk/clerk-react";
import * as React from "react";
import { Navigate, useLocation } from "react-router-dom";

import { getDemoToken } from "../../../lib/api-client.js";

interface AuthGuardProps {
  children: React.ReactNode;
}

export function AuthGuard({ children }: AuthGuardProps) {
  const { isLoaded, isSignedIn } = useAuth();
  const location = useLocation();
  const demoToken = getDemoToken();

  // If visitor is exploring in isolated demo mode, allow access to workspace
  if (demoToken) {
    return <>{children}</>;
  }

  if (!isLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6]">
        <div className="flex flex-col items-center gap-3">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#242824] border-t-transparent" />
          <p className="text-xs font-medium text-[#696D68]">Verifying session...</p>
        </div>
      </div>
    );
  }

  if (!isSignedIn) {
    const currentPath = `${location.pathname}${location.search}`;
    const redirectParam = encodeURIComponent(currentPath);
    return <Navigate to={`/login?redirect=${redirectParam}`} replace />;
  }

  return <>{children}</>;
}
