# Avala — normas del repositorio

## Skeleton 1:1 en toda página con datos de base de datos

Toda página (o sección) que espere una consulta a base de datos responde **al instante** con un skeleton
**idéntico** a la página resuelta. No vale un skeleton "parecido": tiene que ser exacto.

### Qué significa "1:1"

- **Mismo árbol de layout**: mismos contenedores, grids, columnas, paddings, gaps, bordes y radios.
  El skeleton reutiliza los mismos componentes de layout que la página real (no un layout aparte copiado a mano).
- **Cero saltos** al llegar los datos: cada bloque mide lo mismo (alto de línea, tamaño de imagen/avatar,
  alto de fila, alto de card). CLS = 0 al reemplazar el skeleton.
- **Lo estático va real, no en gris**: títulos de página, encabezados de tabla, tabs, botones y textos fijos
  se renderizan tal cual; solo lo que viene de la BD es placeholder.
- **Listas y tablas**: el mismo número de filas/cards que se muestra normalmente (tamaño de página o
  cantidad típica), con las mismas columnas.
- **Texto variable**: barra con el alto del `line-height` real y un ancho aproximado al contenido esperado;
  párrafos con el mismo número de líneas.
- **Responsive**: el skeleton cumple el 1:1 en todos los breakpoints, no solo en desktop.

### Cómo se implementa

- **Back office (Next.js, SSR con streaming)**: cada carpeta de ruta tiene un `loading.tsx` que
  devuelve `<RouteLoading level="root" | "frame" | "course" />`, según qué layouts quedan encima:
  `root` (ninguno: se dibuja el marco con la barra lateral en hueso), `frame` (marco del aula o del
  panel ya en pantalla) o `course` (cabecera del curso ya en pantalla). `components/route-skeleton.tsx`
  elige el skeleton por la ruta de destino. Al agregar una página con datos:
  1. su skeleton va en el `skeletons.tsx` de su feature (`features/aula`, `features/teacher-panel`,
     `features/access`), armado con las mismas piezas que la página;
  2. se registra en `components/route-skeleton.tsx`;
  3. su carpeta lleva el `loading.tsx` con el nivel que le toca.
     Cuando solo una parte depende de la BD, la página sale sin esperar y esa parte va en
     `<Suspense fallback={<XSkeleton />}>` (ej.: el aviso del curso en Ingresar). La consulta vive
     dentro del límite de Suspense, nunca antes.
- Lo que el marco ya sabe (títulos de los cursos, `canEdit`) llega a los skeletons por
  `components/known-courses.tsx`: así, al navegar, el título del curso sale real y envuelve igual.
- **Front office (Astro)**: la página no consulta nada; el contenido con datos va en una server island
  y el skeleton en `slot="fallback"`. El patrón es:
  1. `Foo.astro` (o `Foo.tsx`) recibe `data | null`: con `null` es su propio skeleton, con huesos de
     `components/skeleton/` (`Bone`, `Lines`, `TextShape`, `BadgeBone`, `bones.tsx`) donde va el dato.
     Así el skeleton es el mismo árbol, no una copia.
  2. `FooIsland.astro` consulta, fija título y `noindex` con `site/IslandMeta.astro` y dibuja
     `<Foo data={…} />`; si el dato no existe, `site/NotFound.astro` (la isla no cambia el estado HTTP
     ni redirige: para eso, un script en línea).
  3. La página: `<FooIsland server:defer …><Foo slot="fallback" data={null} /></FooIsland>`.
     Los `<script>` que tocan contenido de una isla esperan a que llegue: `onIsland` o `eachElement`
     de `lib/island.ts`.
- El skeleton vive junto al componente real (en el mismo componente o en el mismo archivo) y se cambia
  en el mismo commit.

### Cómo se verifica

Antes de dar por terminada una página: captura del skeleton y de la página resuelta al mismo viewport
(mobile y desktop), superpuestas; los bloques deben coincidir. Una página nueva o modificada sin su
skeleton 1:1 no está terminada.
