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

## Notas (Fase 9)
- `js/player/asil.js`: `G.AsilControl` (tecla C, enfriamiento, domo `ship.dome`, señuelo). La nave de Asil es un aliado `kind: 'asil'` (ver `docs/ai/mission.md`).
- `ship.cargoMult` (hielo), `ship.missilesLocked` / `weaponsLocked` (misiones 6 y 17).


## Notas (mini-impulso)
- `sys.dash` (Vigía): `ship.dashCharges/dashMax/dashT`, `G.Abilities.dash`, datos en `abilities.dash`. Usa la acción de teclas `boost`. `ship.safe` = sin daño (fin de misión).

## Notas (nivel 3)
- `sys.dash` puede ser `true` (cargas de `abilities.dash.charges`, Vigía 5) o `{ charges }` (Lanza 6). Misil: `weapons.missile.interval` 0,75 y `reload` 3,6.

## Notas (Céfiro, Centinela, mini-impulsos)
- `sys.missiles` puede ser objeto: `{ wave, ammo, perUp, volleyUp }`. `wave` (Céfiro) = ráfaga de `weapons.waveMissile` (sin guiado, onda `waveAmp/waveFreq`; `missiles.spawn(..., extra)` con `{base, phase, t}`). `volleyUp` (Lanza) = `ship.missileVolley` = min(3, 1 + Sistemas) misiles guiados por disparo, una carga cada uno.
- `def.cannon = { dmg, range }` multiplica los cañones (Céfiro). `sys.dash.boost` = segundos de boost de velocidad al usar el mini-impulso. Todas las naves tienen `dash`.

## Notas (vants equipables)
- `js/data/vants.js` (`G.data.vants`: tipos `escudo`, `combate`, `resistencia`, costes, niveles Cantidad/Potencia). Se habilitan al completar `d1` (BISMO).
- Guardado: `data.vants = { owned: { tipo: {count, power} }, equip: { naveId: tipo }, hideWarn }`; API en `G.Progress` (`vantsUnlocked`, `buyVant`, `buyVantUpgrade`, `equipVant`, `vantOf`, `vantConfig`). `startSortie` pasa `game.vant`; `PlayerShip(…, vant)` crea `G.Drones` con `type`. Efectos en `drones.js` (`passives`, `healLogic`, `kamikaze`). Sin vant equipado, Colmena/Aurora conservan sus vants genéricos.
- UI: MEJORAS tiene dos subpestañas (naves / vants); NAVES tiene la casilla "vants" por nave + selector emergente; `app.tryLaunch` muestra el aviso antes de lanzar (`app.vantWarn`, `goEquipVants`). Tests: `tests/vants.test.js` (los `newApp` de otras pruebas ponen `vd.hideWarn = true`).
