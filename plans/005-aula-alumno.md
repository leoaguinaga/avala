# Plan 005 · Aula virtual del alumno

> 8 dic 2026. Diseño: Figma página «11 · Aula» (A0–A20, AM1–AM4, AC1–AC3). Decisiones en
> `docs/modelo-aula.md` y en la memoria del proyecto. El Figma no estaba accesible desde esta sesión
> (conector sin autorizar): la implementación sigue las decisiones escritas y el sistema visual ya
> usado en el panel docente (`features/teacher-panel/components/panel-ui.tsx`). **Revisar contra
> Figma a 1440 y 390 px antes de cerrar.**

## 0. Alcance

Todo lo que ve un **alumno** (rol STUDENT en la organización activa) en `/aula`. El panel de la
organización sigue usando `/aula` con el menú legacy hasta el plan 004 §3: el layout elige el
armazón según `getActivePanelKind`, así que nada del equipo se rompe.

Fuera de alcance: banco de preguntas (quizzes y examen se muestran «Aún no disponible»), modelo
`LiveSession` por grupo (las clases en vivo siguen siendo recursos `LIVE` con fecha, igual que en el
panel docente), fechas a mano por bloque (`ModuleSchedule`), 2FA e inicio con Google (se muestran
como «Próximamente»), emisión automática del certificado (sigue siendo de la organización).

## 1. Reglas (puras, con tests) — `lib/aula-rules.ts`

- **Bloques del grupo:** ventanas con `blockWindows` desde `Enrollment.group` (sin grupo: abiertos).
  Estado por bloque: `past` · `current` · `upcoming` (cerrado, con fecha de apertura).
- **Plazo de una tarea:** apertura de su bloque + `dueDays` (fin del día en Lima). Sin bloque o sin
  plazo: sin fecha.
- **Estado de una evaluación para el alumno:** `locked` (su bloque no abre) · `todo` · `overdue` ·
  `submitted` (en revisión) · `approved` · `observed` (desaprobada, puede reenviar) ·
  `unavailable` (quiz/examen sin banco de preguntas).
- **Requisitos del certificado** según la regla del curso (`certRequire*`): recursos revisados,
  quizzes, tareas obligatorias y examen. Devuelve la lista de lo que falta («te falta: Tarea 2»).
  `checkAndCompleteCourse` pasa a usar esta misma regla (antes exigía todo).

## 2. Servicio — `server/services/student-aula.service.ts`

Lecturas para el armazón, Inicio, Mis cursos, aula del curso (Contenido · En vivo · Evaluaciones ·
Notas), Tareas, Calendario, Certificados y Ayuda. Escrituras: entregar tarea (ya existe, se valida
que el bloque esté abierto), marcar revisado (ya existe), preguntar (ticket a la organización del
curso; contenido → docente, pago/certificado → organización), «Avisar al docente» por un Drive
privado (ticket CONTENT con el recurso).

## 3. Pantallas

