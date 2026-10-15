import { useSignUp } from "@clerk/clerk-react";
import { Sparkles } from "lucide-react";
import * as React from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { apiClient, setDemoToken } from "../../../lib/api-client.js";
import { AuthAlert } from "../components/auth-alert.js";
import { AuthButton } from "../components/auth-button.js";
import { AuthLayout } from "../components/auth-layout.js";
import { FormInput } from "../components/form-input.js";
import { GoogleAuthButton } from "../components/google-auth-button.js";
import { PasswordInput } from "../components/password-input.js";
import { getClerkErrorMessage } from "../utils/clerk-errors.js";
import { getSafeRedirectUrl } from "../utils/redirect.js";

export function SignupPage() {
  const { isLoaded, signUp } = useSignUp();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [firstName, setFirstName] = React.useState("");
  const [lastName, setLastName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");

  const [generalError, setGeneralError] = React.useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = React.useState<{
    firstName?: string;
    lastName?: string;
    email?: string;
    password?: string;
  }>({});
  const [shakeFields, setShakeFields] = React.useState<{
    firstName?: boolean;
    lastName?: boolean;
    email?: boolean;
    password?: boolean;
  }>({});

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = React.useState(false);
  const [isDemoLoading, setIsDemoLoading] = React.useState(false);

  const rawRedirect = searchParams.get("redirect");
  const redirectTarget = getSafeRedirectUrl(rawRedirect, "/app");

  const loginLink =
    redirectTarget !== "/app" ? `/login?redirect=${encodeURIComponent(redirectTarget)}` : "/login";

  const handleDemoEntry = async () => {
    if (isDemoLoading || isSubmitting) return;
    setIsDemoLoading(true);
    setGeneralError(null);
    try {
      const res = await apiClient.post<{ status: string; data: { token: string } }>(
        "/api/v1/demo/session",
      );
      if (res.data?.data?.token) {
        setDemoToken(res.data.data.token);
        navigate("/app", { replace: true });
      }
    } catch {
      setGeneralError("Failed to initialize guest demo workspace. Please try again.");
    } finally {
      setIsDemoLoading(false);
    }
  };

  const handleGoogleSignUp = async () => {
    if (!isLoaded || !signUp || isGoogleLoading || isSubmitting) return;

    setIsGoogleLoading(true);
    setGeneralError(null);

    try {
      await signUp.authenticateWithRedirect({
        strategy: "oauth_google",
        redirectUrl: "/sso-callback",
        redirectUrlComplete: redirectTarget,
      });
    } catch (err) {
      setIsGoogleLoading(false);
      setGeneralError(getClerkErrorMessage(err));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setGeneralError(null);
    setFieldErrors({});

    const errors: typeof fieldErrors = {};
    const shakes: typeof shakeFields = {};

    if (!firstName.trim()) {
      errors.firstName = "Enter your first name.";
      shakes.firstName = true;
    }

    if (!lastName.trim()) {
      errors.lastName = "Enter your last name.";
      shakes.lastName = true;
    }

    if (!email.trim()) {
      errors.email = "Enter your email.";
      shakes.email = true;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = "Enter a valid email address.";
      shakes.email = true;
    }

    if (!password) {
      errors.password = "Enter your password.";
      shakes.password = true;
    } else if (password.length < 8) {
      errors.password = "Use at least 8 characters.";
      shakes.password = true;
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setShakeFields(shakes);
      setTimeout(() => setShakeFields({}), 400);
      return;
    }

    if (!isLoaded || !signUp) return;

    setIsSubmitting(true);

    try {
      await signUp.create({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        emailAddress: email.trim(),
        password,
      });

      await signUp.prepareEmailAddressVerification({
        strategy: "email_code",
      });

      const verifyUrl = `/verify-email?email=${encodeURIComponent(email.trim())}${
        redirectTarget !== "/app" ? `&redirect=${encodeURIComponent(redirectTarget)}` : ""
      }`;

      navigate(verifyUrl);
    } catch (err) {
      setGeneralError(getClerkErrorMessage(err, "Failed to create account. Please try again."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const isPending = isSubmitting || isGoogleLoading || !isLoaded;

  return (
    <AuthLayout heading="Create your account." supportingText="Get started with Girvii.">
      <div className="space-y-5">
        {generalError && <AuthAlert type="error" message={generalError} />}

        {/* Continue with Google */}
        <GoogleAuthButton
          onClick={handleGoogleSignUp}
          isLoading={isGoogleLoading}
          disabled={isSubmitting || !isLoaded}
        />

        {/* Divider */}
        <div className="relative my-5 flex items-center justify-center">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-[#E4E4DF]" />
          </div>
          <span className="relative bg-[#FAF9F6] px-3 text-xs uppercase tracking-wider text-[#696D68]">
            or
          </span>
        </div>

        {/* Email Registration Form */}
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormInput
              id="signup-firstname"
              label="First name"
              type="text"
              name="firstName"
              autoComplete="given-name"
              required
              value={firstName}
              onChange={(e) => {
                setFirstName(e.target.value);
                if (fieldErrors.firstName) setFieldErrors((p) => ({ ...p, firstName: undefined }));
              }}
              placeholder="First name"
              error={fieldErrors.firstName}
              shake={shakeFields.firstName}
              disabled={isPending}
            />

            <FormInput
              id="signup-lastname"
              label="Last name"
              type="text"
              name="lastName"
              autoComplete="family-name"
              required
              value={lastName}
              onChange={(e) => {
                setLastName(e.target.value);
                if (fieldErrors.lastName) setFieldErrors((p) => ({ ...p, lastName: undefined }));
              }}
              placeholder="Last name"
              error={fieldErrors.lastName}
              shake={shakeFields.lastName}
              disabled={isPending}
            />
          </div>

          <FormInput
            id="signup-email"
            label="Email address"
            type="email"
            name="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (fieldErrors.email) setFieldErrors((p) => ({ ...p, email: undefined }));
            }}
            placeholder="Enter your email"
            error={fieldErrors.email}
            shake={shakeFields.email}
            disabled={isPending}
          />

          <div className="space-y-1.5">
            <PasswordInput
              id="signup-password"
              label="Password"
              name="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (fieldErrors.password) setFieldErrors((p) => ({ ...p, password: undefined }));
              }}
              placeholder="Enter your password"
              error={fieldErrors.password}
              shake={shakeFields.password}
              disabled={isPending}
            />
            <p className="text-[13px] text-[#696D68]">Must be at least 8 characters.</p>
          </div>

          <AuthButton
            type="submit"
            isLoading={isSubmitting}
            loadingText="Creating account..."
            disabled={isPending}
            className="mt-2"
          >
            Create account
          </AuthButton>
        </form>

        <div className="space-y-3 pt-2 text-center">
          <p className="text-sm text-[#696D68]">
            Already have an account?{" "}
            <Link
              to={loginLink}
              className="font-semibold text-[#20211F] transition-colors hover:underline"
            >
              Log in
            </Link>
          </p>

          <p className="text-[13px] text-[#696D68]">
            Joining a team? Ask your shop owner for an invitation link.
          </p>
        </div>

        {/* Guest Demonstration Entry */}
        <div className="mt-4 rounded-lg border border-[#E4E4DF] bg-[#FAF9F6] p-3.5 text-center">
          <div className="flex items-center justify-between text-left">
            <div>
              <p className="text-xs font-semibold text-[#20211F]">Explore Girvii Demo</p>
              <p className="text-[11px] text-[#696D68]">
                Tour an isolated workspace with sample pawns.
              </p>
            </div>
            <button
              type="button"
              onClick={handleDemoEntry}
              disabled={isDemoLoading}
              className="inline-flex items-center gap-1 rounded-md bg-[#242824] px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#171A17] disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>{isDemoLoading ? "Loading..." : "Try Demo"}</span>
            </button>
          </div>
          <div className="mt-2.5 flex items-center justify-between border-t border-[#E4E4DF]/60 pt-2 text-[11px] text-[#696D68]">
            <span>Public demo account:</span>
            <span className="font-mono text-[#20211F]">guest@girvii.com / GirviiDemo2026!</span>
          </div>
        </div>
      </div>
    </AuthLayout>
  );
}
