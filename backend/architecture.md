# Backend — Arquitectura Modular y Hexagonal

## Propósito

Este proyecto es la API central de Certifox. Gestiona identidad, permisos, organizaciones, cursos, matrículas, progreso, evaluaciones, certificados, archivos, soporte y auditoría.

Se implementa con NestJS, Prisma, PostgreSQL y Better Auth. Se despliega de forma independiente en un VPS.

## Principios obligatorios

1. Arquitectura modular por dominios de negocio.
2. Arquitectura hexagonal dentro de cada módulo.
3. El dominio no depende de NestJS, Prisma, Better Auth, HTTP, R2, PDF ni QR.
4. Prisma es infraestructura: solo vive detrás de repositorios/adaptadores.
5. Better Auth resuelve identidad y sesión; Certifox conserva la autorización de negocio.
6. Los controllers son adaptadores HTTP delgados: validan, invocan casos de uso y devuelven respuesta.
7. Los casos de uso concentran reglas de aplicación y orquestación.
8. Las acciones sensibles son auditables.

## Estructura global

```txt
backend/
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts
│
├── src/
│   ├── main.ts
│   ├── app.module.ts
│   ├── config/
│   │   ├── env.schema.ts
│   │   └── configuration.ts
│   ├── shared/
│   │   ├── domain/
│   │   ├── application/
│   │   ├── presentation/
│   │   └── infrastructure/
│   └── modules/
│       ├── identity/
│       ├── organizations/
│       ├── courses/
│       ├── enrollments/
│       ├── learning/
│       ├── assessments/
│       ├── certificates/
│       ├── files/
│       ├── support/
│       └── audit/
│
└── test/
    ├── e2e/
    └── factories/
```

`shared/` solo contiene abstracciones verdaderamente transversales. Nunca se usa como un cajón de utilidades para lógica de cursos, certificados o matrículas.

## Forma interna de un módulo

```txt
modules/courses/
├── domain/
│   ├── entities/
│   ├── value-objects/
│   ├── repositories/
│   ├── services/
│   └── events/
├── application/
│   ├── commands/
│   ├── queries/
│   ├── dto/
│   └── ports/
├── infrastructure/
│   ├── persistence/
│   ├── storage/
│   └── mappers/
├── presentation/
│   └── http/
│       ├── dto/
│       └── courses.controller.ts
└── courses.module.ts
```

### Responsabilidad de cada capa

| Capa | Responsabilidad | No puede conocer |
| --- | --- | --- |
| `domain` | Entidades, value objects, invariantes, puertos y eventos. | NestJS, Prisma, HTTP, R2, Better Auth. |
| `application` | Casos de uso, comandos, queries y coordinación de puertos. | Controllers, Prisma y detalles de transporte. |
| `infrastructure` | Implementaciones con Prisma, R2, QR, PDF, email y Better Auth. | Reglas de negocio duplicadas. |
| `presentation` | Controllers HTTP, DTOs, guards y serialización. | Acceso directo a Prisma y lógica compleja. |

## Dependencias permitidas

```txt
presentation → application → domain
infrastructure → application/domain (implementa puertos)
```

Ejemplo correcto:

```txt
CreateCourseUseCase → CourseRepositoryPort
PrismaCourseRepository implements CourseRepositoryPort
CoursesController → CreateCourseUseCase
```

Ejemplo prohibido:

```txt
CoursesController → PrismaService
CreateCourseUseCase → PrismaService
CourseEntity → Prisma.CourseCreateInput
```

## Módulos y responsabilidad

| Módulo | Responsabilidad |
| --- | --- |
| `identity` | Better Auth, sesión, actor actual y autorización base. |
| `organizations` | Organizaciones, instructores y membresías. |
| `courses` | Curso, módulos, lecciones, publicación y catálogo. |
| `enrollments` | Solicitudes de matrícula, confirmación manual de pago y acceso. |
| `learning` | Progreso de lecciones y avance del curso. |
| `assessments` | Quizzes, preguntas, intentos, tareas, revisión y calificación. |
| `certificates` | Emisión, PDF, QR, validación pública, vencimiento y revocación. |
| `files` | URLs firmadas y metadatos de archivos en R2. |
| `support` | Incidencias del equipo Foxcode. |
| `audit` | Registro inmutable de cambios sensibles. |

## Prisma

- `prisma/schema.prisma` es la única fuente de verdad de la estructura de base de datos.
- Las migraciones se generan y ejecutan desde este proyecto.
- `PrismaService` solo puede inyectarse en adaptadores de `infrastructure/persistence` y en la infraestructura de identidad.
- Los mappers convierten modelos de Prisma a entidades/DTOs de dominio; nunca se filtran modelos Prisma hacia application o presentation.
- Cada módulo define su propio repositorio port en `domain/repositories` o `application/ports` y Prisma lo implementa en infraestructura.

## Better Auth e identidad

Better Auth se considera infraestructura del módulo `identity`.

```txt
modules/identity/
├── domain/
│   └── actor.ts
├── application/
│   ├── ports/current-actor.port.ts
│   └── authorization.service.ts
├── infrastructure/
│   └── better-auth/
│       ├── better-auth.config.ts
│       ├── auth-handler.adapter.ts
│       └── session-to-actor.mapper.ts
└── presentation/
    └── http/
        ├── auth.routes.ts
        ├── current-actor.decorator.ts
        └── roles.guard.ts
```

