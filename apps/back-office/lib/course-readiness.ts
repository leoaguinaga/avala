/**
 * «Para publicar» (Figma 07 · P3, P3i, P3c) y el «Faltan: …» de los borradores en Cursos (P2).
 * Puro: el servicio carga los conteos y esto decide qué falta.
 */

export interface ReadinessItem {
  key: "info" | "price" | "blocks" | "group" | "exam" | "signature";
  label: string;
  done: boolean;
  hint?: string;
  href?: string;
}

export interface ReadinessInput {
  slug: string;
  title: string;
  summary: string | null;
  pricePen: number | null;
  /** «módulo», «semana» o «unidad» (en minúscula). */
  blockNoun: string;
  resourceCount: number;
  assessmentCount: number;
  groupCount: number;
  hasExam: boolean;
  /** Firmantes del certificado con firma subida. */
  signedSigners: number;
}

export function courseReadiness(i: ReadinessInput): ReadinessItem[] {
  const base = `/panel/cursos/${i.slug}`;
  return [
    {
      key: "info",
      label: "Información básica",
      done: Boolean(i.title.trim() && i.summary?.trim()),
      hint: "falta la descripción",
      href: `${base}/informacion`,
    },
    {
      key: "price",
      label: "Precio y nota mínima",
      done: i.pricePen != null && i.assessmentCount > 0,
      hint: i.pricePen == null ? "falta el precio" : "agrega una evaluación",
      href: i.pricePen == null ? `${base}/informacion` : `${base}/evaluaciones`,
    },
    {
      key: "blocks",
      label: `Al menos un ${i.blockNoun}`,
      done: i.resourceCount > 0,
      hint: "agrega un recurso",
      href: `${base}/contenido`,
    },
    {
      key: "group",
      label: "Un grupo con fechas",
      done: i.groupCount > 0,
      hint: "crea la primera edición",
      href: `${base}/grupos/nueva`,
    },
    {
      key: "exam",
      label: "Examen final",
      done: i.hasExam,
      hint: "configúralo en Evaluaciones",
      href: `${base}/evaluaciones`,
    },
    {
      key: "signature",
      label: "Firma del certificado",
      done: i.signedSigners > 0,
      hint: "falta subirla",
      href: `${base}/certificado`,
    },
  ];
}

/** Lo que falta, como frase: «un grupo con fechas, el examen final y la firma del certificado». */
const MISSING_PHRASE: Record<ReadinessItem["key"], string> = {
  info: "la descripción",
  price: "el precio",
  blocks: "contenido",
  group: "un grupo con fechas",
  exam: "el examen final",
  signature: "la firma del certificado",
};

export function missingPhrase(items: ReadinessItem[]): string {
  const xs = items.filter((i) => !i.done).map((i) => MISSING_PHRASE[i.key]);
  if (xs.length === 0) return "";
  if (xs.length === 1) return xs[0];
  return `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`;
}
