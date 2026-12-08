/**
 * Certificado de EJEMPLO para ilustraciones (ayuda de /v, landing). Personas y organización son
 * ficticias; siempre se dibuja como decorativo. Se genera en el build: no necesita la API.
 */
import type { CertificateView } from "@avala/contracts";
import QRCode from "qrcode";

export async function qrSvg(url: string): Promise<string> {
  return QRCode.toString(url, {
    type: "svg",
    margin: 0,
    errorCorrectionLevel: "M",
    color: { dark: "#16181d", light: "#00000000" },
  });
}

export async function exampleCertificate(site: URL | undefined): Promise<CertificateView> {
  const code = "AVL-7Q4K-2M9X";
  const origin = (site?.origin ?? "https://avala.pe").replace(/\/$/, "");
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
    verifyUrl: `${origin.replace(/^https?:\/\//, "")}/v/${code}`,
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
    qrSvg: await qrSvg(`${origin}/v/${code}`),
  };
}
