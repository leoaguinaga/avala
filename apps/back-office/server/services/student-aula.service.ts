import "server-only";

import { cache } from "react";
import type { Prisma } from "@prisma/client";
import { db } from "@/server/db";
import { recordAudit } from "@/server/audit";
import { userSpaces } from "@/server/org-access";
import { AuthorizationError, requireAuth, type SessionContext } from "@/server/policies";
import { BLOCK_NOUN, blockWindows, progressLabel, type BlockWindow } from "@/lib/block-schedule";
import {
  assessmentState,
  blockStates,
  canSubmit,
  certificateProgress,
  finalScore,
  isBlockOpen,
  taskDueAt,
} from "@/lib/aula-rules";
import { detectProvider, embedUrl, liveState, providerLabel } from "@/lib/resource-links";
import { buildSessions } from "@/lib/aula-sessions";
import { cleanRichDoc, richDocFromText } from "@/lib/rich-doc";
import { dayMonth } from "@/lib/dates-es";
import { firstNameOf } from "@/lib/first-name";
import { orgInitials } from "@/lib/org-initials";
import { siteHref } from "@/lib/site-url";
import { maskedDni } from "@/lib/panel-format";
import type {
  AccountData,
  AgendaItem,
  AulaAccess,
  AulaAssessment,
  AulaBlock,
  AulaCourse,
  AulaLive,
  AulaSession,
  AulaResource,
  AulaShell,
  CertificatesData,
  CourseCard,
  HelpData,
  HomeData,
  MyQuestion,
  OrgBrand,
  QuestionTopic,
  StudentCertificate,
  TaskRow,
} from "@/features/aula/types";

/**
 * Aula del alumno (plan 005). Todas las lecturas parten de las matrículas del usuario: el alumno
 * solo ve cursos donde está matriculado, en cualquier organización.
 */

// -----------------------------------------------------------------------------
// Carga
// -----------------------------------------------------------------------------

const enrollmentInclude = {
  course: {
    include: {
      organization: {
        select: { name: true, slug: true, initials: true, accentColor: true, logoUrl: true },
      },
      instructor: { select: { name: true } },
      modules: {
        orderBy: { order: "asc" },
        include: {
          lessons: {
            orderBy: { order: "asc" },
            include: {
              attachments: { orderBy: [{ order: "asc" }, { createdAt: "asc" }] },
              questions: { orderBy: [{ order: "asc" }, { createdAt: "asc" }] },
            },
          },
          sessions: { orderBy: [{ order: "asc" }, { createdAt: "asc" }] },
        },
      },
      assessments: { orderBy: { createdAt: "asc" } },
    },
  },
  group: {
    include: {
      instructor: { select: { name: true } },
      liveClasses: { orderBy: { startsAt: "asc" } },
    },
  },
  progress: { select: { lessonId: true } },
  submissions: true,
  certificate: { select: { code: true, status: true } },
} satisfies Prisma.EnrollmentInclude;

type LoadedEnrollment = Prisma.EnrollmentGetPayload<{ include: typeof enrollmentInclude }>;

/**
 * Matrículas del alumno con todo el árbol del curso. Es la lectura más pesada del aula y la piden el
 * armazón (layout) y la página en el mismo render: memoizada por petición, sale una sola vez.
 */
const loadEnrollments = cache((userId: string) =>
  db.enrollment.findMany({
    where: { userId },
    include: enrollmentInclude,
    orderBy: [{ lastAccessAt: { sort: "desc", nulls: "last" } }, { createdAt: "desc" }],
  }),
);

function brand(org: LoadedEnrollment["course"]["organization"]): OrgBrand {
  return {
    name: org.name,
    slug: org.slug,
    initials: orgInitials(org.name, org.initials),
    accentColor: org.accentColor,
    logoUrl: org.logoUrl,
  };
}

const isActive = (e: { status: string }) => e.status === "ACTIVE" || e.status === "COMPLETED";

// -----------------------------------------------------------------------------
// Construcción del aula de una matrícula (pura respecto de `now`)
// -----------------------------------------------------------------------------

