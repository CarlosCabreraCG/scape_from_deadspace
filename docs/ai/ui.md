# Módulo: interfaz (`js/ui/`)
| Archivo | Contenido |
|---|---|
| `icons.js` | `G.Icons`: iconos vectoriales de toda la interfaz (`draw`, `has`, `ids`) |
| `hud.js` | `G.HUD`: barras, habilidades, objetivo, barra de jefe, avisos, indicadores de borde |
| `minimap.js` | `G.Minimap`, `G.BigMap`, `G.MapIcons` |
| `widgets.js` | `G.UI`: colores (`C`, `alpha`), botones, paneles, etiquetas, precios, barras, niveles, texto (canvas, sin DOM) |
| `menus.js` | `G.Screens`: menú, hangar (8 pestañas, `hangar.tabs`), resultados, pausa |

Todo se dibuja en canvas con `ctx`; la entrada llega por `G.Input`. Los menús leen/modifican el estado vía `G.App`/`G.Progress` (no guardan estado propio).
Pregunta antes de mirar: `js/app.js`, `js/meta/progress.js`, `js/data/*` (textos/precios).

## Iconos (`G.Icons`)
- `G.Icons.draw(ctx, id, x, y, tam, color)`, centrado en (x, y). Un id desconocido dibuja el de reserva (`unknown`); `has(id)` lo dice.
- Ids según los datos: `ship:<nave>` (insignia, no el dibujo de la nave), `weapon:<arma>`, `sys:<sistema>`, `upg:<línea>`, `drone:<tipo>`, `droneLine:<stat>`, `mission:<kind>`, `state:done|available|locked|failed`, `difficulty:<id>`, `tab:<pestaña>`. Sueltos: `credits`, `research`, `plan`, `speed`, `accel`, `turn`, `resist`, `ammo`, `scan`, `asil`, `volume0..3`…
- **Al añadir** un arma, nave, sistema, línea, vant o tipo de misión a los datos, añade su icono en `DEF` (o en `alias` si comparte dibujo); `tests/ui.test.js` falla si falta.
- Cada icono es una lista de trazos en una caja de 24 × 24 con el origen en el centro (`F` relleno, `S` línea, `B` relleno tenue con borde; `hot` = acento blanco; `big` = detalle solo a partir de 26 px). Se compilan al cargar: dibujar no crea objetos, gradientes ni sombras.

## Widgets (`G.UI`)
- Botón: `icon`, `primary` (acción principal), `selected`, `enabled`, `color`, y `text` + `cost` (lo que se ve, con el precio en iconos; se apila si no cabe). `label` sigue siendo la etiqueta completa: **las pruebas pulsan por `label`**.
- `UI.text` con `maxW` encoge y, si no basta, recorta con «…»; `UI.paragraph` con `maxH` encoge hasta caber. Úsalos siempre que el texto venga de los datos.
- `statBar` (barra con marca de referencia y diferencia), `pips` (niveles), `chip`/`chips` (etiquetas con salto de línea), `cost`, `scrollbar`, `panel`, `heading`, `toast`.

## Hangar
- NAVES compara cada estadística con la nave equipada (marca blanca y diferencia). MEJORAS: tarjetas en dos columnas con el valor actual → siguiente (`upgradeEffect`). VANTS: una columna por tipo; en compacto, una fila por tipo.
- PAUSA: `G.HUD` solo oscurece; el panel entero (objetivo, secundarios, recuento y botones) es `G.Screens.pause`.
- NAVES: `hangar.shipSlots` (`G.data.shipSlots` slots en toda nave: el primero de vants, el resto vacíos, reservados).
- Modo desarrollador (`G.devUnlimited`): botones «−» en MEJORAS y VANTS para bajar niveles.

## Notas (mapa grande)
- `G.BigMap` (M/Tab) va centrado en el jugador como el minimapa (no es fijo; el juego sigue corriendo) y abarca `world.bigMapCells` cuadros. La línea roja se dibuja difusa con `G.MapIcons.redLine`. El HUD avisa fuera de la línea roja con `game.chunks.outside/oobT/recalling`.

## Escala y pantallas pequeñas
- **Escala**: la interfaz se diseña para ~1280×720. `G.UI.view(cam)` devuelve una vista virtual de la cámara (`viewW/viewH` divididos por `G.UI.scale` = `min(W/1280, H/720)` entre 1 y 3, y `worldToScreen` escalado). `main.js` dibuja menús y HUD con `ctx` escalado; `app.ui()` da esa vista. **Los layouts reciben siempre la vista** (no `app.camera`) y `G.UI.click/draw` dividen el ratón por la escala. Los controles táctiles (`G.Touch.draw`) y el panel F3 van sin escalar.
- **Compacto**: `G.UI.compact(cam)` (alto < 560 o ancho < 1000; p. ej. móvil en horizontal, 800×360). El hangar usa `hangar.dims(cam)` (cabecera, pestañas y márgenes) y `area(cam).c`; cada pestaña tiene variante compacta. En táctil, todo lo pulsable mide al menos 36 px de alto. Las etiquetas de botón se encogen solas si no caben.
- **Pruebas sin navegador**: para pulsar un botón, `layout(app, app.ui())` y el ratón en `(w.x + w.w/2) * G.UI.scale`.
- **Comprobar a mano**: tamaños de referencia 1920×1080, 1366×768, 1024×600, 800×360 (móvil horizontal) y 390×844 (vertical: aviso de girar).
