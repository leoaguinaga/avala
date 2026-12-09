# Certifox — Brief de diseño en Figma

> 22 nov 2026 · Este brief es para la sesión que diseña en Figma. El contexto de negocio y técnico completo está en [`plan-lanzamiento.md`](./plan-lanzamiento.md).
> **No se toca código en esta etapa.** Se entrega un archivo de Figma revisado y aprobado; la implementación viene después.

## 1. Qué es el producto

Una plataforma B2B2C donde **organizaciones** (instructores independientes, certificadoras técnicas e institutos) publican cursos grabados. Sus alumnos estudian, rinden evaluaciones y reciben un **certificado verificable** con código, QR y una página pública de verificación. Reemplaza el uso de Drive, WhatsApp y Excel.

Tenemos 3 clientes reales: uno grande, uno mediano y uno pequeño. El usuario final es peruano y estudia sobre todo desde el **celular**. Los cursos son técnicos, por ejemplo: seguridad en trabajos de altura, primeros auxilios, Excel para contadores o SSOMA.

## 2. Cambios respecto al diseño actual

- **Hay organizaciones.** Cada organización tiene logo y color propios, que aparecen en su página de cursos, en el encabezado del aula y en el certificado. La plataforma es una base neutra que no debe competir con la marca del cliente.
- **Roles por organización:** dueño, admin, docente y alumno. Una misma persona puede ser alumno en dos organizaciones.
- **Docente y organización son ámbitos distintos.** El docente gestiona solo los cursos y grupos que tiene asignados (contenido, sesiones, calificar). La organización (dueño o admin) gestiona todos los cursos, asigna docentes, matrículas, pagos, certificados, marca y equipo. Un dueño que también enseña usa la misma cuenta y ve ambas secciones.
- **Video propio en HLS**, con progreso real. Ya no se usa iframe de YouTube.
- **Evaluación completa:** quizzes autocalificados, examen final con intentos y nota mínima (escala 0–20), y tareas con texto, enlace o archivo.
- **Operación por lote:** importar alumnos por CSV, confirmar pagos en grupo e invitar por correo.
- El pago sigue siendo **manual** (Yape, Plin o transferencia, con aviso por WhatsApp) y lo confirma solo la organización (dueño o admin). Emitir y revocar certificados también es solo de la organización.

`docs/design.md` sigue valiendo para las **reglas de comportamiento**: estados explícitos con texto, cambios sensibles con confirmación y auditoría, densidad según la tarea y WCAG AA. Su **identidad visual** (Manrope, naranja Fox y navy) queda reemplazada por la que salga del paso 1.

## 3. Orden de trabajo y páginas del archivo

Cada paso se revisa con el usuario antes de pasar al siguiente.

| Página de Figma | Contenido | Para revisar |
| --- | --- | --- |
| **00 · Portada** | Nombre provisional, estado y enlaces | — |
| **01 · Marca** | Candidatos de nombre (Avala, Constata, Lauro, Sello, FoxAula/Certifox) aplicados en contexto; 3 direcciones (A Tinta y lacre, B Pizarra y tiza, C Cobalto y señal); bocetos de símbolo; muestra de la marca junto al logo de un cliente ficticio | **Elegir nombre, paleta y símbolo** |
| **02 · Fundamentos** | Variables de Figma: color con modo claro y oscuro, semánticos (éxito, pendiente, información, riesgo), escala tipográfica, espaciado de 4/8, radios y elevación. Además, un slot de marca de la organización (logo y color de acento) | Tokens |
| **03 · Componentes** | Botones, inputs, badges de estado, barra de progreso con significado, tarjeta de curso, ítem de lección (actual, completada, bloqueada), reproductor, pregunta de quiz, tabla operativa, drawer, modal de confirmación sensible, toast, estados vacíos | Biblioteca |
| **04 · Flujos** | Diagramas de: matrícula y pago manual; primer ingreso por invitación; aula → evaluación → certificado; docente: crear curso, importar alumnos, confirmar pagos, calificar y emitir | Flujos |
| **05 · Aula** | Mobile (375) primero y luego desktop (1440): inicio "Mi aprendizaje", curso con lección en curso, lista de módulos (drawer en mobile), recursos, quiz, examen final (intentos y resultado), entrega de tarea, "te falta X para certificarte", certificado obtenido, Mis certificados | Prioridad 1 |
| **06 · Acceso** | Invitación por correo, crear contraseña, login, recuperación, selector de organización si la persona pertenece a varias | |
| **07 · Panel docente** | Desktop primero, con dos variantes de barra lateral: **docente** (pendientes propios, sus cursos, constructor de curso, alumnos de sus grupos, calificar) y **dueño/admin**, que suma la sección Organización (todos los cursos y asignación de docentes, importar CSV, matrículas por lote, confirmar pagos, emitir y revocar certificados, configuración: marca, equipo y datos de pago) | Prioridad 2 |
| **08 · Matrícula** | Detalle del curso en la página de la organización, solicitud, instrucciones de pago, estado pendiente y acceso habilitado | |
| **09 · Público** | Landing principal (B2B, para organizaciones, con CTA de demo), página de la organización con su catálogo, verificación de certificado (válido, revocado, no encontrado) y diseño del PDF del certificado con el slot de la organización | Prioridad 3 |

## 4. Reglas de diseño

- **Aula: mobile first.** El video y la siguiente acción son lo primero. La lista de módulos va en drawer, nunca como columna apretada.
- **Panel: desktop first**, con adaptación segura en mobile.
- **Cada pantalla tiene su estado vacío, de carga, de error y de éxito.** Los estados del negocio (Pendiente de confirmación, Pago confirmado, Aprobado, Observado, Válido, Revocado) siempre llevan texto, nunca solo color.
- **Contenido real** en español peruano: nombres, cursos técnicos, notas sobre 20, soles, DNI enmascarado y códigos de certificado. Nada de lorem ipsum.
- **La marca de la organización** se ve en cada pantalla de alumno y en el certificado. Hay que probar las pantallas clave con 2 logos y colores de cliente distintos para comprobar que la base neutra funciona.
- **Evitar el look genérico de IA:** degradados morados, crema con terracota, todo centrado o el mismo radio y sombra en todas las tarjetas.
- **Usar variables y componentes de Figma** para que después el paso a código sea directo (Tailwind y shadcn en `front-office`).

## 5. Referencias en el repo

- `docs/propuesta-lanzamiento.html`: direcciones de marca con muestras de color y fuentes.
- `docs/design.md`: reglas de comportamiento y estados.
- `docs/product.md`: roles, reglas de negocio y estados de matrícula y certificado.
- `front-office/app/` y `front-office/features/`: pantallas actuales. Sirven como inventario de funciones, **no como referencia visual**.
- `front-office/prisma/schema.prisma`: modelo actual, que todavía no tiene organizaciones.

## 6. Entregable

Un archivo de Figma con las páginas 00–09 aprobadas, y en `docs/plan-lanzamiento.md` el registro de las decisiones de marca (nombre, paleta y símbolo) con fecha.
