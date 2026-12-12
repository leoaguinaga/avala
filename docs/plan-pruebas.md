# Plan de pruebas · panel de la organización, aula por sesiones y recibos

> 11 dic 2026 · Para implementar (Antigravity). Cubre lo hecho en los planes 004 (pantallas de la
> organización) y 006 (página por sesión). Dos capas: **vitest** (unitarias/servicios, ya configurado en
> `apps/back-office`, `pnpm test`) y **Playwright** (E2E, por instalar).

## 0. Reglas

- **Nunca** contra la BD de desarrollo real con comandos que puedan resetear (ver memoria del
  2026-12-09). Para E2E: una BD Neon **aparte** (rama `e2e`) o Postgres local, con
  `prisma migrate deploy` + `pnpm db:seed` y luego `prisma/seed-aula.ts`. Nunca `migrate dev/reset` ni
  `--shadow-database-url` apuntando a `DATABASE_URL`.
- Los tests de servicios siguen el patrón actual (`tests/mocks`, Prisma mockeado). Nada de red.
- Cada E2E arranca de un estado sembrado conocido; los que escriben (crear curso, importar, cerrar
  consulta) limpian lo suyo o usan datos con sufijo aleatorio.

## 1. Cuentas y datos (seed)

| Rol | Correo | Contraseña |
|---|---|---|
| Propietario de Altura Segura (org) | `profe@avala.pe` | `Password123!` |
| Segundo admin | `profe2@avala.pe` | `Password123!` |
| Docente | `docente@avala.pe` | `Password123!` |
| Alumna con matrículas | `rosa.quispe@avala.pe` | `Password123!` |
| Alumna | `maria.niquen@avala.pe` | `Password123!` |

Curso de referencia: `rescate-en-altura-2026` (seed-aula: semana 2 dividida en dos sesiones,
«Equipos y anclajes» y «Práctica guiada de nudos»). Login por API: `POST /api/auth/sign-in/email`
con cabecera `origin: http://localhost:3000` y guardar `storageState` por rol.

## 2. vitest (unitarias y servicios)

### Lógica pura (`lib/`)
- **`aula-sessions.ts` · `buildSessions`**
  - Un bloque sin sesiones da una sesión implícita con `id = "bloque:{id}"` e `implicit: true`.
  - n es global y empieza en 1 entre bloques. `indexInBlock` / `countInBlock` son correctos.
  - Ítems sin `sessionId`, o con uno inexistente, van a la **última** sesión del bloque.
  - Clases en vivo, a la **primera**.
  - Se respeta el orden de las sesiones.
  - Bloques vacíos.
- **`sessionQuizUnlocked`**: cerrado con algún material sin ver; abierto con todos vistos; sesión sin materiales.
- **`csv-import.ts`**
  - Cabeceras con tildes, mayúsculas o en otro orden.
  - Separadores `,` y `;`, y BOM.
  - DNI inválido, correo inválido, duplicados dentro del archivo y contra matriculados o invitados.
  - Filas vacías.
  - Error con número de fila.
  - Plantilla descargable.
  - CSV de errores (ida y vuelta).
- **`edition-schedule.ts`**
  - Clases recurrentes (día, hora, duración) por bloque.
  - Cruce de fin de mes y de año (dic→ene).
  - Zona Lima (UTC-5), sin desfase de día.
  - Bloques sin fechas.
- **`course-readiness.ts`**
  - Cada condición por separado: info básica, precio + nota mínima, ≥1 bloque, grupo con fechas, examen final, firma.
  - El conteo «x de N listos».
  - El `href` de lo que falta.
- **`block-schedule.ts` · `blockWindows`**: aperturas por semana, unidad y módulo.

### Reglas y servicios
- **`aula-rules.ts`**
  - Nota mínima.
  - Examen obligatorio u opcional.
  - Tareas obligatorias aprobadas.
  - `finalScore`.
  - Las marcas de «revisado» NO cuentan para el certificado.
- **`certificate-management.service.ts`**
  - `autoIssueCertificate` emite solo si la org tiene emisión automática y se cumplen las condiciones.
  - `certificateExpiry` con vigencia en meses o sin vigencia.
  - Los firmantes (`certSignerIds`), y que vacío = todos.
- **`personState`** (`org-students.service`): ok / to-confirm / observed / reserved / expired, con varias matrículas mezcladas.
- **`listOrgStudents`**
  - Pestañas `todos` / `pago-pendiente` / `sin-acceso`.
  - Búsqueda por nombre, DNI y correo.
  - Paginación (`ORG_STUDENTS_PAGE` = 20).
  - Conteos.
  - Un docente no puede llamarlo (`assertOrgAdmin`).
