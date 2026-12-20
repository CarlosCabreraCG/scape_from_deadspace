# Módulo: interfaz (`js/ui/`)
| Archivo | Contenido |
|---|---|
| `hud.js` | `G.HUD`: barras, habilidades, objetivo, barra de jefe, avisos, indicadores de borde |
| `minimap.js` | `G.Minimap`, `G.BigMap`, `G.MapIcons` |
| `widgets.js` | `G.UI`: botones, paneles, texto, párrafos (canvas, sin DOM) |
| `menus.js` | `G.Screens`: menú, hangar (5 pestañas), resultados, pausa |

Todo se dibuja en canvas con `ctx`; la entrada llega por `G.Input`. Los menús leen/modifican el estado vía `G.App`/`G.Progress` (no guardan estado propio).
Pregunta antes de mirar: `js/app.js`, `js/meta/progress.js`, `js/data/*` (textos/precios).

## Notas (mapa grande)
- `G.BigMap` (M/Tab) va centrado en el jugador como el minimapa (no es fijo; el juego sigue corriendo) y abarca `world.bigMapCells` cuadros. La línea roja se dibuja difusa con `G.MapIcons.redLine`. El HUD avisa fuera de la línea roja con `game.chunks.outside/oobT/recalling`.
