import { z } from "zod";

/** POST /api/v1/public/demo-requests (formulario de /para-organizaciones). */
export const demoRequestBody = z.object({
  name: z.string().trim().min(2).max(80),
  organization: z.string().trim().min(2).max(120),
  kind: z.enum(["ins", "cer", "ist"]),
  phone: z
    .string()
    .transform((v) => v.replace(/\D/g, ""))
    .pipe(z.string().regex(/^9\d{8}$/, "Celular inválido")),
  email: z.string().trim().toLowerCase().email().max(160),
  size: z.enum(["De 1 a 3", "De 4 a 10", "Más de 10"]),
  interests: z.array(z.enum(["pagos", "aula", "notas", "cert"])).max(4),
  /** Campo trampa: si viene lleno, es un bot (se responde 201 sin guardar). */
  website: z.string().max(200).optional(),
});
export type DemoRequestBody = z.input<typeof demoRequestBody>;

export const demoRequestResponse = z.object({ ok: z.literal(true) });
export type DemoRequestResponse = z.infer<typeof demoRequestResponse>;
