import "server-only";

import crypto from "crypto";
import { z } from "zod";
import { db } from "@/server/db";
import { recordAudit } from "@/server/audit";
import { requireActiveOrgRole, requireOrgRole } from "@/server/org-access";
import { siteHref } from "@/lib/site-url";
import {
  AuthorizationError,
  ORG_ADMIN_ROLES,
  assertOrgAdmin,
  isOrgAdmin,
  requireAuth,
  staffCourseScope,
  type OrgAccess,
  type SessionContext,
} from "@/server/policies";
import { BLOCK_NOUN } from "@/lib/block-schedule";
import { courseReadiness, missingPhrase, type ReadinessItem } from "@/lib/course-readiness";
import { orgInitials } from "@/lib/org-initials";
import type { VisibleCourse } from "@/server/services/teacher-panel.service";

/**
 * Cursos vistos por la organización (Figma 07): P2 Cursos (docente y «Faltan: …»), P2a asignar
 * docente, P3i Información y P3c Certificado. Las escrituras son solo de OWNER/ADMIN; el docente
 * edita la descripción desde P3i (summary-editor) y nada más de lo comercial.
 */

// -----------------------------------------------------------------------------
// Para publicar (una consulta por curso)
// -----------------------------------------------------------------------------

export async function getCourseReadiness(course: {
  id: string;
  slug: string;
  title: string;
  summary: string | null;
  pricePen: unknown;
  blockLabel: "WEEK" | "UNIT" | "MODULE";
  organizationId: string;
  certSignerIds?: string[];
}): Promise<ReadinessItem[]> {
  const [resources, assessments, groups, signers] = await Promise.all([
    db.lesson.count({ where: { module: { courseId: course.id } } }),
    db.assessment.findMany({ where: { courseId: course.id }, select: { kind: true } }),
    db.courseGroup.count({ where: { courseId: course.id, cancelledAt: null } }),
    db.orgSigner.count({
      where: {
        organizationId: course.organizationId,
        signatureKey: { not: null },
        ...(course.certSignerIds?.length ? { id: { in: course.certSignerIds } } : {}),
      },
    }),
  ]);
  return courseReadiness({
    slug: course.slug,
    title: course.title,
    summary: course.summary,
    pricePen: course.pricePen != null ? Number(course.pricePen) : null,
    blockNoun: BLOCK_NOUN[course.blockLabel].one.toLowerCase(),
    resourceCount: resources,
    assessmentCount: assessments.length,
    groupCount: groups,
    hasExam: assessments.some((a) => a.kind === "EXAM"),
    signedSigners: signers,
  });
}

// -----------------------------------------------------------------------------
// P2 · Cursos de la organización
// -----------------------------------------------------------------------------

export interface OrgCourseRow {
  id: string;
  slug: string;
  title: string;
  hours: number;
  lessons: number;
  students: number;
  avgProgress: number;
  instructorName: string | null;
  state: "published" | "draft" | "archived";
  /** Solo borradores: «un grupo con fechas, el examen final y la firma del certificado». */
  missing: string;
}

export interface OrgCoursesData {
  rows: OrgCourseRow[];
  orgName: string;
  /** Alumnos con matrícula activa en cursos publicados. */
  activeStudents: number;
}

