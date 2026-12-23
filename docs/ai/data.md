# Módulo: datos (`js/data/`)
Solo tablas de configuración en `G.data.*`. Sin lógica salvo pequeños helpers.
| Archivo | Contenido |
|---|---|
| `ships.js` | naves, `shipOrder`, `shipCommon`, nombres de sistemas |
| `weapons.js` | armas, `abilities`, `cannonLayouts` |
| `enemies.js` | enemigos, minas, `levelScale`, `hardenedMult` |
| `upgrades.js` | mejoras, `upgradeCost` (`{ credits, research }`), `upgradeAvailable`, `costText` |
| `plans.js` | planos, tipos de vant y `quote` (ver `planos.md`) |
| `maps.js` | mapas base, estilos de POI/pickup, nombres de ítems |
| `campaign.js` | catálogo de 20 misiones, actos, simulador, `missionById` |
| `progression.js` | dificultad, fragmentos, `newSave` |
| `codex.js` | entradas del códice |
| `missions/` | ver `docs/ai/mission.md` |

Cambiar un número aquí no requiere leer la lógica; abre el consumidor solo si añades un campo nuevo (Grep del nombre del campo).
