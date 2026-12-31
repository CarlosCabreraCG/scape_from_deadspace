# Escape from Darkspace

Shooter espacial 2D con vista cenital, hecho en HTML5 Canvas y JavaScript puro, sin dependencias ni build.

- **Diseño completo** (historia, enemigos, naves, stats, 17 niveles): [`DISENO.md`](DISENO.md)
- **Estado de las fases, decisiones y limitaciones**: [`PENDIENTE.md`](PENDIENTE.md)

## Cómo jugar

Abre `index.html` con doble clic: funciona desde `file://`, sin servidor. La partida se guarda sola en el navegador (`localStorage`).

| Acción | Control |
|---|---|
| Moverse (con inercia) | W A S D |
| Apuntar / disparar | Ratón / clic izquierdo |
| Misiles (o Torpedo de Túnel en las misiones 6 y 17) | Espacio |
| Boost | Shift |
| Teletransporte | E |
| Escudo activable | Q |
| Vants: interruptor de ataque automático (atacan al enemigo más cercano al cursor) | R |
| Escanear | F |
| Invocar a Asil (desde la misión D3) | C |
| Mapa grande | M o Tab |
| Pausa | Esc |
| Ocultar la ayuda en pantalla | H |
| Radio: completar la línea / pasar a la siguiente | Enter |
| Tras morir o fallar: reintentar desde el punto de control / volver al hangar | Enter / Esc |

Cada nave tiene sus propios sistemas, así que no todas responden a todas las teclas.

