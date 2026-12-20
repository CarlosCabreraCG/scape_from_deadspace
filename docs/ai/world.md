# Módulo: mundo (`js/world/`)
| Archivo | Contenido |
|---|---|
| `map.js` | `G.WorldMap` (~414 líneas): asteroides, pickups, POIs, colisiones, `raycast`, `isFree`, dibujo; `G.PoiShapes` |
| `projectiles.js` | `G.Projectiles`: balas de ambos bandos, efectos (`applyEffect`) |
| `missiles.js` | `G.Missiles`: misiles guiados y explosión |
| `particles.js` | `G.Particles`: `emit`, `burst`, `explosion` |
| `hazards.js` | `G.Hazards`: peligros ambientales |
| `scanner.js` | `G.Scanner`: escaneo (tecla F) |
| `starfield.js` | `G.Starfield`: fondo |

Datos: `js/data/maps.js` (mapas, estilos de POI/pickups, nombres de ítems) y mapas de misión en `js/data/missions/`.
Pregunta antes de mirar: `js/game.js` (quién llama a estos sistemas), `js/enemies/`, `js/player/`.

## Notas (Fase 7)
- `WorldMap.clearAsteroids(x, y, r)` quita asteroides y **rehace la rejilla** (es estática).
- Pickups `weak` (señal débil): el escaneo lejano solo da `pk.hint`; a menos de 450 px los revela (`scanner.js`).

## Notas (Fase 9)
- `js/world/dark.js` (`G.Dark`): visión limitada del Acto IV. Asteroides de hielo: `asteroids.iceFrac`, `hitAsteroid`, `damageAsteroid`.

## Notas (mundo ampliado y carga por cuadros)
- Config en `G.data.world` (`js/data/maps.js`): cuadro 500 px, anillo de 20 cuadros, 11 × 11 cargados (`activeRadius` 5), gracia 10 s, memoria `maxDormant`, contenido del anillo (`wild*`), fichas.
- `WorldMap`: `w`/`h` = ZONA DE MISIÓN (coordenadas de los guiones, sin cambios). Zona jugable = `minX..maxX`, `minY..maxY` (borde = línea roja difusa). `hardPad` = tope duro. `inPlayable(x,y)`. Exploración con origen en `(minX,minY)`.
- `js/world/chunks.js` (`G.Chunks`, `game.chunks`): `activeAt/isActive` (cuadros cargados), enemigos simples fuera -> `dormant` (se borran los más lejanos al pasar el tope), perennes (tag, jefes, partes, legionarios) se congelan; `populate` (créditos/reparación/enemigos deterministas por cuadro del anillo); `boundary` + `recallStep` (10 s de gracia y piloto automático).
- Fichas: `map.placeTokens`, pickup `item:'ficha'` con `tokenId`; se guardan en `data.tokens` (`Progress.tokenCount`). La nave de recompensa (`world.tokenReward`) está pendiente.
