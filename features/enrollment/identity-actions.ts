"use server";

import { headers } from "next/headers";
import { checkRateLimit } from "@/server/rate-limit";
import { lookupDni } from "@/server/services/identity.service";

export type DniLookupState =
  | { status: "found"; firstName: string; lastNames: string; fullName: string; simulated: boolean }
  | { status: "not_found" | "unavailable" | "invalid" | "limited" };

function clientIp(h: Headers): string {
  return (
    h.get("cf-connecting-ip")?.trim() ||
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    h.get("x-real-ip") ||
    "unknown"
  );
}

/**
 * Autocompleta nombre y apellidos desde el DNI en la matrícula.
 * Límite: 8 consultas por minuto y 40 por hora por conexión.
 */
export async function lookupDniAction(dni: string): Promise<DniLookupState> {
  const ip = clientIp(await headers());
  if (
    !checkRateLimit(`dni:m:${ip}`, 8, 60_000).allowed ||
    !checkRateLimit(`dni:h:${ip}`, 40, 60 * 60_000).allowed
  ) {
    return { status: "limited" };
  }
  const r = await lookupDni(dni);
  if (!r.ok) return { status: r.code };
  return {
    status: "found",
    firstName: r.identity.firstName,
    lastNames: [r.identity.firstLastName, r.identity.secondLastName].filter(Boolean).join(" "),
    fullName: r.identity.fullName,
    simulated: r.source === "simulado",
  };
}
