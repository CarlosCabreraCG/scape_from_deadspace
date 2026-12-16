# Pendiente: Fases 5 a 10

Las Fases 0–4 de [`DISENO.md`](DISENO.md) (sección 9) están terminadas y probadas (`node tests/run_all.js`). Este documento recoge lo que falta, qué hay ya preparado en el código para cada fase y las decisiones tomadas hasta ahora.

**Regla de trabajo:** cada fase termina **jugable**, con sus pruebas en `tests/faseN.test.js` y con todas las pruebas anteriores en verde.

---

## Fase 5: Hangar, economía y guardado

**Qué hacer**
- Menú principal y **hangar**: lista de misiones, tienda de naves, mejoras, códice de enemigos y opciones (DISENO 2.4, 2.7 y 7).
- **Mejoras:** 4 líneas por nave (Armamento, Casco, Motores, Sistemas), con 3 niveles cada una. Faltan los datos en `js/data/upgrades.js`.
- **Desbloqueos:** créditos para comprar, fragmentos de plano (3 por nave) y desbloqueos por historia.
- **Guardado** en `localStorage`: niveles completados, créditos, naves, mejoras, fragmentos y opciones (`js/core/save.js`).
- Máquina de estados de pantallas: `menu → hangar → mission → result → hangar`. Hoy `main.js` arranca directamente una partida.

**Qué hay ya en el código**
- `PlayerShip.dmgMult` y `PlayerShip.cdMult` ya se aplican a todas las armas y habilidades. Para la línea Armamento y la de Sistemas basta con asignarlos al crear la nave.
- Casco y Motores: modificar `hullMax`, `resist`, `maxSpeed` y `accel` en el constructor de `PlayerShip`.
- "+1 vant / +2 misiles" (línea Sistemas): `ship.drones.max` y `ship.missileAmmoMax`.
- `game.credits` y `game.inventory` ya existen; al terminar una misión hay que pasarlos al guardado.
- Los precios y el orden de las naves están en DISENO 4. Los stats están en `js/data/ships.js` (`G.data.shipOrder`).

**Criterio de aceptación:** se compra una nave, se mejora, se recarga la página y todo se conserva.

---

## Fase 6: Motor de misiones y Acto I

**Qué hacer**
- `js/mission/mission.js`: un motor que recorre `steps` con tipos de paso que tienen `start / update / isDone / isFailed`. Tipos: `dialogue`, `reachArea`, `collect`, `defend`, `escort`, `killAll`, `surviveWaves`, `timer`, `channel`, `boss`, `any`, `all`, `spawn`, `enableRadar`. Hay un ejemplo de formato en DISENO 8.
- `js/mission/dialogue.js`: radio con retrato y efecto máquina de escribir, sin pausar el juego (DISENO 7).
- Pantallas de victoria y derrota con recompensas, y reintento desde el último punto de control.
- Misiones **1, 2, D1 y 3** completas (DISENO 6). Los datos van en `js/data/missions/`.

**Qué hay ya en el código**
- **Sustituir `js/mission/sandbox.js` (PROVISIONAL)**: es una cadena de objetivos de prueba con el mismo esquema que el nivel 1 (escanear, Corvus, caja negra, salto). La crea `Game.reset()` y se actualiza en `Game.update()`.
- `game.objective = { text, x, y }` ya lo pintan el HUD, el minimapa, el mapa grande y las flechas de borde.
- `game.setRadar(false/true)` existe para la escena del nivel 1, donde el radar se activa por guion.
- `game.toast(texto, color)` sirve para avisos breves.
- **Oleadas del nivel 1** ya definidas: `G.data.waveSets.m01`, 6 oleadas. Uso: `game.waveSetId = 'm01'`; `game.spawner.done` indica que se han superado.
- **Mapas:** el formato está en `js/data/maps.js`, con tamaño, semilla, asteroides, POIs, objetos y `radar`. El mapa `sandbox` sirve de base para el nivel 1. Las misiones deben definir su propio mapa con `game.mapId`.
- Objetos de misión: `map.addPickup('item', x, y, 1, 'idObjeto')` → `game.inventory.idObjeto`. Los nombres están en `G.data.itemNames`.

**Criterio de aceptación:** el nivel 1 se juega de principio a fin con su guion, incluida la escena del radar, y da sus recompensas.

---

## Fase 7: Nodrizas, legionarios y Acto II

**Qué hacer**
- Las 5 Matrices (DISENO 3.3): enemigos grandes con 2 aberturas que reciben ×1,5 de daño al generar, torretas y un tope de enemigos vivos.
- Legionarios I y II (DISENO 3.4). Son naves espejo: conviene reutilizar `G.Abilities` (boost, teletransporte, escudo) con una "entrada" controlada por IA.
- Misiones **4, 5, 7, 8, D2** y las secundarias.

**Qué hay ya en el código**
- Los enemigos se definen por datos en `js/data/enemies.js`: un movimiento (`ai`) más una habilidad opcional (`ability`, en `js/enemies/abilities.js`). Una nodriza puede ser `ai: 'kiteShooter'` (o un `ai` lento nuevo) con `ability: 'spawner'` que llame a `game.spawnEnemy`.
- `G.Enemy` acepta `hpMult` y ya escala por nivel (`G.data.levelScale`, `G.data.hardenedMult`).

