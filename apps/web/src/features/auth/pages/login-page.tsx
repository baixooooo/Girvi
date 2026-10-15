import { useSignIn } from "@clerk/clerk-react";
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

export function LoginPage() {
  const { isLoaded, signIn, setActive } = useSignIn();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [email, setEmail] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [generalError, setGeneralError] = React.useState<string | null>(null);
  const [emailError, setEmailError] = React.useState<string | null>(null);
  const [passwordError, setPasswordError] = React.useState<string | null>(null);
  const [shakeFields, setShakeFields] = React.useState({ email: false, password: false });
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = React.useState(false);
  const [isDemoLoading, setIsDemoLoading] = React.useState(false);

  const rawRedirect = searchParams.get("redirect");
  const redirectTarget = getSafeRedirectUrl(rawRedirect, "/app");

  const signupLink =
    redirectTarget !== "/app"
      ? `/signup?redirect=${encodeURIComponent(redirectTarget)}`
      : "/signup";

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

  const handleGoogleSignIn = async () => {
    if (!isLoaded || !signIn || isGoogleLoading || isSubmitting) return;

    setIsGoogleLoading(true);
    setGeneralError(null);

    try {
      await signIn.authenticateWithRedirect({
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
    setEmailError(null);
    setPasswordError(null);

    let hasFieldError = false;
    const newShake = { email: false, password: false };

    if (!email.trim()) {
      setEmailError("Enter your email.");
      newShake.email = true;
      hasFieldError = true;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setEmailError("Enter a valid email address.");
      newShake.email = true;
      hasFieldError = true;
    }

    if (!password) {
      setPasswordError("Enter your password.");
      newShake.password = true;
      hasFieldError = true;
    }

    if (hasFieldError) {
      setShakeFields(newShake);
      setTimeout(() => setShakeFields({ email: false, password: false }), 400);
      return;
    }

    if (!isLoaded || !signIn) return;

    setIsSubmitting(true);

    try {
      const result = await signIn.create({
        identifier: email.trim(),
        password,
      });

      if (result.status === "complete") {
        await setActive({ session: result.createdSessionId });
        navigate(redirectTarget, { replace: true });
      } else {
        setGeneralError("Additional verification is required for this account.");
      }
    } catch (err) {
      setGeneralError(getClerkErrorMessage(err, "Invalid email or password. Please try again."));
    } finally {
      setIsSubmitting(false);
    }
  };

  const isPending = isSubmitting || isGoogleLoading || !isLoaded;

  return (
    <AuthLayout heading="Welcome back." supportingText="Sign in to your account.">
      <div className="space-y-5">
        {generalError && <AuthAlert type="error" message={generalError} />}

        {/* Continue with Google */}
        <GoogleAuthButton
          onClick={handleGoogleSignIn}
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

        {/* Email/Password Form */}
        <form onSubmit={handleSubmit} className="space-y-5" noValidate>
          <FormInput
            id="login-email"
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
            shake={shakeFields.email}
            disabled={isPending}
          />

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label htmlFor="login-password" className="block text-sm font-medium text-[#20211F]">
                Password
              </label>
              <Link
                to="/forgot-password"
                className="text-sm font-medium text-[#52765F] transition-colors hover:text-[#20211F] hover:underline"
              >
                Forgot password?
              </Link>
            </div>
            <PasswordInput
              id="login-password"
              name="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (passwordError) setPasswordError(null);
              }}
              placeholder="Enter your password"
              error={passwordError ?? undefined}
              shake={shakeFields.password}
              disabled={isPending}
            />
          </div>

          <AuthButton
            type="submit"
            isLoading={isSubmitting}
            loadingText="Signing in..."
            disabled={isPending}
            className="mt-2"
          >
            Log in
          </AuthButton>
        </form>

        <div className="space-y-3 pt-2 text-center">
          <p className="text-sm text-[#696D68]">
            New to Girvii?{" "}
            <Link
              to={signupLink}
              className="font-semibold text-[#20211F] transition-colors hover:underline"
            >
              Create an account
            </Link>
          </p>

          <p className="text-[13px] text-[#696D68]">
            Joining a team? Ask your shop owner for an invitation.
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
