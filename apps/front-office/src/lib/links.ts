import { PUBLIC_APP_URL } from "astro:env/client";
import { PUBLIC_API } from "@avala/contracts";

const APP = PUBLIC_APP_URL.replace(/\/$/, "");

/** Enlace al Back-Office (aula, ingreso). */
export const appHref = (path: string) => `${APP}${path}`;

/** Recurso binario de la API pública servido directo por el Back-Office (PDF, OG, ZIP). */
export const apiAssetHref = (path: string) => `${APP}${PUBLIC_API}${path}`;
