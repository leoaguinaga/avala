import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/server/db";
import { recordAudit, recordAuditSafe } from "@/server/audit";
import {
  ORG_ADMIN_ROLES,
  assertOrgAdmin,
  staffEnrollmentScope,
  type SessionContext,
} from "@/server/policies";
import { requireActiveOrgRole, requireOrgRole } from "@/server/org-access";
import { env } from "@/lib/env";
import { isUploadKey } from "@/server/services/storage.service";
import { maskEmail } from "@/lib/password-rules";
import {
  notifyEnrollmentActivated,
  sendPaymentObservedEmail,
  sendReservationReminderEmail,
} from "@/server/services/access-email.service";
import type {
  EnrollmentCheckoutDto,
  EnrollmentCheckoutStage,
  PaymentMethodType,
  RequestEnrollmentV2Result,
} from "@/features/enrollment/types";
import { AVALA_SUPPORT } from "@/lib/avala-support";

export interface RequestEnrollmentParams {
  courseId: string;
  studentEmail: string;
  studentName: string;
  studentPhone?: string;
  currentUserId?: string;
}

export interface PaymentInstructions {
  yapeNumber: string;
  yapeName: string;
  bcpAccount: string;
  bcpCci: string;
  whatsappUrl: string;
  amountUsd: number;
  amountPen: number;
}

/**
 * Genera el paquete de instrucciones de abono manual (RF-20 / AC-11).
 * Sin subir comprobantes: el estudiante paga por Yape/Plin/Banco y avisa por WhatsApp.
 */
export function getPaymentInstructions(
  courseTitle: string,
  studentName: string,
): PaymentInstructions {
  const phone = env.NEXT_PUBLIC_PAYMENT_WHATSAPP;
  const message = encodeURIComponent(
    `Hola, soy ${studentName}. Acabo de solicitar mi matrícula para el curso "${courseTitle}" en Certifox y deseo coordinar el abono.`,
  );
  const whatsappUrl = `https://wa.me/${phone}?text=${message}`;

  return {
    yapeNumber: "999-999-999",
    yapeName: "Certifox Pagos / FoxCode",
    bcpAccount: "193-98402194-0-12",
    bcpCci: "002-193-0098402194012-14",
    whatsappUrl,
    amountUsd: 180,
    amountPen: 680,
  };
}

/**
 * Solicita una matrícula dejando su estado en PENDING de forma idempotente (RF-05 / RNF-12 / AC-11).
 */
export async function requestEnrollment(params: RequestEnrollmentParams) {
  const { courseId, studentEmail, studentName, currentUserId } = params;
  const cleanEmail = studentEmail.toLowerCase().trim();

  // 1. Verificar existencia del curso
  const course = await db.course.findUnique({
    where: { id: courseId },
  });

  if (!course) {
    throw new Error("El curso solicitado no existe");
  }

  // 2. Obtener o crear usuario estudiante
  let userId = currentUserId;

  if (!userId) {
    const existingUser = await db.user.findUnique({
      where: { email: cleanEmail },
    });

    if (existingUser) {
      userId = existingUser.id;
    } else {
      const newUser = await db.user.create({
        data: {
          email: cleanEmail,
          name: studentName.trim(),
        },
      });
      userId = newUser.id;
    }
  }

  // 3. Crear matrícula en PENDING (Idempotente vía upsert según RNF-12)
  const enrollment = await db.enrollment.upsert({
    where: {
      userId_courseId: {
        userId,
        courseId,
      },
    },
    create: {
      userId,
      courseId,
      status: "PENDING",
    },
    update: {
      // Si ya existía, no altera el status si ya está activa
    },
    include: {
      course: true,
      user: true,
    },
  });

  const instructions = getPaymentInstructions(course.title, enrollment.user.name);

  return {
    enrollmentId: enrollment.id,
    status: enrollment.status,
    courseTitle: course.title,
    instructions,
  };
}

/**
 * Confirma el pago de una matrícula pasando su estado a ACTIVE y registrando en AuditLog (RF-06 / R2 / AC-12).
 * Solo la organización (OWNER/ADMIN) confirma pagos; el docente no (plan 004 §1).
 */
