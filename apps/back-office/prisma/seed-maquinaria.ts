import type { Prisma, PrismaClient } from "@prisma/client";

/**
 * Curso de demostración completo: «Seguridad Operativa en Maquinaria Pesada» (Altura Segura).
 * 6 semanas con sesiones (plan 006), videos reales de YouTube, normas oficiales (gob.pe), preguntas
 * de repaso, tareas, un quiz por semana, examen final, un grupo con clases en vivo los martes.
 *
 * Idempotente: rehace el contenido de este curso (semanas, evaluaciones, grupos) sin tocar sus
 * matrículas. Las matrículas COMPLETED quedan con todo revisado y aprobado; las ACTIVE pasan al grupo,
 * y danfervictor@gmail.com (cuenta de la demo) queda a mitad de curso. Se puede correr suelto:
 *   pnpm tsx --env-file=.env prisma/seed-maquinaria.ts
 */

const SLUG = "seguridad-operativa-maquinaria-pesada";
const DEMO_STUDENT = "danfervictor@gmail.com";
const DAY = 86_400_000;
const yt = (id: string) => `https://www.youtube.com/watch?v=${id}`;

/** Hoy a una hora de Lima, desplazado `days` días. */
function lima(days: number, hour: number, minute = 0): Date {
  const ymd = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima" }).format(
    new Date(Date.now() + days * DAY),
  );
  return new Date(
    `${ymd}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00-05:00`,
  );
}

// -----------------------------------------------------------------------------
// Descripción enriquecida (mismo formato que guarda el editor: lib/rich-doc.ts)
// -----------------------------------------------------------------------------
type Node = Record<string, unknown>;
const text = (t: string, bold = false): Node =>
  bold ? { type: "text", text: t, marks: [{ type: "bold" }] } : { type: "text", text: t };
const p = (...parts: (string | Node)[]): Node => ({
  type: "paragraph",
  content: parts.map((x) => (typeof x === "string" ? text(x) : x)),
});
const h = (t: string): Node => ({ type: "heading", attrs: { level: 3 }, content: [text(t)] });
const ul = (...items: string[]): Node => ({
  type: "bulletList",
  content: items.map((i) => ({ type: "listItem", content: [p(i)] })),
});
const ol = (...items: string[]): Node => ({
  type: "orderedList",
  attrs: { start: 1 },
  content: items.map((i) => ({ type: "listItem", content: [p(i)] })),
});
const doc = (...content: Node[]) => ({ type: "doc", content });

function plain(n: unknown): string {
  if (!n || typeof n !== "object") return "";
  const o = n as { text?: string; content?: unknown[] };
  if (typeof o.text === "string") return o.text;
  return (o.content ?? []).map(plain).join(" ").replace(/\s+/g, " ").trim();
}

// -----------------------------------------------------------------------------
// Contenido
// -----------------------------------------------------------------------------
type Q = [prompt: string, options: string[], correct: number, explanation: string];
type Res = {
  title: string;
  kind: "VIDEO" | "DOCUMENT" | "LINK" | "RECORDING";
  url: string;
  min?: number;
  body?: ReturnType<typeof doc>;
  attachments?: [title: string, url: string][];
  questions?: Q[];
};
type Assess = {
  kind: "TASK" | "QUIZ";
  title: string;
  description: string;
  dueDays?: number;
};
type Session = { title: string; resources: Res[]; assessments?: Assess[] };
type Week = { title: string; sessions: Session[] };

const TF = ["Verdadero", "Falso"];

const LEY_29783 =
  "https://cdn.www.gob.pe/uploads/document/file/311120/Ley_de_Seguridad_y_Salud_en_el_Trabajo_-_Ley_29783.htm.pdf";
const REGLAMENTO_29783 =
  "https://cdn.www.gob.pe/uploads/document/file/311121/Reglamento_de_la_Ley_N%C2%BA_29783_-_Ley_de_Seguridad_y_Salud_en_el_Trabajo.pdf";
