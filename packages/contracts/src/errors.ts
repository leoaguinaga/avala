import { z } from "zod";

/** Códigos de error que la API pública puede devolver. Se amplía solo de forma aditiva. */
export const apiErrorCode = z.enum([
  "bad_request",
  "unauthorized",
  "forbidden",
  "not_found",
  "conflict",
  "rate_limited",
  "internal",
]);
export type ApiErrorCode = z.infer<typeof apiErrorCode>;

/** Forma única de todo error de /api/v1: `{ error: { code, message } }`. */
export const apiError = z.object({
  error: z.object({
    code: apiErrorCode,
    message: z.string(),
  }),
});
export type ApiError = z.infer<typeof apiError>;

/** Estado HTTP que corresponde a cada código. */
export const apiErrorStatus: Record<ApiErrorCode, number> = {
  bad_request: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  rate_limited: 429,
  internal: 500,
};
