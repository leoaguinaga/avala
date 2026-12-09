import "server-only";
import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { randomUUID } from "node:crypto";
import { env } from "@/lib/env";
import { appOrigin } from "@/lib/app-url";

export const ALLOWED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

export type AllowedMimeType = (typeof ALLOWED_MIME_TYPES)[number];

export const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB (AC-20)

/**
 * Dos buckets:
 * - público (`R2_BUCKET`, servido por NEXT_PUBLIC_MEDIA_URL): lo que se muestra a cualquiera.
 * - privado (`R2_PRIVATE_BUCKET`, sin dominio público): datos personales o que valen como
 *   firma. En la BD se guarda la clave, nunca una URL; se lee con URL firmada de corta duración.
 */
const FOLDERS = {
  cover: { folder: "covers", visibility: "public" },
  avatar: { folder: "avatars", visibility: "public" },
  logo: { folder: "logos", visibility: "public" },
  receipt: { folder: "receipts", visibility: "private" },
  signature: { folder: "signatures", visibility: "private" },
  support: { folder: "support", visibility: "private" },
} as const;

export type UploadType = keyof typeof FOLDERS;
export const UPLOAD_TYPES = Object.keys(FOLDERS) as UploadType[];

/** Carpeta privada que solo escribe el servidor (PDF generados). */
const SERVER_PRIVATE_FOLDERS = ["certificates"] as const;

export interface PresignedUploadRequest {
  type: UploadType;
  mimeType: string;
  sizeBytes: number;
}

export interface PresignedUploadResponse {
  uploadUrl: string;
  fileKey: string;
  /** URL para mostrarlo; null en lo privado: se lee con `privateMediaUrl(fileKey)`. */
  publicUrl: string | null;
  expiresInSeconds: number;
}

/** Lectura firmada de un archivo privado: 1 h, lo justo para revisar la página abierta. */
export const PRIVATE_READ_SECONDS = 60 * 60;

function getExtensionFromMime(mimeType: string): string {
  switch (mimeType) {
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    default:
      throw new Error(`Tipo de archivo no permitido: ${mimeType}`);
  }
}

/** ¿`key` es una clave que generó el servidor para ese tipo? (`receipts/{uuid}.png`…) */
export function isUploadKey(type: UploadType, key: string): boolean {
  return new RegExp(`^${FOLDERS[type].folder}/[0-9a-f-]{36}\\.(png|jpg|webp)$`).test(key);
}

function isPrivateKey(key: string): boolean {
  const folder = key.split("/")[0] ?? "";
  return (
    (SERVER_PRIVATE_FOLDERS as readonly string[]).includes(folder) ||
    Object.values(FOLDERS).some((f) => f.visibility === "private" && f.folder === folder)
  );
}

function bucketFor(key: string): string {
  return isPrivateKey(key) ? env.R2_PRIVATE_BUCKET : env.R2_BUCKET;
}

/**
 * Valida los parámetros del archivo antes de generar la subida a Cloudflare R2 (AC-20).
 */
export function validateUploadParams(request: PresignedUploadRequest): void {
  if (!UPLOAD_TYPES.includes(request.type)) {
    throw new Error(`Tipo de subida no válido '${String(request.type)}'.`);
  }

  if (!ALLOWED_MIME_TYPES.includes(request.mimeType as AllowedMimeType)) {
    throw new Error(
      `Tipo MIME inválido '${request.mimeType}'. Solo se admiten formatos JPEG, PNG y WEBP.`,
    );
  }

  if (request.sizeBytes <= 0) {
    throw new Error("El archivo no puede estar vacío.");
  }

  if (request.sizeBytes > MAX_FILE_SIZE_BYTES) {
    throw new Error(
      `El archivo excede el tamaño máximo permitido de 2 MB (recibido: ${(request.sizeBytes / 1024 / 1024).toFixed(2)} MB).`,
    );
  }
}

