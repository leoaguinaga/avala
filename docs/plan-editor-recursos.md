# Editor de recursos (descripción, adjuntos, preguntas de repaso)

Estado al 2026-12-09. **Completado y verificado en navegador (desktop y mobile).**

## Objetivo

Al subir un recurso (video, enlace…) el docente puede agregar una **descripción con editor tipo Notion**
(menú `/` y atajos markdown `#`, `-`, `>`), **material adjunto** y **preguntas de repaso**.

Decisiones tomadas con el usuario:

- Las preguntas son **de repaso**: no cuentan para la nota ni para el certificado.
- La edición del recurso va en una **página propia**: `/panel/cursos/[slug]/recursos/[id]`.
- Tipos de pregunta: **opción única** y **verdadero/falso**.
- Los recursos llevan **adjuntos** (enlaces http/https).
- La vista del alumno se diseñó en Figma (archivo `0PyiPkJIb10pFSET6gpJ0M`, pantalla A5b).

## Hecho (sin commit, salvo lo que la otra sesión incluyó en 4a51a7d)

### Base de datos

- `prisma/schema.prisma`: `Lesson.body Json?` (`description` se mantiene como texto plano derivado),
  modelos `LessonAttachment` y `ReviewQuestion`, enum `ReviewQuestionKind { SINGLE TRUE_FALSE }`.
- Migración `prisma/migrations/20261212000000_recurso_editor/migration.sql`: se aplicó con `migrate deploy`.

### Editor de texto

- `lib/rich-doc.ts`: tipos `RichDoc`, `cleanRichDoc`, `richDocText`, `richDocIsEmpty`, `richDocFromText`.
- `components/rich/rich-editor.tsx`: Tiptap v3 con menú `/` (texto, título, subtítulo, apartado, lista,
  numerada, nota, separador), un BubbleMenu (negrita, cursiva, subrayado, tachado, enlace) y un fallback
  estático mientras monta.
- `components/rich/rich-view.tsx`: render de solo lectura.
- `app/globals.css`: estilos `.rich-doc` y `.rich-editor`. `eslint.config.mjs` ignora esas clases.

### Panel (docente)

- La ruta del curso se movió a `[slug]/(ficha)/…`; la nueva ruta es `[slug]/recursos/[id]/` (`page.tsx`
  más un `loading.tsx` con nivel `frame`).
- `server/services/teacher-panel.service.ts`: `getResourceEditor` y el tipo `ResourceEditorData`.
- `server/services/course-builder.service.ts`: `saveResource`, que valida y guarda en una sola
  transacción (body, adjuntos y preguntas).
- `features/teacher-panel/actions.ts`: `saveResourceAction`.
- `features/teacher-panel/components/resource-editor.tsx`: página completa (Enlace, Descripción, Material
  adjunto, Preguntas de repaso y un aside). Con `data=null` dibuja su propio skeleton.
- Skeleton: `RecursoSkeleton` en `skeletons.tsx`, registrado en `components/route-skeleton.tsx`
  (`tab === "recursos"`).
- `content-builder.tsx`: el título del recurso enlaza al editor, y el menú tiene la opción «Editar».

### Aula (alumno)

- `student-aula.service.ts`: devuelve `body`, `attachments` y `questions`.
- `features/aula/types.ts`: suma los tipos `AulaAttachment` y `AulaReviewQuestion`.
- `course-content.tsx`: el área expandible muestra el embed, los botones, RichView, los adjuntos y ReviewQuiz.
- `features/aula/components/review-quiz.tsx`: guarda las respuestas en localStorage
  (`avala:repaso:<lessonId>`) y tiene la opción «Responder de nuevo».

### Tests y calidad

- `tests/resource-editor.test.ts` tiene 5 tests nuevos y `tests/student-aula.service.test.ts` suma 2 casos.
- La suite pasó completa (205 tests), igual que typecheck, lint y prettier. El error de lint en
  `org-settings.tsx` es de la otra sesión.

### Verificado en navegador y completado

- BD de dev (`neondb`): se registraron las 15 migraciones con `prisma migrate resolve --applied` y se
  corrió `pnpm prisma db seed` (con aprobación del usuario).
- Guardado completo verificado en `/panel/cursos/rescate-en-altura-2026/recursos/[id]`: descripción
  enriquecida (párrafo, subtítulo `##`, lista `-`, nota `>`), 2 adjuntos y 2 preguntas de repaso
  (opción única y V/F), toast «Recurso guardado» y persistencia tras recarga completa.
- Corregido el texto de adjuntos en `resource-editor.tsx` (`attachmentOpenHint`: «Abre en Drive»,
  «Abre en pestaña nueva», etc.) y evitada la duplicación `PDF · PDF` en `attachmentSub`.
- Aula del alumno verificada (`/aula/cursos/rescate-en-altura-2026`): embed, `RichView`, adjuntos
  (`target="_blank"`), `ReviewQuiz` con retroalimentación instantánea, persistencia en `localStorage`
  (`avala:repaso:<lessonId>`) y «Responder de nuevo».
- Comparación skeleton 1:1 en desktop (1440×900) y mobile (390×844): corregido desbordamiento del
  `h1` en `PageTitle` (`panel-ui.tsx`) en mobile y agregado `flex-1` al hueso de `Título` en
  `resource-editor.tsx`.
- Agregada `resource-editor-decisions.md` al índice `MEMORY.md`.
- Suite completa (`232` tests), `typecheck`, `eslint` y `prettier` en verde.
