import { z } from "zod";
import { publicCourseCard } from "./courses";
import { documentType, enrollmentStatus } from "./enrollments";

/**
 * /api/v1/me — datos de quien tiene la sesión abierta. El Front-Office los pide desde su servidor
 * reenviando la cookie de sesión (el navegador nunca llama a la API). Siempre `private, no-store`.
 */

/** GET /api/v1/me — ¿hay sesión? Lo justo para el menú de cuenta y la caja de matrícula. */
export const meUser = z.object({
  firstName: z.string(),
  fullName: z.string(),
  email: z.string(),
  initials: z.string(),
  /** Solo el alumno tiene sesión visible en el sitio público (Fase 6). */
  isStudent: z.boolean(),
  emailVerified: z.boolean(),
  /** «DNI •••• 4521» o «Carné •••• 4567». */
  documentMasked: z.string().nullable(),
  enrollmentCount: z.number().int(),
});
export type MeUser = z.infer<typeof meUser>;

export const meResponse = z.object({ user: meUser.nullable() });
export type MeResponse = z.infer<typeof meResponse>;

/** POST /api/v1/me/enrollments — matrícula con la cuenta de la sesión. */
export const meEnrollmentBody = z.object({
  courseId: z.string().min(1).max(64),
  groupId: z.string().min(1).max(64).nullish(),
});
export type MeEnrollmentBody = z.infer<typeof meEnrollmentBody>;

/** GET /api/v1/me/profile — página «Mi perfil» del sitio público. */
export const myCourse = z.object({
  enrollmentId: z.string(),
  status: enrollmentStatus,
  /** El alumno ya envió comprobante (pendiente → «Pago en revisión»). */
  receiptSent: z.boolean(),
  observedReason: z.string().nullable(),
  reservedUntilIso: z.string().nullable(),
  /** Token de /m/:token para pagar o reenviar el comprobante. */
  accessToken: z.string().nullable(),
  course: z.object({ slug: z.string(), title: z.string(), hours: z.number() }),
  org: z.object({
    slug: z.string().nullable(),
    name: z.string(),
    initials: z.string(),
    color: z.string(),
  }),
  group: z
    .object({ name: z.string(), startsAt: z.string(), endsAt: z.string().nullable() })
    .nullable(),
  progress: z.object({ done: z.number().int(), total: z.number().int() }),
  certificateCode: z.string().nullable(),
});
export type MyCourse = z.infer<typeof myCourse>;

export const myCertificate = z.object({
  code: z.string(),
  courseTitle: z.string(),
  orgName: z.string(),
  orgInitials: z.string(),
  orgColor: z.string(),
  hours: z.number(),
  grade: z.string().nullable(),
  issuedIso: z.string(),
  expiresIso: z.string().nullable(),
  state: z.enum(["VALID", "EXPIRED", "REVOKED", "OBSERVED"]),
  shownOnProfile: z.boolean(),
});
export type MyCertificate = z.infer<typeof myCertificate>;

export const myProfileResponse = z.object({
  user: z.object({
    fullName: z.string(),
    firstName: z.string(),
    initials: z.string(),
    email: z.string(),
    phone: z.string().nullable(),
    documentType: documentType.nullable(),
    documentMasked: z.string().nullable(),
    dniVerified: z.boolean(),
    memberSinceIso: z.string(),
    publicSlug: z.string().nullable(),
    publicEnabled: z.boolean(),
  }),
  courses: z.array(myCourse),
  certificates: z.array(myCertificate),
  suggestions: z.array(publicCourseCard),
});
export type MyProfileResponse = z.infer<typeof myProfileResponse>;
