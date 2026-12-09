# 003 · Migración a dos proyectos: Front-Office (Astro) y Back-Office (Next + API)

> Estado: **borrador para aprobar** · 8 dic 2026
> Sustituye a: `front-office/architecture.md`, `back-office/architecture.md` y `backend/architecture.md` (los tres describen arquitecturas que ya no aplican).
> Regla transversal: **todo el estilo con Tailwind.** Sin hojas `.css` por página, sin `<style>`, sin `style={{}}` salvo para pasar una variable CSS dinámica (p. ej. el color de una organización).

---

## 0. Foto actual (lo que encontré)

| Carpeta | Qué es de verdad | Destino |
| --- | --- | --- |
| `front-office/` | **Toda la app**: público (`(avala-public)` + restos de `(public)`), campus (`(campus)`), `server/` con 20 servicios, Prisma (26 modelos, 4 migraciones recientes), Better Auth, PDF, uploads, 11 archivos de tests. | Se parte en dos. |
| `back-office/` | Plantilla vacía de `create-next-app` + shadcn. | Se recrea limpio como el nuevo Back-Office. |
| `backend/` | Plantilla vacía de NestJS. | Se elimina (la API vive en Next). |
| `docs/propuestas/*.html` | Prototipos aprobados del público. | Siguen siendo la fuente de verdad visual del Front-Office. |

Deuda que la migración tiene que pagar:

- **~2 500 líneas de CSS nativo** en `app/(avala-public)/_styles/*.css` (landing 577, para-organizaciones 412, curso 378…) más `globals.css` (441).
- **25 archivos con `style={{}}`**; la mayoría son márgenes o `animationDelay` que deben ser clases. Solo `--org`/`--c` (color de la organización) es legítimo.
- **El proyecto no está en git.** Antes de mover un solo archivo hay que tener un punto de retorno.
- Rutas duplicadas: `(public)/verificar/*` y `(public)/cursos/[id]` conviven con las nuevas `/v/*` y `/o/...`.

---

## 1. Arquitectura objetivo

```
avala/                          ← raíz renombrada (antes certifox/)
├── apps/
│   ├── front-office/           Astro · sitio público · sin base de datos
│   └── back-office/            Next.js · auth, aula, paneles y API /api/v1
├── packages/
│   ├── tokens/                 @avala/tokens · theme.css de Tailwind 4 (colores, fuentes, radios, curvas, keyframes)
│   └── contracts/              @avala/contracts · esquemas zod + tipos de la API pública
├── docs/  plans/
├── pnpm-workspace.yaml
└── package.json                scripts raíz: dev, build, lint, typecheck, test, check:styles
```

**Por qué monorepo (pnpm workspaces, sin Turborepo por ahora):** los dos proyectos comparten marca y contrato. Si los tokens viven en dos sitios, se desincronizan en la primera semana; si los tipos de la API se copian a mano, el Front-Office rompe en silencio. Dos paquetes pequeños lo resuelven. Se despliegan por separado igual.

### Dominios

| Proyecto | Dominio | Render |
| --- | --- | --- |
| Front-Office | `avala.pe` (ejemplo) | Astro `output: 'static'` por defecto; páginas con datos vivos marcadas `prerender = false` (SSR) con caché CDN. |
| Back-Office | `app.avala.pe` | Next.js (App Router). |

Mismo dominio padre → la cookie de sesión puede declararse en `.avala.pe` y el Front-Office sabe si hay sesión (para mostrar «Ir a mi aula» en lugar de «Ingresar») **sin** leerla ni validarla: solo pregunta a `GET /api/v1/me` cuando hace falta.

### Quién habla con quién

