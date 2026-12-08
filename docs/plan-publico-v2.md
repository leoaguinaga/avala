# Avala · Páginas públicas v2: plan de implementación

> Estado: **diseño aprobado** · 22 nov 2026 · lo implementa Antigravity.
> Figma: https://www.figma.com/design/0PyiPkJIb10pFSET6gpJ0M, página **«10 · Público v2»** (id `63:2`). Reemplaza la página 09.
> Código: monolito Next.js 16 en `front-office/` (App Router, Server Actions, Prisma, Better Auth, shadcn/ui, Tailwind).

## 0. Reglas para quien implementa

1. **Figma es la fuente de verdad visual.** Antes de cada pantalla, abrir su frame (ids en §7) y leer espaciados y tipografía desde ahí. No inventar estilos.
2. **Tokens, no hex.** Todos los colores salen de las variables CSS de shadcn (`--background`, `--card`, `--muted`, `--primary`, `--border`, `--success`…), que ya tienen los mismos nombres que las variables de Figma. La organización aporta solo `--org-accent` (cuadrado de marca, franja del certificado y marco del PDF). **Nunca** se usa en botones ni en estados.
3. **Una sola acción principal por pantalla**, en carbón (`bg-primary`).
4. **Patrón Grupo**: contenedor `bg-muted rounded-2xl border p-1.5 pt-0` con una cabecera (marca de la org, título y detalle) y una lista interior `bg-card rounded-xl border divide-y`. Va en el catálogo, la verificación, el perfil y los ajustes.
5. **Tipografía**: Geist y Geist Mono. Los títulos grandes van en Light con tracking negativo (Display −2,5 %, H1 −1,5 %); los códigos, precios y URLs van en Mono.
6. **Navegación pública traslúcida**: `bg-background/85 backdrop-blur-xl`, borde inferior de 1 px y fija arriba. Respetar `prefers-reduced-transparency`, que la vuelve sólida.
7. **Ni publicaciones, ni seguidores, ni likes, ni mensajes.** El perfil es una vitrina de pruebas verificables, no una red social.
8. Copias en español del Perú, tal cual el Figma.

## 1. Rutas

| Ruta | Pantalla | Render | Indexable |
| --- | --- | --- | --- |
| `/` | Landing para organizaciones (L2) | Estática (ISR 1 h) | Sí |
| `/o/[slug]` | Página de la organización + catálogo (O3, O3m) | ISR 5 min y revalidar al publicar un curso | Sí |
| `/o/[slug]/cursos/[curso]` | Detalle del curso (ya aprobado en 08, R1/RD1) | ISR | Sí |
| `/v/[codigo]` | Verificación del certificado (V5; estados de 09: V2 revocado, V3 no encontrado) | Dinámica, `no-store` | **No** (`noindex`) |
| `/v/[codigo]/pdf` | PDF del certificado (C3) | Route handler y caché en R2 | No |
| `/p/[usuario]` | Perfil público de certificaciones (P1, P1m) | Dinámica con caché de 60 s | Según el ajuste del dueño (§5) |
| `/cuenta/perfil-publico` | Ajustes del perfil, dentro del aula (P2) | Privada | No |

Las rutas viejas que existan para verificar (por ejemplo `/verify/...`) deben responder con un 301 a `/v/[codigo]`.

## 2. Modelo de datos (Prisma)

Son cambios aditivos; no se borra nada.

```prisma
model User {
  // …
  publicSlug        String?  @unique          // "rosa-quispe"; se genera del nombre y es editable 1 vez cada 30 días
  publicHeadline    String?  @db.VarChar(80)  // "Técnica en seguridad industrial"
  publicCity        String?  @db.VarChar(40)
  publicEnabled     Boolean  @default(false)  // opt-in: nadie aparece sin activarlo
  publicShowGrades  Boolean  @default(true)
  publicShowCity    Boolean  @default(true)
  publicIndexable   Boolean  @default(false)  // si es false se sirve noindex
  dniVerifiedAt     DateTime?                 // muestra «Identidad verificada con DNI»
}

model Certificate {
  // …
  code          String    @unique            // "AVL-7Q4K-2M9X"; Crockford base32, sin 0/O/1/I
  shownOnProfile Boolean  @default(true)
  expiresAt     DateTime?                    // si hay vigencia → «Vencido»
  revokedAt     DateTime?
  revokeReason  String?
  pdfKey        String?                      // objeto en R2
  hours         Int
  grade         Decimal?  @db.Decimal(4,2)   // escala 0–20
  place         String?                      // "Chiclayo"
}

model Organization {
  // …
  ruc           String?  @db.Char(11)
  tagline       String?  @db.VarChar(90)     // "Certificadora en seguridad industrial · Chiclayo"
  accentColor   String                       // ya existe (fase B)
  signers       OrgSigner[]
}

model OrgSigner {          // firmas del certificado (gerente o docente)
  id        String @id @default(cuid())
  orgId     String
  name      String
  role      String         // "Gerente general"
  signatureKey String?     // PNG en R2
  order     Int
}
```

