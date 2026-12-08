import { organizationPageResponse, slug } from "@avala/contracts";
import { notFound, ok, parse, route } from "@/server/api/respond";
import { getPublicOrganization } from "@/server/services/public-catalog.service";

type Ctx = { params: Promise<{ org: string }> };

/** Página pública de una organización: datos, catálogo y cifras. */
export const GET = route<Ctx>(async (_req, { params }) => {
  const org = parse(slug, (await params).org);
  const data = await getPublicOrganization(org);
  if (!data) throw notFound("Organización", "a");
  return ok(organizationPageResponse, data, { cache: "catalog" });
});
