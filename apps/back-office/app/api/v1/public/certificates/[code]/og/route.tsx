import { certificateCode } from "@avala/contracts";
import { CACHE, parse, route } from "@/server/api/respond";
import { renderCertificateOg } from "@/server/og/certificate-og";

type Ctx = { params: Promise<{ code: string }> };

/** Imagen para compartir /v/:codigo (og:image del Front-Office). */
export const GET = route<Ctx>(async (_req, { params }) => {
  const code = parse(certificateCode, decodeURIComponent((await params).code));
  return renderCertificateOg(code, { "Cache-Control": CACHE.image });
});
