/**
 * Recursos por enlace.
 *
 * Avala no aloja ni transmite video: cada recurso de una semana es un enlace
 * externo (YouTube, Drive, PDF, Zoom/Meet). Este módulo reconoce el proveedor,
 * propone el tipo de recurso y, cuando el proveedor lo permite, arma la URL
 * para incrustarlo dentro del aula.
 */

export type ResourceKind = "VIDEO" | "DOCUMENT" | "LINK" | "LIVE";

export const RESOURCE_KINDS: ResourceKind[] = ["VIDEO", "DOCUMENT", "LINK", "LIVE"];

export const RESOURCE_KIND_LABEL: Record<ResourceKind, string> = {
  VIDEO: "Video",
  DOCUMENT: "Material",
  LINK: "Enlace",
  LIVE: "Clase en vivo",
};

export type ResourceProvider =
  "youtube" | "vimeo" | "drive" | "docs" | "zoom" | "meet" | "teams" | "pdf" | "web";

const PROVIDER_LABEL: Record<ResourceProvider, string> = {
  youtube: "YouTube",
  vimeo: "Vimeo",
  drive: "Google Drive",
  docs: "Google Docs",
  zoom: "Zoom",
  meet: "Google Meet",
  teams: "Microsoft Teams",
  pdf: "PDF",
  web: "Enlace web",
};

function parse(url: string): URL | null {
  try {
    return new URL(url.trim());
  } catch {
    return null;
  }
}

export function detectProvider(url: string | null | undefined): ResourceProvider | null {
  if (!url) return null;
  const u = parse(url);
  if (!u) return null;
  const host = u.hostname.replace(/^www\./, "");

  if (host === "youtu.be" || host.endsWith("youtube.com")) return "youtube";
  if (host.endsWith("vimeo.com")) return "vimeo";
  if (host === "drive.google.com") return "drive";
  if (host === "docs.google.com") return "docs";
  if (host.endsWith("zoom.us")) return "zoom";
  if (host === "meet.google.com") return "meet";
  if (host.endsWith("teams.microsoft.com") || host.endsWith("teams.live.com")) return "teams";
  if (u.pathname.toLowerCase().endsWith(".pdf")) return "pdf";
  return "web";
}

export function providerLabel(url: string | null | undefined): string | null {
  const p = detectProvider(url);
  return p ? PROVIDER_LABEL[p] : null;
}

/** Hostname legible para mostrar junto al enlace ("drive.google.com"). */
export function displayHost(url: string | null | undefined): string | null {
  if (!url) return null;
  const u = parse(url);
  return u ? u.hostname.replace(/^www\./, "") : null;
}

/** Sugiere el tipo de recurso a partir del enlace pegado por el docente. */
export function suggestKind(url: string): ResourceKind {
  switch (detectProvider(url)) {
    case "youtube":
    case "vimeo":
      return "VIDEO";
    case "zoom":
    case "meet":
    case "teams":
      return "LIVE";
    case "drive":
    case "docs":
    case "pdf":
      return "DOCUMENT";
    default:
      return "LINK";
  }
}

/**
 * URL incrustable, solo para proveedores que la permiten sin sesión.
 * Devuelve null cuando el recurso debe abrirse en una pestaña nueva.
 */
export function embedUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const u = parse(url);
  if (!u) return null;
  const provider = detectProvider(url);

  if (provider === "youtube") {
    let id: string | null = null;
    if (u.hostname === "youtu.be") id = u.pathname.slice(1);
    else if (u.pathname.startsWith("/embed/")) id = u.pathname.split("/")[2];
    else if (u.pathname.startsWith("/shorts/") || u.pathname.startsWith("/live/"))
      id = u.pathname.split("/")[2];
    else id = u.searchParams.get("v");
    return id ? `https://www.youtube-nocookie.com/embed/${id}` : null;
  }

  if (provider === "vimeo") {
    const id = u.pathname
      .split("/")
      .filter(Boolean)
      .find((s) => /^\d+$/.test(s));
    return id ? `https://player.vimeo.com/video/${id}` : null;
  }

  if (provider === "drive") {
    // drive.google.com/file/d/<id>/view → /preview
    const match = u.pathname.match(/\/file\/d\/([^/]+)/);
    return match ? `https://drive.google.com/file/d/${match[1]}/preview` : null;
  }

  if (provider === "docs") {
    // docs.google.com/{document|presentation|spreadsheets}/d/<id>/... → /preview
    const match = u.pathname.match(/^\/(document|presentation|spreadsheets)\/d\/([^/]+)/);
    return match ? `https://docs.google.com/${match[1]}/d/${match[2]}/preview` : null;
  }

  return null;
}

/** Estado temporal de una clase en vivo respecto de `now`. */
export type LiveState = "upcoming" | "live" | "past" | "unscheduled";

export function liveState(
  startsAt: Date | string | null | undefined,
  durationMin: number,
  now: Date = new Date(),
): LiveState {
  if (!startsAt) return "unscheduled";
  const start = new Date(startsAt).getTime();
  const end = start + Math.max(durationMin, 60) * 60_000;
  const t = now.getTime();
  // Se puede entrar 15 minutos antes.
  if (t < start - 15 * 60_000) return "upcoming";
  if (t <= end) return "live";
  return "past";
}

const dateFmt = new Intl.DateTimeFormat("es-PE", {
  weekday: "short",
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "America/Lima",
});

export function formatLiveDate(startsAt: Date | string): string {
  return dateFmt.format(new Date(startsAt));
}