export async function confirmEnrollmentPayment(
  session: SessionContext,
  enrollmentId: string,
  note?: string,
  /** Monto que la organización vio en su Yape o banco (P11 «Monto recibido»). */
  amountReceivedPen?: number,
) {
  // 1. Obtener matrícula
  const enrollment = await db.enrollment.findUnique({
    where: { id: enrollmentId },
    include: {
      course: true,
      user: true,
    },
  });

  if (!enrollment) {
    throw new Error("Matrícula no encontrada");
  }

  // 2. Regla R2 / AC-12: solo la organización dueña del curso
  assertOrgAdmin(
    await requireOrgRole(session, enrollment.course.organizationId, ORG_ADMIN_ROLES),
    enrollment.course.organizationId,
  );

  // 3. Idempotencia: Si ya está ACTIVE o COMPLETED, simplemente retorna (sin reenviar correos)
  if (enrollment.status === "ACTIVE" || enrollment.status === "COMPLETED") {
    return { ...enrollment, accessEmail: null };
  }

  if (
    amountReceivedPen !== undefined &&
    (!Number.isFinite(amountReceivedPen) || amountReceivedPen < 0)
  ) {
    throw new Error("El monto recibido indicado no es válido.");
  }

  // 4. Actualizar a ACTIVE con el siguiente recibo interno de la organización (R-000143) y registrar
  //    en AuditLog (R6) dentro de la misma transacción serializable para que no se repita número ni
  //    quede una confirmación sin rastro.
  const organizationId = enrollment.course.organizationId;
  const updatedEnrollment = await db.$transaction(
    async (tx) => {
      const receiptNumber = organizationId ? await nextReceiptNumber(tx, organizationId) : null;
      const updated = await tx.enrollment.update({
        where: { id: enrollmentId },
        data: {
          status: "ACTIVE",
          activatedAt: new Date(),
          receiptNumber,
          ...(amountReceivedPen !== undefined ? { paymentAmountReceived: amountReceivedPen } : {}),
        },
      });
      await recordAudit(
        {
          actorId: session.user.id,
          action: "CONFIRM_PAYMENT",
          target: { type: "Enrollment", id: enrollment.id },
          organizationId,
          metadata: {
            studentEmail: enrollment.user.email,
            studentName: enrollment.user.name,
            courseTitle: enrollment.course.title,
            confirmedBy: session.user.email,
            receiptNumber: updated.receiptNumber,
            amountReceivedPen: amountReceivedPen ?? null,
            note: note || "Confirmación de abono manual (Yape / Transferencia)",
          },
        },
        tx,
      );
      return updated;
    },
    { isolationLevel: "Serializable" },
  );

  // 6. Acceso del alumno por correo: invitación para crear contraseña o aviso de curso habilitado.
  const accessEmail = await notifyEnrollmentActivated(enrollment.id);

  return { ...updatedEnrollment, accessEmail };
}

/**
 * Matrículas que ve el equipo en la organización activa (RF-11): la organización, todas; el docente,
 * solo las de sus grupos (plan 004 §1).
 */
export async function getInstructorEnrollments(
  session: SessionContext,
  statusFilter?: "ALL" | "PENDING" | "OBSERVED" | "ACTIVE" | "COMPLETED",
) {
  const access = await requireActiveOrgRole(session);

  const enrollments = await db.enrollment.findMany({
    where: {
      AND: [
        staffEnrollmentScope(access),
        statusFilter && statusFilter !== "ALL" ? { status: statusFilter } : {},
      ],
    },
    include: {
      user: true,
      course: true,
      progress: true,
      certificate: true,
    },
    orderBy: { createdAt: "desc" },
  });

  return enrollments.map((enr) => ({
    id: enr.id,
    studentName: enr.user.name,
    studentEmail: enr.user.email,
    documentMasked: enr.user.documentNumber
      ? `•••• ${enr.user.documentNumber.slice(-4)}`
      : "No registrado",
    courseId: enr.courseId,
    courseTitle: enr.course.title,
    status: enr.status,
    createdAt: enr.createdAt.toISOString(),
    activatedAt: enr.activatedAt ? enr.activatedAt.toISOString() : null,
    completedAt: enr.completedAt ? enr.completedAt.toISOString() : null,
    hasCertificate: !!enr.certificate,
    certificateCode: enr.certificate?.code || null,
  }));
}

function buildPaymentReference(studentName: string, courseSlug: string): string {
  const firstWord =
    studentName
      .trim()
      .split(/\s+/)[0]
      ?.normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-zA-Z0-9]/g, "")
      .toUpperCase() || "ALUMNO";
  const slugParts = courseSlug
    .split("-")
    .map((p) => p.replace(/[^a-zA-Z0-9]/g, "").toUpperCase())
    .filter(Boolean);
  const courseCode =
    slugParts.length >= 2
      ? `${slugParts[0].slice(0, 3)}-${slugParts[slugParts.length - 1].slice(0, 3)}`
      : (slugParts[0] || "CURSO").slice(0, 6);
  return `${firstWord.slice(0, 8)}-${courseCode}`;
}

