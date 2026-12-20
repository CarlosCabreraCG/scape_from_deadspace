# Módulo: misiones (`js/mission/`, `js/data/missions/`)
| Archivo | Contenido |
|---|---|
| `mission.js` | `G.Mission` + `G.MissionSteps` (tipos de paso, cada uno documentado en el encabezado del archivo): `goto`, `snapshot/restore` (puntos de control), objetivos secundarios |
| `dialogue.js` | `G.Dialogue` (radio, máquina de escribir) y `G.data.speakers` |
| `allies.js` | `G.MissionAlly` (cápsulas/lanzaderas a escoltar/defender) |
| `waves.js` | `G.WaveDirector` y `G.data.waveSets` / `arenaCosts` |
| `data/missions/*.js` | Una misión por archivo: mapa + `G.data.missionDefs[id]` (pasos, diálogos, oleadas) |

**Añadir misión:** crear `js/data/missions/<id>.js`, registrarlo en `index.html` (antes de `js/world/`) y en `js/data/campaign.js` (catálogo, requisitos, recompensas). Usa `m03.js` como plantilla.
Lee primero solo el encabezado de `mission.js` (líneas 1–~60) y el paso concreto con Grep; no lo abras entero.
Pregunta antes de mirar: `js/game.js`, `js/app.js`, `js/enemies/`, `docs`/`DISENO.md` (guion de niveles: §6, por nivel).

## Notas (Fase 7)
- Pasos nuevos: `mineField`, `rings`, `surviveTime`, `allyHp`; `surviveWaves` admite `guard`; `collect` admite `weak`.
- Aliados: `base` (con torretas), `freighter`, `pod`. Secundarias repetibles en `data/missions/side.js` (`kind: 'side'`, `level: 'progress'`).
- Las misiones 7, 8 y D2 exigen la 6 (Fase 8): en pruebas, `progress.completeMission('m06')`.

## Notas (Fase 9)
- Pasos: `scanTerminal`, `deliver`, `asilMode`, `asilCall`, `ensureBoss` (jefe + flota + oscuridad con punto de control), `waitBoss`. Definición de misión: `asil: 'always'|'locked'`, `dark: true`.
- Aliados: `asil`, `wing`, `torpedo`. Misiones del Acto III/IV en `act3.js` y `act4.js` (+ la Supervivencia `sv`).


## Notas (nivel 1 reescrito)
- `js/mission/steps_m01.js`: pasos `lockWeapons`, `reachY`, `scanPulse`, `strainField`, `propulsion`, `blackBox` (secundaria con progreso en `m.vars.bb`), `blackBoxEvent`. `findPoi` admite `hint` (flecha). POIs con `hidden` / `scanOnly` / `glow` (esquirlas) en `data/maps.js` y `world/map.js`.
- `js/mission/strains.js` (`G.StrainDirector`, `game.strains`): individuales (a veces escondidos en asteroides), hordas y dispersos, siempre en el borde de los 11 × 11 cuadros. Mapa con `wildEnemies: false` apaga los enemigos del anillo.
- Fin de misión: ya no se congela; la nave pasa a `safe` (sin daño) y sigue controlable. `game.startPropulsion()` bloquea el control (animación del motor experimental).
- Bitácoras (`data/logs.js`): los objetos de `G.data.logItems` desbloquean textos en `data.logs`. Aún no hay pantalla de lectura.

- Mapas: `def.layout(map, sortie)` recoloca POI al crear la partida (nivel 1: restos aleatorios, guardados en `sortie.m01Layout`). Diálogos: tercer elemento de línea = tiempo en pantalla; `dialogue.skipTo(n)`; paso `dialogue` con `skipWhen: 'scan'`; paso `ambush` (Strains perseguidores cerca del jugador). Ver `docs.md` > "Control de tiempos de diálogos".
- Objetivo compuesto: un secundario con `overlay(s, m, g, o)` añade su línea al objetivo principal (caja negra: "Recogiendo caja negra" + % + círculo en `objective.zones`) hasta recogerla o hasta `scanPulse` con `hideBlackBox`. Paso `shardsAtDeath` (esquirlas donde murió el primer Strain). El reintento del nivel 1 vuelve al punto de control justo antes del segundo escaneo.

