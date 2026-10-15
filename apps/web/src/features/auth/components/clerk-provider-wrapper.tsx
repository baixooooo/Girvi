import { ClerkProvider, useAuth } from "@clerk/clerk-react";
import * as React from "react";

import { setAuthTokenGetter } from "../../../lib/api-client.js";
import { env } from "../../../lib/env.js";

function TokenSynchronizer({ children }: { children: React.ReactNode }) {
  const { getToken } = useAuth();

  React.useEffect(() => {
    setAuthTokenGetter(async () => {
      try {
        return await getToken();
      } catch {
        return null;
      }
    });
  }, [getToken]);

  return <>{children}</>;
}

interface ClerkProviderWrapperProps {
  children: React.ReactNode;
}

export function ClerkProviderWrapper({ children }: ClerkProviderWrapperProps) {
  const publishableKey = env.VITE_CLERK_PUBLISHABLE_KEY || "pk_test_placeholder";

  return (
    <ClerkProvider publishableKey={publishableKey}>
      <TokenSynchronizer>{children}</TokenSynchronizer>
    </ClerkProvider>
  );
}
