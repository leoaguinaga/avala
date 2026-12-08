import { certificateCode } from "@avala/contracts";
import { NextResponse } from "next/server";
import { notFound, parse, route } from "@/server/api/respond";
import { getOrGenerateCertificatePdf } from "@/server/services/certificate-pdf.service";

type Ctx = { params: Promise<{ code: string }> };

/** PDF del certificado. El Front-Office enlaza aquí directamente (sin pasar por su servidor). */
export const GET = route<Ctx>(async (_req, { params }) => {
  const code = parse(certificateCode, decodeURIComponent((await params).code));
  const result = await getOrGenerateCertificatePdf(code);
  if (!result) throw notFound("Certificado");

  if (result.type === "redirect") return NextResponse.redirect(result.signedUrl, { status: 302 });

  return new Response(new Uint8Array(result.buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="Avala-${result.code}.pdf"`,
      "Cache-Control": "private, no-store",
    },
  });
});
