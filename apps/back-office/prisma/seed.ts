import {
  PrismaClient,
  OrgRole,
  EnrollmentStatus,
  CertificateStatus,
  SubmissionStatus,
  TicketStatus,
} from "@prisma/client";
import { hashPassword } from "better-auth/crypto";
import { createHash } from "node:crypto";
import { seedAulaDemo } from "./seed-aula";
import { seedMaquinariaDemo } from "./seed-maquinaria";

const prisma = new PrismaClient();

const PASSWORD = "Password123!";
const VIDEO = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);
const daysFromNow = (n: number) => daysAgo(-n);
const sha = (s: string) => createHash("sha256").update(s).digest("hex");

const DRIVE_PDF = "https://drive.google.com/file/d/1A2b3C4d5E6f7G8h9I0j/view";

// [título, minutos, tipo?, extra?] — cada recurso es un enlace externo.
type LessonSeed =
  | [title: string, minutes: number]
  | [
      title: string,
      minutes: number,
      kind: "VIDEO" | "DOCUMENT" | "LINK" | "LIVE",
      extra?: { url?: string; startsAt?: Date; description?: string },
    ];
type ModuleSeed = { title: string; lessons: LessonSeed[] };

async function createCourse(data: {
  slug: string;
  title: string;
  summary: string;
  category: string;
  level: string;
  hours: number;
  pricePen?: number;
  modality?: string;
  badge?: string;
  coverUrl: string;
  published: boolean;
  liveSessionUrl?: string;
  instructorId: string;
  organizationId: string;
  modules: ModuleSeed[];
  assessments?: { title: string; description: string; passingScore?: number }[];
}) {
  return prisma.course.create({
    data: {
      slug: data.slug,
      title: data.title,
      summary: data.summary,
      category: data.category,
      level: data.level,
      hours: data.hours,
      pricePen: data.pricePen,
      modality: data.modality ?? "Asíncrono",
      badge: data.badge,
      coverUrl: data.coverUrl,
      published: data.published,
      liveSessionUrl: data.liveSessionUrl,
      instructorId: data.instructorId,
      organizationId: data.organizationId,
      modules: {
        create: data.modules.map((m, mi) => ({
          title: m.title,
          order: mi + 1,
          lessons: {
            create: m.lessons.map(([title, durationMin, kind = "VIDEO", extra], li) => ({
              title,
              order: li + 1,
              durationMin,
              kind,
              url: extra?.url ?? (kind === "VIDEO" ? VIDEO : null),
              startsAt: extra?.startsAt ?? null,
              description: extra?.description ?? null,
            })),
          },
        })),
      },
      assessments: data.assessments ? { create: data.assessments } : undefined,
    },
    include: {
      modules: {
        orderBy: { order: "asc" },
        include: { lessons: { orderBy: { order: "asc" } } },
      },
      assessments: true,
    },
  });
}

type CourseFull = Awaited<ReturnType<typeof createCourse>>;

/** Marca como completadas las primeras `count` lecciones del curso (en orden). */
async function markProgress(enrollmentId: string, course: CourseFull, count: number) {
  const lessons = course.modules.flatMap((m) => m.lessons).slice(0, count);
  for (const [i, lesson] of lessons.entries()) {
    await prisma.lessonProgress.create({
      data: {
        enrollmentId,
        lessonId: lesson.id,
        completedAt: daysAgo(Math.max(1, lessons.length - i)),
      },
    });
  }
}

