import "server-only";
import QRCode from "qrcode";

/** QR real (SVG) hacia la URL pública de verificación. */
export async function certificateQrSvg(url: string): Promise<string> {
  return QRCode.toString(url, {
    type: "svg",
    margin: 0,
    errorCorrectionLevel: "M",
    color: { dark: "#16181d", light: "#00000000" },
  });
}

export function publicBaseUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || "https://avala.pe").replace(/\/$/, "");
}

/** "avala.pe/v/AVL-…" tal como se imprime en el certificado. */
export function printedVerifyUrl(code: string): string {
  return `${publicBaseUrl().replace(/^https?:\/\//, "")}/v/${code}`;
}
