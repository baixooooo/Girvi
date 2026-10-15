import { useSignIn } from "@clerk/clerk-react";
import * as React from "react";
import { Link, useNavigate } from "react-router-dom";

import { AuthAlert } from "../components/auth-alert.js";
import { AuthButton } from "../components/auth-button.js";
import { AuthLayout } from "../components/auth-layout.js";
import { FormInput } from "../components/form-input.js";
import { getClerkErrorMessage } from "../utils/clerk-errors.js";

export function ForgotPasswordPage() {
  const { isLoaded, signIn } = useSignIn();
  const navigate = useNavigate();

  const [email, setEmail] = React.useState("");
  const [generalError, setGeneralError] = React.useState<string | null>(null);
  const [emailError, setEmailError] = React.useState<string | null>(null);
  const [shakeEmail, setShakeEmail] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError(null);
    setEmailError(null);

    if (!email.trim()) {
      setEmailError("Enter your email address.");
      setShakeEmail(true);
      setTimeout(() => setShakeEmail(false), 400);
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setEmailError("Enter a valid email address.");
      setShakeEmail(true);
      setTimeout(() => setShakeEmail(false), 400);
      return;
    }

    if (!isLoaded || !signIn) return;

    setIsSubmitting(true);

    try {
      await signIn.create({
        strategy: "reset_password_email_code",
        identifier: email.trim(),
      });

      navigate(`/reset-password?email=${encodeURIComponent(email.trim())}`);
    } catch (err) {
      setGeneralError(
        getClerkErrorMessage(
          err,
          "Unable to send reset code. Please check your email and try again.",
        ),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AuthLayout
      heading="Forgot your password?"
      supportingText="Enter your email to receive a reset code."
    >
      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        {generalError && <AuthAlert type="error" message={generalError} />}

        <FormInput
          id="forgot-email"
          label="Email address"
          type="email"
          name="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => {
            setEmail(e.target.value);
            if (emailError) setEmailError(null);
          }}
          placeholder="Enter your email"
          error={emailError ?? undefined}
          shake={shakeEmail}
          disabled={isSubmitting || !isLoaded}
        />

        <AuthButton
          type="submit"
          isLoading={isSubmitting}
          loadingText="Sending reset code..."
          disabled={isSubmitting || !isLoaded}
          className="mt-2"
        >
          Send reset code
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