const DS_024 = "https://cdn.www.gob.pe/uploads/document/file/901782/DS-024-2016-EM.pdf";
const RSSO_2026 =
  "https://www.gob.pe/institucion/minem/informes-publicaciones/5631689-reglamento-de-seguridad-y-salud-ocupacional-en-mineria-ed-2026";
const G050 =
  "https://cdn.www.gob.pe/uploads/document/file/2365155/05%20G.050%20SEGURIDAD%20DURANTE%20LA%20CONSTRUCCI%C3%93N%20DS%20N%C2%B0%20010-2009.pdf";
const NIOSH_BLIND =
  "https://www.cdc.gov/niosh/motor-vehicle/constructionequipmentvisibilitydiagram/index.html";
const OSHA_LOTO = "https://www.osha.gov/control-hazardous-energy";
const OSHA_CRANES = "https://www.osha.gov/cranes-derricks";
const OSHA_POWER = "https://www.osha.gov/power-line-safety";

const WEEKS: Week[] = [
  {
    title: "Fundamentos y marco legal",
    sessions: [
      {
        title: "Marco legal y sistema de gestión",
        resources: [
          {
            title: "Introducción a la ISO 45001",
            kind: "VIDEO",
            url: yt("G0T2OPNFul0"),
            min: 4,
            body: doc(
              p(
                "Arrancamos con la norma internacional que ordena todo lo que verás en el curso. ",
                "Mira el video y quédate con la idea central: la seguridad se ",
                text("gestiona", true),
                ", no se improvisa.",
              ),
              ul(
                "Ciclo Planificar · Hacer · Verificar · Actuar (PHVA).",
                "Liderazgo de la gerencia y participación de los trabajadores.",
                "Identificación de peligros y evaluación de riesgos (IPERC).",
              ),
            ),
            questions: [
              [
                "¿Qué ciclo de mejora usa la ISO 45001?",
                ["PHVA (Planificar, Hacer, Verificar, Actuar)", "DMAIC", "5S", "Kaizen"],
                0,
                "La ISO 45001 se construye sobre el ciclo PHVA, como las demás normas ISO de sistemas de gestión.",
              ],
              [
                "La ISO 45001 exige la participación de los trabajadores en el sistema de gestión.",
                TF,
                0,
                "Sí: la consulta y participación de los trabajadores es un requisito explícito (cláusula 5.4).",
              ],
            ],
          },
          {
            title: "ISO 45001: lo que debes saber",
            kind: "VIDEO",
            url: yt("fe2zzOt6gWk"),
            min: 13,
            body: doc(
              p(
                "Recorrido por los requisitos principales de la norma, con ejemplos de obra y de mina.",
              ),
            ),
            questions: [
              [
                "¿Qué cláusula de la ISO 45001 trata la planificación (riesgos y oportunidades)?",
                ["Cláusula 4", "Cláusula 6", "Cláusula 8", "Cláusula 10"],
                1,
                "La cláusula 6 cubre la planificación: acciones para abordar riesgos y oportunidades.",
              ],
            ],
          },
          {
            title: "Ley 29783 · Ley de Seguridad y Salud en el Trabajo",
            kind: "DOCUMENT",
            url: LEY_29783,
            body: doc(
              p("Lectura obligatoria. Concéntrate en estos artículos:"),
              ul(
                "Art. I – IX: principios (prevención, responsabilidad, cooperación).",
                "Art. 49: obligaciones del empleador.",
                "Art. 79: obligaciones del trabajador.",
              ),
              p("El reglamento (D.S. 005-2012-TR) está como adjunto."),
            ),
            attachments: [["Reglamento · D.S. 005-2012-TR", REGLAMENTO_29783]],
          },
          {
            title: "D.S. 024-2016-EM · Reglamento de SSO en Minería",
            kind: "DOCUMENT",
            url: DS_024,
            body: doc(
              p(
                "Si operas en mina, este reglamento manda. Revisa el capítulo de ",
                text("equipos y maquinarias", true),
                " y el Anexo de inspección pre-uso.",
              ),
            ),
            attachments: [["Edición 2026 actualizada (MINEM)", RSSO_2026]],
          },
        ],
        assessments: [
          {
            kind: "QUIZ",
            title: "Quiz 1 · Marco legal",
            description:
              "10 preguntas sobre la Ley 29783, su reglamento y la ISO 45001. Tienes 20 minutos.",
          },
          {
            kind: "TASK",
            title: "Tarea 1 · Mapa legal de tu operación",
            description:
              "Identifica qué normas aplican a tu frente de trabajo (minería, construcción o industria) y, para cada una, dos obligaciones concretas del empleador y del trabajador. Sube un PDF o un enlace a Google Docs.",
            dueDays: 7,
          },
        ],
      },
    ],
  },
  {
    title: "Inspección pre-uso y mantenimiento seguro",
    sessions: [
      {
        title: "Inspección 360° y checklist",
        resources: [
          {
            title: "Inspección diaria alrededor de la máquina",
            kind: "VIDEO",
            url: yt("6Joaw5wNtsI"),
            min: 2,
            body: doc(p("Cápsula corta: el recorrido de 360° que se hace antes de subir.")),
            questions: [
              [
                "¿Cuándo se hace la inspección 360°?",
                [
                  "Antes de cada turno, antes de encender el equipo",
                  "Una vez por semana",
                  "Solo después de una falla",
                  "Cuando lo pide el supervisor",
                ],
                0,
                "La inspección pre-uso es diaria y antes del arranque: detecta fugas, daños y personas cerca.",
              ],
            ],
          },
          {
            title: "Inspección pre-operacional de una excavadora",
            kind: "VIDEO",
            url: yt("QawdNtB8gTY"),
            min: 16,
            body: doc(
              p("Sigue el video con el checklist en mano. Orden recomendado:"),
              ol(
                "Entorno: terreno, interferencias, personas.",
                "Exterior: orugas o neumáticos, cilindros, mangueras, fugas.",
                "Niveles: aceite de motor, hidráulico, refrigerante, combustible.",
                "Cabina: cinturón, espejos, alarma de retroceso, extintor.",
                "Prueba de funciones en vacío.",
              ),
            ),
            questions: [
              [
                "Encuentras una fuga de aceite hidráulico en un cilindro. ¿Qué haces?",
                [
                  "Reporto, etiqueto el equipo como fuera de servicio y no lo opero",
                  "Opero con cuidado hasta el fin del turno",
                  "Limpio la fuga y sigo",
                  "Le aviso al siguiente operador",
                ],
                0,
                "Toda condición insegura detiene el equipo: se reporta, se etiqueta y no se opera hasta que mantenimiento lo libere.",
              ],
              [
                "La alarma de retroceso es parte del checklist pre-uso.",
                TF,
                0,
                "Sí: es un dispositivo crítico para proteger a quienes están detrás del equipo.",
              ],
            ],
          },
          {
            title: "5 inspecciones necesarias para toda maquinaria",
            kind: "VIDEO",
            url: yt("8Y91k7ppsQU"),
            min: 3,
          },
        ],
        assessments: [
          {
            kind: "TASK",
            title: "Evaluación Práctica: Checklist de Inspección 360°",
            description:
              "Aplica el checklist a un equipo real (excavadora, cargador, volquete o similar). Sube fotos de cada punto inspeccionado y tu informe con las observaciones y acciones.",
            dueDays: 7,
          },
        ],
      },
      {
        title: "Bloqueo y etiquetado (LOTO)",
        resources: [
          {
            title: "Bloqueo y etiquetado LOTO · Parte 1",
            kind: "VIDEO",
            url: yt("8VNR4Sw5Xmc"),
            min: 16,
            body: doc(
              p(
                "Antes de cualquier mantenimiento, el equipo queda en ",
                text("energía cero", true),
                ": hidráulica, eléctrica, mecánica y por gravedad (implementos levantados).",
              ),
            ),
            questions: [
              [
                "¿Quién retira el candado de bloqueo personal?",
                [
                  "Solo la persona que lo colocó",
                  "El supervisor de turno",
                  "Cualquier mecánico del área",
                  "El operador del equipo",
                ],
                0,
                "Un candado, una llave, una persona: solo quien lo colocó puede retirarlo.",
              ],
            ],
          },
          {
            title: "Bloqueo y etiquetado LOTO · Parte 2",
            kind: "VIDEO",
            url: yt("NgAPPKe5e2Q"),
            min: 10,
          },
          {
            title: "Control de energías peligrosas (OSHA)",
            kind: "LINK",
            url: OSHA_LOTO,
            body: doc(p("Referencia técnica de OSHA para el procedimiento de bloqueo.")),
          },
        ],
        assessments: [
          {
            kind: "QUIZ",
            title: "Quiz 2 · Inspección y LOTO",
            description: "10 preguntas sobre la inspección 360° y el bloqueo de energías.",
          },
        ],
      },
    ],
  },
  {
    title: "Maniobras, puntos ciegos y comunicación",
    sessions: [
      {
        title: "Puntos ciegos y radio de giro",
        resources: [
          {
            title: "Puntos ciegos de la maquinaria pesada",
            kind: "VIDEO",
            url: yt("W2VVIV21md8"),
            min: 3,
            questions: [
              [
                "Si no ves al operador en su cabina, él…",
                [
                  "Tampoco te ve a ti",
                  "Te ve por los espejos",
                  "Te ve por la cámara",
                  "Te escucha",
                ],
                0,
                "Regla básica: si no ves los ojos del operador, estás en su punto ciego.",
              ],
            ],
          },
          {
            title: "Puntos ciegos: lo que todo operador debe saber",
            kind: "VIDEO",
            url: yt("HtKnd9qYeeQ"),
            min: 3,
          },
          {
            title: "Heavy Equipment Blind Spots (OSHA · inglés)",
            kind: "VIDEO",
            url: yt("3Elp4CQpFIU"),
            min: 3,
            body: doc(p("En inglés, activa los subtítulos automáticos en español.")),
          },
          {
            title: "Diagramas de visibilidad por modelo (NIOSH)",
            kind: "LINK",
            url: NIOSH_BLIND,
            body: doc(
              p(
                "Busca el modelo que operas y revisa sus zonas ciegas a nivel del suelo, a 0.9 m y a 1.5 m.",
              ),
            ),
          },
        ],
      },
      {
        title: "Señalero y comunicación",
        resources: [
          {
            title: "Señales de mano internacionales · ASME B30.5",
            kind: "VIDEO",
            url: yt("IJw1osdBMu0"),
            min: 7,
            questions: [
              [
                "¿Qué señal debe obedecer el operador de cualquier persona en el área?",
                ["Parada de emergencia", "Subir carga", "Girar la pluma", "Bajar carga"],
                0,
                "La parada de emergencia la puede dar cualquiera y el operador siempre la obedece.",
              ],
              [
                "Durante una maniobra puede haber varios señaleros dando indicaciones a la vez.",
                TF,
                1,
                "Solo un señalero designado dirige la maniobra, para evitar órdenes contradictorias.",
              ],
            ],
          },
          {
            title: "Señales de rigger para grúas telescópicas",
            kind: "VIDEO",
            url: yt("pHNyDxbfQYc"),
            min: 3,
          },
        ],
        assessments: [
          {
            kind: "QUIZ",
            title: "Quiz 3 · Puntos ciegos y señales",
            description: "10 preguntas con casos de campo. Tienes 20 minutos.",
          },
        ],
      },
    ],
  },
  {
    title: "Estabilidad y prevención de volcaduras",
    sessions: [
      {
        title: "Estabilidad, ROPS y FOPS",
        resources: [
          {
            title: "Sistema de protección en caso de vuelco (ROPS)",
            kind: "VIDEO",
            url: yt("ctdG--qO93E"),
            min: 3,
            body: doc(
              p(
                "La estructura ROPS solo protege si llevas el ",
                text("cinturón puesto", true),
                ". Sin cinturón, el operador sale despedido y queda bajo la máquina.",
              ),
            ),
            questions: [
              [
                "¿Qué protege la estructura FOPS?",
                [
                  "Contra la caída de objetos sobre la cabina",
                  "Contra el vuelco",
                  "Contra el ruido",
                  "Contra incendios",
                ],
                0,
                "ROPS protege en el vuelco; FOPS (Falling Object Protective Structure), contra la caída de objetos.",
              ],
            ],
          },
          {
            title: "Medidas preventivas con maquinaria pesada",
            kind: "VIDEO",
            url: yt("sRQPGMih5-4"),
            min: 2,
          },
          {
            title: "Norma G.050 · Seguridad durante la construcción",
            kind: "DOCUMENT",
            url: G050,
            body: doc(
              p("Revisa la sección de maquinaria y movimiento de tierras."),
              ul(
                "Pendientes máximas de operación según el fabricante.",
                "Distancia a bordes de taludes y zanjas.",
                "Transporte de personal: prohibido en equipos no diseñados para ello.",
              ),
            ),
          },
        ],
        assessments: [
          {
            kind: "QUIZ",
            title: "Quiz 4 · Estabilidad y volcaduras",
            description: "10 preguntas sobre centro de gravedad, pendientes, ROPS y FOPS.",
          },
          {
            kind: "TASK",
            title: "Tarea 2 · Análisis de un caso de volcadura",
            description:
              "Elige un caso real o el de la clase 4. Describe la secuencia del evento, las causas inmediatas y básicas, y propone tres controles según la jerarquía de controles.",
            dueDays: 7,
          },
        ],
      },
    ],
  },
  {
    title: "Izaje y trabajos cerca de líneas eléctricas",
    sessions: [
      {
        title: "Plan de izaje y tablas de carga",
        resources: [
          {
            title: "Tabla de carga según ASME B30.5",
            kind: "VIDEO",
            url: yt("dYB6m0b_1lk"),
            min: 13,
            questions: [
              [
                "Con un radio de trabajo mayor, la capacidad de la grúa…",
                ["Disminuye", "Aumenta", "No cambia", "Depende del operador"],
                0,
                "A mayor radio, mayor momento de vuelco: la tabla de carga siempre reduce la capacidad.",
              ],
            ],
          },
          {
            title: "¿Cuánto debe pesar la carga para que la grúa se vuelque?",
            kind: "VIDEO",
            url: yt("ZJigS1bfYrw"),
            min: 17,
          },
          {
            title: "Grúas y cabrías (OSHA)",
            kind: "LINK",
            url: OSHA_CRANES,
          },
        ],
        assessments: [
          {
            kind: "TASK",
            title: "Tarea 3 · Plan de izaje",
            description:
              "Arma el plan de izaje de una carga de tu operación: peso, radio, configuración de la grúa, porcentaje de capacidad, aparejos y área de exclusión. Usa la plantilla de la clase 5.",
            dueDays: 7,
          },
        ],
      },
      {
        title: "Líneas eléctricas energizadas",
        resources: [
          {
            title: "Maquinaria cerca de cables de alta tensión",
            kind: "VIDEO",
            url: yt("Dat_e4m8v5o"),
            min: 3,
            questions: [
              [
                "Para recibir una descarga es necesario tocar la línea.",
                TF,
                1,
                "Falso: la electricidad puede formar un arco por el aire. Por eso se respetan distancias mínimas.",
              ],
              [
                "Si el equipo toca una línea energizada y no hay fuego, el operador debe…",
                [
                  "Quedarse en la cabina y alejar el equipo si puede",
                  "Bajar de inmediato por la escalera",
                  "Pedir a un compañero que lo ayude a bajar",
                  "Tocar el suelo con una mano",
                ],
                0,
                "Dentro de la cabina estás protegido. Si hay fuego, salta con los pies juntos sin tocar a la vez el equipo y el suelo.",
              ],
            ],
          },
          {
            title: "Seguridad cerca de líneas eléctricas (OSHA)",
            kind: "LINK",
            url: OSHA_POWER,
          },
        ],
        assessments: [
          {
            kind: "QUIZ",
            title: "Quiz 5 · Izaje y riesgo eléctrico",
            description: "10 preguntas con cálculos de capacidad y distancias de seguridad.",
          },
        ],
      },
    ],
  },
  {
    title: "Emergencias y cierre del curso",
    sessions: [
      {
        title: "Respuesta ante emergencias",
        resources: [
          {
            title: "Cómo utilizar un extintor en caso de incendio",
            kind: "VIDEO",
            url: yt("mSVPduhaHyg"),
            min: 8,
            questions: [
              [
                "Al usar un extintor, el chorro se dirige…",
                [
                  "A la base de las llamas",
                  "A la parte alta de las llamas",
                  "Al humo",
                  "Al centro del equipo",
                ],
                0,
                "Siempre a la base del fuego, con barridos de lado a lado.",
              ],
            ],
          },
          {
            title: "Inspección de un extintor",
            kind: "VIDEO",
            url: yt("Ms3Rq7CxluY"),
            min: 11,
          },
        ],
        assessments: [
          {
            kind: "QUIZ",
            title: "Quiz 6 · Emergencias",
            description: "8 preguntas sobre incendios en equipos y plan de respuesta.",
          },
        ],
      },
      {
        title: "Repaso final",
        resources: [
          {
            title: "Guía de repaso para el examen final",
            kind: "DOCUMENT",
            url: RSSO_2026,
            body: doc(
              h("Qué entra en el examen"),
              ul(
                "Marco legal: Ley 29783, D.S. 005-2012-TR y D.S. 024-2016-EM.",
                "Inspección 360° y bloqueo de energías (LOTO).",
                "Puntos ciegos, señales de mano y comunicación.",
                "Estabilidad, ROPS/FOPS y prevención de volcaduras.",
                "Izaje, tablas de carga y líneas eléctricas.",
                "Respuesta ante emergencias.",
              ),
              p(
                "El examen tiene 20 preguntas al azar, 60 minutos y 2 intentos con 24 horas de espera entre ellos. Necesitas ",
                text("14 de 20", true),
                " para aprobar.",
              ),
            ),
          },
        ],
      },
    ],
  },
];

