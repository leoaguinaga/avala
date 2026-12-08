# Certifox — Sistema de diseño

## 1. Dirección y objetivo

Certifox es una plataforma B2B2C para cursos certificados. Su interfaz debe unir la confianza sobria de una credencial académica con la velocidad de una herramienta operativa. Nunca debe parecer una carpeta de Drive ni un ERP pesado.

La dirección aprobada es **SaaS operacional moderno con acabado editorial**: cuadrículas precisas, superficies luminosas azuladas, tipografía Manrope y un acento naranja usado deliberadamente para el progreso y las acciones de negocio. La experiencia pública es más cálida y explicativa; las experiencias de estudiante, instructor y Foxcode son más densas y escaneables.

El nombre Certifox puede cambiar. Los tokens y componentes deben permitir reemplazar marca, logotipo y copy sin rediseñar la arquitectura de interfaz.

## 2. Principios de producto

1. **La siguiente acción debe ser evidente.** El estudiante ve qué lección sigue y qué requisito falta; el instructor ve pagos, entregas y aprobaciones pendientes.
2. **La confianza se demuestra.** Un certificado comunica emisor, curso, fecha, código, estado y enlace de verificación; el QR es complementario, nunca el único acceso.
3. **Estados explícitos, no supuestos.** “Pago confirmado”, “curso aprobado” y “certificado emitido” son eventos distintos y tienen etiquetas distintas.
4. **Densidad por intención.** Las vistas operativas privilegian tabla, filtro y acción contextual; las vistas de aprendizaje priorizan video, lectura y continuidad.
5. **Los cambios sensibles dejan huella.** Confirmar pago, modificar notas, emitir/revocar certificados o suspender una organización muestran contexto, piden confirmación y quedan auditados.
6. **Responsive según el trabajo.** El aula es prioritaria en móvil; las operaciones administrativas son desktop-first, con adaptación segura de tablas y acciones.

## 3. Arquitectura de experiencia

| Área | Rutas orientativas | Navegación y prioridad |
| --- | --- | --- |
| Pública | `/`, `/cursos`, `/cursos/[slug]`, `/verificar/[codigo]` | Header horizontal, contenido y confianza antes de conversión, footer. |
| Estudiante | `/mi-aprendizaje`, `/aula/[curso]`, `/mis-certificados`, `/perfil` | Barra lateral en escritorio; drawer o acordeón de módulos en móvil. |
| Docente | `/gestion`, `/gestion/cursos`, `/gestion/matriculas`, `/gestion/evaluaciones`, `/gestion/certificados` | Sidebar persistente, filtros persistentes, acciones contextualizadas. |
| Foxcode | `admin.certifox.*` | Sidebar independiente, mayor densidad, acciones peligrosas separadas y control de permisos. |

## 4. Fundamentos visuales

### Color

El canvas principal es un azul muy pálido, no un gris neutro. Las cards son blancas y se separan con borde, no con sombras constantes. El navy concentra autoridad; Fox Orange concentra avance, publicación y conversión.

| Token / uso | Valor | Aplicación |
| --- | --- | --- |
| `background` | `#F8F9FF` | Canvas general de aplicación. |
| `surface-container-low` | `#EFF4FF` | Agrupaciones suaves, filtros y secundarios. |
| `card` / `surface-container-lowest` | `#FFFFFF` | Tarjetas, formularios, tablas y modales. |
| `foreground` | `#0D1C2F` | Texto de alto contraste. |
| `muted-foreground` | `#45474C` | Labels y texto secundario. |
| `primary` | `#151B2A` | Navegación de autoridad y acciones definitivas. |
| Fox Orange | `#FD761A` | CTA de negocio, progreso activo y publicación. |
| `accent` | `#FFF7ED` | Fondo cálido de la experiencia pública y certificados. |
| `border` | `#C6C6CC` | Control, card y separación estructural. |
| `ring` | `#2563EB` | Focus accesible. |

Los colores semánticos se aplican siempre con texto, no solo color:

