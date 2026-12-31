# ESCAPE FROM DARKSPACE — Documento de diseño y plan de desarrollo

> Documento base del diseño original, **ya implementado en su mayor parte** (fases 0–10 hechas, ver sección 9 y `PENDIENTE.md`).
> Todos los números de las tablas son los **iniciales**; los que cambiaron en el código se marcan con **[ACTUAL]**.

## ⚠ ESTADO DEL DOCUMENTO (leer primero)

El juego se diseñó con este documento, pero **el diseño cambió mucho al rehacer los primeros niveles**. Reglas para otra IA/desarrollador:

1. **Fuente de verdad = el código y `docs/ai/*.md`**, no este documento. Si algo de aquí choca con `js/data/*.js` o con `docs/ai/`, manda el código.
2. **Los niveles 1, 2, 3 y 4 están rehechos y dados por buenos (o casi)**. Son el **modelo** de calidad, ritmo y narrativa para todo lo demás. **No los rehagas ni "los vuelvas a alinear" con este documento.**

   | Nivel (orden de juego) | id en código | Título | Estado |
   |---|---|---|---|
   | 1 | `m01` | Señal perdida | ✅ rehecho, casi perfecto |
   | 2 | `m02` | Cinturón de Kuiper | ✅ rehecho, casi perfecto |
   | 3 | `d1` (misión de descanso) | BISMO y campo de pruebas | ✅ rehecho, casi perfecto |
   | 4 | `m03` | Escolta del Obregon | ✅ rehecho, casi perfecto |
   | 5 en adelante | `m04`…`m17`, `d2`, `d3`, secundarias | (ver sección 6) | 🛠 **borrador funcional, falta mejorarlos** |

   > **Ojo con la numeración:** en el catálogo (`js/data/campaign.js`) `d1` lleva la etiqueta "D1" y `m03` la etiqueta "3", pero en orden de juego `d1` es el **3.er** nivel y `m03` el **4.º**. Los ids y etiquetas **no se han renumerado** (se mantienen por guardados, desbloqueos y tests). Cuando este documento dice "nivel 3/4" se refiere al **orden de juego**; cuando dice `m03` se refiere al id.
3. **Los niveles 5+ siguen el guion antiguo de la sección 6 y NO son definitivos**: funcionan (se juegan y los tests pasan) pero tienen el ritmo y la narrativa de la primera versión. Hay que rehacerlos **uno a uno siguiendo `docs/ai/niveles.md`** (diálogos disparados por acciones del jugador, sin hablar con enemigos encima, escaneos obligatorios, descansos entre oleadas) y tomando como plantilla los niveles 1–4. Antes de rehacer uno, léelo en `js/data/missions/` y su `tests/`.
4. **La historia cambió en el Acto I** (protagonista, personajes, el hilo ALDE → Jaktfalk → BISMO → Obregon, y se **eliminó "Halley‑9"** y su arco de partículas Axion como nivel). Los niveles 5+ aún mencionan Halley‑9 y las piezas Axion en sus diálogos/descripción: es una **incoherencia conocida** que se arregla al rehacerlos, no un diseño a respetar. Ver 6 "Acto I" para la historia vigente.
5. **Control táctil (Android) en curso:** diseño y estado en `docs/ai/tactil.md` (joystick izquierdo = movimiento y mini‑impulso en el borde; derecho = giro, disparo y misiles en el borde; botón de vants; un toque = pasar diálogo).
6. Los números de enemigos, naves y armas están en `js/data/`. Para balance **edita los datos**, no este documento.

---

## 0. Visión general

- **Género:** shooter espacial 2D con vista cenital (top‑down), como los primeros juegos de naves. Referencia: `docs/referencia_perspectiva.png` (nave vista desde arriba, fondo estrellado, enemigos pequeños alrededor).
- **Plataforma:** navegador (HTML5 Canvas 2D + JavaScript puro, sin frameworks ni build).
- **Premisa:** la humanidad descubre a los **Incursores del Espacio Oscuro**, una especie biomecánica (no se sabe si son naves o seres vivos) que llega desde el cinturón de Kuiper. El jugador es un piloto novato que termina en el centro de la guerra y, más adelante, se alía con **Asil**, emisario de una especie alienígena amiga.
- **Protagonista [ACTUAL]:** el **Capitán Maurice Lendin** (hablante `piloto`), destinado en la estación **Freya II** a las órdenes de la **Comandante Ofelia Blommor** (`ofelia`). Reparto del Acto I: Liza Coleman y Marco Rosso (escuadra **Jaktfalk**, `liza`/`marco`), la Dra. Okafor (módulo BISMO), el Ing. Farlon (hangar/simulador) y Giovanni Rocha (escolta). Los hablantes están en `G.data.speakers` (`js/mission/dialogue.js`).
- **Tono [ACTUAL]:** el enemigo se llama **"hostiles"**; al principio nadie sabe si son naves o seres vivos. Se descubre poco a poco (aleación de ALDE incrustada, firma electromagnética, comportamiento orgánico de las muestras).
- **Bucle de juego:** Hangar (tienda/mejoras/historia) → Misión → Recompensas → Hangar.

---

## 1. Controles

| Acción | Tecla / ratón | Notas |
|---|---|---|
| Mover arriba / izquierda / abajo / derecha | **W / A / S / D** | Direcciones absolutas de pantalla: W siempre es arriba, A izquierda, S abajo, D derecha. |
| Apuntar (orientar nave y armas) | **Ratón** | La nave gira hacia el cursor con una velocidad de giro limitada (depende de la nave). |
| Disparo principal | **Clic izquierdo** (mantener) | |
| Misiles | **Espacio** | Si la nave tiene misiles. También lanza el Torpedo de Túnel en las misiones que lo usan. |
| Boost de aceleración | **Shift** | Si la nave lo tiene. **[ACTUAL]** La Vigía y la Lanza no tienen boost: su Shift es el **mini‑impulso (dash)** con cargas (ver 2.3). |
| Teletransporte | **E** | Salto en la dirección a la que **apunta** la nave. |
| Escudo activable | **Q** | Si la nave lo tiene. |
| Escaneo | **F** | Con enfriamiento (ver 2.6). |
| Interruptor de ataque automático de los vants | **R** | ON/OFF. |
| ~~Mandar un vant a atacar~~ | ~~Clic derecho~~ | **[ACTUAL] Eliminado:** los vants son 100 % automáticos (solo R). Ver 2.5. |
| Invocar a Asil | **C** | Desde el nivel 10. |
| Mapa grande | **M** / **Tab** | |
| Pausa / menú | **Esc** | |
| Ocultar la ayuda en pantalla | **H** | **[ACTUAL]** |
| Radio: completar línea / pasar a la siguiente | **Enter** | **[ACTUAL]** |
| Tras morir o fallar | **Enter** reintenta desde el punto de control · **Esc** vuelve al hangar | **[ACTUAL]** |

> **[ACTUAL]** Las teclas son **reasignables** (Opciones > Controles, `js/core/keys.js`, `G.Keys`); el código pide `G.Keys.code('accion')`, nunca una tecla fija. Esc, Enter, Tab y las teclas de pruebas (`?dev`) son fijas.
>
> El menú contextual del navegador debe bloquearse en el canvas (`contextmenu` → `preventDefault`).

---

## 2. Mecánicas principales

### 2.1 Movimiento con inercia
- Convención: 1 unidad = 1 px con zoom 1; eje Y hacia abajo; ángulo 0 = derecha.
- Cada frame: `dirInput = normalizar(teclas)` y `vObjetivo = dirInput * velMax`.
- La velocidad se acerca a `vObjetivo` con una aceleración máxima: `v += limitar(vObjetivo - v, acel * dt)`.
  - Así, si vas hacia arriba a velocidad máxima y mantienes **S**, la nave **primero frena** y después **acelera hacia abajo**, que es lo que se pidió.
  - Ejemplo con la nave inicial: pasar de +280 a −280 px/s tarda ~1,1 s.
