# Certifox — Planificación por Fases e Iteraciones

## 1. Estructura técnica acordada

| Proyecto o servicio | Responsabilidad |
| --- | --- |
| `certifox-web` | Landing, catálogo, matrícula, aula virtual y back office docente. |
| `certifox-admin` | Operación interna, soporte y administración de Foxcode. |
| `certifox-api` | API NestJS, reglas de negocio, certificados, autenticación, archivos y base de datos. |

Se recomienda un monorepo con paquetes compartidos para UI, tipos, configuración y autenticación. Los tres servicios pueden desplegarse de forma independiente.

## 2. Enfoque de entrega

- Construir sobre casos reales de dos prospectos, no con contenido ficticio.
- Mantener el MVP limitado a cursos grabados, evaluación simple y certificación verificable.
- Validar primero que el instructor pueda operar sin Drive/Excel para lo esencial.
- Priorizar el flujo completo de un alumno antes de multiplicar módulos.

## 3. Fase 0 — Descubrimiento y definición

**Objetivo:** eliminar supuestos antes de diseñar y programar.

### Iteración 0.1: entrevista y recolección

- Obtener de cada prospecto un curso real, estructura de módulos, videos, materiales y lista de alumnos.
- Confirmar cómo cobran, qué información requieren en certificados y cómo aprueban hoy.
- Identificar mensajes repetitivos, tareas y dolores operativos.

### Iteración 0.2: especificación MVP

- Validar `product.md` y `design.md`.
- Crear historias de usuario priorizadas.
- Definir modelo de datos inicial y matriz de permisos.
- Definir criterios de emisión y revocación de certificados.

### Definition of Done

- Dos flujos reales documentados: matrícula y certificación.
- Una lista priorizada de funcionalidades `must have`, `should have`, `later`.
- Prototipo navegable de pantallas críticas aprobado internamente.

## 4. Fase 1 — Fundaciones técnicas

**Objetivo:** preparar los proyectos, autenticación, permisos y datos sin comenzar con módulos aislados.

### Iteración 1.1: monorepo y calidad

- Crear `certifox-web`, `certifox-admin` y `certifox-api`.
- Configurar TypeScript, linting, formateo, variables de entorno y CI básico.
- Crear paquete UI compartido y tokens de diseño.
- Preparar PostgreSQL, migraciones y almacenamiento R2.

### Iteración 1.2: identidad y control de acceso

- Implementar Better Auth como fuente única de identidad.
- Crear roles y guards en NestJS.
- Implementar organizaciones y relaciones de membresía.
- Crear layouts protegidos de estudiante, instructor y Foxcode.
- Registrar auditoría de acciones sensibles.

### Definition of Done

- Un usuario puede iniciar sesión y ver solo rutas permitidas por su rol.
- Un instructor no puede consultar datos de otra organización.
- Ambos frontends consumen la misma API y modelo de identidad.

## 5. Fase 2 — Front office de adquisición y matrícula

**Objetivo:** permitir descubrir un curso y crear una matrícula pendiente.

### Iteración 2.1: marketing y catálogo

- Landing de Certifox.
- Catálogo público con búsqueda y filtros básicos.
- Página de detalle de curso y temario.
- SEO esencial, metadata, sitemap y páginas de política básicas.

### Iteración 2.2: cuenta y matrícula

- Registro e inicio de sesión.
- Solicitud de matrícula.
- Estado `pendiente_de_confirmacion`.
- Página “Mis solicitudes” o estado visible en “Mi aprendizaje”.

### Definition of Done

- Un visitante puede encontrar un curso, registrarse y solicitar matrícula.
- El sistema no concede acceso al curso mientras el pago no esté confirmado.
- No existe carga de comprobante ni integración de pagos.

## 6. Fase 3 — Aula virtual del estudiante

**Objetivo:** completar la experiencia básica de consumo de un curso grabado.

### Iteración 3.1: contenido y progreso

- Dashboard “Mi aprendizaje”.
- Módulos, lecciones, videos y recursos.
- Marcado de lecciones completadas y cálculo de avance.
- Navegación de aula responsive.

### Iteración 3.2: perfil y experiencia final

- Perfil de estudiante.
- Vista de cursos activos, finalizados y bloqueados por pago.
- Estados vacíos, errores y carga.
- Notificación básica de acceso habilitado.

### Definition of Done

