# Back Office — Arquitectura

## Propósito

Este proyecto es el panel interno de Foxcode para operar Certifox. No es el panel del instructor. Permite administrar organizaciones, usuarios, certificados, soporte y actividad global.

El panel del instructor vive en `../front-office` bajo las rutas `/gestion/*`.

## Principios

1. Solo personal autorizado de Foxcode puede acceder.
2. Cada acción interna debe ser trazable, especialmente suspensión, revocación y cambios de acceso.
3. La UI interna no reemplaza controles de autorización del backend.
4. La información operativa debe ser escaneable: tablas, filtros, estados y acciones claras.
5. No importar Prisma ni acceder directamente a la base de datos desde Next.js.
6. No implementar suplantación de usuarios en el MVP.

## Estructura de carpetas

```txt
src/
├── app/
│   ├── (auth)/
│   │   └── iniciar-sesion/
│   ├── (dashboard)/
│   │   ├── layout.tsx
│   │   ├── page.tsx
│   │   ├── organizaciones/
│   │   ├── usuarios/
│   │   ├── certificados/
│   │   ├── soporte/
│   │   └── actividad/
│   ├── layout.tsx
│   ├── error.tsx
│   ├── not-found.tsx
│   └── providers.tsx
│
├── features/
│   ├── organizations/
│   ├── users/
│   ├── certificates/
│   ├── support/
│   ├── audit/
│   └── dashboard/
│
├── components/
│   ├── layout/
│   └── shared/
│
├── lib/
│   ├── api/
│   ├── auth/
│   ├── env.ts
│   └── utils.ts
├── hooks/
├── types/
└── styles/
```

## Navegación

El layout autenticado incluye una sidebar con estas secciones:

- Resumen.
- Organizaciones.
- Usuarios.
- Certificados.
- Soporte.
- Actividad.

Las rutas deben utilizar una jerarquía consistente. Por ejemplo, `/organizaciones/[organizationId]` muestra contexto y acciones de una organización concreta antes de permitir cambios sensibles.

## Organización por feature

```txt
features/organizations/
├── api/
├── components/
├── hooks/
├── schemas/
├── types.ts
└── index.ts
```

Cada feature debe contener sus propias consultas, mutaciones, columnas de tabla, formularios y componentes específicos. Solo los componentes genéricos se ubican en `components/shared`.

## Datos, estado y formularios

- **TanStack Query:** consultas globales, caché y mutaciones.
- **TanStack Table:** usuarios, organizaciones, certificados e incidencias.
- **React Hook Form + Zod:** formularios de soporte, suspensión, cambios controlados y filtros complejos.
- **nuqs:** filtros de URL, paginación, orden y búsqueda.
- **sonner:** confirmaciones no críticas; las acciones sensibles requieren modal de confirmación.

## Seguridad y permisos

- Todas las páginas en `(dashboard)` requieren una sesión válida y el rol Foxcode correspondiente.
- Los permisos se revisan también en cada endpoint del backend.
- Acciones como revocar certificados, suspender organizaciones o cambiar privilegios necesitan confirmación explícita y motivo.
- Nunca mostrar secretos, tokens, datos de sesión, trazas o detalles de infraestructura en la UI.
- El panel no puede ejecutar consultas arbitrarias ni modificaciones directas a base de datos.

## Acciones críticas

| Acción | Requisito de interfaz |
| --- | --- |
| Suspender organización | Modal con organización, motivo y advertencia de impacto. |
| Reactivar organización | Confirmación y registro de responsable. |
| Revocar certificado | Motivo obligatorio y confirmación reforzada. |
| Cambiar estado de incidencia | Responsable, estado y nota de resolución. |
| Restablecer acceso | Confirmación y feedback de que se envió la acción. |

La API es responsable de crear la auditoría definitiva. La interfaz debe mostrar la actividad ya registrada y nunca fingir que un cambio fue persistido si la mutación falló.

## Límites del proyecto

- No contiene landing, catálogo ni aula.
- No contiene el panel docente.
- No genera certificados localmente; solicita la operación a la API.
- No procesa pagos ni comprobantes.
- No contiene lógica de negocio duplicada del backend.

## Checklist para agregar una feature

1. Definir el caso de uso y permiso Foxcode requerido.
2. Crear ruta, feature y componentes de dominio.
3. Conectar a un endpoint existente o coordinar su creación en `backend`.
4. Incluir búsqueda, filtros, paginación y estados de tabla cuando aplique.
5. Implementar carga, vacío, error y éxito.
6. Proteger acciones críticas con confirmación y motivo.
7. Verificar que la acción quede visible en actividad/auditoría si es relevante.

## Dependencias y checklist de instalación

Ejecutar desde `back-office/` para revisar el estado real:

```bash
pnpm ls --depth 0
```

El checklist corresponde al panel interno de Foxcode. Marcar una dependencia solo después de verificarla en `package.json` o con el comando anterior.

### Base del proyecto

- [ ] `next`
- [ ] `react`
- [ ] `react-dom`
- [ ] `typescript`
- [ ] `tailwindcss`
- [x] Componentes de shadcn/ui instalados
- [ ] `lucide-react` — confirmar; shadcn suele agregarlo al instalar componentes.
- [ ] `better-auth` — cliente de autenticación para personal Foxcode.

### Operación y formularios

- [ ] `@tanstack/react-query` — consultas y mutaciones contra NestJS.
- [ ] `@tanstack/react-table` — tablas de organizaciones, usuarios, certificados e incidencias.
- [ ] `react-hook-form` — formularios internos.
- [ ] `@hookform/resolvers` — conexión entre formularios y esquemas.
- [ ] `zod` — validación de formularios y filtros.
- [ ] `nuqs` — filtros, búsqueda y paginación persistidos en URL.
- [ ] `sonner` — notificaciones de interfaz.
- [ ] `date-fns` — fechas de actividad, soporte y certificados.

### Desarrollo y analítica visual

- [ ] `@tanstack/react-query-devtools` — recomendado solo como dependencia de desarrollo.
- [ ] `recharts` — añadir cuando existan métricas reales; no bloquea el MVP.

### No instalar todavía

- `react-dropzone`: el panel Foxcode no administra archivos de curso en el MVP.
- Redux o Zustand: no son necesarios mientras React Query y estado local cubran los casos.
- Bibliotecas de suplantación de usuarios: esa capacidad queda fuera del MVP.

### Comando de instalación pendiente

```bash
pnpm add better-auth @tanstack/react-query @tanstack/react-table react-hook-form @hookform/resolvers zod nuqs sonner date-fns
pnpm add -D @tanstack/react-query-devtools
```

Cuando el dashboard requiera gráficos reales:

```bash
pnpm add recharts
```