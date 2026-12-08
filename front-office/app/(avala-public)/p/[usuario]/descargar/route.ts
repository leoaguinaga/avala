import { notFound } from "next/navigation";
import { zipSync } from "fflate";
import { getPublicProfileBySlug } from "@/server/services/public-profile.service";
import {
  loadCertificateC3PropsByCode,
  renderCertificatePdfBuffer,
} from "@/server/services/certificate-pdf.service";

export const dynamic = "force-dynamic";

interface RouteParams {
  params: Promise<{ usuario: string }>;
}

export async function GET(_request: Request, { params }: RouteParams) {
  const { usuario } = await params;
  const profile = await getPublicProfileBySlug(decodeURIComponent(usuario));

  if (!profile || profile.visibleCodes.length === 0) {
    notFound();
  }

  const entries: Record<string, Uint8Array> = {};

  for (const code of profile.visibleCodes) {
    const loaded = await loadCertificateC3PropsByCode(code);
    if (!loaded) continue;
    const pdfBytes = await renderCertificatePdfBuffer(loaded.props);
    entries[`Avala-${loaded.code}.pdf`] = pdfBytes;
  }

  if (Object.keys(entries).length === 0) {
    notFound();
  }

  const zipped = zipSync(entries, { level: 6 });

  return new Response(new Uint8Array(zipped), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="avala-certificados-${profile.slug}.zip"`,
      "Cache-Control": "private, no-store",
    },
  });
}
