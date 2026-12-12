import "server-only";

import { Prisma } from "@prisma/client";
import { db } from "@/server/db";
import { recordAudit } from "@/server/audit";
import { cleanRichDoc, richDocText } from "@/lib/rich-doc";
import { requireOrgRole } from "@/server/org-access";
import {
  AuthorizationError,
  ORG_ADMIN_ROLES,
  assertCanEditCourse,
  assertCanTeachGroup,
  assertOrgAdmin,
  isOrgAdmin,
  requireAuth,
  type SessionContext,
} from "@/server/policies";
import type { BlockLabel } from "@/lib/block-schedule";

/**
 * Escrituras del panel docente (plan 004 §4): constructor de bloques (P3), evaluaciones (P4),
 * calificación (P7) y Ayuda (P17d). Agregar y borrar recursos sigue en course-management.service.
 */

const BLOCK_LABELS: BlockLabel[] = ["WEEK", "UNIT", "MODULE"];

async function editableCourse(session: SessionContext | null | undefined, courseId: string) {
  requireAuth(session);
  const course = await db.course.findUnique({
    where: { id: courseId },
    select: { id: true, slug: true, organizationId: true, instructorId: true },
  });
  if (!course) throw new AuthorizationError("Curso no encontrado", 404);
  const access = await requireOrgRole(session, course.organizationId);
  const user = assertCanEditCourse(access, course);
  return { course, access, user };
}

async function editableModule(session: SessionContext | null | undefined, moduleId: string) {
  const mod = await db.module.findUnique({
    where: { id: moduleId },
    select: { id: true, courseId: true, order: true, title: true },
  });
  if (!mod) throw new AuthorizationError("Bloque no encontrado", 404);
  const ctx = await editableCourse(session, mod.courseId);
  return { ...ctx, mod };
}

function cleanTitle(title: string, min = 3, what = "El título") {
  const t = title.trim().replace(/\s+/g, " ");
  if (t.length < min)
    throw new AuthorizationError(`${what} debe tener al menos ${min} caracteres`, 400);
  if (t.length > 140) throw new AuthorizationError(`${what} es demasiado largo`, 400);
  return t;
}

function optionalInt(value: number | null | undefined, min: number, max: number, what: string) {
  if (value == null || Number.isNaN(value)) return null;
  const n = Math.round(value);
  if (n < min || n > max)
    throw new AuthorizationError(`${what} debe estar entre ${min} y ${max}`, 400);
  return n;
}

function score20(value: number, what = "La nota mínima") {
  const n = Math.round(value);
  if (Number.isNaN(n) || n < 0 || n > 20) throw new AuthorizationError(`${what} va de 0 a 20`, 400);
  return n;
}

// -----------------------------------------------------------------------------
// P3 · Bloques y recursos
// -----------------------------------------------------------------------------

export async function setBlockLabel(
  session: SessionContext | null | undefined,
  courseId: string,
  label: BlockLabel,
) {
  if (!BLOCK_LABELS.includes(label))
    throw new AuthorizationError("Nombre de bloque no válido", 400);
  const { course } = await editableCourse(session, courseId);
  await db.course.update({ where: { id: course.id }, data: { blockLabel: label } });
  return course;
}

export async function renameBlock(
  session: SessionContext | null | undefined,
  moduleId: string,
  title: string,
) {
  const { mod, course } = await editableModule(session, moduleId);
  await db.module.update({ where: { id: mod.id }, data: { title: cleanTitle(title) } });
  return course;
}

/** Borra un bloque con sus recursos. Sus quizzes y tareas pasan a ser del curso (no se pierden notas). */
export async function deleteBlock(session: SessionContext | null | undefined, moduleId: string) {
  const { mod, course, user } = await editableModule(session, moduleId);
  await db.module.delete({ where: { id: mod.id } });
  await recordAudit({
    actorId: user.id,
    action: "DELETE_MODULE",
    target: { type: "Module", id: mod.id },
    organizationId: course.organizationId,
    metadata: { courseId: course.id, title: mod.title },
  });
  return course;
}