```
Navegador ──► Front-Office (Astro)
                 │  SSR / build:  fetch server-to-server ──► Back-Office /api/v1/public/*
                 │  Formularios:  Astro Actions (BFF) ─────► Back-Office /api/v1/public/*
                 │  Enlaces:      «Ingresar» ─────────────► app.avala.pe/ingresar?from=…
                 │  PDF / OG:     enlace directo ──────────► app.avala.pe/api/v1/public/certificados/:codigo/pdf
Back-Office (Next) ──► Prisma ──► Postgres (único dueño de la base)
```

- **El navegador nunca llama a la API desde el Front-Office.** Los formularios (demo, matrícula, consulta de DNI) pasan por Astro Actions, que reenvían al API con una clave de servicio (`X-Avala-Service-Key`) y la IP real (`X-Forwarded-For`) para el límite de consultas. Resultado: sin CORS, sin tokens en el cliente.
- **Un solo dueño de la base de datos:** el Back-Office. Astro no instala Prisma.

---

## 2. Reparto de rutas

### Front-Office (Astro)

| Ruta | Origen actual | Render | Interactividad (islas) |
| --- | --- | --- | --- |
| `/` | `(avala-public)/page.tsx` + `features/landing` | SSR + caché 5 min (los cursos destacados cambian) | despiece del certificado, roles animados, FAQ → JS vanilla o isla mínima |
| `/cursos` | `(avala-public)/cursos` | SSR + caché 60 s | filtros en URL, hoja de filtros → isla |
| `/o/[slug]` | `(avala-public)/o/[slug]` | SSR + caché | catálogo de la organización → isla |
| `/o/[slug]/cursos/[curso]` | idem | SSR + caché | grupos, temario, hoja de matrícula (4 pasos) → isla |
| `/o/[slug]/cursos/[curso]/matricular` | idem | SSR | formulario → isla + Action |
| `/m/[token]` | `(avala-public)/m/[token]` | SSR, `noindex` | estado de matrícula |
| `/para-organizaciones` | idem | estático | formulario de demo → isla + Action |
| `/v`, `/v/[codigo]` | idem | SSR, caché corta | buscador de código; estados válido/revocado/vencido/no encontrado |
| `/p/[usuario]` | idem | SSR | compartir perfil |
| `/privacidad`, `/terminos` | `(public)` | estático | — |
| `sitemap.xml`, `robots.txt`, redirecciones 301 `/verificar/*` → `/v/*` | `app/sitemap.ts`, `robots.ts` | endpoints SSR + `redirects` | — |

**Islas:** usar **React** como framework de islas (`@astrojs/react`). Ya tenemos los componentes interactivos escritos en React; reescribirlos en otro framework es trabajo sin valor. Directiva por defecto `client:visible`; `client:load` solo arriba del pliegue.

### Back-Office (Next.js)

```
app/
├── (auth)/          /ingresar  /recuperar  /recuperar/[token]  /invitacion/[token]  /elegir-espacio
├── (aula)/          /aula/...                  ← estudiante
├── (docente)/       /docente/...               ← constructor de curso, grupos, calificación
├── (organizacion)/  /org/[slug]/...            ← panel de la organización
├── (admin)/         /admin/...                 ← FoxCode (si entra en el MVP)
├── (cuenta)/        /cuenta/perfil-publico ...
└── api/
    ├── auth/[...all]/route.ts                  Better Auth
    └── v1/
        ├── public/                             consumido por Astro (sin sesión)
        │   ├── courses/  orgs/  groups/
        │   ├── certificates/[code]/(pdf|og)
        │   ├── profiles/[user]/(og|download)
        │   ├── enrollments/  identity/dni/  demo-requests/
        └── me/                                 sesión actual (para el «Ir a mi aula»)
```

- **Server Actions** para las mutaciones de la propia UI del Back-Office (lo que ya hay en `features/*/actions.ts`).
- **Route Handlers `/api/v1`** solo para lo que consume otro proyecto. Ambos llaman al **mismo** `server/services/*`; nunca hay lógica de negocio en el handler.
- Se conservan `features/` + `server/` (`db.ts`, `auth.ts`, `policies.ts`, `services/`) tal como están diseñados: es la estructura que mejor ha funcionado.