| Estado | Fondo | Texto / borde | Ejemplos |
| --- | --- | --- | --- |
| Éxito | `#D1FAE5` | `#065F46` / `#059669` | Pago confirmado, válido, aprobado. |
| Pendiente | `#FEF3C7` | `#92400E` / `#D97706` | Pendiente de confirmación, espera. |
| Información | `#DBEAFE` | `#1E40AF` / `#2563EB` | Activo, en revisión, procesando. |
| Riesgo | `#FEE2E2` | `#991B1B` / `#DC2626` | Revocado, suspendido, observado. |

Dark mode conserva jerarquía: canvas `#0D1C2F`, superficie `#151B2A`, texto `#EBF1FF`, borde `#45474C` y primario claro `#DCE2F6`. No se invierten a ciegas los colores semánticos: se usan pares contrastados para cada estado.

### Tipografía

**Manrope** es la familia única. Es editorial en títulos y muy legible en operaciones. Se usa Inter únicamente como fallback de sistema si Manrope no está disponible.

| Estilo | Tamaño / línea | Peso | Uso |
| --- | --- | --- | --- |
| Display | 48 / 56px; 32 / 40px móvil | 800 | Hero y páginas de certificación. |
| Headline XL | 36 / 44px; 26 / 34px móvil | 700 | Títulos de vista pública. |
| Headline LG | 24 / 32px | 700 | Títulos de sección. |
| Headline MD | 20 / 28px | 600 | Encabezado de módulo o card. |
| Body LG | 16 / 26px | 400 | Lectura editorial y detalle de curso. |
| Body MD | 14 / 22px | 400 | Formularios, interfaz y tablas. |
| Body SM | 13 / 18px | 400 | Datos densos y ayuda contextual. |
| Label | 12–14px | 600 | Controles, estado y metadatos. |

Los números de métricas, importes, fechas y códigos usan `font-variant-numeric: tabular-nums`. Los encabezados tabulares pueden usar mayúsculas pequeñas de 11px/700 con tracking `0.05em`, sin convertir el resto de la interfaz en mayúsculas.

### Forma, espacio y elevación

- Grilla de 4/8px. Margen lateral: 32px desktop y 16px móvil.
- Radio: 4px en microcontroles, 6px en inputs/botones/pestañas, 8px en cards, 12px en modal y drawer. Las píldoras se reservan para badges y contadores.
- Aplicaciones de gestión: sidebar de 260px colapsable a 72px, canvas hasta 1600px, padding de 32px y grilla de 12 columnas.
- Contenido público y certificado: hasta 1280px general y 840px para lectura/documento.
- Nivel base: canvas plano. Nivel de contenido: `#FFF` + borde `#E2E8F0`, sin sombra en reposo. Menús: sombra `0 10px 15px -3px rgb(15 23 42 / 8%)`. Modales y drawers: `0 20px 25px -5px rgb(15 23 42 / 12%)` y backdrop navy al 50%.

## 5. Componentes y patrones

### Acciones y campos

- **Primaria:** navy, texto blanco, para guardar cambios, confirmar una acción o emitir certificado.
- **Acción de negocio:** orange, para publicar curso, solicitar matrícula o continuar un flujo de avance. No se usa en todas las acciones para preservar su peso.
- **Secundaria:** superficie blanca, borde `#CBD5E1`, texto navy; para cancelar, volver o explorar.
- **Destructiva:** superficie blanca, texto/borde rojo; el modal contiene motivo, consecuencia, responsable y confirmación.
- **Input:** 40px de alto, radio 6px, padding horizontal 12px. Focus con borde azul y anillo `0 0 0 3px rgb(37 99 235 / 15%)`. Los errores llevan mensaje textual específico debajo del campo.

### Badges y progreso

Los badges miden 24px de alto, tienen padding 2px 8px, borde de 1px y texto de 12px/600. Siempre incluyen texto (“Pago confirmado”, “En revisión”, “Revocado”), y un icono solo si aporta reconocimiento rápido.

