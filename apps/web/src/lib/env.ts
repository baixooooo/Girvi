import { z } from "zod";

const envSchema = z.object({
  VITE_API_URL: z.string().url().default("http://localhost:4000"),
  VITE_APP_NAME: z.string().default("Girvii 2.0"),
  VITE_APP_ENV: z.enum(["development", "staging", "production"]).default("development"),
  VITE_CLERK_PUBLISHABLE_KEY: z.string().default(""),
});

export const env = envSchema.parse({
  VITE_API_URL: import.meta.env.VITE_API_URL ?? "http://localhost:4000",
  VITE_APP_NAME: import.meta.env.VITE_APP_NAME ?? "Girvii 2.0",
  VITE_APP_ENV: import.meta.env.VITE_APP_ENV ?? "development",
  VITE_CLERK_PUBLISHABLE_KEY: import.meta.env.VITE_CLERK_PUBLISHABLE_KEY ?? "",
});
