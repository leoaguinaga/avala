import { z } from "zod";

/** GET /api/v1/me — el Front-Office solo necesita saber si hay sesión y cómo saludar. */
export const meResponse = z.object({
  user: z
    .object({
      firstName: z.string(),
      initials: z.string(),
    })
    .nullable(),
});
export type MeResponse = z.infer<typeof meResponse>;