**Limitación a resolver antes de las misiones de defensa y escolta (7, 3, 10…)**
- La IA enemiga **solo apunta a `game.player`**. La base, los cargueros, los vants y Asil necesitan poder ser objetivo. Propuesta: `game.targets` (lista de objetivos con `x, y, alive, takeDamage, hitRadius`) y que cada IA elija el suyo (por ejemplo, el más cercano o con prioridad).

**Criterio de aceptación:** todas esas misiones se pueden completar, y los fragmentos desbloquean la Colmena y el Bastión.

---

## Fase 8: Jefes masivos

**Qué hacer**
- `js/bosses/bossbase.js`: jefe con **partes destruibles** (placas, torretas, núcleos), fases por % de vida de los núcleos, barra de jefe en la parte superior y avisos visuales.
- Leviatán (niveles 6 y 9) y Behemot (nivel 11), según DISENO 3.5.
- Misión 6: contrarreloj y **Torpedo de Túnel** (objeto de misión lento que se lanza con la tecla de misiles y que las torretas del jefe pueden derribar).

**Qué hay ya en el código**
- Las torretas del jefe pueden ser `G.Enemy` normales (por ejemplo, tipo Espina o Lumen) pegadas a la posición del jefe, como hace hoy el Parásito con `attached`, `offX` y `offY`.
- El barrido de haz puede reutilizar `G.EnemyAbilities.beam`, y el "Grito" el estado `disable`.

**Criterio de aceptación:** el Leviatán tiene sus 3 fases, y la misión 6 se puede ganar y perder por tiempo.

---

## Fase 9: Asil y Actos III–IV

**Qué hacer**
- **Asil** (DISENO 5): se invoca con la tecla C, tiene un enfriamiento de 90 s y permanece 40 s. Usa la lanza de luz, el domo protector y atrae a parte de los enemigos como señuelo (necesita los `game.targets` de la Fase 7).
- **Espacio Oscuro:** visión limitada a unos 700 px con viñeta oscura. El escaneo y la luz de los disparos ganan importancia.
- Legionario III y Progenitoras Alfa y Beta y Corazón Oscuro (DISENO 3.5).
- Misiones **D3, 10, 12–17** y el modo Supervivencia (el generador `arena` de `waves.js` ya sirve de base).

**Qué hay ya en el código**
- El camuflaje funciona (`stealth`, `Enemy.isVisible`, revelado por escaneo), y los vants y el radar ya lo respetan.
- El hielo del nivel 10 puede ser un asteroide destruible: hoy los asteroides son indestructibles. Habría que añadir `hp` opcional en `WorldMap.generateAsteroids` y comprobarlo en `projectiles.js`.

**Criterio de aceptación:** la campaña se completa de principio a fin.

---

## Fase 10: Pulido y balance

- Sonido con WebAudio sintetizado (disparos, explosiones, alarmas) y control de volumen.
- Dificultad Fácil (×0,7 de daño enemigo) y Difícil (×1,3).
- Balance con partidas de prueba. Rendimiento: más de 300 entidades a 60 FPS en el navegador (en las pruebas, la lógica va a unos 0,75 ms por paso).
- Sprites finales opcionales: cada forma está en `js/enemies/shapes.js` y en `PlayerShip.draw`. Los PNG irían orientados hacia la derecha (ángulo 0).
- **Quitar las herramientas de prueba** antes de publicar: `Game.debugKeys()` (teclas 1–8, Z/X/G/K, F4), la línea "Pruebas" de `HUD.hint` y el panel F3 (o dejarlo tras una opción).

---

## Decisiones tomadas (donde DISENO.md no lo concretaba)

| Tema | Decisión |
|---|---|
| Vants al empezar | La nave sale con todos desplegados; el ciclo de despliegue solo repone los perdidos. |
| "En combate" (bot de reparación) | Daño recibido hace menos de 2 s, o algún enemigo a menos de 800 px. |
| Strain que choca con un vant | Explota contra el vant y da créditos como si lo hubiera matado el jugador. |
| Kamikazes que impactan (Strain, Bulbo al llegar) | No dan créditos. |
| Bonus del Marcador | Se aplica a los Strains a menos de 700 px **del jugador**. |
| Salvas de 2 (esporas del Cardo, pulsos de la Hidra) | Un disparo directo y otro con anticipación. Con disparos en V, un jugador quieto no recibía ninguno. |
| Zona del Vórtice | Se centra en el jugador (con un desvío de hasta 60 px). Quien entra mientras está activa también queda atrapado. |
| Teletransporte bloqueado | Si el destino choca con un asteroide o con el muro del Vórtice, el salto se acorta hasta un punto válido. Si no hay ninguno, no se gasta. |
| Parásitos y escudo Q | No se pueden adherir mientras el escudo Q está activo. |
| Minas | Se activan a 45 px (más el radio del jugador); el efecto tiene radio 90. Los disparos del jugador las detonan. |
| Créditos | Solo por bajas y objetos recogidos; los enemigos no sueltan objetos. |

## Limitaciones conocidas

- Los enemigos no esquivan asteroides: solo se les empuja fuera.
- Los enemigos a más de 5000 px del jugador (distancia Manhattan) se eliminan. Las misiones que cuenten enemigos tendrán que tenerlo en cuenta.
- Los gráficos son formas vectoriales provisionales y el juego no tiene sonido.
- En ventanas muy estrechas, el texto de ayuda se ve muy pequeño.
