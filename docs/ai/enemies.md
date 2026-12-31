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
- Legionarios: `G.AI.legion`/`legionHit` en `ai.js`; la copia de nave (mejoras, armas, habilidades, vants) está en `mirror.js` (`G.Mirror`, para `legion.mirror`; `dmgFactor` ajusta su daño, `regen` cura en combate). `def.legion.strains = { interval, first, count, max, range }` (Vástago) lanza Strains como misiles ya en modo precipitador (`G.AI.launchStrains`); `dodgeEvery` ajusta la esquiva. Los campos dinámicos del enemigo se **declaran en el constructor de `base.js`** (rendimiento).


## Notas (Vórtice, Marcador y PI por baja)
- Vórtice: cañones gemelos (`weapon.twin` + `gap`, con `pattern`); su pozo atrae a jugador y aliados, sin barrera, y se debilita cada segundo (`G.data.vortexPull`, `world/hazards.js`).
- Marcador: `ability2: 'brood'` (`G.EnemyAbilities.brood`), ciclo continuo → oleada mayor → pausa; tiempos, tamaños y tope en `def.brood`.
- PI por baja: campo `research` de cada enemigo (`data/enemies.js`) × `G.data.research.killMult` (`data/progression.js`); se suma en `Enemy.die`. Crías de nodrizas y Vórtices de jefe dan 0.

## Notas (Mega-strain)
- `strainMega`: `osc.catchUp` (acelera si el jugador se aleja), `contactSlow`, 4-5 embestidas. Sustituye Strains según `missionDef.megaStrain` (0–1) en `Game.spawnEnemy`. Despierto, no se congela al quedar lejos (`Chunks.relentless`).

## Notas (Vástago)
- `matchSpeed` (en `kiteShooter`): usa `player.topSpeed/topAccel` en vez de `def.speed`. Dispara con `pattern: [{ lead: 1 }]`. Los legionarios de una oleada nunca toman a un aliado como objetivo.

## Notas (Cirial, Arpón y Réplica: nivel 8)
- `cirial` (antes `bulbo`; el guardado y `codexAlias` lo convierten): IA `G.AI.cirial`, datos en `def.sow`, estado en `e.cir` = `{ gen, state, t, k, hp0 }`. `spore` → `grow` (quieto, crece) → `chase` → `sow` (se para y expulsa 4-5 crías). `sizes` fija el tamaño y el número de generaciones (4; la última no se reproduce); `max` es el tope de vivos. El radio, el casco y la explosión (`fuse`) van con el tamaño. Las crías heredan `tag` y `target` y no dan créditos ni PI.
- `harpoon.retry` y `chargeMove` son opcionales (el Arpón integrado del Behemot usa los valores antiguos).
- Réplica: `legion.tough` (casco mínimo = `def.hp`, `minDps` de cañones) y `legion.smart` (puntería adelantada, `G.Mirror.incoming` para esquivar balas, `G.Mirror.tactics` para la distancia). `matchSpeed: 'min'` = nunca más lenta que el jugador. `game.mirrorPlain` (arena S6, `legionArena.copyHull`) desactiva `tough`. El Heraldo no usa ninguno de los dos.

## Notas (embestida)
- `def.osc` (Strain): `G.AI.oscillator` alterna perseguidor (vector perfecto) y precipitador (2-3 embestidas con error de puntería). Por unidad: `e.osc`, `e.mode`, `e.hold` (quieto, lo mueve el guion), `e.noSuicide`, `e.speedMult`. Strains latentes: `e.rock` + `e.emerge(game)`; `game.strains.alert()` despierta a los cercanos.

## Notas (nivel 3: Cardo y persecución)
- `weapon.pattern` (Cardo): ciclo de disparos `{ speedMult, dmgMult, spreadMult, lead, wait }`. `lead` (0–1) apunta por delante del movimiento del objetivo (`G.AI.leadAngle`); `wait` multiplica el intervalo hasta el siguiente. Estado por unidad: `e.shotI`, `e.waitMult`.
- `def.chase = { boost, ramp, giveUp, fade, slack }` (Espina y Cardo, en `kiteShooter`): si el jugador supera la distancia máxima de combate acelera hasta `boost`×; si se aleja más de `giveUp` px de más, cae a `slack`× (pierde el ritmo). `G.AI.chaseMult`. El radio activo de los chunks no cambia (ver `world/chunks.js`).
- Enemigos de práctica del nivel de pruebas (`dianaMovil` con IA `wanderer`, `dianaStrain`, `dianaEspina`).

- Lumen (reforzado): `turnRate` del haz 150°/s, `delay` 0,2 s, longitud 1100, 26 dps, `keepDistance` [600,820], 80 de casco y 150 de velocidad.

## Notas (Hidra y Superhidra: cilios)
- `ability2: 'cilia'` + `def.cilia` (`data/enemies.js`): melena de `count` pelos que dibuja la forma `hidra`; cada `interval` s, `lashes` de ellos avisan (`warn`) y se estiran hasta `reach` px, entre la posición del jugador y la prevista a `lead` s. Tocarlos hace `dmg` y aplica `emp` (sin boost, salto, escudo Q, especial ni misiles). Un golpe por ataque; el escudo activo o la inmunidad lo anulan. Solo afectan al jugador.
- Matriz Artillera: 6 torretas, `fringe` (cilios fijos, solo dibujo: `G.drawFringe`, compartido con la Hidra) y `ability2: 'mines'` con `minSpeed` (solo suelta minas en movimiento, por detrás). `keepDistance` en la IA `drifter`: se acerca a esa franja y la rodea.
- `superHidra`: misma forma con `heads: 5`. Sale en m07 (oleadas 5 y 8) y en la arena desde la 12.

## Megaparásito
`megaParasito` (`attach.shakes/shakeGap/jam`): pegado al casco aplica el estado `jam` (`ship.jammed`: ni cañones ni misiles ni rayo) 1,5 s cada 3,5 s. `Game.detachParasites()` cuenta un impulso por uso (dash, boost, salto, escudo o especial) si pasaron 2 s desde el anterior; al tercero lo suelta. La torreta y los vants pueden matarlo.

## Égida y Macro-acechador
- `egida` (habilidad `aegis`, datos en `def.aegis`): recibe 1/`armor` del daño salvo mientras ayuda (`ab.helping`). `guard`: +200 de escudo (`guardHp`/`guardT`) a 4 aliados. `dome`: cúpula hexagonal; `Enemy.isDomed(game)` = inmune salvo que el jugador esté dentro (no cubre a jefes). La `egidaAcoplada` de la Simbionte conserva `shieldAura` (mitad de daño).
- `macroAcechador` (IA `macroStalker`, datos en `def.ambush`): `approach` (espalda) → `charge` → suelta Acechadores → `linger` (visible) → `retreat`.
