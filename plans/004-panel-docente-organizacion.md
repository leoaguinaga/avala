# Plan 004 · Fase 7 — Panel de organización y panel docente

> Borrador (8 dic 2026). Fuente de verdad del diseño: Figma, página «07 · Panel docente» (variantes
> Organización y Docente). Decisiones en la memoria del proyecto: docente ≠ organización; solo la
> organización confirma pagos y emite/revoca certificados. No hay datos de producción: el schema puede
> cambiar sin migrar datos.

## 0. Antes de empezar

- Fase 6 cerrada y en git (pendientes de `plans/003` §Fase 6: editar celular/correo/contraseña en
  *Mis datos*, interruptores de certificados en *Mi perfil*, recordar la opción «Mi perfil»).

## 1. Permisos (primero, todo lo demás depende de esto)

- El permiso sale de `OrganizationMember.role` en la organización activa, no de `User.role`.
  - OWNER/ADMIN → organización: todos los cursos, asignar docentes, alumnos, CSV y matrículas, pagos,
    certificados, configuración, equipo. OWNER además transfiere/elimina la org y gestiona admins.
  - INSTRUCTOR → docente: solo sus cursos (`Course.instructorId`) y sus grupos
    (`CourseGroup.instructorId`). El docente de grupo da clases en vivo y califica su grupo, pero no
    edita el contenido del curso.
- Reescribir `server/policies.ts`: `requireOrgRole(session, orgId, roles)`,
  `assertCanEditCourse`, `assertCanTeachGroup`, `assertOrgAdmin`. Retirar `requireRole("INSTRUCTOR")`.
- Retirar `User.role` (o dejarlo derivado) y actualizar `getMe`, `isStudentOnly`, Better Auth
  `additionalFields`, seed y tests.
- Tests de políticas: docente no ve cursos ajenos; docente de grupo no edita contenido; docente no
  confirma pagos ni emite certificados; admin sí.

## 2. Schema

- `Ticket.organizationId` (Ayuda por organización) y categoría (contenido · pago · certificado):
  pago y certificado van solo a la organización.
- Recibo interno: `Organization.receiptSeries`, `Organization.nextReceiptNumber` (número
  correlativo transaccional; no es boleta SUNAT).
- `Organization.paymentsWhatsapp`.
- Reserva: extender 48 h (`reservedUntil`) registrada en `AuditLog`.
- Una sola migración `20261209…_panel_org_docente`.

**Avance §1 y §2 (8 dic 2026).** Hecho y con tests:
- `User.role` retirado (columna y enum `Role`), también de Better Auth, seed, `getMe`, perfil e
  invitaciones. `scripts/make-instructor.ts` ahora pide organización y rol.
- `server/policies.ts` (funciones puras): `assertOrgAdmin`, `assertOrgOwner`, `assertCanEditCourse`,
  `assertCanTeachGroup`, `staffCourseScope`, `staffEnrollmentScope`, `panelKindFor`.
  `server/org-access.ts` carga la membresía: `requireOrgRole`, `getActiveOrgAccess`,
  `requireActiveOrgRole`, `getActivePanelKind`.
- Reglas aplicadas: crear y publicar curso, confirmar/observar pagos, emitir/revocar certificados →
  solo OWNER/ADMIN. Editar contenido → org o dueño del contenido. Calificar → org, docente del grupo
  o, si el grupo no tiene docente, el dueño del curso. Listados del docente: solo sus cursos/grupos.
- Migración `20261209000000_panel_org_docente` aplicada: `courses.organizationId` obligatorio,
  `TicketCategory` (CONTENT · PAYMENT · CERTIFICATE · OTHER) con `tickets.organizationId`/`courseId`,
  `organizations.receiptSeries`/`nextReceiptNumber`/`paymentsWhatsapp`.
- Seed: docente puro `docente@avala.pe` (INSTRUCTOR en Altura Segura, dueño de un curso borrador).

Pendiente de §1/§2: tomar el correlativo del recibo en transacción y extender reserva con AuditLog
(van con P9 Pagos); el aula sigue usando el menú docente para org y docente hasta §3.

**Avance panel docente (8 dic 2026).** Hecho en `/docente` (`app/(docente)/docente`), probado en
navegador con `docente@avala.pe`:
- Migración `20261209100000_panel_docente`: `BlockLabel` (semanas/unidades/módulos), `AssessmentKind`
  (EXAM/QUIZ/TASK) y ajustes del examen, `LessonKind.RECORDING`, `courses.archivedAt` y regla del
  certificado, `enrollments.lastAccessAt` (se actualiza al abrir el aula, máx. cada 10 min),
  respuesta en `tickets`.
- Pantallas: barra lateral (116:1416), P1d Pendientes, P2d Cursos, ficha de curso con Información ·
  P3 Contenido (pegar enlace, tipos, reordenar, «Para publicar») · P4 Evaluaciones (regla del
  certificado: solo la organización la cambia) · P5d Grupos, P7 Calificar (nota u «Observar con
  comentario»), P16d Alumnos (búsqueda desde la barra), P17d Ayuda, P18s/P18 Ver como alumno (bloques
  cerrados según la fecha elegida; nada se guarda).
- `/aula` lleva al docente a `/docente`; la organización ve «Panel de la organización» en la barra.
- Servicios: `teacher-panel.service.ts` (lecturas) y `course-builder.service.ts` (escrituras).

