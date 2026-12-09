import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/server/auth";
import { requireActiveOrgRole } from "@/server/org-access";
import { AuthorizationError, ORG_ADMIN_ROLES, ORG_STAFF_ROLES } from "@/server/policies";
import {
  generatePresignedUploadUrl,
  type UploadType,
} from "@/server/services/storage.service";

/**
 * Qué puede subir quién desde el panel. El comprobante no sale de aquí: lo sube el alumno con el
 * token de su matrícula (/api/v1/public/enrollments/:token/receipt-upload).
 */
const PANEL_UPLOADS: Partial<Record<UploadType, "any" | "staff" | "admin">> = {
  avatar: "any",
  support: "any",
  cover: "staff",
  logo: "admin",
  signature: "admin",
};

export async function POST(req: NextRequest) {
  try {
    const session = await auth.api.getSession({
      headers: req.headers,
    });

    if (!session?.user) {
      return NextResponse.json(
        { error: "No autorizado. Debe iniciar sesión para subir archivos." },
        { status: 401 },
      );
    }

    const body = await req.json();
    const { type, mimeType, sizeBytes } = body;

    if (!type || !mimeType || typeof sizeBytes !== "number") {
      return NextResponse.json(
        { error: "Parámetros incompletos (type, mimeType, sizeBytes son requeridos)." },
        { status: 400 },
      );
    }

    const who = Object.hasOwn(PANEL_UPLOADS, type) ? PANEL_UPLOADS[type as UploadType] : undefined;
    if (!who) {
      return NextResponse.json({ error: "Tipo de subida no válido." }, { status: 400 });
    }
    if (who !== "any") {
      await requireActiveOrgRole(session, who === "admin" ? ORG_ADMIN_ROLES : ORG_STAFF_ROLES);
    }

    const response = await generatePresignedUploadUrl({
      type: type as UploadType,
      mimeType,
      sizeBytes,
    });

    return NextResponse.json(response);
  } catch (err: unknown) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode });
    }
    const error = err as Error;
    return NextResponse.json(
      { error: error.message || "Error al generar URL prefirmada." },
      { status: 400 },
    );
  }
}
