"use client";

import { useLayoutEffect } from "react";
import { applyTheme, readTheme } from "@/lib/theme";

/**
 * Aplica el tema guardado al entrar en el aula o el panel navegando en el cliente (el THEME_SCRIPT del
 * layout raíz solo corre en la carga completa) y lo quita al salir hacia una ruta sin tema.
 */
export function ThemeSync() {
  useLayoutEffect(() => {
    applyTheme(readTheme());
    return () => document.documentElement.classList.remove("dark");
  }, []);
  return null;
}
