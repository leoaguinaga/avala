# 001 — Entrada y salida del despiece del certificado

- **Status**: DONE (2026-12-07)
- **Commit**: sin git (el proyecto no es un repositorio)
- **Severity**: MEDIUM
- **Category**: Easing & duration · Performance · Missed opportunities · Accessibility
- **Estimated scope**: 1 archivo (`docs/propuestas/landing.html`), ~60 líneas de CSS y ~25 de JS

## Problem

La sección «Cada parte del certificado cuenta una parte del curso» (`docs/propuestas/landing.html`) tiene un certificado fijo y cuatro pasos. Así se mueve hoy:

```css
/* landing.html:127-128 — current */
[data-part]{transition:opacity .5s var(--ease),filter .5s var(--ease)}
.cert[data-focus] [data-part]{opacity:.14;filter:blur(.15cqw) saturate(.3)}
/* landing.html:158-159 — current */
.step{...;opacity:.3;transition:opacity .5s var(--ease)}
.step.on{opacity:1}
```

```js
/* landing.html:650 — current */
},{rootMargin:'-45% 0px -45% 0px'});
```

1. **Transición simétrica y plana.** El paso entra y sale con la misma curva y la misma duración (500 ms), y solo cambia la opacidad del bloque entero. Nada llega: el título, el texto y el panel aparecen de golpe y a la vez.
2. **El resaltado salta.** El recuadro azul de la parte activa (`background-color` y `box-shadow`) no tiene transición, así que aparece de golpe, mientras todo lo demás se desvanece en 500 ms.
3. **Costo.** Se transiciona `filter: blur() saturate()` en unos 15 elementos a la vez. Es caro en Safari y deja todo el certificado lechoso durante el cambio.
4. **Oportunidad perdida.** El certificado fijo nunca se mueve. El despiece pide una «cámara» que se acerque a la parte de la que se habla, como en las páginas de producto de Apple.
5. **Movimiento reducido.** El bloque `prefers-reduced-motion` anula todas las transiciones (`transition:none`), incluida la opacidad, que ayuda a entender qué parte está activa.
6. **Móvil.** Los recortes de cada paso son estáticos: la parte resaltada ya está encendida antes de que el recorte entre en pantalla.

## Target

Tokens, extendiendo los de `:root`:

```css
--ease-out: cubic-bezier(0.23, 1, 0.32, 1);
--ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
```

- **Entrada de un paso** (`.step.on`): el título, el texto y el panel entran en escalonado de 60 ms, desde `opacity:0; transform:translateY(16px); filter:blur(4px)` a reposo, en 600 ms con `--ease-out`. Es una sección de marketing explicativa, así que se permite más de 300 ms. Cada fila del panel entra en escalonado de 40 ms, después del panel.
- **Salida de un paso**: solo opacidad a 0.28 en 220 ms con `--ease-out` y sin desplazamiento. La salida es rápida y la entrada, deliberada (timing asimétrico).
- **Cámara del certificado**: el certificado fijo se acerca a la parte activa con `transform: translate() scale(1.18)` dentro de un marco con `overflow:hidden`, y cambia de parte en 900 ms con `--ease-in-out`. El transform se aplica directo al `.cert`, no mediante variables del padre.
- **Partes**: las inactivas quedan solo en `opacity:.16`, sin `filter`. La activa sube a 1 en 450 ms con `--ease-out` y 120 ms de retraso, para que se encienda cuando la cámara ya llegó. El recuadro de resaltado anima `background-color` y `box-shadow` en 450 ms.
- **Activación**: banda de `rootMargin:'-40% 0px -40% 0px'`. El paso activo solo cambia cuando otro paso entra en la banda, así que nunca queda vacío.
- **Móvil**: cada recorte pasa de apagado a resaltado cuando entra en pantalla (IntersectionObserver con umbral 0.6), con la misma curva de 450 ms.
- **Reduced motion**: se quitan el traslado, el blur y la cámara; se mantienen las transiciones de opacidad de 200 ms.

## Verification

- A 1440 px, con scroll lento: cada paso entra escalonado y el anterior se apaga sin moverse; la cámara viaja a la parte nueva y esa parte se enciende al final.
- Con scroll rápido de arriba abajo: ningún estado queda a medias y la cámara se retoma desde donde estaba (son transiciones, no keyframes).
- En DevTools → Rendering → `prefers-reduced-motion: reduce`: no hay movimiento y la opacidad sigue cambiando.
- A 390 px: los recortes se encienden al entrar en pantalla.
