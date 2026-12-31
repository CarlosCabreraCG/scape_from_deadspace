# Estado de las fases 7 a 10

Las Fases 0–10 de [`DISENO.md`](DISENO.md) (sección 9) están terminadas y probadas (`node tests/run_all.js`). Este documento recoge lo que falta, qué hay ya preparado en el código para cada fase y las decisiones tomadas hasta ahora.

**Regla de trabajo:** cada fase termina **jugable**, con sus pruebas en `tests/faseN.test.js` y con todas las pruebas anteriores en verde.

---

## Fase 5: Hangar, economía y guardado ✅

Hecha y probada (`tests/fase5.test.js`). Resumen de lo que hay:
- `js/app.js` (`G.App`): pantallas `menu → hangar → mission → result → hangar`. `startSortie(id)` prepara `G.Game` (nave, mejoras, nivel, mapa, oleadas, dificultad) y `endSortie(reason)` pasa lo conseguido al guardado.
- `js/meta/progress.js` (`G.Progress`): créditos, naves, mejoras, misiones, fragmentos, códice y opciones. Cada cambio se guarda al momento (`js/core/save.js`, `localStorage`).
- Datos: `js/data/upgrades.js`, `campaign.js` (catálogo de las 20 misiones con requisitos y recompensas), `codex.js`, `progression.js`; precios y desbloqueos en `ships.js`.
- UI: `js/ui/widgets.js` (`G.UI`) y `js/ui/menus.js` (`G.Screens`: menú, hangar con 5 pestañas, resultados y pausa).
- **Simulador de combate:** oleadas infinitas (`arena`) en el mapa `sandbox`; puede quedarse como modo de práctica o pasar a ser el modo Supervivencia (Fase 9).
- Teclas de prueba en el hangar (solo con `?dev`, Fase 10): **F8** completa la misión seleccionada, **F9** da 1000 créditos.

## Fase 6: Motor de misiones y Acto I ✅

Hecha y probada (`tests/fase6.test.js`: las misiones 1, 2, D1 y 3 se recorren de principio a fin, con muertes, fracasos y reintentos). Resumen:
- `js/mission/mission.js` (`G.Mission`, `G.MissionSteps`): recorre los `steps` de `G.data.missionDefs[id]`. Tipos de paso: `dialogue`, `reachArea`, `findPoi`, `channel`, `collect`, `require`, `pickup`, `spawn`, `killAll`, `boss`, `surviveWaves`, `waves`, `defend`, `escort`, `timer`, `wait`, `freeRoam`, `any`, `all`, `enableRadar`, `blips`, `discover`, `toast`, `call`, `end`. Cada uno documenta sus campos en el propio archivo. Campos comunes: `text`, `say` (diálogo sin esperar) y `checkpoint`.
- **Objetivos secundarios:** `secondary: [{ id, text, credits, step }]` en la definición. Se cobran al momento y una sola vez por salida (`game.sortie.secondaryDone`, que sobrevive a los reintentos).
- `js/mission/dialogue.js` (`G.Dialogue`): radio con retrato de texto (`G.data.speakers`) y máquina de escribir. No pausa, salvo las líneas de escena (`scene: true`), que congelan la acción. Enter completa la línea o pasa a la siguiente.
- `js/mission/allies.js` (`G.MissionAlly`): cápsulas y lanzaderas que defender o escoltar (`game.allies`).
- **Puntos de control:** al empezar un paso con `checkpoint: true` se guarda una foto (paso, inventario, radar, POIs, objetos del mapa, posición, vants prestados). Enter tras morir o fracasar reanuda desde ahí (`Game.retry`).
- **Pantallas:** el HUD muestra el objetivo con contador y cuenta atrás, los secundarios, la barra de jefe (paso `boss`) y los avisos de MISIÓN CUMPLIDA / FALLIDA. Los resultados muestran la recompensa, los secundarios, las naves desbloqueadas y el motivo del fracaso.
- **Misiones:** datos en `js/data/missions/` (mapa, oleadas propias, pasos y diálogos en el mismo archivo). El simulador también es un guion (`G.data.simulator.steps`); `sandbox.js` ya no existe.
- **Enemigos nuevos:** Strain de élite (nivel 1), Matriz Enjambre provisional (secundario del nivel 2, ver Fase 7) y dianas (D1). Las misiones pueden crear enemigos dormidos (`dormant`), hologramas (`holo`: sin créditos ni códice) y con etiqueta (`tag`: no se borran por estar lejos).

