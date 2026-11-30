import * as React from "react";

import { getAdminToken } from "../../../lib/api-client.js";

interface AdminGuardProps {
  children: React.ReactNode;
}

/**
 * Route guard checking active platform administrator session token.
 */
export function AdminGuard({ children }: AdminGuardProps) {
  const token = getAdminToken();
  if (!token) {
    return null;
  }

  return <>{children}</>;
}