- **`parseOrgStudentsTab`**: valores válidos y basura → `todos`.
- **`getGroupStudents`**
  - `ALL_GROUPS` solo para el dueño.
  - Las invitaciones pendientes aparecen como filas y no se duplican con alumnos ya matriculados.
  - El docente de grupo solo ve ACTIVE/COMPLETED de sus grupos.
- **`course-builder.service.ts`**
  - `addSession`: la primera sesión absorbe los ítems del bloque.
  - `renameSession`.
  - `deleteSession`: los ítems pasan a la anterior, si no a la siguiente, si no a `null`; se reordena.
  - `moveToSession` no permite mover a una sesión de otro bloque ni de otro curso.
  - Permisos: editor sí, solo lectura no.
- **`course-admin.service.ts`**
  - `createDraftCourse`, `assignInstructors`, `updateCourseInfo` (resumen ≤ 600), `updateCertificateSettings`.
  - Solo la org (el docente recibe 403).
- **`course-editions.service.ts`**
  - Guardar edición, nueva o existente.
  - Publicar abre la matrícula.
  - Clases con URL (Zoom/Meet/Teams → `roomProvider`).
  - `listEditions`: estados y textos.
- **`org-help.service.ts`**
  - `listHelpTickets`: la org ve todas; el docente, solo las de contenido de sus cursos.
  - `closeTicket`: el docente no cierra las de pagos; deja un AuditLog.
- **`receipt.service.ts` · `getReceiptProps`**
  - Lo descargan la propia alumna o un admin de la org.
  - No pueden: otra alumna, un docente, ni un admin de otra org.
  - Exige `receiptNumber` + `activatedAt` + ACTIVE/COMPLETED.
  - «Confirmado por» sale del AuditLog CONFIRM_PAYMENT.
  - `renderReceiptPdf` devuelve bytes que empiezan con `%PDF`.
- **`session-data.ts` · `sessionPageData`**
  - Eyebrow «Semana 2 · 13 al 17 ene · sesión 2 de 6».
  - Vecinos anterior/siguiente; el siguiente queda bloqueado si su bloque aún no abre.
  - n fuera de rango → `null`.
- **`getPanelShell`**
  - `courseCounts`, `tickets {total, open}`, `studentsTotal`.
  - Por curso: `certItems`, `editions`, `groupRows`, `blocks`, `published`.
  - Para el docente, los conteos de org van en 0.
  - **Coherencia:** cada conteo debe coincidir con lo que muestra su página. Si no, el skeleton deja de ser 1:1.

## 3. Playwright (E2E)

Configuración:
- `apps/back-office/e2e/`, `baseURL` `http://localhost:3000`.
- Proyectos `desktop` (1440×1000) y `mobile` (390×844).
- `storageState` por rol.
- `webServer`: `pnpm dev` con la BD de E2E.

### Organización (`profe@avala.pe`)
- **Cursos (P2/P2a)**
  - Pestañas Publicados / Borradores / Archivados con sus conteos.
  - «Nuevo curso» crea un borrador y lleva a `/informacion`.
  - La fila de borrador muestra «Faltan: …» y «Seguir».
  - «Asignar docente» guarda y la columna Docente cambia.
- **Información (P3i)**
  - Editar nombre, resumen, horas, nivel y precio, y guardar (toast).
  - Validación del resumen > 600.
  - «Para publicar» se actualiza.
- **Certificado (P3c)**
  - Nota mínima, examen, tareas obligatorias, firmantes, vigencia y emisión; guardar persiste al recargar.
  - Un docente que entra a `/certificado` recibe 404.
- **Grupos (D2/P5)**
  - Lista de ediciones.
  - Filtros (Todos, Por confirmar, En curso, Finalizados, Desaprobados).
  - Selector de grupo con «Todos los grupos».
  - Búsqueda.
  - Seleccionar filas activa la barra de lote. «Exportar» descarga el CSV con las filas elegidas.
  - «Reenviar invitación».
- **Nueva edición**
  - Nombre, inicio, cupos y precio.
  - El calendario se recalcula al cambiar el inicio.
  - «Programar» → «Generar clases» crea una clase por semana.
  - Pegar un enlace de Meet muestra la etiqueta «Meet».
  - «Guardar como borrador» y «Crear grupo y abrir matrícula». La edición aparece en Grupos.
