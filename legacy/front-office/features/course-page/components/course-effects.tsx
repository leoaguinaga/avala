"use client";

import { useEffect } from "react";
import { wireFaqAccordions } from "@/components/avala/site/faq-accordion";

/** Secciones que entran al llegar y acordeones con altura animada (temario y preguntas). */
export function CourseEffects() {
  useEffect(() => {
    const ac = new AbortController();
    wireFaqAccordions(".pg-curso .blk", ac.signal, ".body");
    wireFaqAccordions(".pg-curso .faq details", ac.signal, "p");

    const secs = document.querySelectorAll<HTMLElement>(".pg-curso .sec");
    const io = new IntersectionObserver(
      (es) =>
        es.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add("in");
            io.unobserve(e.target);
          }
        }),
      { rootMargin: "0px 0px -12% 0px" }
    );
    secs.forEach((s) => io.observe(s));
    return () => {
      ac.abort();
      io.disconnect();
    };
  }, []);
  return null;
}
