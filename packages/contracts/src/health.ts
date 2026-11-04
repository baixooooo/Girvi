import { z } from "zod";

export const HealthStatusSchema = z.enum(["ok", "degraded", "down"]);
export type HealthStatus = z.infer<typeof HealthStatusSchema>;

export const HealthServiceStatusSchema = z.enum(["connected", "disconnected", "uninitialized"]);
export type HealthServiceStatus = z.infer<typeof HealthServiceStatusSchema>;

export const HealthResponseSchema = z.object({
  status: HealthStatusSchema,
  timestamp: z.string().datetime(),
  uptime: z.number().nonnegative(),
  environment: z.string(),
  version: z.string(),
  services: z
    .object({
      database: HealthServiceStatusSchema.optional(),
      redis: HealthServiceStatusSchema.optional(),
    })
    .optional(),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;
