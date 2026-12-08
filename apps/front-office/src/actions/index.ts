/**
 * Astro Actions del sitio público. El navegador llama a estas acciones (mismo origen) y el servidor
 * de Astro las reenvía a /api/v1/public con la clave de servicio y la IP real del visitante.
 * Los esquemas de entrada son los mismos contratos que valida el Back-Office.
 */
import { ActionError, defineAction } from "astro:actions";
import {
  createEnrollmentBody,
  createEnrollmentResponse,
  demoRequestBody,
  demoRequestResponse,
  dniLookupBody,
  dniLookupResponse,
  enrollmentToken,
  receiptUploadBody,
  receiptUploadResponse,
  submitReceiptBody,
  submitReceiptResponse,
  type ApiErrorCode,
} from "@avala/contracts";
import { callApi, type ApiResult } from "../lib/api";

type ActionCode = ConstructorParameters<typeof ActionError>[0]["code"];
const CODE: Partial<Record<ApiErrorCode, ActionCode>> = {
  bad_request: "BAD_REQUEST",
  unauthorized: "UNAUTHORIZED",
  forbidden: "FORBIDDEN",
  not_found: "NOT_FOUND",
  conflict: "CONFLICT",
  rate_limited: "TOO_MANY_REQUESTS",
};

/** Devuelve los datos o lanza un ActionError con el mensaje (ya en español) del Back-Office. */
function unwrap<T>(r: ApiResult<T>): T {
  if (r.ok) return r.data;
  throw new ActionError({ code: CODE[r.code] ?? "INTERNAL_SERVER_ERROR", message: r.message });
}

export const server = {
  /** Nombre según RENIEC para un DNI (paso 1 de la matrícula). */
  lookupDni: defineAction({
    input: dniLookupBody,
    handler: async (input, ctx) => {
      const r = await callApi("/identity/dni", dniLookupResponse, {
        method: "POST",
        body: input,
        clientIp: ctx.clientAddress,
      });
      // Si RENIEC o el límite fallan, el formulario pasa a nombre manual: no es un error.
      if (!r.ok)
        return { status: r.status === 429 ? ("limited" as const) : ("unavailable" as const) };
      return r.data;
    },
  }),

  /** Reserva el cupo y crea la matrícula (PENDING). */
  createEnrollment: defineAction({
    input: createEnrollmentBody,
    handler: async (input, ctx) =>
      unwrap(
        await callApi("/enrollments", createEnrollmentResponse, {
          method: "POST",
          body: input,
          clientIp: ctx.clientAddress,
        }),
      ),
  }),

  /** URL firmada para subir la captura del comprobante directo al almacenamiento. */
  receiptUpload: defineAction({
    input: receiptUploadBody.extend({ token: enrollmentToken }),
    handler: async ({ token, ...body }, ctx) =>
      unwrap(
        await callApi(
          `/enrollments/${encodeURIComponent(token)}/receipt-upload`,
          receiptUploadResponse,
          { method: "POST", body, clientIp: ctx.clientAddress },
        ),
      ),
  }),

  /** Registra el comprobante (número de operación y/o captura). */
  submitReceipt: defineAction({
    input: submitReceiptBody.extend({ token: enrollmentToken }),
    handler: async ({ token, ...body }, ctx) =>
      unwrap(
        await callApi(`/enrollments/${encodeURIComponent(token)}/receipt`, submitReceiptResponse, {
          method: "POST",
          body,
          clientIp: ctx.clientAddress,
        }),
      ),
  }),
  /** Solicitud de demo desde /para-organizaciones. */
  requestDemo: defineAction({
    input: demoRequestBody,
    handler: async (body, ctx) =>
      unwrap(
        await callApi("/demo-requests", demoRequestResponse, {
          method: "POST",
          body,
          clientIp: ctx.clientAddress,
        }),
      ),
  }),
};