La barra de progreso muestra porcentaje y un significado: “6 de 8 lecciones”, “Tarea pendiente” o “Requisito de examen”. Nunca se usa un anillo decorativo en lugar de esa información.

### Tablas y listas operativas

- Cabecera: 40px, fondo `#F8FAFC`, label de 11px/700, borde inferior `#CBD5E1`.
- Fila estándar: 48px; auditoría masiva: 38px. Hover `#F8FAFC`.
- Texto e identificadores a la izquierda; fecha/estado al centro; importes a la derecha con cifras tabulares.
- Los filtros quedan visibles en listas extensas. En móvil, se usan fichas apiladas o scroll horizontal con nombre y estado prioritarios.

### Cards, diálogos y certificados

Las cards de curso y credencial dividen cabecera, cuerpo y pie con reglas `#F1F5F9`. No se anidan cards para crear estructura.

Un drawer de edición mide 480px por defecto y mantiene pie fijo con cancelar y confirmar. Los modales para cambios sensibles explican el impacto antes de habilitar la confirmación.

El certificado digital usa una superficie crema `#FFFDF9`, filete doble ultrafino y sombra `0 12px 32px rgb(11 18 32 / 8%)`. Presenta el código y URL de verificación junto al QR. La página de verificación muestra únicamente datos personales mínimos y el estado actual.

## 6. Reglas por frente

### Pública y matrícula

- Dar prioridad al curso, temario, instructor, duración, precio, requisitos y certificado antes de pedir la matrícula.
- Explicar con claridad: “El acceso se habilita cuando el instructor confirma el pago”. El MVP no procesa pagos ni recibe comprobantes.
- La verificación es pública, rápida y sin registro; no promete validez oficial cuando la organización no posee acreditación.

### Aula del estudiante

- Video y lección actual son la prioridad visual.
- Diferenciar lección actual, completada y bloqueada por pago o prerrequisito.
- Mostrar progreso, nota mínima, tareas pendientes, examen final y CTA “Continuar” o “Siguiente lección”.
- En móvil, la lista de módulos se vuelve drawer o acordeón, no una columna comprimida.

### Back office docente

- Usar pestañas de curso: Información, Contenido, Evaluaciones, Alumnos y Certificado.
- “Confirmar pago” es directa, pero abre confirmación con fecha, responsable y registro de auditoría.
- Acciones masivas solo cuando aporten valor y siempre con confirmación y resumen de impacto.

### Administración Foxcode

- Antes de suspender una organización, revocar un certificado o cambiar permisos, mostrar organización, persona afectada, motivo, responsable y fecha.
- No se implementa suplantación de identidad durante el MVP.

## 7. Estados, accesibilidad y tono

Estados de matrícula: Pendiente de confirmación, Pago confirmado, Activa, Finalizada, Desaprobada y Retirada. Estados de tarea: Pendiente, Enviada, En revisión, Aprobada y Observada. Estados de certificado: Válido, Vencido y Revocado.

El sistema cumple WCAG AA: contraste mínimo, foco visible, navegación por teclado, labels reales, errores accionables y estados de carga/vacío/error/éxito. La selección de texto, scrollbar, caret y focus ring también usan el sistema de tokens.

El contenido se escribe en español peruano neutro, profesional y directo. Se usan verbos de acción: “Continuar”, “Enviar tarea”, “Revisar”, “Emitir certificado”. No se reemplaza una decisión de negocio por una etiqueta ambigua como “Completado”.

## 8. Implementación de tokens

Los dos frontends exponen el mismo contrato semántico en `app/globals.css`: tokens shadcn/Tailwind (`background`, `foreground`, `primary`, `secondary`, `muted`, `accent`, `destructive`, `sidebar`, `chart`) y los semánticos `success`, `warning`, `info` y `danger`, cada uno con `foreground` y `subtle`.

Los componentes deben consumir tokens semánticos y no valores hex aislados. Un color de marca o estado nuevo se agrega primero a este contrato y a esta guía, y luego se aplica en los componentes.
