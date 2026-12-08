/**
 * Enlaces viejos /cursos/{id} del Front-Office anterior: sin la organización no hay a qué curso
 * apuntar, así que van al catálogo. (Los redirects de Astro exigen el mismo parámetro en el destino.)
 */
import type { APIRoute } from "astro";

export const prerender = false;
export const GET: APIRoute = ({ redirect }) => redirect("/cursos", 301);
