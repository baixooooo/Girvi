import { z } from "zod";

export const ApiResponseMetaSchema = z.object({
  requestId: z.string(),
  timestamp: z.string().datetime(),
});
export type ApiResponseMeta = z.infer<typeof ApiResponseMetaSchema>;

export const ApiErrorItemSchema = z.object({
  message: z.string(),
  field: z.string().optional(),
  code: z.string().optional(),
});
export type ApiErrorItem = z.infer<typeof ApiErrorItemSchema>;

export const ApiErrorPayloadSchema = z.object({
  message: z.string(),
  code: z.string(),
  details: z.array(ApiErrorItemSchema).optional(),
  statusCode: z.number().int(),
});
export type ApiErrorPayload = z.infer<typeof ApiErrorPayloadSchema>;

export const ApiErrorResponseSchema = z.object({
  success: z.literal(false),
  error: ApiErrorPayloadSchema,
  meta: ApiResponseMetaSchema,
});
export type ApiErrorResponse = z.infer<typeof ApiErrorResponseSchema>;

export function createSuccessResponseSchema<T extends z.ZodTypeAny>(dataSchema: T) {
  return z.object({
    success: z.literal(true),
    data: dataSchema,
    meta: ApiResponseMetaSchema,
  });
}