export async function listOrgCourses(access: OrgAccess): Promise<OrgCoursesData> {
  const [org, courses, signed] = await Promise.all([
    db.organization.findUniqueOrThrow({
      where: { id: access.organizationId },
      select: { name: true },
    }),
    db.course.findMany({
      where: staffCourseScope(access),
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        slug: true,
        title: true,
        summary: true,
        hours: true,
        pricePen: true,
        published: true,
        archivedAt: true,
        blockLabel: true,
        certSignerIds: true,
        instructor: { select: { name: true } },
        modules: { select: { _count: { select: { lessons: true } } } },
        assessments: { select: { kind: true } },
        _count: { select: { groups: { where: { cancelledAt: null } } } },
        enrollments: {
          where: { status: { in: ["ACTIVE", "COMPLETED"] } },
          select: { status: true, _count: { select: { progress: true } } },
        },
      },
    }),
    db.orgSigner.findMany({
      where: { organizationId: access.organizationId, signatureKey: { not: null } },
      select: { id: true },
    }),
  ]);

  const rows = courses.map((c): OrgCourseRow => {
    const lessons = c.modules.reduce((n, m) => n + m._count.lessons, 0);
    const students = c.enrollments.length;
    const done = c.enrollments.reduce((n, e) => n + e._count.progress, 0);
    const state = c.archivedAt ? "archived" : c.published ? "published" : "draft";
    const signedSigners = c.certSignerIds.length
      ? signed.filter((s) => c.certSignerIds.includes(s.id)).length
      : signed.length;
    const readiness =
      state === "draft"
        ? courseReadiness({
            slug: c.slug,
            title: c.title,
            summary: c.summary,
            pricePen: c.pricePen != null ? Number(c.pricePen) : null,
            blockNoun: BLOCK_NOUN[c.blockLabel].one.toLowerCase(),
            resourceCount: lessons,
            assessmentCount: c.assessments.length,
            groupCount: c._count.groups,
            hasExam: c.assessments.some((a) => a.kind === "EXAM"),
            signedSigners,
          })
        : [];
    return {
      id: c.id,
      slug: c.slug,
      title: c.title,
      hours: c.hours,
      lessons,
      students,
      avgProgress:
        students > 0 && lessons > 0 ? Math.round((done / (students * lessons)) * 100) : 0,
      instructorName: c.instructor?.name ?? null,
      state,
      missing: missingPhrase(readiness),
    };
  });

  return {
    rows,
    orgName: org.name,
    activeStudents: courses
      .filter((c) => c.published && !c.archivedAt)
      .reduce((n, c) => n + c.enrollments.filter((e) => e.status === "ACTIVE").length, 0),
  };
}

function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)+/g, "")
      .slice(0, 60) || "curso"
  );
}

async function freeSlug(base: string, exceptCourseId?: string): Promise<string> {
  let slug = slugify(base);
  for (let i = 0; i < 5; i++) {
    const taken = await db.course.findUnique({ where: { slug }, select: { id: true } });
    if (!taken || taken.id === exceptCourseId) return slug;
    slug = `${slugify(base)}-${crypto.randomBytes(2).toString("hex")}`;
  }
  return `${slugify(base)}-${crypto.randomBytes(4).toString("hex")}`;
}

/** «Nuevo curso» (P2): crea un borrador con un primer bloque y lleva a Información. */
export async function createDraftCourse(session: SessionContext | null | undefined) {
  const user = requireAuth(session);
  const access = await requireActiveOrgRole(session, ORG_ADMIN_ROLES);
  const drafts = await db.course.count({
    where: { organizationId: access.organizationId, title: { startsWith: "Curso nuevo" } },
  });
  const title = drafts > 0 ? `Curso nuevo ${drafts + 1}` : "Curso nuevo";
  const course = await db.course.create({
    data: {
      slug: await freeSlug(`${title}-${crypto.randomBytes(2).toString("hex")}`),
      title,
      summary: "",
      category: "",
      level: "Básico",
      hours: 0,
      instructorId: user.id,
      organizationId: access.organizationId,
      modules: { create: [{ title: "Semana 1", order: 0 }] },
    },
    select: { id: true, slug: true },
  });
  await recordAudit({
    actorId: user.id,
    action: "CREATE_COURSE",
    target: { type: "Course", id: course.id },
    organizationId: access.organizationId,
    metadata: { title, slug: course.slug, draft: true },
  });
  return course;
}

// -----------------------------------------------------------------------------
// P2a · Asignar docente
// -----------------------------------------------------------------------------

export interface TeamOption {
  userId: string;
  name: string;
  initials: string;
  roleLabel: string;
  /** «2 cursos» · «sin cursos todavía» */
  load: string;
}

export interface AssignData {
  courseId: string;
  courseTitle: string;
  instructorId: string;
  team: TeamOption[];
  groups: { id: string; label: string; instructorId: string | null }[];
}

const ROLE_LABEL = { OWNER: "Propietaria", ADMIN: "Administrador", INSTRUCTOR: "Docente" } as const;

async function adminCourse(session: SessionContext | null | undefined, courseId: string) {
  requireAuth(session);
  const course = await db.course.findUnique({
    where: { id: courseId },
    select: {
      id: true,
      slug: true,
      title: true,
      organizationId: true,
      instructorId: true,
    },
  });
  if (!course) throw new AuthorizationError("Curso no encontrado", 404);
  const access = await requireOrgRole(session, course.organizationId, ORG_ADMIN_ROLES);
  const user = assertOrgAdmin(access, course.organizationId);
  return { course, access, user };
}

