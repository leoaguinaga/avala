import { ImageResponse } from "next/og";
import { getPublicProfileBySlug } from "@/server/services/public-profile.service";

export const runtime = "nodejs";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function PublicProfileOgImage({
  params,
}: {
  params: Promise<{ usuario: string }>;
}) {
  const { usuario } = await params;
  let profile = null;
  try {
    profile = await getPublicProfileBySlug(decodeURIComponent(usuario));
  } catch {
    profile = null;
  }

  const certCount = profile?.stats.validCertificatesCount ?? 0;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          backgroundColor: "#FBFAF8",
          color: "#1C1C1A",
          fontFamily: "sans-serif",
          padding: "64px 72px",
        }}
      >
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <span style={{ fontSize: 28, fontWeight: 600 }}>Avala</span>
          <div
            style={{
              backgroundColor: "#E7F6EE",
              color: "#0B6E44",
              padding: "10px 22px",
              borderRadius: 999,
              fontSize: 24,
              fontWeight: 600,
            }}
          >
            {certCount === 1
              ? "1 certificado verificado"
              : `${certCount} certificados verificados`}
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 32 }}>
          <div
            style={{
              width: 120,
              height: 120,
              borderRadius: 999,
              backgroundColor: "#F3F2EE",
              border: "2px solid #E7E5E0",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 42,
              fontWeight: 300,
            }}
          >
            {profile?.initials || "AV"}
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <span style={{ fontSize: 60, fontWeight: 300, lineHeight: 1.06 }}>
              {profile?.name || "Perfil de certificaciones"}
            </span>
            {profile?.headline && (
              <span style={{ fontSize: 30, color: "#7B7975" }}>
                {profile.headline}
              </span>
            )}
          </div>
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
            avala.pe/p/{profile?.slug || usuario}
          </span>
          <span style={{ fontSize: 22, color: "#7B7975" }}>
            Certificados emitidos y verificados con Avala
          </span>
        </div>
      </div>
    ),
    { ...size }
  );
}
