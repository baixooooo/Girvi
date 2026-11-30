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
import { LandingPage } from "../features/landing/landing-page.js";
import { PlaceholderLegalPage } from "../features/legal/placeholder-policy.js";
import { OnboardingPage } from "../features/onboarding/onboarding-page.js";
import { AppLayout, WorkspaceLoading } from "../features/workspace/app-layout.js";
import { WorkspaceState } from "../features/workspace/workspace-ui.js";
import { RootLayout } from "../layouts/root-layout.js";

function RootIndex() {
  if (typeof window !== "undefined" && window.location.hostname.startsWith("admin.")) {
    return <Navigate to="/admin" replace />;
  }
  return <LandingPage />;
}

export const router = createBrowserRouter([
  {
    path: "/",
    element: <RootLayout />,
    children: [
      {
        index: true,
        element: <RootIndex />,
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
            <OnboardingGuard workspaceLoading={<WorkspaceLoading />}>
              <AppLayout />
            </OnboardingGuard>
          </AuthGuard>
        ),
        children: [
          {
            path: ":shopId",
            children: [
              { index: true, element: <Navigate to="dashboard" replace /> },
              {
                path: "dashboard",
                handle: "Overview",
                lazy: async () => ({
                  Component: (await import("../features/workspace/dashboard-page.js"))
                    .DashboardPage,
                }),
              },
              {
                path: "customers",
                handle: "Customers",
                children: [
                  {
                    index: true,
                    lazy: async () => ({
                      Component: (await import("../features/workspace/operations-pages.js"))
                        .CustomersPage,
                    }),
                  },
                  {
                    path: "new",
                    handle: "Add customer",
                    lazy: async () => ({
                      Component: (await import("../features/workspace/operations-pages.js"))
                        .NewCustomerPage,
                    }),
                  },
                  {
                    path: ":customerId",
                    handle: "Customer details",
                    lazy: async () => ({
                      Component: (await import("../features/workspace/operations-pages.js"))
                        .CustomerPage,
                    }),
                  },
                  {
                    path: ":customerId/edit",
                    handle: "Edit customer",
                    lazy: async () => ({
                      Component: (await import("../features/workspace/operations-pages.js"))
                        .EditCustomerPage,
                    }),
                  },
                ],
              },
              {
                path: "pawns",
                handle: "Pawn tickets",
                children: [
                  {
                    index: true,
                    lazy: async () => ({
                      Component: (await import("../features/workspace/operations-pages.js"))
                        .PawnsPage,
                    }),
                  },
                  {
                    path: "new",
                    handle: "New pawn ticket",
                    lazy: async () => ({
                      Component: (await import("../features/workspace/operations-pages.js"))
                        .NewPawnPage,
                    }),
                  },
                  {
                    path: ":pawnId",
                    handle: "Ticket details",
                    lazy: async () => ({
                      Component: (await import("../features/workspace/operations-pages.js"))
                        .PawnPage,
                    }),
                  },
                ],
              },
              {
                path: "payments",
                handle: "Payments",
                lazy: async () => ({
                  Component: (await import("../features/workspace/demo-record-pages.js"))
                    .PaymentsPage,
                }),
              },
              {
                path: "inventory",
                handle: "Inventory",
                lazy: async () => ({
                  Component: (await import("../features/workspace/demo-record-pages.js"))
                    .InventoryPage,
                }),
              },
              {
                path: "reports",
                handle: "Reports",
                lazy: async () => {
                  const { DashboardPage } = await import("../features/workspace/dashboard-page.js");
                  return { Component: () => <DashboardPage report /> };
                },
              },
              {
                path: "team",
                handle: "Team",
                lazy: async () => ({
                  Component: (await import("../features/workspace/team-page.js")).TeamPage,
                }),
              },
              {
                path: "settings",
                handle: "Settings",
                lazy: async () => ({
                  Component: (await import("../features/workspace/settings-page.js")).SettingsPage,
                }),
              },
              {
                path: "*",
                handle: "Page unavailable",
                element: <WorkspaceState title="Page unavailable" />,
              },
            ],
          },
        ],
      },
      {
        path: "admin",
        lazy: async () => {
          const { AdminLayout } = await import("../features/workspace/admin-pages.js");
          return {
            Component: AdminLayout,
          };
        },
        children: [
          { index: true, element: <Navigate to="/admin/access-requests" replace /> },
          {
            path: "access-requests",
            lazy: async () => ({
              Component: (await import("../features/workspace/admin-pages.js")).AccessRequestsPage,
            }),
          },
          {
            path: "access-requests/:requestId",
            lazy: async () => ({
              Component: (await import("../features/workspace/admin-pages.js")).AccessRequestPage,
            }),
          },
        ],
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
        element: <RootIndex />,
      },
    ],
  },
]);
