# 006 · Página única por sesión (aula del alumno)

> Estado: **aprobado e implementado** · 11 dic 2026 (diseño del 9 dic)
> Figma: https://www.figma.com/design/0PyiPkJIb10pFSET6gpJ0M, página **«11 · Aula por bloques»** (id `76:2671`).
> Orden de trabajo: idea → Figma → código. No se toca código hasta revisar las pantallas.

## Idea

Hoy el contenido del curso es un acordeón (`/aula/cursos/[slug]`) con el video incrustado dentro de la
lista, y A5b es una página **por recurso**. Pasamos a **una página por sesión** (= bloque/semana):
todo lo de la semana vive en una sola página, en orden, y el alumno avanza bajando.

**Decidido (11 dic):** «sesión» ≠ bloque. Un bloque/semana puede tener **varias sesiones**; un bloque sin
sesiones definidas cuenta como una sola sesión implícita.

### Reglas

- Cada material (Material / Enlace / Video / Grabación) es una tarjeta con su contenido y, al pie,
  **«Marcar como visto»**.
- Debajo de cada material está su **repaso** (preguntas de práctica, no cuentan para la nota):
  **bloqueado** hasta marcar ese material como visto; al marcarlo se abre en el sitio (mismo diseño
  de repaso que A5b).
- Al final de la página, el **Quiz de la semana** (calificado): bloqueado hasta que los N materiales
  estén vistos («Llevas 1 de 3»). «Empezar quiz» lleva a A11.
- «Desmarcar» **no** vuelve a cerrar el repaso (decidido 11 dic): el repaso respondido se conserva;
  solo cambia el estado visto.
- Lateral: índice «En esta sesión» (materiales, clase en vivo, tarea, quiz) con «x de 3 vistos»;
  sirve de navegación por anclas dentro de la página.
- Cabecera: ruta, «Semana 2 · 13 – 17 ene · sesión 2 de 6», título del bloque, botones
  «Semana 1» / «Semana 3 · se abre el lun 20» (deshabilitado si aún no abre).
- La página del recurso suelto (A5b) queda reemplazada por esta.

## Pantallas a diseñar (Figma, página 11, sección nueva en y ≈ 13400)

| Frame | Estado |
|---|---|
| S1 · Sesión: materiales sin ver | 0 de 3 vistos; 3 repasos bloqueados; quiz bloqueado |
| S2 · Sesión: video marcado como visto | su repaso abierto (preguntas como A5b); quiz «1 de 3» |
| S3 · Sesión: todo visto | repasos respondidos/colapsados; quiz disponible |
| SM1 · Sesión (mobile 375) | S2 en mobile; el índice lateral pasa arriba/colapsado |

Contenido de ejemplo (Semana 2 · Trabajo seguro en altura): 1) Ficha de inspección del arnés (Drive · PDF,
repaso 2 preguntas), 2) Norma G.050 (enlace sunafil.gob.pe, 1 pregunta), 3) Arnés y línea de vida
(YouTube 12 min, 3 preguntas). Lateral además: Clase 2 (en vivo) y Tarea 1.

## Avance

Hecho en Figma (en «Componentes locales · 11», id `77:577`):

- **Pie de material** (set `172:2907`): `Estado=Sin ver` (`172:2878`, texto + botón secundario
  «Marcar como visto» con check) y `Estado=Visto` (`172:2892`, badge «Visto» + «Desmarcar»).
- **Repaso bloqueado** (`172:2908`): fila con candado, «Repaso · N preguntas» y «Se abre cuando marques
  este material como visto. No cuenta para tu nota.»
- **Quiz de la sesión** (set `172:2968`): `Estado=Bloqueado` (`172:2916`, botón deshabilitado) y
  `Estado=Disponible` (`172:2942`, botón principal «Empezar quiz»).

Todos usan las variables (`color/bg/*`, `color/border/default`, `color/text/*`) y estilos de texto
(Label/M, Label/S, Caption) del sistema, y los componentes Botón, Estado (badge) e iconos de la página 03.

Pantallas creadas (página 11, fila y = 13500; rótulos en y = 13400 / 13468):

