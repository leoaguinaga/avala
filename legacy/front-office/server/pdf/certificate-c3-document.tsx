/* eslint-disable jsx-a11y/alt-text */
import React from "react";
import fs from "node:fs";
import path from "node:path";
import QRCode from "qrcode";
import {
  Document,
  Page,
  Text,
  View,
  StyleSheet,
  Font,
  Svg,
  Path,
  Circle,
  Image,
} from "@react-pdf/renderer";

function resolveFontsDir(): string {
  const candidates = [
    path.resolve(process.cwd(), "server/pdf/fonts"),
    path.resolve(process.cwd(), "front-office/server/pdf/fonts"),
  ];
  return candidates.find((dir) => fs.existsSync(dir)) ?? candidates[0];
}

let fontsRegistered = false;
function ensureFontsRegistered() {
  if (fontsRegistered) return;
  const fontsDir = resolveFontsDir();
  const hasGeist = fs.existsSync(path.join(fontsDir, "Geist-Regular.ttf"));
  if (hasGeist) {
    Font.register({
      family: "Geist",
      fonts: [
        { src: path.join(fontsDir, "Geist-Light.ttf"), fontWeight: 300 },
        { src: path.join(fontsDir, "Geist-Regular.ttf"), fontWeight: 400 },
        { src: path.join(fontsDir, "Geist-Medium.ttf"), fontWeight: 500 },
      ],
    });
    Font.register({
      family: "GeistMono",
      fonts: [
        { src: path.join(fontsDir, "GeistMono-Regular.ttf"), fontWeight: 400 },
        { src: path.join(fontsDir, "GeistMono-Medium.ttf"), fontWeight: 500 },
      ],
    });
  }
  fontsRegistered = true;
}

function getContrastFg(hex?: string | null): string {
  if (!hex) return "#FFFFFF";
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return "#FFFFFF";
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.65 ? "#1C1C1A" : "#FFFFFF";
}

function buildQrSvgPath(url: string): { size: number; pathData: string } {
  const qr = QRCode.create(url, { errorCorrectionLevel: "M" });
  const size = qr.modules.size;
  const data = qr.modules.data;
  const commands: string[] = [];

  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (data[row * size + col]) {
        commands.push(`M${col},${row}h1v1h-1z`);
      }
    }
  }

  return { size, pathData: commands.join("") };
}

export interface CertificateC3Signer {
  name: string;
  role: string;
  signatureImageSrc?: string | null;
}

export interface CertificateC3Props {
  code: string;
  studentName: string;
  courseTitle: string;
  hours: number;
  grade: number | null;
  issuedAtFormatted: string;
  place: string;
  isRevoked?: boolean;
  organization: {
    name: string;
    ruc: string | null;
    tagline: string | null;
    accentColor: string;
    initials: string;
  };
  signers: CertificateC3Signer[];
  verificationUrl?: string;
}