**Para añadir una misión:** crear `js/data/missions/<id>.js` con su mapa y `G.data.missionDefs[id]`, y añadirlo a `index.html` antes de `js/world/`. El hangar la deja lanzar en cuanto existe. La prueba "Todos los pasos, diálogos, oleadas, POI y personajes existen" de `fase6.test.js` revisa todas las definiciones.

## Fase 7: Nodrizas, legionarios y Acto II ✅

Hecha y probada (`tests/fase7.test.js`). Resumen:
- **Nodrizas** (DISENO 3.3): Enjambre, Artillera (2 torretas de 60 HP), Focal (haz de 360° cada 10 s, 15 DPS), Sembradora (campo de minas) y Simbionte (Égida pegada que reduce el daño a la mitad). Las aberturas (×1,5 de daño al generar) y el tope de crías vivas están en `spawner` (`js/data/enemies.js`).
  - `spawner.groups` permite varios tipos de cría (y `type` puede ser una lista: Lumen **o** Marcador); `max` es el tope total.
  - `def.children` hace nacer enemigos **pegados** a la nodriza (`Enemy.parent`, `offX/offY`): torretas (`ai: 'turret'`) y Égida acoplada. Mueren con ella y no chocan ni se separan.
  - `def.ability2` da una segunda habilidad (estado en `e.ab2`): la Focal usa `sweepBeam` y la Sembradora `mines`.
- **Legionarios I y II** (DISENO 3.4), `G.AI.legion` (envuelve a `kiteShooter`): esquiva lateral, teletransporte al ser acorralado, boost, escudo Q con más de 30 de daño en 1 s (daño ×0,15 durante 2,5 s) y escudo pasivo que se regenera. `legionario2` copia la mejor nave del jugador (`game.mirrorShip`, la pone `G.App`): casco, escudo, velocidad y teletransporte (o boost si no lo tiene), y lleva 2 vants (`dronLegion`, `ai: 'wingman'`). Llevan nombre propio en pantalla (`def.title`). El Legionario III queda para la Fase 9 (las piezas ya están).
- **Misiones nuevas** (`js/data/missions/`): `m04`, `m05`, `d2`, `m07`, `m08` y `side.js` (5 secundarias). La 6 sigue siendo la Fase 8: **mientras no exista, las misiones 7, 8 y D2 quedan bloqueadas en el hangar** (cada una exige la anterior de la lista); en las pruebas se salta con `progress.completeMission('m06')`.
- **Pasos nuevos** (`js/mission/mission.js`): `mineField` (minas permanentes), `rings` (circuito de anillos sin armas, `player.weaponsLocked`), `surviveTime` (paga por minuto), `allyHp` (secundario "la base termina con más del X %"), y `guard` en `surviveWaves` (fracasa si cae el aliado). `collect` acepta `weak: true`: la pieza solo se ve tras escanear a menos de 450 px; el escaneo lejano solo marca una zona aproximada (`pk.hint`).
- **Aliados nuevos** (`js/mission/allies.js`): `base` (Módulo Kinsa: 5000 de casco y torretas propias con puntería anticipada), `freighter` y `pod`.
- **Secundarias** (`kind: 'side'`, `repeatable`, `level: 'progress'`): s1 Chatarreo, s2 Escolta de carguero, s3 Cacería (la nodriza depende del progreso: `G.data.huntMatrix`), s4 Pilotaje (bonus por tiempo) y s5 Supervivencia (150 cr/min, 5 min). Disponibles tras la misión 3 y siempre pagan; la recompensa sube con el progreso (`Progress.rewardCredits`: `credits + perLevel·(nivel−3)`).
- **Fragmentos:** Colmena = 3 en el secundario de la 4; Bastión = 1 en la 5, 1 en la 7 y 1 en el secundario de la 8. `bankSortie` los suma al acabar la salida (también si se falla).
- Varias correcciones de motor: `WorldMap.clearAsteroids` (rehace la rejilla de colisiones; despeja anillos, objetos y la ruta de las escoltas porque los aliados no esquivan asteroides) y los campos dinámicos de `G.Enemy` se declaran en el constructor (si no, el rendimiento cae).