| Frame | Id | Posición |
|---|---|---|
| S1 · Sesión: materiales sin ver | `175:3226` | (0, 13500) |
| S2 · Sesión: video marcado como visto | `176:3074` | (1640, 13500) |
| S3 · Sesión: todo visto | `176:3489` | (3280, 13500) |
| SM1 · Sesión (mobile 375) | `176:3921` | (4920, 13500) |

Decisiones tomadas al diseñar (revisar):

- El título del bloque de ejemplo es «Arnés, anclajes y línea de vida»; la cabecera dice «sesión 2 de 6».
- Material y Enlace se muestran como fila (icono, título, origen, «Abrir en Drive» / «Abrir enlace»), no
  incrustados; solo el video se incrusta (`Recurso incrustado`, Caso=YouTube).
- El repaso del video quedó en **2 preguntas** (no 3), para reutilizar tal cual las preguntas de A5b.
- S2: el repaso abierto es el «Grupo · Repaso» de A5b dentro de la tarjeta, debajo del pie «Visto».
- S3: el repaso respondido se colapsa en una fila con check: «Repaso · 2 de 2 respondidas · Lo puedes volver
  a abrir cuando quieras». Quiz en `Disponible`; en el índice el quiz pasa de candado a círculo.
- SM1: el índice pasa arriba como fila colapsada «En esta sesión · 1 de 3 vistos ⌄»; Semana 1 / Semana 3
  van en la barra inferior; el pie «Sin ver» apila texto y botón a ancho completo; en las filas de
  Material/Enlace solo queda el icono de abrir. El pie y el quiz están **desacoplados** (detach) en SM1
  para apilarlos: si se aprueba, conviene crear la variante mobile en los componentes.
- En los componentes `Repaso bloqueado` y `Quiz de la sesión` los textos ahora envuelven (FILL + alto
  automático), sin cambio visual en desktop.

Decidido el 11 dic: «Desmarcar» no cierra el repaso; un bloque puede tener varias sesiones.

## Después del diseño (código, cuando se apruebe)

- Ruta nueva `/aula/cursos/[slug]/[bloque]` con su `loading.tsx` y skeleton 1:1 (CLAUDE.md).
- Reutilizar `features/aula/components/review-quiz.tsx` para el repaso, mostrado solo si el recurso
  está marcado como visto.
- El quiz del bloque (`Assessment` con `blockId`) se habilita cuando todos los recursos del bloque
  tienen marca de revisado del alumno (validar también en el servidor).

## Implementado (11 dic 2026)

- **Modelo:** `BlockSession` dentro de `Module`; `Lesson.sessionId` y `Assessment.sessionId` opcionales
  (migración `20261216000000_sesiones_grupos_certificado`). Un bloque sin sesiones = una sesión implícita.
  Los ítems sin sesión (o con una que no existe) van a la **última** sesión de su bloque; las clases en
  vivo del grupo, a la **primera**. Lógica pura en `lib/aula-sessions.ts` (`buildSessions`,
  `sessionQuizUnlocked`).
- **Ruta:** `/aula/cursos/[slug]/sesion/[n]` (n global, desde 1) con `loading.tsx` (`frame`) y
  `SessionSkeleton`. Las pestañas del curso se movieron al grupo `[cursoSlug]/(pestanas)/` para que la
  sesión tenga su propia cabecera. El staff que entra a la ruta vuelve a la ficha del curso.
- **Vista:** `features/aula/components/session-view.tsx` y `features/aula/session-data.ts`. Repaso
  visible si el material está visto **o** tiene respuestas (por eso desmarcar no lo cierra);
  respuestas en `localStorage` (`avala:repaso:{lessonId}`). El quiz se habilita con todos los
  materiales de la sesión vistos. Contenido del curso enlaza a cada sesión de los bloques abiertos.
- **Constructor (panel):** «Dividir en sesiones», «Agregar sesión», renombrar/eliminar sesión y
  «Mover a sesión N» en recursos y evaluaciones (`course-builder.service.ts`).
- **No incluido:** tarjeta «Indicaciones de la semana» (no hay modelo), la hora «Lo marcaste hoy
  10:42», y el quiz se rinde en Evaluaciones (el botón enlaza allí). La validación de desbloqueo del
  quiz en el servidor queda pendiente. El seed (`prisma/seed-aula.ts`) divide la semana 2 en dos
  sesiones, pero no se ha corrido.