export function buildCourse(e: LoadedEnrollment, now: Date): AulaCourse {
  const course = e.course;
  const label = course.blockLabel;
  const windows: (BlockWindow | null)[] = e.group
    ? blockWindows({
        label,
        count: course.modules.length,
        startsAt: e.group.startsAt,
        endsAt: e.group.endsAt,
      })
    : course.modules.map(() => null);
  const states = blockStates(windows, now);
  const reviewedSet = new Set(e.progress.map((p) => p.lessonId));

  const blockById = new Map<
    string,
    { index: number; title: string; opensAt: Date | null; open: boolean }
  >();
  course.modules.forEach((m, i) =>
    blockById.set(m.id, {
      index: i,
      title: m.title,
      opensAt: windows[i]?.opensAt ?? null,
      open: isBlockOpen(states[i]),
    }),
  );

  const KIND_ORDER = { TASK: 0, QUIZ: 1, EXAM: 2 } as const;
  const sorted = [...course.assessments].sort((x, y) => {
    const bx = x.moduleId ? (blockById.get(x.moduleId)?.index ?? 99) : 99;
    const by = y.moduleId ? (blockById.get(y.moduleId)?.index ?? 99) : 99;
    return (
      bx - by ||
      KIND_ORDER[x.kind] - KIND_ORDER[y.kind] ||
      x.createdAt.getTime() - y.createdAt.getTime()
    );
  });
  const assessments: AulaAssessment[] = sorted.map((a) => {
    const block = a.moduleId ? blockById.get(a.moduleId) : undefined;
    const sub = e.submissions
      .filter((s) => s.assessmentId === a.id)
      .sort((x, y) => y.submittedAt.getTime() - x.submittedAt.getTime())[0];
    const dueAt = a.kind === "TASK" ? taskDueAt(block?.opensAt ?? null, a.dueDays) : null;
    const state = assessmentState({
      kind: a.kind,
      blockOpen: block ? block.open : true,
      dueAt,
      passingScore: a.passingScore,
      submission: sub ? { status: sub.status, score: sub.score } : null,
      now,
    });
    return {
      id: a.id,
      title: a.title,
      description: a.description,
      kind: a.kind,
      required: a.kind === "EXAM" ? true : a.required,
      passingScore: a.passingScore,
      blockId: a.moduleId,
      blockTitle: block?.title ?? null,
      dueAt: dueAt?.toISOString() ?? null,
      state,
      canSubmit: canSubmit(state, a.kind),
      submission: sub
        ? {
            contentUrlOrText: sub.contentUrlOrText,
            score: sub.score,
            feedback: sub.feedback,
            status: sub.status,
            submittedAt: sub.submittedAt.toISOString(),
            gradedAt: sub.gradedAt?.toISOString() ?? null,
          }
        : null,
    };
  });

  const blocks: AulaBlock[] = course.modules.map((m, i) => {
    const open = isBlockOpen(states[i]);
    return {
      id: m.id,
      index: i,
      title: m.title,
      opensAt: windows[i]?.opensAt.toISOString() ?? null,
      closesAt: windows[i]?.closesAt.toISOString() ?? null,
      state: states[i],
      // Un bloque cerrado no expone sus enlaces.
      resources: open
        ? m.lessons
            .filter((l) => l.kind !== "LIVE")
            .map((l): AulaResource => ({
              id: l.id,
              title: l.title,
              kind: l.kind,
              description: l.description,
              body: cleanRichDoc(l.body) ?? richDocFromText(l.description),
              attachments: l.attachments.map((a) => ({
                id: a.id,
                title: a.title,
                url: a.url,
                provider: providerLabel(a.url),
              })),
              questions: l.questions.map((q) => ({
                id: q.id,
                kind: q.kind,
                prompt: q.prompt,
                options: q.options,
                correct: q.correct,
                explanation: q.explanation,
              })),
              url: l.url,
              startsAt: l.startsAt?.toISOString() ?? null,
              durationMin: l.durationMin,
              reviewed: reviewedSet.has(l.id),
              provider: providerLabel(l.url),
              embed: embedUrl(l.url),
              mayBePrivate: ["drive", "docs"].includes(detectProvider(l.url) ?? ""),
            }))
        : [],
      assessments: assessments.filter((a) => a.blockId === m.id),
    };
  });

  // Clases en vivo del grupo (D2): una por bloque con el enlace que pegó la organización.
  const groupLives: AulaLive[] = (e.group?.liveClasses ?? []).map((c) => {
    const block = c.moduleId ? blockById.get(c.moduleId) : undefined;
    const open = block ? block.open : true;
    return {
      id: c.id,
      title: block ? `Clase en vivo · ${block.title}` : "Clase en vivo",
      blockTitle: block?.title ?? e.group?.name ?? "",
      startsAt: c.startsAt.toISOString(),
      durationMin: c.durationMin,
      url: open ? c.url : null,
      provider: providerLabel(c.url),
      state: liveState(c.startsAt, c.durationMin, now),
    };
  });

  const lives: AulaLive[] = course.modules
    .flatMap((m, i) =>
      m.lessons
        .filter((l) => l.kind === "LIVE")
        .map((l) => ({ l, m, open: isBlockOpen(states[i]) })),
    )
    .map(({ l, m, open }) => ({
      id: l.id,
      title: l.title,
      blockTitle: m.title,
      startsAt: l.startsAt?.toISOString() ?? null,
      durationMin: l.durationMin,
      // El enlace de la sala se ve desde que se abre su bloque.
      url: open ? l.url : null,
      provider: providerLabel(l.url),
      state: liveState(l.startsAt, l.durationMin, now),
    }))
    .concat(groupLives)
    .sort((a, b) => (a.startsAt ?? "9").localeCompare(b.startsAt ?? "9"));

  // Plan 006: sesiones (una página por sesión). Las clases del grupo van a la 1.ª sesión del bloque.
  const sessions: AulaSession[] = buildSessions(
    course.modules.map((m) => ({
      id: m.id,
      title: m.title,
      sessions: m.sessions.map((x) => ({ id: x.id, title: x.title })),
      lessons: m.lessons.map((l) => ({ id: l.id, sessionId: l.sessionId })),
      assessments: course.assessments
        .filter((a) => a.moduleId === m.id)
        .map((a) => ({ id: a.id, sessionId: a.sessionId })),
      liveIds: [
        ...m.lessons.filter((l) => l.kind === "LIVE").map((l) => l.id),
        ...(e.group?.liveClasses ?? []).filter((c) => c.moduleId === m.id).map((c) => c.id),
      ],
    })),
  ).map((x) => ({ ...x, state: states[x.blockIndex] ?? "open" }));

  const allResources = course.modules.flatMap((m) => m.lessons.filter((l) => l.kind !== "LIVE"));
  const reviewed = allResources.filter((l) => reviewedSet.has(l.id)).length;
  const total = allResources.length;

  const certificate = certificateProgress({
    rule: {
      lessons: course.certRequireLessons,
      quizzes: course.certRequireQuizzes,
      tasks: course.certRequireTasks,
      exam: course.certRequireExam,
    },
    lessons: { total, reviewed },
    assessments: assessments.map((a) => ({
      id: a.id,
      title: a.title,
      kind: a.kind,
      required: a.required,
      approved: a.state === "approved",
    })),
    grade: { min: course.certMinGrade, value: finalScore(course.assessments, e.submissions) },
  });

  return {
    slug: course.slug,
    title: course.title,
    summary: course.summary,
    org: brand(course.organization),
    // El docente del grupo da las clases y califica; si no hay, el dueño del contenido.
    instructorName: e.group?.instructor?.name ?? course.instructor.name,
    group: e.group
      ? {
          name: e.group.name,
          scheduleLabel: e.group.scheduleLabel,
          startsAt: e.group.startsAt.toISOString(),
          endsAt: e.group.endsAt?.toISOString() ?? null,
        }
      : null,
    blockNoun: BLOCK_NOUN[label],
    enrollmentId: e.id,
    enrollmentStatus: e.status === "COMPLETED" ? "COMPLETED" : "ACTIVE",
    where: whereLabel(e, windows, now),
    progress: { reviewed, total, percent: total > 0 ? Math.round((reviewed / total) * 100) : 0 },
    blocks,
    sessions,
    assessments,
    lives,
    roomUrl: course.liveSessionUrl,
    certificate,
    issuedCertificate: e.certificate
      ? { code: e.certificate.code, status: e.certificate.status }
      : null,
  };
}

