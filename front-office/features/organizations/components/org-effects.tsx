"use client";

import { useEffect } from "react";

/** Inclinación del certificado con el puntero, cifras que cuentan y pasos que entran. */
export function OrgEffects() {
  useEffect(() => {
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const cleanups: (() => void)[] = [];

    const vis = document.getElementById("vis");
    const tilt = vis?.querySelector<HTMLElement>(".tilt");
    const cert = vis?.querySelector<HTMLElement>(".cert");
    if (vis && tilt && cert && !reduce && matchMedia("(hover:hover)").matches) {
      tilt.addEventListener("animationend", () => (tilt.style.animation = "none"), { once: true });
      const move = (e: PointerEvent) => {
        const r = vis.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        tilt.style.setProperty("--rx", `${x * 12}deg`);
        tilt.style.setProperty("--ry", `${-y * 8}deg`);
        cert.style.setProperty("--shine", `${x * 120}%`);
      };
      const leave = () => {
        tilt.style.setProperty("--rx", "0deg");
        tilt.style.setProperty("--ry", "0deg");
        cert.style.setProperty("--shine", "-60%");
      };
      vis.addEventListener("pointermove", move);
      vis.addEventListener("pointerleave", leave);
      cleanups.push(() => {
        vis.removeEventListener("pointermove", move);
        vis.removeEventListener("pointerleave", leave);
      });
    }

    if (!reduce) {
      const fmt = (n: number) => n.toLocaleString("es-PE").replace(/,/g, " ");
      let raf = 0;
      document.querySelectorAll<HTMLElement>("[data-count]").forEach((el, i) => {
        const to = Number(el.dataset.count);
        const t0 = performance.now() + 350 + i * 90;
        const d = 1100;
        const f = (n: number) => {
          const k = Math.min(1, Math.max(0, (n - t0) / d));
          el.textContent = fmt(Math.round(to * (1 - Math.pow(1 - k, 3))));
          if (k < 1) raf = requestAnimationFrame(f);
        };
        el.textContent = "0";
        raf = requestAnimationFrame(f);
      });
      cleanups.push(() => cancelAnimationFrame(raf));
    }

    const steps = document.getElementById("steps");
    if (steps) {
      const io = new IntersectionObserver(
        ([e], o) => {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            o.disconnect();
          }
        },
        { threshold: 0.25 }
      );
      io.observe(steps);
      cleanups.push(() => io.disconnect());
    }
    return () => cleanups.forEach((c) => c());
  }, []);
  return null;
}
