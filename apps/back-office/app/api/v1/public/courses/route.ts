import { listCoursesQuery, listCoursesResponse } from "@avala/contracts";
import { notFound, ok, parse, route } from "@/server/api/respond";
import {
  listPublicCourseCards,
  listPublicCourseCardsByOrgSlug,
} from "@/server/services/public-catalog.service";

/** Catálogo público. `?org=<slug>` lo limita a una organización. */
export const GET = route(async (req) => {
  const { org } = parse(listCoursesQuery, Object.fromEntries(new URL(req.url).searchParams));
  const courses = org ? await listPublicCourseCardsByOrgSlug(org) : await listPublicCourseCards();
  if (!courses) throw notFound("Organización", "a");
  return ok(listCoursesResponse, { courses }, { cache: "catalog" });
});