function whereLabel(e: LoadedEnrollment, windows: (BlockWindow | null)[], now: Date): string {
  if (e.status === "COMPLETED") return "finalizado";
  const real = windows.filter((w): w is BlockWindow => w !== null);
  if (real.length === 0) return e.group ? "sin bloques" : "a tu ritmo";
  return progressLabel({
    label: e.course.blockLabel,
    windows: real,
    at: now,
    formatDate: dayMonth,
  });
}

function enrollmentHref(e: LoadedEnrollment): string | null {
  return e.accessToken ? siteHref(`/m/${e.accessToken}`) : null;
}

function toCard(e: LoadedEnrollment, now: Date): CourseCard {
  const base = {
    slug: e.course.slug,
    title: e.course.title,
    org: brand(e.course.organization),
    groupName: e.group?.name ?? null,
    scheduleLabel: e.group?.scheduleLabel ?? null,
    enrollmentHref: null as string | null,
    observedReason: null as string | null,
    reservedUntil: null as string | null,
    hasCertificate: !!e.certificate,
  };
  if (!isActive(e)) {
    return {
      ...base,
      where: e.group ? `empieza el ${dayMonth(e.group.startsAt)}` : "",
      state: e.status === "OBSERVED" ? "observed" : "pending",
      progress: { reviewed: 0, total: 0, percent: 0 },
      next: null,
      enrollmentHref: enrollmentHref(e),
      observedReason: e.observedReason,
      reservedUntil: e.reservedUntil?.toISOString() ?? null,
    };
  }
  const c = buildCourse(e, now);
  let next: CourseCard["next"] = null;
  for (const b of c.blocks) {
    const r = b.resources.find((x) => !x.reviewed);
    if (r) {
      next = { title: r.title, blockTitle: `${c.blockNoun.one} ${b.index + 1} · ${b.title}` };
      break;
    }
  }
  const notStarted = c.blocks.length > 0 && c.blocks.every((b) => b.state === "upcoming");
  return {
    ...base,
    where: c.where,
    state: e.status === "COMPLETED" ? "finished" : notStarted ? "not_started" : "in_progress",
    progress: c.progress,
    next,
  };
}