**Estado del certificado** (se deriva, no se guarda): `revokedAt` → *Revocado*; si no, `expiresAt < now` → *Vencido*; si no → *Válido*. El badge usa el tono Éxito para Válido, Neutro para Vencido y Peligro para Revocado.

## 3. Pantallas y criterios de aceptación

### F1 · Landing (L2 `63:7`)
Secciones en orden: navegación, hero con el mock del teléfono verificando, fila de confianza, bento 2×2 (cobros, evaluación, video, marca), banda «Verifica un certificado» con campo de código, adelanto del perfil público, CTA sin precio, FAQ y footer.
- [ ] El campo de la banda acepta el código con o sin guiones y en minúsculas, y navega a `/v/[codigo]`.
- [ ] El mock del hero se arma con HTML y tokens, no con una imagen, para que siga funcionando en modo oscuro.
- [ ] La FAQ usa `Accordion` de shadcn y sale en JSON-LD `FAQPage`.
- [ ] LCP < 2 s en 4G. No carga video ni fuentes externas fuera de Geist.
- [ ] Los logos de la fila de confianza solo se muestran con permiso del cliente; mientras tanto se usan los nombres en texto.

### F2 · Página de la organización (O3 `64:98`, O3m `64:283`)
- [ ] Muestra la identidad (logo de 88 px, nombre, tagline) y 3 cifras: cursos activos, certificados emitidos y años emitiendo. Si una cifra es menor que 10, no se muestra.
- [ ] Los chips de categoría filtran del lado del cliente; la búsqueda filtra por título y queda reflejada en `?q=`.
- [ ] Cada fila tiene miniatura, título con badge («Nuevo» o «Últimos cupos»), meta (horas, modalidad), «Certificado verificable» y precio en Mono (`S/ 180`). Toda la fila es el enlace.
- [ ] En mobile, los chips hacen scroll horizontal con máscara en los bordes y no hay tabla.
- [ ] Hay estado vacío cuando el filtro no da resultados (componente «Estado vacío»).

### F3 · Certificado PDF (C3 Altura `65:201`, ICN `65:260`)
- [ ] A4 horizontal, generado en el servidor con **`@react-pdf/renderer`** en el worker (pg-boss), guardado en R2 (`certificates/{code}.pdf`) y servido con un enlace firmado. Se regenera solo si cambian los datos o se revoca.
- [ ] Lleva la franja superior con `accentColor`, una sola línea de microtexto de seguridad (nombre + código repetido a 5 pt), un membrete con logo, razón social, RUC y Nº, el nombre a 64 pt en Geist Light, la tira de 4 datos (Horas, Nota, Emitido, Lugar), dos firmas (`OrgSigner` por `order`) y un panel con el QR y «Emitido y custodiado por Avala».
- [ ] El QR apunta a `https://avala.pe/v/{code}` y se genera con `qrcode` como SVG (nada de PNG pixelado).
- [ ] Las fuentes van embebidas (TTF de Geist) y el PDF pesa menos de 300 KB.
- [ ] Si el certificado está revocado, el PDF lleva una marca de agua «REVOCADO» y la verificación lo dice.
- [ ] Sale bien con las 3 marcas (Avala, Altura, ICN). Probar con un nombre largo: «María de los Ángeles Ñiquén Santisteban».

### F4 · Verificación (V5 `65:319`; estados V2 `61:139` y V3 `61:190` de la página 09)
- [ ] Arriba va el resultado grande: icono, «Certificado válido» y la fecha y hora de la consulta.
- [ ] El grupo del emisor muestra la marca de la org, la razón social y el RUC. Las filas son titular, curso, horas, nota (si el dueño la muestra), fecha de emisión, vigencia y código en Mono con botón de copiar.
- [ ] La miniatura del PDF lleva el botón «Descargar PDF». «Ver perfil de {nombre}» solo aparece si `publicEnabled`.
- [ ] El DNI va enmascarado: `•••• 4521`. Nunca se devuelve completo, ni en HTML ni en JSON.
- [ ] Rate limit de 30 consultas por minuto por IP. Un código inexistente da V3 sin revelar nada más.
- [ ] Se registra un evento `CertificateVerified` (fecha, país por cabecera de Cloudflare y referer), sin IP completa.

