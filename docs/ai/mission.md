# Módulo: misiones (`js/mission/`, `js/data/missions/`)

> S6 «Duelo con legionarios»: paso `legionArena` (`js/mission/steps_legion.js`), datos en `G.data.legionArena` (`side.js`). Con `?dev`, `startSortie(id, { dev: true })` usa las mejores naves y no guarda nada.
| Archivo | Contenido |
|---|---|
| `mission.js` | `G.Mission` + `G.MissionSteps` (tipos de paso, cada uno documentado en el encabezado del archivo): `goto`, `snapshot/restore` (puntos de control), objetivos secundarios |
| `dialogue.js` | `G.Dialogue` (radio, máquina de escribir) y `G.data.speakers` |
| `allies.js` | `G.MissionAlly` (cápsulas/lanzaderas a escoltar/defender) |
| `waves.js` | `G.WaveDirector` y `G.data.waveSets` / `arenaCosts`. Conjuntos con `loop` (sin fin), `quiet` (sin aviso) y `maxAlive` (tope de vivos), como `m06`. Grupo `last: true` (+ `say`): sale al caer los demás de la oleada y hay que derrotarlo, como los Vástagos de `m07` |
| `data/missions/*.js` | Una misión por archivo: mapa + `G.data.missionDefs[id]` (pasos, diálogos, oleadas) |

**Añadir misión:** crear `js/data/missions/<id>.js`, registrarlo en `index.html` (antes de `js/world/`) y en `js/data/campaign.js` (catálogo, requisitos, recompensas). Usa `m03.js` como plantilla.
Lee primero solo el encabezado de `mission.js` (líneas 1–~60) y el paso concreto con Grep; no lo abras entero.
Pregunta antes de mirar: `js/game.js`, `js/app.js`, `js/enemies/`, `docs`/`DISENO.md` (guion de niveles: §6, por nivel).

## Notas (Fase 7)
- Pasos nuevos: `mineField`, `rings`, `surviveTime`, `allyHp`; `surviveWaves` admite `guard`; `collect` admite `weak`.
- Aliados: `base` (con torretas), `freighter`, `pod`. Secundarias repetibles en `data/missions/side.js` (`kind: 'side'`, `level: 'progress'`).
- Las misiones 7, 8 y D2 exigen la 6 (Fase 8): en pruebas, `progress.completeMission('m06')`.

## Notas (cierre de nivel, piezas y Strains en asteroides)
- Diálogo de cierre: `{ type: 'dialogue', id, final: true }` : nada se congela (ningún diálogo lo hace, tampoco con `scene`), la nave queda `safe` y sin oleadas; al acabar, victoria.
- `collect` con `hold: { time, r, speed, trigger, waves }` (piezas Axion, m04/m05): al acercarse salta una emboscada; sin enemigos de ella, hay que estar quieto `time` s. Las oleadas generales esperan (`spawner.paused`).
- Strains escondidos al empezar: `G.data.rockStrains[mapa]` (`data/maps.js`) → `G.StrainDirector.scatter`. Llevan `e.ambient`; mientras `e.rock`, no se apuntan solos ni cuentan como hostiles.

## Notas (puntos de control)
- Al reintentar, jugador y aliados recuperan la vida que tenían al crearse el punto de control (`Mission.snapshot/restore`, `Game.savedAllyHp`). El casco del jugador, mínimo 1.

## Notas (Rastro Axion II: rescate)
- `escortRoute`: `leg.arrive: true` termina el paso al llegar, sin que el aliado salga de escena. Paso `recoverPod` (`steps_m03.js`): el aliado gira `time` s bajo oleadas y se retira solo.
- Aliado con `turrets` (`G.data.obregonTurrets` en `data/missions/m05.js`; lógica en `allies.js`).

## Notas (Fase 9)
- Pasos: `scanTerminal`, `deliver`, `asilMode`, `asilCall`, `ensureBoss` (jefe + flota + oscuridad con punto de control), `waitBoss`. Definición de misión: `asil: 'always'|'locked'`, `dark: true`.
- Asil (`allyKinds.asil`): `nova` (ondas en área) y `rays` (rayos continuos); se queda `G.data.asil.duration` s. En modo `always` su daño baja a `alwaysPower`. Cualquier aliado admite `stay` (s) y `stayMsg` para marcharse solo.
- `m10`: guarniciones (`m10Guard`), oleadas sin fin `m10` / `m10b` (desde 10 cubos) y asalto `m10final`. El punto de control guarda `game.delivered`.
- Aliados: `asil`, `wing`. Misiones del Acto III/IV en `act3.js` y `act4.js` (+ la Supervivencia `sv`).


