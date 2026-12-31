# Módulo: núcleo y orquestación

> Con `?dev` (`G.devUnlimited`) `Progress.missionState` da por abiertas todas las misiones y Asil se puede invocar desde el nivel 10. No funciona en `release/` (el compilador lo quita).

| Archivo | Contenido |
|---|---|
| `js/core/` | `utils` (`G.util`, `G.vec`), `input`, `camera`, `loop`, `pool`, `spatialgrid`, `debug`, `save` (localStorage/memoria) |
| `js/meta/progress.js` | `G.Progress`: créditos, naves, mejoras, misiones, opciones; guarda en cada cambio |
| `js/app.js` | `G.App`: pantallas `menu → hangar → mission → result`, `startSortie`, `endSortie` |
| `js/game.js` | `G.Game` (~526 líneas): estado de la partida, `reset/retry`, `update`, contactos, `drawWorld`. **Archivo grande: Grep por método** |
| `js/main.js` | arranque (canvas, loop) |

`game.js` es el punto donde se cruzan todos los módulos: antes de modificarlo, di qué método necesitas. No lo leas entero.
Teclas de prueba F8/F9 del hangar: provisionales (quitar en Fase 10).

## Notas (Fase 10)
- `js/core/audio.js` (`G.Audio`): `play(nombre, intervalo, volumen)` y `at(nombre, x, y, intervalo)`; añade un efecto nuevo en `G.Audio.fx`. No-op sin `AudioContext`.
- `G.dev` (en `utils.js`): herramientas de prueba solo con `?dev`. El código solo de desarrollo va entre `// #dev` y `// #/dev` (cada marcador en su línea); `tools/build.js` lo elimina al generar `release/`, y las líneas `// #release <código>` se activan solo allí. Las pruebas de Node que usan teclas de depuración ponen `G.dev = true`.
- `App.leaveResult()` decide entre hangar y créditos finales (`G.Screens.credits`) tras la misión 17.

## Teclas reasignables (`js/core/keys.js`, `G.Keys`)
- Para una tecla de acción usa `input.pressed(G.Keys.code('scan'))`, nunca un código a mano. Acciones y defectos: `G.Keys.actions`.
- Fijas: Esc, Enter, Tab (mapa), F3/F4/F8/F9 (`?dev`) y el ratón.
- Se guardan en `options.keys` (solo sobrescrituras); `App` las carga con `G.Keys.load`. La pestaña CONTROLES del hangar (`menus.js`) usa `input.capture` para leer la siguiente tecla.
- Textos de ayuda: `G.Keys.label(G.Keys.code(id))`. Los diálogos de misión aún citan teclas por defecto.
- Prueba: `tests/keys.test.js`.

- Textos de teclas: no escribir letras fijas ("Q", "F"...) en HUD ni avisos; usar `G.Keys.label(G.Keys.code('accion'))` (el HUD de habilidades ya lo hace).
