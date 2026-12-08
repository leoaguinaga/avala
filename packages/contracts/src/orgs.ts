import { z } from "zod";
import { publicCourseCard } from "./courses";

/** GET /api/v1/public/orgs/:org */
export const organizationPageResponse = z.object({
  org: z.object({
    slug: z.string(),
    name: z.string(),
    ruc: z.string().nullable(),
    tagline: z.string().nullable(),
    color: z.string(),
    initials: z.string(),
    logoUrl: z.string().nullable(),
    city: z.string().nullable(),
    phone: z.string().nullable(),
  }),
  courses: z.array(publicCourseCard),
  /** Firmantes del certificado (hasta dos), para la muestra de la página. */
  signers: z.array(z.object({ name: z.string(), role: z.string() })),
  stats: z.object({
    activeCourses: z.number().int(),
    certificatesIssued: z.number().int(),
    firstYear: z.number().int().nullable(),
  }),
});
export type OrganizationPageResponse = z.infer<typeof organizationPageResponse>;
