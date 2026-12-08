/** Datos que necesita el objeto certificado. Se arma en el servidor (server/certificate-view.ts). */
export interface CertificateView {
  code: string;
  /** Número correlativo de la organización, ej. "000482". */
  number: string | null;
  kind: string; // "Certificado de aprobación"
  holderName: string;
  courseTitle: string;
  /** Línea descriptiva tras el título: fechas y modalidad. */
  courseDetail: string | null;
  hours: number | null;
  grade: string | null; // "18 / 20" o null si el alumno la oculta
  issued: string; // "14 nov 2026"
  place: string | null;
  verifyUrl: string; // "avala.pe/v/AVL-…" sin protocolo, tal como se imprime
  org: {
    name: string;
    subtitle: string | null;
    initials: string;
    color: string;
    logoUrl: string | null;
    city: string | null;
  };
  signers: { name: string; role: string; signatureUrl: string | null }[];
  /** SVG del QR generado en servidor (server/certificate-qr.ts). */
  qrSvg: string;
}

export type CertificatePart = "emisor" | "curso" | "nota" | "codigo";
