import type { TeamTab } from "@/server/services/team.service";

/** Pestañas de Equipo (P15): las usan la página y su skeleton. */
export function teamTab(param: string | null | undefined): TeamTab {
  return param === "invitaciones" ? "invitaciones" : "miembros";
}
