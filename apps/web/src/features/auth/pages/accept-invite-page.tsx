import { useAuth, useUser } from "@clerk/clerk-react";
import type { InvitationDetails } from "@girvii/contracts";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import * as React from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { apiClient } from "../../../lib/api-client.js";
import { AuthAlert } from "../components/auth-alert.js";
import { AuthButton } from "../components/auth-button.js";
import { AuthLayout } from "../components/auth-layout.js";

const ROLE_LABELS: Record<string, string> = {
  owner: "Shop Owner",
  manager: "Shop Manager",
  cashier: "Cashier",
  appraiser: "Gold Appraiser",
};

export function AcceptInvitePage() {
  const { isSignedIn, isLoaded: isAuthLoaded } = useAuth();
  const { user: clerkUser } = useUser();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const token = searchParams.get("token") || "";
  const [isAccepting, setIsAccepting] = React.useState(false);
  const [errorMessage, setErrorMessage] = React.useState<string | null>(null);

  const {
    data: invitation,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["invitation", token],
    queryFn: async (): Promise<InvitationDetails> => {
      const response = await apiClient.get<{ status: string; data: InvitationDetails }>(
        `/api/v1/invitations/${encodeURIComponent(token)}`,
      );
      return response.data.data;
    },
    enabled: Boolean(token),
    retry: false,
  });

  const handleAccept = async () => {
    if (!token || isAccepting) return;
    setIsAccepting(true);
    setErrorMessage(null);

    try {
      await apiClient.post(`/api/v1/invitations/${encodeURIComponent(token)}/accept`);
      // Refresh current user and membership queries before resolving workspace navigation
      await queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
      navigate("/app", { replace: true });
    } catch (err: unknown) {
      const errorObj = err as {
        response?: { data?: { error?: { message?: string } } };
        message?: string;
      };
      setErrorMessage(
        errorObj.response?.data?.error?.message ||
          errorObj.message ||
          "Failed to accept invitation. It may have expired or already been claimed.",
      );
    } finally {
      setIsAccepting(false);
    }
  };

  const redirectUrl = encodeURIComponent(`/accept-invite?token=${token}`);

  if (!token) {
    return (
      <AuthLayout
        heading="Invalid link."
        supportingText="No invitation token was provided in the URL."
      >
        <div className="space-y-4">
          <AuthAlert
            type="error"
            message="Please check your invitation email for the complete link."
          />
          <Link
            to="/login"
            className="flex h-[52px] w-full items-center justify-center rounded-[10px] bg-[#242824] px-5 text-[15px] font-semibold text-white transition-colors hover:bg-[#1B1E1B] sm:text-base"
          >
            Go to login
          </Link>
        </div>
      </AuthLayout>
    );
  }

  if (isLoading || !isAuthLoaded) {
    return (
      <AuthLayout heading="Verifying invitation..." supportingText="Checking invitation status.">
        <div className="flex flex-col items-center justify-center py-12">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#242824] border-t-transparent" />
          <p className="mt-3 text-[13px] text-[#696D68]">Please wait a moment...</p>
        </div>
      </AuthLayout>
    );
  }

  if (isError || !invitation || !invitation.isValid) {
    return (
      <AuthLayout
        heading="Invitation unavailable."
        supportingText="This invitation is invalid or has expired."
      >
        <div className="space-y-4">
          <AuthAlert
            type="error"
            message="This invitation link is invalid, expired, or has already been accepted. Please contact the shop owner for a new invitation."
          />
          <Link
            to="/login"
            className="flex h-[52px] w-full items-center justify-center rounded-[10px] bg-[#242824] px-5 text-[15px] font-semibold text-white transition-colors hover:bg-[#1B1E1B] sm:text-base"
          >
            Return to login
          </Link>
        </div>
      </AuthLayout>
    );
  }

  const roleDisplay = ROLE_LABELS[invitation.role] || invitation.role;

  return (
    <AuthLayout
      heading="You're invited."
      supportingText={`Join ${invitation.shopName} as ${roleDisplay}.`}
    >
      <div className="space-y-6">
        {errorMessage && <AuthAlert type="error" message={errorMessage} />}

        {/* Clean Essential Information */}
        <div className="space-y-2 rounded-[10px] border border-[#E4E4DF] bg-white p-5 text-sm">
          <div className="flex items-center justify-between py-1">
            <span className="text-[#696D68]">Shop name</span>
            <span className="font-semibold text-[#20211F]">{invitation.shopName}</span>
          </div>
          <div className="flex items-center justify-between border-t border-[#E4E4DF]/60 py-1">
            <span className="text-[#696D68]">Assigned role</span>
            <span className="font-semibold text-[#20211F]">{roleDisplay}</span>
          </div>
          <div className="flex items-center justify-between border-t border-[#E4E4DF]/60 py-1">
            <span className="text-[#696D68]">Invited email</span>
            <span className="font-mono text-[13px] text-[#20211F]">{invitation.email}</span>
          </div>
          <div className="flex items-center justify-between border-t border-[#E4E4DF]/60 py-1">
            <span className="text-[#696D68]">Expires</span>
            <span className="text-[13px] text-[#696D68]">
              {new Date(invitation.expiresAt).toLocaleDateString()}
            </span>
          </div>
        </div>

        {/* Actions based on auth status */}
        {isSignedIn ? (
          <div className="space-y-3">
            <p className="text-center text-[13px] text-[#696D68]">
              Signed in as{" "}
              <strong className="text-[#20211F]">
                {clerkUser?.primaryEmailAddress?.emailAddress}
              </strong>
            </p>

            <AuthButton
              type="button"
              onClick={handleAccept}
              isLoading={isAccepting}
              loadingText="Accepting invitation..."
              disabled={isAccepting}
            >
              Accept invitation
            </AuthButton>
          </div>
        ) : (
          <div className="space-y-3">
            <Link
              to={`/login?redirect=${redirectUrl}`}
              className="flex h-[52px] w-full items-center justify-center rounded-[10px] bg-[#242824] px-5 text-[15px] font-semibold text-white transition-colors hover:bg-[#1B1E1B] sm:text-base"
            >
              Log in to continue
            </Link>

            <Link
              to={`/signup?redirect=${redirectUrl}`}
              className="flex h-[52px] w-full items-center justify-center rounded-[10px] border border-[#E4E4DF] bg-white px-5 text-[15px] font-semibold text-[#20211F] transition-colors hover:bg-[#FAF9F6] sm:text-base"
            >
              Create account
            </Link>
          </div>
        )}
      </div>
    </AuthLayout>
  );
}