const FEEDBACK = [
  "Buen trabajo. Identificaste bien las obligaciones; agrega la referencia del artículo en cada una.",
  "Muy completo. Las fotos de cada punto ayudan mucho; ojo con el nivel de refrigerante, falta registrarlo.",
];

export async function seedMaquinariaDemo(prisma: PrismaClient) {
  const course = await prisma.course.findUnique({
    where: { slug: SLUG },
    include: { enrollments: { include: { user: { select: { email: true } } } } },
  });
  if (!course) {
    console.log("· seed-maquinaria: no existe el curso; corre primero el seed completo.");
    return;
  }

  // Rehace el contenido (cascada: recursos, sesiones, progreso, entregas y clases en vivo).
  await prisma.$transaction([
    prisma.assessment.deleteMany({ where: { courseId: course.id } }),
    prisma.module.deleteMany({ where: { courseId: course.id } }),
    prisma.courseGroup.deleteMany({ where: { courseId: course.id } }),
  ]);

  await prisma.course.update({
    where: { id: course.id },
    data: {
      summary:
        "Seis semanas para operar con seguridad equipos de línea amarilla: marco legal peruano, inspección 360°, bloqueo de energías, puntos ciegos, estabilidad, izaje y respuesta ante emergencias.",
      hours: 48,
      modality: "En vivo + proyecto",
      blockLabel: "WEEK",
      certRequireLessons: true,
      certRequireQuizzes: true,
      certRequireTasks: true,
      certRequireExam: true,
      certMinGrade: 14,
      certValidityMonths: 24,
    },
  });

  // El grupo empezó hace 15 días: la semana 3 está en curso.
  const start = lima(-15, 0);
  const group = await prisma.courseGroup.create({
    data: {
      courseId: course.id,
      name: "Grupo noviembre",
      startsAt: start,
      endsAt: new Date(start.getTime() + 42 * DAY - 1),
      scheduleLabel: "Martes · 7:00 a 8:30 p. m.",
      seats: 30,
      published: true,
      instructorId: course.instructorId,
    },
  });

  const lessonIds: string[][] = []; // por semana
  const assessmentIds: { id: string; kind: string; week: number }[] = [];
  let firstSessionLessonOfWeek3: string | null = null;

  for (const [w, week] of WEEKS.entries()) {
    const mod = await prisma.module.create({
      data: { courseId: course.id, title: week.title, order: w + 1 },
    });
    const ids: string[] = [];
    let order = 1;
    const classAt = lima(-15 + w * 7 + 4, 19); // martes de cada semana

    for (const [s, session] of week.sessions.entries()) {
      const bs = await prisma.blockSession.create({
        data: { moduleId: mod.id, title: session.title, order: s + 1 },
      });
      const resources = session.resources;
      for (const r of resources) {
        const lesson = await prisma.lesson.create({
          data: {
            moduleId: mod.id,
            sessionId: bs.id,
            title: r.title,
            kind: r.kind,
            url: r.url,
            order: order++,
            durationMin: r.min ?? 0,
            body: (r.body as Prisma.InputJsonValue | undefined) ?? undefined,
            description: r.body ? plain(r.body) : null,
            attachments: r.attachments
              ? { create: r.attachments.map(([title, url], i) => ({ title, url, order: i + 1 })) }
              : undefined,
            questions: r.questions
              ? {
                  create: r.questions.map(([prompt, options, correct, explanation], i) => ({
                    kind: options === TF ? "TRUE_FALSE" : "SINGLE",
                    prompt,
                    options,
                    correct,
                    explanation,
                    order: i + 1,
                  })),
                }
              : undefined,
          },
        });
        ids.push(lesson.id);
        if (w === 2 && s === 0 && !firstSessionLessonOfWeek3) firstSessionLessonOfWeek3 = lesson.id;
      }
      for (const a of session.assessments ?? []) {
        const created = await prisma.assessment.create({
          data: {
            courseId: course.id,
            moduleId: mod.id,
            sessionId: bs.id,
            kind: a.kind,
            title: a.title,
            description: a.description,
            passingScore: 14,
            required: true,
            dueDays: a.kind === "TASK" ? (a.dueDays ?? 7) : null,
          },
        });
        assessmentIds.push({ id: created.id, kind: a.kind, week: w });
      }
    }

    await prisma.groupLiveClass.create({
      data: {
        groupId: group.id,
        moduleId: mod.id,
        startsAt: classAt,
        durationMin: 90,
        url: course.liveSessionUrl,
      },
    });
    lessonIds.push(ids);
  }

  const exam = await prisma.assessment.create({
    data: {
      courseId: course.id,
      kind: "EXAM",
      title: "Examen final",
      description:
        "20 preguntas al azar de todo el curso. 60 minutos, 2 intentos con 24 horas de espera entre ellos.",
      passingScore: 14,
      required: true,
      maxAttempts: 2,
      timeLimitMin: 60,
      cooldownHours: 24,
      questionsPerAttempt: 20,
    },
  });

  // ---------------------------------------------------------------------------
  // Matrículas: las terminadas, con todo aprobado; las activas, al grupo.
  // ---------------------------------------------------------------------------
  const allLessons = lessonIds.flat();
  for (const [i, e] of course.enrollments.entries()) {
    if (e.status === "COMPLETED") {
      await prisma.lessonProgress.createMany({
        data: allLessons.map((lessonId) => ({ enrollmentId: e.id, lessonId })),
      });
      const base = e.completedAt ?? lima(-20, 10);
      await prisma.submission.createMany({
        data: [...assessmentIds, { id: exam.id, kind: "EXAM", week: 6 }].map((a, j) => ({
          enrollmentId: e.id,
          assessmentId: a.id,
          contentUrlOrText:
            a.kind === "TASK"
              ? `https://docs.google.com/document/d/entrega-${e.id.slice(-6)}-${j + 1}`
              : "Intento enviado",
          score: a.kind === "EXAM" ? 18 - (i % 2) : 15 + ((i + j) % 5),
          status: "APPROVED" as const,
          feedback: a.kind === "TASK" ? "Cumple con todos los criterios. ¡Bien hecho!" : null,
          submittedAt: new Date(base.getTime() - (40 - j * 3) * DAY),
          gradedAt: new Date(base.getTime() - (38 - j * 3) * DAY),
        })),
      });
    } else if (e.status === "ACTIVE") {
      await prisma.enrollment.update({ where: { id: e.id }, data: { groupId: group.id } });
    }
  }

  // La cuenta de la demo: semanas 1 y 2 hechas, la 3 empezada, una tarea por calificar.
  const demo = course.enrollments.find((e) => e.user.email === DEMO_STUDENT);
  if (demo && demo.status === "ACTIVE") {
    const reviewed = [...lessonIds[0], ...lessonIds[1]];
    if (firstSessionLessonOfWeek3) reviewed.push(firstSessionLessonOfWeek3);
    await prisma.lessonProgress.createMany({
      data: reviewed.map((lessonId, k) => ({
        enrollmentId: demo.id,
        lessonId,
        completedAt: lima(-14 + Math.floor(k / 2), 20),
      })),
    });
    const by = (kind: string, week: number) =>
      assessmentIds.filter((a) => a.kind === kind && a.week === week).map((a) => a.id);
    const [q1] = by("QUIZ", 0);
    const [t1] = by("TASK", 0);
    const [t2] = by("TASK", 1);
    const [q2] = by("QUIZ", 1);
    await prisma.submission.createMany({
      data: [
        {
          assessmentId: q1,
          contentUrlOrText: "Intento enviado",
          score: 17,
          status: "APPROVED" as const,
          submittedAt: lima(-11, 21),
          gradedAt: lima(-11, 21),
        },
        {
          assessmentId: t1,
          contentUrlOrText: "https://docs.google.com/document/d/mapa-legal-operacion",
          score: 16,
          feedback: FEEDBACK[0],
          status: "APPROVED" as const,
          submittedAt: lima(-9, 22),
          gradedAt: lima(-7, 10),
        },
        {
          assessmentId: q2,
          contentUrlOrText: "Intento enviado",
          score: 15,
          status: "APPROVED" as const,
          submittedAt: lima(-3, 20),
          gradedAt: lima(-3, 20),
        },
        {
          // Por calificar: así la organización la ve en «Entregas por revisar».
          assessmentId: t2,
          contentUrlOrText: "https://drive.google.com/drive/folders/checklist-360-excavadora",
          status: "PENDING" as const,
          submittedAt: lima(-1, 21),
        },
      ].map((s) => ({ ...s, enrollmentId: demo.id })),
    });
    await prisma.enrollment.update({
      where: { id: demo.id },
      data: { lastAccessAt: lima(-1, 21) },
    });
  }

  const lessons = allLessons.length;
  console.log(
    `· seed-maquinaria: ${WEEKS.length} semanas, ${lessons} recursos, ${assessmentIds.length + 1} evaluaciones, ${group.name}`,
  );
}

// Ejecución directa: `pnpm tsx --env-file=.env prisma/seed-maquinaria.ts`
if (process.argv[1]?.endsWith("seed-maquinaria.ts")) {
  void import("@prisma/client").then(({ PrismaClient }) => {
    const prisma = new PrismaClient();
    return seedMaquinariaDemo(prisma)
      .catch((e) => {
        console.error(e);
        process.exitCode = 1;
      })
      .finally(() => prisma.$disconnect());
  });
}
