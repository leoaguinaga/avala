import { NextResponse } from "next/server";
import { getSession } from "@/server/auth";
import { AuthorizationError } from "@/server/policies";
import { log } from "@/server/log";
import { getReceiptProps, renderReceiptPdf } from "@/server/services/receipt.service";

/** P14 · Recibo de pago en PDF: `/api/recibos/{matrícula}` (organización o el propio alumno). */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ enrollmentId: string }> },
) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Inicia sesión" }, { status: 401 });
  const { enrollmentId } = await params;
  try {
    const props = await getReceiptProps(session, enrollmentId);
    const pdf = await renderReceiptPdf(props);
    return new NextResponse(Buffer.from(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="recibo-${props.number}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    if (err instanceof AuthorizationError) {
      return NextResponse.json({ error: err.message }, { status: err.statusCode ?? 404 });
    }
    log.error("recibo", "No se pudo generar el recibo", err, { enrollmentId });
    return NextResponse.json({ error: "No se pudo generar el recibo" }, { status: 500 });
  }
}
