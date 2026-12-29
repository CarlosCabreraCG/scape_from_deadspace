# Planos, investigación y vants

Datos en `js/data/plans.js` (planos y vants), `upgrades.js`, `ships.js` y `progression.js` (`G.data.research`).
Lógica de compra en `js/meta/progress.js`; apariciones en `map.placePlans` / `placeResearch` y `chunks.js`.

## Monedas
- **Créditos** y **PI** (puntos de investigación). Los PI salen de las *balizas de investigación* (ocultas, se ven con F) y de las misiones.
- Casco y arsenal: solo créditos. Sistemas: solo PI. Armamento, escudo, motores y naves: ambas.

### Dónde cambiar los PI y las cajas
| Qué | Dónde |
|---|---|
| PI al destruir cada enemigo (Hidra en adelante) | `js/data/enemies.js`, campo `research` |
| Multiplicador global de esos PI (0 = desactivado) | `js/data/progression.js`, `G.data.research.killMult` |
| Suma y aviso en pantalla | `js/enemies/base.js`, `die()` |
| Balizas ocultas / cajas visibles de un mapa | mapa de la misión: `research: n` y `pickups` (`research`, `credits`), p. ej. `missions/m04.js` |
| Planos sueltos de un mapa | mapa: `planSlots: { count, chance }` (por defecto `G.data.plans.perMap/mapChance`) |

## Planos
Clave `ship:<id>`, `upg:<línea>` o `drone:<tipo>`. Se consumen al comprar. Tres casos por compra:

| Caso | Regla en `G.data.plans` | Efecto |
|---|---|---|
| Sin planos | sin entrada | precio base |
| Opcionales | `{ need }` | naves y vants: 0 % de planos = ×3, 100 % = base · mejoras: precio completo sin ellos, −40 % con todos |
| Obligatorios | `{ need, required: true }` | sin el 100 % no se puede comprar |

Para cambiar qué pide algo, edita solo `G.data.plans.ships`, `.upgrades` (una regla por nivel) o `droneTypes[t].plans`.

## Apariciones
- Planos de misión concretos (`planoColmena` en m04, `planoBastion`): objetos de misión, ver `G.data.fragmentItems`.
- Planos sueltos (visibles): `G.data.plans.pool[clave] = { gates, rare, common }`. `gates[n]` = nivel mínimo cuando ya
  tienes `n`; el peso sube de `rare` a `common` en `ramp` niveles. Nada sale antes del nivel 4.

## Vants
`G.data.droneTypes`. Toda nave tiene un slot de vants; se desbloquean al completar `droneUnlockMission` (D1) con 1 Avispa.
Mejoras por tipo (pestaña VANTS): número (hasta `droneMax` = 6), daño y la propia (`spec`), sin planos obligatorios.
`progress.droneLoadout()` = `{ type, count, dmg, spec }` o null; `G.data.droneStats(type, niveles)` da los valores.

## Modo desarrollador (`?dev`)
Créditos, PI y planos ilimitados y naves sin bloqueo; `downgradeUpgrade` / `downgradeDrone` bajan niveles. Usa un guardado
aparte (`G.Save.key()`), que nace con la campaña de la partida real pero sin naves compradas, mejoras, vants ni planos.

## Pendiente
- Solo hay un tipo de misil; si se añade otro, necesita su línea en `upgrades.js` y su clave `upg:`.
