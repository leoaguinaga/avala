import { z } from "zod";

/** POST /api/v1/public/identity/dni */
export const dniLookupBody = z.object({
  dni: z
    .string()
    .trim()
    .regex(/^\d{8}$/, "El DNI tiene 8 dígitos"),
});
export type DniLookupBody = z.infer<typeof dniLookupBody>;

export const dniLookupResponse = z.discriminatedUnion("status", [
  z.object({
    status: z.literal("found"),
    firstName: z.string(),
    lastNames: z.string(),
    fullName: z.string(),
    simulated: z.boolean(),
  }),
  z.object({ status: z.enum(["not_found", "unavailable", "invalid"]) }),
]);
export type DniLookupResponse = z.infer<typeof dniLookupResponse>;
