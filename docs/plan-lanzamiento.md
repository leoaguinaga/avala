# Certifox — Plan de lanzamiento (v2)

> Estado: **en planificación** · 22 nov 2026 · el nombre "Certifox" es provisional.
> Reemplaza el alcance de `front-office/docs/roadmap-mvp.md` y `front-office/docs/monorepo-plan.md` en lo que contradiga este documento.
> Propuesta visual publicada: https://claude.ai/artifact/U9Et3JJGMgzQJJGqy5cEcn (fuente: `docs/propuesta-lanzamiento.html`).

## 1. Contexto

Tenemos **3 clientes** comprometidos: uno grande, uno mediano y uno pequeño. Se acepta retrasar el lanzamiento para que la experiencia sea la mejor posible. El MVP original estaba pensado para **un instructor** con unos 15–20 alumnos. Con estos clientes ya no alcanza.

## 2. Decisiones cerradas

| Tema | Decisión |
| --- | --- |
| Framework | Se mantiene el monolito **Next.js 16** en `front-office/` (Server Actions, Prisma, Better Auth). No se migra a NestJS. `backend/` y `back-office/` se archivan. |
| Almacenamiento | **Cloudflare R2** para todo: portadas, archivos de tareas, PDFs, video HLS y backups. Innegociable. |
| Hosting | Se deja Vercel por un **VPS**. Hacen falta procesos largos: conversión de video, correos y emisión por lote. |
| Rediseño | Total: landing, público objetivo, aula, panel docente y flujos. Se diseña en **Figma antes de implementar**. |
| Marca | No hay nombre, logo ni paleta. **Se define primero**, en Figma, antes de las pantallas. |
| Nombre (22 nov 2026) | **Avala**. Falta verificar dominio .pe/.com, registro en INDECOPI y handles en redes antes de anunciarlo. |
| Paleta y tipografía (22 nov 2026) | **Combinación C + A**: sistema de producto de la dirección C (cobalto `#1F4FD8` como único acento, verde `#0E8A55` solo para «válido» y «aprobado», tinta `#0B1220`, línea `#E1E6EF`, fondo `#F5F7FB`; Sora en títulos e Inter en texto) con el marco formal de A en el certificado. |
| Símbolo (22 nov 2026) | **Sello Avala**: círculo cobalto con anillo interior y check blanco (boceto de la línea A). Es provisional hasta afinarlo con un diseñador. Archivo de Figma: https://www.figma.com/design/0PyiPkJIb10pFSET6gpJ0M, página 01 · Marca. |
| Fundamentos (22 nov 2026) | **02 · Fundamentos aprobado**: variables de color en claro y oscuro con nombres de código iguales a los de shadcn, slot de organización con un modo por cliente, espaciado de Tailwind, 6 radios, 14 estilos de texto y 3 de elevación. Regla: el color del cliente nunca va en botones ni en estados; la acción principal es siempre cobalto. |
| Componentes (22 nov 2026) | **03 · Componentes aprobado**: 19 componentes con variantes (botón, campo, badge de estado, progreso, tarjeta de curso, ítem de lección, reproductor, quiz, tabla de pagos, drawer de temario, diálogo de confirmación, toast, vacíos y esqueletos) más 32 iconos de lucide, todos enlazados a las variables. La portada de la tarjeta es neutra y el cliente aparece en una franja superior y el logo, para que funcione en modo oscuro. |
| Flujos (22 nov 2026) | **04 · Flujos aprobado**: matrícula y pago manual, primer ingreso por invitación, aula → evaluación → certificado y recorrido del docente, más los textos de cada estado del negocio. Se agrega el estado de matrícula **«Observado»** (el pago no cuadra y el alumno reenvía el comprobante); hay que sumarlo a `docs/product.md` y al modelo al implementar. |
| Dirección visual (22 nov 2026) | **Se cambia a la dirección D, «Calma cálida»** (propuesta de la skill apple-design a partir de una UI de referencia del usuario), porque la anterior se veía genérica. La dirección D usa lienzo cálido y superficies anidadas (lienzo → panel → grupo → lista), Geist (Light en títulos grandes) y Geist Mono, una sola acción principal en carbón, estados en pills suaves con texto y la organización como marca de color pequeña. **Reemplaza la paleta y tipografía C + A** en la interfaz; 02, 03, 05 y 06 se rehacen. Exploración en la página «Exploración · Dirección visual» del archivo de Figma. |
| Fundamentos y componentes en D (22 nov 2026) | **02 y 03 aprobados en la dirección D**: escala `warm` (lienzo, panel, grupo, lista), acción principal carbón (invertida en oscuro), azul solo para enlaces, foco y «en curso», Geist / Geist Mono, radios 6/9/12/16/20, patrón Grupo (cabecera + lista interior) y marca de la organización como cuadrado de color. Los nombres de código siguen siendo los de shadcn. |
| Aula en D (22 nov 2026) | **05 · Aula rehecha en la dirección D y aprobada**: 11 pantallas mobile, 6 estados, 2 desktop (barra lateral + panel con tabla agrupada; temario como grupo a la derecha) y prueba con el Instituto Contable del Norte y en oscuro (mobile y desktop). Reemplaza la versión anterior de 05. |
| Acceso (22 nov 2026) | **06 · Acceso aprobado en la dirección D**: correo de invitación con la marca de la organización, crear contraseña con datos ya llenos y validación en línea, invitación vencida, login con error que no revela si el correo existe, recuperación, selector de organización y login en desktop. El sello de Avala pasa a carbón. |
| Panel docente (22 nov 2026) | **07 · Panel docente aprobado en la dirección D**: pendientes con acciones por lote, cursos, constructor (contenido con estado de video y checklist para publicar; evaluaciones con nota mínima, intentos y regla del certificado), alumnos, importar CSV con validación por fila, calificar, emitir y revocar con motivo, configuración de marca con aviso de contraste y adaptación mobile. |
| Matrícula (22 nov 2026) | **08 · Matrícula aprobada en la dirección D**: detalle del curso, solicitud con DNI, instrucciones de pago (Yape, Plin o transferencia, reserva de 48 h), pendiente de confirmación, observado con motivo, acceso habilitado y detalle en desktop. |
| Público (22 nov 2026) | **09 · Público aprobado en la dirección D**: landing para organizaciones, página de la organización con catálogo, verificación (válido, revocado, no encontrado) y PDF del certificado A4 con marco formal (exterior en tinta, interior con el color de la organización). **Con esto quedan aprobadas las páginas 00–09 del archivo de Figma; el rediseño está listo para pasar a código.** |
| Público v2 (22 nov 2026) | **10 · Público v2 aprobada**: landing nueva, página de la organización con catálogo agrupado, certificado PDF rediseñado, verificación v2 y **perfil público de certificaciones** (opt-in, sin publicaciones ni seguidores) con sus ajustes. Plan para Antigravity en `docs/plan-publico-v2.md`. Reemplaza a 09. |
| Logo (8 dic 2026) | **Wordmark «Avala» con la A de travesaño** (ruta 03 de `docs/brand/avala-propuestas-v2/`): el logo es el nombre; la A lleva un travesaño que sube en diagonal, cruza la pierna derecha y sobresale (se lee como «A+»), y sola es el ícono y el favicon. Monocromo `#1C1C1A` / `#F3F2EE`. **Reemplaza al Sello Avala.** Versión final refinada por Antigravity (`docs/brand/prompt-antigravity-logo-v3-refinamiento.md`): wordmark, A sola, A hinteada para 16 px, app icons, PNG 180/192/512 y favicon en `docs/brand/avala-final/`; en código, `components/avala/brand/avala-marks.tsx`. |
| Aula (22 nov 2026, versión anterior) | **05 · Aula aprobado**: 11 pantallas mobile, 6 estados, 2 desktop y prueba con 2 marcas y en oscuro. Criterio Apple (regla del usuario: diseñar la app con la skill apple-design): barras traslúcidas sin divisores, temario como hoja inferior en mobile (shadcn Drawer) y panel lateral en desktop, tracking negativo en títulos. |