Better Auth maneja usuario, cuenta, contraseña y sesión. Los módulos de Certifox deben recibir un `Actor` con `userId`, roles y organización activa; no deben llamar al SDK de Better Auth directamente.

## Reglas de autorización

1. La API valida autorización en cada endpoint y caso de uso sensible.
2. Un instructor solo accede a recursos de su organización.
3. Un estudiante solo accede a sus matrículas, entregas, progreso y certificados.
4. Foxcode administra globalmente según rol interno.
5. El estado de matrícula se vuelve a validar antes de conceder acceso a contenido.
6. Frontends y middleware mejoran UX; nunca son la barrera de seguridad final.

## Auditoría y acciones críticas

Estas acciones deben ejecutarse mediante casos de uso específicos y generar auditoría:

- Confirmar pago manual.
- Modificar una calificación.
- Emitir certificado.
- Revocar certificado.
- Suspender o reactivar organización.
- Modificar una membresía o permiso.

El registro de auditoría debe incluir actor, recurso, acción, fecha, valores relevantes y motivo cuando corresponda.

## Validación, errores y respuestas

- DTOs HTTP se validan al entrar a `presentation/http`.
- Reglas de dominio usan entidades/value objects y errores de dominio explícitos.
- Los errores se convierten a respuestas HTTP mediante filtros globales.
- No exponer mensajes de Prisma, stack traces ni configuración interna.
- Swagger se actualiza con cada endpoint público o interno.

## Testing

| Tipo | Qué prueba |
| --- | --- |
| Unitario de dominio | Invariantes de entidades y value objects. |
| Unitario de caso de uso | Reglas de aplicación con puertos falsos. |
| Integración | Adaptadores Prisma, R2 u otros servicios. |
| E2E | Flujos HTTP críticos: matrícula, acceso, evaluación, certificado. |

Los flujos mínimos E2E son:

1. Solicitud de matrícula → confirmación de pago → acceso al aula.
2. Avance + evaluación + tarea aprobada → emisión de certificado.
3. QR/código público → certificado válido, vencido o revocado.
4. Instructor intenta acceder a recursos de otra organización → acceso denegado.

## Checklist para agregar un módulo

1. Definir lenguaje de dominio, entidades e invariantes.
2. Crear puertos/repositorios que el caso de uso necesita.
3. Implementar casos de uso en `application`.
4. Crear adaptadores de Prisma/R2/email/etc. en `infrastructure`.
5. Conectar adaptadores y tokens en el módulo NestJS.
6. Crear controller, DTOs, guard y documentación Swagger.
7. Añadir tests de dominio, caso de uso y flujo crítico.
8. Añadir auditoría si la acción cambia estado sensible.

## Dependencias y checklist de instalación

Ejecutar desde `backend/` para revisar el estado real:

```bash
pnpm ls --depth 0
```

Marcar una dependencia solo después de confirmarla en `package.json` o con el comando anterior.

### NestJS base

- [ ] `@nestjs/common`
- [ ] `@nestjs/core`
- [ ] `@nestjs/platform-express`
- [ ] `reflect-metadata`
- [ ] `rxjs`
- [ ] `@nestjs/config` — variables de entorno y configuración.
- [ ] `@nestjs/swagger` — contrato y documentación OpenAPI.
- [ ] `@nestjs/throttler` — rate limiting de endpoints públicos y autenticación.
- [ ] `@nestjs/terminus` — health checks.
- [ ] `class-validator` — validación de DTOs HTTP.
- [ ] `class-transformer` — transformación de DTOs.
- [ ] `helmet` — headers de seguridad.

### Persistencia e identidad

- [ ] `prisma` — CLI y migraciones, como dependencia de desarrollo.
- [ ] `@prisma/client` — cliente de Prisma en infraestructura.
- [ ] `pg` — driver PostgreSQL.
- [ ] `better-auth` — usuario, cuenta, sesión y autenticación.

### Infraestructura del MVP

- [ ] `nestjs-pino` — integración de logging para NestJS.
- [ ] `pino-http` — logs HTTP estructurados.
- [ ] `qrcode` — generación de QR de certificados.
- [ ] `@aws-sdk/client-s3` — conexión S3 compatible con Cloudflare R2.
- [ ] `@aws-sdk/s3-request-presigner` — URLs firmadas para carga/descarga de archivos.
- [ ] `zod` — validación de variables de entorno y esquemas internos cuando aporte valor.

### Tipos y desarrollo

- [ ] `@types/node`
- [ ] `@types/express`
- [ ] `@types/qrcode`
- [ ] `pino-pretty` — recomendado solo en desarrollo local.

### Instalar en fases posteriores

- [ ] `playwright` — generación de PDF visual de certificados; añadir en la fase de certificación.
- [ ] `bullmq` + `ioredis` — colas para certificados masivos, emails y trabajos asíncronos; no instalar en el MVP inicial.
- [ ] `resend` — emails transaccionales; añadir al habilitar notificaciones automáticas.

### Comando de instalación pendiente

```bash
pnpm add @nestjs/config @nestjs/swagger @nestjs/throttler @nestjs/terminus class-validator class-transformer helmet nestjs-pino pino-http qrcode @aws-sdk/client-s3 @aws-sdk/s3-request-presigner better-auth @prisma/client pg zod
pnpm add -D prisma @types/node @types/express @types/qrcode pino-pretty
```

No instalar TypeORM ni Drizzle: Prisma es el único ORM de Certifox.
