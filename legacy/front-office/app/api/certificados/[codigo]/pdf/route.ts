import { notFound } from "next/navigation";
import { NextResponse } from "next/server";
import { getOrGenerateCertificatePdf } from "@/server/services/certificate-pdf.service";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{
    codigo: string;
  }>;
}

export async function GET(_request: Request, { params }: RouteParams) {
  const { codigo } = await params;

  if (!codigo) {
    notFound();
  }

  const result = await getOrGenerateCertificatePdf(decodeURIComponent(codigo));
  if (!result) {
    notFound();
  }

  if (result.type === "redirect") {
    return NextResponse.redirect(result.signedUrl, { status: 302 });
  }

  const body = new Uint8Array(result.buffer);
  return new Response(body, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="Avala-${result.code}.pdf"`,
      "Cache-Control": "private, no-cache, no-store, must-revalidate",
    },
  });
}
