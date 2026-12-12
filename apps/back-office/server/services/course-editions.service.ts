import "server-only";

import { z } from "zod";
import { db } from "@/server/db";
import { recordAudit } from "@/server/audit";
import { requireOrgRole } from "@/server/org-access";
import {
  AuthorizationError,
  assertCanEditCourse,
  isOrgAdmin,
  requireAuth,
  type OrgAccess,
  type SessionContext,
} from "@/server/policies";
import { BLOCK_NOUN, blockWindows, currentBlockIndex } from "@/lib/block-schedule";
import {
  hmOf,
  limaDate,
  limaWeekday,
  nextMonday,
  scheduleLabel,
  ymdOf,
} from "@/lib/edition-schedule";
import type { VisibleCourse } from "@/server/services/teacher-panel.service";

/**
 * Ediciones del curso (Figma 11 · D2, pestaña Grupos). Un grupo es una edición con fechas: su
 * calendario de bloques sale de la fecha de inicio y sus clases en vivo tienen enlace propio.
 * Crea y edita la organización o el dueño del contenido; el precio solo lo fija la organización.
 */

export type EditionState = "draft" | "upcoming" | "running" | "closed";

export interface EditionRow {
  id: string;
  name: string;
  /** «6 ene – 14 feb · jueves 7:00 p. m. · Carlos Mendoza» */
  meta: string;
  /** «24 / 30 alumnos» · «28 certificados» */
  count: string;
  state: EditionState;
  /** «En curso · semana 2» · «Empieza el 3 mar» · «Cerrado» · «Borrador» */
  stateLabel: string;
}

const SHORT = new Intl.DateTimeFormat("es-PE", {
  timeZone: "America/Lima",
  day: "numeric",
  month: "short",
});
const shortDay = (d: Date) => SHORT.format(d).replace(/\./g, "");
const withYear = (d: Date) =>
  new Intl.DateTimeFormat("es-PE", {
    timeZone: "America/Lima",
    day: "numeric",
    month: "short",
    year: "numeric",
  })
    .format(d)
    .replace(/\./g, "")
    .replace(/ de /g, " ");

export async function listEditions(
  access: OrgAccess,
  course: VisibleCourse,
  now = new Date(),
): Promise<EditionRow[]> {
  const all = isOrgAdmin(access) || course.instructorId === access.user.id;
  const [groups, blocks] = await Promise.all([
    db.courseGroup.findMany({
      where: {
        courseId: course.id,
        cancelledAt: null,
        ...(all ? {} : { instructorId: access.user.id }),
      },
      orderBy: { startsAt: "desc" },
      select: {
        id: true,
        name: true,
        startsAt: true,
        endsAt: true,
        scheduleLabel: true,
        seats: true,
        published: true,
        instructor: { select: { name: true } },
        enrollments: {
          where: { status: { in: ["ACTIVE", "COMPLETED", "PENDING", "OBSERVED"] } },
          select: { status: true, certificate: { select: { status: true } } },
        },
      },
    }),
    db.module.count({ where: { courseId: course.id } }),
  ]);
  const noun = BLOCK_NOUN[course.blockLabel].one.toLowerCase();

  return groups.map((g) => {
    const windows = blockWindows({
      label: course.blockLabel,
      count: blocks,
      startsAt: g.startsAt,
      endsAt: g.endsAt,
    });
    const end = g.endsAt ?? windows.at(-1)?.closesAt ?? g.startsAt;
    const idx = currentBlockIndex(windows, now);
    const state: EditionState = !g.published
      ? "draft"
      : now < g.startsAt
        ? "upcoming"
        : now > end
          ? "closed"
          : "running";
    const students = g.enrollments.filter((e) => e.status !== "PENDING" && e.status !== "OBSERVED");
    const certs = g.enrollments.filter((e) => e.certificate && e.certificate.status !== "REVOKED");
    const range =
      ymdOf(g.startsAt).slice(0, 4) === ymdOf(end).slice(0, 4) &&
      ymdOf(end).slice(0, 4) === ymdOf(now).slice(0, 4)
        ? `${shortDay(g.startsAt)} – ${shortDay(end)}`
        : `${shortDay(g.startsAt)} – ${withYear(end)}`;
    return {
      id: g.id,
      name: g.name,
      meta: [range, g.scheduleLabel, g.instructor?.name].filter(Boolean).join(" · "),
      count:
        state === "closed"
          ? `${certs.length} ${certs.length === 1 ? "certificado" : "certificados"}`
          : `${students.length}${g.seats ? ` / ${g.seats}` : ""} ${students.length === 1 && !g.seats ? "alumno" : "alumnos"}`,
      state,
      stateLabel:
        state === "draft"
          ? "Borrador"
          : state === "upcoming"
            ? `Empieza el ${shortDay(g.startsAt)}`
            : state === "closed"
              ? "Cerrado"
              : `En curso · ${noun} ${Math.min(idx + 1, windows.length)}`,
    };
  });
}