// -----------------------------------------------------------------------------
// Plan 006 · Sesiones dentro de un bloque (una página por sesión en el aula)
// -----------------------------------------------------------------------------

/**
 * Agrega una sesión al bloque. Si es la primera, los recursos y evaluaciones del bloque pasan a ella
 * (antes el bloque era una sola sesión implícita y así no cambia lo que ve el alumno).
 */
export async function addSession(
  session: SessionContext | null | undefined,
  moduleId: string,
  title: string,
) {
  const { mod, course } = await editableModule(session, moduleId);
  const clean = cleanTitle(title, 3, "El nombre de la sesión");
  await db.$transaction(async (tx) => {
    const count = await tx.blockSession.count({ where: { moduleId: mod.id } });
    const created = await tx.blockSession.create({
      data: { moduleId: mod.id, title: clean, order: count + 1 },
      select: { id: true },
    });
    if (count === 0) {
      await tx.lesson.updateMany({ where: { moduleId: mod.id }, data: { sessionId: created.id } });
      await tx.assessment.updateMany({
        where: { moduleId: mod.id },
        data: { sessionId: created.id },
      });
    }
  });
  return course;
}

async function editableSession(session: SessionContext | null | undefined, sessionId: string) {
  const s = await db.blockSession.findUnique({
    where: { id: sessionId },
    select: { id: true, moduleId: true, order: true, title: true },
  });
  if (!s) throw new AuthorizationError("Sesión no encontrada", 404);
  const ctx = await editableModule(session, s.moduleId);
  return { ...ctx, blockSession: s };
}

export async function renameSession(
  session: SessionContext | null | undefined,
  sessionId: string,
  title: string,
) {
  const { blockSession, course } = await editableSession(session, sessionId);
  await db.blockSession.update({
    where: { id: blockSession.id },
    data: { title: cleanTitle(title, 3, "El nombre de la sesión") },
  });
  return course;
}

/**
 * Borra una sesión. Sus recursos y evaluaciones pasan a la sesión anterior (o a la siguiente si era
 * la primera); si era la única, el bloque vuelve a ser una sola sesión implícita.
 */
export async function deleteSession(session: SessionContext | null | undefined, sessionId: string) {
  const { blockSession, course } = await editableSession(session, sessionId);
  await db.$transaction(async (tx) => {
    const siblings = await tx.blockSession.findMany({
      where: { moduleId: blockSession.moduleId },
      orderBy: [{ order: "asc" }, { createdAt: "asc" }],
      select: { id: true },
    });
    const i = siblings.findIndex((x) => x.id === blockSession.id);
    const rest = siblings.filter((x) => x.id !== blockSession.id);
    const target = rest.length === 0 ? null : (siblings[i - 1] ?? siblings[i + 1])!.id;
    await tx.lesson.updateMany({
      where: { sessionId: blockSession.id },
      data: { sessionId: target },
    });
    await tx.assessment.updateMany({
      where: { sessionId: blockSession.id },
      data: { sessionId: target },
    });
    await tx.blockSession.delete({ where: { id: blockSession.id } });
    for (const [k, x] of rest.entries()) {
      await tx.blockSession.update({ where: { id: x.id }, data: { order: k + 1 } });
    }
  });
  return course;
}

/** Pasa un recurso o una evaluación a otra sesión de su mismo bloque. */
export async function moveToSession(
  session: SessionContext | null | undefined,
  item: { kind: "lesson" | "assessment"; id: string },
  sessionId: string,
) {
  const { blockSession, course } = await editableSession(session, sessionId);
  if (item.kind === "lesson") {
    const n = await db.lesson.updateMany({
      where: { id: item.id, moduleId: blockSession.moduleId },
      data: { sessionId: blockSession.id },
    });
    if (n.count === 0) throw new AuthorizationError("El recurso no es de este bloque", 400);
  } else {
    const n = await db.assessment.updateMany({
      where: { id: item.id, moduleId: blockSession.moduleId },
      data: { sessionId: blockSession.id },
    });
    if (n.count === 0) throw new AuthorizationError("La evaluación no es de este bloque", 400);
  }
  return course;
}

