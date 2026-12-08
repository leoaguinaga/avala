import type { APIRoute } from "astro";
import { apiAssetHref } from "../../../lib/links";

export const prerender = false;

/** El PDF lo genera el Back-Office; aquí solo mantenemos la URL corta y estable. */
export const GET: APIRoute = ({ params, redirect }) =>
  redirect(apiAssetHref(`/certificates/${encodeURIComponent(params.codigo ?? "")}/pdf`), 302);
