/**
 * Corre `init` cuando el contenido de una server island ya está en el DOM. Los <script> de la
 * página se ejecutan antes de que llegue la isla: esperan a que aparezca `selector`.
 */
export function onIsland(selector: string, init: (el: HTMLElement) => void) {
  const found = document.querySelector<HTMLElement>(selector);
  if (found) return init(found);
  const mo = new MutationObserver(() => {
    const el = document.querySelector<HTMLElement>(selector);
    if (!el) return;
    mo.disconnect();
    init(el);
  });
  mo.observe(document.body, { childList: true, subtree: true });
}

/**
 * Corre `wire` una vez por cada elemento que coincide con `selector`, ahora y cuando aparezca más
 * tarde (contenido de una server island). Para scripts de componentes que se usan dentro de islas.
 */
export function eachElement<E extends Element = HTMLElement>(
  selector: string,
  wire: (el: E) => void,
) {
  const done = new WeakSet<Element>();
  const scan = () =>
    document.querySelectorAll<E>(selector).forEach((el) => {
      if (done.has(el)) return;
      done.add(el);
      wire(el);
    });
  scan();
  new MutationObserver(scan).observe(document.body, { childList: true, subtree: true });
}
