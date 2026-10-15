import { useClerk } from "@clerk/clerk-react";
import { Building2, Clock, LogOut, RefreshCw, Sparkles, XCircle } from "lucide-react";
import * as React from "react";
import { useNavigate } from "react-router-dom";

import { AuthAlert } from "../components/auth-alert.js";
import { AuthButton } from "../components/auth-button.js";
import { useCurrentUser } from "../hooks/use-current-user.js";

export function AccessPendingPage() {
  const { signOut } = useClerk();
  const navigate = useNavigate();
  const { user, accessStatus, onboardingProgress, refetch, enterDemoMode } = useCurrentUser();

  const [isEnteringDemo, setIsEnteringDemo] = React.useState(false);
  const [isCheckingStatus, setIsCheckingStatus] = React.useState(false);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  const handleSignOut = async () => {
    await signOut();
    navigate("/login", { replace: true });
  };

  const handleEnterDemo = async () => {
    setIsEnteringDemo(true);
    setStatusMessage(null);
    try {
      await enterDemoMode();
      navigate("/app", { replace: true });
    } catch {
      setStatusMessage("Failed to initialize demo workspace. Please try again.");
    } finally {
      setIsEnteringDemo(false);
    }
  };

  const handleCheckStatus = async () => {
    setIsCheckingStatus(true);
    setStatusMessage(null);
    try {
      refetch();
      await new Promise((r) => setTimeout(r, 600));
      if (accessStatus === "approved") {
        navigate("/app", { replace: true });
      } else {
        setStatusMessage(
          "Status refreshed. Your request is currently under review by platform administrators.",
        );
      }
    } catch {
      setStatusMessage("Could not check status right now. Please try again later.");
    } finally {
      setIsCheckingStatus(false);
    }
  };

  const business = onboardingProgress?.business;

  return (
    <div className="flex min-h-screen flex-col bg-[#FAF9F6] text-[#20211F]">
      {/* Top Header */}
      <header className="border-b border-[#E4E4DF] bg-white px-4 py-3 sm:px-6">
        <div className="mx-auto flex max-w-4xl items-center justify-between">
          <div className="flex items-center gap-2">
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
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden text-xs text-[#696D68] sm:inline-block">{user?.email}</span>
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E4DF] bg-white px-3 py-1.5 text-xs font-semibold text-[#20211F] transition-colors hover:bg-[#FAF9F6]"
            >
              <LogOut className="h-3.5 w-3.5 text-[#696D68]" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex flex-1 items-center justify-center px-4 py-12 sm:px-6">
        <div className="w-full max-w-[460px] space-y-6">
          {/* Card */}
          <div className="rounded-xl border border-[#E4E4DF] bg-white p-7 text-center shadow-sm sm:p-9">
            {/* Status Icon */}
            {accessStatus === "rejected" ? (
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-red-50 text-red-600">
                <XCircle className="h-6 w-6" />
              </div>
            ) : accessStatus === "suspended" ? (
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600">
                <Clock className="h-6 w-6" />
              </div>
            ) : (
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[#EAF0E8] text-[#52765F]">
                <Clock className="h-6 w-6" />
              </div>
            )}

            {/* Heading & Subtitle */}
            <div className="mt-4 space-y-1.5">
              <h1 className="font-heading text-2xl font-bold tracking-tight text-[#20211F]">
                {accessStatus === "rejected"
                  ? "Application Not Approved"
                  : accessStatus === "suspended"
                    ? "Workspace Suspended"
                    : "You're on the list."}
              </h1>
              <p className="text-xs leading-relaxed text-[#696D68]">
                {accessStatus === "rejected"
                  ? "We are unable to approve your early access request at this time. Please reach out to our team if you have questions."
                  : accessStatus === "suspended"
                    ? "Your shop workspace access has been temporarily suspended by an administrator."
                    : "Your early access request has been received. We'll email you when your workspace is ready."}
              </p>
            </div>

            {/* Shop summary pill */}
            {business?.businessName && (
              <div className="mt-6 flex items-center justify-center gap-2 rounded-lg border border-[#E4E4DF] bg-[#FAF9F6] px-4 py-2.5 text-xs text-[#20211F]">
                <Building2 className="h-4 w-4 text-[#52765F]" />
                <span className="font-semibold">{business.businessName}</span>
                <span className="text-[#696D68]">
                  • {business.city}, {business.state}
                </span>
              </div>
            )}

            {/* Status Notice */}
            {statusMessage && (
              <div className="mt-4">
                <AuthAlert type="info" message={statusMessage} />
              </div>
            )}

            {/* Interactive Actions */}
            <div className="mt-7 space-y-3">
              <AuthButton
                type="button"
                onClick={handleEnterDemo}
                isLoading={isEnteringDemo}
                loadingText="Opening demo workspace..."
                className="w-full"
              >
                <Sparkles className="mr-2 h-4 w-4" />
                Explore demo workspace
              </AuthButton>

              <button
                type="button"
                onClick={handleCheckStatus}
                disabled={isCheckingStatus}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#E4E4DF] bg-white px-4 py-2.5 text-xs font-semibold text-[#20211F] transition-colors hover:bg-[#FAF9F6] disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 text-[#696D68] ${isCheckingStatus ? "animate-spin" : ""}`}
                />
                <span>Check access status</span>
              </button>
            </div>

            {/* Explanatory Note */}
            <p className="mt-6 text-[11px] leading-relaxed text-[#696D68]">
              While you wait for your production shop to be provisioned, you can explore Girvii's
              complete pledge calculation and inventory workflows in an isolated demonstration
              workspace.
            </p>
          </div>

          {/* Footer note */}
          <div className="text-center text-xs text-[#696D68]">
            Need immediate assistance? Reach us at{" "}
            <a
              href="mailto:support@girvii.com"
              className="font-medium text-[#20211F] hover:underline"
            >
              support@girvii.com
            </a>
          </div>
        </div>
      </main>
    </div>
  );
}
