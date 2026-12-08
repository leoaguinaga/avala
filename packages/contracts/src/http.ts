/** Cabeceras que el Front-Office envía al llamar a la API desde su servidor. */
export const SERVICE_KEY_HEADER = "x-avala-service-key";
/**
 * IP real del visitante, reenviada por el Front-Office. Solo se confía en ella si la petición
 * trae una clave de servicio válida (Vercel reescribe X-Forwarded-For entre proyectos).
 */
export const CLIENT_IP_HEADER = "x-avala-client-ip";

/** Prefijos de la API. */
export const PUBLIC_API = "/api/v1/public" as const;
export const ME_API = "/api/v1/me" as const;
