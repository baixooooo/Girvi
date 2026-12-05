import { z } from "zod";

const isLocalhost =
  typeof window !== "undefined" &&
  (window.location.hostname === "localhost" ||
    window.location.hostname === "127.0.0.1" ||
    window.location.hostname.endsWith(".localhost"));

const clerkKeySchema = z
  .string()
  .min(1, "Clerk publishable key is missing")
  .regex(/^pk_(test|live)_[A-Za-z0-9+/=]+$/, "Invalid Clerk publishable key")
  .refine((key) => key !== "pk_test_placeholder", {
    message: "Clerk placeholder key is not allowed",
  });

const envSchema = z.object({
  VITE_API_URL: z.string().url().default("http://localhost:4000"),
  VITE_APP_NAME: z.string().default("Girvii 2.0"),
  VITE_APP_ENV: z.enum(["development", "staging", "production"]).default("development"),

  VITE_CLERK_PUBLISHABLE_KEY: isLocalhost
    ? clerkKeySchema.optional().or(z.literal(""))
    : clerkKeySchema,
});

export const env = envSchema.parse({
  VITE_API_URL: import.meta.env.VITE_API_URL,
  VITE_APP_NAME: import.meta.env.VITE_APP_NAME,
  VITE_APP_ENV: import.meta.env.VITE_APP_ENV,
  VITE_CLERK_PUBLISHABLE_KEY: import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
});