## 3. Infraestructura

- **VPS recomendado:** 8 GB de RAM, 4 núcleos, 160 GB NVMe y región cercana a Lima. Candidato: proveedor peruano, plan Standard, S/120.60 al mes en pago anual, con factura local y unos 10 ms de latencia. Subir a 16 GB solo si la carga real lo pide.
- **Alternativa barata:** Contabo US East, unos S/20 al mes. Tiene CPU compartida y +100 ms de latencia. Europa sumaría unos +90 ms por clic en el aula; se descarta salvo que la diferencia de precio sea grande.
- **En el VPS:** Caddy, Next.js (1 proceso), Postgres, un worker con pg-boss (sin Redis) y ffmpeg con baja prioridad y 2 hilos, procesando un video a la vez.
- **Video:** el VPS nunca sirve el video. El navegador lo descarga de R2 a través de Cloudflare con enlaces firmados.
- **Carga inicial del video del cliente grande:** se convierte en la Mac del equipo con el codificador por hardware y se sube el HLS a R2 con un script.
- **Backups:** `pg_dump` cada noche y WAL continuo con `wal-g` hacia R2. Probar una restauración antes de lanzar.
- **Deploy:** build `standalone` con Docker y GitHub Actions por SSH, igual que en enlamesa. Cloudflare va delante para DNS y caché de las páginas públicas.
- **Pendiente:** decidir Postgres en el VPS (recomendado) o seguir con Neon.

