/** Títulos que no son nombre: «Ing. Carlos Mendoza» → «Carlos». */
const TITLES = /^(ing|dr|dra|lic|mg|mgtr|cpc|prof|profa|sr|sra|srta|arq|abg)\.?$/i;

/** Primer nombre para saludar («Hola, Carlos.»), saltando títulos profesionales. */
export function firstNameOf(fullName: string | null | undefined, fallback = ""): string {
  const words = (fullName ?? "").trim().split(/\s+/).filter(Boolean);
  return words.find((w) => !TITLES.test(w)) ?? words[0] ?? fallback;
}