**Limitaciones conocidas de esta fase:** las habilidades especiales de los enemigos siguen apuntando solo al jugador (aunque `e.target` sea la base); el hangar aún dice "no se puede jugar" para las misiones sin guion (6, 9+).

---

## Fase 8: Jefes masivos ✅

Hecha y probada (`tests/fase8.test.js`: estructura, 3 fases, ataques, regeneración, misiones 6, 9 y 11 de principio a fin y dibujo sin errores). Guía para el asistente: `docs/ai/bosses.md`. Resumen:
- `js/bosses/bossbase.js` (`G.Boss`): el jefe es un cuerpo "fantasma" (los disparos lo atraviesan) con **partes destruibles** pegadas (placas, núcleos, torretas). Su vida es la suma de los núcleos y la barra de jefe sale sola (`bossBar` por `tag`). Fases por % de vida de los núcleos (60 % y 25 %), avisos visuales (cono del haz, franja de la carga, círculo del grito, anillo del núcleo abierto) y sacudidas de cámara.
- **Leviatán** (niveles 6 y 9): 6 placas de 300, núcleo de 2000 que solo se expone en ventanas de 4 s cada 12 s, 4 torretas Espina; haz frontal de 120° (40 DPS, aviso de 1,5 s), esporas, Strains por los costados, Vórtice cada 20 s (fase 2) y pulso disruptor + ×1,5 de ritmo (fase 3).
- **Behemot** (nivel 11): 3 núcleos de 1800 protegidos por placas de 400 que se regeneran a los 20 s, 2 Arpones integrados, anillo de minas gravitatorias, Grito (desactiva 4 s) y carga a 600 px/s con 1,5 s de aviso. Le escoltan 2 Égidas y la Réplica entra en la fase 2.
- **Misión 6:** paso `torpedoRun` (cuenta atrás de 4:30 = energía del Leviatán, 3 torpedos). El Torpedo de Túnel es un aliado `torpedo` que se lanza con Espacio, vuela a 300 px/s y las torretas lo apuntan; solo mata si el núcleo está abierto. Se gana y se pierde por tiempo o por quedarse sin torpedos. **Decisión:** 3 torpedos y no 1.
- **Misión 9:** dos Leviatanes (el segundo llega al bajar el primero del 50 %, paso `waitBoss`) y **Asil guionizada** (aliado `asil`: orbita al jugador y dispara). La invocación completa con la tecla C sigue siendo la Fase 9.
- **Misión 11:** Behemot + Réplica (mini-jefe). Enemigos endurecidos.
- Códice: `G.data.codexOrder` (enemigos normales + jefes). Los jefes no entran en `enemyOrder` (selector de pruebas y prueba de rendimiento).
- Cambios de motor: `Enemy.immune/open/damageMult/ghost`, `def.noHit`, `Enemy.parent` para partes, `G.AI.inert`, `ship.missilesLocked`.

**Limitaciones conocidas:** las misiones 9 y 11 siguen bloqueadas en el hangar hasta que existan sus anteriores (D3 y 10, Fase 9); en las pruebas se completan con `completeMission`. El cuerpo del jefe no choca con el jugador (se puede volar por encima); solo las partes y la carga hacen daño.

---

## Fase 9: Asil y Actos III–IV ✅

