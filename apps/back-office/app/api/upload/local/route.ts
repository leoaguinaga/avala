import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { MAX_FILE_SIZE_BYTES } from "@/server/services/storage.service";

/**
 * Almacenamiento local de desarrollo (sin Cloudflare R2). Recibe el PUT de la URL que entrega
 * generatePresignedUploadUrl, guarda el archivo en .uploads/ y lo sirve por GET.
 * En producción no existe: ahí las subidas van firmadas directo a R2.
 */
const ROOT = path.join(process.cwd(), ".uploads");
const KEY = /^(receipts|covers|avatars|support|logos|signatures)\/[0-9a-f-]{36}\.(png|jpg|webp)$/;
const TYPES: Record<string, string> = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" };

/** El navegador sube desde el Front-Office (otro origen): se le permite solo a ese origen. */
function cors(): Record<string, string> {
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
  return site
    ? {
        "Access-Control-Allow-Origin": site,
        "Access-Control-Allow-Methods": "PUT, GET, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        Vary: "Origin",
      }
    : {};
}

function fileFor(req: NextRequest): { key: string; file: string; ext: string } | null {
  if (process.env.NODE_ENV === "production") return null;
  const key = req.nextUrl.searchParams.get("key") ?? "";
  const m = KEY.exec(key);
  return m ? { key, file: path.join(ROOT, key), ext: m[2]! } : null;
}

const fail = (error: string, status: number) =>
  NextResponse.json({ error }, { status, headers: cors() });

export function OPTIONS() {
  if (process.env.NODE_ENV === "production") return new Response(null, { status: 404 });
  return new Response(null, { status: 204, headers: cors() });
}

export async function PUT(req: NextRequest) {
  const target = fileFor(req);
  if (!target) return fail("Destino no válido.", 404);
  if (req.headers.get("content-type") !== TYPES[target.ext])
    return fail("El tipo del archivo no coincide.", 415);

  const body = Buffer.from(await req.arrayBuffer());
  if (body.length === 0 || body.length > MAX_FILE_SIZE_BYTES)
    return fail("El archivo está vacío o pesa más de 2 MB.", 413);

  await mkdir(path.dirname(target.file), { recursive: true });
  await writeFile(target.file, body);
  return NextResponse.json({ success: true, key: target.key }, { headers: cors() });
}

export async function GET(req: NextRequest) {
  const target = fileFor(req);
  if (!target) return fail("Archivo no encontrado.", 404);
  try {
    const body = await readFile(target.file);
    return new Response(new Uint8Array(body), {
      headers: { "Content-Type": TYPES[target.ext]!, "Cache-Control": "private, no-store" },
    });
  } catch {
    return fail("Archivo no encontrado.", 404);
  }
}
