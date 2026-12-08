import { z } from "zod";

/** Usuario de /p/:usuario. */
export const profileSlug = z
  .string()
  .trim()
  .toLowerCase()
  .min(1)
  .max(60)
  .regex(/^[a-z0-9._-]+$/, "Usuario inválido");

export const profileCard = z.object({
  id: z.string(),
  code: z.string(),
  courseTitle: z.string(),
  hours: z.number(),
  grade: z.string().nullable(),
  issued: z.string(),
  until: z.string().nullable(),
  expired: z.boolean(),
  shown: z.boolean(),
  org: z.object({
    key: z.string(),
    name: z.string(),
    sub: z.string(),
    initials: z.string(),
    color: z.string(),
    slug: z.string().nullable(),
  }),
  signLine: z.string(),
  qrSvg: z.string(),
});

/** GET /api/v1/public/profiles/:usuario (vista anónima: isOwner siempre false). */
export const profilePageResponse = z.object({
  slug: z.string(),
  name: z.string(),
  initials: z.string(),
  headline: z.string().nullable(),
  city: z.string().nullable(),
  dniVerified: z.boolean(),
  indexable: z.boolean(),
  publicEnabled: z.boolean(),
  isOwner: z.boolean(),
  cards: z.array(profileCard),
  past: z.array(profileCard),
});
export type ProfilePageResponse = z.infer<typeof profilePageResponse>;
