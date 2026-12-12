import { execSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { EnrollmentStatus, OrgRole, PrismaClient, TicketStatus } from "@prisma/client";
import { hashPassword } from "better-auth/crypto";

/**
 * Prepara la BD dedicada de E2E (nunca la BD de desarrollo):
 * 1. Verifica que DATABASE_URL apunte a localhost / 127.0.0.1 o contenga "e2e".
 * 2. Ejecuta `prisma migrate deploy` + `prisma/seed.ts` (que también corre `seed-aula.ts`).
 * 3. Agrega datos adicionales necesarios para los E2E:
 *    - > 20 alumnos matriculados en Altura Segura (para paginación de P16).
 *    - Consultas abiertas de Altura Segura (P17).
 *    - Pregunta de repaso y quiz en la sesión 2 de `rescate-en-altura-2026`.
 */

const pgUser = process.env.PGUSER || os.userInfo().username;
const dbUrl = process.env.E2E_DATABASE_URL || `postgresql://${pgUser}@localhost:5432/avala_e2e`;

if (!/localhost|127\.0\.0\.1|e2e/i.test(dbUrl)) {
  console.error(`❌ Abortado: seed-e2e solo corre contra una BD local o rama e2e (${dbUrl}).`);
  process.exit(1);
}

const root = path.resolve(import.meta.dirname, "..");
const env = { ...process.env, DATABASE_URL: dbUrl, DIRECT_URL: dbUrl };

function run(cmd: string) {
  execSync(cmd, { cwd: root, env, stdio: "inherit" });
}

async function enrich(prisma: PrismaClient) {
  const org = await prisma.organization.findUniqueOrThrow({ where: { slug: "altura-segura" } });
  const rescate = await prisma.course.findUniqueOrThrow({
    where: { slug: "rescate-en-altura-2026" },
    include: {
      modules: {
        orderBy: { order: "asc" },
        include: {
          lessons: { orderBy: { order: "asc" } },
          sessions: { orderBy: { order: "asc" } },
        },
      },
      groups: true,
      assessments: true,
    },
  });
  const alturaN1 = await prisma.course.findFirstOrThrow({
    where: { organizationId: org.id, slug: { not: "rescate-en-altura-2026" }, published: true },
  });
  const rosa = await prisma.user.findUniqueOrThrow({ where: { email: "rosa.quispe@avala.pe" } });
  const maria = await prisma.user.findUniqueOrThrow({ where: { email: "maria.niquen@avala.pe" } });
  const group = rescate.groups[0]!;

  // 1. Asegurar > 20 alumnos en Altura Segura para paginación de /panel/alumnos (ORG_STUDENTS_PAGE = 20)
  const passwordHash = await hashPassword("Password123!");
  for (let i = 1; i <= 18; i++) {
    const email = `alumno.e2e.${String(i).padStart(2, "0")}@avala.pe`;
    const dni = `710000${String(i).padStart(2, "0")}`;
    const user = await prisma.user.upsert({
      where: { email },
      update: {},
      create: {
        email,
        name: `Alumno Paginacion ${String(i).padStart(2, "0")}`,
        documentType: "DNI",
        documentNumber: dni,
        emailVerified: true,
        accounts: {
          create: {
            accountId: email,
            providerId: "credential",
            password: passwordHash,
          },
        },
        memberships: {
          create: {
            organizationId: org.id,
            role: OrgRole.STUDENT,
          },
        },
      },
    });
    const exists = await prisma.enrollment.findFirst({
      where: { userId: user.id, courseId: alturaN1.id },
    });
    if (!exists) {
      await prisma.enrollment.create({
        data: {
          userId: user.id,
          courseId: alturaN1.id,
          status: i <= 15 ? EnrollmentStatus.ACTIVE : EnrollmentStatus.PENDING,
          activatedAt: i <= 15 ? new Date(Date.now() - i * 86_400_000) : null,
          reservedUntil: i > 15 ? new Date(Date.now() - 2 * 86_400_000) : null, // vencido -> sin-acceso
          lastAccessAt: i <= 15 ? new Date(Date.now() - i * 3600_000) : null,
        },
      });
    }
  }

  // 2. Asegurar recibo para María Ñiquen (para probar /api/recibos/{id} ajeno vs propio)
  const mariaEnr = await prisma.enrollment.findFirst({
    where: {
      userId: maria.id,
      receiptNumber: { not: null },
      status: { in: ["ACTIVE", "COMPLETED"] },
    },
  });
  if (!mariaEnr) {
    const existingMaria = await prisma.enrollment.findFirst({
      where: { userId: maria.id, courseId: alturaN1.id },
    });
    if (existingMaria) {
      await prisma.enrollment.update({
        where: { id: existingMaria.id },
        data: {
          status: EnrollmentStatus.ACTIVE,
          activatedAt: existingMaria.activatedAt ?? new Date(Date.now() - 5 * 86_400_000),
          receiptNumber: "R001-00099",
          paymentMethod: "YAPE",
          paymentOperationCode: "09988771",
        },
      });
    } else {
      await prisma.enrollment.create({
        data: {
          userId: maria.id,
          courseId: alturaN1.id,
          status: EnrollmentStatus.ACTIVE,
          activatedAt: new Date(Date.now() - 5 * 86_400_000),
          receiptNumber: "R001-00099",
          paymentMethod: "YAPE",
          paymentOperationCode: "09988771",
        },
      });
    }
  }

  // 3. Consultas abiertas de Altura Segura (Ayuda P17)
  const openTicket = await prisma.ticket.findFirst({
    where: { organizationId: org.id, status: TicketStatus.OPEN, answer: null },
  });
  if (!openTicket) {
    await prisma.ticket.createMany({
      data: [
        {
          userId: rosa.id,
          organizationId: org.id,
          courseId: rescate.id,
          category: "PAYMENT",
          subject: "Consulta E2E sobre comprobante de pago",
          message: "Hola, ¿pueden confirmar si llegó mi comprobante de Yape para el recibo?",
          status: TicketStatus.OPEN,
        },
        {
          userId: maria.id,
          organizationId: org.id,
          courseId: rescate.id,
          category: "CONTENT",
          subject: "Consulta E2E sobre nudos en semana 2",
          message: "¿Qué diámetro mínimo de cuerda se recomienda para el nudo ocho?",
          status: TicketStatus.OPEN,
        },
      ],
    });
  }

  // 4. Sesión 2 de `rescate-en-altura-2026`: pregunta de repaso en un material no visto + quiz en sesión 2
  const week2 = rescate.modules[1];
  const session2 = week2?.sessions[0]; // "Equipos y anclajes" -> /sesion/2
  const docLesson = week2?.lessons.find((l) => l.title.includes("Ficha técnica"));
  if (docLesson) {
    const existingQ = await prisma.reviewQuestion.count({ where: { lessonId: docLesson.id } });
    if (existingQ < 2) {
      await prisma.reviewQuestion.deleteMany({ where: { lessonId: docLesson.id } });
      await prisma.reviewQuestion.createMany({
        data: [
          {
            lessonId: docLesson.id,
            kind: "SINGLE",
            prompt:
              "¿Cuál es la resistencia mínima recomendada de un punto de anclaje certificado?",
            options: ["10 kN", "22 kN (5000 lbf)", "5 kN"],
            correct: 1,
            explanation: "La norma exige al menos 22 kN (5000 lbf) por trabajador conectado.",
            order: 1,
          },
          {
            lessonId: docLesson.id,
            kind: "TRUE_FALSE",
            prompt: "Un punto de anclaje debe inspeccionarse antes de cada uso.",
            options: ["Verdadero", "Falso"],
            correct: 0,
            explanation: "La inspección previa es obligatoria antes de iniciar trabajos en altura.",
            order: 2,
          },
        ],
      });
    }
  }
  const quiz = rescate.assessments.find((a) => a.kind === "QUIZ");
  if (quiz && session2 && quiz.sessionId !== session2.id) {
    await prisma.assessment.update({
      where: { id: quiz.id },
      data: { sessionId: session2.id },
    });
  }

  // 5. Curso borrador con 0 grupos para pruebas de P2
  const existingDraft = await prisma.course.findFirst({
    where: { organizationId: org.id, published: false, archivedAt: null },
  });
  if (!existingDraft) {
    const owner = await prisma.user.findUniqueOrThrow({ where: { email: "profe@avala.pe" } });
    await prisma.course.create({
      data: {
        slug: "borrador-e2e-seguridad",
        title: "Seguridad en Excavaciones",
        summary: "",
        category: "Seguridad",
        level: "Básico",
        hours: 12,
        published: false,
        instructorId: owner.id,
        organizationId: org.id,
        modules: { create: [{ title: "Semana 1", order: 1 }] },
      },
    });
  }

  // 6. Asegurar firmante con firma subida (para Readiness 6/6 en cursos publicados)
  //    y clases en vivo en Grupo diciembre (para grupos/[id] con horario real)
  const signerCount = await prisma.orgSigner.count({
    where: { organizationId: org.id, signatureKey: { not: null } },
  });
  if (signerCount === 0) {
    const firstSigner = await prisma.orgSigner.findFirst({
      where: { organizationId: org.id },
      orderBy: { order: "asc" },
    });
    if (firstSigner) {
      await prisma.orgSigner.update({
        where: { id: firstSigner.id },
        data: { signatureKey: "signatures/e2e-demo-firma.png" },
      });
    } else {
      await prisma.orgSigner.create({
        data: {
          organizationId: org.id,
          name: "Ing. Marco Salas",
          role: "Gerente General",
          signatureKey: "signatures/e2e-demo-firma.png",
          order: 1,
        },
      });
    }
  }

  const liveCount = await prisma.groupLiveClass.count({ where: { groupId: group.id } });
  if (liveCount === 0) {
    await prisma.groupLiveClass.createMany({
      data: rescate.modules.map((m, i) => ({
        groupId: group.id,
        moduleId: m.id,
        startsAt: new Date(group.startsAt.getTime() + (i * 7 + 3) * 86_400_000 + 19 * 3_600_000),
        durationMin: 90,
        url:
          i % 2 === 0 ? "https://meet.google.com/e2e-live-room" : "https://zoom.us/j/81234567890",
      })),
    });
  }

  // 7. Exportar IDs de fixtures para specs de E2E (recibos propio/ajeno y grupo para skeletons)
  const rosaEnr = await prisma.enrollment.findFirstOrThrow({
    where: {
      userId: rosa.id,
      receiptNumber: { not: null },
      status: { in: ["ACTIVE", "COMPLETED"] },
    },
  });
  const mariaReceiptEnr = await prisma.enrollment.findFirstOrThrow({
    where: {
      userId: maria.id,
      receiptNumber: { not: null },
      status: { in: ["ACTIVE", "COMPLETED"] },
    },
  });
  const authDir = path.resolve(root, "e2e/.auth");
  fs.mkdirSync(authDir, { recursive: true });
  fs.writeFileSync(
    path.join(authDir, "e2e-fixtures.json"),
    JSON.stringify(
      {
        rosaReceiptEnrollmentId: rosaEnr.id,
        mariaReceiptEnrollmentId: mariaReceiptEnr.id,
        rescateGroupId: group.id,
      },
      null,
      2,
    ),
  );
  console.log("✅ seed-e2e completado contra", dbUrl);
}

async function main() {
  run("pnpm exec prisma migrate deploy");
  run("pnpm exec tsx prisma/seed.ts");
  const prisma = new PrismaClient({ datasources: { db: { url: dbUrl } } });
  try {
    await enrich(prisma);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error("❌ Error en seed-e2e:", err);
  process.exit(1);
});