## 4. Cambios de arquitectura (fases A–F)

| Fase | Alcance | Esfuerzo |
| --- | --- | --- |
| **A · Infra** | VPS, Docker, CI/CD, staging y backups a R2 | 3 días |
| **B · Organizaciones** | `Organization` con logo y color; `Membership` con rol por organización (OWNER, ADMIN, INSTRUCTOR, STUDENT); el curso pertenece a la organización; el certificado sale a nombre de la organización; un alumno puede estar en varias organizaciones | 1–1,5 sem. |
| **C · Worker y correos** | Cola pg-boss, invitaciones, recuperación de contraseña, avisos de pago confirmado, certificado emitido y tarea calificada | 4 días |
| **D · Video** | Subida directa a R2, conversión a HLS (360/720/1080), reproductor propio, progreso por minuto visto y enlaces firmados | 1 sem. |
| **E · Evaluación** | Quizzes autocalificados, examen final con intentos y nota mínima (escala 0–20), tareas con archivo en R2 | 1 sem. |
| **F · Operación** | Importar alumnos por CSV, matricular y confirmar pagos por lote, panel mínimo de Foxcode | 4 días |

El orden es A → B → C. D, E y F dependen de B.

## 5. Público por superficie

| Superficie | Público | Tarea principal |
| --- | --- | --- |
| Landing principal | Instructores, certificadoras e institutos (el cliente que paga) | Entender la propuesta y pedir una demo |
| Página de la organización | Alumnos de ese cliente | Ver los cursos de esa institución, con su marca, y matricularse |
| Aula | Alumno | Retomar la lección, ver qué falta para certificarse y obtener el certificado |
| Panel docente | Instructor o admin de la organización | Atender pendientes: pagos, tareas y certificados |
| Verificación | Empleadores y terceros | Confirmar en 5 segundos que el certificado es válido y quién lo emite |

## 6. Cronograma (6 semanas)

| Semana | Diseño (Figma) | Desarrollo |
| --- | --- | --- |
| 1 | Marca (nombre, paleta, símbolo) y mapa de flujos | A · Infra; arranca B |
| 2 | Fundamentos y componentes; aula (mobile y desktop) | Cierra B; C · Worker y correos |
| 3 | Primer ingreso, panel docente, matrícula y pago | D · Video |
| 4 | Landing, página de la organización, verificación y PDF | E · Evaluación; arranca el rediseño del aula en código |
| 5 | Ajustes según la revisión | Rediseño del panel, la landing y el resto de pantallas; F · Operación |
| 6 | — | Carga real de los 3 clientes, piloto, prueba de restauración y lanzamiento |

## 7. Planificación económica (pendiente, antes de fijar precios)

Esto nunca se hizo en FoxRooms ni en enlamesa, y se hará aquí por primera vez.

- **Costos fijos al mes:** infraestructura (unos S/200 con el plan Standard y servicios) **más las horas de mantenimiento y soporte valorizadas**.
- **Fórmulas:**
  - Punto de equilibrio = costos fijos ÷ margen por cliente.
  - Recuperación = inversión en horas ÷ ganancia mensual.
- **Ejemplo con supuestos:** 3 clientes a S/150, S/350 y S/900 dan unos +S/200 al mes. Con eso, una inversión de unos S/12,000 se recupera en 5 años. Con 10 clientes se recupera en unos 5 meses.
- **Modelo de precio a evaluar:** una base mensual de S/100–150 más S/3–5 por certificado emitido.
- **Datos que faltan:** el valor real de la hora del equipo, lo que pagan o cobran hoy los 3 clientes y el tamaño del mercado alcanzable.

## 8. Datos pendientes de los clientes

1. Cliente grande: número de alumnos, horas de video y si exige su propia marca (en el aula, en el certificado o en un subdominio).
2. Si alguno espera pago en línea desde el lanzamiento o si se mantiene el pago manual.
3. Tipo de cursos y si necesitan examen final obligatorio para certificar.