- Sin teclas pulsadas, la nave frena suavemente (`frenadoLibre` = 30 % de `acel`), para que sea controlable aunque estemos en el espacio.
- **La rotación de la nave no afecta al movimiento ni a la cámara.** Solo orienta el sprite y las armas.
- La cámara sigue a la nave con un pequeño suavizado (lerp 0,12) y un ligero adelanto hacia el cursor (máx. 80 px).
- **Ralentización** (estados): multiplica `velMax` y `acel`.

### 2.2 Vida, blindaje y escudo
- **Casco (HP):** si llega a 0, la nave se destruye y la misión falla. Se puede reintentar desde el último punto de control si la misión lo tiene.
- **Escudo pasivo:** absorbe el daño antes que el casco. Tras **3 s** sin recibir daño se regenera a `regenEscudo`/s.
- **Escudo activable (Q):** burbuja que da **invulnerabilidad durante 2,5 s** y empuja a los enemigos cercanos. Enfriamiento de 18 s.
- **Resistencia (blindaje):** reduce un porcentaje del daño al casco (no al escudo).
- **Daño por contacto:** los enemigos que embisten aplican su daño y se destruyen (los strains) o rebotan (el resto).
- **Invulnerabilidad breve:** 0,15 s tras recibir un golpe por contacto, para evitar daño múltiple en el mismo frame.

### 2.3 Armas y habilidades del jugador

| Sistema | Daño | Cadencia / enfriamiento | Vel. proyectil | Alcance | Notas |
|---|---|---|---|---|---|
| Cañón láser (por cañón) | 10 | 6 disparos/s | 900 | 1000 **[ACTUAL]** | Con varios cañones se dispara en paralelo (separación de 10 px) o en abanico de ±6°. |
| Misil | 45 + área de 40 (radio 70) | 0,75 s entre misiles **[ACTUAL]** | 500 (acelera a 700) | 1200 | Autoguiado hacia el enemigo más cercano al cursor. Munición: 8, recarga 1 cada 3,6 s **[ACTUAL]**. |
| Cañón automático (torreta) | 6 | 4/s | 850 | 650 **[ACTUAL]** | Gira por sí solo hacia el enemigo más cercano. |
| Boost | — | dura 2,5 s, enfriamiento 10 s | — | — | `velMax` ×1,8 y `acel` ×2,5. Además libera de las ralentizaciones. |
| Teletransporte | — | enfriamiento 6 s | — | 320 px | Instantáneo, en la dirección a la que apunta la nave. No atraviesa los muros del Atractor (ver 3). Da 0,3 s de invulnerabilidad. |
| Bot de autoreparación | — | — | — | — | Repara 4 HP/s mientras no se reciba daño durante 2 s; 1,5 HP/s en combate. Tope: 60 % de la vida máxima en combate y 100 % fuera de combate. |
| Vants | 5 por disparo | 3/s | 800 | 500 **[ACTUAL]** | Ver 2.5. |
| **Mini‑impulso (dash)** **[ACTUAL]** | — | cargas (Vigía 5, Lanza 6), 1 carga cada 3,5 s | — | — | Sistema de la Vigía y la Lanza, en la tecla de boost: sacude la nave en la dirección pulsada (velocidad ×1,9 que decae sola, conserva el 30 % de la anterior) para esquivar. Se enseña en el nivel 1 ("Utiliza SHIFT para un microimpulso"). |

### 2.4 Mejoras compradas (por nave)
Cada nave tiene 4 líneas de mejora con 3 niveles; cada nivel cuesta más créditos:
1. **Armamento:** +15 % de daño por nivel.
2. **Casco:** +15 % de HP y +3 % de resistencia por nivel.
3. **Motores:** +7 % de `velMax` y +10 % de `acel` por nivel.
4. **Sistemas:** −10 % de enfriamiento en las habilidades y +1 vant o +2 misiles por nivel.

### 2.5 Vants (drones de apoyo)
- La nave despliega **1 vant cada `tDespliegue` segundos** hasta su máximo (2–4 según la nave).
- **Órbita:** los vants giran alrededor del jugador (radio 70 px, 120°/s) e interceptan los proyectiles enemigos que les tocan (hacen de escudo). Cada vant tiene **30 HP**.
- **R (interruptor):**
  - **ON:** cada vant libre ataca al **enemigo visible más cercano** al jugador (visible = dentro de la pantalla y no camuflado). Si no hay ninguno, sigue orbitando.
  - **OFF:** los vants solo orbitan y disparan a lo que se cruce a menos de 120 px.
  - En el HUD se ve un indicador del estado del interruptor.
- **[ACTUAL] Ya no hay órdenes manuales (clic derecho eliminado).** Con R en ON atacan al enemigo visible **más cercano al punto de apuntado** (cursor; en móvil, la dirección del joystick derecho), no al más cercano a la nave. Lo que sigue es el diseño original, **obsoleto**:
  1. Se buscan los enemigos que estén a menos de 180 px del punto del clic.
  2. Se elige el de **más vida actual**; si hay empate, el más cercano al clic.
  3. Se envía el vant libre que esté más cerca de ese enemigo. Si no hay vants libres, se reasigna el que lleve más tiempo atacando.
  4. Cuando el objetivo muere, el vant vuelve a orbitar, o pasa al ataque automático si R está en ON.
- Los vants destruidos se reponen con el ciclo de despliegue.

### 2.6 Escaneo (F), radar y minimapa
- **Minimapa:** abajo a la izquierda, circular, de 180 px de diámetro. Muestra al jugador, el objetivo, los puntos de interés descubiertos y los enemigos que detecta el radar.
- **Escaneo (F):** enfriamiento de 8 s. Emite un pulso que se expande hasta 2500 px y marca durante 5 s todo lo que encuentra (enemigos, restos, objetos, minas y enemigos camuflados). Los puntos de interés descubiertos quedan fijos en el minimapa.
- **Radar pasivo:** detecta enemigos a menos de 1200 px. En el nivel 1 está **desactivado** hasta que el guion lo activa (momento clave de la historia).
- **[ACTUAL] Alcance del escaneo por mapa:** `map.scanRange` sustituye a los 2500 px por defecto (nivel 1: 1500 px; nivel 2: 1700 px) para que un escaneo no descubra el siguiente punto. Los POI pueden ser `hidden`/`scanOnly` (solo aparecen al escanear) y `glow` (brillan). Los restos que da el escaneo son parte del guion, no decoración (ver `docs/ai/niveles.md`).
- **Mapa grande (M):** muestra todo lo descubierto en el nivel.

### 2.7 Economía y progresión
- **Créditos:** se consiguen al matar enemigos, completar objetivos y cumplir objetivos secundarios. Se gastan en naves y mejoras.
- **Fragmentos de plano:** objetos que se encuentran escondidos en los mapas (desde el nivel 4). Con **3 fragmentos** se desbloquea la compra de una nave.
- **Desbloqueos por historia [ACTUAL]:** se declaran en `unlock` de cada nave (`js/data/ships.js`): Lanza al completar `m01`, Céfiro al completar `m02`, Centinela y Umbral al completar `m03` (4.º nivel), Aurora al completar `m12`; Colmena y Bastión con 3 fragmentos de plano. Asil se desbloquea en la misión de descanso `d3` (tecla C).
- **[ACTUAL] Créditos sueltos:** los niveles no dan créditos infinitos al repetirlos (`sortie.firstTime`, p. ej. el nivel 3 `d1`).
- **Guardado:** en `localStorage` (niveles completados, créditos, naves, mejoras, fragmentos y opciones).

### 2.8 Reglas generales
- **No hay fuego amigo entre enemigos:** sus proyectiles y explosiones no se dañan entre sí.
- El jugador tampoco puede dañar a Asil ni a sus propios vants.
- Las minas solo afectan al jugador y a sus aliados.

