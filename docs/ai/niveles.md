# Guía de diseño de niveles (modelo: niveles 1 y 2)

Para IAs que rehagan los niveles siguientes. Los niveles 1 (`data/missions/m01.js`, pasos en `mission/steps_m01.js`) y 2 (`m02.js`, `steps_m02.js`) son la **referencia de ritmo y lógica**. Antes de escribir un nivel nuevo, léelos. Detalles de API de pasos: `docs/ai/mission.md`.

## 1. Idea central
Un nivel es una **cadena de causas y consecuencias narrativas**. Cada diálogo ocurre porque el jugador hizo algo (llegó, escaneó, se quedó en una zona, destruyó algo) y cada acción de juego existe porque la historia la pide. Nada suena "porque sí" ni "por tiempo".

Regla de oro: **el diálogo reacciona a la acción del jugador; la acción siguiente nace del diálogo.**

## 2. Reglas

### R1. Un diálogo se dispara por una condición de juego, no por un reloj
- Suena al **llegar** a un lugar, al **escanear**, al **destruir** algo, al **cumplir un % de una tarea** (envío de coordenadas, extracción de caja negra).
- El jugador debe haber visto/hecho lo que el texto menciona. Ejemplo: "Tiene trozos de la aleación…" (`meetAlloy`) suena **después de escanear**, porque recién entonces el jugador lo nota; antes solo suena "Destruí a otro tipo de hostil".
- Si una línea menciona algo que el jugador aún no puede saber, **muévela** a después del evento que lo revela.

### R2. Poca o nula confrontación mientras se habla (en los niveles tempranos)
En el Acto I nadie lee con enemigos encima. Por eso:
- Los diálogos largos van **antes de una oleada** o **después de destruir al enemigo**, nunca en mitad del combate.
- Patrón: `diálogo → (oleada) → descanso → diálogo → (oleada) → descanso → cierre`.
- Si el diálogo exige calma, **espéralo** (`escortRoute` tiene `calm()`: sin hostiles a < 2200 px y jugador en la zona).
- Excepción deliberada (nivel 1, `contact`): el diálogo y el peligro sí conviven, pero el ritmo está calculado (el Strain llega a `showDist` justo al terminar la línea `arriveAtLine`; los cañones se habilitan en `unlockAtLine`). Es un diálogo **guiado por el evento**, no un diálogo suelto en combate.
- Excepción (nivel 2, `channelFight`): durante los envíos llegan **pocos Strains mientras hay diálogo** (`flow.talk`) y **más, con moderación, en los silencios** (`flow.quiet`).
- Niveles posteriores (actos II–IV) podrán subir la presión y mezclar diálogo y combate; hazlo solo cuando el diseño del nivel lo pida y márcalo en el comentario del paso.

### R3. Las decisiones del jugador cambian la escena
El nivel 1 ramifica según lo que hace el jugador:
- Se queda en la zona de la caja negra → el contacto llega con la secuencia normal.
- Deja la zona y se acerca al objeto → avanza muy lento hacia él (velocidad calculada con la distancia de ese momento). Si lo toca, **se corta el diálogo**, suena `contactHit` ("¡El objeto me atacó!") y se salta hasta "Habilitando cañones…".
Diseña ramas **pequeñas** (una condición, un diálogo alternativo) y deja siempre una vía de salida si el jugador no hace nada (en m01, si no hay contacto el Strain se suelta igualmente en `arriveAtLine`).

### R4. Pasos obligatorios explícitos
Si la historia necesita que el jugador haga algo (escanear, ir a un punto), conviértelo en **paso que bloquea**: `scanPulse` tras destruir a las Espinas, `findPoi` en cada punto, `reachArea`, etc. Con `text:` en el paso o `objective()` el HUD dice qué hacer. No dependas de que el jugador "se dé cuenta".
- **Todo escaneo obligatorio se marca con flecha y círculo amarillo**: `findPoi` con `hint` + `zone`; `scanPulse` con `at` (posición en `m.vars`) + `zone`.
- **Un escaneo pedido no espera a que acabe el diálogo**: usa `scanPulse` con `say` (el diálogo suena sin bloquear y la F ya cuenta), o `skipWhen: 'scan'`. Los objetos ocultos deben existir antes de que el diálogo los mencione.

### R5. La secuencia final cierra con sentido narrativo
El cierre solo suena cuando la acción **terminó de verdad**. Ejemplo m02 "signal": la escuadra Jaktfalk "retorna a Freya II" (`signalC`) **solo cuando el jugador completó el envío**; antes, el diálogo es de duda/emergencia.
Secuencia del envío final:
`signalA` (envío empieza) → hostiles → `signalB` (Marco/Liza, "¡salgan de allí!") → hostiles → envío completo → `signalC` (cierre) → escaneo → outro.

