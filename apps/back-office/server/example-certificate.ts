import "server-only";
import type { CertificateView } from "@/components/avala/certificate/types";
import { certificateQrSvg, printedVerifyUrl, publicBaseUrl } from "@/server/certificate-qr";

/**
 * Certificado de EJEMPLO para ilustraciones (landing, ayuda de verificación).
 * Personas y organización son ficticias; se marca siempre como decorativo.
 */
export async function exampleCertificate(): Promise<CertificateView> {
  const code = "AVL-7Q4K-2M9X";
  return {
    code,
    number: "000482",
    kind: "Certificado de aprobación",
    holderName: "Rosa Quispe Huamán",
    courseTitle: "Trabajo seguro en altura",
    courseDetail:
      "dictado del 6 al 31 de octubre de 2026 en modalidad virtual con sesiones en vivo.",
    hours: 24,
    grade: "18 / 20",
    issued: "14 nov 2026",
    place: "Chiclayo",
    verifyUrl: printedVerifyUrl(code),
    org: {
      name: "Altura Segura SAC",
      subtitle: "Certificadora en seguridad industrial · RUC 20601234567",
      initials: "AS",
      color: "#c2410c",
      logoUrl: null,
      city: "Chiclayo, Perú",
    },
    signers: [
      { name: "Carlos Díaz Mego", role: "Gerente general", signatureUrl: null },
      { name: "Ing. Milagros Puicón", role: "Docente del curso", signatureUrl: null },
    ],
    qrSvg: await certificateQrSvg(`${publicBaseUrl()}/v/${code}`),
  };
}
