"use client";

import { useEffect } from "react";
import { wireFaqAccordions } from "@/components/avala/site/faq-accordion";

/** Comportamientos de /para-organizaciones portados del prototipo aprobado. */
export function ForOrgsEffects() {
  useEffect(() => {
    const ac = new AbortController();
    const signal = ac.signal;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const $ = <T extends Element = HTMLElement>(s: string) => document.querySelector<T>(s);
    const $$ = <T extends Element = HTMLElement>(s: string) => [...document.querySelectorAll<T>(s)];
    const observers: IntersectionObserver[] = [];
    const timers: ReturnType<typeof setTimeout>[] = [];

    /* Apariciones */
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        }),
      { threshold: 0.15, rootMargin: "0px 0px -8% 0px" }
    );
    $$(".reveal,#onb").forEach((el) => io.observe(el));
    observers.push(io);

    /* Hero: del chat al panel */
    const msgs = $$(".msg");
    const rows = $$(".p-row");
    const replay = $<HTMLButtonElement>("#replay");
    const shift = $("#shift");
    if (msgs.length && replay && shift) {
      let started = false;
      const clear = () => timers.splice(0).forEach(clearTimeout);
      const run = () => {
        clear();
        replay.hidden = true;
        msgs.forEach((m) => m.classList.remove("hit", "done"));
        rows.forEach((r) => r.classList.remove("on"));
        let at = 900;
        msgs.forEach((m, i) => {
          timers.push(setTimeout(() => m.classList.add("hit"), at));
          timers.push(
            setTimeout(() => {
              m.classList.remove("hit");
              m.classList.add("done");
              rows[i]?.classList.add("on");
            }, at + 750)
          );
          at += 1150;
        });
        timers.push(setTimeout(() => (replay.hidden = false), at));
      };
      if (reduce) {
        msgs.forEach((m) => m.classList.add("done"));
        rows.forEach((r) => r.classList.add("on"));
      } else {
        const o = new IntersectionObserver(
          (es) => {
            if (es[0].isIntersecting && !started) {
              started = true;
              run();
              o.disconnect();
            }
          },
          { threshold: 0.35 }
        );
        o.observe(shift);
        observers.push(o);
        replay.addEventListener("click", run, { signal });
      }
    }

    /* Recorrido: pestañas */
    const tabs = $$<HTMLButtonElement>(".t-tab");
    const panes = $$(".t-pane");
    const prog = $(".t-prog");
    const url = $("#t-url");
    if (tabs.length && prog) {
      const place = (i: number) => {
        const b = tabs[i];
        prog.style.height = `${b.offsetHeight}px`;
        prog.style.transform = `translateY(${b.offsetTop}px)`;
      };
      const sel = (i: number, focus?: boolean) => {
        tabs.forEach((b, k) => {
          const on = k === i;
          b.setAttribute("aria-selected", String(on));
          b.tabIndex = on ? 0 : -1;
        });
        panes.forEach((p, k) => {
          const on = k === i;
          p.classList.toggle("cur", on);
          p.inert = !on;
        });
        if (url) url.textContent = panes[i].dataset.url ?? "";
        if (focus) tabs[i].focus();
        if (matchMedia("(max-width:980px)").matches)
          tabs[i].scrollIntoView({ inline: "nearest", block: "nearest", behavior: reduce ? "auto" : "smooth" });
        requestAnimationFrame(() => place(i));
        timers.push(setTimeout(() => place(i), 460));
      };
      tabs.forEach((b, i) => {
        b.addEventListener("click", () => sel(i), { signal });
        b.addEventListener(
          "keydown",
          (e) => {
            const k = e.key;
            let n: number | null = null;
            if (k === "ArrowDown" || k === "ArrowRight") n = (i + 1) % tabs.length;
            if (k === "ArrowUp" || k === "ArrowLeft") n = (i - 1 + tabs.length) % tabs.length;
            if (k === "Home") n = 0;
            if (k === "End") n = tabs.length - 1;
            if (n !== null) {
              e.preventDefault();
              sel(n, true);
            }
          },
          { signal }
        );
      });
      sel(0);
      addEventListener("resize", () => place(tabs.findIndex((b) => b.getAttribute("aria-selected") === "true")), { signal });

      const mBtn = $<HTMLButtonElement>("#m-btn");
      mBtn?.addEventListener(
        "click",
        () => {
          if (mBtn.disabled) return;
          mBtn.disabled = true;
          mBtn.classList.add("is-done");
          $("#m-sw")?.classList.add("flip");
          $$("#mat .tr .sw").forEach((s, k) => timers.push(setTimeout(() => s.classList.add("flip"), reduce ? 0 : 120 * k)));
          const p = $("#m-pend");
          const a = $("#m-act");
          if (p) p.textContent = "0";
          if (a) a.textContent = "26";
        },
        { signal }
      );
      const cBtn = $<HTMLButtonElement>("#c-btn");
      const prog2 = $("#c-prog");
      cBtn?.addEventListener(
        "click",
        () => {
          if (cBtn.disabled) return;
          cBtn.disabled = true;
          const done = () => {
            cBtn.classList.add("is-done");
            $("#c-sw")?.classList.add("flip");
            if (prog2) prog2.style.transform = "none";
          };
          if (reduce || !prog2) return done();
          prog2.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], {
            duration: 1100,
            easing: "cubic-bezier(0.77,0,0.175,1)",
            fill: "forwards",
          }).onfinish = done;
        },
        { signal }
      );
    }

    /* Certificado: color, revocación, registro */
    const sw = $$<HTMLButtonElement>("#sw button");
    const mc = $("#mc");
    if (sw.length && mc) {
      const pick = (b: HTMLButtonElement, focus?: boolean) => {
        sw.forEach((x) => {
          const on = x === b;
          x.setAttribute("aria-checked", String(on));
          x.tabIndex = on ? 0 : -1;
        });
        mc.style.setProperty("--acc", b.style.getPropertyValue("--c"));
        if (focus) b.focus();
      };
      sw.forEach((b, i) => {
        b.addEventListener("click", () => pick(b), { signal });
        b.addEventListener(
          "keydown",
          (e) => {
            const d = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
            if (d) {
              e.preventDefault();
              pick(sw[(i + d + sw.length) % sw.length], true);
            }
          },
          { signal }
        );
      });
    }
    const rv = $<HTMLButtonElement>("#rv");
    rv?.addEventListener(
      "click",
      () => {
        const on = rv.getAttribute("aria-checked") !== "true";
        rv.setAttribute("aria-checked", String(on));
        $("#rv-sw")?.classList.toggle("flip", on);
        if (rv.lastChild) rv.lastChild.textContent = on ? "Restituir certificado" : "Revocar certificado";
      },
      { signal }
    );
    const vlog = $("#vlog");
    if (vlog) {
      const items = $$("#vlog li");
      const o = new IntersectionObserver(
        (es) => {
          if (es[0].isIntersecting) {
            items.forEach((li, k) => timers.push(setTimeout(() => li.classList.add("show"), reduce ? 0 : 180 * k)));
            o.disconnect();
          }
        },
        { threshold: 0.4 }
      );
      o.observe(vlog);
      observers.push(o);
    }

    wireFaqAccordions(".faq details", signal);

    return () => {
      ac.abort();
      observers.forEach((o) => o.disconnect());
      timers.forEach(clearTimeout);
    };
  }, []);
  return null;
}
