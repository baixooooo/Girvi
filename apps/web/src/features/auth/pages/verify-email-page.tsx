import { useSignUp } from "@clerk/clerk-react";
import { Check } from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import * as React from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { AuthAlert } from "../components/auth-alert.js";
import { AuthButton } from "../components/auth-button.js";
import { AuthLayout } from "../components/auth-layout.js";
import { OtpInput } from "../components/otp-input.js";
import { getClerkErrorMessage } from "../utils/clerk-errors.js";
import { getSafeRedirectUrl } from "../utils/redirect.js";

export function VerifyEmailPage() {
  const { isLoaded, signUp, setActive } = useSignUp();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const emailParam = searchParams.get("email");
  const rawRedirect = searchParams.get("redirect");
  const redirectTarget = getSafeRedirectUrl(rawRedirect, null);

  const displayEmail = emailParam || signUp?.emailAddress || "your email address";

  const [code, setCode] = React.useState("");
  const [generalError, setGeneralError] = React.useState<string | null>(null);
  const [otpError, setOtpError] = React.useState<string | null>(null);
  const [shakeOtp, setShakeOtp] = React.useState(false);
  const [isSuccess, setIsSuccess] = React.useState(false);

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isResending, setIsResending] = React.useState(false);
  const [cooldown, setCooldown] = React.useState(60);
  const [showResentSuccess, setShowResentSuccess] = React.useState(false);

  // Countdown timer with tabular cleanup
  React.useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => {
      setCooldown((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setGeneralError(null);
    setOtpError(null);

    const cleanCode = code.trim().replace(/\D/g, "");
    if (cleanCode.length !== 6) {
      setOtpError("Enter the 6-digit code.");
      setShakeOtp(true);
      setTimeout(() => setShakeOtp(false), 400);
      return;
    }

    if (!isLoaded || !signUp) return;

    setIsSubmitting(true);

    try {
      const result = await signUp.attemptEmailAddressVerification({
        code: cleanCode,
      });

      if (result.status === "complete") {
        setIsSuccess(true);
        await setActive({ session: result.createdSessionId });

        // Navigate directly to onboarding or safe redirect destination
        const destination = redirectTarget || "/onboarding";
        navigate(destination, { replace: true });
      } else {
        setOtpError("Incorrect code. Try again.");
        setShakeOtp(true);
        setTimeout(() => setShakeOtp(false), 400);
      }
    } catch (err) {
      setOtpError(getClerkErrorMessage(err, "Incorrect code. Try again."));
      setShakeOtp(true);
      setTimeout(() => setShakeOtp(false), 400);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0 || isResending || !isLoaded || !signUp) return;

    setIsResending(true);
    setGeneralError(null);
    setOtpError(null);
    setShowResentSuccess(false);

    try {
      await signUp.prepareEmailAddressVerification({ strategy: "email_code" });
      setShowResentSuccess(true);
      setCooldown(60);
      setTimeout(() => setShowResentSuccess(false), 4000);
    } catch (err) {
      setGeneralError(getClerkErrorMessage(err, "Could not resend code. Please try again."));
    } finally {
      setIsResending(false);
    }
  };

  const changeEmailLink = redirectTarget
    ? `/signup?redirect=${encodeURIComponent(redirectTarget)}`
    : "/signup";

  return (
    <AuthLayout
      heading="Verify your email."
      supportingText="Enter the 6-digit code sent to:"
      emailSubtext={displayEmail}
    >
      <form onSubmit={handleSubmit} className="space-y-6" noValidate>
        {generalError && <AuthAlert type="error" message={generalError} />}

        <OtpInput
          value={code}
          onChange={(newCode) => {
            setCode(newCode);
            if (otpError) setOtpError(null);
          }}
          disabled={isSubmitting || !isLoaded}
          error={otpError}
          shake={shakeOtp}
          isSuccess={isSuccess}
        />

        <AuthButton
          type="submit"
          isLoading={isSubmitting}
          loadingText="Verifying..."
          disabled={isSubmitting || !isLoaded || code.length !== 6 || isSuccess}
        >
          Verify email
        </AuthButton>

        <div className="space-y-3 pt-1 text-center">
          <div className="flex items-center justify-center gap-2 text-sm text-[#696D68]">
            <button
              type="button"
              onClick={handleResend}
              disabled={cooldown > 0 || isResending}
              className="font-medium text-[#52765F] transition-colors hover:text-[#20211F] hover:underline disabled:cursor-not-allowed disabled:text-[#696D68] disabled:no-underline"
            >
              {cooldown > 0 ? (
                <span>
                  Resend code in <span className="font-mono tabular-nums">{cooldown}s</span>
                </span>
              ) : isResending ? (
                "Sending..."
              ) : (
                "Resend code"
              )}
            </button>

            <AnimatePresence>
              {showResentSuccess && (
                <motion.span
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.9 }}
                  className="inline-flex items-center gap-1 text-[13px] font-medium text-[#365D49]"
                >
                  <Check className="h-3.5 w-3.5" />
                  Code sent.
                </motion.span>
              )}
            </AnimatePresence>
          </div>

          <div>
            <Link
              to={changeEmailLink}
              className="text-sm font-medium text-[#696D68] transition-colors hover:text-[#20211F] hover:underline"
            >
              Use a different email
            </Link>
          </div>
        </div>
      </form>
    </AuthLayout>
  );
}
