# Módulo: jugador (`js/player/`)
Alcance: nave controlada por el usuario. **No tocar** enemigos/mundo/UI sin preguntar.

| Archivo | Contenido |
|---|---|
| `ship.js` | `G.PlayerShip`: movimiento con inercia, vida/blindaje/escudo, `takeDamage`, `applyStatus`, `die`, `draw` |
| `weapons.js` | `G.PlayerWeapons`: `fireCannons`, `updateMissiles`, `updateTurret` |
| `abilities.js` | `G.Abilities`: boost, teletransporte, escudo activo, reparación (también reutilizable por IA enemiga) |
| `drones.js` | `G.Drones` (vants): autoataque (al enemigo más cercano al punto de apuntado; sin órdenes manuales), `damage` |

Datos relacionados (leer solo si hace falta): `js/data/ships.js`, `weapons.js`, `upgrades.js`.
Interfaces con otros módulos: usa `game.projectiles.spawn`, `game.missiles.spawn`, `game.particles`, `game.map.collidePlayer`, `game.enemies`. Entrada vía `game.input` (`G.Input`).
Pregunta antes de mirar: `js/game.js` (bucle `update`), `js/world/projectiles.js`.

## Vants
Ya no son un sistema de nave: `new G.PlayerShip(..., loadout)` los crea si hay `loadout` (ver `docs/ai/planos.md`).

## Misiles, rayo y Colmena
- `sys.missiles` (guiado, línea `arsenal`) y `sys.swarm` (en grupo, línea `swarm`): cargas compartidas; con ambos (Bastión, Centinela) cada disparo lanza los dos.
- `def.cannonsMax` (Centinela: 3 → 5) activa la línea `cannons` (+1 cañón por nivel, `ship.cannons`); disposiciones en `cannonLayouts` (1 a 5).
- `sys.ray` (Umbral, línea `ray`): `PlayerWeapons.updateRay`, datos en `weapons.ray`. Los legionarios no lo copian.
- Colmena: `turret: { base: 2, upgrade: 1 }` (línea `turrets`) y `hive` (línea `hive`, `ship.hiveBonus`, reposición de vants ×0,5).
- Las líneas de cada nave: `G.data.upgradeAvailable`; tope `upgradeMax`; nombre `upgradeText`.

## Notas (Fase 9)
- `js/player/asil.js`: `G.AsilControl` (tecla C, enfriamiento, domo `ship.dome`, señuelo). La nave de Asil es un aliado `kind: 'asil'` (ver `docs/ai/mission.md`).
- `ship.cargoMult` (hielo), `ship.weaponsLocked` (anillos de pilotaje).


## Notas (segunda línea: Tesla, Incinerador, Meteoro)
- `sys.tesla / nova / ram`: `G.Abilities.special` (tecla `shield`, `ship.cd.special`), datos en `abilities.{tesla,nova,ram}`.
- `ramT` + `ramHull/ramShield`: barras extra que `takeDamage` gasta primero. Con `ramT > 0` `Game` usa `Abilities.ramContacts` y `map.collidePlayer` rompe asteroides.
- `sys.link` (Tesla): sin cañones; `PlayerWeapons.fireLink` / `chain`. `enemy.link` reparte daño en `Enemy.takeDamage(…, shared)`. Datos en `weapons.link`.
- `sys.vortex`: `Abilities.updateVortex` (`ship.vortex`), datos en `abilities.vortex`. `def.deflect` → `ship.deflectChance` (en `projectiles.js`).
- Torretas: `ship.turrets[]` (`sys.turret.perArsenal`). Silueta propia: `def.outline`.
- El Legionario espejo copia especiales y torretas (`js/enemies/mirror.js`); su «mejor nave» es la de mayor `price`.

## Notas (mini-impulso)
- `sys.dash` (Vigía): `ship.dashCharges/dashMax/dashT`, `G.Abilities.dash`, datos en `abilities.dash`. Usa la acción de teclas `boost`. `ship.safe` = sin daño (fin de misión).

## Notas (nivel 3)
- `sys.dash` puede ser `true` (cargas de `abilities.dash.charges`, Vigía 5) o `{ charges }` (Lanza 6). Misil: `weapons.missile.interval` 0,75 y `reload` 3,6.

## Notas (Céfiro, Centinela, mini-impulsos)
- `sys.missiles` puede ser objeto: `{ wave, ammo, perUp, volleyUp }`. `wave` (Céfiro) = ráfaga de `weapons.waveMissile` (sin guiado, onda `waveAmp/waveFreq`; `missiles.spawn(..., extra)` con `{base, phase, t}`). `volleyUp` (Lanza) = `ship.missileVolley` = min(3, 1 + Arsenal) misiles guiados por disparo, una carga cada uno.
- `def.cannon = { dmg, range }` multiplica los cañones (Céfiro). `sys.dash.boost` = segundos de boost de velocidad al usar el mini-impulso. Todas las naves tienen `dash`.