/** Sube o baja un recurso dentro de su bloque. */
export async function moveResource(
  session: SessionContext | null | undefined,
  lessonId: string,
  direction: "up" | "down",
) {
  const lesson = await db.lesson.findUnique({
    where: { id: lessonId },
    select: { id: true, order: true, moduleId: true },
  });
  if (!lesson) throw new AuthorizationError("Recurso no encontrado", 404);
  const { course } = await editableModule(session, lesson.moduleId);

  const siblings = await db.lesson.findMany({
    where: { moduleId: lesson.moduleId },
    orderBy: [{ order: "asc" }, { createdAt: "asc" }],
    select: { id: true },
  });
  const i = siblings.findIndex((s) => s.id === lesson.id);
  const j = direction === "up" ? i - 1 : i + 1;
  if (i < 0 || j < 0 || j >= siblings.length) return course;
  [siblings[i], siblings[j]] = [siblings[j], siblings[i]];
  await db.$transaction(
    siblings.map((s, index) =>
      db.lesson.update({ where: { id: s.id }, data: { order: index + 1 } }),
    ),
  );
  return course;
}

export async function renameResource(
  session: SessionContext | null | undefined,
  lessonId: string,
  title: string,
) {
  const lesson = await db.lesson.findUnique({
    where: { id: lessonId },
    select: { moduleId: true },
  });
  if (!lesson) throw new AuthorizationError("Recurso no encontrado", 404);
  const { course } = await editableModule(session, lesson.moduleId);
  await db.lesson.update({ where: { id: lessonId }, data: { title: cleanTitle(title) } });
  return course;
}

export interface ResourceInput {
  title: string;
  kind: string;
  url: string;
  /** Documento de Tiptap tal como llega del editor; se limpia aquí. */
  body: unknown;
  attachments: { title: string; url: string }[];
  questions: {
    kind: "SINGLE" | "TRUE_FALSE";
    prompt: string;
    options: string[];
    correct: number;
    explanation?: string | null;
  }[];
}

const EDITABLE_KINDS = ["VIDEO", "DOCUMENT", "LINK", "RECORDING"] as const;
export const TRUE_FALSE_OPTIONS = ["Verdadero", "Falso"];
const MAX_ATTACHMENTS = 20;
const MAX_QUESTIONS = 30;
const MAX_OPTIONS = 6;

function httpUrl(raw: string, what: string) {
  const url = raw.trim();
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") throw new Error();
  } catch {
    throw new AuthorizationError(`${what} no es válido. Debe empezar con https://`, 400);
  }
  if (url.length > 2000) throw new AuthorizationError(`${what} es demasiado largo`, 400);
  return url;
}

function cleanText(raw: string | null | undefined, max: number, what: string, min = 1) {
  const t = (raw ?? "").trim().replace(/[ \t]+/g, " ");
  if (t.length < min) throw new AuthorizationError(`${what} no puede quedar vacío`, 400);
  if (t.length > max) throw new AuthorizationError(`${what} es demasiado largo`, 400);
  return t;
}

/**
 * P3r · Guarda un recurso completo: título, enlace, tipo, descripción enriquecida, material adjunto
 * y preguntas de repaso (estas no cuentan para la nota). Adjuntos y preguntas se reemplazan enteros:
 * nadie guarda respuestas de repaso, así que no hay nada que conservar por id.
 */