function buildWhatsAppUrl(params: {
  phone: string | null | undefined;
  studentName: string;
  courseTitle: string;
  orgName: string;
  reference: string;
}): string {
  const digits = (
    params.phone ||
    env.NEXT_PUBLIC_PAYMENT_WHATSAPP ||
    AVALA_SUPPORT.whatsappDigits
  ).replace(/\D/g, "");
  const normalizedPhone = digits.length === 9 ? `51${digits}` : digits;
  const text = encodeURIComponent(
    `Hola, soy ${params.studentName}. Te escribo por mi matrícula en "${params.courseTitle}" (${params.orgName}) — Ref: ${params.reference}.`,
  );
  return `https://wa.me/${normalizedPhone}?text=${text}`;
}

/**
 * Matrícula del alumno con sesión (Fase 6 · cuenta primero). La persona sale de la sesión, no de un
 * formulario: nombre, documento, correo y celular ya están en su cuenta. Reserva el cupo 48 h y
 * devuelve el token de /m/:token para el pago. Una matrícula por curso y alumno: si ya existe, la
 * devuelve (y cambia de grupo si aún no está pagada).
 */
export async function requestEnrollmentForUser(params: {
  userId: string;
  courseId: string;
  /** Grupo elegido. Obligatorio si el curso tiene grupos publicados. */
  groupId?: string | null;
  now?: Date;
}): Promise<RequestEnrollmentV2Result> {
  const user = await db.user.findUnique({
    where: { id: params.userId },
    select: { id: true, emailVerified: true },
  });
  if (!user) throw new Error("Ingresa a tu cuenta para matricularte.");
  if (!user.emailVerified) {
    throw new Error("Confirma tu correo antes de matricularte. Revisa el código que te enviamos.");
  }

  const course = await db.course.findUnique({
    where: { id: params.courseId },
    include: { organization: true },
  });
  if (!course || !course.published) {
    throw new Error("El curso solicitado no está disponible para matrícula.");
  }

  const now = params.now ?? new Date();
  const userId = user.id;

  const reservedUntil = new Date(now.getTime() + 48 * 60 * 60 * 1000);

  const existingEnrollment = await db.enrollment.findUnique({
    where: {
      userId_courseId: {
        userId,
        courseId: course.id,
      },
    },
  });

  const group = await resolveEnrollmentGroup(
    course.id,
    params.groupId ?? null,
    now,
    existingEnrollment?.groupId ?? null,
  );

  if (existingEnrollment) {
    const accessToken = existingEnrollment.accessToken || randomBytes(16).toString("hex");
    const needsTokenOrReserve =
      !existingEnrollment.accessToken || !existingEnrollment.reservedUntil;

    const pending =
      existingEnrollment.status === "PENDING" || existingEnrollment.status === "OBSERVED";
    const changeGroup = pending && group !== null && existingEnrollment.groupId !== group.id;

    if (needsTokenOrReserve || changeGroup) {
      await db.enrollment.update({
        where: { id: existingEnrollment.id },
        data: {
          accessToken,
          reservedUntil: existingEnrollment.reservedUntil ?? reservedUntil,
          ...(changeGroup ? { groupId: group.id } : {}),
        },
      });
    }

    return {
      enrollmentId: existingEnrollment.id,
      accessToken,
      status: existingEnrollment.status,
      reservedUntilIso: (existingEnrollment.reservedUntil ?? reservedUntil).toISOString(),
    };
  }

  const accessToken = randomBytes(16).toString("hex");
  const created = await db.enrollment.create({
    data: {
      userId,
      courseId: course.id,
      status: "PENDING",
      reservedUntil,
      accessToken,
      groupId: group?.id ?? null,
    },
  });

  return {
    enrollmentId: created.id,
    accessToken,
    status: created.status,
    reservedUntilIso: reservedUntil.toISOString(),
  };
}

/**
 * Valida el grupo elegido: publicado, no cancelado, con matrícula abierta y cupos libres.
 * Si el curso no tiene grupos publicados, la matrícula va sin grupo (curso a tu ritmo).
 */