Contrato de cada endpoint público:

1. Esquema zod de entrada y salida en `@avala/contracts` (lo importa Astro para tipar el `fetch` y Next para validar).
2. Handler: `parse → policy → service → DTO`. Nunca devolver un modelo Prisma directo.
3. Errores con forma única `{ error: { code, message } }` y códigos HTTP reales.
4. `Cache-Control` explícito por endpoint (`s-maxage` + `stale-while-revalidate` en catálogo; `no-store` en lo que tenga datos personales).
5. Límite de consultas en los de escritura y en `identity/dni` (ya existe `server/rate-limit.ts`).

---

## 3. Tailwind: reglas para que sea auditable

1. **Un solo CSS de entrada por app**: `@import "tailwindcss"; @import "@avala/tokens/theme.css";` y, si hace falta, un `@layer base` de menos de 30 líneas (tipografía base, `:focus-visible`). Nada más.
2. **Tokens como `@theme`** en `@avala/tokens`: colores, `--font-*`, `--radius-*`, `--ease-out`, `--ease-in-out`, y los `@keyframes` como `--animate-*`. Así `animate-rise`, `ease-out` o `bg-ink` existen como clases en ambos proyectos.
3. **Valores dinámicos:** solo variables CSS por `style` (`style={{ '--org': org.color }}` → `bg-(--org)`). Cualquier otro `style` es un error.
4. **Variantes con `cva`** (ya instalado) en componentes con estados; nada de concatenar strings a mano.
5. **Automatizar la auditoría**:
   - `prettier-plugin-tailwindcss` → orden de clases estable (diffs legibles).
   - `eslint-plugin-better-tailwindcss` → clases desconocidas, duplicadas o en conflicto.
   - Script `pnpm check:styles` en la raíz que falla si encuentra: archivos `.css` fuera de las entradas permitidas, `<style` en `.astro`/`.tsx`, o `style={{` sin `--` dentro.
6. **Conversión de cada `_styles/*.css`**: se traduce selector por selector a clases en el componente que lo usa; lo repetido 3+ veces se vuelve componente, **no** `@apply`. Al terminar una página, su `.css` se borra.

---

## 4. Fases

Cada fase termina con: build verde, tests verdes, revisión en navegador a 1440 y 390 px, y commit.

### Fase 0 · Red de seguridad — HECHA (8 dic 2026)
> Repo raíz con `main` + tag `pre-migracion`; el historial de `front-office` (23 commits + `8986e1a`) quedó dentro vía subtree merge. Rama respaldada en GitHub (`feat/front-office-prototipos`). Los `.git` viejos están en `.git-backups/` (ignorado). Tests 72/72 y build en verde. El repo raíz aún no tiene remoto.

- `git init` en la raíz, `.gitignore` (incluye `.env`, `.pnpm-store`, `.playwright-mcp`, `tsconfig.tsbuildinfo`), commit inicial «estado antes de la migración».
- Tag `pre-migracion`.
- Comprobar que `front-office` arranca y que pasan sus tests: es la referencia contra la que comparamos.

### Fase 1 · Esqueleto (tú creas, yo conecto) — HECHA (8 dic 2026)
> Hecho (8 dic): `backend/` y `back-office/` vacíos borrados; `front-office/` → `legacy/front-office/` (referencia hasta la Fase 5, puerto 3100); workspace raíz (`package.json`, `pnpm-workspace.yaml`, Prettier con plugins de Astro y Tailwind); `@avala/tokens` (`theme.css` + `public.css` + `app.css`); `@avala/contracts` (forma de error); `scripts/check-styles.mjs` (en legacy detecta 264 problemas: 10 CSS, 187 `style` con propiedades, 66 `style` condicionales). Cierre (8 dic): carpeta renombrada a `avala/`; `apps/front-office` (Astro 7 + `@astrojs/react`, `@tailwindcss/vite`, `@astrojs/vercel`, `@astrojs/sitemap`, Geist vía `@fontsource-variable`, layout `Base.astro`) y `apps/back-office` (Next 16, App Router) usan `@avala/tokens` como única entrada CSS; Tailwind 4.3.5 en ambos; ESLint con `better-tailwindcss` (clases desconocidas, en conflicto, duplicadas, concatenadas) y `typecheck` (`astro check` / `next typegen && tsc`) en los dos. `pnpm check` en verde; ambas apps revisadas en navegador (4321 y 3000).