async function main() {
  console.log("🌱 Iniciando seed de Avala (3 marcas + Público v2)...");

  // Limpieza (orden inverso de dependencias)
  await prisma.passwordResetToken.deleteMany();
  await prisma.invitation.deleteMany();
  await prisma.certificateVerification.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.certificate.deleteMany();
  await prisma.submission.deleteMany();
  await prisma.assessment.deleteMany();
  await prisma.lessonProgress.deleteMany();
  await prisma.lesson.deleteMany();
  await prisma.module.deleteMany();
  await prisma.enrollment.deleteMany();
  await prisma.course.deleteMany();
  await prisma.orgSigner.deleteMany();
  await prisma.organizationMember.deleteMany();
  await prisma.organization.deleteMany();
  await prisma.ticket.deleteMany();
  await prisma.session.deleteMany();
  await prisma.account.deleteMany();
  await prisma.verification.deleteMany();
  await prisma.user.deleteMany();

  // ---------------------------------------------------------------------------
  // 1. Organizaciones (3 marcas: Altura Segura, ICN, Avala)
  // ---------------------------------------------------------------------------
  const alturaSegura = await prisma.organization.create({
    data: {
      slug: "altura-segura",
      name: "Altura Segura SAC",
      legalName: "Altura Segura S.A.C.",
      ruc: "20601234567",
      tagline: "Certificadora en seguridad industrial · Chiclayo",
      accentColor: "#E8590C",
      initials: "AS",
      city: "Chiclayo, Perú",
      contactEmail: "hola@alturasegura.pe",
      contactPhone: "51987120450",
      foundedYear: 2016,
      yapeNumber: "987 120 450",
      yapeHolder: "Altura Segura SAC",
      plinNumber: "987 120 450",
      bankName: "BCP Soles",
      bankAccount: "305-2481902-0-41",
      bankCci: "002-305-002481902041-19",
      signers: {
        create: [
          { name: "Ing. Carlos Mendoza", role: "Docente del curso", order: 1 },
          { name: "Rocío Ñique Vera", role: "Gerencia general", order: 2 },
        ],
      },
    },
  });

  const icn = await prisma.organization.create({
    data: {
      slug: "instituto-contable-del-norte",
      name: "Instituto Contable del Norte",
      legalName: "Instituto Contable del Norte E.I.R.L.",
      ruc: "20548791234",
      tagline: "Especialización tributaria y contable · Trujillo",
      accentColor: "#0F5F5C",
      initials: "ICN",
      city: "Trujillo, Perú",
      contactEmail: "admision@icnorte.edu.pe",
      contactPhone: "51944888210",
      foundedYear: 2014,
      yapeNumber: "944 888 210",
      yapeHolder: "Instituto Contable del Norte EIRL",
      plinNumber: "944 888 210",
      bankName: "Interbank Soles",
      bankAccount: "600-3004129812",
      bankCci: "003-600-003004129812-84",
      signers: {
        create: [
          { name: "CPC Carmen Salas Rojas", role: "Coordinadora académica", order: 1 },
          { name: "Mg. Luis Alarcón Díaz", role: "Dirección general", order: 2 },
        ],
      },
    },
  });

  const avalaDemoOrg = await prisma.organization.create({
    data: {
      slug: "avala",
      name: "Avala Academia",
      legalName: "Avala Tecnología Educativa S.A.C.",
      ruc: "20609988771",
      tagline: "Academia demostrativa de certificación verificable · Lima",
      accentColor: "#2A2A28",
      initials: "AV",
      city: "Lima, Perú",
      contactEmail: "leoaguinaga03@outlook.com",
      contactPhone: "51960606442",
      foundedYear: 2016,
      yapeNumber: "999 888 777",
      yapeHolder: "Avala Tecnología Educativa SAC",
      plinNumber: "999 888 777",
      bankName: "BCP Soles",
      bankAccount: "193-98402194-0-12",
      bankCci: "002-193-0098402194012-14",
      signers: {
        create: [
          { name: "Ing. Marco Viteri Valdivia", role: "Director académico", order: 1 },
          { name: "Comité de Acreditación", role: "Secretaría académica", order: 2 },
        ],
      },
    },
  });

  console.log("✅ Organizaciones: Altura Segura SAC, ICN, Avala Academia");

  // ---------------------------------------------------------------------------
  // 2. Usuarios (Instructores + Alumnos + Rosa Quispe + María Ñiquén)
  // ---------------------------------------------------------------------------
  const instructor = await prisma.user.create({
    data: {
      name: "Ing. Marco Viteri Valdivia",
      email: "profe@avala.pe",
      emailVerified: true,
      institution: "Altura Segura SAC",
      avatarUrl: "/images/avatars/instructor.svg",
      publicSlug: "marco-viteri",
    },
  });

  const instructor2 = await prisma.user.create({
    data: {
      name: "CPC Carmen Salas Rojas",
      email: "profe2@avala.pe",
      emailVerified: true,
      institution: "Instituto Contable del Norte",
      avatarUrl: "/images/avatars/instructor.svg",
      publicSlug: "carmen-salas",
    },
  });

  // Docente puro (plan 004): solo es INSTRUCTOR en Altura Segura; no confirma pagos ni emite.
  const docente = await prisma.user.create({
    data: {
      name: "Ing. Paola Ríos Cárdenas",
      email: "docente@avala.pe",
      emailVerified: true,
      institution: "Altura Segura SAC",
      avatarUrl: "/images/avatars/instructor.svg",
    },
  });

  // Cuenta del equipo Avala: ADMIN de Altura Segura (confirma pagos y emite certificados).
  const leoAdmin = await prisma.user.create({
    data: {
      name: "Leonardo Aguinaga",
      email: "leoaguinaga03@outlook.com",
      emailVerified: true,
      institution: "Altura Segura SAC",
    },
  });

  const rosaQuispe = await prisma.user.create({
    data: {
      name: "Rosa Quispe Huamán",
      email: "rosa.quispe@avala.pe",
      emailVerified: true,
      documentType: "DNI",
      documentNumber: "45895821",
      institution: "Altura Segura SAC",
      avatarUrl: "/images/avatars/student.svg",
      publicSlug: "rosa-quispe",
      publicHeadline: "Técnica en seguridad industrial",
      publicCity: "Chiclayo",
      publicEnabled: true,
      publicConsentAt: daysAgo(15),
      publicShowGrades: true,
      publicShowCity: true,
      publicIndexable: false,
      dniVerifiedAt: daysAgo(30),
    },
  });

  const mariaNiquen = await prisma.user.create({
    data: {
      name: "María de los Ángeles Ñiquén Santisteban",
      email: "maria.niquen@avala.pe",
      emailVerified: true,
      documentType: "DNI",
      documentNumber: "47123984",
      institution: "Instituto Contable del Norte",
      avatarUrl: "/images/avatars/student.svg",
      publicSlug: "maria-niquen",
      publicHeadline: "Contadora pública colegiada",
      publicCity: "Trujillo",
      publicEnabled: true,
      publicConsentAt: daysAgo(5),
      publicShowGrades: true,
      publicShowCity: true,
      publicIndexable: false,
      dniVerifiedAt: daysAgo(10),
    },
  });

  const studentData = [
    [
      "Alejandro Morales Peñaloza",
      "alumno@certifox.pe",
      "72499203",
      "Minera Las Bambas",
      "alejandro-morales",
    ],
    [
      "Lucía Fernández Torres",
      "lucia@certifox.pe",
      "45891204",
      "Sociedad Minera Cerro Verde",
      "lucia-fernandez",
    ],
    ["Diego Quispe Mamani", "diego@certifox.pe", "70123456", "Antamina", "diego-quispe"],
    ["Jorge Paredes Linares", "jorge@certifox.pe", "46789012", "Southern Peru", "jorge-paredes"],
  ] as const;

  const [alejandro, lucia, diego, jorge] = await Promise.all(
    studentData.map(([name, email, documentNumber, institution, publicSlug]) =>
      prisma.user.create({
        data: {
          name,
          email,
          emailVerified: true,
          documentType: "DNI",
          documentNumber,
          institution,
          avatarUrl: "/images/avatars/student.svg",
          publicSlug,
          publicEnabled: false,
        },
      }),
    ),
  );

  // Memberships
  await prisma.organizationMember.createMany({
    data: [
      { organizationId: alturaSegura.id, userId: instructor.id, role: OrgRole.OWNER },
      { organizationId: icn.id, userId: instructor2.id, role: OrgRole.OWNER },
      { organizationId: avalaDemoOrg.id, userId: instructor.id, role: OrgRole.INSTRUCTOR },
      { organizationId: alturaSegura.id, userId: docente.id, role: OrgRole.INSTRUCTOR },
      { organizationId: alturaSegura.id, userId: leoAdmin.id, role: OrgRole.ADMIN },
      { organizationId: alturaSegura.id, userId: rosaQuispe.id, role: OrgRole.STUDENT },
      { organizationId: icn.id, userId: rosaQuispe.id, role: OrgRole.STUDENT },
      { organizationId: icn.id, userId: mariaNiquen.id, role: OrgRole.STUDENT },
    ],
  });

  const hashed = await hashPassword(PASSWORD);
  for (const u of [
    instructor,
    instructor2,
    docente,
    leoAdmin,
    rosaQuispe,
    mariaNiquen,
    alejandro,
    lucia,
    diego,
    jorge,
  ]) {
    await prisma.account.create({
      data: {
        userId: u.id,
        accountId: u.id,
        providerId: "credential",
        password: hashed,
      },
    });
  }

  // ---------------------------------------------------------------------------
  // 3. Cursos publicados (Altura Segura, ICN, Avala) + 1 borrador
  // ---------------------------------------------------------------------------
  const alturaN1 = await createCourse({
    slug: "trabajo-seguro-en-altura-nivel-1",
    title: "Trabajo seguro en altura · Nivel 1",
    summary:
      "Uso correcto de arnés, líneas de vida, cálculo de factor de caída y rescate industrial conforme a normativa peruana.",
    category: "Trabajo en altura",
    level: "Básico",
    hours: 8,
    pricePen: 180,
    modality: "Video + evaluación",
    badge: "Nuevo",
    coverUrl: "/images/courses/course-default.svg",
    published: true,
    instructorId: instructor.id,
    organizationId: alturaSegura.id,
    modules: [
      {
        title: "Módulo 1: Protección contra caídas",
        lessons: [
          ["Arnés, líneas de vida y anclajes", 30],
          ["Cálculo del factor de caída", 25],
        ],
      },
    ],
    assessments: [
      {
        title: "Examen final práctico de altura",
        description: "Checklist de inspección de arnés y maniobra segura.",
        passingScore: 14,
      },
    ],
  });

  const ssoma = await createCourse({
    slug: "induccion-ssoma-2026",
    title: "Inducción SSOMA 2026",
    summary:
      "Seguridad, salud ocupacional y medio ambiente según Ley 29783 para contratistas y supervisores de obra.",
    category: "Seguridad industrial",
    level: "Intermedio",
    hours: 12,
    pricePen: 150,
    modality: "Asíncrono + examen",
    badge: "Últimos cupos",
    coverUrl: "/images/courses/course-iso9001.svg",
    published: true,
    instructorId: instructor.id,
    organizationId: alturaSegura.id,
    modules: [
      {
        title: "Módulo 1: Marco Ley 29783",
        lessons: [
          ["Identificación de peligros (IPERC)", 35],
          ["Permisos de trabajo de alto riesgo", 40],
        ],
      },
    ],
    assessments: [
      {
        title: "Evaluación SSOMA",
        description: "Matriz IPERC aplicada a obra.",
        passingScore: 14,
      },
    ],
  });

  const maquinaria = await createCourse({
    slug: "seguridad-operativa-maquinaria-pesada",
    title: "Seguridad Operativa en Maquinaria Pesada",
    summary:
      "Protocolos integrales de mitigación de fatalidades, inspección pre-operativa de equipos de línea amarilla y maniobras certificadas.",
    category: "Maquinaria",
    level: "Intermedio",
    hours: 48,
    pricePen: 280,
    modality: "En vivo + proyecto",
    coverUrl: "/images/courses/course-haccp.svg",
    published: true,
    liveSessionUrl: "https://meet.google.com/abc-defg-hij",
    instructorId: instructor.id,
    organizationId: alturaSegura.id,
    modules: [
      {
        title: "Fundamentos y marco legal",
        lessons: [
          ["Normativa OSHA e ISO 45001 en Operaciones", 25],
          ["Inspección Pre-Uso y Checklist Crítico", 35],
          [
            "Material de estudio · Semana 1",
            0,
            "DOCUMENT",
            { url: DRIVE_PDF, description: "Lectura obligatoria antes de la clase en vivo." },
          ],
          [
            "Clase en vivo · Resolución de casos",
            90,
            "LIVE",
            { url: "https://meet.google.com/abc-defg-hij", startsAt: daysAgo(3) },
          ],
        ],
      },
      {
        title: "Maniobras y zonas ciegas",
        lessons: [
          ["Cálculo de Radio de Giro y Puntos Ciegos", 40],
          ["Procedimientos de Emergencia y Volcamiento", 30],
          [
            "Clase en vivo · Simulacro de volcamiento",
            90,
            "LIVE",
            { url: "https://meet.google.com/abc-defg-hij", startsAt: daysFromNow(4) },
          ],
        ],
      },
    ],
    assessments: [
      {
        title: "Evaluación Práctica: Checklist de Inspección 360°",
        description:
          "Sube un enlace a tu informe técnico o escribe tu análisis de campo pre-operacional.",
        passingScore: 14,
      },
    ],
  });

  const niifPymes = await createCourse({
    slug: "niif-para-pymes-2026",
    title: "NIIF para pymes · 2026",
    summary:
      "Aplicación práctica de las Normas Internacionales de Información Financiera para pequeñas y medianas empresas peruanas.",
    category: "Contabilidad",
    level: "Intermedio",
    hours: 24,
    pricePen: 220,
    modality: "Video + casos SUNAT",
    badge: "Nuevo",
    coverUrl: "/images/courses/course-bpm.svg",
    published: true,
    instructorId: instructor2.id,
    organizationId: icn.id,
    modules: [
      {
        title: "Módulo 1: Estados financieros",
        lessons: [
          ["Reconocimiento de ingresos y NIIF 15", 40],
          ["Inventarios y propiedad planta y equipo", 45],
        ],
      },
    ],
    assessments: [
      {
        title: "Caso práctico NIIF PYMES",
        description: "Ajustes contables de cierre de ejercicio.",
        passingScore: 14,
      },
    ],
  });

  const sireSunat = await createCourse({
    slug: "sire-y-libros-electronicos-sunat",
    title: "SIRE y Libros Electrónicos SUNAT",
    summary:
      "Gestión del Sistema Integrado de Registros Electrónicos (RVIE y RCE), validaciones y subsanación de inconsistencias.",
    category: "Tributación",
    level: "Avanzado",
    hours: 16,
    pricePen: 190,
    modality: "Práctico en vivo",
    coverUrl: "/images/courses/course-iso9001.svg",
    published: true,
    instructorId: instructor2.id,
    organizationId: icn.id,
    modules: [
      {
        title: "Módulo 1: RVIE y RCE",
        lessons: [["Comparación y reemplazo de propuesta", 35]],
      },
    ],
  });

  const demoAvalaCourse = await createCourse({
    slug: "diseno-de-evaluaciones-por-competencias",
    title: "Diseño de evaluaciones por competencias",
    summary:
      "Cómo construir rúbricas, exámenes y evidencias verificables para acreditación técnica.",
    category: "Gestión académica",
    level: "Básico",
    hours: 14,
    pricePen: 120,
    modality: "Asíncrono",
    coverUrl: "/images/courses/course-default.svg",
    published: true,
    instructorId: instructor.id,
    organizationId: avalaDemoOrg.id,
    modules: [
      {
        title: "Módulo 1: Rúbricas verificables",
        lessons: [["Criterios de aprobación y trazabilidad", 30]],
      },
    ],
  });

  const borrador = await createCourse({
    slug: "izaje-de-cargas-y-rigging",
    title: "Izaje de Cargas y Rigging (Borrador)",
    summary:
      "Curso en preparación: planificación de izajes críticos, tablas de carga y señalización.",
    category: "Maquinaria",
    level: "Intermedio",
    hours: 20,
    pricePen: 240,
    coverUrl: "/images/courses/course-default.svg",
    published: false,
    instructorId: docente.id,
    organizationId: alturaSegura.id,
    modules: [
      {
        title: "Módulo 1: Planificación del Izaje",
        lessons: [["Tablas de Carga y Radios de Operación", 35]],
      },
    ],
  });

  // ---------------------------------------------------------------------------
  // 4. Matrículas y certificados de ejemplo (Rosa Quispe, María Ñiquén, Alejandro, Lucía, Diego)
  // ---------------------------------------------------------------------------

  // Rosa Quispe: 3 vigentes + 1 vencido (público activo)
  const enrRosaAltura = await prisma.enrollment.create({
    data: {
      userId: rosaQuispe.id,
      courseId: alturaN1.id,
      status: EnrollmentStatus.COMPLETED,
      activatedAt: daysAgo(20),
      completedAt: daysAgo(3),
      certificate: {
        create: {
          code: "AVL-7Q4K-2M9X",
          sha256: sha("AVL-7Q4K-2M9X"),
          status: CertificateStatus.VALID,
          issuedAt: daysAgo(3),
          expiresAt: daysFromNow(365),
          hours: 8,
          grade: 16,
          place: "Chiclayo, Perú",
          shownOnProfile: true,
        },
      },
    },
  });
  await markProgress(enrRosaAltura.id, alturaN1, 2);

  await prisma.enrollment.create({
    data: {
      userId: rosaQuispe.id,
      courseId: ssoma.id,
      status: EnrollmentStatus.COMPLETED,
      activatedAt: daysAgo(45),
      completedAt: daysAgo(12),
      certificate: {
        create: {
          code: "AVL-2026-00418",
          sha256: sha("AVL-2026-00418"),
          status: CertificateStatus.VALID,
          issuedAt: daysAgo(12),
          expiresAt: daysFromNow(365),
          hours: 12,
          grade: 18,
          place: "Chiclayo, Perú",
          shownOnProfile: true,
        },
      },
    },
  });

  await prisma.enrollment.create({
    data: {
      userId: rosaQuispe.id,
      courseId: niifPymes.id,
      status: EnrollmentStatus.COMPLETED,
      activatedAt: daysAgo(30),
      completedAt: daysAgo(7),
      certificate: {
        create: {
          code: "AVL-9P3R-5W8N",
          sha256: sha("AVL-9P3R-5W8N"),
          status: CertificateStatus.VALID,
          issuedAt: daysAgo(7),
          expiresAt: daysFromNow(730),
          hours: 24,
          grade: 17,
          place: "Trujillo, Perú",
          shownOnProfile: true,
        },
      },
    },
  });

  await prisma.enrollment.create({
    data: {
      userId: rosaQuispe.id,
      courseId: maquinaria.id,
      status: EnrollmentStatus.COMPLETED,
      activatedAt: daysAgo(800),
      completedAt: daysAgo(780),
      certificate: {
        create: {
          code: "AVL-4D8C-6T2V",
          sha256: sha("AVL-4D8C-6T2V"),
          status: CertificateStatus.EXPIRED,
          issuedAt: daysAgo(780),
          expiresAt: daysAgo(50),
          hours: 48,
          grade: 15,
          place: "Chiclayo, Perú",
          shownOnProfile: true,
        },
      },
    },
  });

  // María de los Ángeles Ñiquén Santisteban (prueba nombre largo C3)
  await prisma.enrollment.create({
    data: {
      userId: mariaNiquen.id,
      courseId: sireSunat.id,
      status: EnrollmentStatus.COMPLETED,
      activatedAt: daysAgo(25),
      completedAt: daysAgo(4),
      certificate: {
        create: {
          code: "AVL-8M5N-3K7P",
          sha256: sha("AVL-8M5N-3K7P"),
          status: CertificateStatus.VALID,
          issuedAt: daysAgo(4),
          expiresAt: daysFromNow(730),
          hours: 16,
          grade: 19,
          place: "Trujillo, Perú",
          shownOnProfile: true,
        },
      },
    },
  });

  // Alejandro — completado + certificado VÁLIDO (legacy CFX)
  const enrAleMaq = await prisma.enrollment.create({
    data: {
      userId: alejandro.id,
      courseId: maquinaria.id,
      status: EnrollmentStatus.COMPLETED,
      activatedAt: daysAgo(60),
      completedAt: daysAgo(14),
      certificate: {
        create: {
          code: "CFX-2025-9831",
          sha256: sha("CFX-2025-9831"),
          status: CertificateStatus.VALID,
          issuedAt: daysAgo(14),
          expiresAt: daysFromNow(2 * 365),
          hours: 48,
          grade: 18,
          place: "Chiclayo, Perú",
        },
      },
    },
  });
  await markProgress(enrAleMaq.id, maquinaria, 4);
  if (maquinaria.assessments[0]) {
    await prisma.submission.create({
      data: {
        assessmentId: maquinaria.assessments[0].id,
        enrollmentId: enrAleMaq.id,
        contentUrlOrText: "https://docs.google.com/document/d/informe-inspeccion-360-alejandro",
        score: 18,
        feedback:
          "Excelente nivel de detalle en el checklist. Muy buena identificación de puntos ciegos.",
        status: SubmissionStatus.APPROVED,
        submittedAt: daysAgo(20),
        gradedAt: daysAgo(18),
      },
    });
  }

  // Lucía — certificado VENCIDO y REVOCADO
  await prisma.enrollment.create({
    data: {
      userId: lucia.id,
      courseId: ssoma.id,
      status: EnrollmentStatus.COMPLETED,
      activatedAt: daysAgo(900),
      completedAt: daysAgo(880),
      certificate: {
        create: {
          code: "CFX-2024-4412",
          sha256: sha("CFX-2024-4412"),
          status: CertificateStatus.EXPIRED,
          issuedAt: daysAgo(880),
          expiresAt: daysAgo(150),
          hours: 12,
          grade: 15,
          place: "Chiclayo, Perú",
        },
      },
    },
  });

  await prisma.enrollment.create({
    data: {
      userId: lucia.id,
      courseId: demoAvalaCourse.id,
      status: EnrollmentStatus.COMPLETED,
      activatedAt: daysAgo(1400),
      completedAt: daysAgo(1360),
      certificate: {
        create: {
          code: "CFX-2023-1102",
          sha256: sha("CFX-2023-1102"),
          status: CertificateStatus.REVOKED,
          issuedAt: daysAgo(1360),
          revokedAt: daysAgo(270),
          revocationReason:
            "Recertificación anual vencida y falta de actualización en norma técnica.",
          showRevokeReason: true,
          hours: 14,
          place: "Lima, Perú",
        },
      },
    },
  });

  // Diego — certificado OBSERVADO legacy
  await prisma.enrollment.create({
    data: {
      userId: diego.id,
      courseId: alturaN1.id,
      status: EnrollmentStatus.COMPLETED,
      activatedAt: daysAgo(100),
      completedAt: daysAgo(70),
      certificate: {
        create: {
          code: "CFX-2026-7788",
          sha256: sha("CFX-2026-7788"),
          status: CertificateStatus.OBSERVED,
          issuedAt: daysAgo(70),
          expiresAt: daysFromNow(365),
          hours: 8,
          place: "Chiclayo, Perú",
        },
      },
    },
  });

  // Ticket de ejemplo
  await prisma.ticket.create({
    data: {
      userId: alejandro.id,
      subject: "Consulta sobre descarga de certificado en PDF",
      category: "CERTIFICATE",
      message: "Necesito validar mi enlace público para enviarlo a mi supervisor.",
      status: TicketStatus.OPEN,
      createdAt: daysAgo(1),
    },
  });

  // Auditoría
  await prisma.auditLog.create({
    data: {
      actorId: instructor.id,
      action: "ISSUE_CERTIFICATE",
      targetType: "Certificate",
      targetId: "AVL-7Q4K-2M9X",
      organizationId: alturaSegura.id,
      metadata: { code: "AVL-7Q4K-2M9X" },
      createdAt: daysAgo(3),
    },
  });

  // Invitaciones de prueba (06 · Acceso: vigente y vencida)
  await prisma.invitation.createMany({
    data: [
      {
        token: "inv-vigente-demo",
        email: "nuevo.alumno@avala.pe",
        name: "Camila Torres Huamán",
        documentNumber: "74561289",
        role: OrgRole.STUDENT,
        organizationId: alturaSegura.id,
        courseId: alturaN1.id,
        expiresAt: daysFromNow(7),
      },
      {
        token: "inv-vencida-demo",
        email: "rosa.quispe@avala.pe",
        name: "Rosa Quispe Huamán",
        documentNumber: "45895821",
        role: OrgRole.STUDENT,
        organizationId: alturaSegura.id,
        courseId: ssoma.id,
        expiresAt: daysAgo(1),
      },
    ],
  });

  // Matrículas de prueba con accessToken para todos los estados de 08 · Matrícula (R3–R6)
  await prisma.enrollment.create({
    data: {
      userId: jorge.id,
      courseId: alturaN1.id,
      status: EnrollmentStatus.PENDING,
      accessToken: "mat-pago-pendiente",
      reservedUntil: daysFromNow(2),
    },
  });

  await prisma.enrollment.create({
    data: {
      userId: alejandro.id,
      courseId: ssoma.id,
      status: EnrollmentStatus.PENDING,
      accessToken: "mat-pago-revision",
      paymentMethod: "YAPE",
      paymentOperationCode: "04582193",
      paymentSubmittedAt: daysAgo(0),
      reservedUntil: daysFromNow(2),
    },
  });

  await prisma.enrollment.create({
    data: {
      userId: diego.id,
      courseId: ssoma.id,
      status: EnrollmentStatus.OBSERVED,
      accessToken: "mat-pago-observado",
      paymentMethod: "YAPE",
      paymentOperationCode: "03912844",
      paymentAmountReceived: 120,
      observedReason:
        "El monto no coincide; faltan S/ 30.00. Puedes yapear la diferencia al mismo número.",
      paymentSubmittedAt: daysAgo(1),
      reservedUntil: daysFromNow(1),
    },
  });

  await prisma.enrollment.create({
    data: {
      userId: lucia.id,
      courseId: alturaN1.id,
      status: EnrollmentStatus.ACTIVE,
      accessToken: "mat-acceso-habilitado",
      paymentMethod: "YAPE",
      paymentOperationCode: "04819201",
      paymentSubmittedAt: daysAgo(1),
      activatedAt: new Date(),
      receiptNumber: "B001-00421",
    },
  });

  void borrador;
  await seedAulaDemo(prisma);
  await seedMaquinariaDemo(prisma);
  console.log("✨ Seed de Avala completado. Contraseña de prueba:", PASSWORD);
}

main()
  .catch((e) => {
    console.error("❌ Error en seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
