# Avala · Modelo del aula (v1)

> Estado: **idea aterrizada** · 6 dic 2026. Siguiente paso: mockups en Figma (archivo `0PyiPkJIb10pFSET6gpJ0M`), después desarrollo.
> Referencia de modelo (no de diseño): UTP+class, con pestañas de contenido por semana, enlaces externos y salas de Zoom con fecha.

## 1. Idea en una línea

El docente ya tiene sus videos en YouTube, sus materiales en Drive y sus clases en Zoom. Avala no los reemplaza: **los ordena por bloques con fechas, matricula y cobra al grupo, evalúa sobre 20 y certifica.**

## 2. Decisiones

| Tema | Decisión |
| --- | --- |
| Video | **Avala no aloja ni transmite video.** Todo recurso es un enlace externo (YouTube, Vimeo, Drive, Docs, PDF, Zoom/Meet/Teams). Si el proveedor lo permite, el recurso se incrusta en el aula. |
| Contenido obligatorio | Ningún recurso es obligatorio. Un curso puede tener solo clases en vivo y evaluación. |
| Curso y grupo | El **curso** es la plantilla: descripción, bloques, recursos y evaluación. El **grupo** es una edición con fechas, alumnos, sesiones en vivo y notas propias (equivale a la "Sección 21940" de UTP). La matrícula es a un grupo. |
| Bloques | Son genéricos y llevan el nombre que elige el docente ("Semana", "Unidad" o "Módulo"). Cada bloque tiene un rango de fechas dentro del grupo y se habilita por fecha o manualmente. |
| Clases en vivo | Son sesiones con fecha y hora dentro de un bloque, con su enlace de Zoom o Meet y un estado (próxima, en vivo o pasada). La grabación se agrega después como un recurso más del bloque. |
| Certificado | Se obtiene con **nota mínima más tareas obligatorias**. Marcar un recurso como "revisado" solo le sirve de guía al alumno y no cuenta para certificar. |
| Landing | Habla primero al instructor o la institución con la historia **"del WhatsApp y Drive al aula"**. El certificado verificable es el cierre, no el gancho. |

## 3. Conceptos

```
Organización
└── Curso (plantilla)
    ├── Bloque 1..n  (nombre: Semana | Unidad | Módulo)
    │   └── Recurso  (Video | Material | Enlace)   → URL externa
    └── Evaluación   (examen, tareas obligatorias, nota mínima /20)

Grupo (edición del curso)
├── fechas de inicio y fin, docente, cupos, precio
├── calendario de bloques (rango de fechas por bloque)
├── sesiones en vivo (fecha, hora, enlace y bloque)
└── matrículas → alumnos, pagos, entregas y notas
```

## 4. Vistas por diseñar en Figma

**Alumno (aula de un grupo)**, con pestañas inspiradas en UTP pero reducidas al mínimo:
1. **Contenido**: bloques con fechas. El bloque actual se resalta y los futuros aparecen bloqueados con su fecha de apertura. Cada recurso muestra tipo, proveedor y su marca de "revisado".
2. **En vivo**: próximas y pasadas, con el botón "Unirse" activo solo durante la ventana de la clase.
3. **Evaluaciones y tareas**: fechas límite, estado y nota sobre 20.
4. **Notas**: el detalle y el requisito para certificar ("te falta: tarea 2").

**Docente**
1. Constructor del curso: bloques y recursos, pegando un enlace del que se detecta el tipo.
2. Gestión de grupos: crear una edición, asignar fechas a los bloques y programar sesiones en vivo.

**Landing pública**
1. Hero con "del WhatsApp y Drive al aula" y una demo del aula con bloques y enlaces.
2. Una sección que muestre que se pega el enlace y Avala lo ordena (YouTube, Drive, Zoom).
3. El recorrido: matrícula y cobro, aula por bloques, evaluación sobre 20 y certificado verificable.
4. Para quién: instructores independientes, certificadoras e institutos.
5. Preguntas frecuentes, empezando por "¿Tengo que subir mis videos?" (respuesta: no).

## 5. Fuera de este alcance

Alojamiento o streaming de video, analítica de visualización, foros, chat, anuncios, integración con la API de Zoom (los enlaces se pegan a mano) y asistencia automática.

## 6. Impacto en datos (para después del Figma)

- `Lesson` pasa a ser un recurso con `kind`, `url`, `description` y `startsAt`. Ya existe en código, pero falta aplicar la migración `20261206120000_recursos_por_enlace`.
- Pendiente: el modelo `CourseGroup` (edición) con `Enrollment.groupId`, el rango de fechas por bloque y el grupo (`ModuleSchedule`), y el modelo `LiveSession` por grupo, que reemplazaría al recurso `LIVE` y a `Course.liveSessionUrl`. Antes de migrar hay que decidir cómo pasar las matrículas actuales a un grupo por defecto.
