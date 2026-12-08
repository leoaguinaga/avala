# Certifox — Product Definition

## 1. Resumen

**Certifox** es una plataforma B2B2C para profesionales independientes y certificadoras que venden cursos con certificado. Centraliza cursos grabados, alumnos, matrículas, avance, evaluaciones y certificados verificables.

El MVP no intenta competir con Platzi como biblioteca masiva de contenido. Resuelve un problema más concreto: sustituir el uso disperso de Google Drive, WhatsApp y hojas de cálculo por una experiencia educativa y operativa única.

### Propuesta de valor

> Convierte tus cursos dispersos en una plataforma profesional donde tus alumnos estudian, aprueban y reciben certificados verificables.

## 2. Problema que se resuelve

Los primeros clientes potenciales son profesionales que tienen aproximadamente cuatro cursos y entre 15 y 20 alumnos. Hoy comparten materiales por Drive y hacen seguimiento manual.

| Dolor actual | Respuesta de Certifox |
| --- | --- |
| Videos y materiales repartidos en carpetas | Aula organizada por curso, módulo y lección. |
| Seguimiento manual por WhatsApp | Progreso, matrículas, notas y tareas visibles en un panel. |
| Control informal de pagos | Estado de matrícula y confirmación manual de pago. |
| Evaluación poco trazable | Quizzes, examen final, tareas y revisión docente. |
| Certificados fáciles de falsificar | PDF con código único, QR y página pública de validación. |

## 3. Cliente y usuarios

### Cliente pagador inicial

- Profesionales independientes que comercializan cursos grabados.
- Certificadoras técnicas pequeñas.
- Posteriormente: institutos y academias con más docentes y sedes.

### Roles

| Rol | Objetivo principal |
| --- | --- |
| Visitante | Explorar cursos y verificar certificados. |
| Estudiante | Matricularse, aprender, rendir evaluaciones y conservar certificados. |
| Instructor | Publicar cursos, gestionar alumnos, confirmar pagos y evaluar. |
| Administrador de organización | Gestionar instructores y operación de su organización. |
| Administrador Foxcode | Operar Certifox, gestionar organizaciones y atender soporte. |
| Agente de soporte Foxcode | Resolver incidencias sin permisos críticos. |

## 4. Estructura del producto

Certifox tiene tres frentes de producto y dos proyectos frontend.

| Frente | Proyecto | Alcance |
| --- | --- | --- |
| Front office | `certifox-web` | Landing, catálogo, matrícula, aula virtual y perfil del estudiante. |
| Back office docente | `certifox-web` | Gestión de cursos, alumnos, evaluaciones y certificados; usa otro layout y permisos. |
| Administración Foxcode | `certifox-admin` | Gestión global de organizaciones, soporte, auditoría y operación. |

Los dos frontends consumen una API compartida: `certifox-api` en NestJS.

## 5. Alcance funcional del MVP

### 5.1 Front office: descubrimiento y matrícula

- Landing de Certifox.
- Catálogo público de cursos con buscador y filtros simples.
- Página de detalle: descripción, temario, instructor, duración, precio, requisitos y certificado.
- Registro e inicio de sesión.
- Solicitud de matrícula.
- Página pública de verificación de certificados.

#### Flujo de matrícula

1. El estudiante registra sus datos y DNI en la página del curso o recibe una invitación.
2. La matrícula queda en `pendiente_de_confirmacion` (`PENDING`) con reserva de 48 horas e instrucciones de pago (Yape, Plin o transferencia).
3. El estudiante envía el número de operación o captura de comprobante desde el enlace de su matrícula.
4. Si el abono no cuadra (por ejemplo, monto incompleto o número de operación ilegible), la organización marca la matrícula como **«Observado»** (`OBSERVED`) indicando el motivo y permitiendo al alumno reenviar un nuevo comprobante sin perder su reserva.
5. Cuando el pago coincide, el instructor o administrador confirma el pago (`ACTIVE`) y se habilita el acceso al aula.

### 5.2 Aula virtual

