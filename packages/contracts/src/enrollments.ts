import { z } from "zod";

export const enrollmentStatus = z.enum(["PENDING", "OBSERVED", "ACTIVE", "COMPLETED"]);
export const paymentMethod = z.enum(["YAPE", "PLIN", "TRANSFER"]);
export const documentType = z.enum(["DNI", "CE"]);

/** Respuesta de POST /api/v1/me/enrollments (matrícula con sesión, ver me.ts). */
export const createEnrollmentResponse = z.object({
  accessToken: z.string(),
  enrollmentId: z.string(),
  status: enrollmentStatus,
  reservedUntilIso: z.string(),
});
export type CreateEnrollmentResponse = z.infer<typeof createEnrollmentResponse>;

/** Token de acceso de /m/:token. */
export const enrollmentToken = z.string().trim().min(8).max(128);

/** GET /api/v1/public/enrollments/:token */
export const enrollmentCheckoutResponse = z.object({
  enrollmentId: z.string(),
  accessToken: z.string(),
  stage: z.enum(["PAYMENT_PENDING", "UNDER_REVIEW", "OBSERVED", "ENABLED"]),
  status: enrollmentStatus,
  course: z.object({
    id: z.string(),
    slug: z.string(),
    title: z.string(),
    hours: z.number(),
    level: z.string(),
    pricePen: z.number().nullable(),
  }),
  organization: z.object({
    id: z.string(),
    slug: z.string(),
    name: z.string(),
    accentColor: z.string(),
    initials: z.string().nullable(),
    logoUrl: z.string().nullable(),
    contactEmail: z.string().nullable(),
    contactPhone: z.string().nullable(),
    yapeNumber: z.string().nullable(),
    yapeHolder: z.string().nullable(),
    plinNumber: z.string().nullable(),
    bankName: z.string().nullable(),
    bankAccount: z.string().nullable(),
    bankCci: z.string().nullable(),
  }),
  student: z.object({
    firstName: z.string(),
    fullName: z.string(),
    email: z.string(),
    emailMasked: z.string(),
    documentMasked: z.string(),
  }),
  payment: z.object({
    method: paymentMethod.nullable(),
    operationCode: z.string().nullable(),
    /** Si ya mandó la foto del comprobante (el archivo es privado: el alumno no recibe la URL). */
    hasReceipt: z.boolean(),
    submittedAtIso: z.string().nullable(),
    amountReceivedPen: z.number().nullable(),
    observedReason: z.string().nullable(),
    reservedUntilIso: z.string().nullable(),
    activatedAtIso: z.string().nullable(),
    receiptNumber: z.string().nullable(),
    paymentReference: z.string(),
  }),
  whatsappUrl: z.string(),
});
export type EnrollmentCheckoutResponse = z.infer<typeof enrollmentCheckoutResponse>;

/** POST /api/v1/public/enrollments/:token/receipt */
export const submitReceiptBody = z.object({
  method: paymentMethod,
  operationCode: z.string().trim().max(40).optional(),
  /** Clave que devolvió receipt-upload (`receipts/{uuid}.{ext}`), no una URL. */
  receiptKey: z
    .string()
    .regex(/^receipts\/[0-9a-f-]{36}\.(png|jpg|webp)$/, "Comprobante no válido")
    .optional(),
});
export type SubmitReceiptBody = z.infer<typeof submitReceiptBody>;

export const submitReceiptResponse = z.object({ status: enrollmentStatus });
export type SubmitReceiptResponse = z.infer<typeof submitReceiptResponse>;

/** POST /api/v1/public/enrollments/:token/receipt-upload → URL firmada para subir la foto del comprobante. */
export const receiptUploadBody = z.object({
  mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
  sizeBytes: z
    .number()
    .int()
    .positive()
    .max(2 * 1024 * 1024, "El comprobante no puede pesar más de 2 MB"),
});
export type ReceiptUploadBody = z.infer<typeof receiptUploadBody>;

export const receiptUploadResponse = z.object({
  uploadUrl: z.url(),
  fileKey: z.string(),
  expiresInSeconds: z.number().int(),
});
export type ReceiptUploadResponse = z.infer<typeof receiptUploadResponse>;