async function resolveEnrollmentGroup(
  courseId: string,
  groupId: string | null,
  now: Date,
  /** Grupo que la persona ya ocupa: no se le niega por falta de cupos. */
  currentGroupId: string | null,
) {
  const openGroups = await db.courseGroup.findMany({
    where: { courseId, published: true, cancelledAt: null },
    select: {
      id: true,
      seats: true,
      startsAt: true,
      enrollmentClosesAt: true,
      _count: {
        select: {
          enrollments: {
            where: { status: { in: ["PENDING", "OBSERVED", "ACTIVE", "COMPLETED"] } },
          },
        },
      },
    },
  });

  if (openGroups.length === 0) return null;
  if (!groupId) throw new Error("Elige un grupo para matricularte.");

  const group = openGroups.find((g) => g.id === groupId);
  if (!group) throw new Error("El grupo elegido ya no está disponible. Elige otro.");
  if ((group.enrollmentClosesAt ?? group.startsAt) <= now) {
    throw new Error("La matrícula de este grupo ya cerró. Elige otro grupo.");
  }
  if (
    group.id !== currentGroupId &&
    group.seats !== null &&
    group._count.enrollments >= group.seats
  ) {
    throw new Error("Este grupo ya no tiene cupos. Elige otro grupo.");
  }
  return group;
}

/**
 * Obtiene el detalle público-privado (por accessToken único) del flujo de pago de matrícula (R3-R6).
 */
export async function getEnrollmentCheckoutByToken(
  token: string,
): Promise<EnrollmentCheckoutDto | null> {
  const cleanToken = token.trim();
  if (!cleanToken) return null;

  const enrollment = await db.enrollment.findUnique({
    where: { accessToken: cleanToken },
    include: {
      user: true,
      course: {
        include: {
          organization: true,
        },
      },
    },
  });

  if (!enrollment) return null;

  let stage: EnrollmentCheckoutStage = "PAYMENT_PENDING";
  if (enrollment.status === "ACTIVE" || enrollment.status === "COMPLETED") {
    stage = "ENABLED";
  } else if (enrollment.status === "OBSERVED") {
    stage = "OBSERVED";
  } else if (
    enrollment.paymentSubmittedAt ||
    enrollment.paymentOperationCode ||
    enrollment.paymentReceiptKey
  ) {
    stage = "UNDER_REVIEW";
  }

  const org = enrollment.course.organization;
  const orgName = org?.name ?? "Avala";
  const paymentReference = buildPaymentReference(enrollment.user.name, enrollment.course.slug);

  const methodNormalized: PaymentMethodType | null =
    enrollment.paymentMethod === "YAPE" ||
    enrollment.paymentMethod === "PLIN" ||
    enrollment.paymentMethod === "TRANSFER"
      ? enrollment.paymentMethod
      : null;

  const rawDoc = enrollment.user.documentNumber?.trim() || "";
  const docMasked = rawDoc ? `••••${rawDoc.slice(-4)}` : "••••0000";

  return {
    enrollmentId: enrollment.id,
    accessToken: enrollment.accessToken ?? cleanToken,
    stage,
    status: enrollment.status,
    course: {
      id: enrollment.course.id,
      slug: enrollment.course.slug,
      title: enrollment.course.title,
      hours: enrollment.course.hours,
      level: enrollment.course.level,
      pricePen:
        enrollment.course.pricePen !== null && enrollment.course.pricePen !== undefined
          ? Number(enrollment.course.pricePen)
          : null,
    },
    organization: {
      id: org?.id ?? "avala-default",
      slug: org?.slug ?? "demo-avala",
      name: orgName,
      accentColor: org?.accentColor ?? "#0F766E",
      initials: org?.initials ?? "AV",
      logoUrl: org?.logoUrl ?? null,
      contactEmail: org?.contactEmail ?? AVALA_SUPPORT.email,
      contactPhone: org?.contactPhone ?? null,
      // Sin datos de pago reales no se inventan: la página pide esperar a la organización.
      yapeNumber: org?.yapeNumber?.trim() || null,
      yapeHolder: org?.yapeHolder?.trim() || orgName,
      plinNumber: org?.plinNumber?.trim() || null,
      bankName: org?.bankName?.trim() || null,
      bankAccount: org?.bankAccount?.trim() || null,
      bankCci: org?.bankCci?.trim() || null,
    },
    student: {
      firstName: enrollment.user.name.trim().split(/\s+/)[0] || "Hola",
      fullName: enrollment.user.name,
      email: enrollment.user.email,
      emailMasked: maskEmail(enrollment.user.email),
      documentMasked: docMasked,
    },
    payment: {
      method: methodNormalized,
      operationCode: enrollment.paymentOperationCode,
      hasReceipt: Boolean(enrollment.paymentReceiptKey),
      submittedAtIso: enrollment.paymentSubmittedAt
        ? enrollment.paymentSubmittedAt.toISOString()
        : null,
      amountReceivedPen:
        enrollment.paymentAmountReceived !== null && enrollment.paymentAmountReceived !== undefined
          ? Number(enrollment.paymentAmountReceived)
          : null,
      observedReason: enrollment.observedReason,
      reservedUntilIso: enrollment.reservedUntil ? enrollment.reservedUntil.toISOString() : null,
      activatedAtIso: enrollment.activatedAt ? enrollment.activatedAt.toISOString() : null,
      receiptNumber: enrollment.receiptNumber,
      paymentReference,
    },
    whatsappUrl: buildWhatsAppUrl({
      phone: org?.contactPhone,
      studentName: enrollment.user.name,
      courseTitle: enrollment.course.title,
      orgName,
      reference: paymentReference,
    }),
  };
}

