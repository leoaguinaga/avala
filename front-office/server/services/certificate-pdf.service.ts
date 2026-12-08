import "server-only";
import React from "react";
import { renderToBuffer } from "@react-pdf/renderer";
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { db } from "@/server/db";
import { env } from "@/lib/env";
import {
  deriveCertificateState,
  normalizeCertificateCode,
} from "@/lib/certificate-code";
import { formatShortDateEs } from "@/server/services/verification.service";
import {
  CertificateC3Document,
  CertificateC3Props,
} from "@/server/pdf/certificate-c3-document";

function getR2Client(): S3Client | null {
  if (!env.R2_ACCOUNT_ID || !env.R2_ACCESS_KEY_ID || !env.R2_SECRET_ACCESS_KEY) {
    return null;
  }
  return new S3Client({
    region: "auto",
    endpoint: `https://${env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: env.R2_ACCESS_KEY_ID,
      secretAccessKey: env.R2_SECRET_ACCESS_KEY,
    },
  });
}

export async function renderCertificatePdfBuffer(
  props: CertificateC3Props
): Promise<Uint8Array> {
  const buffer = await renderToBuffer(
    React.createElement(CertificateC3Document, props) as Parameters<
      typeof renderToBuffer
    >[0]
  );
  return new Uint8Array(buffer);
}

export async function loadCertificateC3PropsByCode(
  rawCode: string
): Promise<{ id: string; code: string; pdfKey: string | null; props: CertificateC3Props } | null> {
  const normalized = normalizeCertificateCode(rawCode);
  const upperRaw = rawCode.trim().toUpperCase();

  const cert = await db.certificate.findFirst({
    where: {
      OR: [
        ...(normalized ? [{ code: normalized }] : []),
        ...(upperRaw && upperRaw !== normalized ? [{ code: upperRaw }] : []),
      ],
    },
    include: {
      enrollment: {
        include: {
          user: true,
          course: {
            include: {
              instructor: true,
              organization: {
                include: {
                  signers: { orderBy: { order: "asc" }, take: 2 },
                },
              },
            },
          },
          submissions: {
            where: { status: "APPROVED" },
            orderBy: { submittedAt: "desc" },
            take: 1,
          },
        },
      },
    },
  });

  if (!cert) return null;

  const state = deriveCertificateState(cert);
  const student = cert.enrollment.user;
  const course = cert.enrollment.course;
  const org = course.organization;

  const orgName =
    org?.name ||
    student.institution ||
    course.instructor.institution ||
    "Avala";

  const initials =
    org?.initials ||
    orgName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() ?? "")
      .join("");

  const gradeValue =
    cert.grade !== null && cert.grade !== undefined
      ? Number(cert.grade)
      : (cert.enrollment.submissions?.[0]?.score ?? null);

  const signers =
    org?.signers && org.signers.length > 0
      ? org.signers.map((s) => ({
          name: s.name,
          role: s.role,
          signatureImageSrc: s.signatureKey
            ? `${env.NEXT_PUBLIC_MEDIA_URL.replace(/\/$/, "")}/${s.signatureKey}`
            : null,
        }))
      : [
          {
            name: course.instructor.name,
            role: "Docente del curso",
          },
          {
            name: "Dirección Académica",
            role: orgName,
          },
        ];

  const appOrigin = (
    process.env.NEXT_PUBLIC_APP_URL || "https://avala.pe"
  ).replace(/\/$/, "");

  const props: CertificateC3Props = {
    code: cert.code,
    studentName: student.name,
    courseTitle: course.title,
    hours: cert.hours > 0 ? cert.hours : course.hours,
    grade: gradeValue,
    issuedAtFormatted: formatShortDateEs(cert.issuedAt),
    place: cert.place || org?.city || "Perú",
    isRevoked: state === "REVOKED",
    organization: {
      name: orgName,
      ruc: org?.ruc ?? null,
      tagline: org?.tagline ?? null,
      accentColor: org?.accentColor || "#2A2A28",
      initials,
    },
    signers,
    verificationUrl: `${appOrigin}/v/${cert.code}`,
  };

  return {
    id: cert.id,
    code: cert.code,
    pdfKey: cert.pdfKey,
    props,
  };
}

/**
 * Obtiene o genera el PDF del certificado C3.
 * - Si R2 está configurado y existe `pdfKey`, devuelve enlace firmado (o buffer si `forceBuffer = true`).
 * - Si no existe `pdfKey`, renderiza el PDF, lo sube a `certificates/{code}.pdf` en R2 y actualiza `pdfKey`.
 * - Listo para invocarse desde el worker pg-boss en Fase C.
 */
export async function getOrGenerateCertificatePdf(
  rawCode: string,
  options: { forceBuffer?: boolean } = {}
): Promise<
  | { type: "buffer"; code: string; buffer: Uint8Array }
  | { type: "redirect"; code: string; signedUrl: string }
  | null
> {
  const loaded = await loadCertificateC3PropsByCode(rawCode);
  if (!loaded) return null;

  const r2 = getR2Client();
  const bucket = env.R2_BUCKET || "certifox-media";
  const targetKey = `certificates/${loaded.code}.pdf`;

  if (r2 && loaded.pdfKey && !options.forceBuffer) {
    const signedUrl = await getSignedUrl(
      r2,
      new GetObjectCommand({ Bucket: bucket, Key: loaded.pdfKey }),
      { expiresIn: 300 }
    );
    return { type: "redirect", code: loaded.code, signedUrl };
  }

  const buffer = await renderCertificatePdfBuffer(loaded.props);

  if (r2) {
    try {
      await r2.send(
        new PutObjectCommand({
          Bucket: bucket,
          Key: targetKey,
          Body: buffer,
          ContentType: "application/pdf",
        })
      );
      await db.certificate.update({
        where: { id: loaded.id },
        data: { pdfKey: targetKey },
      });

      if (!options.forceBuffer) {
        const signedUrl = await getSignedUrl(
          r2,
          new GetObjectCommand({ Bucket: bucket, Key: targetKey }),
          { expiresIn: 300 }
        );
        return { type: "redirect", code: loaded.code, signedUrl };
      }
    } catch (err) {
      console.error("Advertencia R2 al guardar PDF:", err);
    }
  }

  return { type: "buffer", code: loaded.code, buffer };
}

export async function invalidateCertificatePdfCache(code: string): Promise<void> {
  const normalized = normalizeCertificateCode(code);
  await db.certificate.updateMany({
    where: { code: normalized },
    data: { pdfKey: null },
  });
}