- **Importar (P6)**
  - Subir un CSV con 1 fila buena y 2 malas: la revisión muestra errores, «Descargar errores» funciona y «Invitar» crea 1 invitación.
  - El modo manual hace lo mismo.
- **Alumnos (P16/P16f)**
  - Pestañas, búsqueda y paginación (con > 20 alumnos sembrados).
  - Abrir la ficha: matrículas, pagos con enlace al recibo y certificados.
  - «Reenviar acceso».
  - «Matricular en otro curso».
  - «Invitar alumnos» → elegir curso → diálogo manual.
- **Pagos**: «Descargar recibo» en un pago confirmado abre un PDF (`content-type: application/pdf`).
- **Ayuda (P17)**
  - Abrir una consulta, responder (pasa a «Respondida») y cerrar.
  - La pestaña «Soporte de Avala» muestra guías y contacto.

### Docente (`docente@avala.pe`)
- No ve Pagos, Certificados, Configuración ni Equipo, ni la pestaña Certificado.
- `/panel/alumnos` muestra la vista de docente.
- En Grupos solo ve sus grupos, sin acciones por lote.
- Contenido:
  - «Dividir en sesiones», «Agregar sesión», renombrar y eliminar.
  - «Mover a sesión N» en un recurso.
  - Recargar conserva todo.

### Alumna (`rosa.quispe@avala.pe`)
- **Contenido del curso:** cada bloque abierto lista enlaces a sus sesiones.
- **Sesión (`/aula/cursos/rescate-en-altura-2026/sesion/2`)**
  - Cabecera y eyebrow.
  - Repaso bloqueado → «Marcar como visto» → se abre el repaso.
  - Responder una pregunta → «Desmarcar» → el repaso **sigue abierto** con sus respuestas.
  - El quiz pasa de bloqueado a disponible cuando todos los materiales están vistos.
  - Anterior/siguiente; la siguiente se ve bloqueada si su bloque no abrió.
  - En mobile: «En esta sesión» plegable y navegación fija abajo.
- `/sesion/999` → 404. El staff que entra a una sesión vuelve a la ficha del curso.
- `/api/recibos/{id}` propio → 200 PDF; ajeno → 403; sin sesión → 401.

## 4. Skeleton 1:1 (CLAUDE.md)

Hay un prototipo en `playwright-core` que hay que pasar a la suite. Un spec `e2e/skeletons.spec.ts`
por página con datos.

**Retraso artificial de la BD.** El retraso de prueba **no está en el código**: se quitó de
`server/db.ts`. Para estas pruebas, agregar una extensión `$extends` con `query.$allOperations` que
espere `AVALA_E2E_DB_DELAY_MS`. Debe activarse **solo** si `NODE_ENV !== "production"` y la variable
existe.

Captura de cada página:
1. **Carga completa:** `goto(url, {waitUntil:"commit"})`, esperar `[role=status]:has-text("Cargando")`, capturar.
2. **Navegación dentro del marco:** abrir una página vecina (`/panel`, u otra pestaña del mismo curso para nivel `course`), esperar a que desaparezca el estado de carga y llamar `window.next.router.push(url)`. Capturar al aparecer el estado de carga.
3. Esperar a que desaparezca el estado de carga y capturar la página resuelta.

Comparación:
- Por cada bloque marcado con `data-sk` (o por selectores de cabeceras y grupos), comparar `boundingBox()` entre skeleton y página resuelta. Tolerancia 1 px en `y` y `height`.
- Para lo demás, una superposición con `pixelmatch` como diagnóstico, no como criterio.

Páginas:
- Panel: cursos, informacion, certificado, grupos, grupos/nueva, grupos/[id], alumnos, ayuda, ayuda?vista=soporte.
- Aula: sesion/[n].

Cada una en desktop y mobile, en los niveles `frame` y `course`.

**Límite conocido.** En la carga completa (nivel `root`) el marco todavía no sabe el rol ni los
conteos. El skeleton cae a la versión genérica (docente). Este caso se reporta, pero no hace fallar la
prueba hasta que se decida cómo resolverlo (p. ej. una cookie con las pistas del marco).

## 5. Orden sugerido

1. vitest de lógica pura (sesiones, CSV, calendario, readiness).
2. vitest de servicios con permisos (recibos, alumnos de la org, sesiones del constructor).
3. Playwright: login por rol y flujos de la organización.
4. Flujos del aula.
5. Skeletons.
