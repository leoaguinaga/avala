Elegimos la ruta **03 · Travesaño con intención** (`docs/brand/avala-propuestas-v2/avala-travesano-*.svg`). Las demás rutas quedan descartadas. Ahora refínala; no cambies la idea: el travesaño nace dentro de la A, sube en diagonal, cruza la pierna derecha y sobresale. Se lee como «A+» y como gesto de avance, y eso es lo que queremos conservar.

## Problemas detectados en la versión actual
1. **Arranque del travesaño.** El extremo izquierdo es un corte vertical que flota en la contraforma (x = 61,3) y no toca la pierna izquierda. En grande parece un error de construcción, no una decisión.
2. **Ángulo arbitrario.** Los 11° no se relacionan con ningún otro ángulo del logo.
3. **Remate derecho.** El extremo derecho también es un corte vertical (x = 124). Además, en el wordmark queda a unas 8 unidades de la «v», y con esa distancia la A y la v parecen a punto de tocarse.
4. **Espaciado desigual.** v→a ≈ 4,5, a→l ≈ 9,7 y l→a ≈ 8,2 unidades. Encima, el saliente del travesaño desplaza ópticamente el hueco entre la A y la v.
5. **Pesos sin relación.** Las piernas de la A miden ≈ 16 de grosor perpendicular, el travesaño 13,5 y la «l» 13,2. La A pesa más que «vala» (está bien que destaque), pero el travesaño no sigue ninguna regla.
6. **«vala» es genérica.** Las dos «a» son una grotesca estándar de doble piso, y la «l» (y = 18) sube por encima de la altura de la A (y = 22) y compite con ella.
7. **Ícono centrado por caja.** El ícono está centrado por bounding box (20–124 en 144), no ópticamente: la masa queda cargada a la izquierda.

## Qué hacer
**A. Travesaño.** Muestra una matriz de variantes lado a lado, en grande y a 16/32 px:
- Arranque: (a) flotante, con el corte paralelo a la pierna izquierda; (b) anclado a la pierna izquierda; (c) flotante y corto, apenas pasada la mitad de la contraforma.
- Ángulo: 8°, 11° y 14°. Propón uno que dialogue con algo concreto del logo (por ejemplo, la diagonal de la «v» o el corte superior de la «l»).
- Saliente derecho: 0,6×, 0,8× y 1× el grosor de la pierna.
- Remates: perpendiculares al trazo, no verticales.
Recomienda una combinación y explica por qué en una línea.

**B. Pesos.** Fija una regla explícita: grosor de las piernas de la A, grosor del travesaño (entre 0,8× y 0,85× la pierna, ajustado ópticamente para que no se vea más fino al ir inclinado) y grosor de los fustes de «vala». La A puede ser un paso más pesada que «vala», pero de forma deliberada.

**C. «vala».**
- Baja el ascendente de la «l» a la altura de la A (o, como máximo, 2 % por encima como overshoot óptico).
- Redibuja la «a» con terminales y una curva más propios, en la línea de Geist, sin volverla decorativa. Prueba una «a» de un piso y otra de doble piso en el wordmark completo.
- Ajusta un overshoot óptico en las curvas (≈ 1–1,5 % por encima de la altura x y por debajo de la línea base).

**D. Espaciado.** Hazlo óptico, no métrico. El hueco A→v se mide desde el saliente del travesaño: deja entre el remate y la «v» al menos el grosor de la pierna, para que se lea separado y nunca como ligadura. Iguala visualmente v·a, a·l y l·a.

**E. Ícono (A sola).**
- Centrado óptico en un lienzo de 144 (compensa la masa de las piernas frente al saliente).
- Para 16 px, haz una versión hinteada aparte: ajusta grosores y la apertura del ápice a la grilla de píxeles para que el travesaño no se empaste. Si hace falta, acorta el saliente solo en esa versión.
- App icon: A en lienzo `#F3F2EE` con radio estándar y su versión invertida sobre `#1C1C1A`.

## Restricciones (sin cambios)
- Monocromo: `#1C1C1A` / `#F3F2EE`. Sin degradados, sombras ni 3D.
- Contornos propios en SVG, sin `<text>` ni fuentes cargadas. Paths cerrados y limpios, con el menor número de nodos posible y coordenadas redondeadas a 2 decimales.

## Entregable
1. Una página HTML local (sin dependencias externas) con:
   - la matriz de variantes del travesaño (punto A) y tu recomendación marcada;
   - el wordmark final en claro y oscuro, en grande y a 88, 120 y 200 px de ancho;
   - la A sola a 16, 24, 32, 64 y 512 px, y el app icon;
   - pruebas de uso: encabezado de app junto a un logo de cliente ficticio, pie de certificado «Validado por Avala», pestaña del navegador con favicon;
   - una mini guía: área de respeto (unidad x basada en el grosor de la pierna de la A), tamaño mínimo del wordmark y la regla de cambiar a la A sola por debajo de ese tamaño;
   - una lámina de construcción: retícula, ángulo del travesaño, grosores y alturas (cap, x, overshoot) acotados.
2. SVG finales en `docs/brand/avala-final/`:
   `avala-wordmark-{claro,oscuro}.svg`, `avala-a-{claro,oscuro}.svg`, `avala-a-16-{claro,oscuro}.svg`, `avala-app-icon-{claro,oscuro}.svg`.
3. `favicon.ico` (16/32/48) y PNG de 180, 192 y 512 px en la misma carpeta.