Hecha y probada (`tests/fase9.test.js`: Asil, oscuridad, Heraldo, Progenitoras, hielo, misiones D3, 10 y 12–17 de principio a fin, créditos finales y Supervivencia). Resumen:
- **Asil** (`js/player/asil.js`, `G.AsilControl` en `game.asil`): tecla **C**, 40 s en el mapa y 90 s de enfriamiento (HUD abajo a la derecha). Lanza de luz perforante de 35 (`Projectile.pierce`), domo de 150 durante 5 s (una vez por invocación, al bajar el casco del 50 %) y señuelo para el 30 % de los enemigos (`Enemy.target`, `Enemy.decoy`). Si su vida llega a 0 se retira y entra en enfriamiento; no muere. El guion fija el modo con `asil: 'always' | 'locked'` en la definición de la misión (12 y 17: siempre presente; 16: bloqueada). Se desbloquea con la misión D3 (`flags.asil`, tutorial con el paso `asilCall`).
- **Espacio Oscuro** (`js/world/dark.js`, `G.Dark`): visión de 700 px con viñeta; el escaneo y la luz de los disparos y de Asil abren huecos. Se activa con `dark: true` en el mapa (Acto IV) o `g.dark` (la 17 lo alterna por fases). Las flechas de borde solo señalan lo escaneado.
- **Legionario III — Heraldo** (`legionario3`): 130 % de la Aurora (casco y escudo ×1,3), teletransporte, escudo Q, misiles autoguiados y 3 vants; bajo el 40 % llama a 2 Réplicas.
- **Progenitoras** (`js/data/bosses.js`, mismo sistema de jefes): Alfa (4 úteros de 600 que producen Matrices, corazón de 3000, 8 torretas Lumen), Beta (3 faros-ancla que se regeneran a los 15 s; eclosiona un Leviatán a los 6 min, con cuenta atrás en el HUD) y **Corazón Oscuro** (3 fases: coraza → oscuridad y Acechadores → colapso: absorbe criaturas para curarse, cordones y el núcleo solo cae con el último Torpedo de Túnel, que se repone cada 20 s si falla). Los jefes aceptan partes que aparecen en una fase (`cfg.phase`), regeneración por parte (`regen`, `untilPhase`) y extras (`hatch`, `stalkers`, `absorb`).
- **Hielo** (misión 10): `asteroids.iceFrac` en el mapa; los asteroides de hielo tienen 60 de vida, sueltan 1–3 cubos, cada cubo ralentiza un 3 % (máx. 10 a la vez, `Game.canCollect`) y se entregan con el paso `deliver`. **Decisión:** tras los 20 cubos la misión espera 45 s por si se quiere cumplir el secundario (30 en total).
- **Misiones** (`js/data/missions/act3.js`, `act4.js`): D3, 10, 12, 13, 14 (terminales con `scanTerminal`), 15, 16 (5 Vórtices-ancla) y 17 (puntos de control por fase con el paso `ensureBoss`, que rehace el jefe con `startHp`; flota humana = aliados `wing`).
- **Final y post-juego:** al ganar la 17 se muestran los **créditos** (`G.Screens.credits`, `App.leaveResult`). La **Supervivencia infinita** (`sv`) se desbloquea tras la 17, con récord local de tiempo (`Progress.recordSurvival`).
- Rendimiento: la separación entre enemigos se procesa en pasos alternos y se declara `Enemy.ghost`/`decoy`... en el constructor.

**Limitaciones conocidas:** la prueba de rendimiento está al límite (~3,5 ms con 300 enemigos de todos los tipos, límite 4); el Torpedo de Túnel sigue siendo un aliado más (los enemigos que apuntan a aliados lo atacan); el "rayo tractor" de Asil en la fase 3 de la Reina es solo narrativo.

---

## Fase 10: Pulido y balance ✅