**Tú:**
1. Renombras `certifox/` → `avala/`.
2. Creas `apps/front-office` con `pnpm create astro@latest` (plantilla vacía, TypeScript estricto) y `apps/back-office` con `pnpm create next-app@latest` (App Router, TS, Tailwind, ESLint, sin `src/`).

**Yo:**
- `pnpm-workspace.yaml`, `package.json` raíz, `packages/tokens`, `packages/contracts`.
- Astro: `@astrojs/react`, `@tailwindcss/vite`, adaptador (según dónde despleguemos), `@astrojs/sitemap`.
- Prettier + ESLint + `check:styles` en ambos.
- `.claude/launch.json` con los dos servidores (p. ej. 4321 y 3100).
- Borrar `backend/` y la plantilla vieja de `back-office/` (te pido confirmación antes).

### Fase 2 · Back-Office: trasplante del servidor (sin UI nueva)
> HECHA (8 dic 2026). Se movió lo que alcanza el grafo de imports desde aula, auth, API, `server/`, tests y scripts (143 archivos; `features/auth`, `for-orgs`, `landing` y los componentes públicos se quedan en legacy). Rutas: `(campus)/campus` → `(aula)/aula`, `/elegir-organizacion` → `/elegir-espacio`, `/cuenta` dentro de `(aula)`; 308 desde las viejas y `/mi-aprendizaje/*`. `/` redirige a `/aula`. Los 12 `style` con propiedades pasaron a variables CSS (`w-(--w)`, `bg-org`, `text-(--org-fg)`); `server/pdf` queda fuera de `check:styles` (es `@react-pdf`, no CSS). `cacheComponents` apagado hasta la Fase 7 (el código usa `dynamic = "force-dynamic"`). Verificado: `prisma migrate status` al día (6 migraciones, misma base), 72/72 tests, build con Turbopack, login con usuario del seed y las 12 páginas del aula en 200, a 1440 y 390 px. Los enlaces «Cursos / Verificar» del aula usan `NEXT_PUBLIC_SITE_URL`.
Mover desde `front-office/` (el viejo) a `apps/back-office/`, tal cual:
`prisma/` (con migraciones), `server/`, `lib/`, `features/` no públicas (`access`, `assignments`, `campus`, `classroom`, `courses-management`, `certificates-management`, `help-desk`, `learning`, `profile`, `public-profile` settings, `auth`), `components/ui`, `tests/`, `scripts/`, `app/api/*`, `app/(campus)`, rutas de auth, `proxy.ts`.
- Renombrar rutas al nuevo mapa (`/campus` → `/aula`, etc.) con redirecciones 308 desde las viejas.
- **Verificación:** `prisma migrate status` limpio contra la misma base; los 11 tests pasan; login y aula funcionan igual que antes.

### Fase 3 · API pública `/api/v1/public`
> HECHA (8 dic 2026). Contratos zod en `packages/contracts/src/*` (uno por recurso). Infra en `apps/back-office/server/api/`: `route()` (ApiError → `{ error }`, resto → 500 sin detalles), `ok()` valida la salida contra el contrato antes de responder, `readBody`/`parse` → 400, `businessError` (solo `new Error(...)` de los servicios → 400 con su mensaje), `requireService` (clave con `timingSafeEqual`; sin `AVALA_SERVICE_KEY` queda **cerrado**), `limit()` por IP (con clave se usa `X-Avala-Client-Ip`, porque Vercel reescribe `X-Forwarded-For`). OG en `server/og/` (Satori, exento de `check:styles`). `publicBaseUrl()` lee `NEXT_PUBLIC_SITE_URL`. 46 tests de contrato (118 en total) + prueba manual contra la base.