---

## 3. Enemigos — los Incursores del Espacio Oscuro

Estética: siluetas orgánicas y quitinosas con luces de color (cian, magenta o naranja según el tipo), para que se distingan de un vistazo. Primero se dibujan como vectores en el canvas y más adelante se pueden cambiar por sprites.

**Escalado:** los HP y el daño de la tabla son los de base. Cada nivel los multiplica por `1 + 0,08·(nivel−1)`, y el nivel 11 en adelante añade un ×1,25 extra a los "endurecidos".

### 3.1 Clase menor

| Nombre (tipo) | Tamaño | HP | Vel. | Daño | Comportamiento | Créditos |
|---|---|---|---|---|---|---|
| **Strain** | pequeño | 12 | 340 | 15 (contacto) | Persigue al jugador con un giro limitado (180°/s) y se destruye al impactar. Aparece en enjambres. | 2 |
| **Espina** (disparador 1) | pequeño | 30 | 220 | 8 por disparo | Se mantiene a 350–450 px y dispara 1 proyectil cada 1,5 s (vel. 450). **Con menos del 20 % de HP muta en Strain frenético** (vel. 460, daño de contacto 20, se tiñe de rojo). | 4 |
| **Cardo** (disparador 2) | mediano | 80 | 160 | 10 por disparo | Dispara cada 1,2 s. **Cada 6 s lanza 2 esporas lentas** (vel. 320, daño 6) que **ralentizan al jugador un 40 % durante 3 s**. El boost cancela la ralentización. | 10 |
| **Hidra** (disparador 3) | grande | 220 | 110 | 14 por disparo | Ráfagas de 3 disparos. **Cada 9 s dispara 2 pulsos disruptores** (vel. 380, telegrafiados con 0,6 s de carga): si alguno impacta, **desactiva durante 5 s el escudo (pasivo y activable), la torreta automática y los vants** (los vants quedan inmóviles junto a la nave). | 25 |
| **Vórtice** (Atractor) | mediano | 120 | 90 | — | Cada 14 s crea un **área circular de 240 px de radio que dura 7 s**. Si el jugador está dentro, el borde funciona como **muro**: no se puede salir ni teletransportarse fuera. Antes de cerrarse, el área se marca durante 1 s. **Si el Vórtice muere, el área desaparece.** | 15 |
| **Lumen** (láser 1) | mediano | 60 | 120 | 20 DPS | Haz continuo de 3 s con 4 s de pausa. **El haz no apunta perfecto:** gira hacia el jugador a 55°/s y apunta a la posición del jugador de hace 0,35 s. Si el jugador maniobra, hace boost o se teletransporta, el haz se retrasa o falla. | 12 |
| **Marcador** (láser 2) | mediano | 70 | 140 | — | Marca al jugador con un láser fino. Mientras el haz esté activo, **los Strains a menos de 700 px ganan +35 % de velocidad y +100 % de giro** (persecución casi perfecta). Es un objetivo prioritario; se ve el haz que lo delata. | 14 |
| **Arpón** (láser 3) | grande | 180 | 210 | 30 + atracción | Fija al jugador con un rayo guía que **cambia de color durante 1,4 s (amarillo → naranja → rojo)** y después dispara un rayo rápido (vel. 1400). Si acierta, aplica **30 de daño y atrae al jugador hacia el Arpón** durante 1 s (450 px/s). Romper la línea de visión o teletransportarse durante la carga cancela el disparo. | 22 |
| **Sembrador** | mediano | 100 | 130 | — | Deja una mina cada 3 s (máx. 12 activas, cada una dura 30 s). Las minas se detectan a simple vista a menos de 250 px o con el escaneo. Ver la tabla de minas. | 12 |

> **[ACTUAL] Cambios de enemigos respecto a la tabla** (valores en `js/data/enemies.js`; guía `docs/ai/enemies.md`):
> - **Strain:** 12 HP, velocidad 380. Usa la IA `oscillator` (`def.osc`): alterna **perseguidor** (vector perfecto) y **precipitador** (2–3 embestidas con error de puntería). Puede ir **latente dentro de un asteroide** (`e.rock`, `emerge`) y despertarse por proximidad o alerta. Los gestiona el director `G.StrainDirector` (`js/mission/strains.js`: individuales, hordas y dispersos en el borde de los 11 × 11 cuadros activos).
> - **Strain de élite** (nivel 1): primer contacto con un hostil; en el guion lleva `hpMult` 4 y velocidad propia, y se mueve lento hasta que el diálogo lo "suelta".
> - **Espina:** ahora es **débil pero de disparos fuertes**; al 20 % de vida muta en Strain (`onLowHp.hpMult` × su vida) — vale para todos los niveles. Con `def.chase` acelera si el jugador huye y pierde el ritmo si se aleja demasiado.
> - **Cardo:** dispara con un **patrón** (`weapon.pattern`: ciclo con velocidad/daño/dispersión distintos y puntería con `lead`), y también usa `chase`. Aparece desde el 4.º nivel (`m03`).
> - **Lumen (reforzado):** 80 HP, velocidad 150, haz girando a 150°/s con retardo de 0,2 s, longitud 1100, 26 DPS, se mantiene a 600–820 px. El haz sigue a su `target` (jugador o aliado).
> - **Parásito** debuta en el 4.º nivel (`m03`) en lugar de la estación Halley‑9.
> - **Enemigos de práctica** (nivel 3, `d1`): `dianaMovil` (IA `wanderer`), `dianaStrain`, `dianaEspina`; son hologramas (`holo`, sin créditos ni códice).
> - Los enemigos pueden tener como objetivo a un **aliado** (`e.target`) y no solo al jugador (escoltas del Obregon); las habilidades especiales de algunos aún apuntan solo al jugador.
> - Todo lo demás de esta sección (Hidra, Vórtice, Marcador, Arpón, Sembrador, Égida, Médula, Acechador, nodrizas, legionarios) es el **diseño original**, ya implementado pero **no retocado**: se rehará con sus niveles.

**Tipos de mina** (el Sembrador elige al azar, con pesos):

| Mina | Efecto al activarse (radio 90) | Peso |
|---|---|---|
| Explosiva | 25 de daño | 40 % |
| EMP | Desactiva las habilidades (boost, teletransporte, escudo Q, misiles) durante 3 s | 20 % |
| Gravitatoria | Crea durante 4 s un pozo que ralentiza un 50 % y atrae hacia su centro | 20 % |
| Espora | Hace aparecer 3 Strains | 20 % |

### 3.2 Enemigos nuevos propuestos

| Nombre | Tamaño | HP | Vel. | Comportamiento | Créditos |
|---|---|---|---|---|---|
| **Parásito** | muy pequeño | 15 | 300 | Se adhiere al casco: −15 % de velocidad y 3 de daño/s por cada parásito. Se suelta con el boost, el teletransporte o el escudo Q, o si lo destruyen los vants o la torreta (el cañón principal no puede apuntar a la propia nave). | 3 |
| **Égida** (escudero) | mediano | 90 (×20 con coraza) | 120 | **[ACTUAL]** Casi indestructible mientras no ayuda a nadie. Cada 6 s da un escudo de 200 a 4 aliados durante 5 s y queda vulnerable; si cae, los escudos se apagan. Cada 20 s levanta 7 s una cúpula hexagonal que hace inmune a todo lo de dentro, salvo que el jugador entre en ella. | 15 |
| **Médula** (sanador) | mediano | 80 | 110 | Cura a los aliados cercanos 8 HP/s y huye del jugador. | 15 |
| **Acechador** | pequeño | 45 | 260 | Es **invisible** salvo a menos de 150 px o cuando lo revela el escaneo (F). Ataca por la espalda con 2 cuchillas (12 de daño cada una). Da sentido al escaneo en los niveles avanzados. | 12 |
| **Megaparásito** [ACTUAL] | pequeño | 90 | 320 | Se adhiere y bloquea los disparadores (cañones, misiles y rayo) 1,5 s, y otra vez cada 3,5 s mientras siga pegado. Se arranca con 3 impulsos separados al menos 2 s. Vants y torreta también lo dañan. | 15 |
| **Macro-acechador** [ACTUAL] | grande | 700 | 270 | Invisible salvo a menos de 220 px o escaneado. Se coloca a la espalda, suelta 7 Acechadores (máx. 14 vivos), queda visible 3 s y se retira. | 60 |
| **Cirial** | grande | 220 | 150 | Kamikaze que se reproduce: se detiene a incubar y expulsa 4‑5 crías que crecen, maduran y hacen lo mismo hasta la 4.ª generación (que solo persigue y explota). Máx. 36 vivos. Al llegar o al morir **explota en un radio de 140 px con 50 de daño**; la detonación se avisa con 1 s de parpadeo. También daña al jugador si se le mata demasiado cerca. Las crías tienen menos casco, radio y daño según su tamaño. | 25 |

