import { useSignIn } from "@clerk/clerk-react";
import * as React from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { AuthAlert } from "../components/auth-alert.js";
import { AuthButton } from "../components/auth-button.js";
import { AuthLayout } from "../components/auth-layout.js";
import { OtpInput } from "../components/otp-input.js";
import { PasswordInput } from "../components/password-input.js";
import { getClerkErrorMessage } from "../utils/clerk-errors.js";

export function ResetPasswordPage() {
  const { isLoaded, signIn, setActive } = useSignIn();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const emailParam = searchParams.get("email");
  const displayEmail = emailParam || "your email";

  const [code, setCode] = React.useState("");
  const [newPassword, setNewPassword] = React.useState("");
  const [confirmPassword, setConfirmPassword] = React.useState("");

  const [generalError, setGeneralError] = React.useState<string | null>(null);
  const [codeError, setCodeError] = React.useState<string | null>(null);
  const [passwordError, setPasswordError] = React.useState<string | null>(null);
  const [confirmError, setConfirmError] = React.useState<string | null>(null);

  const [shakeCode, setShakeCode] = React.useState(false);
  const [shakePassword, setShakePassword] = React.useState(false);
  const [shakeConfirm, setShakeConfirm] = React.useState(false);

  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError(null);
    setCodeError(null);
    setPasswordError(null);
    setConfirmError(null);

    let hasError = false;

    const cleanCode = code.trim().replace(/\D/g, "");
    if (cleanCode.length !== 6) {
      setCodeError("Enter the 6-digit reset code.");
      setShakeCode(true);
      hasError = true;
    }

    if (!newPassword) {
      setPasswordError("Enter your new password.");
      setShakePassword(true);
      hasError = true;
    } else if (newPassword.length < 8) {
      setPasswordError("Use at least 8 characters.");
      setShakePassword(true);
      hasError = true;
    }

    if (!confirmPassword) {
      setConfirmError("Re-enter your password.");
      setShakeConfirm(true);
      hasError = true;
    } else if (newPassword && newPassword !== confirmPassword) {
      setConfirmError("Passwords don't match.");
      setShakeConfirm(true);
      hasError = true;
    }

    if (hasError) {
      setTimeout(() => {
        setShakeCode(false);
        setShakePassword(false);
        setShakeConfirm(false);
      }, 400);
      return;
    }

    if (!isLoaded || !signIn) return;

    setIsSubmitting(true);

    try {
      const result = await signIn.attemptFirstFactor({
        strategy: "reset_password_email_code",
        code: cleanCode,
        password: newPassword,
      });

      if (result.status === "complete") {
        await setActive({ session: result.createdSessionId });
        navigate("/app", { replace: true });
      } else {
        setGeneralError("Password reset could not be completed. Please try again.");
      }
    } catch (err) {
      setGeneralError(
        getClerkErrorMessage(
          err,
          "Failed to reset password. Please verify the code and try again.",
        ),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      heading="Create a new password."
      supportingText={`Enter your reset code sent to ${displayEmail} and choose a new password.`}
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {generalError && <AuthAlert type="error" message={generalError} />}

        <div className="space-y-2">
          <label className="block text-sm font-medium text-[#20211F]">Reset code</label>
          <OtpInput
            value={code}
            onChange={(newCode) => {
              setCode(newCode);
              if (codeError) setCodeError(null);
            }}
            disabled={isSubmitting || !isLoaded}
            error={codeError}
            shake={shakeCode}
          />
        </div>

        <PasswordInput
          id="reset-password-new"
          label="New password"
          name="newPassword"
          autoComplete="new-password"
          required
          value={newPassword}
          onChange={(e) => {
            setNewPassword(e.target.value);
            if (passwordError) setPasswordError(null);
          }}
          placeholder="Create a new password"
          error={passwordError ?? undefined}
          shake={shakePassword}
          disabled={isSubmitting || !isLoaded}
        />

        <PasswordInput
          id="reset-password-confirm"
          label="Confirm password"
          name="confirmPassword"
          autoComplete="new-password"
          required
          value={confirmPassword}
          onChange={(e) => {
            setConfirmPassword(e.target.value);
            if (confirmError) setConfirmError(null);
          }}
          placeholder="Re-enter your password"
          error={confirmError ?? undefined}
          shake={shakeConfirm}
          disabled={isSubmitting || !isLoaded}
        />

        <AuthButton
          type="submit"
          isLoading={isSubmitting}
          loadingText="Resetting password..."
          disabled={isSubmitting || !isLoaded}
          className="mt-2"
        >
          Reset password
        </AuthButton>

        <div className="pt-2 text-center">
          <Link
            to="/login"
            className="text-sm font-medium text-[#696D68] transition-colors hover:text-[#20211F] hover:underline"
          >
            Back to login
          </Link>
        </div>
      </form>
    </AuthLayout>
  );
}