### R6. El contador no se castiga por hablar ni por combatir
En envíos/extracciones, mientras el jugador esté en el círculo el contador **sigue siempre**, con diálogos o con hostiles vivos; solo se detiene al salir. Cuida que los diálogos quepan en el tiempo y dejen silencios: `Dialogue.duration(texto, hold)` estima cada línea.

### R7. Los hostiles tienen razón de ser
Cada tipo entra con un motivo narrativo y una indicación: primero se enfrenta, luego se **escanea** (para que el jugador entienda), luego se actúa. Strains escondidos en asteroides = el aviso "parece haber hostiles ocultos" ya sonó antes.

## 3. Plantilla de nivel (esqueleto)
```
1  intro (diálogo; el jugador sabe QUÉ y DÓNDE)
2  llegar al sitio (reachArea)            -> diálogo de llegada
3  amenaza / contacto (combate guiado)    -> ¡sin diálogo suelto en combate!
4  destruir -> diálogo corto de reacción
5  ESCANEO obligatorio (scanPulse/findPoi)-> diálogo que explica lo escaneado
6  siguiente punto (cada uno más lejos / más arriba)
7  tarea con contador (channel/channelFight) con eventos: diálogo (pocos hostiles) -> silencio (más hostiles)
8  cierre solo al terminar la tarea
9  escaneo final / outro (ningún diálogo congela al jugador; scene: true solo pone bandas de cine)
```

## 4. Herramientas disponibles (resumen)
| Necesidad | Paso / opción |
|---|---|
| Diálogo que bloquea | `{ type: 'dialogue', id }` (`wait:false` no bloquea, `skipWhen:'scan'`) |
| Llegar | `reachArea`, `reachY` |
| Escanear | `scanPulse`, `findPoi` (+ `hint`), POI `hidden/scanOnly/glow` |
| Tarea con contador | `channel`; con diálogos en orden y hostiles continuos: `channelFight` (`events: [{ at, say }]`, `flow: { talk, quiet }`) |
| Oleada que hay que vencer | `wave` (etiqueta `tag`) |
| Intro con enemigos | `introFight` (Strains desde la línea N, Espinas tras la línea M) |
| Strains escondidos / hordas | `hiddenStrains`, `strainField`, `ambush` |
| Armas bloqueadas | `lockWeapons`, o `weaponsLocked` desde un paso |
| Reintento | `checkpoint: true` en el paso (antes de oleadas/escaneos clave) |
Tiempos de línea: tercer elemento `['quién','texto', segundos]`. Cortar un diálogo: `game.dialogue.skipTo(n)` (n = número absoluto de línea terminada).

## 5. Normas técnicas (recordatorio)
- Datos y guion en `js/data/missions/<id>.js`; la lógica de pasos nuevos en `js/mission/steps_<id>.js` (se registra en `index.html` y se añade a la lista de los tests, que leen `index.html`).
- **`def.text` de un paso pisa el texto que devuelve su `objective()`**: si el paso necesita varios textos, no uses `text:` en su definición.
- El escáner tiene enfriamiento de 8 s (`scanner.cooldown`); no encadenes dos escaneos obligatorios sin camino de por medio.
- Un diálogo que el paso reproduce a mano (`m.say`) debe quitar el `say:` genérico del paso, o sonará dos veces.
- Cada nivel lleva su `tests/mNN.test.js` (sin navegador, `node tests/mNN.test.js`): comprueba el orden de diálogos, que no suenen en combate, el bloqueo de pasos obligatorios y los puntos de control. Usa `m01.test.js` / `m02.test.js` como plantilla. Quien edite el flujo debe actualizar su test.
- Español en código, comentarios y UI. Cambios mínimos, sin refactorizar fuera del alcance.

## 6. Lista de comprobación antes de dar un nivel por bueno
- [ ] ¿Cada diálogo tiene una condición de juego que lo dispara?
- [ ] ¿Ningún diálogo menciona algo que el jugador aún no vio?
- [ ] ¿Suena algún diálogo largo con enemigos encima? (solo permitido si el nivel lo declara)
- [ ] ¿Cada paso obligatorio tiene texto de objetivo claro y no se puede saltar?
- [ ] ¿El cierre narrativo ocurre después de la acción que lo justifica?
- [ ] ¿El contador sigue dentro del círculo pase lo que pase y cada escaneo obligatorio tiene flecha y círculo?
- [ ] ¿Hay punto de control antes de lo difícil y un test que cubre el flujo?
