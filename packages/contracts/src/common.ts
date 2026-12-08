import { z } from "zod";

/** Slug de URL: minúsculas, números y guiones. */
export const slug = z
  .string()
  .trim()
  .toLowerCase()
  .min(1)
  .max(120)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug inválido");

export const orgBadge = z.object({
  slug: z.string(),
  name: z.string(),
  initials: z.string(),
  color: z.string(),
});
