/**
 * Acordeones <details> con altura animada (WAAPI). Cada <details data-acc> necesita un hijo
 * [data-acc-body]; mientras se cierra lleva data-closing para que el ícono vuelva a su sitio.
 *
 * Se animan alto, padding vertical y opacidad juntos: con box-sizing border-box el alto no baja
 * del padding, y animar solo `height` dejaba el cuerpo trabado en el padding y luego saltaba.
 * Si se interrumpe a medio camino, la nueva animación arranca del estado visible, no de 0.
 */
export function wireAccordions(root: ParentNode = document) {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const ease = "cubic-bezier(0.32,0.72,0,1)";
  type Frame = Keyframe & { height: string; paddingTop: string; paddingBottom: string };
  const shut: Frame = { height: "0px", paddingTop: "0px", paddingBottom: "0px", opacity: 0 };

  root.querySelectorAll<HTMLDetailsElement>("details[data-acc]").forEach((d) => {
    const sm = d.querySelector("summary");
    const body = d.querySelector<HTMLElement>("[data-acc-body]");
    if (!sm || !body) return;
    let anim: Animation | null = null;

    // Lo que se ve ahora (a mitad de una animación, el valor animado).
    const now = (): Frame => {
      if (!d.open) return shut;
      const cs = getComputedStyle(body);
      return {
        height: `${body.getBoundingClientRect().height}px`,
        paddingTop: cs.paddingTop,
        paddingBottom: cs.paddingBottom,
        opacity: Number(cs.opacity),
      };
    };

    sm.addEventListener("click", (e) => {
      if (reduce) return;
      e.preventDefault();
      const from = now();
      anim?.cancel();
      anim = null;

      if (!d.open || d.hasAttribute("data-closing")) {
        d.removeAttribute("data-closing");
        d.open = true;
        const to = now(); // tamaño natural, ya sin animación encima
        const a = body.animate([from, to], { duration: 420, easing: ease });
        anim = a;
        a.onfinish = () => anim === a && (anim = null);
      } else {
        d.setAttribute("data-closing", "");
        const a = body.animate([from, shut], { duration: 300, easing: ease, fill: "forwards" });
        anim = a;
        a.onfinish = () => {
          if (anim !== a) return;
          d.open = false;
          d.removeAttribute("data-closing");
          a.cancel();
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