const styles = StyleSheet.create({
  page: {
    backgroundColor: "#FFFFFF",
    fontFamily: "Geist",
    position: "relative",
    width: "100%",
    height: "100%",
  },
  topBar: {
    height: 6,
    width: "100%",
  },
  microtextWrap: {
    position: "absolute",
    top: 20,
    left: 36,
    right: 36,
    height: 8,
    overflow: "hidden",
  },
  microtext: {
    fontFamily: "GeistMono",
    fontSize: 5,
    color: "#B3B0AA",
    letterSpacing: 0.4,
    maxLines: 1,
  },
  body: {
    position: "absolute",
    top: 39,
    left: 36,
    right: 36,
    bottom: 34,
    display: "flex",
    flexDirection: "column",
    justifyContent: "space-between",
  },
  header: {
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerLeft: {
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    gap: 10.5,
  },
  orgLogoBox: {
    width: 39,
    height: 39,
    borderRadius: 7,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  orgInitials: {
    fontSize: 10.5,
    fontWeight: 500,
  },
  orgTextGroup: {
    display: "flex",
    flexDirection: "column",
    gap: 1.5,
  },
  orgName: {
    fontSize: 16.5,
    fontWeight: 400,
    color: "#1C1C1A",
    letterSpacing: -0.16,
  },
  orgSub: {
    fontSize: 9,
    fontWeight: 400,
    color: "#7B7975",
    letterSpacing: 0.09,
  },
  certCodeBox: {
    display: "flex",
    flexDirection: "column",
    alignItems: "flex-end",
    gap: 1.5,
  },
  overline: {
    fontSize: 8.25,
    fontWeight: 500,
    color: "#7B7975",
    letterSpacing: 0.66,
    textTransform: "uppercase",
  },
  certCodeMono: {
    fontFamily: "GeistMono",
    fontSize: 10.5,
    fontWeight: 500,
    color: "#1C1C1A",
  },
  heroSection: {
    marginTop: 22,
    marginBottom: 16,
    display: "flex",
    flexDirection: "column",
  },
  studentName: {
    fontWeight: 300,
    color: "#1C1C1A",
    lineHeight: 1.06,
    letterSpacing: -1.35,
    marginTop: 10,
    marginBottom: 9,
  },
  statement: {
    fontSize: 13.5,
    fontWeight: 400,
    color: "#1C1C1A",
    lineHeight: 1.5,
    maxWidth: 540,
  },
  dataStrip: {
    display: "flex",
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: "#D3D0CA",
    borderBottomWidth: 1,
    borderBottomColor: "#D3D0CA",
    width: "100%",
  },
  dataColFirst: {
    flex: 1,
    paddingTop: 10.5,
    paddingBottom: 10.5,
    paddingRight: 12,
    display: "flex",
    flexDirection: "column",
    gap: 3,
  },
  dataCol: {
    flex: 1,
    borderLeftWidth: 1,
    borderLeftColor: "#D3D0CA",
    paddingTop: 10.5,
    paddingBottom: 10.5,
    paddingLeft: 12,
    paddingRight: 12,
    display: "flex",
    flexDirection: "column",
    gap: 3,
  },
  dataValueMono: {
    fontFamily: "GeistMono",
    fontSize: 10.5,
    fontWeight: 500,
    color: "#1C1C1A",
  },
  footer: {
    display: "flex",
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    marginTop: 18,
  },
  signaturesRow: {
    display: "flex",
    flexDirection: "row",
    gap: 30,
    alignItems: "flex-end",
  },
  signerBlock: {
    width: 158,
    display: "flex",
    flexDirection: "column",
    gap: 3,
  },
  signerMarkText: {
    fontSize: 22,
    fontWeight: 300,
    color: "#3F3E3B",
    letterSpacing: -0.45,
    lineHeight: 1.12,
  },
  signerMarkImage: {
    height: 28,
    maxWidth: 140,
    objectFit: "contain",
  },
  signerRule: {
    height: 1,
    width: 158,
    backgroundColor: "#1C1C1A",
  },
  signerName: {
    fontSize: 10.5,
    fontWeight: 500,
    color: "#1C1C1A",
  },
  signerRole: {
    fontSize: 9,
    fontWeight: 400,
    color: "#7B7975",
    letterSpacing: 0.09,
  },
  verifyPanel: {
    backgroundColor: "#F3F2EE",
    borderRadius: 9,
    padding: 12,
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  qrBox: {
    width: 63,
    height: 63,
    backgroundColor: "#FFFFFF",
    borderWidth: 1.2,
    borderColor: "#1C1C1A",
    padding: 4,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
  },
  verifyTexts: {
    display: "flex",
    flexDirection: "column",
    gap: 3,
  },
  verifyTitle: {
    fontSize: 10.5,
    fontWeight: 500,
    color: "#1C1C1A",
  },
  verifyUrl: {
    fontFamily: "GeistMono",
    fontSize: 9,
    fontWeight: 400,
    color: "#3F3E3B",
  },
  avalaRow: {
    display: "flex",
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 1,
  },
  avalaCaption: {
    fontSize: 9,
    fontWeight: 400,
    color: "#7B7975",
  },
  revokedOverlay: {
    position: "absolute",
    top: 230,
    left: 140,
    right: 140,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    transform: "rotate(-22deg)",
  },
  revokedText: {
    fontSize: 78,
    fontWeight: 500,
    color: "#B42828",
    opacity: 0.16,
    letterSpacing: 10,
    borderWidth: 4,
    borderColor: "#B42828",
    paddingHorizontal: 22,
    paddingVertical: 8,
    borderRadius: 10,
  },
});

export function CertificateC3Document({
  code,
  studentName,
  courseTitle,
  hours,
  grade,
  issuedAtFormatted,
  place,
  isRevoked = false,
  organization,
  signers,
  verificationUrl,
}: CertificateC3Props) {
  ensureFontsRegistered();

  const targetUrl = verificationUrl || `https://avala.pe/v/${code}`;
  const qrSvg = buildQrSvgPath(targetUrl);
  const accent = organization.accentColor || "#2A2A28";
  const accentFg = getContrastFg(accent);

  const microUnit = `${code} · ${studentName.toUpperCase()} · ${organization.name.toUpperCase()} · VERIFICA EN AVALA.PE · `;
  const microLine = `${microUnit}${microUnit}${microUnit}`.slice(0, 210);

  // Ajuste proporcional para nombres largos (ej. "María de los Ángeles Ñiquén Santisteban")
  const nameFontSize =
    studentName.length > 34
      ? 33
      : studentName.length > 26
        ? 40
        : 48;

  const orgSubtitleParts = [
    organization.tagline?.split("·")[0]?.trim() || "Institución certificadora",
    organization.ruc ? `RUC ${organization.ruc}` : null,
  ].filter(Boolean);

  const activeSigners =
    signers.length > 0
      ? signers.slice(0, 2)
      : [{ name: organization.name, role: "Dirección académica" }];

  return (
    <Document title={`Certificado ${code} — ${studentName}`}>
      <Page size="A4" orientation="landscape" style={styles.page}>
        <View style={[styles.topBar, { backgroundColor: accent }]} />

        <View style={styles.microtextWrap}>
          <Text style={styles.microtext}>{microLine}</Text>
        </View>

        <View style={styles.body}>
          {/* Membrete */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={[styles.orgLogoBox, { backgroundColor: accent }]}>
                <Text style={[styles.orgInitials, { color: accentFg }]}>
                  {organization.initials}
                </Text>
              </View>
              <View style={styles.orgTextGroup}>
                <Text style={styles.orgName}>{organization.name}</Text>
                <Text style={styles.orgSub}>
                  {orgSubtitleParts.join(" · ")}
                </Text>
              </View>
            </View>

            <View style={styles.certCodeBox}>
              <Text style={styles.overline}>N.° DE CERTIFICADO</Text>
              <Text style={styles.certCodeMono}>{code}</Text>
            </View>
          </View>

          {/* Cuerpo central */}
          <View style={styles.heroSection}>
            <Text style={styles.overline}>CERTIFICADO DE APROBACIÓN</Text>
            <Text style={[styles.studentName, { fontSize: nameFontSize }]}>
              {studentName}
            </Text>
            <Text style={styles.statement}>
              aprobó el curso «{courseTitle}», cumpliendo el 100 % de las lecciones, las evaluaciones de módulo y el examen final.
            </Text>
          </View>

          {/* Tira de 4 datos + pie */}
          <View>
            <View style={styles.dataStrip}>
              <View style={styles.dataColFirst}>
                <Text style={styles.overline}>HORAS</Text>
                <Text style={styles.dataValueMono}>{hours}</Text>
              </View>
              <View style={styles.dataCol}>
                <Text style={styles.overline}>NOTA FINAL</Text>
                <Text style={styles.dataValueMono}>
                  {grade !== null ? `${grade} / 20` : "Aprobado"}
                </Text>
              </View>
              <View style={styles.dataCol}>
                <Text style={styles.overline}>EMITIDO</Text>
                <Text style={styles.dataValueMono}>{issuedAtFormatted}</Text>
              </View>
              <View style={styles.dataCol}>
                <Text style={styles.overline}>LUGAR</Text>
                <Text style={styles.dataValueMono}>{place || "Perú"}</Text>
              </View>
            </View>

            <View style={styles.footer}>
              {/* Firmas */}
              <View style={styles.signaturesRow}>
                {activeSigners.map((signer, index) => {
                  const shortMark = signer.name
                    .replace(/^(Ing\.|CPC|Mg\.|Dr\.|Lic\.)\s+/i, "")
                    .split(/\s+/)
                    .slice(0, 2)
                    .join(" ");

                  return (
                    <View key={`${signer.name}-${index}`} style={styles.signerBlock}>
                      {signer.signatureImageSrc ? (
                        <Image
                          src={signer.signatureImageSrc}
                          style={styles.signerMarkImage}
                        />
                      ) : (
                        <Text style={styles.signerMarkText}>{shortMark}</Text>
                      )}
                      <View style={styles.signerRule} />
                      <Text style={styles.signerName}>{signer.name}</Text>
                      <Text style={styles.signerRole}>{signer.role}</Text>
                    </View>
                  );
                })}
              </View>

              {/* Panel QR SVG */}
              <View style={styles.verifyPanel}>
                <View style={styles.qrBox}>
                  <Svg
                    width={53}
                    height={53}
                    viewBox={`0 0 ${qrSvg.size} ${qrSvg.size}`}
                  >
                    <Path d={qrSvg.pathData} fill="#1C1C1A" />
                  </Svg>
                </View>

                <View style={styles.verifyTexts}>
                  <Text style={styles.verifyTitle}>Verifica este certificado</Text>
                  <Text style={styles.verifyUrl}>avala.pe/v/{code}</Text>
                  <View style={styles.avalaRow}>
                    <Svg width={11} height={11} viewBox="0 0 28 28">
                      <Circle cx={14} cy={14} r={14} fill="#2A2A28" />
                      <Circle
                        cx={14}
                        cy={14}
                        r={9.5}
                        stroke="#FFFFFF"
                        strokeWidth={1}
                        strokeOpacity={0.55}
                        fill="none"
                      />
                      <Path
                        d="M9 14L12.3 17.3L19 10.5"
                        stroke="#FFFFFF"
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        fill="none"
                      />
                    </Svg>
                    <Text style={styles.avalaCaption}>
                      Emitido y custodiado por Avala
                    </Text>
                  </View>
                </View>
              </View>
            </View>
          </View>
        </View>

        {isRevoked && (
          <View style={styles.revokedOverlay}>
            <Text style={styles.revokedText}>REVOCADO</Text>
          </View>
        )}
      </Page>
    </Document>
  );
}