// -----------------------------------------------------------------------------
// Armazón, Inicio y Mis cursos
// -----------------------------------------------------------------------------

export async function getAulaShell(session: SessionContext | null | undefined): Promise<AulaShell> {
  const user = requireAuth(session);
  const now = new Date();
  const [enrollments, spaces] = await Promise.all([loadEnrollments(user.id), userSpaces(user.id)]);
  const active = enrollments.filter(isActive);
  const tasksDue = active
    .filter((e) => e.status === "ACTIVE")
    .flatMap((e) => buildCourse(e, now).assessments)
    .filter((a) => a.state === "todo" || a.state === "overdue" || a.state === "observed").length;
  const name = user.name || "Alumno";
  return {
    user: {
      name,
      firstName: firstNameOf(name, "Alumno"),
      email: user.email,
      initials:
        name
          .split(/\s+/)
          .filter(Boolean)
          .slice(0, 2)
          .map((w) => w[0]?.toUpperCase())
          .join("") || "A",
    },
    courses: active.map((e) => ({
      slug: e.course.slug,
      title: e.course.title,
      org: brand(e.course.organization),
    })),
    tasksDue,
    canSwitchSpace: spaces.memberships.length > 1,
  };
}

export async function listStudentCourses(
  session: SessionContext | null | undefined,
  now = new Date(),
): Promise<CourseCard[]> {
  const user = requireAuth(session);
  const enrollments = await loadEnrollments(user.id);
  const order: Record<CourseCard["state"], number> = {
    observed: 0,
    pending: 1,
    in_progress: 2,
    not_started: 3,
    finished: 4,
  };
  return enrollments.map((e) => toCard(e, now)).sort((a, b) => order[a.state] - order[b.state]);
}