## Notas (nivel 1 reescrito)
- `js/mission/steps_m01.js`: pasos `lockWeapons`, `reachY`, `scanPulse`, `strainField`, `propulsion`, `blackBox` (secundaria con progreso en `m.vars.bb`), `blackBoxEvent`. `findPoi` admite `hint` (flecha). POIs con `hidden` / `scanOnly` / `glow` (esquirlas) en `data/maps.js` y `world/map.js`.
- `js/mission/strains.js` (`G.StrainDirector`, `game.strains`): individuales (a veces escondidos en asteroides), hordas y dispersos, siempre en el borde de los 11 × 11 cuadros. Mapa con `wildEnemies: false` apaga los enemigos del anillo.
- Fin de misión: ya no se congela; la nave pasa a `safe` (sin daño) y sigue controlable. `game.startPropulsion()` bloquea el control (animación del motor experimental).
- Bitácoras (`data/logs.js`): los objetos de `G.data.logItems` desbloquean textos en `data.logs`. Se leen en la pestaña BITÁCORAS del hangar; `hint` dice cómo conseguirla.

- Mapas: `def.layout(map, sortie)` recoloca POI al crear la partida (nivel 1: restos aleatorios, guardados en `sortie.m01Layout`). Diálogos: tercer elemento de línea = tiempo en pantalla; `dialogue.skipTo(n)`; paso `dialogue` con `skipWhen: 'scan'`; paso `ambush` (Strains perseguidores cerca del jugador). Ver `docs.md` > "Control de tiempos de diálogos".
- Objetivo compuesto: un secundario con `overlay(s, m, g, o)` añade su línea al objetivo principal (caja negra: "Recogiendo caja negra" + % + círculo en `objective.zones`) hasta recogerla o hasta `scanPulse` con `hideBlackBox`. Paso `shardsAtDeath` (esquirlas donde murió el primer Strain). El reintento del nivel 1 vuelve al punto de control justo antes del segundo escaneo.

## Notas (nivel 2 reescrito)
- `js/mission/steps_m02.js`: `introFight` (intro con enemigos desde la línea 4 y Espinas tras la 6), `hiddenStrains` (Strains en asteroides, `strains.hidden`), `wave` (oleada con etiqueta, se vence para seguir). El envío de paquetes es un `channel` con `say`.
- `m02`: 3 puntos aleatorios (`layout`, guardados en `sortie.m02Layout`), cada uno más arriba; `scanRange` 1700 para que un escaneo no descubra el siguiente. Escombros = POI `shard` ocultos; cajas negras = pickups ocultos opcionales (el imán las recoge al revelarse). Puntos de control: la oleada y el tercer punto. El último escaneo espera 3 s antes de la escena final.
- Espina (`data/enemies.js`): débil y de disparos fuertes; al 20 % de vida muta en `strain` (normal, oscilante) con `onLowHp.hpMult` × vida. Vale para todos los niveles. `strains.ambush(n, min, max, tag)` admite etiqueta.

## Notas (ajustes niveles 1 y 2)
- `blackBoxEvent` (m01): tras el aviso de colisión, si el jugador salió de la zona y está a `approachDist` px, el Strain (aún `hold`) avanza muy lento (`vSlow` fijo según la distancia de ese momento). Si lo toca corta el diálogo (`skipTo`) y suena `hitSay` (cañones en `hitUnlockAtLine`).
- m02: tras la intro, `scanPulse` obligatorio con `say: 'meetEnemy'` (no bloquea: escanear durante el diálogo ya cumple) y `at: 'restos'` (posición de la última Espina, la guarda `introFight` en `m.vars.restos`; flecha + círculo) → `meetAlloy` → primer punto. `findPoi` y `scanPulse` admiten `zone` (radio del círculo amarillo).
- `channelFight` (steps_m02.js): `channel` cuyo contador nunca se detiene dentro del círculo. `events: [{ at, say }]` en orden; `flow: { talk, quiet }` hace llegar hostiles (pocos con diálogo, más sin él; datos en `m02.js`) solo mientras corre el contador. Ojo: `def.text` pisa el objetivo del paso, por eso `channelFight` no lo usa.