/**
 * Registra o corrige el comprobante de pago del estudiante (R3 -> R4 o R5 -> R4).
 * Si la matrícula estaba OBSERVED, vuelve a PENDING limpiando observedReason.
 */
export async function submitEnrollmentPaymentReceipt(params: {
  accessToken: string;
  method: PaymentMethodType;
  operationCode?: string;
  /** Clave en el bucket privado que devolvió receipt-upload. */
  receiptKey?: string;
  now?: Date;
}) {
  const cleanToken = params.accessToken.trim();
  if (!cleanToken) {
    throw new Error("Token de matrícula inválido.");
  }

  if (params.method !== "YAPE" && params.method !== "PLIN" && params.method !== "TRANSFER") {
    throw new Error("Selecciona un método de pago válido (Yape, Plin o Transferencia).");
  }

  const enrollment = await db.enrollment.findUnique({
    where: { accessToken: cleanToken },
  });

  if (!enrollment) {
    throw new Error("No encontramos la matrícula solicitada.");
  }

  if (enrollment.status === "ACTIVE" || enrollment.status === "COMPLETED") {
    throw new Error("Esta matrícula ya fue confirmada.");
  }

  const cleanOpCode = params.operationCode?.trim() || "";
  const cleanReceiptKey = params.receiptKey?.trim() || "";
  if (cleanReceiptKey && !isUploadKey("receipt", cleanReceiptKey)) {
    throw new Error("El comprobante no es válido. Vuelve a subir la captura.");
  }

  if (!cleanOpCode && !cleanReceiptKey) {
    throw new Error("Sube la captura del pago o ingresa el número de operación.");
  }

  const updated = await db.enrollment.update({
    where: { id: enrollment.id },
    data: {
      status: "PENDING",
      paymentMethod: params.method,
      paymentOperationCode: cleanOpCode || enrollment.paymentOperationCode || null,
      paymentReceiptKey: cleanReceiptKey || enrollment.paymentReceiptKey || null,
      paymentSubmittedAt: params.now ?? new Date(),
      observedReason: null,
      paymentAmountReceived: null,
    },
  });

  return {
    enrollmentId: updated.id,
    status: updated.status,
  };
}

/**
 * Marca una matrícula en estado OBSERVED con un motivo claro (Figma R5 / Plan Lanzamiento §4).
 * Solo la organización (OWNER/ADMIN) puede observar pagos.
 */
export async function observeEnrollmentPayment(
  session: SessionContext,
  params: {
    enrollmentId: string;
    reason: string;
    amountReceivedPen?: number;
  },
) {
  const enrollment = await db.enrollment.findUnique({
    where: { id: params.enrollmentId },
    include: {
      course: true,
      user: true,
    },
  });

  if (!enrollment) {
    throw new Error("Matrícula no encontrada");
  }

  assertOrgAdmin(
    await requireOrgRole(session, enrollment.course.organizationId, ORG_ADMIN_ROLES),
    enrollment.course.organizationId,
  );

  if (enrollment.status === "ACTIVE" || enrollment.status === "COMPLETED") {
    throw new Error("No puedes observar una matrícula ya confirmada.");
  }

  const cleanReason = params.reason.trim();
  if (cleanReason.length < 10) {
    throw new Error("Describe el motivo de la observación con al menos 10 caracteres.");
  }

  if (
    params.amountReceivedPen !== undefined &&
    (!Number.isFinite(params.amountReceivedPen) || params.amountReceivedPen < 0)
  ) {
    throw new Error("El monto recibido indicado no es válido.");
  }

  const updated = await db.enrollment.update({
    where: { id: enrollment.id },
    data: {
      status: "OBSERVED",
      observedReason: cleanReason,
      ...(params.amountReceivedPen !== undefined
        ? { paymentAmountReceived: params.amountReceivedPen }
        : {}),
    },
  });

  await recordAudit({
    actorId: session.user.id,
    action: "OBSERVE_PAYMENT",
    target: { type: "Enrollment", id: enrollment.id },
    organizationId: enrollment.course.organizationId,
    metadata: {
      studentEmail: enrollment.user.email,
      studentName: enrollment.user.name,
      courseTitle: enrollment.course.title,
      reason: cleanReason,
      amountReceivedPen: params.amountReceivedPen ?? null,
    },
  });

  // El alumno se entera por correo y lo ve en su matrícula (P12).
  await sendPaymentObservedEmail(enrollment.id, cleanReason);

  return {
    id: updated.id,
    status: updated.status,
    observedReason: cleanReason,
  };
}