### 3.3 Nodrizas (generadoras)
Son grandes y lentas, y producen enemigos de forma continua. Tienen **2 aberturas** que se abren al generar (en ese momento reciben ×1,5 de daño).

| Nombre | HP | Vel. | Produce | Defensas |
|---|---|---|---|---|
| **Matriz Enjambre** (nodriza 1) | 600 | 50 | 4 Strains cada 5 s (máx. 20 vivos) | Ninguna; depende del enjambre. |
| **Matriz Artillera** (nodriza 2) | 900 | 40 | 2 Espinas cada 8 s y 1 Cardo cada 16 s (máx. 10) | 2 torretas con 60 HP cada una. |
| **Matriz Focal** | 1000 | 35 | 1 Lumen o 1 Marcador cada 12 s (máx. 4) más Strains | Haz giratorio de 360° cada 10 s (15 DPS). |
| **Matriz Sembradora** | 800 | 60 | 1 Sembrador cada 15 s | Deja un campo de minas a su paso. |
| **Matriz Simbionte** | 1200 | 30 | Parásitos y Acechadores | Lleva una Égida pegada que la protege. |

### 3.4 Clase Legionario (naves "espejo")
Imitan a una nave humana y usan habilidades del jugador. Son mini‑jefes y llevan nombre propio en pantalla.

| Nombre | Stats | Habilidades | Aparece |
|---|---|---|---|
| **Legionario I — Vástago** | 70 % de la nave inicial del jugador (HP 70, vel. 250) | 2 cañones, esquiva lateral | Nivel 5 |
| **Legionario II — Réplica** | **Iguala a la mejor nave que el jugador tenga disponible en ese momento** (copia sus HP, su velocidad y uno de sus sistemas) | Teletransporte o boost, escudo pasivo, 2 vants  Casco mínimo de 1800 y más daño que el Vástago; anticipa el disparo, esquiva balas y se retira a recuperar el escudo. | Niveles 8 y 11 |
| **Legionario III — Heraldo** | 130 % de la mejor nave del juego | Teletransporte, escudo Q, misiles y 3 vants. Con menos del 40 % de vida hace aparecer 2 Réplicas. | Niveles 14–15 |

IA de los legionarios: se mueven de lado alrededor del jugador (strafing), usan el escudo Q cuando reciben más de 30 de daño en menos de 1 s y se teletransportan para escapar del cuerpo a cuerpo.

### 3.5 Clase Masiva (jefes)
Son enormes (600–1400 px) y están formados por **partes destruibles**: placas de blindaje, torretas (que usan IA de enemigos menores) y **núcleos**, que son el único punto vulnerable del cuerpo. Tienen fases según el % de HP de los núcleos y una barra de vida superior con su nombre.

#### Leviatán (niveles 6 y 9)
- **Forma:** algo entre una manta y un insecto. Tiene 6 placas y 1 núcleo frontal que solo queda expuesto cuando el cuerpo **acumula energía**.
- **HP:** placas de 300 cada una; núcleo de 2000.
- **Ataques:**
  - Barrido de haz frontal de 120° (40 DPS, avisado con 1,5 s de antelación).
  - Lluvia de esporas lentas.
  - Lanza oleadas de Strains por los costados.
  - 4 torretas tipo Espina.
  - **[ACTUAL]** Ejército de 28 Strains y 6 Strains de élite cada 26 s (máx. 56 vivos).
- **[ACTUAL] Rocas:** dos anillos que giran en sentidos opuestos a su alrededor y se regeneran a los 14 s. Los misiles los atraviesan. El Leviatán del nivel 6 no lleva ni anillos ni ejército.
- **Fases:**
  1. Fase 1 (100–60 %): placas y torretas.
  2. Fase 2 (60–25 %): libera un Vórtice cada 20 s.
  3. Fase 3 (menos del 25 %): enfurecido, ataca un 50 % más rápido y emite un pulso disruptor.
- **Nivel 6 [ACTUAL]:** hay que destruirlo a disparos en 5 min, antes de que dispare (ya no hay Torpedo de Túnel).

#### Behemot (nivel 11) — "masivo endurecido"
- Es una evolución del Leviatán: 3 núcleos y armadura que se regenera (cada placa vuelve a crecer a los 20 s si no se destruye el núcleo que tiene al lado).
- **HP:** 3 núcleos de 1800 cada uno; placas de 400.
- **Ataques:**
  - 2 Arpones integrados.
  - Anillo de minas gravitatorias.
  - "Grito": onda que **desactiva los vants y el escudo durante 4 s**.
  - Carga en línea recta a 600 px/s, telegrafiada con 1,5 s de antelación.
- Le escoltan Égidas.

#### Progenitoras — las grandes nodrizas (niveles 13, 15 y 17)
Son las productoras de los masivos. Miden más de 1200 px y son casi escenarios en sí mismas.

- **Progenitora Alfa (nivel 13):**
  - Coraza con 4 "úteros" (600 HP cada uno) que producen Matrices Enjambre y Artilleras.
  - Al destruir los 4 úteros queda expuesto el corazón (3000 HP).
  - Tiene un anillo de 8 torretas Lumen.
- **Progenitora Beta (nivel 15):**
  - Es un Leviatán incubándose (si se tarda más de 6 min, eclosiona un Leviatán adicional).
  - Tiene un escudo global que solo cae mientras haya 3 Faros‑ancla enemigos destruidos (que se regeneran).
- **Corazón Oscuro (nivel 17, jefe final):**
  - Es la Progenitora Reina, en 3 fases:
    1. **Coraza:** combina las defensas de Alfa y Beta.
    2. **Despertar:** el escenario se oscurece. Solo se ve por el escaneo y por la luz de los proyectiles, y aparecen Acechadores.
    3. **Colapso:** la Reina absorbe a sus propias criaturas para curarse. Hay que destruir los "cordones" mientras Asil sujeta el núcleo con un rayo tractor y el jugador dispara el último Torpedo de Túnel.

---

## 4. Naves del jugador

Todas las naves comparten el **cañón láser** como arma principal. La velocidad de giro es la del sprite al apuntar con el ratón.