## Notas (nivel 3 = `d1`: BISMO y campo de pruebas)
- Se reescribió `data/missions/d1.js` (id `d1`, tipo `rest`; el título del catálogo es "BISMO y campo de pruebas"). Flujo: intro (firmas en los cascos) → BISMO (Okafor, Liza, Marco) → Farlon (vants acoplados, hangar) → campo de tiro (dianas móviles → drones que imitan Strain/Espina) → Okafor sobre las especificaciones → simulador de vants (otra ronda) → cierre de Okafor: muestras orgánicas, siguiente misión = destruir una criatura y traer sus restos.
- Enemigos de práctica (`data/enemies.js`): `dianaMovil` (IA `wanderer`, deambula en `wander.radius`), `dianaStrain` y `dianaEspina` (copias casi inofensivas; se spawnean con `holo: true`). Hablante nuevo: `farlon` (`mission/dialogue.js`).
- Mapa 10000 × 8000 con `wildEnemies: false` (solo hay imitaciones). Los lugares están lejos a propósito para que los diálogos (`wait: false`) suenen durante cada trayecto. `layout` suelta créditos por la ruta solo si `sortie.firstTime !== false` (`G.App.startSortie` lo pone con `!progress.isDone(id)`): no hay créditos infinitos al repetir. Los vants se acoplan solo al llegar al simulador.
- Decidido: la campaña no se renumera (`d1` y `m03` conservan ids y etiquetas).

## Notas (nivel 3 `m03` = Escolta del Obregon)
- Reemplaza a "Estación Halley-9" (mapa `obregon`, 12000 × 12000, `wildEnemies: false`). Ofelia (intro durante el vuelo) → encuentro con el Obregon (`meet`) → 4 pasos `escortRoute` (uno por tramo, con punto de control) → `outro` en escena.
- `escortRoute` (`mission/steps_m03.js`): el aliado (`kind: 'freighter'`, id `obregon`) recorre `legs: [{ to, waveSet, say, hold, final }]`. Con el jugador cerca (`leash`) avanza; atacan las oleadas del tramo. Al llegar las oleadas paran; cuando NO hay hostiles a < 2200 px y el jugador está junto a él suena `say`, hay un abordaje de `hold` s y arranca el siguiente tramo. Al reintentar el aliado reaparece en `ally.poi` (la parada anterior).
- Ojo con `Object.assign({}, dataAliado, poi)`: el `kind` del POI pisa el del aliado; copia solo `x, y`.
- Oleadas `m03a–d` incluyen Cardo. La campaña conserva los ids (`m03` desbloquea Umbral y Centinela). `m04` aún nombra a Halley-9 (pendiente de rehacer la historia).

### m03 Escolta del Obregon: acompañantes, suceso y ritmo (ajuste posterior)
- Aliado `escort` (`allies.js`): caza que orbita a otro aliado (`guard`, aquí el Obregon; si no existe, al jugador), dispara y puede morir (avisa "ha caído"). Datos en `G.data.m03Escorts` (Giovanni Rocha y Liza Coleman). `escortRoute` acepta `escorts:[...]` y los repone al empezar cada tramo si faltan (reintento); los tramos 3 y 4 solo llevan a Liza.
- `leg.events = [{ at, say, endSay, hits:[{target,type,n}] }]` (en `escortRoute`): al pasar la fracción `at` del recorrido, grupos de hostiles se lanzan contra acompañantes concretos (`e.target`); nadie muere por guion, se pueden salvar. En m03: Liza ← Strains/Espinas, Giovanni ← Lumen/Cardos; tramo 2 (leve), 3 (medio) y 4 (dos oleadas fuertes al final). El haz del Lumen sigue a su `target` (jugador o aliado).
- Oleadas m03a–d: 7-8 oleadas por tramo con `timeout` ~10 s, `clearAt` 4 y `after` 0,5: ataque continuo. El Obregon avanza a 95 px/s (antes 120).
- m03, estaciones: el Obregon recupera `stopHeal` (25 %) al llegar y, mientras el jugador está cerca, jugador y cazas de escolta se reparan `stopRepair` (8 % del casco máximo/s). Los escoltas caídos se anotan en `m.vars.fallen` y no regresan.
- m03, final: `leg.curve = { from, heading, radius, slow, tail, pulseTime, pulseSpeed }` (en `escortRoute`): sin destino; el aliado gira en curva hacia `heading` (90 = abajo) desde el rumbo `from`→aliado, sigue `slow` px y entra en fase `pulse` (motor de pulsos: `pulseSpeed` `pulseTime` s, `leg.pulseSay`) y sale de escena; sin diálogo final, la misión termina en éxito. `leg.startSay` suena al empezar el tramo; los `events` miden su progreso hasta el inicio de los pulsos.
- m03, salida (`leg.launch = { ready, ack, engine, pilot }` con `leg.curve`): al terminar el tramo recto el Obregon avisa (aliados inmunes: `MissionAlly.immune`), enciende su motor (`preSpeed`); cada escolta vivo dice `ack`/`engine` y enciende el suyo; el jugador es el último (`pilot`): `startPropulsion` + `player.safe` (animación como en m01, todos inmunes) y todos a `pulseSpeed` (`burst`) `pulseTime` s; luego todos salen de escena y la misión termina. Hasta su turno el jugador aún puede morir.
