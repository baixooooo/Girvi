import { ClerkProvider, useAuth } from "@clerk/clerk-react";
import * as React from "react";

import { setAuthTokenGetter } from "../../../lib/api-client.js";
import { env } from "../../../lib/env.js";

function TokenSynchronizer({ children }: { children: React.ReactNode }) {
  const { getToken, isSignedIn } = useAuth();

  React.useEffect(() => {
    setAuthTokenGetter(async () => {
      if (!isSignedIn) return null;
      try {
        // Poll briefly if Clerk is currently touching/refreshing the session
        for (let attempt = 0; attempt < 6; attempt++) {
          const token = await getToken();
          if (token) return token;
          await new Promise((resolve) => setTimeout(resolve, 150));
        }
        return null;
      } catch {
        return null;
      }
    });
  }, [getToken, isSignedIn]);

  return <>{children}</>;
}

interface ClerkProviderWrapperProps {
  children: React.ReactNode;
}

export function ClerkProviderWrapper({ children }: ClerkProviderWrapperProps) {
  const publishableKey = env.VITE_CLERK_PUBLISHABLE_KEY;

  if (!publishableKey) {
    return <>{children}</>;
  }

  return (
    <ClerkProvider publishableKey={publishableKey}>
      <TokenSynchronizer>{children}</TokenSynchronizer>
    </ClerkProvider>
  );
}