Hecha y probada (`tests/fase10.test.js`). Resumen:
- **Sonido** (`js/core/audio.js`, `G.Audio`): 16 efectos sintetizados con WebAudio (disparos, explosiones, impactos, misiles, escaneo, alarmas de jefe, recogida, Asil, victoria/derrota...). Los eventos del juego los disparan donde ocurren; `G.Audio.at(nombre, x, y)` atenúa por distancia al jugador y `play(nombre, intervalo)` evita repeticiones. Sin `AudioContext` (pruebas) es un no-op. El navegador exige un gesto previo: `main.js` llama a `G.Audio.resume()` en el primer clic o tecla. **Volumen** en Opciones (0/25/50/75/100 %), guardado en `options.volume` (60 % por defecto).
- **Dificultad** Fácil ×0,7 y Difícil ×1,3 de daño enemigo (opción del hangar desde la Fase 5; ahora con prueba de extremo a extremo).
- **Herramientas de prueba** (`Game.debugKeys()`, F3, F8/F9 y la línea "Pruebas" de la ayuda) desactivadas por defecto: solo con `?dev` en la URL o `localStorage 'darkspace.dev' = '1'` (`G.dev`). Las pruebas de Node que las usan ponen `G.dev = true`. **No hay que quitarlas a mano antes de publicar:** `node tools/build.js` genera `release/` sin ellas, porque elimina los bloques `// #dev` … `// #/dev` (ver README, "Versión final").
- **Rendimiento:** la prueba de 300 enemigos de todos los tipos va a ~3,1–3,6 ms/paso (límite 4) y el jefe final con 250 enemigos, Asil y la flota (más de 800 entidades) a ~2,4 ms/paso (límite 6). Se aligeró `Game.separateEnemies()` (la mitad de los enemigos por paso), se declararon todos los campos de `G.Enemy` en el constructor (evita objetos de formas distintas) y el cuerpo de los jefes se copia a `Enemy.ghost`.
- **Balance:** `node tests/balance.js [segundos] [repeticiones]` pilota cada nave con un bot sencillo en la arena a los niveles 1, 5, 10 y 15 y compara dificultades. Con el bot las ocho naves aguantan sin desajustes grandes y sin diferencias absurdas entre niveles, así que **no se han cambiado cifras de `DISENO.md`**; el bot es una referencia relativa, no un jugador experto, y los números definitivos necesitan partidas humanas.
- Revisión de la campaña completa en las pruebas: las 17 misiones principales, las 3 de descanso, las 5 secundarias y la Supervivencia se pueden lanzar, todo enemigo y jefe tiene forma y entrada de códice, y el hangar se construye para cada misión. (Esa prueba destapó que faltaban las entradas de códice de las Matrices y los Legionarios; ya están.)

**Sin hacer (opcional):** sprites finales. Cada forma está en `js/enemies/shapes.js`, `js/bosses/shapes.js` y `PlayerShip.draw`; los PNG irían orientados hacia la derecha (ángulo 0).

---

## Decisiones tomadas (donde DISENO.md no lo concretaba)