export async function saveResource(
  session: SessionContext | null | undefined,
  lessonId: string,
  input: ResourceInput,
) {
  const lesson = await db.lesson.findUnique({
    where: { id: lessonId },
    select: { moduleId: true, kind: true },
  });
  if (!lesson) throw new AuthorizationError("Recurso no encontrado", 404);
  const { course } = await editableModule(session, lesson.moduleId);

  const title = cleanTitle(input.title);
  const kind =
    lesson.kind === "LIVE"
      ? "LIVE"
      : (EDITABLE_KINDS as readonly string[]).includes(input.kind)
        ? (input.kind as (typeof EDITABLE_KINDS)[number])
        : null;
  if (!kind) throw new AuthorizationError("Tipo de recurso no válido", 400);
  const url = httpUrl(input.url, "El enlace");
  const body = cleanRichDoc(input.body);

  if (input.attachments.length > MAX_ATTACHMENTS)
    throw new AuthorizationError(`Puedes adjuntar hasta ${MAX_ATTACHMENTS} enlaces`, 400);
  const attachments = input.attachments.map((a, i) => ({
    title: cleanText(a.title, 140, `El nombre del adjunto ${i + 1}`),
    url: httpUrl(a.url, `El enlace del adjunto ${i + 1}`),
    order: i + 1,
  }));

  if (input.questions.length > MAX_QUESTIONS)
    throw new AuthorizationError(`Puedes agregar hasta ${MAX_QUESTIONS} preguntas`, 400);
  const questions = input.questions.map((q, i) => {
    const n = i + 1;
    const prompt = cleanText(q.prompt, 500, `La pregunta ${n}`);
    let options: string[];
    if (q.kind === "TRUE_FALSE") options = TRUE_FALSE_OPTIONS;
    else if (q.kind === "SINGLE") {
      options = q.options.map((o, j) =>
        cleanText(o, 200, `La opción ${j + 1} de la pregunta ${n}`),
      );
      if (options.length < 2 || options.length > MAX_OPTIONS)
        throw new AuthorizationError(
          `La pregunta ${n} necesita de 2 a ${MAX_OPTIONS} opciones`,
          400,
        );
    } else throw new AuthorizationError(`Tipo de pregunta no válido (${n})`, 400);
    const correct = Math.round(q.correct);
    if (!(correct >= 0 && correct < options.length))
      throw new AuthorizationError(`Marca la respuesta correcta de la pregunta ${n}`, 400);
    const explanation = (q.explanation ?? "").trim().slice(0, 1000) || null;
    return { kind: q.kind, prompt, options, correct, explanation, order: n };
  });

  await db.$transaction([
    db.lesson.update({
      where: { id: lessonId },
      data: {
        title,
        kind,
        url,
        body: body ?? Prisma.DbNull,
        description: body ? richDocText(body).slice(0, 2000) : null,
      },
    }),
    db.lessonAttachment.deleteMany({ where: { lessonId } }),
    db.lessonAttachment.createMany({ data: attachments.map((a) => ({ ...a, lessonId })) }),
    db.reviewQuestion.deleteMany({ where: { lessonId } }),
    db.reviewQuestion.createMany({ data: questions.map((q) => ({ ...q, lessonId })) }),
  ]);
  return course;
}

/** Descripción corta: la única parte de Información que el docente edita (decisión 8 dic). */
export async function updateCourseSummary(
  session: SessionContext | null | undefined,
  courseId: string,
  summary: string,
) {
  const { course } = await editableCourse(session, courseId);
  const text = summary.trim();
  if (text.length < 20)
    throw new AuthorizationError("La descripción debe tener al menos 20 caracteres", 400);
  if (text.length > 400)
    throw new AuthorizationError("La descripción no debe pasar de 400 caracteres", 400);
  await db.course.update({ where: { id: course.id }, data: { summary: text } });
  return course;
}

// -----------------------------------------------------------------------------
// P4 · Evaluaciones
// -----------------------------------------------------------------------------

export interface ExamSettingsInput {
  passingScore: number;
  maxAttempts?: number | null;
  timeLimitMin?: number | null;
  cooldownHours?: number | null;
  questionsPerAttempt?: number | null;
}

/** Crea o actualiza el examen final del curso (uno por curso). */
export async function saveExamSettings(
  session: SessionContext | null | undefined,
  courseId: string,
  input: ExamSettingsInput,
) {
  const { course, user } = await editableCourse(session, courseId);
  const data = {
    passingScore: score20(input.passingScore),
    maxAttempts: optionalInt(input.maxAttempts, 1, 10, "Los intentos"),
    timeLimitMin: optionalInt(input.timeLimitMin, 5, 300, "El tiempo"),
    cooldownHours: optionalInt(input.cooldownHours, 0, 168, "La espera entre intentos"),
    questionsPerAttempt: optionalInt(
      input.questionsPerAttempt,
      1,
      200,
      "Las preguntas por intento",
    ),
  };
  const exam = await db.assessment.findFirst({ where: { courseId: course.id, kind: "EXAM" } });
  const saved = exam
    ? await db.assessment.update({ where: { id: exam.id }, data })
    : await db.assessment.create({
        data: { ...data, courseId: course.id, kind: "EXAM", title: "Examen final", required: true },
      });
  await recordAudit({
    actorId: user.id,
    action: "UPDATE_EXAM_SETTINGS",
    target: { type: "Assessment", id: saved.id },
    organizationId: course.organizationId,
    metadata: { courseId: course.id, created: !exam, ...data },
  });
  return course;
}