| Endpoint | Clave | Caché | Límite |
| --- | --- | --- | --- |
| `GET courses?org=` · `orgs/:org` · `orgs/:org/courses/:course` · `sitemap` | — | 60 s + swr 300 | — |
| `GET certificates/:code` (registra la consulta) | — | no-store | 30/min |
| `GET certificates/:code/pdf` · `profiles/:user/download` | — | no-store | — |
| `GET certificates/:code/og` · `profiles/:user/og` | — | 1 h + swr 1 d | — |
| `GET profiles/:user` (vista anónima; privado = 404) | — | no-store | — |
| `POST enrollments` | sí | — | 10/10 min |
| `GET enrollments/:token` | sí | no-store | — |
| `POST enrollments/:token/receipt` · `receipt-upload` | sí | — | 10/10 min |
| `POST identity/dni` | sí | — | 8/min, 40/h |
| `POST demo-requests` (campo trampa `website`) | sí | — | 5/h |
| `GET /api/v1/me` (CORS con cookies solo para `NEXT_PUBLIC_SITE_URL`) | — | no-store | — |

Pendiente para la Fase 4/5: el límite es en memoria (por instancia de Vercel); si hace falta uno global, moverlo a Upstash/KV. `app/api/matriculas/*` y `app/api/certificados/*` (viejas) se retiran en la Fase 5.
- Contratos en `@avala/contracts` para: catálogo, organización, curso + grupos, verificación, perfil público, matrícula, DNI, demo.
- Handlers finos sobre los servicios existentes (`public-catalog`, `course-page`, `verification`, `public-profile`, `enrollment`, `identity`, `for-orgs`).
- PDF y OG de certificados/perfiles se sirven desde aquí.
- Clave de servicio + límite de consultas.
- **Verificación:** tests de contrato (vitest) por endpoint: entrada inválida → 400, no encontrado → 404, forma de salida = esquema.

### Fase 4 · Front-Office en Astro, página por página
> HECHA (8 dic 2026). Todas las rutas públicas de la tabla viven en `apps/front-office` (la matrícula es la hoja de 4 pasos de la página del curso; no hay `/matricular` aparte) (Astro 7 + islas React), todo en Tailwind: `check:styles` limpio (274 archivos), sin CSS por página; los movimientos propios están en `src/styles/global.css` (`@theme`, con `@property --ad` para demoras que no se heredan). Cada página se comparó con legacy (3100) a 1440 y 390 px: mismas alturas de sección (±0–6 px). Datos por `/api/v1/public` (`lib/api.ts`: `callApi`/`getOrNull`, clave de servicio e IP del cliente); escrituras por Astro Actions (`lookupDni`, `createEnrollment`, `receiptUpload`, `submitReceipt`, `requestDemo`). Islas: `GlobalCatalog`/`OrgCatalog` (filtros), `CourseEnroll` (`client:load`, 4 pasos), `ReceiptForm` (`/m`), `DemoForm`, `LandingCatalog`; el resto es JS vanilla en `<script>` (acordeones y entradas en `lib/accordion.ts`, despiece y casos en `/`). Caché: `/` y `/cursos` 5 min, `/para-organizaciones` 1 h, `/m` y `/p` `private, no-store`. `sitemap.xml` y `robots.txt` son endpoints (el sitemap lista organizaciones y cursos vivos vía `/public/sitemap`; por eso se quitó `@astrojs/sitemap`, que solo ve páginas del build); 301 `/verificar`, `/verificar/[codigo]` → `/v/…` en `redirects` y `/cursos/[id]` → `/cursos` (endpoint, porque el destino no tiene el parámetro). Cambios de soporte: `organizationPageResponse.signers`; el checkout de matrícula ya no inventa datos de pago (devolvía un Yape y una cuenta BCP de relleno); `--color-org` en `@theme inline`. `/m/[token]` no tenía prototipo: diseño nuevo con las piezas de la matrícula.
>
> Pendiente de revisar fuera del código: textos legales (D.S. 016-2024-JUS, correo `privacidad@avala.pe` de relleno) y el aviso de RENIEC simulado en desarrollo.