function taskRows(e: LoadedEnrollment, c: AulaCourse): TaskRow[] {
  return c.assessments.map((a) => ({
    ...a,
    courseSlug: c.slug,
    courseTitle: c.title,
    org: brand(e.course.organization),
  }));
}

export async function getStudentHome(
  session: SessionContext | null | undefined,
  now = new Date(),
): Promise<HomeData> {
  const user = requireAuth(session);
  const enrollments = await loadEnrollments(user.id);
  const active = enrollments.filter((e) => e.status === "ACTIVE");
  const built = active.map((e) => ({ e, c: buildCourse(e, now) }));

  // Continúa: el último curso abierto que tiene algo por revisar.
  const cards = active.map((e) => toCard(e, now));
  const cont = cards.find((c) => c.next && c.state === "in_progress") ?? cards[0] ?? null;

  const due = built
    .flatMap(({ e, c }) => taskRows(e, c))
    .filter((t) => t.state === "todo" || t.state === "overdue" || t.state === "observed")
    .sort((a, b) => (a.dueAt ?? "9").localeCompare(b.dueAt ?? "9"))
    .slice(0, 5);

  const lives = agendaFrom(built)
    .filter((i) => i.kind === "live" && i.liveState !== "past")
    .slice(0, 3);

  return {
    firstName: firstNameOf(user.name, "Alumno"),
    continue: cont,
    lives,
    due,
    pending: enrollments.filter((e) => !isActive(e)).map((e) => toCard(e, now)),
    courseCount: enrollments.length,
  };
}

// -----------------------------------------------------------------------------
// Aula de un curso
// -----------------------------------------------------------------------------

export async function getCourseAula(
  session: SessionContext | null | undefined,
  slug: string,
  now = new Date(),
): Promise<AulaAccess | null> {
  const user = requireAuth(session);
  // Lo normal es entrar a un curso propio: una sola consulta (la matrícula con todo el árbol). Solo
  // sin matrícula se busca el curso, para el aviso «no estás matriculado».
  const e = await db.enrollment.findFirst({
    where: { userId: user.id, course: { slug } },
    include: enrollmentInclude,
  });
  if (!e) {
    const course = await db.course.findUnique({
      where: { slug },
      select: {
        title: true,
        organization: {
          select: { name: true, slug: true, initials: true, accentColor: true, logoUrl: true },
        },
      },
    });
    if (!course) return null;
    const org = brand(course.organization);
    return {
      kind: "not-enrolled",
      title: course.title,
      org,
      courseHref: siteHref(`/o/${org.slug}/cursos/${slug}`),
    };
  }
  const course = e.course;
  const org = brand(course.organization);
  if (!isActive(e)) {
    return {
      kind: "pending",
      title: course.title,
      org,
      status: e.status === "OBSERVED" ? "OBSERVED" : "PENDING",
      observedReason: e.observedReason,
      reservedUntil: e.reservedUntil?.toISOString() ?? null,
      enrollmentHref: enrollmentHref(e),
    };
  }

  // Último acceso (panel docente), como mucho una escritura cada 10 minutos.
  if (!e.lastAccessAt || now.getTime() - e.lastAccessAt.getTime() > 10 * 60_000) {
    await db.enrollment
      .update({ where: { id: e.id }, data: { lastAccessAt: now } })
      .catch(() => undefined);
  }

  return { kind: "granted", course: buildCourse(e, now) };
}

// -----------------------------------------------------------------------------
// Tareas y calendario
// -----------------------------------------------------------------------------

export async function listStudentTasks(
  session: SessionContext | null | undefined,
  now = new Date(),
): Promise<TaskRow[]> {
  const user = requireAuth(session);
  const enrollments = (await loadEnrollments(user.id)).filter(isActive);
  return enrollments
    .flatMap((e) =>
      taskRows(e, buildCourse(e, now)).filter(
        // De un curso finalizado solo queda lo que entregó (con su nota).
        (t) => e.status === "ACTIVE" || t.submission !== null,
      ),
    )
    .filter((t) => t.state !== "locked" || t.dueAt)
    .sort((a, b) => (a.dueAt ?? "9").localeCompare(b.dueAt ?? "9"));
}

