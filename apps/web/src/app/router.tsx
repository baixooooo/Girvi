import { createBrowserRouter, Navigate } from "react-router-dom";

import { AuthGuard } from "../features/auth/guards/auth-guard.js";
import { GuestGuard } from "../features/auth/guards/guest-guard.js";
import { OnboardingGuard } from "../features/auth/guards/onboarding-guard.js";
import { AcceptInvitePage } from "../features/auth/pages/accept-invite-page.js";
import { AccessPendingPage } from "../features/auth/pages/access-pending-page.js";
import { ForgotPasswordPage } from "../features/auth/pages/forgot-password-page.js";
import { LoginPage } from "../features/auth/pages/login-page.js";
import { ResetPasswordPage } from "../features/auth/pages/reset-password-page.js";
import { SignupPage } from "../features/auth/pages/signup-page.js";
import { SsoCallbackPage } from "../features/auth/pages/sso-callback-page.js";
import { VerifyEmailPage } from "../features/auth/pages/verify-email-page.js";
import { WorkspacePage } from "../features/auth/pages/workspace-page.js";
import { LandingPage } from "../features/landing/landing-page.js";
import { PlaceholderLegalPage } from "../features/legal/placeholder-policy.js";
import { OnboardingPage } from "../features/onboarding/onboarding-page.js";
import { RootLayout } from "../layouts/root-layout.js";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <RootLayout />,
    children: [
      {
        index: true,
        element: <LandingPage />,
      },
      {
        path: "login",
        element: (
          <GuestGuard>
            <LoginPage />
          </GuestGuard>
        ),
      },
      {
        path: "signup",
        element: (
          <GuestGuard>
            <SignupPage />
          </GuestGuard>
        ),
      },
      {
        path: "sso-callback",
        element: <SsoCallbackPage />,
      },
      {
        path: "verify-email",
        element: <VerifyEmailPage />,
      },
      {
        path: "forgot-password",
        element: (
          <GuestGuard>
            <ForgotPasswordPage />
          </GuestGuard>
        ),
      },
      {
        path: "reset-password",
        element: (
          <GuestGuard>
            <ResetPasswordPage />
          </GuestGuard>
        ),
      },
      {
        path: "accept-invite",
        element: <AcceptInvitePage />,
      },
      {
        path: "onboarding",
        element: (
          <AuthGuard>
            <OnboardingGuard>
              <OnboardingPage />
            </OnboardingGuard>
          </AuthGuard>
        ),
      },
      {
        path: "onboarding/shop",
        element: <Navigate to="/onboarding" replace />,
      },
      {
        path: "access-pending",
        element: (
          <AuthGuard>
            <OnboardingGuard>
              <AccessPendingPage />
            </OnboardingGuard>
          </AuthGuard>
        ),
      },
      {
        path: "app",
        element: (
          <AuthGuard>
            <OnboardingGuard>
              <WorkspacePage />
            </OnboardingGuard>
          </AuthGuard>
        ),
      },
      {
        path: "app/:shopId/dashboard",
        element: (
          <AuthGuard>
            <OnboardingGuard>
              <WorkspacePage />
            </OnboardingGuard>
          </AuthGuard>
        ),
      },
      {
        path: "privacy",
        element: <PlaceholderLegalPage type="privacy" />,
      },
      {
        path: "terms",
        element: <PlaceholderLegalPage type="terms" />,
      },
      {
        path: "*",
        element: <LandingPage />,
      },
    ],
  },
]);
