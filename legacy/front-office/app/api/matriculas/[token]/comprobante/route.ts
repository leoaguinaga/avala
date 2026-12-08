import { NextRequest, NextResponse } from "next/server";
import { db } from "@/server/db";
import { generatePresignedUploadUrl } from "@/server/services/storage.service";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const cleanToken = token?.trim();

    if (!cleanToken) {
      return NextResponse.json(
        { error: "Token de matrícula inválido." },
        { status: 400 }
      );
    }

    const enrollment = await db.enrollment.findUnique({
      where: { accessToken: cleanToken },
      select: { id: true, status: true },
    });

    if (!enrollment) {
      return NextResponse.json(
        { error: "Matrícula no encontrada." },
        { status: 404 }
      );
    }

    if (enrollment.status !== "PENDING" && enrollment.status !== "OBSERVED") {
      return NextResponse.json(
        {
          error:
            "Esta matrícula no admite nuevos comprobantes en su estado actual.",
        },
        { status: 409 }
      );
    }

    const body = await req.json();
    const mimeType = typeof body?.mimeType === "string" ? body.mimeType : "";
    const sizeBytes =
      typeof body?.sizeBytes === "number" ? body.sizeBytes : Number(body?.sizeBytes);

    if (!mimeType || !Number.isFinite(sizeBytes)) {
      return NextResponse.json(
        { error: "Parámetros incompletos (mimeType y sizeBytes son requeridos)." },
        { status: 400 }
      );
    }

    const response = await generatePresignedUploadUrl({
      type: "receipt",
      mimeType,
      sizeBytes,
    });

    return NextResponse.json(response);
  } catch (err: unknown) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Error al preparar la carga del comprobante.",
      },
      { status: 400 }
    );
  }
}