function agendaFrom(built: { e: LoadedEnrollment; c: AulaCourse }[]): AgendaItem[] {
  const items: AgendaItem[] = [];
  for (const { e, c } of built) {
    const org = brand(e.course.organization);
    const base = { courseSlug: c.slug, courseTitle: c.title, org };
    for (const l of c.lives) {
      if (!l.startsAt) continue;
      items.push({
        ...base,
        id: `live-${l.id}`,
        kind: "live",
        at: l.startsAt,
        title: l.title,
        detail: [l.provider, l.blockTitle].filter(Boolean).join(" · "),
        href: `/aula/cursos/${c.slug}/en-vivo`,
        url: l.url,
        liveState: l.state,
      });
    }
    for (const a of c.assessments) {
      if (!a.dueAt || a.state === "approved" || a.state === "submitted") continue;
      items.push({
        ...base,
        id: `due-${a.id}`,
        kind: "due",
        at: a.dueAt,
        title: a.title,
        detail: `Plazo de entrega · nota mínima ${a.passingScore}/20`,
        href: `/aula/cursos/${c.slug}/evaluaciones#${a.id}`,
      });
    }
    for (const b of c.blocks) {
      if (!b.opensAt || b.state !== "upcoming") continue;
      items.push({
        ...base,
        id: `block-${b.id}`,
        kind: "block",
        at: b.opensAt,
        title: `Se abre ${c.blockNoun.one.toLowerCase()} ${b.index + 1}`,
        detail: b.title,
        href: `/aula/cursos/${c.slug}`,
      });
    }
  }
  return items.sort((a, b) => a.at.localeCompare(b.at));
}

/** Agenda desde hoy (o desde `from`) hasta `days` días después; incluye clases en curso. */
export async function getStudentAgenda(
  session: SessionContext | null | undefined,
  { now = new Date(), days = 28 }: { now?: Date; days?: number } = {},
): Promise<AgendaItem[]> {
  const user = requireAuth(session);
  const enrollments = (await loadEnrollments(user.id)).filter((e) => e.status === "ACTIVE");
  const built = enrollments.map((e) => ({ e, c: buildCourse(e, now) }));
  const until = now.getTime() + days * 86_400_000;
  return agendaFrom(built).filter((i) => {
    const t = new Date(i.at).getTime();
    if (i.kind === "live" && i.liveState === "live") return true;
    if (i.kind === "due") return t <= until; // los vencidos sin entregar siguen visibles
    return t >= now.getTime() - 60 * 60_000 && t <= until;
  });
}

// -----------------------------------------------------------------------------
// Certificados
// -----------------------------------------------------------------------------

export async function getStudentCertificates(
  session: SessionContext | null | undefined,
  now = new Date(),
): Promise<CertificatesData> {
  const user = requireAuth(session);
  const enrollments = (await loadEnrollments(user.id)).filter(isActive);
  const certs = await db.certificate.findMany({
    where: { enrollment: { userId: user.id } },
    orderBy: { issuedAt: "desc" },
    include: {
      enrollment: {
        select: {
          course: {
            select: {
              slug: true,
              title: true,
              hours: true,
              organization: {
                select: {
                  name: true,
                  slug: true,
                  initials: true,
                  accentColor: true,
                  logoUrl: true,
                },
              },
            },
          },
        },
      },
    },
  });

  const issued: StudentCertificate[] = certs.map((c) => ({
    code: c.code,
    status: c.status,
    issuedAt: c.issuedAt.toISOString(),
    expiresAt: c.expiresAt?.toISOString() ?? null,
    revocationReason: c.showRevokeReason ? c.revocationReason : null,
    courseTitle: c.enrollment.course.title,
    courseSlug: c.enrollment.course.slug,
    hours: c.hours || c.enrollment.course.hours,
    grade: c.grade != null ? Number(c.grade) : null,
    org: brand(c.enrollment.course.organization),
    verifyUrl: siteHref(`/v/${c.code}`),
    pdfUrl: `/api/v1/public/certificates/${c.code}/pdf`,
  }));

  const waiting: CertificatesData["waiting"] = [];
  const inProgress: CertificatesData["inProgress"] = [];
  for (const e of enrollments) {
    if (e.certificate) continue;
    const c = buildCourse(e, now);
    const item = { slug: c.slug, title: c.title, org: c.org };
    if (c.certificate.met || e.status === "COMPLETED") waiting.push(item);
    else inProgress.push({ ...item, missing: c.certificate.missing });
  }
  return { issued, waiting, inProgress };
}