Orden (de menor a mayor interactividad, para fijar los patrones pronto):
1. Layout base, `SiteNav`, `SiteFooter`, `Certificate` (componente `.astro`, sin JS).
2. `/v` y `/v/[codigo]` — primera página que consume la API.
3. `/privacidad`, `/terminos`.
4. `/o/[slug]`.
5. `/cursos` (isla de filtros).
6. `/o/[slug]/cursos/[curso]` + matrícula + `/m/[token]` (Actions).
7. `/p/[usuario]`.
8. `/para-organizaciones` (Action de demo).
9. `/` (landing con el despiece; la animación del plan 001 se rehace en Tailwind + JS mínimo).

Por cada página: traducir su `_styles/*.css` a Tailwind, comparar con el prototipo de `docs/propuestas/` y con la versión Next lado a lado, borrar el CSS.

### Fase 5 · Corte
> HECHA (8 dic 2026). Back-Office: los enlaces del aula a páginas públicas (`/cursos`, ficha del curso, `/v/…`, `/p/…`, legales) usan `siteHref()` (antes eran relativos y caían en `app.*`); la ficha del curso se arma como `/o/{org}/cursos/{curso}` (`ClassroomData.course.orgSlug`); se quitó el código de relleno `CFX-2025-9831`; se retiraron `app/api/certificados/*` (el aula descarga desde `/api/v1/public/certificates/:code/pdf`), `app/api/matriculas/*` y `requestEnrollmentAction` (sin uso); `app/robots.ts` bloquea todo en `app.*`. Front-Office: `site` sale de `SITE_URL` (por defecto `https://avala.pe`); `clientIp(Astro)` evita el 500 cuando falta `x-forwarded-for` (el adaptador de Vercel lanza en `clientAddress`); roles ARIA válidos (`tabpanel`/`status` en `div`) y la fila «Código» de `/v` con el botón dentro del `dd`. `legacy/` archivado (borrado del árbol; sigue en el tag `pre-migracion`).
>
> Lighthouse móvil sobre el build de Vercel servido en local (sin compresión): `/` 89 · 97 · 100 · 100 con 4 KB de JS inicial (el catálogo es `client:visible`); `/cursos` 81 · 96 · 100 · 100 con 77 KB gz (React + catálogo, `client:load`); `/v/[codigo]` 96 · 96 · 100 · 63 (el 63 es el `noindex` intencional); `/o/[slug]` 97 · 100 · 100 · 100. El único aviso de accesibilidad es el contraste del cuadrado de marca (inicial blanca sobre el color de la organización): es un logotipo, exento en WCAG 1.4.3.
>
> Pendiente: dominio definitivo (`SITE_URL`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_APP_URL`, cookie y CORS); restos de «Certifox» en el aula (se rehace en la Fase 7); `requestEnrollment` del servicio solo lo usan los tests.

- Redirecciones, `sitemap`, `robots` y `noindex` ya están (Fase 4); revisar que el dominio definitivo (`site`) quede bien en ambos.
- Lighthouse en `/`, `/cursos` y `/v/[codigo]` (objetivo: JS inicial de `/` < 50 KB).
- Retirar del Back-Office todo lo público que quedó (`(avala-public)`, `(public)`, `features/landing`, `catalog`, `organizations`, `for-orgs`, `verification`, `course-page`, `components/avala/site`).
- `check:styles` en verde en ambos proyectos.
- Archivar el `front-office/` viejo (queda en git, tag `pre-migracion`).

### Fase 6 · Cuenta primero y sesión del alumno en el Front-Office — PRIORIDAD
> Aprobada (8 dic 2026). Prototipo: `docs/propuestas/cuenta.html` (estados en la barra inferior). La pantalla de ingreso ya está hecha en `features/access/components/login-flow.tsx` y es la referencia: no se rediseña.

**Qué cambia.** Hoy la cuenta nace dentro de la matrícula. Pasa a ser al revés: el alumno crea su cuenta (una vez, con DNI) y después se matricula en los cursos que quiera. La matrícula deja de pedir datos.

Flujos:
1. **Crear cuenta** (`app.*/registro`, junto a `/ingresar`): DNI → nombre de RENIEC (Decolecta, ya existe `identity/dni`), «No tengo DNI» → carné de extranjería + nombres y apellidos a mano, mismo aviso si RENIEC no responde; correo, celular, contraseña y aceptación. Después, **código de 6 números al correo** (reusar `server/email/` y `access-email.service`); la cuenta no puede matricularse hasta confirmarlo.
2. **Ingresar** (`login-flow.tsx`): «¿Primera vez en Avala? → Regístrate». Tras ingresar:
   - alumno sin cursos → su perfil en el Front-Office;
   - alumno con cursos → `/elegir-espacio` con «Mi aula» y «Mi perfil» (+ «Recordar mi elección»);
   - docente → `/elegir-espacio` con «Panel» y «Mi aula» como hoy. **Por ahora solo el alumno tiene sesión visible en el sitio público.**
3. **Matricularme** en `/o/[slug]/cursos/[curso]`:
   - sin sesión → `app.*/ingresar?from=<url del curso>&grupo=<id>` (con aviso del curso arriba; «Regístrate» conserva `from`). Al terminar vuelve al curso con la hoja abierta en el pago.
   - con sesión → la hoja abre **directo en el pago**: 2 pasos (Pago · Comprobante) + Listo. Arriba: «Te matriculas como … · No soy yo». El consentimiento a la organización pasa a una línea informativa.
4. **Mi perfil con sesión** (`/mi-perfil` o `/p/[usuario]` del dueño; SSR, `private, no-store`): pestañas *Mis cursos* (activos, pago en revisión, cursos sugeridos; vacío para cuentas nuevas), *Certificados* (público/privado y qué se muestra, lo de `perfil.html`) y *Mis datos* (nombre y DNI de RENIEC sin editar; correo con código, celular, titular, contraseña). «Ver como público» abre `/p/[usuario]`. Al terminar una matrícula se vuelve aquí.
5. **Nav del sitio público:** sin sesión «Ingresar» + «Pedir una demo»; con sesión de alumno, menú con avatar (Mi perfil, Mi aula, Cerrar sesión).

Trabajo técnico:
- **Sesión en Astro:** cookie de Better Auth en el dominio padre (`.avala.pe`; en local, ambos en `localhost`). Las páginas cacheadas no la leen: el menú de cuenta y la caja de matrícula son islas que preguntan a un endpoint propio de Astro (`/api/me`), que reenvía la cookie a `GET /api/v1/me` del lado del servidor (se mantiene «el navegador nunca llama a la API»). `/api/v1/me` devuelve solo lo necesario: nombre, iniciales, si es alumno, número de cursos, `no-store`.
- **Servicio de matrícula:** `createEnrollment` toma al alumno de la sesión (no del formulario); se retiran del checkout los campos DNI/nombre/celular/correo y la consulta de DNI se va al registro. Test: no se puede matricular sin sesión ni con correo sin confirmar; una matrícula por grupo y alumno.
- **Registro:** modelo de usuario con DNI o carné, nombre según RENIEC y `emailVerified`; código con vencimiento e intentos limitados (`server/rate-limit.ts`). Migración para las matrículas antiguas: sus datos ya están en `User`.
- **Redirecciones:** `from` solo acepta URLs del propio sitio (evitar redirección abierta).
- `/m/[token]` sigue existiendo para quien tenga el enlace del correo, pero el seguimiento normal pasa a *Mis cursos*.

Cierre: los flujos de `cuenta.html` funcionando de punta a punta en local (crear → código → perfil; curso sin sesión → ingresar → pago → comprobante → perfil; curso con sesión → pago), tests del servicio, revisión a 1440 y 390 px, `check:styles` limpio.

**Avance (8 dic 2026).** Hecho y probado de punta a punta en local (Playwright, 1440 y 390 px):
- Registro en `app.*/registrate` (`registration.service.ts`): DNI con RENIEC o carné con nombre a mano; los datos esperan en `verifications` (contraseña ya cifrada) hasta confirmar el código de 6 números (15 min, 5 intentos, reenvío cada 45 s). Nada se escribe en `users` antes de probar el correo. Un documento, una cuenta. `users.phone` nuevo (migración `20261208120000_cuenta_primero`).
- Después de ingresar: alumno sin cursos → `/mi-perfil`; alumno con cursos → elegir entre sus aulas y «Mi perfil»; docente igual que antes. `from` validado con `lib/safe-return.ts`. Aviso del curso arriba de Ingresar y Regístrate (`return-context.tsx`).
- API: `GET /api/v1/me`, `POST /api/v1/me/enrollments`, `GET /api/v1/me/profile` (clave de servicio + cookie). Se retiraron `POST /public/enrollments` y `POST /public/identity/dni`. `requestEnrollmentForUser` exige correo confirmado.
- Front-Office: `/api/me` y `/api/salir` (mismo origen), menú de cuenta en el nav, hoja de matrícula sin formulario (sin sesión → Ingresar y vuelve con `?matricula=`; con sesión → Pago · Comprobante · Listo) y `/mi-perfil` (SSR, `private, no-store`).

Pendiente de esta fase: editar celular/correo/contraseña desde *Mis datos* (hoy enlaza a `/aula/perfil`, que no edita el celular); interruptores de certificados dentro de *Mi perfil* (hoy enlaza a `/cuenta/perfil-publico`); «Recordar mi elección» no guarda la opción «Mi perfil»; en producción, `AUTH_COOKIE_DOMAIN=.avala.pe`.

### Fase 7 · Desarrollo nuevo en el Back-Office
Ya sobre la base limpia: aula estudiante y docente desde los diseños de Figma, panel de organización, y admin FoxCode al final.

---

## 5. Al renombrar `certifox` → `avala`

- Nombres de paquetes, `<title>`, metadatos y textos: búsqueda de `certifox` / `Certifox` (yo).
- `.env`: nombre de la base en `DATABASE_URL`, `R2_BUCKET="certifox-media"`, `NEXT_PUBLIC_MEDIA_URL`. **Renombrar el bucket o la base es un cambio de infraestructura: lo decides tú**; el código puede seguir apuntando al nombre viejo mientras tanto.
- La memoria de Claude Code está ligada a la ruta de la carpeta: al renombrar, una sesión nueva en `avala/` empieza sin memoria. Te paso el comando para moverla cuando lo hagas.

---

## 6. Decisiones abiertas

1. **Monorepo** (recomendado) o dos repos separados.
2. ~~Dónde se despliega~~ **Decidido (8 dic): Vercel ambos.** Un repo, dos proyectos de Vercel con *Root Directory* `apps/front-office` y `apps/back-office`; adaptador `@astrojs/vercel`; «Skip unaffected projects» activado; `prisma generate` en el build del Back-Office; variables de entorno por proyecto.
3. **Dominio definitivo** (para cookies `.dominio` y CORS de `/api/v1/me`).
4. **Admin FoxCode**: ¿dentro del Back-Office desde el MVP o después?
