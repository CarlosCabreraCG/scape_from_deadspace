# Módulo: enemigos (`js/enemies/`)
| Archivo | Contenido |
|---|---|
| `base.js` | `G.Enemy`: estado, `update`, `takeDamage`, `transform`, `die`, `draw` |
| `ai.js` | `G.AI`: comportamientos (`chaser`, `kiteShooter`, `drifter`, `support`, `stalker`), `fireWeapon`, `shoot` |
| `abilities.js` | `G.EnemyAbilities`: habilidades especiales (~290 líneas; usar Grep por nombre) |
| `shapes.js` | `G.EnemyShapes`: dibujo de cada enemigo (una función por tipo) |
| `mines.js` | `G.Mines`: minas |

Datos: `js/data/enemies.js` (`G.data.enemies`, `enemyOrder`, `mines`, `levelScale`, `hardenedMult`) y `js/data/codex.js`.
**Para añadir un enemigo:** entrada en `data/enemies.js` + función de dibujo en `shapes.js` (+ comportamiento en `ai.js`/`abilities.js` si es nuevo) + códice si procede.
Spawns: `game.spawnEnemy(defId, x, y)` (en `game.js`) y `mission/waves.js`; no editar desde aquí sin preguntar.
Diseño (solo si hace falta, por sección con Grep): `DISENO.md` §3.

## Notas (Fase 7)
- Un enemigo puede ir **pegado** a otro: `e.parent` + `offX/offY` (torretas, Égida acoplada). Se declara en `def.children` de la nodriza y lo crea `Game.spawnEnemy`.
- `def.ability2` = segunda habilidad (estado en `e.ab2`, se ejecuta con `Enemy.runAbility`). `spawner.groups` = varios tipos de cría.
- Legionarios: `G.AI.legion`/`legionHit` en `ai.js`; la copia de nave la hace `Game.setupLegion`. Los campos dinámicos del enemigo se **declaran en el constructor de `base.js`** (rendimiento).


## Notas (embestida)
- `def.osc` (Strain): `G.AI.oscillator` alterna perseguidor (vector perfecto) y precipitador (2-3 embestidas con error de puntería). Por unidad: `e.osc`, `e.mode`, `e.hold` (quieto, lo mueve el guion), `e.noSuicide`, `e.speedMult`. Strains latentes: `e.rock` + `e.emerge(game)`; `game.strains.alert()` despierta a los cercanos.