// -----------------------------------------------------------------------------
// Ayuda
// -----------------------------------------------------------------------------

export async function getStudentHelp(
  session: SessionContext | null | undefined,
): Promise<HelpData> {
  const user = requireAuth(session);
  // Las matrículas ya las cargó el armazón del aula en este render (memo por petición).
  const [tickets, loaded] = await Promise.all([
    db.ticket.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        subject: true,
        message: true,
        category: true,
        status: true,
        createdAt: true,
        answer: true,
        answeredAt: true,
        course: { select: { title: true } },
        organization: { select: { name: true } },
      },
    }),
    loadEnrollments(user.id),
  ]);
  const enrollments = [...loaded].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return {
    questions: tickets.map((t): MyQuestion => ({
      id: t.id,
      subject: t.subject,
      message: t.message,
      category: t.category,
      courseTitle: t.course?.title ?? null,
      orgName: t.organization?.name ?? null,
      createdAt: t.createdAt.toISOString(),
      answer: t.answer,
      answeredAt: t.answeredAt?.toISOString() ?? null,
      status: t.answer ? "answered" : t.status === "CLOSED" ? "closed" : "open",
    })),
    courses: enrollments.map((e) => ({
      slug: e.course.slug,
      title: e.course.title,
      orgName: e.course.organization.name,
    })),
  };
}

/**
 * Pregunta del alumno. Va a la organización del curso: el contenido lo ve también su docente; pago y
 * certificado, solo la organización. Sin curso → Soporte de Avala (organizationId nulo).
 */
export async function askQuestion(
  session: SessionContext | null | undefined,
  input: { courseSlug: string | null; topic: QuestionTopic; subject: string; message: string },
) {
  const user = requireAuth(session);
  const subject = input.subject.trim();
  const message = input.message.trim();
  if (subject.length < 5)
    throw new AuthorizationError("Escribe un asunto de al menos 5 caracteres.", 400);
  if (message.length < 10)
    throw new AuthorizationError("Cuéntanos un poco más (al menos 10 caracteres).", 400);
  if (!["CONTENT", "PAYMENT", "CERTIFICATE", "OTHER"].includes(input.topic))
    throw new AuthorizationError("Elige un tema.", 400);

  let organizationId: string | null = null;
  let courseId: string | null = null;
  if (input.courseSlug) {
    const e = await db.enrollment.findFirst({
      where: { userId: user.id, course: { slug: input.courseSlug } },
      select: { course: { select: { id: true, organizationId: true } } },
    });
    if (!e) throw new AuthorizationError("No estás matriculado en ese curso.", 403);
    organizationId = e.course.organizationId;
    courseId = e.course.id;
  } else if (input.topic === "CONTENT") {
    throw new AuthorizationError("Elige el curso de tu pregunta.", 400);
  }

  return db.ticket.create({
    data: {
      userId: user.id,
      organizationId,
      courseId,
      category: input.topic,
      subject: subject.slice(0, 140),
      message: message.slice(0, 4000),
    },
    select: { id: true },
  });
}

