# 002 · Front office en código

> Estado: **borrador para aprobar** · 7 dic 2026
> Fuente de verdad: los prototipos aprobados en `docs/propuestas/*.html`. Donde el código actual (público v2, Figma «10 · Público v2») no coincida con ellos, mandan los prototipos.
> Código: `front-office/` (Next.js 16.3, App Router, Prisma, Better Auth, Tailwind 4, shadcn). Antes de escribir código se lee la guía de `node_modules/next/dist/docs/`, como pide `AGENTS.md`.

## 1. Punto de partida

- Ya existe una versión pública anterior en `app/(avala-public)/`: `/`, `/o/[slug]`, `/o/[slug]/cursos/[curso]`, `/v`, `/v/[codigo]`, `/p/[usuario]`, `/ingresar`, `/recuperar`. Junto con su esquema y sus servicios suma **63 archivos sin commit**.
- Siguen vivas rutas viejas en `app/(public)/`: `/cursos`, `/cursos/[id]`, `/verificar/...`.
- **El esquema no tiene «Grupo».** La matrícula cuelga del curso. Los prototipos (y `docs/modelo-aula.md`) matriculan a un grupo con fechas, horario y cupos.
- La página de la organización usa hoy un menú propio con la marca de la organización. **Decisión del 7 dic: el menú global es el mismo en todas las páginas, incluida esta.**

## 2. Mapa prototipo → ruta

| Prototipo | Ruta | Notas |
| --- | --- | --- |
| `landing.html` | `/` | Hero con el certificado como objeto, catálogo destacado, testimonios de ejemplo, roles animados, despiece y preguntas frecuentes. |
| `cursos.html` | `/cursos` | Catálogo global con filtros en la URL (`q, tema, org, mod, when, price, dur`) y hoja de filtros. Reemplaza a `(public)/cursos`. |
| `curso.html` | `/o/[slug]/cursos/[curso]` | Grupos, temario por semanas y matrícula en una hoja de 4 pasos. El DNI se consulta en Decolecta. |
| `organizacion.html` | `/o/[slug]` | Usa el menú global. |
| `para-organizaciones.html` | `/para-organizaciones` | Es una ruta nueva. El formulario de demo guarda un *lead*. |
| `verificar.html` | `/v` y `/v/[codigo]` | Estados: válido, revocado, vencido y no encontrado. Las rutas `/verificar/*` responden con 301. |
| `ingresar.html` | `/ingresar`, `/recuperar`, `/recuperar/[token]` | Elegir espacio cuando la cuenta tiene más de uno. Recuperar sin revelar si el correo existe. |
| `perfil.html` | `/p/[usuario]` y `/cuenta/perfil-publico` | Vista pública, vista del dueño (interruptores) y perfil privado. |

Footer y menú: un solo componente cada uno, idénticos en todas las rutas públicas.

## 3. Fases

1. **Base visual.** Tokens de los prototipos en `globals.css`: colores, Geist/Geist Mono, curvas `--ease-out` y `--ease-in-out`, radios. Luego `PublicNav` y `PublicFooter` únicos, el componente `Certificate` (el objeto, en `cqw`, con QR) y las piezas comunes: hoja lateral/inferior, chips con indicador, acordeón con altura animada, badge de estado y aparición al hacer scroll.
2. **Datos.** El modelo `CourseGroup` (fechas, horario, cupos, precio, docente y modalidad), la matrícula ligada a un grupo y la migración aditiva. También el servicio `identity.service.ts` para Decolecta, con token en el servidor, límite de consultas y caché. Sin token, responde con el modo simulado del prototipo.
3. **Páginas de lectura**, en este orden: `/v/[codigo]`, `/o/[slug]`, `/cursos`, `/p/[usuario]` y `/`.
4. **Flujos**, en este orden: la matrícula (4 pasos, reserva de 48 h y comprobante), ingresar y recuperar, `/para-organizaciones` con su formulario y `/cuenta/perfil-publico`.
5. **Cierre.** Redirecciones de las rutas viejas, `sitemap`, `robots`, `noindex` donde toque e imágenes Open Graph. Revisión en 1440 y 390 px, y pruebas (vitest) de servicios y acciones.

Cada fase termina con la app corriendo y revisada en el navegador antes de seguir.

## 4. Decisiones abiertas

- Qué hacer con los 63 archivos sin commit antes de empezar.
- Si `CourseGroup` entra ya en esta tarea o se usa una versión temporal sin grupos.
- El token de Decolecta: si ya existe o se trabaja en modo simulado.
