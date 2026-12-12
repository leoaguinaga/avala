import type { PrismaClient } from "@prisma/client";

/**
 * Datos del aula del alumno (plan 005): un curso por semanas con un grupo en curso para
 * rosa.quispe@avala.pe. Idempotente: borra y vuelve a crear solo este curso. Lo usa prisma/seed.ts y
 * también se puede correr suelto sin tocar el resto de la base:
 *   pnpm tsx prisma/seed-aula.ts
 */

const SLUG = "rescate-en-altura-2026";
const DAY = 86_400_000;
const YT = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";

/** Hoy a una hora de Lima, desplazado `days` días. */
function lima(days: number, hour: number, minute = 0): Date {
  const now = new Date();
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(
    new Date(now.getTime() + days * DAY),
  );
  return new Date(
    `${ymd}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00-05:00`,
  );
}

export async function seedAulaDemo(prisma: PrismaClient) {
  const org = await prisma.organization.findUnique({ where: { slug: "altura-segura" } });
  const rosa = await prisma.user.findUnique({ where: { email: "rosa.quispe@avala.pe" } });
  const owner = await prisma.user.findUnique({ where: { email: "profe@avala.pe" } });
  const docente = await prisma.user.findUnique({ where: { email: "docente@avala.pe" } });
  if (!org || !rosa || !owner) {
    console.log(
      "· seed-aula: falta la organización o Rosa Quispe; corre primero el seed completo.",
    );
    return;
  }

  await prisma.ticket.deleteMany({ where: { course: { slug: SLUG } } });
  await prisma.course.deleteMany({ where: { slug: SLUG } });

  // El grupo empezó hace 9 días: la semana 2 está en curso.
  const groupStart = lima(-9, 0, 0);

  const course = await prisma.course.create({
    data: {
      slug: SLUG,
      title: "Rescate en Altura y Espacios Confinados",
      summary:
        "Técnicas de rescate vertical, sistemas de anclaje y protocolos de ingreso a espacios confinados según la G.050.",
      category: "Seguridad",
      level: "Intermedio",
      hours: 24,
      pricePen: 320,
      modality: "Semipresencial",
      coverUrl: "/images/courses/course-default.svg",
      published: true,
      blockLabel: "WEEK",
      certRequireLessons: false,
      certRequireQuizzes: false,
      certRequireTasks: true,
      certRequireExam: false,
      instructorId: owner.id,
      organizationId: org.id,
    },
  });

  type R = [
    title: string,
    kind: "VIDEO" | "DOCUMENT" | "LINK" | "LIVE" | "RECORDING",
    url: string,
    extra?: { min?: number; at?: Date; desc?: string },
  ];
  const weeks: { title: string; resources: R[] }[] = [
    {
      title: "Marco normativo y evaluación de riesgos",
      resources: [
        ["Bienvenida y cómo usar el aula", "VIDEO", YT, { min: 6 }],
        [
          "Norma G.050 · Seguridad durante la construcción",
          "DOCUMENT",
          "https://drive.google.com/file/d/1A2b3C4d5E6f7G8h9I0j/view",
        ],
        ["Matriz IPERC de ejemplo", "DOCUMENT", "https://1drv.ms/x/s!AmatrizIperc2026"],
        [
          "Clase 1 · Riesgos en trabajos en altura",
          "LIVE",
          "https://meet.google.com/abc-defg-hij",
          { at: lima(-6, 19), min: 90 },
        ],
        ["Grabación · Clase 1", "RECORDING", YT, { min: 88 }],
      ],
    },
    {
      title: "Sistemas de anclaje y equipos",
      resources: [
        [
          "Arnés, líneas de vida y conectores",
          "VIDEO",
          YT,
          { min: 14, desc: "Revisa el video antes de la clase del jueves." },
        ],
        [
          "Ficha técnica: anclajes certificados",
          "DOCUMENT",
          "https://drive.google.com/file/d/9Z8y7X6w5V4u3T2s1R0q/view",
        ],
        [
          "Calculadora de factor de caída",
          "LINK",
          "https://www.petzl.com/INT/es/Profesional/Factor-de-caida",
        ],
        [
          "Clase 2 · Anclajes en estructura metálica",
          "LIVE",
          "https://meet.google.com/klm-nopq-rst",
          { at: lima(0, 19), min: 90 },
        ],
        [
          "Clase 3 · Práctica guiada de nudos",
          "LIVE",
          "https://zoom.us/j/81234567890",
          { at: lima(2, 19), min: 90 },
        ],
      ],
    },
    {
      title: "Rescate vertical",
      resources: [
        ["Técnicas de rescate con polipasto", "VIDEO", YT, { min: 18 }],
        [
          "Protocolo de rescate (PDF)",
          "DOCUMENT",
          "https://drive.google.com/file/d/0P9o8I7u6Y5t4R3e2W1q/view",
        ],
        [
          "Clase 4 · Simulacro de rescate",
          "LIVE",
          "https://meet.google.com/uvw-xyza-bcd",
          { at: lima(6, 19), min: 120 },
        ],
      ],
    },
    {
      title: "Espacios confinados",
      resources: [
        ["Permiso de ingreso y monitoreo de gases", "VIDEO", YT, { min: 16 }],
        [
          "Formato de permiso de trabajo",
          "DOCUMENT",
          "https://docs.google.com/document/d/1PermisoTrabajoEspacioConfinado/edit",
        ],
        [
          "Clase 5 · Cierre y repaso",
          "LIVE",
          "https://meet.google.com/efg-hijk-lmn",
          { at: lima(13, 19), min: 90 },
        ],
      ],
    },
  ];

  const modules = [];
  for (const [i, w] of weeks.entries()) {
    modules.push(
      await prisma.module.create({
        data: {
          title: w.title,
          order: i + 1,
          courseId: course.id,
          lessons: {
            create: w.resources.map(([title, kind, url, extra], j) => ({
              title,
              kind,
              url,
              order: j + 1,
              durationMin: extra?.min ?? 0,
              startsAt: extra?.at ?? null,
              description: extra?.desc ?? null,
            })),
          },
        },
        include: { lessons: true },
      }),
    );
  }

  const [t1] = await Promise.all([
    prisma.assessment.create({
      data: {
        courseId: course.id,
        moduleId: modules[0].id,
        kind: "TASK",
        title: "Tarea 1 · IPERC de tu frente de trabajo",
        description:
          "Completa la matriz IPERC para una tarea real de tu trabajo y sube el enlace al archivo.",
        passingScore: 14,
        dueDays: 6,
        required: true,
      },
    }),
    prisma.assessment.create({
      data: {
        courseId: course.id,
        moduleId: modules[1].id,
        kind: "TASK",
        title: "Tarea 2 · Plan de anclaje",
        description:
          "Dibuja o fotografía un plan de anclaje para una estructura metálica e indica el factor de caída.",
        passingScore: 14,
        dueDays: 5,
        required: true,
      },
    }),
    prisma.assessment.create({
      data: {
        courseId: course.id,
        moduleId: modules[2].id,
        kind: "TASK",
        title: "Tarea 3 · Video del simulacro",
        description:
          "Sube el enlace al video de tu simulacro de rescate (YouTube no listado o Drive).",
        passingScore: 14,
        dueDays: 4,
        required: true,
      },
    }),
    prisma.assessment.create({
      data: {
        courseId: course.id,
        moduleId: modules[1].id,
        kind: "QUIZ",
        title: "Quiz · Equipos de protección",
        passingScore: 14,
      },
    }),
    prisma.assessment.create({
      data: {
        courseId: course.id,
        kind: "EXAM",
        title: "Examen final",
        passingScore: 14,
        maxAttempts: 2,
        timeLimitMin: 45,
      },
    }),
  ]);

  // Plan 006: la semana 2 tiene dos sesiones (una página cada una); las demás son una sola sesión.
  const [s1, s2] = await Promise.all([
    prisma.blockSession.create({
      data: { moduleId: modules[1].id, title: "Equipos y anclajes", order: 1 },
    }),
    prisma.blockSession.create({
      data: { moduleId: modules[1].id, title: "Práctica guiada de nudos", order: 2 },
    }),
  ]);
  const secondHalf = modules[1].lessons.filter((l) => l.title.startsWith("Clase 3"));
  await prisma.lesson.updateMany({
    where: { moduleId: modules[1].id, id: { notIn: secondHalf.map((l) => l.id) } },
    data: { sessionId: s1.id },
  });
  await prisma.lesson.updateMany({
    where: { id: { in: secondHalf.map((l) => l.id) } },
    data: { sessionId: s2.id },
  });
  await prisma.assessment.updateMany({
    where: { moduleId: modules[1].id, kind: "TASK" },
    data: { sessionId: s1.id },
  });
  await prisma.assessment.updateMany({
    where: { moduleId: modules[1].id, kind: "QUIZ" },
    data: { sessionId: s2.id },
  });

  const group = await prisma.courseGroup.create({
    data: {
      courseId: course.id,
      name: "Grupo diciembre",
      startsAt: groupStart,
      endsAt: new Date(groupStart.getTime() + 28 * DAY),
      scheduleLabel: "Mar y jue · 7:00 a 8:30 p. m.",
      seats: 25,
      published: true,
      instructorId: docente?.id ?? null,
    },
  });

  const enrollment = await prisma.enrollment.create({
    data: {
      userId: rosa.id,
      courseId: course.id,
      groupId: group.id,
      status: "ACTIVE",
      activatedAt: lima(-10, 10),
      lastAccessAt: lima(-1, 21),
      paymentMethod: "YAPE",
      receiptNumber: "R001-00031",
      accessToken: "mat-rosa-rescate",
    },
  });

  // Semana 1 revisada casi completa; semana 2 recién empezada.
  const reviewed = [
    modules[0].lessons[0],
    modules[0].lessons[1],
    modules[0].lessons[4],
    modules[1].lessons[0],
  ];
  await prisma.lessonProgress.createMany({
    data: reviewed.map((l) => ({ enrollmentId: enrollment.id, lessonId: l.id })),
  });

  await prisma.submission.create({
    data: {
      enrollmentId: enrollment.id,
      assessmentId: t1.id,
      contentUrlOrText: "https://drive.google.com/file/d/1RosaIpercFrenteTrabajo/view",
      score: 16,
      status: "APPROVED",
      feedback: "Buen análisis. Agrega controles de ingeniería para el riesgo de caída de objetos.",
      submittedAt: lima(-4, 22),
      gradedAt: lima(-2, 9),
    },
  });

  await prisma.ticket.create({
    data: {
      userId: rosa.id,
      organizationId: org.id,
      courseId: course.id,
      category: "CONTENT",
      subject: "¿La Tarea 2 puede ser a mano?",
      message: "Hola, ¿puedo hacer el plan de anclaje a mano y subir una foto?",
      answer: "Sí, Rosa. Que se lean bien las medidas y el factor de caída.",
      answeredAt: lima(-1, 10),
      answeredById: docente?.id ?? owner.id,
      createdAt: lima(-2, 20),
    },
  });

  console.log(`· seed-aula: ${course.title} (${group.name}) para ${rosa.email}`);
}

// Ejecución directa: `pnpm tsx prisma/seed-aula.ts`
if (process.argv[1]?.endsWith("seed-aula.ts")) {
  void import("@prisma/client").then(({ PrismaClient }) => {
    const prisma = new PrismaClient();
    return seedAulaDemo(prisma)
      .catch((e) => {
        console.error(e);
        process.exitCode = 1;
      })
      .finally(() => prisma.$disconnect());
  });
}
