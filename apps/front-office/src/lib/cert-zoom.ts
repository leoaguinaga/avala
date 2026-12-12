/**
 * «Ver de cerca» del certificado de ejemplo en la página de un curso: el certificado pequeño crece
 * hasta el <dialog id="cert-zoom"> (FLIP con WAAPI) y se encoge de vuelta al cerrar. En el diálogo
 * se escribe un nombre y se ve en vivo, también en el certificado pequeño al volver.
 */
export function wireCertZoom() {
  const dlg = document.querySelector<HTMLDialogElement>("#cert-zoom");
  const opener = document.querySelector<HTMLButtonElement>("[data-cert-open]");
  const big = dlg?.querySelector<HTMLElement>("[data-cert-big]");
  const frame = opener?.parentElement;
  const small = frame?.querySelector<HTMLElement>("[data-slot=cert]");
  const ui = dlg?.querySelector<HTMLElement>("[data-cert-ui]");
  const closeBtn = dlg?.querySelector<HTMLElement>("[data-close]");
  const input = dlg?.querySelector<HTMLInputElement>("[data-cert-name]");
  if (!dlg || !opener || !frame || !big || !small || !ui || !closeBtn || !input) return;

  const ease = "cubic-bezier(.16,1,.3,1)";
  const reduce = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
  const names = [big, small].flatMap((c) => [
    ...c.querySelectorAll<HTMLElement>("[data-slot=name]"),
  ]);
  const placeholder = names[0]?.textContent ?? "";
  // La banda de microtexto repite «nombre · código»: se rehace con el nombre escrito.
  const micros = [big, small].flatMap((c) => [
    ...c.querySelectorAll<HTMLElement>("[data-slot=micro]"),
  ]);
  const code = micros[0]?.textContent?.split(" · ")[1]?.trim() ?? "";
  let busy = false;

  // Del rectángulo del certificado pequeño al del grande: translate + scale desde la esquina.
  const flip = () => {
    const a = small.getBoundingClientRect();
    const b = big.getBoundingClientRect();
    const s = a.width / b.width;
    return `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${s})`;
  };
  const fade = (el: Element, from: number, to: number, ms: number, delay = 0) =>
    el.animate({ opacity: [from, to] }, { duration: ms, delay, easing: "ease-out", fill: "both" });

  const open = () => {
    if (busy || dlg.open) return;
    // Sin inclinación mientras está abierto: al volver encaja en su sitio y después se inclina.
    frame.setAttribute("data-zoomed", "");
    dlg.showModal();
    input.focus({ preventScroll: true });
    if (reduce()) return;
    busy = true;
    small.style.visibility = "hidden";
    const grow = big.animate(
      [
        { transform: flip(), transformOrigin: "0 0" },
        { transform: "none", transformOrigin: "0 0" },
      ],
      {
        duration: 620,
        easing: ease,
      },
    );
    dlg.animate(
      { opacity: [0, 1] },
      { duration: 320, easing: "ease-out", pseudoElement: "::backdrop" },
    );
    [ui, closeBtn].forEach((el) => fade(el, 0, 1, 320, 260).finished.then((a) => a.cancel()));
    grow.finished.then(() => {
      small.style.visibility = "";
      busy = false;
    });
  };

  const close = () => {
    if (busy || !dlg.open) return;
    if (reduce()) return dlg.close();
    busy = true;
    small.style.visibility = "hidden";
    [ui, closeBtn].forEach((el) => fade(el, 1, 0, 160));
    dlg.animate(
      { opacity: [1, 0] },
      { duration: 380, easing: "ease-in", fill: "forwards", pseudoElement: "::backdrop" },
    );
    big
      .animate(
        [
          { transform: "none", transformOrigin: "0 0" },
          { transform: flip(), transformOrigin: "0 0" },
        ],
        {
          duration: 460,
          easing: ease,
          fill: "forwards",
        },
      )
      .finished.then(() => {
        small.style.visibility = "";
        dlg.close();
        // Quita los `fill` para la próxima apertura.
        dlg.getAnimations({ subtree: true }).forEach((a) => a.cancel());
        busy = false;
      });
  };

  input.addEventListener("input", () => {
    const v = input.value.trim();
    names.forEach((n) => {
      n.textContent = v || placeholder;
      n.style.color = v ? "#111" : "";
    });
    micros.forEach((m) => {
      m.textContent = Array(8)
        .fill(`${v || placeholder} · ${code}`)
        .join(" · ");
    });
  });

  opener.addEventListener("click", open);
  closeBtn.addEventListener("click", close);
  dlg.addEventListener("cancel", (e) => {
    e.preventDefault();
    close();
  });
  dlg.querySelector("[data-backdrop]")?.addEventListener("click", (e) => {
    if (e.target === e.currentTarget) close();
  });
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") close();
  });
  dlg.addEventListener("close", () => {
    frame.removeAttribute("data-zoomed");
    opener.focus({ preventScroll: true });
  });
}
