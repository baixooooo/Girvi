import { createClerkClient } from "@clerk/express";

import { env } from "../config/env.js";
import { logger } from "./logger.js";

export const clerkClient = env.CLERK_SECRET_KEY
  ? createClerkClient({
      secretKey: env.CLERK_SECRET_KEY,
      publishableKey: env.CLERK_PUBLISHABLE_KEY,
    })
  : null;

if (clerkClient) {
  logger.info("Clerk backend client initialized");
} else {
  logger.info("Clerk backend client running without secret key (offline / mock auth supported)");
}