| # | Nave | Cómo se obtiene | Precio | HP | Escudo (regen/s) | Resist. | Vel. máx | Acel. | Giro | Sistemas |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | **Vigía** | Inicial | — | 100 | 0 | 0 % | 280 | 500 | 540°/s | 1 cañón |
| 2 | **Lanza** | Tienda tras el nivel 1 | 1500 | 110 | 30 (6) | 5 % | 290 | 520 | 540°/s | 2 cañones + misiles |
| 3 | **Céfiro** | Tienda tras el nivel 2 | 2500 | 85 | 30 (8) | 0 % | 360 | 750 | 720°/s | 2 cañones + **boost** |
| 4 | **Centinela** | Tienda tras el nivel 3 | 3500 | 170 | 60 (6) | 15 % | 230 | 380 | 360°/s | 2 cañones + **torreta automática** + escudo pasivo reforzado |
| 5 | **Umbral** | Desbloqueo por historia (nivel 3) | 4000 | 110 | 40 (8) | 5 % | 300 | 560 | 600°/s | 2 cañones + **teletransporte** + boost corto (1,5 s) |
| 6 | **Colmena** | 3 fragmentos de plano (niveles 4–5) | 5500 | 140 | 50 (7) | 10 % | 260 | 460 | 450°/s | 1 cañón + **4 vants** (1 cada 6 s) + bot de reparación |
| 7 | **Bastión** | 3 fragmentos (niveles 7–8) | 7500 | 230 | 80 (8) | 25 % | 220 | 360 | 360°/s | 3 cañones + misiles + **escudo activable Q** + bot de reparación |
| 8 | **Aurora** | Regalo de Asil, tecnología mixta (nivel 12) | 12000 | 180 | 100 (12) | 15 % | 320 | 620 | 600°/s | 3 cañones + misiles + teletransporte + 3 vants + escudo Q |

Notas:
- La Vigía queda como nave "de entrenamiento"; sus mejoras son baratas.
- **[ACTUAL]** La tabla de arriba es la inicial. Los datos vigentes están en `js/data/ships.js`. Diferencias clave: la **Vigía** usa **mini‑impulso (dash, 5 cargas)** en lugar de no tener sistemas; la **Lanza** lleva misiles **y dash (6 cargas)**; **Céfiro** se desbloquea con `m02`, **Centinela** y **Umbral** con `m03` (4.º nivel, ya no "tras el nivel 3/Halley‑9"). La historia del **Umbral** ("salto corto con partículas Axion") queda **pendiente de reescribir** al rehacer los niveles 5+.
- Las naves tienen un **color y una silueta propios**, para que se vea la progresión.

---

## 5. Aliados

### Asil (desde el nivel 10, tecla C)
- Es una nave orgánica y luminosa, de color verde y dorado. Se invoca con **C**, tiene un **enfriamiento de 90 s** y **permanece solo 8 s [ACTUAL]** en el mapa (en algunas misiones está siempre presente porque lo pide el guion).
- **Habilidades:**
  - **[ACTUAL]** Ondas destructivas en área (130 de daño, radio 750, cada 0,9 s) y 8 rayos continuos de 380 de daño/s, cada uno a un enemigo. Siempre presente (misiones 12 y 17) hace el 12 % de ese daño.
  - Domo protector de 5 s sobre el jugador (absorbe 150 de daño), una vez por invocación.
  - Atrae la atención de los enemigos: sirve de señuelo para un 30 % de ellos.
- Si su vida llega a 0, **se retira** y se aplica el enfriamiento completo. No muere salvo cuando lo pide el guion.

### Otros aliados guionizados
- **Comandante Ofelia Blommor [ACTUAL]:** solo aparece en la radio (Freya II). Da el tutorial y los diálogos de misión.
- **Escoltas [ACTUAL]** (`escort`, `js/mission/allies.js`): cazas que orbitan al Obregon, disparan y pueden morir (Giovanni Rocha y Liza Coleman, `G.data.m03Escorts`). Los caídos no regresan en esa partida.
- **Escuadrones humanos y fragatas** en los niveles 7 y 17: IA simple y vida limitada.
- **Supervivientes, cargueros y lanzaderas:** objetivos de escolta.

---

## 6. Niveles

**Estructura:** un **hangar** (centro de operaciones) entre misiones, donde están la tienda, las mejoras, los diálogos, el códice de enemigos y la lista de misiones. Hay **17 misiones principales**, **3 misiones de descanso** con historia y poca acción, y **misiones secundarias** que se pueden repetir para conseguir créditos.

Formato de cada misión: *objetivo principal · objetivos secundarios · enemigos nuevos · recompensa.*

### Acto I — Contacto  ✅ (niveles 1–4 rehechos; sustituye al guion original)

> **Este bloque reemplaza por completo el guion antiguo del Acto I** (Corvus / muestras en Kuiper / Halley‑9). Los 4 niveles siguen las reglas de `docs/ai/niveles.md`: cada diálogo nace de una acción del jugador, casi nada de hablar con enemigos encima, escaneos obligatorios, descansos entre oleadas. **Son el modelo para rehacer el resto.**
> Hilo narrativo: se pierde el módulo de investigación **ALDE** → el jugador halla restos y un hostil nunca visto → miles de contactos y una huida con un motor experimental → la escuadra **Jaktfalk** necesita coordenadas para escapar → las muestras se llevan a **BISMO** (son orgánicas) → se escolta al transporte **Obregon** en la evacuación.

**1. Señal perdida** — id `m01`, mapa 16×32 cuadros de 500 px (8000×16000), recompensa 800 cr, desbloquea la Lanza
- **Premisa:** el Cap. Lendin busca el módulo de investigación **ALDE** desde Freya II. Radar apagado por guion.
- **Flujo:** intro (movimiento/inercia, "te marco la zona") → ir a la última posición conocida → **escanear (F)**: aparecen **restos "esquirla"** que forman un rastro, cada uno más arriba que el anterior → módulo ALDE (implosionado, sin supervivientes; hay que recuperar la caja negra) → **contacto**: una "cápsula" que acelera resulta ser un **Strain de élite** (armas bloqueadas hasta que el diálogo las habilita; el Strain llega a la vista justo al acabar la línea) → se le destruye → **primer escaneo** de sus restos (incrustaciones de ALDE y firma electromagnética) → **segundo escaneo** con el radar activo: cientos de puntos rojos → **huida hacia la fila 0 (Freya II)** con Strains individuales, hordas y dispersos → motor experimental de pulsos (control bloqueado, la nave pasa a `safe`).
- **Ramas (R3):** si el jugador sale de la zona de la caja negra, el objeto avanza muy lento hacia él; si lo toca se corta el diálogo y suena `contactHit`.
- **Secundario:** recuperar la caja negra de ALDE (+150 cr, desbloquea su bitácora).
- Los restos cambian de lugar en cada partida (`layout`, guardado en `sortie.m01Layout`). Punto de control antes del segundo escaneo.
- **Código:** `js/data/missions/m01.js`, `js/mission/steps_m01.js`, `js/mission/strains.js`.

**2. Cinturón de Kuiper** — id `m02`, mapa 12000×12000 con asteroides, recompensa 1200 cr, desbloquea el Céfiro
- **Premisa:** la escuadra **Jaktfalk** (Liza Coleman, Marco Rosso, Boria) y otras enviadas por ALDE no pueden recibir coordenadas por la **interferencia** de los hostiles. Hay que ir a **3 puntos de búsqueda** (aleatorios, cada uno más arriba que el anterior) y **enviar el paquete de coordenadas quedándose dentro del círculo**.
- **Flujo:** intro con enemigos (Strains desde la línea 4, primeras Espinas tras "hostiles extraños") → escaneo obligatorio de los restos (se descubre la aleación de las naves) → 1.er punto (Strains escondidos en asteroides, escaneo) → 2.º punto (envío + escombros + oleada) → 3.º punto (envío largo con secuencia `signalA` → oleada → descanso → `signalB` → oleada → descanso → `signalC`: solo entonces Jaktfalk "retorna a Freya II") → escena final con pulsos experimentales detectados.
- **Cajas negras** de Jaktfalk = pickups ocultos opcionales (se revelan al escanear).
- **Código:** `js/data/missions/m02.js`, `js/mission/steps_m02.js` (`introFight`, `hiddenStrains`, `wave`, `channelFight`). Punto de control en la oleada y en el 3.er punto.
- **Ya no existe** la cuenta atrás de 6 min ni las "5 muestras biológicas" del diseño original.

