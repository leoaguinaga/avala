import { z } from "zod";

/** Código impreso en el certificado: AVL-XXXX-XXXX (se acepta con o sin guiones). */
export const certificateCode = z
  .string()
  .trim()
  .min(4)
  .max(40)
  .regex(/^[A-Za-z0-9-]+$/, "Código inválido");

export const certificateState = z.enum(["VALID", "EXPIRED", "REVOKED"]);

/** Certificado listo para dibujar (mismo objeto en la web, el PDF y el OG). */
export const certificateView = z.object({
  code: z.string(),
  number: z.string().nullable(),
  kind: z.string(),
  holderName: z.string(),
  courseTitle: z.string(),
  courseDetail: z.string().nullable(),
  hours: z.number().nullable(),
  grade: z.string().nullable(),
  issued: z.string(),
  place: z.string().nullable(),
  verifyUrl: z.string(),
  org: z.object({
    name: z.string(),
    subtitle: z.string().nullable(),
    initials: z.string(),
    color: z.string(),
    logoUrl: z.string().nullable(),
    city: z.string().nullable(),
  }),
  signers: z.array(
    z.object({ name: z.string(), role: z.string(), signatureUrl: z.string().nullable() }),
  ),
  qrSvg: z.string(),
});
export type CertificateView = z.infer<typeof certificateView>;

/** GET /api/v1/public/certificates/:code */
export const verificationResponse = z.object({
  id: z.string(),
  code: z.string(),
  state: certificateState,
  verifiedAtFormatted: z.string(),
  holderName: z.string(),
  holderFirstName: z.string(),
  documentMasked: z.string(),
  courseTitle: z.string(),
  hours: z.number(),
  grade: z.number().nullable(),
  issuedAtFormatted: z.string(),
  expiresAtFormatted: z.string().nullable(),
  revokedAtFormatted: z.string().nullable(),
  revokeReason: z.string().nullable(),
  profileSlug: z.string().nullable(),
  documentType: z.string(),
  certificate: certificateView,
  organization: z.object({
    name: z.string(),
    legalName: z.string(),
    slug: z.string().nullable(),
    ruc: z.string().nullable(),
    accentColor: z.string(),
    initials: z.string().nullable(),
    logoUrl: z.string().nullable(),
    contactEmail: z.string().nullable(),
    city: z.string().nullable(),
    tagline: z.string().nullable(),
  }),
});
export type VerificationResponse = z.infer<typeof verificationResponse>;