/**
 * Cliente S3 configurado para Cloudflare R2.
 */
export function getR2Client(): S3Client | null {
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

/** Almacenamiento local de desarrollo (sin R2): /api/upload/local guarda y sirve desde .uploads/. */
function localUrl(fileKey: string): string {
  return `${appOrigin()}/api/upload/local?key=${encodeURIComponent(fileKey)}`;
}

function publicMediaBase(): string {
  return env.NEXT_PUBLIC_MEDIA_URL.replace(/\/$/, "");
}

/**
 * Genera una URL prefirmada segura para subir archivos directamente a R2 (AC-20).
 * El nombre del archivo es generado criptográficamente en el servidor para evitar colisiones y path traversal.
 */
export async function generatePresignedUploadUrl(
  request: PresignedUploadRequest,
): Promise<PresignedUploadResponse> {
  validateUploadParams(request);

  const { folder, visibility } = FOLDERS[request.type];
  const ext = getExtensionFromMime(request.mimeType);
  const fileKey = `${folder}/${randomUUID()}.${ext}`;
  const expiresInSeconds = 300; // 5 minutos

  const r2Client = getR2Client();

  if (r2Client) {
    const command = new PutObjectCommand({
      Bucket: bucketFor(fileKey),
      Key: fileKey,
      ContentType: request.mimeType,
      ContentLength: request.sizeBytes,
    });

    const uploadUrl = await getSignedUrl(r2Client, command, {
      expiresIn: expiresInSeconds,
    });

    return {
      uploadUrl,
      fileKey,
      publicUrl: visibility === "public" ? `${publicMediaBase()}/${fileKey}` : null,
      expiresInSeconds,
    };
  }

  // Sin R2 solo se admite el modo local de desarrollo: en producción la subida se perdería.
  if (process.env.NODE_ENV === "production") {
    throw new Error("La subida de archivos no está disponible en este momento.");
  }

  // Modo local: URL absoluta al propio Back-Office, porque quien sube puede ser el navegador
  // en el Front-Office (otro origen).
  const uploadUrl = localUrl(fileKey);
  const publicUrl =
    visibility === "private"
      ? null
      : folder === "logos"
        ? uploadUrl
        : `/images/${folder === "covers" ? "courses/course-default.svg" : "avatars/default.svg"}`;

  return { uploadUrl, fileKey, publicUrl, expiresInSeconds };
}

/** URL pública de un archivo del bucket público por su clave (R2 o, en desarrollo, local). */
export function mediaUrlForKey(fileKey: string): string {
  if (isPrivateKey(fileKey)) throw new Error("Archivo privado: usa privateMediaUrl.");
  return getR2Client() ? `${publicMediaBase()}/${fileKey}` : localUrl(fileKey);
}

/**
 * URL firmada de lectura de un archivo privado. Solo se llama después de comprobar que quien
 * pide la página puede ver ese archivo (la URL no vuelve a pedir sesión).
 */
export async function privateMediaUrl(
  fileKey: string,
  expiresIn: number = PRIVATE_READ_SECONDS,
): Promise<string> {
  if (!isPrivateKey(fileKey)) throw new Error("No es un archivo privado.");
  const r2 = getR2Client();
  if (!r2) return localUrl(fileKey);
  return getSignedUrl(r2, new GetObjectCommand({ Bucket: env.R2_PRIVATE_BUCKET, Key: fileKey }), {
    expiresIn,
  });
}

/** Sube un archivo que genera el servidor (p. ej. el PDF del certificado) al bucket que le toca. */
export async function putServerObject(
  r2: S3Client,
  fileKey: string,
  body: Uint8Array,
  contentType: string,
): Promise<void> {
  await r2.send(
    new PutObjectCommand({
      Bucket: bucketFor(fileKey),
      Key: fileKey,
      Body: body,
      ContentType: contentType,
    }),
  );
}
