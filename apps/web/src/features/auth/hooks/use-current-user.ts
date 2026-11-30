import { useAuth, useUser } from "@clerk/clerk-react";
import type {
  AccountAccessStatus,
  AuthMeResponse,
  AuthShopMembership,
  AuthUser,
  DemoSessionData,
  OnboardingProgressData,
} from "@girvii/contracts";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { apiClient, getDemoToken, getDemoVersion, setDemoToken } from "../../../lib/api-client.js";

interface UseCurrentUserReturn {
  user: AuthUser | null;
  shops: AuthShopMembership[];
  currentShop: AuthShopMembership | null;
  needsOnboarding: boolean;
  accessStatus: AccountAccessStatus;
  onboardingProgress: OnboardingProgressData | null;
  isDemoSession: boolean;
  demoSession: DemoSessionData | null;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
  syncUser: () => Promise<void>;
  enterDemoMode: () => Promise<void>;
  exitDemoMode: () => void;
  resetDemoWorkspace: () => Promise<void>;
}

export function useCurrentUser(): UseCurrentUserReturn {
  const { isSignedIn, userId, isLoaded: isClerkLoaded, getToken } = useAuth();
  const { user: clerkUser } = useUser();
  const queryClient = useQueryClient();

  const activeDemoToken = getDemoToken();

  const query = useQuery({
    queryKey: ["auth", "me", userId ?? "guest", activeDemoToken ? getDemoVersion() : "no-demo"],
    queryFn: async ({ signal }): Promise<AuthMeResponse> => {
      // If user is authenticated via Clerk, ensure session token is minted before hitting /api/v1/auth/me
      if (!activeDemoToken && isSignedIn) {
        let token = await getToken();
        if (!token) {
          for (let i = 0; i < 4; i++) {
            await new Promise((resolve) => setTimeout(resolve, 150));
            token = await getToken();
            if (token) break;
          }
        }
        if (!token) {
          throw new Error("Clerk session token pending");
        }
      }

      const response = await apiClient.get<{ status: string; data: AuthMeResponse }>(
        "/api/v1/auth/me",
        { signal },
      );
      if (Boolean(activeDemoToken) !== Boolean(response.data.data.isDemoSession)) {
        throw new Error("Workspace session changed");
      }
      return response.data.data;
    },
    // Query runs when either Clerk user is authenticated OR an isolated demo session token is active
    enabled: Boolean((isClerkLoaded && isSignedIn && userId) || activeDemoToken),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
    retry: (failureCount, error) => {
      const msg = (error as Error)?.message;
      if (msg === "Clerk session token pending") {
        return failureCount < 3;
      }
      // Do not hammer the backend on 401/403 auth rejections
      const status = (error as { response?: { status?: number } })?.response?.status;
      if (status === 401 || status === 403) return false;
      return failureCount < 2;
    },
  });

  const syncMutation = useMutation({
    mutationFn: async () => {
      if (!clerkUser) return;
      await apiClient.post("/api/v1/auth/sync", {
        clerkUserId: clerkUser.id,
        email: clerkUser.primaryEmailAddress?.emailAddress ?? "",
        firstName: clerkUser.firstName ?? undefined,
        lastName: clerkUser.lastName ?? undefined,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
    },
  });

  const enterDemoMode = async () => {
    const response = await apiClient.post<{ status: string; data: DemoSessionData }>(
      "/api/v1/demo/session",
    );
    if (response.data?.data?.token) {
      setDemoToken(response.data.data.token);
      await queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
    }
  };

  const exitDemoMode = () => {
    setDemoToken(null);
    queryClient.removeQueries({ queryKey: ["auth", "me"] });
  };

  const resetDemoWorkspace = async () => {
    await apiClient.post("/api/v1/demo/reset");
    await queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
  };

  const user = query.data?.user ?? null;
  const shops = query.data?.shops ?? [];
  const currentShop = shops[0] ?? null;
  const isDemo = Boolean(query.data?.isDemoSession || activeDemoToken);
  const accessStatus: AccountAccessStatus = query.data?.accessStatus ?? "draft";
  const onboardingProgress = query.data?.onboardingProgress ?? null;
  const demoSession = query.data?.demoSession ?? null;
  const needsOnboarding = isDemo ? false : (query.data?.needsOnboarding ?? shops.length === 0);

  const isLoading = activeDemoToken
    ? query.isPending
    : !isClerkLoaded || (isSignedIn && query.isPending);

  return {
    user,
    shops,
    currentShop,
    needsOnboarding,
    accessStatus,
    onboardingProgress,
    isDemoSession: isDemo,
    demoSession,
    isLoading,
    isError: query.isError,
    refetch: () => query.refetch(),
    syncUser: async () => {
      await syncMutation.mutateAsync();
    },
    enterDemoMode,
    exitDemoMode,
    resetDemoWorkspace,
  };
}
