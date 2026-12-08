/**
 * Alfabeto Crockford base32 excluyendo caracteres ambiguos (0, O, 1, I).
 * Total: 30 caracteres legibles para códigos impresos y dictados por teléfono.
 */
export const CROCKFORD_ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ";

export type DerivedCertificateState = "VALID" | "EXPIRED" | "REVOKED";

function randomChars(length: number): string {
  const bytes = new Uint8Array(length);
  globalThis.crypto.getRandomValues(bytes);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += CROCKFORD_ALPHABET[bytes[i] % CROCKFORD_ALPHABET.length];
  }
  return out;
}

/**
 * Genera un código público de alta legibilidad y entropía con formato "AVL-XXXX-XXXX".
 * Usa caracteres Crockford base32 sin 0/O/1/I.
 */
export function generateAvalaCode(): string {
  return `AVL-${randomChars(4)}-${randomChars(4)}`;
}

/**
 * Normaliza un código ingresado por el usuario:
 * - Acepta minúsculas, espacios y con/sin guiones.
 * - Convierte `avl7q4k2m9x` -> `AVL-7Q4K-2M9X`.
 * - Mantiene soporte para formatos con guiones (`AVL-2026-00418`, `CFX-2025-9831`).
 */
export function normalizeCertificateCode(raw: string): string {
  const cleaned = raw
    .trim()
    .toUpperCase()
    .replace(/[–—]/g, "-")
    .replace(/\s+/g, "");

  if (!cleaned) return "";

  const compact = cleaned.replace(/-/g, "");

  // Formato estándar v2 sin guiones: AVL + 8 chars -> AVL-XXXX-XXXX
  if (/^AVL[A-Z0-9]{8}$/.test(compact)) {
    return `AVL-${compact.slice(3, 7)}-${compact.slice(7, 11)}`;
  }

  // Formato demo/año sin guiones: AVL + 4 dígitos + 5 dígitos -> AVL-YYYY-NNNNN
  if (/^AVL\d{4}[A-Z0-9]{4,6}$/.test(compact)) {
    return `AVL-${compact.slice(3, 7)}-${compact.slice(7)}`;
  }

  // Formato legacy Certifox sin guiones: CFX + 4 dígitos + alfanumérico
  if (/^CFX\d{4}[A-Z0-9]{4,6}$/.test(compact)) {
    return `CFX-${compact.slice(3, 7)}-${compact.slice(7)}`;
  }

  return cleaned;
}

/**
 * Deriva el estado público del certificado sin almacenarlo redundante:
 * revokedAt / REVOKED -> REVOKED; si no, expiresAt < now -> EXPIRED; si no -> VALID.
 */
export function deriveCertificateState(
  cert: {
    revokedAt?: Date | string | null;
    status?: string | null;
    expiresAt?: Date | string | null;
  },
  now = new Date()
): DerivedCertificateState {
  if (cert.revokedAt || cert.status === "REVOKED") {
    return "REVOKED";
  }

  if (cert.expiresAt) {
    const exp =
      cert.expiresAt instanceof Date ? cert.expiresAt : new Date(cert.expiresAt);
    if (!Number.isNaN(exp.getTime()) && exp.getTime() < now.getTime()) {
      return "EXPIRED";
    }
  }

  return "VALID";
}
