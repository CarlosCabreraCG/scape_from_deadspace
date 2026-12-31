# Control táctil (Android)

## Estado actual (manda sobre lo de abajo, que es el diseño original)
- `js/core/touch.js` está completo y enganchado en `main.js`. Joysticks **fijos** (`cfg.joyR` 84 × escala `s`), botones en **arco** alrededor del derecho y radar arriba a la derecha (tocarlo = mapa grande) con la pausa al lado. Las cargas de impulso/misil van dentro de cada joystick y los enfriamientos en cada botón; por eso el HUD táctil no dibuja iconos de habilidad ni paneles de vants/Asil.
- `G.Touch.mobile` = `(pointer: coarse)`. Solo entonces se pide girar el dispositivo y pantalla completa. `G.Touch.active` = móvil, primer toque o `?touch`.
- `G.HUD.k`: px CSS por unidad del HUD. `G.Touch.band(h)`: hueco libre entre controles (lo usa el diálogo).
- `G.Touch.text(t)` cambia las teclas de los guiones por su equivalente táctil (`words`): si un texto nuevo cita una tecla de otra forma, añade su regla.
- Menús: arrastrar = rueda (`cfg.dragRow`), filas de 36 px, CONTROLES explica el esquema táctil.
- Sin barra del navegador: `manifest.webmanifest` + `icons/` (instalable, solo por HTTPS) y, sin instalar, `goFull()` al primer toque. `tools/build.js` los copia a `release/`.
- Prueba: `tests/touch.test.js`. Pendiente: tope de entidades y medir en un móvil real (puntos 7 y 8).

# Traspaso original

Estado: **a medias**. La lógica de juego ya está adaptada; falta la capa táctil en sí (`js/core/touch.js` es un esqueleto) y los ajustes de HUD/menús. Léelo junto con `docs/ai/core.md` y `docs/ai/ui.md`. El usuario dio permiso para tocar `core/input.js`, `ui/hud.js`, `ui/menus.js` y `player/drones.js`.

## Diseño acordado con el usuario
Una **sola capa**: en PC no hace nada; se activa al primer toque (o con `?touch` en la URL para probar con el ratón).

- **Joystick izquierdo (flotante): movimiento.** Analógico (inclinación parcial = velocidad parcial). **Borde = mini‑impulso (dash)**:
  - Entra en el borde al ≥ 90 % del radio y sale al < 80 % (histéresis).
  - Al entrar: impulso **inmediato, sin retardo** (aunque haya salido y entrado rápido). Mientras sigue en el borde: uno cada ~0,25–0,3 s si hay cargas, y **otro inmediato si la dirección cambia > ~60°** (para invertir rápido).
  - Se dispara con `input.pulse(G.Keys.code('boost'))` (el dash usa `axis()`, que ya devuelve el vector del joystick). En naves con boost (Céfiro, Umbral) la misma pulsación activa el boost.
- **Joystick derecho (flotante): giro + disparo.** Tocarlo = **disparar** (`input.setButton(0, true)`) y apuntar en la dirección del arrastre. Al soltar: deja de disparar pero **conserva la última dirección** (`input.touchAim` no se borra). **Borde (mismos 90/80 %) = misiles** (`input.setKey(G.Keys.code('missile'), true/false)`).
- **Botón de vants (R)** encima del joystick derecho, **separado ~60–80 px del borde** para no pulsarlo al empujar al extremo. Es un interruptor ON/OFF: `input.pulse(G.Keys.code('drones'))`. Mostrar su estado (`player.drones.auto`).
- **Otros botones** cerca del pulgar derecho, **solo los que tenga la nave equipada** (`ship.sys`): teletransporte (`teleport`), escudo (`activeShield` → acción `shield`), escanear (`scan`, siempre), Asil (`game.asil.unlocked`), mapa (`map`), pausa (`Escape`). Grandes (≥ 56 px) los frecuentes; pequeños y arriba a la derecha: pausa/mapa. Oscurecer con el enfriamiento (`ship.cd.teleport`, `cd.shield`).
- **Un toque en la pantalla = Enter** (pasa al siguiente diálogo; también reintentar/continuar al morir o ganar). Los joysticks solo nacen en el **60 % inferior** de la pantalla (cada uno en su mitad); un toque corto (< 300 ms, < 20 px) en la zona superior → `input.pulse('Enter')`. En estado `dead/won/failed`, cualquier toque = Enter, más un botón "Salir" que simule `Escape`.
- **Vants y torreta 100 % automáticos** (ya hecho): atacan al enemigo más cercano al **punto de apuntado**. En táctil ese punto = nave + `touchAim` × 520 px.
- Sin menú ni diálogos de teclas en táctil: ocultar la ayuda de teclas (ya hecho: `HUD.hint` no sale si `G.Touch.active`).