## Notas (nivel 2 reescrito)
- `js/mission/steps_m02.js`: `introFight` (intro con enemigos desde la línea 4 y Espinas tras la 6), `hiddenStrains` (Strains en asteroides, `strains.hidden`), `wave` (oleada con etiqueta, se vence para seguir). El envío de paquetes es un `channel` con `say`.
- `m02`: 3 puntos aleatorios (`layout`, guardados en `sortie.m02Layout`), cada uno más arriba; `scanRange` 1700 para que un escaneo no descubra el siguiente. Escombros = POI `shard` ocultos; cajas negras = pickups ocultos opcionales (el imán las recoge al revelarse). Puntos de control: la oleada y el tercer punto. El último escaneo espera 3 s antes de la escena final.
- Espina (`data/enemies.js`): débil y de disparos fuertes; al 20 % de vida muta en `strain` (normal, oscilante) con `onLowHp.hpMult` × vida. Vale para todos los niveles. `strains.ambush(n, min, max, tag)` admite etiqueta.

## Notas (ajustes niveles 1 y 2)
- `blackBoxEvent` (m01): tras el aviso de colisión, si el jugador salió de la zona y está a `approachDist` px, el Strain (aún `hold`) avanza muy lento (`vSlow` fijo según la distancia de ese momento). Si lo toca corta el diálogo (`skipTo`) y suena `hitSay` (cañones en `hitUnlockAtLine`).
- m02: tras la intro, `meetEnemy` + `scanPulse` obligatorio + `meetAlloy` antes del primer punto. `channelFight` (steps_m02.js): `channel` cuyo contador no se pausa al hablar, con `events: [{ at, say, wave, waveAt }]` en orden; el diálogo solo suena sin hostiles cerca, la oleada sale al acabar de hablar, el contador se detiene mientras vive y queda en 90 % hasta cumplir todas las oleadas. El envío final es signalA → oleada 1 → descanso → signalB → oleada 2 → descanso → signalC. Ojo: `def.text` pisa el objetivo del paso, por eso `channelFight` no lo usa.

## Notas (nivel 3 = `d1`: BISMO y campo de pruebas)
- Se reescribió `data/missions/d1.js` (id `d1`, tipo `rest`; el título del catálogo es "BISMO y campo de pruebas"). Flujo: intro (firmas en los cascos) → BISMO (Okafor, Liza, Marco) → Farlon (vants acoplados, hangar) → campo de tiro (dianas móviles → drones que imitan Strain/Espina) → Okafor sobre las especificaciones → simulador de vants (otra ronda) → cierre de Okafor: muestras orgánicas, siguiente misión = destruir una criatura y traer sus restos.
- Enemigos de práctica (`data/enemies.js`): `dianaMovil` (IA `wanderer`, deambula en `wander.radius`), `dianaStrain` y `dianaEspina` (copias casi inofensivas; se spawnean con `holo: true`). Hablante nuevo: `farlon` (`mission/dialogue.js`).
- Mapa 10000 × 8000 con `wildEnemies: false` (solo hay imitaciones). Los lugares están lejos a propósito para que los diálogos (`wait: false`) suenen durante cada trayecto. `layout` suelta créditos por la ruta solo si `sortie.firstTime !== false` (`G.App.startSortie` lo pone con `!progress.isDone(id)`): no hay créditos infinitos al repetir. Los vants se acoplan solo al llegar al simulador.
- Pendiente de decidir: renumerar la campaña (este nivel hoy sigue como `d1`; `m03` sigue siendo Halley-9).
