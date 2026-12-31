# Módulo: interfaz (`js/ui/`)
| Archivo | Contenido |
|---|---|
| `hud.js` | `G.HUD`: barras, habilidades, objetivo, barra de jefe, avisos, indicadores de borde |
| `minimap.js` | `G.Minimap`, `G.BigMap`, `G.MapIcons` |
| `widgets.js` | `G.UI`: botones, paneles, texto, párrafos (canvas, sin DOM) |
| `menus.js` | `G.Screens`: menú, hangar (8 pestañas, `hangar.tabs`), resultados, pausa |

Todo se dibuja en canvas con `ctx`; la entrada llega por `G.Input`. Los menús leen/modifican el estado vía `G.App`/`G.Progress` (no guardan estado propio).
Pregunta antes de mirar: `js/app.js`, `js/meta/progress.js`, `js/data/*` (textos/precios).

## Hangar
- NAVES: `hangar.shipSlots` (`G.data.shipSlots` slots en toda nave: el primero de vants, el resto vacíos, reservados).
- Modo desarrollador (`G.devUnlimited`): botones «−» en MEJORAS y VANTS para bajar niveles.

## Notas (mapa grande)
- `G.BigMap` (M/Tab) va centrado en el jugador como el minimapa (no es fijo; el juego sigue corriendo) y abarca `world.bigMapCells` cuadros. La línea roja se dibuja difusa con `G.MapIcons.redLine`. El HUD avisa fuera de la línea roja con `game.chunks.outside/oobT/recalling`.

## Escala y pantallas pequeñas
- **Escala**: la interfaz se diseña para ~1280×720. `G.UI.view(cam)` devuelve una vista virtual de la cámara (`viewW/viewH` divididos por `G.UI.scale` = `min(W/1280, H/720)` entre 1 y 3, y `worldToScreen` escalado). `main.js` dibuja menús y HUD con `ctx` escalado; `app.ui()` da esa vista. **Los layouts reciben siempre la vista** (no `app.camera`) y `G.UI.click/draw` dividen el ratón por la escala. Los controles táctiles (`G.Touch.draw`) y el panel F3 van sin escalar.
- **Compacto**: `G.UI.compact(cam)` (alto < 560 o ancho < 1000; p. ej. móvil en horizontal, 800×360). El hangar usa `hangar.dims(cam)` (cabecera, pestañas y márgenes) y `area(cam).c`; cada pestaña tiene variante compacta. Los textos largos se recortan con `G.UI.clip` para no pisar botones, y las etiquetas de botón se encogen solas si no caben.
- **Pruebas sin navegador**: para pulsar un botón, `layout(app, app.ui())` y el ratón en `(w.x + w.w/2) * G.UI.scale`.
- **Comprobar a mano**: tamaños de referencia 1920×1080, 1366×768, 1024×600, 800×360 (móvil horizontal) y 390×844 (vertical: aviso de girar).