**Herramientas de prueba:** en la versión de desarrollo están desactivadas y se activan abriendo el juego con `?dev` en la dirección (`index.html?dev`) o con `localStorage.setItem('darkspace.dev', '1')`. La versión final (`release/`, ver [Versión final](#versión-final)) no las incluye:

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
| F8 / F9 (hangar) | Completar la misión seleccionada / +1000 créditos |

### Partida "completada" (todo desbloqueado, para comprobar el juego)

Abre el juego, pulsa **F12 → Consola**, pega esto y pulsa Enter (después recarga la página con F5 por si acaso):

```js
(() => {
  const p = G.app.progress, d = p.data;
  d.completed = G.data.campaign.filter((m) => m.kind === 'main' || m.kind === 'rest').map((m) => m.id); // misiones 1–17 y descansos
  d.ships = [...G.data.shipOrder];                               // todas las naves compradas
  d.currentShip = 'aurora';                                      // nave equipada (cámbiala en el hangar)
  d.credits = 999999;
  d.plans = { 'ship:colmena': 3, 'ship:bastion': 3 };
  Object.assign(d.flags, { asil: true, torpedo: true, ending: true });   // Asil (C), Torpedo de Túnel y final
  for (const s of d.ships) d.upgrades[s] = { weapons: 3, hull: 3, engines: 3, systems: 3 };   // mejoras al máximo
  for (const l in G.data.logs) d.logs[l] = true;                 // bitácoras
  p.save();
})();
```

- Con eso quedan abiertas todas las misiones (también la Supervivencia y las secundarias) y todas las naves.
- **Volver a empezar:** `localStorage.removeItem('escapeFromDarkspace.save')` y recarga (o `G.app.progress.newGame()`).
- **Más ligero:** con `index.html?dev` todas las misiones están abiertas. En el hangar, **F8** completa la misión seleccionada (y desbloquea lo que da) y **F9** suma 1000 créditos.
- Las fichas coleccionables (`data.tokens`) no se rellenan con este script.

**Sonido:** efectos sintetizados con WebAudio (sin archivos). El volumen se cambia en Opciones del hangar.

## Estado

| Fase | Contenido | Estado |
|---|---|---|
| 0 | Base técnica: bucle a paso fijo, entrada, cámara, fondo con parallax, depuración | ✅ |
| 1 | Nave con inercia, cañón, Strain y Espina, colisiones, casco/escudo, muerte | ✅ |
| 2 | Mapa con límites, asteroides, POIs, objetos, minimapa, escaneo, radar, mapa grande, HUD | ✅ |
| 3 | Misiles, torreta, boost, teletransporte, escudo Q, bot de reparación, vants, estados alterados | ✅ |
| 4 | Los 14 enemigos, minas, peligros de área, oleadas, escalado por nivel | ✅ |
| 5 | Menú, hangar (misiones, tienda, mejoras, códice, opciones), créditos, fragmentos, guardado | ✅ |
| 6 | Motor de misiones, radio con retratos, aliados (defensa y escolta), puntos de control, misiones 1, 2, D1 y 3 | ✅ |
| 7 | Las 5 Matrices, Legionarios I y II, misiones 4, 5, 7, 8, D2 y las 5 secundarias repetibles | ✅ |
| 8 | Jefes con partes destruibles: Leviatán y Behemot; misiones 6 (Torpedo de Túnel), 9 y 11 | ✅ |
| 9 | Asil (C), Espacio Oscuro, Heraldo, Progenitoras y Corazón Oscuro; misiones D3, 10, 12–17, créditos y Supervivencia | ✅ |
| 10 | Sonido, herramientas de prueba tras `?dev`, dificultad, balance y rendimiento | ✅ |

## Versión final

```
node tools/build.js
```

Genera la carpeta `release/` con todo lo necesario para jugar y **sin modo desarrollador**: `index.html`, `css/` y un único `js/darkspace.js`. Se abre con doble clic o se sube tal cual a un hosting estático, como GitHub Pages. La carpeta se borra y se regenera en cada compilación, así que no hay que editarla a mano.

El script:
- junta los scripts en el orden de `index.html`, sin `js/core/debug.js`;
- elimina todo el código entre `// #dev` y `// #/dev`: teclas de prueba, panel F3, F8/F9 del hangar, línea "Pruebas" de la ayuda y botón "LANZAR (DESARROLLADOR)";
- activa las líneas `// #release <código>`: `G.dev = false` fijo, así que `?dev` no hace nada;
- comprueba el resultado: sintaxis correcta y ningún rastro del modo desarrollador. Además arranca el juego en Node con un canvas falso y juega 5 s del simulador. Si algo falla, no da la compilación por buena.

**Código nuevo solo para desarrollo:** enciérralo entre `// #dev` y `// #/dev`, cada marcador en su propia línea. Lo que quede fuera tiene que funcionar sin ese bloque.

## Pruebas

Las pruebas de lógica no necesitan navegador; solo Node.js:

```
node tests/run_all.js
```

Simulan partidas con una entrada falsa y comprueban cada mecánica descrita en `DISENO.md` (inercia, escaneo, vants, cada enemigo, oleadas…). También incluyen pruebas de rendimiento: la lógica debe ir por debajo de 4 ms por paso con 300 enemigos de todos los tipos y por debajo de 6 ms con el jefe final, 250 enemigos, Asil y la flota (más de 800 entidades).

Para ver la curva de dificultad hay un bot de balance (no forma parte de las pruebas): `node tests/balance.js [segundos] [repeticiones]`.

## Estructura

```
index.html            carga los scripts en orden (scripts clásicos, namespace global G)
css/style.css
docs/                 imagen de referencia de la perspectiva
js/
  core/      utils (G.dev), pool, spatialgrid, input, camera, loop, debug, save, audio (WebAudio sintetizado)
  data/      ships, upgrades, weapons, enemies, codex, bosses, maps, campaign, progression   ← solo datos
    missions/  una por misión (m01…m17, d1…d3, side = 5 secundarias; act3/act4 agrupan las del final): mapa, oleadas, pasos y diálogos
  meta/      progress (economía y guardado)
  world/     starfield, particles, projectiles, missiles, map (asteroides/POIs/objetos), scanner, hazards, dark (visión limitada)
  player/    weapons, abilities, drones (vants), ship, asil (invocación con C)
  enemies/   ai (movimiento), abilities (habilidades), shapes (dibujo), base (G.Enemy), mines
  bosses/    bossbase (partes, fases y ataques de los jefes), shapes
  mission/   waves (oleadas), dialogue (radio), allies (cápsulas, lanzaderas), mission (motor de misiones)
  ui/        minimap (+ mapa grande), hud, widgets, menus (menú, hangar, resultados, pausa)
  game.js    estado de la partida y reglas de colisión
  app.js     pantallas: menú → hangar → misión → resultados
  main.js    punto de entrada
tests/       pruebas de lógica en Node
tools/       build.js: compila la versión final en release/
release/     versión final generada (no editar)
```

**Convenciones:**
- 1 unidad = 1 px con zoom 1. El eje Y apunta hacia abajo y el ángulo 0 es hacia la derecha.
- La lógica va a paso fijo de 1/60 s y el dibujo se interpola entre pasos.
- Al añadir un script, va en `index.html` en el orden correcto: datos antes que lógica y `game.js`/`main.js` al final.