**3. BISMO y campo de pruebas** — id `d1`, misión de **descanso** (kind `rest`, sin combate real), mapa 10000×8000 (`halcon`), recompensa 300 cr + mejora gratuita de Sistemas nivel 1
- **Historia:** el casco de Lendin y los de Liza y Marco traen incrustaciones con la firma de los hostiles. Van al módulo **BISMO** (Biological Studies Module): la Dra. **Okafor** extrae las muestras. El Ing. **Farlon** presenta los **vants** y manda al campo de tiro.
- **Flujo:** intro (firmas en los cascos) → BISMO (Okafor, Liza, Marco) → Farlon (vants acoplados en el hangar) → **campo de tiro** (dianas móviles → drones que imitan Strain y Espina) → Okafor sobre las especificaciones → **simulador de vants** (otra ronda) → cierre de Okafor: las muestras tienen comportamiento **orgánico**; la próxima misión es destruir a una criatura y traer sus restos.
- Los lugares están **lejos a propósito** para que los diálogos (`wait: false`) suenen durante cada trayecto. Los vants se acoplan solo al llegar al simulador.
- **Código:** `js/data/missions/d1.js`.

**4. Escolta del Obregon** — id `m03` (etiqueta "3" en el catálogo), mapa `obregon` 12000×12000, recompensa 1500 cr, desbloquea **Centinela y Umbral**
- **Premisa:** las estaciones del sector se evacúan; el transporte **Obregon** va sin escolta y los hostiles ya lo detectaron. Ofelia envía a Lendin a unirse a él.
- **Flujo:** intro durante el vuelo → encuentro con el Obregon → **4 tramos** (`escortRoute`, uno por tramo, con punto de control): estaciones **Alfa, Beta y Gamma** y viaje de regreso. En cada parada el Obregon recupera casco, hay **abordaje** (jugador y escoltas se reparan) y suena el diálogo solo sin hostiles cerca → final: el Obregon enciende su motor de pulsos y todos saltan; la misión termina en éxito sin diálogo final.
- **Escoltas:** Giovanni Rocha y Liza Coleman (los tramos 3 y 4 solo llevan a Liza). Los `events` del tramo lanzan hostiles contra un escolta concreto; **nadie muere por guion**, pero pueden caer.
- Oleadas `m03a–d` de ataque continuo (7–8 por tramo): Strains, Espinas, Parásitos, Cardos y Lumen.
- **Código:** `js/data/missions/m03.js`, `js/mission/steps_m03.js` (`escortRoute`).

### Acto II — La amenaza crece  🛠 (borrador: falta rehacerlo)

> **Estado:** implementado y jugable, pero con el guion y el ritmo de la **primera versión**. **Hay que rehacerlo** con `docs/ai/niveles.md`, tomando los niveles 1–4 como modelo. Conserva los **ids** (`m04`–`m08`, `d2`) y las recompensas/desbloqueos, que dependen de guardados y tests.
> **Incoherencia conocida:** `m04` y `m05` ("Rastro Axion") y la descripción del catálogo aún presuponen la historia vieja (Halley‑9 y las partículas **Axion** como origen del Umbral). Al rehacerlos hay que **enlazar con el Acto I vigente** (ALDE, Jaktfalk, BISMO, Obregon, muestras orgánicas) y decidir de dónde sale el salto del Umbral.
> **Antes de rehacer cada nivel** (ver `docs/ai/niveles.md`, sección 6): lista de comprobación + su `tests/mNN.test.js`.

**4. Rastro Axion I**
- **Objetivo:** recuperar **3 de 6 piezas de investigación**. Las piezas emiten una señal débil: el escaneo indica la dirección pero no la posición exacta.
- **Secundario:** 3 **fragmentos de plano** escondidos (los de la Colmena).
- **Enemigos nuevos:** Vórtice (Atractor) y Marcador.
- **Recompensa:** 1800 créditos.

**5. Rastro Axion II**
- **Objetivo:** recuperar las 3 piezas restantes en un campo de restos lleno de minas.
- **Mini‑jefe:** **Legionario I (Vástago)**, la primera aparición de una "nave" enemiga que imita a las humanas.
- **Secundario:** fragmentos de plano restantes y rescatar a un piloto perdido (escolta corta).
- **Recompensa:** 2200 créditos. Con las piezas, la base construye el **Torpedo de Túnel**.

**S. Misiones secundarias** 🛠 (repetibles; **[ACTUAL]** se desbloquean al completar `m03`, el 4.º nivel de juego; `js/data/missions/side.js`; sin rehacer)
- **Chatarreo:** recoger 15 contenedores en un tiempo límite, con enemigos ligeros.
- **Escolta de carguero:** proteger un carguero lento hasta su destino.
- **Cacería:** destruir una Matriz concreta (la que toque según el progreso).
- **Desafío de pilotaje:** circuito de anillos en un campo de asteroides, sin armas. Premia con créditos según el tiempo.
- **Supervivencia:** oleadas infinitas; recompensa según el tiempo aguantado.
- Las recompensas escalan con el progreso; tope razonable de ~40 % del valor de una misión principal.

**6. Contra el reloj**
- **Guion:** se ha detectado un **Leviatán** que acumula energía para disparar contra la base.
- **Objetivo:** recorrer unos 9000 px en **4:30 min** esquivando enemigos y campos de minas, y **disparar el Torpedo de Túnel** al núcleo del Leviatán mientras lo tiene abierto (ventanas de 4 s cada 12 s).
- El torpedo es un objeto de misión que se lanza con la tecla de misiles y vuela despacio. Las torretas del Leviatán intentan derribarlo, así que hay que despejar el camino o acercarse mucho para lanzarlo.
- Hay una barra de energía del Leviatán; si se llena, la misión falla.
- **Recompensa:** 2500 créditos.

**7. Defensa del Módulo Kinsa**
- **Objetivo:** proteger la base (HP 5000, con torretas aliadas) contra 8 oleadas, incluidas 2 Matrices Artilleras.
- **Enemigos nuevos:** Hidra (con cilios que bloquean las habilidades al tocarlos), Superhidra y Égida.
- **Secundario:** que la base termine con más del 50 % de vida.
- Hay fragmentos de plano (Bastión) en restos dentro del mapa.
- **Recompensa:** 3000 créditos.

**8. Red de Faros**
- **Objetivo:** reactivar **4 estaciones‑faro** para restablecer la energía que llega a la Tierra. Activar una estación = quedarse 8 s dentro de su radio; la cuenta se pausa si el jugador sale.
- Cada faro activado atrae a una oleada.
- Al caer la oleada llegan legionarios: **un Vástago** en el faro 2, **dos** en el 3 y la **Réplica** en el 4.
- **Enemigos nuevos:** Arpón y Cirial. También hay Mega‑strains y Superhidras.
- **Secundario:** los fragmentos restantes del Bastión.
- **Recompensa:** 3200 créditos.

**D2. Descanso — "Ecos"**
- Patrulla tranquila por un campo de restos de la guerra. Se encuentran transmisiones extrañas (no humanas) que anticipan la llegada de Asil.
- Combate mínimo.
- **Recompensa:** 500 créditos.

### Acto III — Aliados  🛠 (borrador: falta rehacerlo)

> Igual que el Acto II: jugable con el guion original (`js/data/missions/m09.js`, `act3.js` con `d3` y `m10`, `m11.js`), pendiente de rehacer. Asil ya existe como aliado guionizado (`kind: 'asil'`) y con invocación (C).

**9. Gemelos**
- **Objetivo:** romper un cerco de 5 oleadas, destruir **dos Leviatanes** bajo oleadas sin fin y resistir un contraataque de 4 oleadas que cierran dos Vástagos **[ACTUAL]**.
- **Guion:**
  - Primero aparece uno; el segundo llega cuando el primero baja del 50 %.
  - A mitad de la misión aparece una nave desconocida que ataca a los Incursores: es **Asil**, que arrasa la zona unos segundos y se va; vuelve al final para presentarse.