// -----------------------------------------------------------------------------
// Formulario (nueva edición o editar)
// -----------------------------------------------------------------------------

export interface EditionClass {
  id: string | null;
  /** «2026-03-06» y «19:00» en Lima. */
  date: string;
  time: string;
  durationMin: number;
  url: string;
  blockIndex: number | null;
}

export interface EditionForm {
  courseId: string;
  courseSlug: string;
  groupId: string | null;
  name: string;
  startDate: string;
  seats: number | null;
  pricePen: number | null;
  published: boolean;
  /** Primer horario de clase (para el generador «Todos los jueves…»). */
  recurrence: { weekday: number; time: string; durationMin: number } | null;
  classes: EditionClass[];
  blockLabel: "WEEK" | "UNIT" | "MODULE";
  blocks: { id: string; title: string }[];
  canEditPrice: boolean;
  paymentMethods: string;
}

const capitalize = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export async function getEditionForm(
  access: OrgAccess,
  course: VisibleCourse,
  groupId: string | null,
  now = new Date(),
): Promise<EditionForm | null> {
  if (!course.canEdit) return null;
  const [full, blocks, group, count] = await Promise.all([
    db.course.findUniqueOrThrow({
      where: { id: course.id },
      select: {
        defaultSeats: true,
        pricePen: true,
        organization: { select: { yapeNumber: true, plinNumber: true, bankAccount: true } },
      },
    }),
    db.module.findMany({
      where: { courseId: course.id },
      orderBy: { order: "asc" },
      select: { id: true, title: true },
    }),
    groupId
      ? db.courseGroup.findFirst({
          where: { id: groupId, courseId: course.id, cancelledAt: null },
          include: { liveClasses: { orderBy: { startsAt: "asc" } } },
        })
      : Promise.resolve(null),
    db.courseGroup.count({ where: { courseId: course.id } }),
  ]);
  if (groupId && !group) return null;

  const methods = [
    full.organization.yapeNumber ? "Yape" : null,
    full.organization.plinNumber ? "Plin" : null,
    full.organization.bankAccount ? "transferencia" : null,
  ].filter(Boolean) as string[];
  const blockIdx = new Map(blocks.map((b, i) => [b.id, i]));
  const first = group?.liveClasses[0];

  return {
    courseId: course.id,
    courseSlug: course.slug,
    groupId: group?.id ?? null,
    name: group?.name ?? `Grupo ${ymdOf(now).slice(0, 4)}-${count + 1}`,
    startDate: group ? ymdOf(group.startsAt) : nextMonday(now),
    seats: group ? group.seats : (full.defaultSeats ?? 30),
    pricePen:
      group?.pricePen != null
        ? Number(group.pricePen)
        : full.pricePen != null
          ? Number(full.pricePen)
          : null,
    published: group?.published ?? false,
    recurrence: first
      ? {
          weekday: limaWeekday(first.startsAt),
          time: hmOf(first.startsAt),
          durationMin: first.durationMin,
        }
      : null,
    classes: (group?.liveClasses ?? []).map((c) => ({
      id: c.id,
      date: ymdOf(c.startsAt),
      time: hmOf(c.startsAt),
      durationMin: c.durationMin,
      url: c.url ?? "",
      blockIndex: c.moduleId ? (blockIdx.get(c.moduleId) ?? null) : null,
    })),
    blockLabel: course.blockLabel,
    blocks,
    canEditPrice: isOrgAdmin(access),
    paymentMethods: methods.length
      ? capitalize(methods.join(", ").replace(/, ([^,]+)$/, " o $1"))
      : "Configura los medios de pago",
  };
}

const classSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  time: z.string().regex(/^\d{2}:\d{2}$/),
  durationMin: z.coerce.number().int().min(15).max(600),
  url: z
    .string()
    .trim()
    .max(500)
    .refine((u) => u === "" || /^https?:\/\//.test(u), "El enlace debe empezar con https://"),
  blockIndex: z.number().int().min(0).nullable(),
});

const editionSchema = z.object({
  name: z.string().trim().min(3, "Ponle un nombre al grupo").max(60),
  startDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Elige la fecha de inicio"),
  seats: z.coerce.number().int().min(1).max(5000).nullable(),
  pricePen: z.coerce.number().min(0).max(99999).nullable(),
  publish: z.boolean(),
  classes: z.array(classSchema).max(200),
});

export type EditionInput = z.input<typeof editionSchema>;

/** Crea o edita una edición. Con `publish`, el grupo queda abierto a matrícula. */
export async function saveEdition(
  session: SessionContext | null | undefined,
  courseId: string,
  groupId: string | null,
  input: unknown,
) {
  requireAuth(session);
  const course = await db.course.findUnique({
    where: { id: courseId },
    select: {
      id: true,
      slug: true,
      organizationId: true,
      instructorId: true,
      blockLabel: true,
      pricePen: true,
      modules: { orderBy: { order: "asc" }, select: { id: true } },
    },
  });
  if (!course) throw new AuthorizationError("Curso no encontrado", 404);
  const access = await requireOrgRole(session, course.organizationId);
  const user = assertCanEditCourse(access, course);
  const data = editionSchema.parse(input);

  const startsAt = limaDate(data.startDate);
  if (!startsAt) throw new AuthorizationError("La fecha de inicio no es válida", 400);
  const existing = groupId
    ? await db.courseGroup.findFirst({ where: { id: groupId, courseId: course.id } })
    : null;
  if (groupId && !existing) throw new AuthorizationError("Grupo no encontrado", 404);

  const windows = blockWindows({
    label: course.blockLabel,
    count: course.modules.length,
    startsAt,
    endsAt: null,
  });
  const endsAt = windows.at(-1)?.closesAt ?? null;
  // El precio es comercial: si no es la organización, se conserva el que había.
  const pricePen = isOrgAdmin(access)
    ? data.pricePen
    : existing?.pricePen != null
      ? Number(existing.pricePen)
      : null;

  const classes = data.classes
    .map((c) => ({ ...c, at: limaDate(c.date, c.time) }))
    .filter((c): c is typeof c & { at: Date } => c.at !== null)
    .sort((a, b) => a.at.getTime() - b.at.getTime());
  const first = classes[0];

  const saved = await db.$transaction(async (tx) => {
    const fields = {
      name: data.name,
      startsAt,
      endsAt,
      seats: data.seats,
      pricePen:
        pricePen != null && course.pricePen != null && Number(course.pricePen) === pricePen
          ? null
          : pricePen,
      published: data.publish || (existing?.published ?? false),
      scheduleLabel: first ? scheduleLabel(limaWeekday(first.at), first.time) : null,
    };
    const group = existing
      ? await tx.courseGroup.update({ where: { id: existing.id }, data: fields })
      : await tx.courseGroup.create({ data: { ...fields, courseId: course.id } });
    await tx.groupLiveClass.deleteMany({ where: { groupId: group.id } });
    if (classes.length > 0) {
      await tx.groupLiveClass.createMany({
        data: classes.map((c) => ({
          groupId: group.id,
          startsAt: c.at,
          durationMin: c.durationMin,
          url: c.url || null,
          moduleId: c.blockIndex != null ? (course.modules[c.blockIndex]?.id ?? null) : null,
        })),
      });
    }
    await recordAudit(
      {
        actorId: user.id,
        action: existing ? "UPDATE_GROUP" : "CREATE_GROUP",
        target: { type: "Course", id: course.id },
        organizationId: course.organizationId,
        metadata: {
          groupId: group.id,
          name: data.name,
          startsAt: startsAt.toISOString(),
          seats: data.seats,
          pricePen,
          published: fields.published,
          classes: classes.length,
        },
      },
      tx,
    );
    return group;
  });
  return { groupId: saved.id, slug: course.slug };
}
