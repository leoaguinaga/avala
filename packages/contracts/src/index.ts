/**
 * @avala/contracts
 *
 * Un archivo por recurso de /api/v1/public (courses, orgs, certificates, profiles, enrollments, …),
 * cada uno con el esquema de entrada y el de salida. Se rellenan en la Fase 3.
 */
export * from "./errors";

/** Versión del contrato. Cambio incompatible → /api/v2. */
export const API_VERSION = "v1" as const;
