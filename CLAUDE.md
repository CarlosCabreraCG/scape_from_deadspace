# Escape from Darkspace — guía para el asistente

Shooter espacial 2D top-down, JS puro + Canvas, sin build. Todo cuelga del espacio de nombres global `G`. Los scripts se cargan en el orden de `index.html` (no hay imports).

## Regla de oro: ahorrar tokens
1. **No ejecutes el juego** (ni navegador, ni servidor). Solo `node tests/run_all.js` si se pide verificar.
2. **Identifica el módulo** de la tarea y lee SOLO su guía en `docs/ai/` + los archivos que ella lista.
3. **No leas** `DISENO.md`, `PENDIENTE.md`, `README.md` ni otros módulos salvo que la tarea lo exija. Si necesitas algo de **otro módulo**, **pregunta primero** al usuario ("¿puedo revisar X en `js/world/`?").
4. Usa Grep sobre el nombre del símbolo antes de abrir archivos grandes (`game.js`, `mission.js`, `map.js`, `menus.js`, `hud.js`).
5. Edita con cambios mínimos; no refactorices fuera del alcance.

## Mapa de módulos → guía
| Tarea sobre... | Guía | Carpeta |
|---|---|---|
| Nave del jugador, armas, vants, habilidades | `docs/ai/player.md` | `js/player/` |
| Enemigos, IA, habilidades enemigas, minas | `docs/ai/enemies.md` | `js/enemies/` |
| Mapa, proyectiles, misiles, partículas, peligros, escáner | `docs/ai/world.md` | `js/world/` |
| Misiones, pasos, diálogos, aliados, oleadas | `docs/ai/mission.md` | `js/mission/`, `js/data/missions/` |
| **Diseñar/rehacer un nivel** (ritmo, diálogos, secuencia; modelo = niveles 1 y 2) | `docs/ai/niveles.md` (+ `mission.md`) | `js/data/missions/`, `js/mission/` |
| Jefes (Leviatán, Behemot), partes destruibles | `docs/ai/bosses.md` | `js/bosses/`, `js/data/bosses.js` |
| Planos, investigación, vants (tienda y apariciones) | `docs/ai/planos.md` | `js/data/plans.js`, `js/meta/progress.js` |
| HUD, minimapa, menús, widgets | `docs/ai/ui.md` | `js/ui/` |
| Datos/balance (naves, armas, enemigos, mejoras, campaña) | `docs/ai/data.md` | `js/data/` |
| Núcleo, bucle, pantallas, guardado, progreso, `game.js`, `app.js` | `docs/ai/core.md` | `js/core/`, `js/meta/`, `game.js`, `app.js`, `main.js` |
| **Control táctil (móvil/Android)**, joysticks, botones | `docs/ai/tactil.md` (**traspaso: léelo entero**) | `js/core/touch.js`, `js/core/input.js` |
| Pruebas | `docs/ai/tests.md` | `tests/` |

## Convenciones
- Idioma del código/comentarios/UI: español. Clases `G.Nombre = class {}`; módulos sin estado `G.Nombre = {…}`.
- Datos van en `js/data/` (no hardcodear números en la lógica).
- Un archivo nuevo de misión/dato **se añade a `index.html`** y a la lista de scripts que usan los tests (leen `index.html`).
- Actualiza solo la guía del módulo tocado si cambias su API.
- **Subir commits siempre, sin excepción:** toda tarea que cambie archivos termina con commit y `git push` a `origin`, sin esperar a que se pida.
  1. Antes de empezar: `git fetch` y comprobar que se trabaja en la rama más avanzada (hoy `main`); si `origin` va por delante, `git pull --ff-only`.
  2. Si había cambios previos sin subir, van en un commit aparte.
  3. Al acabar: commit en español que diga qué cambió, `git push` y comprobar con `git status -sb` que no queda nada pendiente. Si alguna prueba falla, se sube igual y se dice en el commit y al usuario.
  4. Nunca `push --force`, ni subir claves o secretos. Si el push falla, avisar al usuario con el error.
- Código solo de desarrollo (teclas de prueba, depuración): entre `// #dev` y `// #/dev`. `node tools/build.js` genera `release/` sin él; no edites `release/` a mano. **No ejecutes el compilador** tras cada cambio: solo cuando el desarrollador lo pida.
