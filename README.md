# Escape from Darkspace

Shooter espacial 2D con vista cenital, hecho en HTML5 Canvas y JavaScript puro, sin dependencias ni build.

- **Diseño completo** (historia, enemigos, naves, stats, 17 niveles): [`DISENO.md`](DISENO.md)
- **Qué falta y cómo continuar** (Fases 5–10): [`PENDIENTE.md`](PENDIENTE.md)

## Cómo jugar

Abre `index.html` con doble clic: funciona desde `file://`, sin servidor.

| Acción | Control |
|---|---|
| Moverse (con inercia) | W A S D |
| Apuntar / disparar | Ratón / clic izquierdo |
| Misiles | Espacio |
| Boost | Shift |
| Teletransporte | E |
| Escudo activable | Q |
| Vants: ataque automático / orden manual | R / clic derecho |
| Escanear | F |
| Mapa grande | M o Tab |
| Pausa | Esc |
| Ocultar la ayuda en pantalla | H |

Cada nave tiene sus propios sistemas, así que no todas responden a todas las teclas.

**Teclas de prueba (provisionales):**

| Tecla | Acción |
|---|---|
| Z / X | Elegir tipo de enemigo |
| G | Generar el enemigo elegido en el cursor |
| K | Borrar todos los enemigos |
| 1 / 2 | Generar un grupo de Strains / de Espinas |
| 3 | Oleadas on/off |
| 4 | Radar on/off |
| 5 / 6 / 7 / 8 | Estados de prueba: ralentizado / inhabilitado / EMP / atraído |
| F4 | Cambiar de nave |
| F3 | Panel de depuración |

## Estado

| Fase | Contenido | Estado |
|---|---|---|
| 0 | Base técnica: bucle a paso fijo, entrada, cámara, fondo con parallax, depuración | ✅ |
| 1 | Nave con inercia, cañón, Strain y Espina, colisiones, casco/escudo, muerte | ✅ |
| 2 | Mapa con límites, asteroides, POIs, objetos, minimapa, escaneo, radar, mapa grande, HUD | ✅ |
| 3 | Misiles, torreta, boost, teletransporte, escudo Q, bot de reparación, vants, estados alterados | ✅ |
| 4 | Los 14 enemigos, minas, peligros de área, oleadas, escalado por nivel | ✅ |
| 5–10 | Hangar y guardado, misiones, nodrizas, jefes, Asil, pulido | ⏳ ver [`PENDIENTE.md`](PENDIENTE.md) |

## Pruebas

Las pruebas de lógica no necesitan navegador; solo Node.js:

```
node tests/run_all.js
```

Simulan partidas con una entrada falsa y comprueban cada mecánica descrita en `DISENO.md` (inercia, escaneo, vants, cada enemigo, oleadas…). También incluyen una prueba de rendimiento: la lógica debe ir por debajo de 4 ms por paso con 300 enemigos.

## Estructura

```
index.html            carga los scripts en orden (scripts clásicos, namespace global G)
css/style.css
docs/                 imagen de referencia de la perspectiva
js/
  core/      utils, pool, spatialgrid, input, camera, loop, debug
  data/      ships, weapons (+ habilidades), enemies (+ minas), maps   ← solo datos, sin lógica
  world/     starfield, particles, projectiles, missiles, map (asteroides/POIs/objetos), scanner, hazards
  player/    weapons, abilities, drones (vants), ship
  enemies/   ai (movimiento), abilities (habilidades), shapes (dibujo), base (G.Enemy), mines
  mission/   waves (oleadas), sandbox (objetivos PROVISIONALES)
  ui/        minimap (+ mapa grande), hud
  game.js    estado de la partida y reglas de colisión
  main.js    punto de entrada
tests/       pruebas de lógica en Node
```

**Convenciones:**
- 1 unidad = 1 px con zoom 1. El eje Y apunta hacia abajo y el ángulo 0 es hacia la derecha.
- La lógica va a paso fijo de 1/60 s y el dibujo se interpola entre pasos.
- Al añadir un script, va en `index.html` en el orden correcto: datos antes que lógica y `game.js`/`main.js` al final.