Sin modelo todavía (se muestra el estado vacío): banco de preguntas del examen y quizzes
(«Sin banco de preguntas»), clases en vivo por grupo (P7 en vivo), fechas a mano por bloque
(`ModuleSchedule`; hoy regla inicio + 7·i), plazo de entrega por tarea («a tiempo»), y el título real
de archivos de Drive.

## 3. Navegación

- Dos menús laterales (Figma: componentes «Propietario/Admin» y «Docente»), elegidos por el rol en la
  organización activa. Contadores de pendientes por rol.
- `/elegir-espacio` sin cambios de diseño; la organización activa sigue en la cookie.
- **Hecho (9 dic 2026):** el panel es uno solo en `/panel` (antes `/docente`, que redirige con 308).
  `/aula` manda ahí a docente, dueño y admin; los datos ya salen por rol (`isOrgAdmin`). Mientras no
  estén las pantallas de la organización, su menú lleva dos puentes a las vistas legacy:
  «Matrículas y pagos» (`/aula/estudiantes`) y «Certificados» (`/aula/certificados`).
- **Hecho (9 dic 2026):** P1 Pendientes de la organización y Pagos en `/panel/pagos` (Figma P10–P13:
  por confirmar con «Revisar pago» y «Observar pago», observados, confirmados del mes con recibo y
  vencidos con «Extender 48 h»). Al confirmar se toma el recibo `R-000001…` por organización en una
  transacción serializable y va en el correo de acceso. Falta: P14 recibo en PDF, «Datos de cobro»
  (P9p) y aviso por WhatsApp.
- **Hecho (9 dic 2026):** Certificados en `/panel/certificados` (P8, P8b, P8d, P8i: por emitir con
  emisión en lote y correo, «Aún no cumplen», emitidos y revocados con reenviar, revocar con motivo,
  ficha con historial y exportar CSV). `/aula/certificados` redirige ahí para la organización.
- **Hecho (9 dic 2026):** Configuración en `/panel/configuracion` (P9g General, P9 Marca, P9p
  Pagos, P9c Certificados: logo, color con aviso de contraste, dirección, medios de pago, firmantes con
  firma subida, transferir la organización). Migración `org_configuracion` (sede, titular de Plin).
- **Hecho (9 dic 2026):** Equipo en `/panel/equipo` (P15, P15i: miembros e invitaciones, invitar
  docente o administrador con curso opcional, reenviar/cancelar, cambiar rol, quitar del equipo).
- Falta de lo diseñado: P16/P16f Alumnos por persona con ficha, P6 importar CSV («Invitar alumnos»),
  P17/P17r/P17s Ayuda de la organización, P2a asignar docente, P3c pestaña Certificado del curso,
  P5 Grupos de la organización, P14 recibo en PDF.

## 4. Pantallas (orden de Figma)

Organización:
1. P1 Inicio · P2/P2a Cursos (columna Docente, borradores con «Faltan: …»).
2. P3i/P3c constructor: Información y Certificado; pestañas Información · Contenido · Evaluaciones ·
   Grupos (+ Certificado solo org).
3. P2a asignar docente (dueño del contenido por curso, docente opcional por grupo).
4. P5 Grupos con lista de alumnos y selector de grupo.
5. P8–P8i Alumnos (lista, detalle, edición, importar CSV).
6. P9–P9c Pagos: confirmar, observar, extender reserva, recibo.
7. P10–P13 Certificados: emitir, revocar, «Aún no cumplen», firmas.
8. P14–P16f Configuración (General, Pagos, Certificados) y Equipo.
9. P17–P17s Ayuda (+ pestaña «Soporte de Avala»).

Docente:
1. P1d Inicio · P2d Mis cursos · P3 constructor de bloques y enlaces (D1), sin Certificado.
2. P4 Evaluaciones / calificar · P5d Grupos (solo los suyos).
3. P7 clases en vivo · P16d · P17d Ayuda (preguntas de sus cursos).
4. P18/P18s «Ver como alumno».

**Avance pantallas de la organización (11 dic 2026).** Hecho en código, con skeleton 1:1:
P2/P2a Cursos (borradores con «Faltan: …», asignar docente), P3i Información, P3c Certificado
(pestaña solo org), D2 Grupos con ediciones y formulario de edición (`grupos/nueva`, `grupos/[id]`:
calendario, clases recurrentes con enlace por clase, checklist), P5 lista de alumnos con «Todos los
grupos», filtros, selección y acciones por lote, P6 importar CSV / invitar (revisión y errores
descargables), P16/P16f Alumnos de la organización con ficha lateral, P17/P17r/P17s Ayuda con hoja de
respuesta y Soporte de Avala, y recibo PDF (`/api/recibos/[enrollmentId]`, alumno u org).
Desviaciones: la apertura «Manual» de semanas no está modelada (siempre «Automática»); los datos de
Soporte de Avala son provisionales (`lib/avala-support.ts`); «Importar CSV / Invitar alumnos» van en la
cabecera del grupo, no del título; sin contadores en las pestañas del curso.

## 5. «Ver como alumno»

- Vista previa de un grupo concreto: bloques según las fechas del grupo, sin guardar progreso ni
  entregas, con banner superior. Docente: solo sus grupos; organización: todos.
- Reemplaza `INSTRUCTOR_PREVIEW` de `classroom.service.ts` (hoy muestra todo completado).

## 6. Cierre

- Tests de servicios y políticas por rol; revisión a 1440 y 390 px contra Figma;
  `pnpm check` limpio; textos «Certifox» del aula retirados.

## Pendiente de diseño (no bloquea)

- Versión móvil del panel (MP1).
- Datos reales de contacto de Soporte de Avala (P17s).