type Tx = Parameters<Parameters<typeof db.$transaction>[0]>[0];

/** Siguiente número de recibo de la organización: «R-000001», «R-000002»… */
async function nextReceiptNumber(tx: Tx, organizationId: string): Promise<string> {
  const last = await tx.enrollment.findFirst({
    where: { course: { organizationId }, receiptNumber: { startsWith: "R-" } },
    orderBy: { receiptNumber: "desc" },
    select: { receiptNumber: true },
  });
  const n = last?.receiptNumber ? Number.parseInt(last.receiptNumber.slice(2), 10) || 0 : 0;
  return `R-${String(n + 1).padStart(6, "0")}`;
}

/** Horas que suma «Extender 48 h» (memoria de pagos). */
export const RESERVATION_HOURS = 48;

async function reservationForOrg(session: SessionContext, enrollmentId: string) {
  const enrollment = await db.enrollment.findUnique({
    where: { id: enrollmentId },
    include: { course: true, user: true },
  });
  if (!enrollment) throw new Error("Matrícula no encontrada");
  assertOrgAdmin(
    await requireOrgRole(session, enrollment.course.organizationId, ORG_ADMIN_ROLES),
    enrollment.course.organizationId,
  );
  if (enrollment.status !== "PENDING" || enrollment.paymentSubmittedAt) {
    throw new Error("Esta matrícula ya no es una reserva sin comprobante.");
  }
  return enrollment;
}

/**
 * Extiende 48 h una reserva sin comprobante, vencida o por vencer (P10 «Extender 48 h»). Cuenta
 * desde ahora si ya venció; si no, desde su vencimiento. Solo la organización.
 */
export async function extendEnrollmentReservation(
  session: SessionContext,
  enrollmentId: string,
  now = new Date(),
) {
  const enrollment = await reservationForOrg(session, enrollmentId);
  const base =
    enrollment.reservedUntil && enrollment.reservedUntil > now ? enrollment.reservedUntil : now;
  const reservedUntil = new Date(base.getTime() + RESERVATION_HOURS * 3_600_000);

  await db.enrollment.update({ where: { id: enrollment.id }, data: { reservedUntil } });
  await recordAudit({
    actorId: session.user.id,
    action: "EXTEND_RESERVATION",
    target: { type: "Enrollment", id: enrollment.id },
    organizationId: enrollment.course.organizationId,
    metadata: {
      studentName: enrollment.user.name,
      courseTitle: enrollment.course.title,
      from: enrollment.reservedUntil?.toISOString() ?? null,
      to: reservedUntil.toISOString(),
    },
  });
  return { id: enrollment.id, reservedUntil };
}

/** Recuerda por correo a quien reservó y aún no envía su comprobante (P10 «Recordar»). */
export async function remindEnrollmentReservation(
  session: SessionContext,
  enrollmentId: string,
  now = new Date(),
) {
  const enrollment = await reservationForOrg(session, enrollmentId);
  const sent = await sendReservationReminderEmail(enrollment.id, now);
  if (!sent) throw new Error("No pudimos enviar el recordatorio. Inténtalo más tarde.");
  await recordAuditSafe({
    actorId: session.user.id,
    action: "REMIND_RESERVATION",
    target: { type: "Enrollment", id: enrollment.id },
    organizationId: enrollment.course.organizationId,
    metadata: { studentName: enrollment.user.name, courseTitle: enrollment.course.title },
  });
  return { id: enrollment.id };
}