export async function addQuiz(
  session: SessionContext | null | undefined,
  courseId: string,
  input: { title: string; moduleId?: string | null; passingScore?: number },
) {
  const { course } = await editableCourse(session, courseId);
  if (input.moduleId) {
    const mod = await db.module.findFirst({ where: { id: input.moduleId, courseId: course.id } });
    if (!mod) throw new AuthorizationError("El bloque no es de este curso", 400);
  }
  await db.assessment.create({
    data: {
      courseId: course.id,
      moduleId: input.moduleId || null,
      kind: "QUIZ",
      title: cleanTitle(input.title),
      passingScore: score20(input.passingScore ?? 14),
      required: true,
    },
  });
  return course;
}

export async function addTask(
  session: SessionContext | null | undefined,
  courseId: string,
  input: {
    title: string;
    description?: string;
    moduleId?: string | null;
    dueDays?: number | null;
    required?: boolean;
    passingScore?: number;
  },
) {
  const { course } = await editableCourse(session, courseId);
  if (input.moduleId) {
    const mod = await db.module.findFirst({ where: { id: input.moduleId, courseId: course.id } });
    if (!mod) throw new AuthorizationError("El bloque no es de este curso", 400);
  }
  await db.assessment.create({
    data: {
      courseId: course.id,
      moduleId: input.moduleId || null,
      kind: "TASK",
      title: cleanTitle(input.title),
      description: input.description?.trim() || null,
      dueDays: optionalInt(input.dueDays, 1, 60, "El plazo"),
      required: input.required ?? true,
      passingScore: score20(input.passingScore ?? 14),
    },
  });
  return course;
}

/** Borra una evaluación solo si nadie entregó todavía (las notas no se pierden). */
export async function deleteAssessment(
  session: SessionContext | null | undefined,
  assessmentId: string,
) {
  const assessment = await db.assessment.findUnique({
    where: { id: assessmentId },
    select: {
      id: true,
      courseId: true,
      title: true,
      kind: true,
      _count: { select: { submissions: true } },
    },
  });
  if (!assessment) throw new AuthorizationError("Evaluación no encontrada", 404);
  const { course, user } = await editableCourse(session, assessment.courseId);
  if (assessment._count.submissions > 0) {
    throw new AuthorizationError("Ya tiene entregas: no se puede borrar", 400);
  }
  await db.assessment.delete({ where: { id: assessment.id } });
  await recordAudit({
    actorId: user.id,
    action: "DELETE_ASSESSMENT",
    target: { type: "Assessment", id: assessment.id },
    organizationId: course.organizationId,
    metadata: { courseId: course.id, title: assessment.title, kind: assessment.kind },
  });
  return course;
}

export async function toggleTaskRequired(
  session: SessionContext | null | undefined,
  assessmentId: string,
) {
  const a = await db.assessment.findUnique({
    where: { id: assessmentId },
    select: { id: true, courseId: true, title: true, required: true },
  });
  if (!a) throw new AuthorizationError("Evaluación no encontrada", 404);
  const { course, user } = await editableCourse(session, a.courseId);
  const required = !a.required;
  await db.assessment.update({ where: { id: a.id }, data: { required } });
  await recordAudit({
    actorId: user.id,
    action: "TOGGLE_ASSESSMENT_REQUIRED",
    target: { type: "Assessment", id: a.id },
    organizationId: course.organizationId,
    metadata: { courseId: course.id, title: a.title, required },
  });
  return course;
}