- **Recompensa:** 4000 créditos.

**D3. Descanso — "El emisario"**
- Escena de diálogo en el hangar (el jugador puede moverse mientras suena).
- Asil explica que su pueblo libra **su propia guerra** contra los Incursores del Espacio Oscuro y que le enviaron como emisario.
- Se desbloquea la **invocación de Asil (C)**, con un tutorial breve.

**10. Hielo para el Módulo Kinsa**
- **Objetivo:** recoger **20 cubos de hielo**:
  - Se rompen asteroides helados (HP 60) y cada uno suelta de 1 a 3 cubos.
  - Llevar cubos ralentiza un 3 % por cubo, hasta un máximo de 10 cubos a la vez.
  - Se entregan en el colector de la base.
- **[ACTUAL]** Muy difícil: guarniciones en los tres campos, oleadas sin fin (más duras desde los 10 cubos) y, al entregar 20, un asalto final de 4 oleadas que cierra una Réplica.
- **Secundario:** entregar 30 cubos.
- **Recompensa:** 3500 créditos.

**11. Behemot**
- **Objetivo:** destruir al **Behemot**. Los enemigos de este nivel son "endurecidos" (HP ×1,25).
- **Mini‑jefe:** **Legionario II (Réplica)** aparece en la fase 2.
- **Recompensa:** 5000 créditos.

### Acto IV — El Espacio Oscuro  🛠 (borrador: falta rehacerlo)

> Igual que el Acto II: jugable (`js/data/missions/act4.js` con `m12`–`m17`, incluye el modo Supervivencia `sv`), pendiente de rehacer.

Visual del acto: fondo más negro, nebulosas moradas, **visión limitada a un radio de unos 700 px** alrededor del jugador (con viñeta oscura). El escaneo y la luz de los disparos se vuelven importantes.

**12. Emboscada**
- **Guion:** Asil guía al jugador hacia el Espacio Oscuro y sufren una emboscada.
- **Objetivo:** sobrevivir a 8 oleadas (~6 min). Asil está siempre presente, sin enfriamiento.
- **Enemigos nuevos:** Acechador y Médula.
- **Recompensa:** 5500 créditos y la **Aurora** queda disponible en la tienda.

**13. Progenitora Alfa**
- **Objetivo:** destruir la primera gran nodriza.
- **Recompensa:** 7000 créditos.

**14. El Archivo** (exploración)
- **Objetivo:** explorar las ruinas de una civilización que los Incursores aniquilaron y encontrar la **ubicación de las otras dos Progenitoras** (4 terminales que se activan escaneando cerca).
- **Mini‑jefe:** **Legionario III (Heraldo)** custodia el último terminal.
- Revelación de historia: los Incursores *eran* esa civilización, transformada.
- **Recompensa:** 6000 créditos.

**15. Progenitora Beta**
- **Objetivo:** destruir la Progenitora Beta antes de que eclosione el Leviatán (6 min).
- **Recompensa:** 8000 créditos.

**16. Sin Asil**
- **Guion:** Asil queda atrapado en un campo de Vórtices gigantes.
- **Objetivo:** destruir 5 Vórtices‑ancla **sin ayuda de Asil** (no se puede invocar) mientras llega un Heraldo. Al terminar, Asil se libera.
- **Recompensa:** 7000 créditos.

**17. Corazón Oscuro (final)**
- **Objetivo:** destruir a la Reina con ayuda de toda la flota humana y de Asil.
- Hay un punto de control al empezar cada fase.
- **Final:** se cierra la puerta del Espacio Oscuro y se desbloquean los créditos finales.

**Post‑juego (opcional):** modo **Supervivencia infinita** con tabla de récords local.

---

## 7. HUD y menús

- **Arriba a la izquierda:** barras de Casco y Escudo, y los iconos de las habilidades con su enfriamiento (Shift, E, Q, misiles con munición, F).
- **Abajo a la izquierda:** minimapa circular.
- **Abajo a la derecha:** estado de los vants (número, indicador AUTO ON/OFF) y Asil (enfriamiento).
- **Arriba, al centro:** objetivo actual, contador o cuenta atrás, y la barra del jefe cuando lo haya.
- **Cuadro de diálogo por radio:** retrato y texto con efecto de máquina de escribir, abajo al centro. Nunca pausa el juego ni bloquea al jugador, tampoco en las escenas.
- **Indicadores de borde:** flechas en el borde de la pantalla que señalan el objetivo y los enemigos peligrosos que están fuera de pantalla.
- **Avisos visuales:** el haz del Arpón cambia de color, las zonas del Vórtice se marcan antes de cerrarse y los Ciriales parpadean antes de explotar.
- **Menús:** título, hangar (misiones, tienda/naves, mejoras, códice, opciones), pausa, victoria/derrota con recompensas.

---

## 8. Arquitectura técnica propuesta

- **Sin dependencias.** `index.html` carga scripts clásicos (`<script src>`, sin módulos ES) en orden, todos dentro de un namespace global `G`. Así el juego **se abre con doble clic** (`file://`), sin servidor.
- **Bucle de juego:** `requestAnimationFrame` con **lógica a paso fijo de 1/60 s** (acumulador) y render interpolado. `dt` limitado a 0,1 s.
- **Resolución:** el canvas ocupa toda la ventana; un zoom base garantiza que se vean unos 1600 px de ancho del mundo.
- **Gráficos:** al principio, formas vectoriales dibujadas con el Canvas 2D. Cada entidad tiene una función `draw(ctx)` y una paleta, así que se pueden cambiar por imágenes (`G.assets`) más adelante sin tocar la lógica.
- **Sonido:** sintetizado con WebAudio (disparos, explosiones, alarmas), con control de volumen.
- **Colisiones:** círculos contra círculos, y segmento contra círculo para los láseres. Se usa una **rejilla espacial** (celdas de 256 px) porque habrá cientos de entidades.
- **Pools de objetos** para proyectiles y partículas.
- **Datos en archivos aparte** (data‑driven): naves, armas, enemigos y misiones se definen como objetos en `data/*.js`, sin lógica.

> **[ACTUAL]** La estructura real difiere de la propuesta inicial (no hay carpeta `allies/` ni `legion.js`, etc.). Es esta (guías por módulo en `docs/ai/`):

```
scape_from_darkspace/
  index.html (orden de carga de scripts)   CLAUDE.md   DISENO.md   PENDIENTE.md   README.md   docs.md   docs/ai/*.md
  css/style.css
  js/
    main.js  app.js (G.App: pantallas y salidas)  game.js (G.Game: bucle de partida)
    core/      loop, input, keys (teclas reasignables), camera, audio, save, utils, spatialgrid, pool, debug
    meta/      progress.js (G.Progress: créditos, naves, mejoras, misiones, opciones)
    world/     map, chunks, starfield, dark (visión limitada), projectiles, missiles, particles, hazards, scanner
    player/    ship, weapons, abilities, drones, asil
    enemies/   base, ai, abilities, mines, shapes
    bosses/    bossbase, shapes
    mission/   mission.js (motor de pasos), dialogue, allies, waves, strains (G.StrainDirector),
               steps_m01.js, steps_m02.js, steps_m03.js (pasos propios de los niveles rehechos)
    ui/        hud, minimap, menus, widgets
    data/      ships, weapons, enemies, upgrades, maps, campaign, progression, codex, logs, bosses,
               missions/ (m01…m09, m11, d1, d2, act3 (d3, m10), act4 (m12–m17, sv), side)
  tests/       run_all.js, faseN.test.js, mNN.test.js (por nivel rehecho), combate_n3.test.js
```

**Ejemplo de definición de datos** (orientativo):

