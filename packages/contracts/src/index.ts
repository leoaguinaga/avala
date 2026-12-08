/**
 * @avala/contracts
 *
 * Contrato de /api/v1: un archivo por recurso, con el esquema de entrada y el de salida.
 * El Back-Office valida con estos esquemas; el Front-Office los usa para tipar y validar sus fetch.
 */
export * from "./errors";
export * from "./http";
export * from "./common";
export * from "./courses";
export * from "./orgs";
export * from "./certificates";
export * from "./profiles";
export * from "./enrollments";
export * from "./identity";
export * from "./demo-requests";
export * from "./sitemap";
export * from "./me";

/** Versión del contrato. Cambio incompatible → /api/v2. */
export const API_VERSION = "v1" as const;