| Ruta | Contenido |
| --- | --- |
| armazón | Barra lateral del alumno: cuenta (menú: Mi cuenta, Cambiar de espacio, Cerrar sesión), Inicio, Calendario, Tareas, Certificados, Mis cursos (lista), Ayuda. Cajón en móvil. Sin «Recursos». |
| `/aula` | Inicio: saludo, «Continúa donde te quedaste» (bloque actual y siguiente recurso), próximas clases en vivo, por entregar, matrículas pendientes u observadas. |
| `/aula/cursos` | Mis cursos: tarjetas con organización, grupo, «semana 2 de 6», avance y estado (En curso, Pendiente de pago, Observada, Finalizado). |
| `/aula/cursos/[slug]` | Contenido: bloques con fechas; el actual abierto, los futuros cerrados con fecha. Recurso incrustado (YouTube, Vimeo, Drive, Docs) con el reproductor del proveedor; OneDrive y demás abren en pestaña nueva; Drive muestra «¿No carga? Avisar al docente». Quizzes y tareas dentro de su bloque. |
| `…/en-vivo` | Próximas y pasadas; «Unirse» solo dentro de la ventana (15 min antes → fin). |
| `…/evaluaciones` | Tareas con plazo, estado y nota; entregar o reenviar (enlace o texto). Quiz/examen: «Aún no disponible». |
| `…/notas` | Notas sobre 20 por evaluación y requisitos del certificado con lo que falta. |
| `/aula/tareas` | Todas las tareas de todos los cursos, agrupadas: por entregar, en revisión, calificadas. |
| `/aula/calendario` | Agenda de las próximas semanas: clases en vivo, plazos de tareas y apertura de bloques. |
| `/aula/certificados` | Certificados del alumno (PDF, verificar, copiar enlace) y cursos completados en espera de emisión. |
| `/aula/ayuda` | Preguntar (curso o tema) y mis preguntas con respuesta. `/aula/mesa-de-ayuda` redirige. |
| modal Cuenta | General (nombre y DNI de RENIEC solo lectura, celular, correo, avisos, apariencia) · Seguridad (contraseña, sesiones activas, 2FA próximamente, eliminar cuenta → solicitud a soporte) · Obtener ayuda (Soporte de Avala; dudas del curso → Ayuda). `/aula/perfil` abre el modal. |

Estados de matrícula dentro del curso: pendiente de pago y observada (con motivo) llevan al estado de
la matrícula en el sitio público; sin matrícula → ficha del curso.

## 4. Schema

Migración `20261210000000_aula_alumno`: `users.notifyEmail`, `users.notifyWhatsapp` (avisos del
modal Cuenta). Nada más.

## 5. Cierre

- Tests de `lib/aula-rules.ts` y del servicio (requisitos, plazos, permisos de entrega y tickets).
- `pnpm typecheck`, `pnpm lint`, `pnpm test` limpios.
- Prueba en navegador con un alumno del seed (sin DNIs reales).
- Retirar del aula del alumno los textos «Certifox» y las páginas «Próximamente» (comunidad).

## Avance (8 dic 2026)

Hecho y probado con `rosa.quispe@avala.pe` (build de producción en :3100, peticiones reales):
- Reglas `lib/aula-rules.ts` + `lib/aula-format.ts`; servicio `server/services/student-aula.service.ts`;
  acciones `features/aula/actions.ts`; UI en `features/aula/components/`.
- Pantallas: armazón del alumno, Inicio, Mis cursos, aula del curso (Contenido · En vivo · Evaluaciones
  · Notas), Tareas, Calendario, Certificados, Ayuda y modal Cuenta. `/aula/perfil` y
  `/aula/mesa-de-ayuda` redirigen al modal y a Ayuda. Se retiró `/aula/comunidad`.
- `checkAndCompleteCourse` usa la regla del curso; la entrega valida tipo TASK y bloque abierto.
- OneDrive detectado como proveedor (abre en pestaña nueva).
- Migración `20261210000000_aula_alumno` aplicada.
- Datos: `prisma/seed-aula.ts` (idempotente, también lo llama `seed.ts`): curso «Rescate en Altura y
  Espacios Confinados», grupo en semana 2, tareas con plazo, clases en vivo, Drive y OneDrive.
- Tests: `tests/aula-rules.test.ts`, `tests/student-aula.service.test.ts` (192 en verde).
- Equipo sin regresiones: organización y docente siguen en sus vistas.

Pendiente:
- **Revisión visual contra Figma 11** (A0–A20, AM1–AM4, AC1–AC3) a 1440 y 390 px: el conector de Figma no
  estaba autorizado y la UI se hizo con el lenguaje del panel docente.
- Probar a mano en navegador las escrituras (entregar, revisado, preguntar, avisar, cuenta): cubiertas
  por tests de servicio, no por clic.
- Fuera de alcance (ver §0): banco de preguntas, `LiveSession`, `ModuleSchedule`, 2FA, Google.