export async function getAssignData(
  session: SessionContext | null | undefined,
  courseId: string,
): Promise<AssignData> {
  const { course } = await adminCourse(session, courseId);
  const [members, groups] = await Promise.all([
    db.organizationMember.findMany({
      where: { organizationId: course.organizationId, role: { not: "STUDENT" } },
      orderBy: { createdAt: "asc" },
      select: {
        role: true,
        user: {
          select: {
            id: true,
            name: true,
            _count: {
              select: {
                coursesInstructed: { where: { organizationId: course.organizationId } },
              },
            },
          },
        },
      },
    }),
    db.courseGroup.findMany({
      where: { courseId: course.id, cancelledAt: null },
      orderBy: { startsAt: "asc" },
      select: { id: true, name: true, scheduleLabel: true, instructorId: true },
    }),
  ]);
  return {
    courseId: course.id,
    courseTitle: course.title,
    instructorId: course.instructorId,
    team: members.map((m) => {
      const n = m.user._count.coursesInstructed;
      return {
        userId: m.user.id,
        name: m.user.name,
        initials: orgInitials(m.user.name),
        roleLabel: ROLE_LABEL[m.role as keyof typeof ROLE_LABEL] ?? "Equipo",
        load: n === 0 ? "sin cursos todavía" : n === 1 ? "1 curso" : `${n} cursos`,
      };
    }),
    groups: groups.map((g) => ({
      id: g.id,
      label: g.scheduleLabel ? `${g.name} · ${g.scheduleLabel}` : g.name,
      instructorId: g.instructorId,
    })),
  };
}

const assignSchema = z.object({
  instructorId: z.string().min(1, "Elige un responsable"),
  groups: z
    .array(z.object({ groupId: z.string().min(1), instructorId: z.string().nullable() }))
    .max(50),
});

export async function assignInstructors(
  session: SessionContext | null | undefined,
  courseId: string,
  input: unknown,
) {
  const { course, user } = await adminCourse(session, courseId);
  const data = assignSchema.parse(input);
  const ids = [data.instructorId, ...data.groups.map((g) => g.instructorId).filter(Boolean)];
  const staff = await db.organizationMember.findMany({
    where: {
      organizationId: course.organizationId,
      userId: { in: ids as string[] },
      role: { not: "STUDENT" },
    },
    select: { userId: true },
  });
  const ok = new Set(staff.map((s) => s.userId));
  if (!ids.every((id) => ok.has(id as string))) {
    throw new AuthorizationError("Elige personas de tu equipo", 400);
  }

  await db.$transaction(async (tx) => {
    await tx.course.update({ where: { id: course.id }, data: { instructorId: data.instructorId } });
    for (const g of data.groups) {
      await tx.courseGroup.updateMany({
        where: { id: g.groupId, courseId: course.id },
        data: { instructorId: g.instructorId },
      });
    }
    await recordAudit(
      {
        actorId: user.id,
        action: "ASSIGN_INSTRUCTOR",
        target: { type: "Course", id: course.id },
        organizationId: course.organizationId,
        metadata: {
          before: course.instructorId,
          after: data.instructorId,
          groups: data.groups,
        },
      },
      tx,
    );
  });
  return course;
}

// -----------------------------------------------------------------------------
// P3i · Información del curso
// -----------------------------------------------------------------------------

export const LEVELS = ["Básico", "Intermedio", "Avanzado"] as const;

export interface CourseInfoData {
  courseId: string;
  slug: string;
  title: string;
  summary: string;
  hours: number;
  level: string;
  pricePen: number | null;
  defaultSeats: number | null;
  instructorId: string;
  instructorName: string | null;
  /** Solo la organización: personas del equipo para «Docente asignado». */
  team: { userId: string; name: string }[];
  paymentMethods: string[];
  /** «Abierta hasta el 15 de enero» · «Sin grupos abiertos». */
  enrollmentText: string;
  publicUrl: string;
  publicHost: string;
  readiness: ReadinessItem[];
  canEditAll: boolean;
}

