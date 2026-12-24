# Rediseño de naves del jugador

Propuestas vectoriales (SVG) para las 12 naves de `js/data/ships.js`, tomando como guía la perspectiva cenital
y la paleta viva de `img_references/same_perspective.jpg` (carpeta local, no versionada).

- `index.html` — galería con las 12 naves y una prueba de lectura a tamaño de juego.
- `svg/<id>.svg` — una nave por archivo (el `id` coincide con la clave de `G.data.ships`).
- `generar.js` — genera todo: `node diseno_naves/generar.js`. Para retocar una nave, edita su función `draw`.

## Criterios estéticos
- **Orientación**: proa hacia +x, igual que el ángulo 0 del juego. Unidades ≈ 2,4 × las del juego (escala 0,42 en el canvas).
- **Contorno negro grueso** (1,8 u) en toda la silueta: separa la nave de cualquier fondo, como en la referencia.
- **Metal oscuro + acento vivo**: el casco es gris acero; alas y paneles llevan el color propio de cada nave
  (el de `ships.js`, saturado para que no se vea pastel). Tres tonos por color: luz, base, sombra.
- **Luz desde arriba**: la mitad inferior de cada pieza es un reflejo oscurecido (filtro `#shade`), da volumen sin texturas.
- **Llamas** brillantes y cálidas (amarillo-naranja); cian para tecnología alienígena/eléctrica (Aurora, Tesla)
  y violeta para las de distorsión espacial (Umbral, Vórtice).
- **Cabina** violeta oscuro con reflejo blanco, constante en toda la flota (identidad común).
- **Silueta por rol**: cada nave se reconoce por su forma antes que por su color (dardo, lanza, delta, tanque,
  horquilla, nodriza, fortaleza, media luna, bobinas, cápsula, cuña, hojas invertidas).
- Los sistemas son visibles: misiles, torretas, hangares de vants, anillo de salto, núcleo de nova, bobinas.
