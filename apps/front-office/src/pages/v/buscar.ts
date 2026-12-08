import type { APIRoute } from "astro";

export const prerender = false;

/** Respaldo sin JS del buscador: /v/buscar?code=avl7q4k2m9x → /v/AVL-7Q4K-2M9X. */
export const GET: APIRoute = ({ url, redirect }) => {
  let s = (url.searchParams.get("code") ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
  if (s.startsWith("AVL")) s = s.slice(3);
  s = s.slice(0, 8);
  if (!s) return redirect("/v", 303);
  return redirect(`/v/AVL-${s.slice(0, 4)}${s.length > 4 ? `-${s.slice(4)}` : ""}`, 303);
};
