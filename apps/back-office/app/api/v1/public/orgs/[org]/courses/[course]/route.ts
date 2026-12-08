import { coursePageResponse, slug } from "@avala/contracts";
import { z } from "zod";
import { notFound, ok, parse, route } from "@/server/api/respond";
import { getCoursePageData } from "@/server/services/course-page.service";

type Ctx = { params: Promise<{ org: string; course: string }> };
const paramsSchema = z.object({ org: slug, course: slug });

/** Página pública de un curso: temario, grupos abiertos y datos de pago de la organización. */
export const GET = route<Ctx>(async (_req, { params }) => {
  const { org, course } = parse(paramsSchema, await params);
  const data = await getCoursePageData(org, course);
  if (!data) throw notFound("Curso");
  return ok(coursePageResponse, data, { cache: "catalog" });
});
