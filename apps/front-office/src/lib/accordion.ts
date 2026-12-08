/**
 * Acordeones <details> con altura animada (WAAPI). Cada <details data-acc> necesita un hijo
 * [data-acc-body]; mientras se cierra lleva data-closing para que el ícono vuelva a su sitio.
 */
export function wireAccordions(root: ParentNode = document) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ease = "cubic-bezier(0.23,1,0.32,1)";
  root.querySelectorAll<HTMLDetailsElement>("details[data-acc]").forEach((d) => {
    const sm = d.querySelector("summary");
    const body = d.querySelector<HTMLElement>("[data-acc-body]");
    if (!sm || !body) return;
    let anim: Animation | null = null;
    sm.addEventListener("click", (e) => {
      if (reduce) return;
      e.preventDefault();
      anim?.cancel();
      if (!d.open || d.hasAttribute("data-closing")) {
        d.removeAttribute("data-closing");
        d.open = true;
        const h = body.offsetHeight;
        anim = body.animate(
          [
            { height: "0px", opacity: 0, transform: "translateY(-6px)" },
            { height: `${h}px`, opacity: 1, transform: "none" },
          ],
          { duration: 380, easing: ease },
        );
        anim.onfinish = () => (anim = null);
      } else {
        d.setAttribute("data-closing", "");
        const h = body.offsetHeight;
        anim = body.animate(
          [
            { height: `${h}px`, opacity: 1 },
            { height: "0px", opacity: 0 },
          ],
          { duration: 240, easing: ease },
        );
        anim.onfinish = () => {
          d.open = false;
          d.removeAttribute("data-closing");
          anim = null;
        };
      }
    });
  });
}

/** Marca con data-in cada elemento [data-reveal] (o el selector dado) al entrar en pantalla. */
export function wireReveal(selector = "[data-reveal]", options?: IntersectionObserverInit) {
  const io = new IntersectionObserver(
    (es) =>
      es.forEach((e) => {
        if (e.isIntersecting) {
          e.target.setAttribute("data-in", "");
          io.unobserve(e.target);
        }
      }),
    options ?? { rootMargin: "0px 0px -12% 0px" },
  );
  document.querySelectorAll(selector).forEach((s) => io.observe(s));
}