export async function getCourseInfo(
  access: OrgAccess,
  course: VisibleCourse,
  now = new Date(),
): Promise<CourseInfoData> {
  const admin = isOrgAdmin(access);
  const [full, team, nextGroup] = await Promise.all([
    db.course.findUniqueOrThrow({
      where: { id: course.id },
      select: {
        defaultSeats: true,
        certSignerIds: true,
        organization: {
          select: { slug: true, yapeNumber: true, plinNumber: true, bankAccount: true },
        },
      },
    }),
    admin
      ? db.organizationMember.findMany({
          where: { organizationId: course.organizationId, role: { not: "STUDENT" } },
          orderBy: { createdAt: "asc" },
          select: { user: { select: { id: true, name: true } } },
        })
      : Promise.resolve([]),
    db.courseGroup.findFirst({
      where: {
        courseId: course.id,
        cancelledAt: null,
        published: true,
        OR: [
          { enrollmentClosesAt: { gt: now } },
          { enrollmentClosesAt: null, startsAt: { gt: now } },
        ],
      },
      orderBy: { startsAt: "asc" },
      select: { enrollmentClosesAt: true, startsAt: true },
    }),
  ]);
  const ready = await getCourseReadiness({ ...course, certSignerIds: full.certSignerIds });

  const methods = [
    full.organization.yapeNumber ? "Yape" : null,
    full.organization.plinNumber ? "Plin" : null,
    full.organization.bankAccount ? "Transferencia" : null,
  ].filter((m): m is string => Boolean(m));

  const publicUrl = siteHref(`/o/${full.organization.slug}/cursos/${course.slug}`);
  const closes = nextGroup ? (nextGroup.enrollmentClosesAt ?? nextGroup.startsAt) : null;

  return {
    courseId: course.id,
    slug: course.slug,
    title: course.title,
    summary: course.summary ?? "",
    hours: course.hours,
    level: course.level,
    pricePen: course.pricePen != null ? Number(course.pricePen) : null,
    defaultSeats: full.defaultSeats,
    instructorId: course.instructorId,
    instructorName: course.instructor?.name ?? null,
    team: team.map((m) => ({ userId: m.user.id, name: m.user.name })),
    paymentMethods: methods,
    enrollmentText: closes
      ? `Abierta hasta el ${new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", day: "numeric", month: "long" }).format(closes)}`
      : "Sin grupos abiertos",
    publicUrl,
    publicHost: publicUrl.replace(/^https?:\/\//, "").replace(/\/cursos\/[^/]+$/, "/cursos/"),
    readiness: ready,
    canEditAll: admin,
  };
}

const infoSchema = z.object({
  title: z.string().trim().min(5, "El nombre debe tener al menos 5 caracteres").max(120),
  summary: z.string().trim().max(600, "La descripción corta es de hasta 600 caracteres"),
  hours: z.coerce.number().int().min(0).max(2000),
  level: z.enum(LEVELS),
  pricePen: z.coerce.number().min(0).max(99999).nullable(),
  defaultSeats: z.coerce.number().int().min(1).max(5000).nullable(),
  instructorId: z.string().min(1),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "El enlace solo lleva letras, números y guiones")
    .min(3)
    .max(80),
});

export type CourseInfoInput = z.input<typeof infoSchema>;

export async function updateCourseInfo(
  session: SessionContext | null | undefined,
  courseId: string,
  input: unknown,
) {
  const { course, user } = await adminCourse(session, courseId);
  const data = infoSchema.parse(input);
  const teacher = await db.organizationMember.findUnique({
    where: {
      organizationId_userId: { organizationId: course.organizationId, userId: data.instructorId },
    },
    select: { role: true },
  });
  if (!teacher || teacher.role === "STUDENT") {
    throw new AuthorizationError("El docente elegido no es parte del equipo", 400);
  }
  if (data.slug !== course.slug) {
    const taken = await db.course.findUnique({ where: { slug: data.slug }, select: { id: true } });
    if (taken && taken.id !== course.id) {
      throw new AuthorizationError("Ese enlace ya lo usa otro curso", 400);
    }
  }
  const updated = await db.course.update({
    where: { id: course.id },
    data: {
      title: data.title,
      summary: data.summary,
      hours: data.hours,
      level: data.level,
      pricePen: data.pricePen,
      defaultSeats: data.defaultSeats,
      instructorId: data.instructorId,
      slug: data.slug,
    },
    select: { slug: true },
  });
  await recordAudit({
    actorId: user.id,
    action: "UPDATE_COURSE_INFO",
    target: { type: "Course", id: course.id },
    organizationId: course.organizationId,
    metadata: { ...data, previousSlug: course.slug },
  });
  return updated;
}

// -----------------------------------------------------------------------------
// P3c · Certificado del curso
// -----------------------------------------------------------------------------

export interface CertificateSettingsData {
  courseId: string;
  minGrade: number;
  requireExam: boolean;
  exam: { maxAttempts: number | null } | null;
  /** Tareas y quizzes que pueden ser obligatorios para certificar. */
  items: {
    id: string;
    title: string;
    kind: "TASK" | "QUIZ";
    blockLabel: string;
    required: boolean;
  }[];
  signers: { id: string; name: string; role: string; hasSignature: boolean; selected: boolean }[];
  validityMonths: number | null;
  autoIssue: boolean;
  orgName: string;
  orgInitials: string;
  accentColor: string;
  readiness: ReadinessItem[];
  canEdit: boolean;
}