- Un alumno con pago confirmado puede completar un curso de prueba de inicio a fin.
- Un alumno no puede acceder al contenido de otra matrícula u organización.
- El aula es usable en móvil para consumo de lecciones.

## 7. Fase 4 — Back office docente

**Objetivo:** permitir que el profesional opere su curso sin depender de herramientas externas para lo esencial.

### Iteración 4.1: gestión de cursos

- CRUD de cursos.
- Constructor de módulos, lecciones, videos, recursos y requisitos.
- Publicar/despublicar curso.
- Configuración de nota mínima e intentos.

### Iteración 4.2: alumnos y matrículas

- Lista de matrículas y alumnos por curso.
- Filtros por estado, avance y resultado.
- Acción `Confirmar pago` con modal, fecha, responsable y auditoría.
- Activación de matrícula posterior a la confirmación.

### Definition of Done

- El instructor puede crear un curso real, inscribir a un alumno y confirmar su pago.
- El alumno recibe acceso sin intervención de Foxcode.
- Los cambios se reflejan correctamente en el aula.

## 8. Fase 5 — Evaluaciones y aprobación

**Objetivo:** medir aprendizaje y habilitar una aprobación trazable.

### Iteración 5.1: quizzes y examen

- Preguntas de opción múltiple y verdadero/falso.
- Calificación automática.
- Límite de intentos y nota mínima.
- Resultados por estudiante.

### Iteración 5.2: tareas y revisión docente

- Entrega por texto, enlace o archivo.
- Estado de revisión.
- Feedback y calificación docente.
- Habilitar nuevo intento cuando corresponda.

### Definition of Done

- El instructor puede configurar y revisar una evaluación real.
- El alumno ve sus resultados y requisitos pendientes.
- La condición de aprobación se calcula de forma consistente.

## 9. Fase 6 — Certificación verificable

**Objetivo:** entregar la propuesta de valor diferencial de Certifox.

### Iteración 6.1: emisión y documento

- Plantilla inicial de certificado Certifox.
- Generación de PDF.
- Código único y QR.
- Descarga desde “Mis certificados”.

### Iteración 6.2: validación y auditoría

- Página pública `/verificar/[codigo]`.
- Estados válido, vencido y revocado.
- Emisión manual, reenvío y revocación.
- Log de emisión y cambios.

### Definition of Done

- Un estudiante aprobado obtiene un PDF correcto y descargable.
- El QR lleva a una validación pública funcional.
- Un certificado revocado ya no aparece como válido.

## 10. Fase 7 — Administración Foxcode y piloto

**Objetivo:** operar el piloto con control y soporte suficiente.

### Iteración 7.1: panel interno

- Dashboard global en `certifox-admin`.
- Gestión de organizaciones y usuarios.
- Consulta de certificados y auditoría.
- Suspensión/reactivación de organizaciones.

### Iteración 7.2: soporte y lanzamiento piloto

- Registro básico de incidencias.
- Carga de contenido y alumnos reales.
- Pruebas end-to-end con cada rol.
- Onboarding a los dos prospectos.
- Recoger feedback semanal y priorizar ajustes.

### Definition of Done

- Dos prospectos pueden usar Certifox con cursos y alumnos reales.
- Foxcode puede diagnosticar una incidencia sin acceder manualmente a la base de datos.
- El flujo matrícula → aula → evaluación → certificado funciona completo.

## 11. Backlog posterior a la validación

| Prioridad | Funcionalidad |
| --- | --- |
| Alta | Checkout con pasarela y conciliación de pagos. |
| Alta | Emails y recordatorios automatizados. |
| Media | Marca blanca, logos y dominios propios. |
| Media | Importación masiva de alumnos y cursos. |
| Media | Perfil profesional compartible y certificados públicos del estudiante. |
| Baja | Marketplace entre proveedores. |
| Baja | App móvil, comunidad y gamificación. |

## 12. Riesgos y decisiones de control

| Riesgo | Control |
| --- | --- |
| Alcance excesivo | No iniciar módulos fuera del MVP sin evidencia del piloto. |
| Cursos mal estructurados | Usar un curso real como plantilla de onboarding. |
| Poca adopción de instructores | Reducir pasos para publicar, matricular y confirmar pagos. |
| Fraude de certificados | Códigos no predecibles, QR, auditoría y revocación. |
| Exposición de datos personales | Mostrar información mínima en validación pública y aplicar RBAC estricto. |
| Videos no protegidos | Empezar con enlaces privados; migrar a streaming firmado después de validar. |

