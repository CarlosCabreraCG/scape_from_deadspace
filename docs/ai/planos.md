# Planos, investigación y vants

Datos en `js/data/plans.js` (planos y vants), `upgrades.js`, `ships.js` y `progression.js` (`G.data.research`).
Lógica de compra en `js/meta/progress.js`; apariciones en `map.placePlans` / `placeResearch` y `chunks.js`.

## Monedas
- **Créditos** y **PI** (puntos de investigación). Los PI salen de las *balizas de investigación* (ocultas, se ven con F) y de las misiones.
- Casco y arsenal: solo créditos. Sistemas: solo PI. Armamento, escudo, motores y naves: ambas.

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
`G.data.droneTypes`. Al tener un tipo vuela 1; las mejoras (pestaña VANTS) llegan a `droneMax` (5) sin planos obligatorios.
El tipo equipado y su cantidad (`progress.droneLoadout()`) valen para toda nave con `systems.drones`.

## Pendiente
- Solo hay un tipo de misil; si se añade otro, necesita su línea en `upgrades.js` y su clave `upg:`.