export async function getCertificateSettings(
  access: OrgAccess,
  course: VisibleCourse,
): Promise<CertificateSettingsData> {
  const full = await db.course.findUniqueOrThrow({
    where: { id: course.id },
    select: {
      certMinGrade: true,
      certRequireExam: true,
      certValidityMonths: true,
      certAutoIssue: true,
      certSignerIds: true,
      organization: {
        select: {
          name: true,
          initials: true,
          accentColor: true,
          signers: {
            orderBy: { order: "asc" },
            select: { id: true, name: true, role: true, signatureKey: true },
          },
        },
      },
      modules: { orderBy: { order: "asc" }, select: { id: true } },
      assessments: {
        orderBy: { createdAt: "asc" },
        select: {
          id: true,
          title: true,
          kind: true,
          required: true,
          maxAttempts: true,
          moduleId: true,
        },
      },
    },
  });
  const noun = BLOCK_NOUN[course.blockLabel].one;
  const blockIndex = new Map(full.modules.map((m, i) => [m.id, i + 1]));
  const exam = full.assessments.find((a) => a.kind === "EXAM");
  const readiness = await getCourseReadiness({ ...course, certSignerIds: full.certSignerIds });

  return {
    courseId: course.id,
    minGrade: full.certMinGrade,
    requireExam: full.certRequireExam,
    exam: exam ? { maxAttempts: exam.maxAttempts } : null,
    items: full.assessments
      .filter((a): a is typeof a & { kind: "TASK" | "QUIZ" } => a.kind !== "EXAM")
      .map((a) => ({
        id: a.id,
        title: a.title,
        kind: a.kind,
        blockLabel: a.moduleId ? `${noun} ${blockIndex.get(a.moduleId) ?? ""}`.trim() : "Curso",
        required: a.required,
      })),
    signers: full.organization.signers.map((s) => ({
      id: s.id,
      name: s.name,
      role: s.role,
      hasSignature: Boolean(s.signatureKey),
      selected: full.certSignerIds.length === 0 || full.certSignerIds.includes(s.id),
    })),
    validityMonths: full.certValidityMonths,
    autoIssue: full.certAutoIssue,
    orgName: full.organization.name,
    orgInitials: orgInitials(full.organization.name, full.organization.initials),
    accentColor: full.organization.accentColor,
    readiness,
    canEdit: isOrgAdmin(access),
  };
}

const certSchema = z.object({
  minGrade: z.coerce.number().int().min(0).max(20),
  requireExam: z.boolean(),
  validityMonths: z.coerce.number().int().min(1).max(120).nullable(),
  autoIssue: z.boolean(),
  signerIds: z.array(z.string()).max(3, "Hasta 3 firmantes por certificado"),
  required: z.array(z.object({ id: z.string(), required: z.boolean() })).max(200),
});

export type CertificateSettingsInput = z.input<typeof certSchema>;

export async function updateCertificateSettings(
  session: SessionContext | null | undefined,
  courseId: string,
  input: unknown,
) {
  const { course, user } = await adminCourse(session, courseId);
  const data = certSchema.parse(input);
  const signers = await db.orgSigner.findMany({
    where: { organizationId: course.organizationId },
    select: { id: true },
  });
  const valid = new Set(signers.map((s) => s.id));
  const signerIds = data.signerIds.filter((id) => valid.has(id));
  if (signers.length > 0 && signerIds.length === 0) {
    throw new AuthorizationError("Elige al menos un firmante", 400);
  }
  // Todos elegidos = lista vacía: los firmantes nuevos de Configuración entran solos.
  const stored = signerIds.length === signers.length ? [] : signerIds;

  await db.$transaction(async (tx) => {
    await tx.course.update({
      where: { id: course.id },
      data: {
        certMinGrade: data.minGrade,
        certRequireExam: data.requireExam,
        certValidityMonths: data.validityMonths,
        certAutoIssue: data.autoIssue,
        certSignerIds: stored,
      },
    });
    for (const r of data.required) {
      await tx.assessment.updateMany({
        where: { id: r.id, courseId: course.id, kind: { in: ["TASK", "QUIZ"] } },
        data: { required: r.required },
      });
    }
    await recordAudit(
      {
        actorId: user.id,
        action: "UPDATE_CERTIFICATE_SETTINGS",
        target: { type: "Course", id: course.id },
        organizationId: course.organizationId,
        metadata: { ...data, signerIds: stored },
      },
      tx,
    );
  });
  return course;
}
