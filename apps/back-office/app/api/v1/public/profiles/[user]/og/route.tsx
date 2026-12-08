import { profileSlug } from "@avala/contracts";
import { CACHE, parse, route } from "@/server/api/respond";
import { renderProfileOg } from "@/server/og/profile-og";

type Ctx = { params: Promise<{ user: string }> };

/** Imagen para compartir /p/:usuario. */
export const GET = route<Ctx>(async (_req, { params }) => {
  const user = parse(profileSlug, decodeURIComponent((await params).user));
  return renderProfileOg(user, { "Cache-Control": CACHE.image });
});
