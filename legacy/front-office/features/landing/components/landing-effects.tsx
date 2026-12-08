"use client";

import { useEffect } from "react";

/** Comportamientos de la landing portados del prototipo aprobado (docs/propuestas/landing.html). */
export function LandingEffects() {
  useEffect(() => {
    const ac = new AbortController();
    const opt = { signal: ac.signal, passive: true } as AddEventListenerOptions;
    const observers: IntersectionObserver[] = [];
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

    /* Hero: el certificado se endereza al hacer scroll */
    const heroCert = document.querySelector<HTMLElement>("#stage .cert-wrap");
    const stage = document.getElementById("stage");
    if (heroCert && stage) {
      const startTop = stage.getBoundingClientRect().top + scrollY;
      const tilt = () => {
        const vh = innerHeight;
        const p = Math.min(1, Math.max(0, scrollY / Math.max(240, startTop - vh * 0.12)));
        const e = 1 - Math.pow(1 - p, 3);
        heroCert.style.setProperty("--tilt", `${(18 * (1 - e)).toFixed(2)}deg`);
        heroCert.style.setProperty("--sc", (0.94 + 0.06 * e).toFixed(4));
        heroCert.style.setProperty("--so", (0.4 + 0.6 * e).toFixed(3));
      };
      tilt();
      addEventListener("scroll", () => requestAnimationFrame(tilt), opt);
      addEventListener("resize", tilt, opt);
    }

    /* Despiece: la parte activa del certificado */
    const pinned = document.querySelector<HTMLElement>(".pin .cert");
    const steps = [...document.querySelectorAll<HTMLElement>(".step")];
    steps.forEach((s) => s.querySelectorAll<HTMLElement>(".row").forEach((r, i) => r.style.setProperty("--r", String(i))));
    let active: HTMLElement | null = null;
    const activate = (step: HTMLElement) => {
      if (step === active) return;
      active?.classList.remove("on");
      active = step;
      step.classList.add("pre");
      void step.offsetWidth;
      step.classList.remove("pre");
      step.classList.add("on");
      if (pinned) pinned.dataset.focus = step.dataset.step;
    };
    if (steps.length) {
      const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && activate(e.target as HTMLElement)), {
        rootMargin: "-40% 0px -40% 0px",
      });
      steps.forEach((s) => io.observe(s));
      observers.push(io);
      if (pinned) pinned.dataset.focus = "emisor";
      steps[0].classList.add("on");
      active = steps[0];
    }

    /* Móvil: cada recorte se enciende al entrar en pantalla */
    const crops = document.querySelectorAll<HTMLElement>(".crop .cert");
    const co = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting) {
            const el = e.target as HTMLElement;
            el.dataset.focus = el.dataset.target;
            co.unobserve(el);
          }
        }),
      { threshold: 0.6 }
    );
    crops.forEach((c) => co.observe(c));
    observers.push(co);

    /* Entradas */
    const ro = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            ro.unobserve(e.target);
          }
        }),
      { rootMargin: "0px 0px -10% 0px" }
    );
    document.querySelectorAll(".reveal").forEach((el) => ro.observe(el));
    observers.push(ro);

    /* Roles: control segmentado */
    const seg = document.querySelector<HTMLElement>(".seg");
    const roles = document.querySelector<HTMLElement>(".roles");
    if (seg && roles) {
      const tabs = [...seg.querySelectorAll<HTMLButtonElement>("[role=tab]")];
      const thumb = seg.querySelector<HTMLElement>(".seg-thumb")!;
      const runs = new WeakMap<Element, number>();
      const countUp = (p: HTMLElement) =>
        p.querySelectorAll<HTMLElement>(".tl-stats b[data-n]").forEach((b, i) => {
          const to = Number(b.dataset.n);
          const run = (runs.get(b) ?? 0) + 1;
          runs.set(b, run);
          if (reduce) {
            b.textContent = String(to);
            return;
          }
          b.textContent = "0";
          const t0 = performance.now() + 1300 + i * 70;
          const d = 950;
          const f = (n: number) => {
            if (runs.get(b) !== run) return;
            const k = Math.min(1, Math.max(0, (n - t0) / d));
            b.textContent = String(Math.round(to * (1 - Math.pow(1 - k, 3))));
            if (k < 1) requestAnimationFrame(f);
          };
          requestAnimationFrame(f);
        });
      const play = (p: HTMLElement) => {
        p.classList.remove("enter");
        void p.offsetWidth;
        p.classList.add("enter");
        if (p.id === "p-ist") countUp(p);
      };
      const place = (t: HTMLElement) => {
        thumb.style.width = `${t.offsetWidth}px`;
        thumb.style.transform = `translateX(${t.offsetLeft}px)`;
      };
      const select = (t: HTMLButtonElement, focus?: boolean) => {
        tabs.forEach((x) => {
          const on = x === t;
          x.setAttribute("aria-selected", String(on));
          x.tabIndex = on ? 0 : -1;
          const pnl = document.getElementById(x.getAttribute("aria-controls")!)!;
          if (on) {
            pnl.hidden = false;
            play(pnl);
          } else {
            pnl.hidden = true;
            pnl.classList.remove("enter");
          }
        });
        place(t);
        if (focus) t.focus();
        t.scrollIntoView({ block: "nearest", inline: "nearest" });
      };
      tabs.forEach((t, i) => {
        t.addEventListener("click", () => select(t), { signal: ac.signal });
        t.addEventListener(
          "keydown",
          (e) => {
            const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
            if (!d) return;
            e.preventDefault();
            select(tabs[(i + d + tabs.length) % tabs.length], true);
          },
          { signal: ac.signal }
        );
      });
      const cur = () => tabs.find((t) => t.getAttribute("aria-selected") === "true")!;
      place(cur());
      addEventListener("resize", () => place(cur()), opt);
      const io = new IntersectionObserver(
        (es) =>
          es.forEach((e) => {
            roles.classList.toggle("inview", e.isIntersecting);
            if (e.isIntersecting && !roles.classList.contains("seen")) {
              roles.classList.add("seen");
              play(document.getElementById(cur().getAttribute("aria-controls")!)!);
            }
          }),
        { threshold: 0.3 }
      );
      io.observe(roles);
      observers.push(io);
      document.fonts?.ready.then(() => place(cur()));
    }

    /* FAQ: abrir y cerrar con altura */
    document.querySelectorAll<HTMLDetailsElement>(".faq details").forEach((d) => {
      const sm = d.querySelector("summary")!;
      const body = d.querySelector<HTMLElement>("p")!;
      let anim: Animation | null = null;
      sm.addEventListener(
        "click",
        (e) => {
          if (reduce) return;
          e.preventDefault();
          anim?.cancel();
          if (!d.open || d.classList.contains("closing")) {
            d.classList.remove("closing");
            d.open = true;
            const h = body.offsetHeight;
            anim = body.animate(
              [
                { height: "0px", opacity: 0, transform: "translateY(-6px)" },
                { height: `${h}px`, opacity: 1, transform: "none" },
              ],
              { duration: 380, easing: "cubic-bezier(0.23,1,0.32,1)" }
            );
            anim.onfinish = () => (anim = null);
          } else {
            d.classList.add("closing");
            const h = body.offsetHeight;
            anim = body.animate(
              [
                { height: `${h}px`, opacity: 1 },
                { height: "0px", opacity: 0 },
              ],
              { duration: 240, easing: "cubic-bezier(0.23,1,0.32,1)" }
            );
            anim.onfinish = () => {
              d.open = false;
              d.classList.remove("closing");
              anim = null;
            };
          }
        },
        { signal: ac.signal }
      );
    });

    return () => {
      ac.abort();
      observers.forEach((o) => o.disconnect());
    };
  }, []);
  return null;
}
