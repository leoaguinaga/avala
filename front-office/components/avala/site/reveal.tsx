"use client";

import { useEffect } from "react";

/**
 * Activa las entradas `.reveal` (y otros selectores) de la página, como en los prototipos:
 * añade `.in` la primera vez que el elemento entra en pantalla.
 */
export function Reveal({ selector = ".reveal" }: { selector?: string }) {
  useEffect(() => {
    const els = document.querySelectorAll<HTMLElement>(selector);
    if (!("IntersectionObserver" in window)) {
      els.forEach((el) => el.classList.add("in"));
      return;
    }
    const io = new IntersectionObserver(
      (entries) =>
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        }),
      { rootMargin: "0px 0px -10% 0px" }
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [selector]);
  return null;
}
