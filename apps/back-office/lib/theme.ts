/**
 * Tema claro / oscuro / como el sistema (Cuenta · Apariencia, en el aula y en el panel). Se guarda
 * por dispositivo en localStorage; THEME_SCRIPT lo aplica antes de pintar para evitar el parpadeo.
 */

export type Theme = "light" | "dark" | "system";
export const THEME_KEY = "avala-theme";

export const THEME_SCRIPT = `try{var t=localStorage.getItem("${THEME_KEY}");var d=t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",d)}catch(e){}`;

export function readTheme(): Theme {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "light" || v === "dark" ? v : "system";
  } catch {
    return "system";
  }
}

export function applyTheme(theme: Theme) {
  const dark =
    theme === "dark" ||
    (theme === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", dark);
}

/** Guarda la elección (si hay almacenamiento) y la aplica en la pestaña actual. */
export function saveTheme(theme: Theme) {
  try {
    if (theme === "system") localStorage.removeItem(THEME_KEY);
    else localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* sin almacenamiento: solo esta pestaña */
  }
  applyTheme(theme);
}
