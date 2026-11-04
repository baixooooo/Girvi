import { createBrowserRouter } from "react-router-dom";

import { RootLayout } from "../layouts/root-layout.js";
import { InitScreen } from "./InitScreen.js";

export const router = createBrowserRouter([
  {
    path: "/",
    element: <RootLayout />,
    children: [
      {
        index: true,
        element: <InitScreen />,
      },
    ],
  },
]);
