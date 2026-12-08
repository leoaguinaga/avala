import { profilePageResponse, profileSlug } from "@avala/contracts";
import { notFound, ok, parse, route } from "@/server/api/respond";
import { getProfilePageData } from "@/server/services/profile-page.service";

type Ctx = { params: Promise<{ user: string }> };

/**
 * Perfil público /p/:usuario, visto por un anónimo. Privado o inexistente → el mismo 404, para no
 * revelar si la cuenta existe. Sin caché: el dueño puede ocultarlo en cualquier momento.
 */
export const GET = route<Ctx>(async (_req, { params }) => {
  const user = parse(profileSlug, decodeURIComponent((await params).user));
  const data = await getProfilePageData(user, null);
  if (!data || !data.publicEnabled) throw notFound("Perfil");
  return ok(profilePageResponse, data);
});
