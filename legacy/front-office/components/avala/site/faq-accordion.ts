/** Acordeones <details> con altura animada (WAAPI), como en los prototipos. */
export function wireFaqAccordions(selector: string, signal: AbortSignal, bodySelector = "p") {
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.querySelectorAll<HTMLDetailsElement>(selector).forEach((d) => {
    const sm = d.querySelector("summary");
    const body = d.querySelector<HTMLElement>(bodySelector);
    if (!sm || !body) return;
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
      { signal }
    );
  });
}