```js
G.data.enemies.espina = {
  name: 'Espina', size: 14, hp: 30, speed: 220, turnRate: 4, credits: 4,
  ai: 'kiteShooter', keepDistance: [350, 450],
  weapon: { dmg: 8, rate: 1/1.5, projSpeed: 450 },
  onLowHp: { threshold: 0.2, transformTo: 'strainFrenetico' },
  color: '#ff9a3c'
};

G.data.missions.m01 = {
  id: 'm01', title: 'Señal perdida', map: { w: 8000, h: 8000, asteroids: 0.2 },
  radarEnabled: false,
  steps: [
    { type: 'dialogue', id: 'intro' },
    { type: 'reachArea', x: 4800, y: 2200, r: 300, hint: 'Usa F para escanear' },
    { type: 'spawn', enemy: 'strainElite', near: 'player', dist: 1500 },
    { type: 'killAll', tag: 'strainElite' },
    { type: 'enableRadar' },
    { type: 'dialogue', id: 'milesDeContactos' },
    { type: 'any', of: [
      { type: 'reachArea', x: 7600, y: 400, r: 250, label: 'Punto de salto' },
      { type: 'surviveWaves', waves: 'm01_waves' } ] }
  ],
  rewards: { credits: 800, unlockShips: ['lanza'] }
};
```

El **motor de misiones** recorre `steps` en orden. Cada tipo de paso (`dialogue`, `reachArea`, `collect`, `defend`, `escort`, `killAll`, `surviveWaves`, `timer`, `channel`, `boss`, `any`, `all`…) es un pequeño objeto con `start/update/isDone/isFailed`.

---

## 9. Plan de desarrollo por fases

> **[ACTUAL] Estado:** las **fases 0–10 están hechas** (detalle en `PENDIENTE.md`). Después se reescribieron los niveles 1–4 (ver sección 6 y `docs/ai/niveles.md`). **Fase actual (11): rehacer los niveles 5 en adelante** (m04–m17, d2, d3 y secundarias), de uno en uno y en orden, con el estándar de los niveles 1–4: guion encadenado por acciones del jugador, `tests/mNN.test.js` por nivel y revisión de la lista de comprobación. Esta lista de fases se conserva como **historia del desarrollo**, no como tareas pendientes.

Cada fase debe terminar **jugable** y con sus criterios de aceptación cumplidos antes de pasar a la siguiente. Conviene probar en el navegador al final de cada fase.

### Fase 0 — Base técnica
- `index.html`, el canvas a pantalla completa y el bucle a paso fijo.
- Entrada de teclado y ratón (incluido el clic derecho sin menú contextual).
- La cámara, el fondo estrellado con parallax de 2–3 capas y un overlay de depuración (FPS, número de entidades) que se activa con F3.
- **Acepta si:** se abre con doble clic, va a 60 FPS y el fondo se mueve con la cámara.

### Fase 1 — Nave y combate básico
- Física de movimiento de la sección 2.1, giro hacia el ratón, cañón láser y proyectiles con pool.
- Strain y Espina con IA básica, colisiones (rejilla espacial), casco y escudo, explosiones con partículas y muerte/reinicio.
- **Acepta si:**
  - Invertir la dirección frena primero y luego acelera.
  - Girar no cambia el movimiento.
  - La Espina muta en Strain con menos del 20 % de vida.

### Fase 2 — Mundo y HUD
- Mapa grande con límites, asteroides y el HUD de la sección 7.
- Minimapa, escaneo F, radar activable y mapa grande (M).
- Flechas de borde, puntos de interés y objetos recogibles.
- **Acepta si:** el escaneo revela los puntos de interés en el minimapa y el radar se puede encender y apagar por código.

### Fase 3 — Sistemas del jugador
- Misiles, torreta automática, boost, teletransporte, escudo pasivo y activable, y bot de reparación.
- **Vants completos** (órbita y R; el clic derecho original se eliminó después).
- Estados: ralentizado, desactivado, EMP, atraído.
- Todas las naves de la tabla 4 cargadas desde `data/ships.js`, con un selector de nave temporal para pruebas.
- **Acepta si:** cada nave se comporta según su tabla y los vants cumplen la sección 2.5.

### Fase 4 — Enemigos menores y oleadas
- Todos los enemigos de 3.1 y 3.2 y las minas.
- Sistema de oleadas (`waves.js`: composición, retardo, puntos de aparición fuera de pantalla).
- Regla sin fuego amigo entre enemigos y escalado por nivel.
- **Acepta si:**
  - Hay un "modo arena" de prueba que genera cada tipo de enemigo con una tecla.
  - Cada habilidad funciona como está descrita, incluido el apuntado imperfecto del Lumen.

### Fase 5 — Hangar, economía y guardado
- Menú principal y hangar: lista de misiones, tienda de naves, mejoras (2.4), códice y opciones.
- Créditos, fragmentos de plano y desbloqueos.
- Guardado y carga en `localStorage`.
- **Acepta si:** se compra una nave, se mejora, se recarga la página y todo se conserva.

### Fase 6 — Motor de misiones y Acto I
- `mission.js` con los tipos de paso, el sistema de diálogos (con retratos de texto) y las pantallas de victoria y derrota.
- Implementar las misiones 1, 2, D1 y 3 completas.
- **Acepta si:** el nivel 1 se juega de principio a fin con su guion (la escena del radar incluida) y da sus recompensas.

### Fase 7 — Nodrizas, legionarios y Acto II
- Las Matrices de 3.3 y los Legionarios I y II.
- Misiones 4, 5, 7, 8, D2 y las misiones secundarias.
- **Acepta si:** todas esas misiones se pueden completar y los fragmentos desbloquean la Colmena y el Bastión.

### Fase 8 — Jefes masivos
- `bossbase.js` (partes destruibles, fases, barra de jefe y avisos visuales).
- Leviatán y Behemot.
- Misiones 6 (Torpedo de Túnel y contrarreloj), 9 y 11.
- **Acepta si:** el Leviatán tiene sus 3 fases y la misión 6 se puede ganar y perder por tiempo.

### Fase 9 — Asil y Actos III‑IV
- Asil (invocación, IA, habilidades, retirada).
- Visión limitada del Espacio Oscuro, Legionario III y Progenitoras.
- Misiones D3, 10, 12–17 y el modo Supervivencia.
- **Acepta si:** la campaña se completa de principio a fin.

### Fase 10 — Pulido y balance
- Sonido WebAudio, efectos de pantalla (sacudida de cámara, destellos al recibir daño) y transiciones.
- Opciones de dificultad (Fácil ×0,7 de daño enemigo, Difícil ×1,3).
- Ajuste de números con playtest. Rendimiento: más de 300 entidades a 60 FPS.
- Sprites finales opcionales.

---

## 10. Pendientes y decisiones abiertas
- **Rehacer los niveles 5–17, D2, D3 y las secundarias** (Fase 11) con la metodología de `docs/ai/niveles.md`. Es la tarea principal pendiente.
- **Reescribir la historia de Axion / Halley‑9** (m04, m05, Umbral, `campaign.js`, `codex.js`, diálogos) para que enlace con el Acto I vigente (ALDE → Jaktfalk → BISMO → Obregon). Hoy esos textos son del diseño viejo.
- **Decidir la renumeración de la campaña:** `d1` es el 3.er nivel y `m03` el 4.º, pero conservan sus ids y etiquetas ("D1", "3"). Renumerar tocaría guardados, desbloqueos de `ships.js` y tests.
- **Decididos:** apuntar con el ratón (no con teclas); el nivel 1 se gana **huyendo hasta la fila 0** (ya no hay "aguantar oleadas"); nombres de enemigos y naves, los del código.
- Pantalla de lectura de bitácoras (`data/logs.js`): los objetos desbloquean textos, pero aún no hay interfaz.
- Texto del tutorial del nivel 1: dice "click derecho para disparar" y el disparo es con el **clic izquierdo** (revisar al pulir diálogos).
- Si se querrán sprites dibujados por el usuario: definir el tamaño y el formato (PNG con transparencia, orientados hacia la derecha = ángulo 0).