## Ya hecho (todo con pruebas en verde)
- **Se quitó el clic derecho de los vants** (solo R). Eliminados `Drones.command` y `abilities.drones.clickRadius`; la prueba de `fase3` se reescribió (el automático elige al enemigo más cercano al apuntado). Textos actualizados en `d1.js` (diálogos del nivel 3 y objetivo), `menus.js` (controles) y `hud.js` (ayuda).
- `drones.js`: `nearestVisible` ahora mide la distancia al **punto de apuntado** (`game.input.mouse.worldX/Y`), no a la nave.
- `weapons.js`: la torreta elige, entre los enemigos a su alcance, el más cercano al punto de apuntado.
- `ship.js`: velocidad proporcional a la inclinación del joystick (teclado = 1, sin cambios).
- `input.js`: `touchMove`, `touchAim`, `setKey`, `pulse`, `setButton`; `axis()` devuelve `touchMove` si existe; `updateWorldMouse(camera, player)` usa `touchAim`. `game.js` pasa `this.player`.
- `index.html` carga `js/core/touch.js` (tras `input.js`); `css/style.css`: `touch-action: none` y sin selección en el canvas.

## Pendiente (en este orden)
1. **Implementar `G.Touch`** (`js/core/touch.js`), con Pointer Events sobre el canvas:
   - `init(input, canvas, app)`: `pointerdown/move/up/cancel`; ignorar `pointerType === 'mouse'` salvo con `?touch`; `setPointerCapture`; marcar `active = true` al primer toque.
   - **Solo gestionar el toque (y `preventDefault`) cuando `app.screen === 'mission'` y `app.game.state` sea `playing` o `dead/won/failed`.** En menús, hangar y pausa **no** hacer `preventDefault`: el navegador sintetiza `mousedown/mouseup` y los menús (que leen el ratón) funcionan sin tocar `menus.js`. Comprobarlo en un móvil.
   - `update(dt, app)`: se llama desde `main.js` justo **antes** de `app.update(dt)` en cada paso; calcula `touchMove`, `touchAim`, bordes, pulsos y botones. Si no hay partida en curso, limpiar (`touchMove = null`, soltar teclas y botón 0). Si `active` y aún no hay `touchAim`, inicializarlo con el ángulo de la nave.
   - `draw(ctx, app, camera)`: se llama en `main.js` tras `G.HUD.draw` y `app.drawMissionOverlay`. Dibuja anillos tenues donde nacerían los joysticks, el joystick activo (base + pomo; el anillo exterior se ilumina al entrar en el borde), los botones y el "Toca para continuar".
   - Escala `s = clamp(min(W,H)/420, 0.8, 1.6)`; coordenadas del puntero relativas al canvas (`camera.viewW/viewH` son px CSS).
2. **Engancharlo en `js/main.js`**: `G.Touch.init(input, canvas, app)`; `G.Touch.update(dt, app)` en `update`; `G.Touch.draw(ctx, app, camera)` en `render`.
3. **HUD compacto en táctil** — *hecho en parte*: radar menor (`G.Minimap.R` según la pantalla, 46 px en táctil), barras más cortas, objetivo en dos líneas arriba, diálogo pegado abajo en pantallas bajas, sin teclas en iconos/vants/Asil (`HUD.touch`). Falta: decidir si el zoom base (`camera`) debe ser mayor en pantallas pequeñas.
4. **Textos con teclas** en diálogos de misión y objetivos ("Activa el escáner (F)", "SHIFT para un microimpulso", "clic izquierdo para disparar" en `m01.js`): en táctil deben decir "botón de escaneo", "empuja el joystick izquierdo al borde", etc. Los niveles 1–4 están dados por buenos: **cambiar solo el texto** (p. ej. con una función que elija según `G.Touch.active`) y ajustar sus tests.
5. **Pantalla completa en horizontal** — *hecho*: en vertical (alto > ancho y ancho < 700) `main.js` muestra "Gira el dispositivo" y pausa la partida. Falta: bloquear el zoom/gestos (`viewport` con `user-scalable=no`) y, si procede, `manifest`.
6. Modo táctil en la pestaña de controles (`menus.js`): explicar el esquema; las teclas reasignables no se aplican.
7. **Límite de entidades** (decisión del usuario): poner un tope de enemigos vivos a la vez; los que sobren esperan en una cola de aparición y salen al morir otros. Sirve para el jefe final en móviles de gama media. Hoy no existe; mirar `waves.js` y `Game.spawnEnemy`.
8. Medir rendimiento en un móvil de gama media (el jefe final tiene > 800 entidades en las pruebas).
9. **Pruebas:** nuevo `tests/touch.test.js` (sin navegador, con una `input` falsa) para los bordes con histéresis, el dash inmediato al reentrar, el cambio de dirección > 60°, los misiles en el borde derecho y el tap = Enter. Añadir `touch.js` solo si no lo carga ya la lista de `index.html` (los tests leen `index.html`).
10. Actualizar `README.md` (tabla de controles: quitar "clic derecho" y añadir el control táctil) y `DISENO.md` §1, §2.5 y §9 (ahora mencionan el clic derecho de los vants).

## Notas
- Nunca escribir una tecla fija: usar `G.Keys.code('accion')`.
- `tests/fase3.test.js` usa una `input` falsa con `updateWorldMouse() {}`; no añadas métodos nuevos obligatorios a lo que el juego espera de `input` sin actualizarla.
- Probar sin móvil: `index.html?touch` y las herramientas de dispositivos del navegador.