### F5 · Perfil público (P1 `66:234`, P1m `66:387`)
- [ ] Muestra el avatar con iniciales (no hay foto en v1), el nombre, el headline, la ciudad (si `publicShowCity`) y el chip «Identidad verificada con DNI» si `dniVerifiedAt`.
- [ ] Acciones: **Compartir perfil**, que usa `navigator.share` y si no hay copia el enlace con un toast, y **Descargar certificados**, un ZIP de los PDFs visibles generado en el worker.
- [ ] 3 cifras: certificados vigentes, instituciones y horas certificadas (suma de horas de los certificados visibles y vigentes).
- [ ] Los certificados van agrupados por organización (patrón Grupo), con los vigentes primero y luego los vencidos atenuados. Los revocados **no aparecen**. Cada fila lleva a `/v/[codigo]`.
- [ ] La nota solo aparece si `publicShowGrades`.
- [ ] Al pie: «Este perfil solo muestra certificados emitidos y verificados con Avala» y la URL.
- [ ] Si `publicEnabled = false` o el slug no existe, responde 404 (no hay que revelar que el usuario existe).
- [ ] En mobile la URL va en Mono en la barra y «Compartir» va como botón ancho al final.
- [ ] **Fuera de alcance:** publicaciones, comentarios, seguidores, conexiones, mensajes, «quién vio tu perfil» y recomendaciones.

### F6 · Ajustes del perfil (P2 `66:501`)
- [ ] Está en el aula, en Cuenta → «Tu perfil público».
- [ ] El grupo Visibilidad tiene los interruptores *Perfil público activo* (con la URL debajo), *Mostrar notas* y *Mostrar ciudad*. Usa `Switch` de shadcn y guarda de forma optimista con Server Action y toast.
- [ ] El grupo «Certificados en tu perfil» tiene un interruptor por certificado (`shownOnProfile`) y el contador «3 de 4».
- [ ] Más el interruptor «Permitir que aparezca en buscadores» (`publicIndexable`), apagado por defecto. En el Figma falta; va como tercera fila de Visibilidad.
- [ ] Los botones son «Copiar enlace del perfil» (principal) y «Ver como lo ven otros», que abre `/p/[slug]` en una pestaña nueva.
- [ ] Se pueden editar el headline y la ciudad desde aquí (campo + guardar). El slug se puede editar una vez cada 30 días y valida unicidad en línea.

## 4. SEO y Open Graph

- `/` y `/o/[slug]`: `title` y `description` propios; JSON-LD `Organization` (y `Course` en el detalle).
- `/v/[codigo]`: `noindex`. La imagen OG se genera con `next/og`: nombre, curso, organización y «Válido» con `accentColor`, para que el enlace se vea bien al pegarlo en WhatsApp o LinkedIn.
- `/p/[usuario]`: imagen OG con el nombre, el headline y «3 certificados verificados». Lleva `noindex` salvo que `publicIndexable` esté activo. Sin JSON-LD `Person` en v1.
- `sitemap.xml` incluye solo `/` y las orgs y cursos públicos, nunca perfiles ni verificaciones.

## 5. Privacidad (Ley 29733)

- El perfil es **opt-in**. Al activarlo se muestra un texto breve de consentimiento y se guarda la fecha.
- El DNI nunca se muestra completo. El chip de identidad solo dice que se verificó.
- Al desactivar el perfil se responde 404 al instante y se purga la caché de Cloudflare de `/p/{slug}`.
- Los certificados revocados no aparecen en el perfil. En `/v/` se muestran como revocados, con un motivo genérico salvo que la org elija mostrarlo.

## 6. Fases y orden sugerido

| Fase | Contenido | Depende de | Esfuerzo |
| --- | --- | --- | --- |
| P0 | Migración Prisma (§2), generador de `code` y backfill de los certificados existentes | Fase B (organizaciones) | 0,5 d |
| P1 | Verificación `/v/[codigo]` (F4) + OG | P0 | 1 d |
| P2 | PDF en el worker (F3) + firmas de la org en Configuración | P0, fase C (worker) | 2 d |
| P3 | Página de la organización (F2) | P0 | 1 d |
| P4 | Perfil público (F5) + ajustes (F6) | P1 | 1,5 d |
| P5 | Landing (F1) | — | 1,5 d |
| P6 | QA: 3 marcas, claro/oscuro, mobile 375, `prefers-reduced-*`, Lighthouse ≥ 95 en accesibilidad y SEO | Todo | 0,5 d |

Cada fase se cierra cuando sus casillas de §3 están marcadas y la pantalla coincide con el frame a 1440 y a 375.

## 7. Frames de Figma

| Pantalla | Frame | Id |
| --- | --- | --- |
| Landing desktop | L2 | `63:7` |
| Org + catálogo desktop / mobile | O3 / O3m | `64:98` / `64:283` |
| Certificado Altura Segura / ICN | C3 | `65:201` / `65:260` |
| Verificación válida desktop | V5 | `65:319` |
| Verificación revocado / no encontrado (de 09) | V2 / V3 | `61:139` / `61:190` |
| Perfil público desktop / mobile | P1 / P1m | `66:234` / `66:387` |
| Ajustes del perfil (mobile) | P2 | `66:501` |
| Componentes (botón, badge, marca de org, grupo…) | página 03 | `1:4` |

Pendiente de diseño (no bloquea): la landing en mobile y la verificación v2 en mobile. Mientras tanto se usan las versiones mobile de 09 con el patrón Grupo.
