import { profileSlug } from "@avala/contracts";
import { zipSync } from "fflate";
import { notFound, parse, route } from "@/server/api/respond";
import { getPublicProfileBySlug } from "@/server/services/public-profile.service";
import {
  loadCertificateC3PropsByCode,
  renderCertificatePdfBuffer,
} from "@/server/services/certificate-pdf.service";

type Ctx = { params: Promise<{ user: string }> };

/** ZIP con los PDF de los certificados visibles en el perfil. */
export const GET = route<Ctx>(async (_req, { params }) => {
  const user = parse(profileSlug, decodeURIComponent((await params).user));
  const profile = await getPublicProfileBySlug(user);
  if (!profile || profile.visibleCodes.length === 0) throw notFound("Perfil");

  const entries: Record<string, Uint8Array> = {};
  for (const code of profile.visibleCodes) {
    const loaded = await loadCertificateC3PropsByCode(code);
    if (!loaded) continue;
    entries[`Avala-${loaded.code}.pdf`] = await renderCertificatePdfBuffer(loaded.props);
  }
  if (Object.keys(entries).length === 0) throw notFound("Perfil");

  return new Response(new Uint8Array(zipSync(entries, { level: 6 })), {
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": `attachment; filename="avala-certificados-${profile.slug}.zip"`,
      "Cache-Control": "private, no-store",
    },
  });
});