/** Regla del certificado: solo la organización (decisión 8 dic: el docente la ve, no la cambia). */
export async function setCertificateRule(
  session: SessionContext | null | undefined,
  courseId: string,
  rule: { lessons: boolean; quizzes: boolean; tasks: boolean; exam: boolean },
) {
  requireAuth(session);
  const course = await db.course.findUnique({
    where: { id: courseId },
    select: { id: true, slug: true, organizationId: true },
  });
  if (!course) throw new AuthorizationError("Curso no encontrado", 404);
  const user = assertOrgAdmin(
    await requireOrgRole(session, course.organizationId, ORG_ADMIN_ROLES),
    course.organizationId,
  );
  await db.course.update({
    where: { id: course.id },
    data: {
      certRequireLessons: rule.lessons,
      certRequireQuizzes: rule.quizzes,
      certRequireTasks: rule.tasks,
      certRequireExam: rule.exam,
    },
  });
  await recordAudit({
    actorId: user.id,
    action: "UPDATE_CERTIFICATE_RULE",
    target: { type: "Course", id: course.id },
    organizationId: course.organizationId,
    metadata: {
      lessons: rule.lessons,
      quizzes: rule.quizzes,
      tasks: rule.tasks,
      exam: rule.exam,
    },
  });
  return course;
}

// -----------------------------------------------------------------------------
// P7 · Observar una entrega (el alumno la corrige y vuelve a enviarla)
// -----------------------------------------------------------------------------

export async function observeSubmission(
  session: SessionContext | null | undefined,
  submissionId: string,
  feedback: string,
) {
  requireAuth(session);
  const text = feedback.trim();
  if (text.length < 10) {
    throw new AuthorizationError("Escribe un comentario de al menos 10 caracteres", 400);
  }
  const submission = await db.submission.findUnique({
    where: { id: submissionId },
    include: {
      assessment: { include: { course: true } },
      enrollment: { include: { group: { select: { instructorId: true } } } },
    },
  });
  if (!submission) throw new AuthorizationError("Entrega no encontrada", 404);
  const course = submission.assessment.course;
  const user = assertCanTeachGroup(await requireOrgRole(session, course.organizationId), {
    instructorId: submission.enrollment.group?.instructorId ?? null,
    course,
  });

  await db.submission.update({
    where: { id: submission.id },
    data: { status: "REJECTED", score: null, feedback: text, gradedAt: new Date() },
  });
  await recordAudit({
    actorId: user.id,
    action: "OBSERVE_SUBMISSION",
    target: { type: "Submission", id: submission.id },
    organizationId: course.organizationId,
    metadata: { enrollmentId: submission.enrollmentId },
  });
  return { success: true };
}

// -----------------------------------------------------------------------------
// P17d · Responder consulta
// -----------------------------------------------------------------------------

export async function answerTicket(
  session: SessionContext | null | undefined,
  ticketId: string,
  answer: string,
) {
  requireAuth(session);
  const text = answer.trim();
  if (text.length < 5) throw new AuthorizationError("Escribe una respuesta", 400);

  const ticket = await db.ticket.findUnique({
    where: { id: ticketId },
    include: { course: { select: { organizationId: true, instructorId: true, id: true } } },
  });
  if (!ticket || !ticket.organizationId)
    throw new AuthorizationError("Consulta no encontrada", 404);
  const access = await requireOrgRole(session, ticket.organizationId);

  // Pago y certificado: solo la organización. Contenido: también el docente de ese curso o grupo.
  if (!isOrgAdmin(access)) {
    if (ticket.category !== "CONTENT" || !ticket.course) {
      throw new AuthorizationError("Esta consulta la responde la organización", 403);
    }
    const teaches =
      ticket.course.instructorId === access.user.id ||
      (await db.courseGroup.count({
        where: { courseId: ticket.course.id, instructorId: access.user.id },
      })) > 0;
    if (!teaches) throw new AuthorizationError("Esta consulta es de otro curso", 403);
  }

  await db.ticket.update({
    where: { id: ticket.id },
    data: { answer: text, answeredAt: new Date(), answeredById: access.user.id, status: "CLOSED" },
  });
  return { success: true };
}
