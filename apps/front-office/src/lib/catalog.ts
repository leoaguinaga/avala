import type { PublicCourseCard } from "@avala/contracts";

/** Minúsculas y sin tildes, para buscar «calculo» y encontrar «Cálculo». */
export const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

const MES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "set", "oct", "nov", "dic"];

/** «Inicia el 12 ene» en hora de Lima, o «Empiezas cuando quieras» si no hay fecha. */
export function fmtStart(iso: string | null): string {
  if (!iso) return "Empiezas cuando quieras";
  const p = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Lima",
    month: "numeric",
    day: "numeric",
  }).formatToParts(new Date(iso));
  const day = p.find((x) => x.type === "day")?.value;
  const m = Number(p.find((x) => x.type === "month")?.value) - 1;
  return `Inicia el ${day} ${MES[m]}`;
}

export function formatPen(n: number | null): string {
  if (n == null) return "Gratis";
  return `S/ ${Number.isInteger(n) ? n : n.toFixed(2)}`;
}

/** «S/ 180» o, con decimales, «S/ 180.00»; los cursos sin precio son «Gratis». */
export function formatPrice(n: number | null, decimals = false) {
  if (n === null || n <= 0) return "Gratis";
  return `S/ ${n.toLocaleString("es-PE", { minimumFractionDigits: decimals ? 2 : 0, maximumFractionDigits: 2 })}`;
}

/** Corta el texto alrededor de la coincidencia para resaltarla con <mark>. */
export function splitMatch(text: string, q: string): [string, string, string] | null {
  if (!q) return null;
  const i = fold(text).indexOf(fold(q));
  if (i < 0) return null;
  return [text.slice(0, i), text.slice(i, i + q.length), text.slice(i + q.length)];
}

export type Mod = "live" | "self" | "site";
export const MOD_LABEL: Record<Mod, string> = {
  live: "Virtual en vivo",
  self: "A tu ritmo",
  site: "Presencial",
};
export function modOf(modality: string): Mod {
  if (/presencial/i.test(modality)) return "site";
  if (/as[ií]ncron|a tu ritmo|grabad|video/i.test(modality)) return "self";
  return "live";
}

export const byStart = (a: PublicCourseCard, b: PublicCourseCard) =>
  (a.nextStart ?? "9") < (b.nextStart ?? "9") ? -1 : 1;

/** Quita la razón social («SAC», «EIRL»…) para titulares como «Cursos de Altura Segura». */
export const shortOrgName = (name: string) =>
  name.replace(/\s+(SAC|S\.A\.C\.|EIRL|SRL|S\.A\.)$/i, "");
