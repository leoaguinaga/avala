/**
 * Importar alumnos por CSV (Figma 07 · P6). Puro: lo usan el diálogo (vista previa al instante) y el
 * servidor (que vuelve a validar y agrega lo que solo sabe la BD, como «ya está en el curso»).
 *
 * Columnas reconocidas (en cualquier orden, sin importar mayúsculas ni tildes): nombre, dni, correo,
 * celular. Separador «,» o «;» (Excel en español guarda con «;»).
 */

export interface CsvStudent {
  /** Número de fila en el archivo (la cabecera es la 1). */
  row: number;
  name: string;
  dni: string;
  email: string;
  phone: string;
}

export type CsvRowResult =
  | { ok: true }
  | {
      ok: false;
      error: string;
    };

export interface CsvCheckedRow extends CsvStudent {
  result: CsvRowResult;
}

export interface CsvParse {
  rows: CsvStudent[];
  /** Columnas encontradas, en el orden del archivo («nombre, DNI, correo, celular»). */
  columns: string[];
  /** Error del archivo entero (sin cabecera reconocible, vacío…). */
  error: string | null;
}

export const CSV_MAX_ROWS = 500;
export const CSV_TEMPLATE =
  "nombre,dni,correo,celular\nAna Torres Vílchez,70129921,ana.torres@gmail.com,987654321\n";

const FIELD_ALIASES: Record<keyof Omit<CsvStudent, "row">, string[]> = {
  name: ["nombre", "nombres", "nombre completo", "alumno", "name"],
  dni: ["dni", "documento", "nro documento", "numero de documento", "doc"],
  email: ["correo", "email", "e-mail", "correo electronico", "mail"],
  phone: ["celular", "telefono", "whatsapp", "movil", "phone"],
};

const COLUMN_LABEL: Record<keyof Omit<CsvStudent, "row">, string> = {
  name: "nombre",
  dni: "DNI",
  email: "correo",
  phone: "celular",
};

function norm(s: string) {
  return s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim()
    .toLowerCase()
    .replace(/[_.]+/g, " ")
    .replace(/\s+/g, " ");
}

/** Divide una línea respetando comillas dobles ("Pérez, Ana"). */
function splitLine(line: string, sep: string): string[] {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (quoted) {
      if (ch === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cur += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map((c) => c.trim());
}

export function parseStudentsCsv(text: string): CsvParse {
  const lines = text
    .replace(/^﻿/, "")
    .split(/\r\n|\n|\r/)
    .map((l, i) => ({ l, n: i + 1 }))
    .filter(({ l }) => l.trim() !== "");
  if (lines.length === 0) return { rows: [], columns: [], error: "El archivo está vacío." };

  const head = lines[0].l;
  const sep = (head.match(/;/g)?.length ?? 0) > (head.match(/,/g)?.length ?? 0) ? ";" : ",";
  const headers = splitLine(head, sep).map(norm);
  const index: Partial<Record<keyof Omit<CsvStudent, "row">, number>> = {};
  headers.forEach((h, i) => {
    for (const [field, aliases] of Object.entries(FIELD_ALIASES) as [
      keyof typeof FIELD_ALIASES,
      string[],
    ][]) {
      if (index[field] === undefined && aliases.includes(h)) index[field] = i;
    }
  });
  if (index.name === undefined || index.email === undefined) {
    return {
      rows: [],
      columns: [],
      error: "No encontramos las columnas «nombre» y «correo». Usa la plantilla.",
    };
  }
  const columns = (Object.keys(index) as (keyof typeof COLUMN_LABEL)[])
    .sort((a, b) => index[a]! - index[b]!)
    .map((k) => COLUMN_LABEL[k]);

  const body = lines.slice(1);
  if (body.length === 0) return { rows: [], columns, error: "El archivo no tiene alumnos." };
  if (body.length > CSV_MAX_ROWS) {
    return {
      rows: [],
      columns,
      error: `Puedes importar hasta ${CSV_MAX_ROWS} alumnos por archivo.`,
    };
  }

  const at = (cells: string[], i: number | undefined) => (i === undefined ? "" : (cells[i] ?? ""));
  const rows = body.map(({ l, n }) => {
    const cells = splitLine(l, sep);
    return {
      row: n,
      name: at(cells, index.name).replace(/\s+/g, " "),
      dni: at(cells, index.dni).replace(/\s+/g, ""),
      email: at(cells, index.email).toLowerCase(),
      phone: at(cells, index.phone).replace(/[^\d+]/g, ""),
    };
  });
  return { rows, columns, error: null };
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Error de formato de una fila, o `null`. */
export function rowFormatError(r: CsvStudent): string | null {
  if (r.name.length < 3) return "Falta el nombre";
  if (!r.email) return "Falta el correo";
  if (!r.email.includes("@")) return "Correo sin @";
  if (!EMAIL_RE.test(r.email)) return "Correo no válido";
  if (r.dni && !/^\d{8}$/.test(r.dni) && !/^[A-Za-z0-9]{9,12}$/.test(r.dni)) {
    return "DNI de 8 dígitos (o CE)";
  }
  if (r.phone && !/^\+?\d{9,12}$/.test(r.phone)) return "Celular no válido";
  return null;
}

/**
 * Valida todas las filas: formato, y DNI o correo repetidos dentro del archivo o en el curso
 * (`taken`: correos y DNI de quienes ya están matriculados o invitados).
 */
export function checkStudents(
  rows: CsvStudent[],
  taken: { emails: Set<string>; dnis: Set<string> } = { emails: new Set(), dnis: new Set() },
): CsvCheckedRow[] {
  const seenEmail = new Set<string>();
  const seenDni = new Set<string>();
  return rows.map((r) => {
    const fmt = rowFormatError(r);
    let error = fmt;
    if (!error && r.dni && taken.dnis.has(r.dni)) error = "DNI repetido: ya está en el curso";
    if (!error && taken.emails.has(r.email)) error = "Correo repetido: ya está en el curso";
    if (!error && r.dni && seenDni.has(r.dni)) error = "DNI repetido en el archivo";
    if (!error && seenEmail.has(r.email)) error = "Correo repetido en el archivo";
    if (!fmt) {
      if (r.dni) seenDni.add(r.dni);
      seenEmail.add(r.email);
    }
    return { ...r, result: error ? { ok: false, error } : { ok: true } };
  });
}

/** CSV con las filas con error y su motivo, para corregirlas y subirlas de nuevo. */
export function errorsCsv(rows: CsvCheckedRow[]): string {
  const esc = (s: string) => (/[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const lines = rows
    .filter((r) => !r.result.ok)
    .map((r) =>
      [r.name, r.dni, r.email, r.phone, r.result.ok ? "" : r.result.error].map(esc).join(","),
    );
  return ["nombre,dni,correo,celular,error", ...lines].join("\n") + "\n";
}
