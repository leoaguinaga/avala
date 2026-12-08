"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { db } from "@/server/db";
import { checkRateLimit } from "@/server/rate-limit";

const schema = z.object({
  name: z.string().trim().min(2).max(80),
  organization: z.string().trim().min(2).max(120),
  kind: z.enum(["ins", "cer", "ist"]),
  phone: z.string().regex(/^9\d{8}$/),
  email: z.string().trim().toLowerCase().email().max(160),
  size: z.enum(["De 1 a 3", "De 4 a 10", "Más de 10"]),
  interests: z.array(z.enum(["pagos", "aula", "notas", "cert"])).max(4),
  /** Campo trampa: si viene lleno, es un bot. */
  website: z.string().max(0).optional(),
});

export type DemoRequestInput = z.input<typeof schema>;

export async function requestDemoAction(input: DemoRequestInput): Promise<{ ok: true } | { ok: false; error: string }> {
  const h = await headers();
  const ip = h.get("cf-connecting-ip") || h.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  if (!checkRateLimit(`demo:${ip}`, 5, 60 * 60_000).allowed) {
    return { ok: false, error: "Recibimos varias solicitudes seguidas. Inténtalo más tarde o escríbenos por WhatsApp." };
  }
  const parsed = schema.safeParse({ ...input, phone: String(input.phone ?? "").replace(/\D/g, "") });
  if (!parsed.success) return { ok: false, error: "Revisa los datos del formulario." };
  if (parsed.data.website) return { ok: true };
  const { website: _ignored, ...data } = parsed.data;
  try {
    await db.demoRequest.create({ data });
    return { ok: true };
  } catch {
    return { ok: false, error: "No pudimos guardar tu solicitud. Inténtalo de nuevo en un momento." };
  }
}
