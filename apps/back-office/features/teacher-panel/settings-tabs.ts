import type { SettingsTab } from "@/server/services/org-settings.service";

/** Secciones de Configuración (P9g, P9, P9p, P9c): las usan la página y su skeleton. */
export const SETTINGS_TABS: SettingsTab[] = ["general", "marca", "pagos", "certificados"];

export function settingsTab(param: string | null | undefined): SettingsTab {
  return SETTINGS_TABS.includes(param as SettingsTab) ? (param as SettingsTab) : "general";
}