/** «Avisar al docente»: un recurso de Drive no carga (suele ser privado). */
export async function reportResource(
  session: SessionContext | null | undefined,
  input: { courseSlug: string; lessonId: string },
) {
  const user = requireAuth(session);
  const lesson = await db.lesson.findFirst({
    where: { id: input.lessonId, module: { course: { slug: input.courseSlug } } },
    select: {
      title: true,
      url: true,
      module: { select: { title: true, course: { select: { id: true, organizationId: true } } } },
    },
  });
  if (!lesson) throw new AuthorizationError("Recurso no encontrado.", 404);
  const course = lesson.module.course;
  const enrolled = await db.enrollment.findFirst({
    where: { userId: user.id, courseId: course.id, status: { in: ["ACTIVE", "COMPLETED"] } },
    select: { id: true },
  });
  if (!enrolled) throw new AuthorizationError("No tienes acceso a este curso.", 403);

  const subject = `No puedo abrir «${lesson.title}»`.slice(0, 140);
  const already = await db.ticket.findFirst({
    where: { userId: user.id, courseId: course.id, subject, status: "OPEN", answer: null },
    select: { id: true },
  });
  if (already) return { id: already.id, duplicate: true };

  const t = await db.ticket.create({
    data: {
      userId: user.id,
      organizationId: course.organizationId,
      courseId: course.id,
      category: "CONTENT",
      subject,
      message: `El recurso «${lesson.title}» (${lesson.module.title}) no carga o pide permiso de acceso. Es probable que el archivo no esté compartido como «Cualquier persona con el enlace».\n\nEnlace: ${lesson.url ?? "sin enlace"}`,
    },
    select: { id: true },
  });
  return { id: t.id, duplicate: false };
}

// -----------------------------------------------------------------------------
// Cuenta
// -----------------------------------------------------------------------------

export async function getAccount(session: SessionContext | null | undefined): Promise<AccountData> {
  const user = requireAuth(session);
  const u = await db.user.findUnique({
    where: { id: user.id },
    select: {
      name: true,
      email: true,
      phone: true,
      documentType: true,
      documentNumber: true,
      dniVerifiedAt: true,
      notifyEmail: true,
      notifyWhatsapp: true,
      createdAt: true,
    },
  });
  if (!u) throw new AuthorizationError("Usuario no encontrado.", 404);
  return {
    name: u.name,
    email: u.email,
    phone: u.phone,
    documentType: u.documentType,
    documentMasked: u.documentNumber ? maskedDni(u.documentType, u.documentNumber) : null,
    dniVerified: !!u.dniVerifiedAt,
    notifyEmail: u.notifyEmail,
    notifyWhatsapp: u.notifyWhatsapp,
    createdAt: u.createdAt.toISOString(),
  };
}

export async function updateAccount(
  session: SessionContext | null | undefined,
  input: { phone?: string | null; notifyEmail?: boolean; notifyWhatsapp?: boolean },
) {
  const user = requireAuth(session);
  const data: Prisma.UserUpdateInput = {};
  if (input.phone !== undefined) {
    const digits = (input.phone ?? "").replace(/\D/g, "");
    if (digits && !/^9\d{8}$/.test(digits))
      throw new AuthorizationError("El celular debe tener 9 dígitos y empezar con 9.", 400);
    data.phone = digits || null;
  }
  if (input.notifyEmail !== undefined) data.notifyEmail = input.notifyEmail;
  if (input.notifyWhatsapp !== undefined) data.notifyWhatsapp = input.notifyWhatsapp;
  await db.user.update({ where: { id: user.id }, data });
}

/**
 * Eliminar la cuenta no borra en el acto: los certificados emitidos deben seguir verificándose. Se
 * registra una solicitud a Soporte de Avala, que la atiende.
 */
export async function requestAccountDeletion(
  session: SessionContext | null | undefined,
  reason: string,
) {
  const user = requireAuth(session);
  const open = await db.ticket.findFirst({
    where: { userId: user.id, organizationId: null, subject: "Eliminar mi cuenta", status: "OPEN" },
    select: { id: true },
  });
  if (open) return { id: open.id, duplicate: true };
  const t = await db.ticket.create({
    data: {
      userId: user.id,
      organizationId: null,
      category: "OTHER",
      subject: "Eliminar mi cuenta",
      message: `Solicito eliminar mi cuenta de Avala.${reason.trim() ? `\n\nMotivo: ${reason.trim().slice(0, 1000)}` : ""}`,
    },
    select: { id: true },
  });
  await recordAudit({
    actorId: user.id,
    action: "REQUEST_ACCOUNT_DELETION",
    target: { type: "User", id: user.id },
    metadata: { ticketId: t.id },
  });
  return { id: t.id, duplicate: false };
}
