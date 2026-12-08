import { ImageResponse } from "next/og";
import { getVerificationByCode } from "@/server/services/verification.service";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function VerificationOgImage({
  params,
}: {
  params: Promise<{ codigo: string }>;
}) {
  const { codigo } = await params;
  const decoded = decodeURIComponent(codigo);

  let cert = null;
  try {
    cert = await getVerificationByCode(decoded);
  } catch {
    cert = null;
  }

  const accent = cert?.organization.accentColor || "#2A2A28";
  const statusText =
    cert?.state === "VALID"
      ? "Válido"
      : cert?.state === "EXPIRED"
        ? "Vencido"
        : cert?.state === "REVOKED"
          ? "Revocado"
          : "No encontrado";

  const statusBg =
    cert?.state === "VALID"
      ? "#E7F6EE"
      : cert?.state === "REVOKED"
        ? "#FDECEC"
        : "#F3F2EE";

  const statusFg =
    cert?.state === "VALID"
      ? "#0B6E44"
      : cert?.state === "REVOKED"
        ? "#921F1F"
        : "#7B7975";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          backgroundColor: "#FBFAF8",
          color: "#1C1C1A",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        <div
          style={{
            width: "100%",
            height: 16,
            backgroundColor: accent,
          }}
        />
        <div
          style={{
            flex: 1,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            padding: "56px 72px",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                style={{
                  width: 36,
                  height: 36,
                  borderRadius: 9,
                  backgroundColor: accent,
                }}
              />
              <span style={{ fontSize: 28, fontWeight: 600 }}>
                {cert ? cert.organization.name : "Avala"}
              </span>
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                backgroundColor: statusBg,
                color: statusFg,
                padding: "10px 22px",
                borderRadius: 999,
                fontSize: 24,
                fontWeight: 600,
              }}
            >
              <span>{statusText}</span>
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <span style={{ fontSize: 22, color: "#7B7975", letterSpacing: 2 }}>
              VERIFICACIÓN DE CERTIFICADO
            </span>
            <span style={{ fontSize: 64, fontWeight: 300, lineHeight: 1.08 }}>
              {cert ? cert.holderName : "Código no encontrado"}
            </span>
            <span style={{ fontSize: 32, color: "#5F5D59" }}>
              {cert
                ? cert.courseTitle
                : `Consulta el código ${decoded} en avala.pe/v`}
            </span>
          </div>

          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              borderTop: "2px solid #E7E5E0",
              paddingTop: 28,
            }}
          >
            <span style={{ fontSize: 24, fontFamily: "monospace", color: "#1C1C1A" }}>
              {cert ? cert.code : decoded}
            </span>
            <span style={{ fontSize: 24, color: "#7B7975" }}>
              Verificado en avala.pe
            </span>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