- Dashboard “Mi aprendizaje”.
- Cursos activos, finalizados y progreso.
- Módulos y lecciones con videos grabados.
- Recursos descargables, enlaces y documentos.
- Quizzes simples de opción múltiple y verdadero/falso.
- Tareas con texto, enlace o archivo adjunto.
- Examen final.
- Historial de notas e intentos.
- Sección “Mis certificados”.

### 5.3 Back office docente

- Resumen operativo con acciones pendientes.
- Creación, edición, publicación y despublicación de cursos.
- Constructor de módulos, lecciones, recursos, quizzes y tareas.
- Lista de alumnos y matrículas por curso.
- Confirmación manual de pago.
- Revisión de tareas y exámenes.
- Ajuste justificado de nota y habilitación de nuevo intento.
- Emisión, reenvío y revocación de certificados.

### 5.4 Administración Foxcode

- Vista global de organizaciones, usuarios, cursos y certificados.
- Alta, edición, suspensión y reactivación de organizaciones.
- Consulta de usuarios y estado de acceso.
- Búsqueda y auditoría de certificados.
- Registro de incidencias de soporte.
- Registro básico de actividad crítica.

### 5.5 Certificados verificables

Cada certificado emitido incluye:

- Nombre del estudiante.
- Curso completado.
- Emisor u organización.
- Fecha de emisión.
- Código único no predecible.
- QR con URL pública de verificación.
- PDF descargable.
- Estado: `válido`, `revocado` o `vencido`.

La verificación pública no expone documentos de identidad completos. Si se muestra un identificador, debe estar parcialmente oculto.

## 6. Reglas de negocio iniciales

1. Solo una matrícula con pago confirmado puede acceder al curso.
2. Un curso pertenece a una organización, incluso si al inicio todos usan la marca Certifox.
3. Un instructor solo puede gestionar recursos de su organización.
4. Una matrícula puede estar: `pendiente_de_confirmacion` (`PENDING`), `observado` (`OBSERVED`), `pago_confirmado` / `activa` (`ACTIVE`), `finalizada` (`COMPLETED`), `desaprobada` o `retirada`.
5. El instructor configura la nota mínima y la cantidad de intentos de examen por curso.
6. Las preguntas objetivas se califican automáticamente; tareas y revisiones docentes pueden modificar el resultado final.
7. Un certificado se emite cuando se cumplen progreso, evaluación y tareas obligatorias configuradas por el curso.
8. Todo cambio sensible —confirmación de pago, ajuste de nota, emisión o revocación de certificado— debe quedar auditado.

## 7. Indicadores para validar el MVP

| Indicador | Señal de validación |
| --- | --- |
| Activación de cliente | Un instructor publica un curso y matricula alumnos reales. |
| Activación estudiantil | Al menos 70% de alumnos confirmados ingresa al aula. |
| Consumo | Al menos 50% completa una lección o evaluación durante el piloto. |
| Eficiencia operativa | El instructor puede identificar pagos, avance y pendientes sin Excel. |
| Certificación | Se emite y verifica al menos un certificado real por QR. |
| Disposición de pago | Los pilotos aceptan continuar en un plan pagado tras usarlo. |

## 8. Fuera de alcance del MVP

- Pasarela de pagos y conciliación automática.
- Carga de comprobantes de pago.
- Marketplace abierto entre múltiples proveedores.
- Marca blanca, subdominios y dominios propios.
- Aplicación móvil nativa.
- Clases en vivo integradas.
- Chat, foros, comunidad y gamificación.
- Facturación electrónica.
- Proctoring o vigilancia de exámenes.
- IA aplicada a contenidos o corrección.
- Analítica avanzada y automatizaciones complejas por WhatsApp.

## 9. Dirección futura

Luego de validar operación y pago recurrente, Certifox puede evolucionar a:

1. Checkout con pasarela de pago.
2. Marca blanca por organización.
3. Comunicaciones automáticas por email y WhatsApp.
4. Perfil profesional compartible del estudiante.
5. Catálogo/marca marketplace de cursos certificados.
6. Renovación de certificados con vencimiento.

