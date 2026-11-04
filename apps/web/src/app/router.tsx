import { createBrowserRouter } from "react-router-dom";

import { PlaceholderAuthPage } from "../features/auth/placeholder-page.js";
import { LandingPage } from "../features/landing/landing-page.js";
import { PlaceholderLegalPage } from "../features/legal/placeholder-policy.js";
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
        element: <PlaceholderAuthPage mode="login" />,
      },
      {
        path: "signup",
        element: <PlaceholderAuthPage mode="signup" />,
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
