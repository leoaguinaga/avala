Rediseña el logo de Avala. Partimos de cero: descarta las 3 propuestas anteriores (pedestal, ascenso, sello). Las tres eran el mismo "Avala" en una grotesca estándar con cambios mínimos en la «a» y la «l», y la A del ícono era una A de fuente sin ninguna idea propia.

## Qué es Avala
Plataforma B2B (Perú) donde organizaciones dictan cursos y emiten certificados verificables. Avala respalda: «avalar» es garantizar que algo es auténtico. La plataforma es una base neutra que aparece junto al logo de la organización cliente, en la interfaz y en el certificado PDF.

## Decisión de marca
1. **El logo es el nombre.** Wordmark «Avala» (inicial mayúscula, resto en minúscula). No hay un ícono aparte delante del nombre.
2. **La A tiene peso propio.** La A es un glifo diseñado con una idea, no la A de una fuente. Dentro del wordmark tiene que destacar (por forma, construcción o gesto), y sola tiene que funcionar como ícono, favicon y sello. La A del ícono y la del wordmark son la misma pieza.
3. **«vala» es tranquila.** Las otras cuatro letras son sobrias y coherentes con la UI (Geist), con un peso entre medio y semibold, para que el protagonismo sea de la A. Ajusta el espaciado a mano: la A no puede verse como si estuviera pegada a la palabra.

## Rutas para la A (explora al menos 4, muy distintas entre sí)
- **A que respalda:** un trazo de la A (pierna derecha o travesaño) se prolonga por debajo o detrás de «vala», como una rúbrica o una base que sostiene la palabra. La A literalmente avala al resto.
- **Ligadura Av:** la pierna derecha de la A y el primer trazo de la «v» comparten diagonal o se tocan, formando una unidad Av reconocible.
- **Travesaño con intención:** el travesaño se reemplaza por un gesto propio (un corte, un desplazamiento, un trazo que cruza o sale de la letra). Insinúa la verificación sin dibujar un check genérico.
- **Espacio negativo:** la contraforma de la A (el triángulo interior o el hueco bajo el travesaño) forma una figura con sentido (sello, punta, pedestal) que se lea en 16 px.
- **Contraste de construcción:** la A es sólida o geométrica (por ejemplo, ápice plano y piernas con un corte en stencil) frente a una «vala» más ligera.
Si se te ocurre una ruta mejor que alguna de estas, reemplázala, pero justifícala en una línea.

## Restricciones
- Monocromo: carbón cálido `#1C1C1A` sobre lienzo `#F3F2EE`, y la versión invertida para modo oscuro. Sin degradados, sombras, 3D ni brillos.
- Nada de birretes, libros, diplomas, escudos heráldicos ni mascotas. Tampoco un check de app evidente.
- La A sola tiene que leerse a 16 px sin que se cierren los huecos, y el wordmark a 88 px de ancho.
- Dibuja las letras como contornos propios en SVG (paths limpios, sin `<text>` ni fuentes cargadas). No basta con exportar una fuente existente.
- Las rutas tienen que diferenciarse en la A. Si al taparle el nombre dos propuestas se ven iguales, no cuentan como dos.

## Entregable
Una sola página HTML de presentación (archivo local, sin dependencias externas) con:
1. Una tarjeta por ruta: nombre de la ruta, la idea en una frase, wordmark en claro y oscuro, y la A sola en grande (512 px).
2. Una fila de prueba por ruta: A a 16, 32 y 64 px; app icon cuadrado redondeado; wordmark en un encabezado de app junto a un logo de cliente ficticio; firma «Validado por Avala» en el pie de un certificado.
3. Al final, un comparativo de las A solas una al lado de la otra.
Guarda cada SVG por separado en `docs/brand/avala-propuestas-v2/`, nombrado `avala-<ruta>-{wordmark,a}-{claro,oscuro}.svg`.

No afines ninguna ruta todavía: primero elijo una y después la refinamos (espaciado óptico, área de respeto, tamaño mínimo).