| Tema | Decisión |
|---|---|
| Vants al empezar | La nave sale con todos desplegados; el ciclo de despliegue solo repone los perdidos. |
| "En combate" (bot de reparación) | Daño recibido hace menos de 2 s, o algún enemigo a menos de 800 px. |
| Strain que choca con un vant | Explota contra el vant y da créditos como si lo hubiera matado el jugador. |
| Kamikazes que impactan (Strain, Cirial al llegar) | No dan créditos. |
| Bonus del Marcador | Se aplica a los Strains a menos de 700 px **del jugador**. |
| Salvas de 2 (esporas del Cardo, pulsos de la Hidra) | Un disparo directo y otro con anticipación. Con disparos en V, un jugador quieto no recibía ninguno. |
| Zona del Vórtice | Se centra en el jugador (con un desvío de hasta 60 px). Quien entra mientras está activa también queda atrapado. |
| Teletransporte bloqueado | Si el destino choca con un asteroide o con el muro del Vórtice, el salto se acorta hasta un punto válido. Si no hay ninguno, no se gasta. |
| Parásitos y escudo Q | No se pueden adherir mientras el escudo Q está activo. |
| Minas | Se activan a 45 px (más el radio del jugador); el efecto tiene radio 90. Los disparos del jugador las detonan. |
| Créditos | Solo por bajas, objetos recogidos y objetivos secundarios; los enemigos no sueltan objetos. |
| Fallar o abandonar una misión | Se cobran las bajas, los objetos y los secundarios cumplidos; la recompensa de la misión, solo al ganarla (y la primera vez). |
| Reintento | Enter tras morir o fracasar reanuda desde el último punto de control (o desde el principio si no hay). Lo conseguido en cada intento se suma al final. |
| Escenas | **Ningún diálogo congela al jugador ni la acción**, en ningún nivel. `scene: true` solo pone bandas de cine. |
| Nivel 1, "cientos de puntos rojos" | Son contactos de radar (`game.radarBlips`) que se acercan despacio y desaparecen a 1100 px, donde ya llegan las oleadas reales. |
| Nivel 1, ganar | Llegar al punto de salto **o** aguantar las 6 oleadas (DISENO 10). |
| Nivel 2, fin | La cuenta atrás de 6 min o las 5 muestras terminan la misión; con menos de 3 muestras, se falla. Las muestras están ocultas y solo aparecen al escanearlas. |
| Nivel 3, defensa | La cuenta de 45 s de cada cápsula solo avanza con el jugador a menos de 550 px. Tras la tercera, se descargan datos (8 s), la estación colapsa y hay que escoltar a la lanzadera hasta el salto (avanza solo con el jugador cerca). |
| D1, vants | El simulador presta 3 vants a cualquier nave durante la misión; los enemigos son hologramas (¼ de daño, sin créditos ni códice). |

## Cambios posteriores a la Fase 10 (mandan sobre lo de arriba)

- **Asil:** 8 s en el mapa (antes 40), ondas destructivas en área y 8 rayos continuos en vez de lanza y disparos. Siempre presente en las misiones 12 y 17, con el 12 % de su daño.
- **Leviatán:** dos anillos de rocas que giran y se regeneran a los 14 s y un ejército de Strains y Strains de élite cada 26 s. El del nivel 6 no los lleva (contrarreloj).
- **Misión 6:** sin Torpedo de Túnel; el Leviatán se destruye a disparos en 5 min.
- **Misión 9:** cerco de 5 oleadas → gemelos con oleadas sin fin y visita breve de Asil → contraataque de 4 oleadas con dos Vástagos.
- **Misión 10:** guarniciones, oleadas sin fin (más duras desde los 10 cubos) y asalto final con una Réplica; ya no hay espera de 45 s.
- **Enemigos nuevos:** Megaparásito y Macro-acechador. **Égida** rehecha (coraza ×20, escudos de 200 y cúpula hexagonal).
- **Niveles 11–17:** Megaparásitos y Macro-acechadores en las oleadas y en el anillo exterior; los jefes (11, 13, 15 y 17 hasta la fase 2) traen emboscadas sin fin.
- **Bitácoras:** pestaña propia en el hangar y aviso en los resultados. Solo hay una escrita (ALDE).
- **`?dev`:** todas las misiones abiertas.

## Pendiente

- **Probar jugando** la dificultad de los niveles 7, 9, 10 y 11 (la Égida nueva también endurece el 7 y el 11). Solo están comprobados con pruebas automáticas, sin partidas humanas.
- El resto de lo abierto (rehacer niveles, historia de Axion/Halley-9) está en `DISENO.md`, sección 10.

## Limitaciones conocidas

- Los enemigos no esquivan asteroides: solo se les empuja fuera.
- Los enemigos a más de 5000 px del jugador (distancia Manhattan) se eliminan, salvo los que tienen etiqueta de misión (`tag`).
- Los guardias dormidos y la Matriz siguen al jugador por todo el mapa una vez despiertos.
- Los gráficos son formas vectoriales provisionales (el sonido es sintetizado).
- En ventanas muy estrechas, el texto de ayuda se ve muy pequeño.
