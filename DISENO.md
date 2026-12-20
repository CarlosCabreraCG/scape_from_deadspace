# ESCAPE FROM DARKSPACE — Documento de diseño y plan de desarrollo

> Documento base para el desarrollo. Está pensado para entregarse a otro modelo/desarrollador y construir el juego **por fases** (ver sección 9).
> Todos los números son **tentativos**: están para tener un punto de partida jugable y se ajustan en la fase de balance.

---

## 0. Visión general

- **Género:** shooter espacial 2D con vista cenital (top‑down), como los primeros juegos de naves. Referencia: `docs/referencia_perspectiva.png` (nave vista desde arriba, fondo estrellado, enemigos pequeños alrededor).
- **Plataforma:** navegador (HTML5 Canvas 2D + JavaScript puro, sin frameworks ni build).
- **Premisa:** la humanidad descubre a los **Incursores del Espacio Oscuro**, una especie biomecánica (no se sabe si son naves o seres vivos) que llega desde el cinturón de Kuiper. El jugador es un piloto novato que termina en el centro de la guerra y, más adelante, se alía con **Asil**, emisario de una especie alienígena amiga.
- **Bucle de juego:** Hangar (tienda/mejoras/historia) → Misión → Recompensas → Hangar.

---

## 1. Controles

| Acción | Tecla / ratón | Notas |
|---|---|---|
| Mover arriba / izquierda / abajo / derecha | **W / A / S / D** | Direcciones absolutas de pantalla: W siempre es arriba, A izquierda, S abajo, D derecha. |
| Apuntar (orientar nave y armas) | **Ratón** | La nave gira hacia el cursor con una velocidad de giro limitada (depende de la nave). |
| Disparo principal | **Clic izquierdo** (mantener) | |
| Misiles | **Espacio** | Si la nave tiene misiles. |
| Boost de aceleración | **Shift** | Si la nave lo tiene. |
| Teletransporte | **E** | Salto en la dirección a la que **apunta** la nave. |
| Escudo activable | **Q** | Si la nave lo tiene. |
| Escaneo | **F** | Con enfriamiento (ver 2.6). |
| Interruptor de ataque automático de los vants | **R** | ON/OFF. |
| Mandar un vant a atacar | **Clic derecho** | Ver 2.5. |
| Invocar a Asil | **C** | Desde el nivel 10. |
| Mapa grande | **M** / **Tab** | |
| Pausa / menú | **Esc** | |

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
| Cañón láser (por cañón) | 10 | 6 disparos/s | 900 | 750 | Con varios cañones se dispara en paralelo (separación de 10 px) o en abanico de ±6°. |
| Misil | 45 + área de 40 (radio 70) | 0,6 s entre misiles | 500 (acelera a 700) | 1200 | Autoguiado hacia el enemigo más cercano al cursor. Munición: 8, recarga 1 cada 3 s. |
| Cañón automático (torreta) | 6 | 4/s | 850 | 450 | Gira por sí solo hacia el enemigo más cercano. |
| Boost | — | dura 2,5 s, enfriamiento 10 s | — | — | `velMax` ×1,8 y `acel` ×2,5. Además libera de las ralentizaciones. |
| Teletransporte | — | enfriamiento 6 s | — | 320 px | Instantáneo, en la dirección a la que apunta la nave. No atraviesa los muros del Atractor (ver 3). Da 0,3 s de invulnerabilidad. |
| Bot de autoreparación | — | — | — | — | Repara 4 HP/s mientras no se reciba daño durante 2 s; 1,5 HP/s en combate. Tope: 60 % de la vida máxima en combate y 100 % fuera de combate. |
| Vants | 5 por disparo | 3/s | 800 | 350 | Ver 2.5. |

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
- **Clic derecho (orden manual), funciona esté R activado o no:**
  1. Se buscan los enemigos que estén a menos de 180 px del punto del clic.
  2. Se elige el de **más vida actual**; si hay empate, el más cercano al clic.
  3. Se envía el vant libre que esté más cerca de ese enemigo. Si no hay vants libres, se reasigna el que lleve más tiempo atacando.
  4. Cuando el objetivo muere, el vant vuelve a orbitar, o pasa al ataque automático si R está en ON.
- Los vants destruidos se reponen con el ciclo de despliegue.

### 2.6 Escaneo (F), radar y minimapa
- **Minimapa:** abajo a la izquierda, circular, de 180 px de diámetro. Muestra al jugador, el objetivo, los puntos de interés descubiertos y los enemigos que detecta el radar.
- **Escaneo (F):** enfriamiento de 8 s. Emite un pulso que se expande hasta 2500 px y marca durante 5 s todo lo que encuentra (enemigos, restos, objetos, minas y enemigos camuflados). Los puntos de interés descubiertos quedan fijos en el minimapa.
- **Radar pasivo:** detecta enemigos a menos de 1200 px. En el nivel 1 está **desactivado** hasta que el guion lo activa (momento clave de la historia).
- **Mapa grande (M):** muestra todo lo descubierto en el nivel.

### 2.7 Economía y progresión
- **Créditos:** se consiguen al matar enemigos, completar objetivos y cumplir objetivos secundarios. Se gastan en naves y mejoras.
- **Fragmentos de plano:** objetos que se encuentran escondidos en los mapas (desde el nivel 4). Con **3 fragmentos** se desbloquea la compra de una nave.
- **Desbloqueos por historia:** la nave de teletransporte se desbloquea al terminar el nivel 3 y Asil al terminar el nivel 9.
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
| **Arpón** (láser 3) | grande | 140 | 80 | 30 + atracción | Fija al jugador con un rayo guía que **cambia de color durante 2,5 s (amarillo → naranja → rojo)** y después dispara un rayo rápido (vel. 1400). Si acierta, aplica **30 de daño y atrae al jugador hacia el Arpón** durante 1 s (450 px/s). Romper la línea de visión o teletransportarse durante la carga cancela el disparo. | 22 |
| **Sembrador** | mediano | 100 | 130 | — | Deja una mina cada 3 s (máx. 12 activas, cada una dura 30 s). Las minas se detectan a simple vista a menos de 250 px o con el escaneo. Ver la tabla de minas. | 12 |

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
| **Égida** (escudero) | mediano | 90 | 120 | Proyecta un escudo sobre los aliados a menos de 200 px: reciben un 50 % menos de daño. Se ve un enlace de luz entre ellos. Objetivo prioritario. | 15 |
| **Médula** (sanador) | mediano | 80 | 110 | Cura a los aliados cercanos 8 HP/s y huye del jugador. | 15 |
| **Acechador** | pequeño | 45 | 260 | Es **invisible** salvo a menos de 150 px o cuando lo revela el escaneo (F). Ataca por la espalda con 2 cuchillas (12 de daño cada una). Da sentido al escaneo en los niveles avanzados. | 12 |
| **Bulbo** | grande | 160 | 70 | Kamikaze lento. Al llegar o al morir **explota en un radio de 140 px con 50 de daño**; la detonación se avisa con 1 s de parpadeo. También daña al jugador si se le mata demasiado cerca. | 18 |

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
| **Legionario II — Réplica** | **Iguala a la mejor nave que el jugador tenga disponible en ese momento** (copia sus HP, su velocidad y uno de sus sistemas) | Teletransporte o boost, escudo pasivo, 2 vants | Nivel 11 |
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
- **Fases:**
  1. Fase 1 (100–60 %): placas y torretas.
  2. Fase 2 (60–25 %): libera un Vórtice cada 20 s.
  3. Fase 3 (menos del 25 %): enfurecido, ataca un 50 % más rápido y emite un pulso disruptor.
- **Nivel 6:** el Leviatán **no se pelea a fondo**. Hay que llegar hasta él a tiempo y disparar el **Torpedo de Túnel** (ver nivel 6) al núcleo cuando lo abra.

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
- Las naves tienen un **color y una silueta propios**, para que se vea la progresión.

---

## 5. Aliados

### Asil (desde el nivel 10, tecla C)
- Es una nave orgánica y luminosa, de color verde y dorado. Se invoca con **C**, tiene un **enfriamiento de 90 s** y **permanece 40 s** en el mapa (en algunas misiones está siempre presente porque lo pide el guion).
- **Habilidades:**
  - Lanza de luz que perfora enemigos (35 de daño).
  - Domo protector de 5 s sobre el jugador (absorbe 150 de daño), una vez por invocación.
  - Atrae la atención de los enemigos: sirve de señuelo para un 30 % de ellos.
- Si su vida llega a 0, **se retira** y se aplica el enfriamiento completo. No muere salvo cuando lo pide el guion.

### Otros aliados guionizados
- **Instructora (comandante) Ofelia:** solo aparece en la radio. Da el tutorial y los diálogos de misión.
- **Escuadrones humanos y fragatas** en los niveles 7 y 17: IA simple y vida limitada.
- **Supervivientes, cargueros y lanzaderas:** objetivos de escolta.

---

## 6. Niveles

**Estructura:** un **hangar** (centro de operaciones) entre misiones, donde están la tienda, las mejoras, los diálogos, el códice de enemigos y la lista de misiones. Hay **17 misiones principales**, **3 misiones de descanso** con historia y poca acción, y **misiones secundarias** que se pueden repetir para conseguir créditos.

Formato de cada misión: *objetivo principal · objetivos secundarios · enemigos nuevos · recompensa.*

### Acto I — Contacto

**1. Señal perdida** (mapa de 8000×8000)
- **Guion:**
  - Tutorial de movimiento por radio.
  - Misión: encontrar a la patrulla Corvus, desaparecida.
  - Tutorial del escaneo (F) → aparecen los restos destrozados.
  - Una señal en el radar se acerca: es un **Strain de élite** (HP ×5), algo extraño.
  - Combate contra él.
  - Ofelia ordena activar el radar → el minimapa se llena de **cientos de puntos rojos**.
- **Objetivo:** huir hasta el punto de salto (a unos 5000 px) **o** aguantar 6 oleadas (~4 min). Las oleadas son de Strains, y Espinas a partir de la oleada 3.
- **Secundario:** recuperar la caja negra de Corvus.
- **Recompensa:** 800 créditos; se desbloquea la Lanza.

**2. Cinturón de Kuiper** (mapa de 12000×12000, con asteroides)
- **Objetivo:** explorar y conseguir **5 muestras biológicas** de restos de enemigos (escanear y recoger) antes de que lleguen los refuerzos (cuenta atrás de 6 min; al acabar, la misión termina). Con 3 muestras como mínimo, la misión se aprueba.
- **Enemigos nuevos:** Cardo y Sembrador.
- **Secundario:** destruir una Matriz Enjambre dormida.
- **Recompensa:** 1200 créditos y entradas del códice.

**D1. Descanso — "Lo que trajimos de Kuiper"** (sin combate o casi sin él)
- El jugador recorre la estación base Halcón‑3. Hay diálogos con científicos sobre las muestras ("¿son naves o están vivos?") y una prueba de tiro en un campo de práctica con dianas.
- Introduce los vants en un simulador.
- **Recompensa:** 300 créditos y la mejora gratuita de Sistemas nivel 1.

**3. Estación Halley‑9**
- **Objetivo:** llegar a la estación de investigación, que está infestada. Hay que defender **3 cápsulas de supervivientes** mientras se acoplan a la lanzadera (zona a defender durante 45 s cada una) y buscar los módulos de investigación de **partículas Axion**.
- **Guion:**
  - La estación colapsa a mitad de misión.
  - Solo se salvan los supervivientes y los módulos se pierden, dispersos por el sector.
  - Un científico explica que encontraron una energía que **amplifica el efecto túnel**.
  - Se desbloquea la **Umbral** (teletransporte corto).
- **Enemigos nuevos:** Lumen y Parásito.
- **Recompensa:** 1500 créditos.

### Acto II — La amenaza crece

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

**S. Misiones secundarias** (repetibles, aparecen en el hangar a partir del nivel 3)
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

**7. Defensa de Halcón‑3**
- **Objetivo:** proteger la base (HP 5000, con torretas aliadas) contra 8 oleadas, incluidas 2 Matrices Artilleras.
- **Enemigos nuevos:** Hidra y Égida.
- **Secundario:** que la base termine con más del 50 % de vida.
- Hay fragmentos de plano (Bastión) en restos dentro del mapa.
- **Recompensa:** 3000 créditos.

**8. Red de Faros**
- **Objetivo:** reactivar **4 estaciones‑faro** para restablecer la energía que llega a la Tierra. Activar una estación = quedarse 8 s dentro de su radio; la cuenta se pausa si el jugador sale.
- Cada faro activado atrae a una oleada.
- **Enemigos nuevos:** Arpón y Bulbo.
- **Secundario:** los fragmentos restantes del Bastión.
- **Recompensa:** 3200 créditos.

**D2. Descanso — "Ecos"**
- Patrulla tranquila por un campo de restos de la guerra. Se encuentran transmisiones extrañas (no humanas) que anticipan la llegada de Asil.
- Combate mínimo.
- **Recompensa:** 500 créditos.

### Acto III — Aliados

**9. Gemelos**
- **Objetivo:** destruir **dos Leviatanes**.
- **Guion:**
  - Primero aparece uno; el segundo llega cuando el primero baja del 50 %.
  - A mitad de la misión aparece una nave desconocida que ataca a los Incursores: es **Asil**, que lucha a favor del jugador durante el resto de la misión.
- **Recompensa:** 4000 créditos.

**D3. Descanso — "El emisario"**
- Escena de diálogo en el hangar.
- Asil explica que su pueblo libra **su propia guerra** contra los Incursores del Espacio Oscuro y que le enviaron como emisario.
- Se desbloquea la **invocación de Asil (C)**, con un tutorial breve.

**10. Hielo para Halcón‑3**
- **Objetivo:** recoger **20 cubos de hielo**:
  - Se rompen asteroides helados (HP 60) y cada uno suelta de 1 a 3 cubos.
  - Llevar cubos ralentiza un 3 % por cubo, hasta un máximo de 10 cubos a la vez.
  - Se entregan en el colector de la base.
- Los Sembradores minan los campos de hielo.
- **Secundario:** entregar 30 cubos.
- **Recompensa:** 3500 créditos.

**11. Behemot**
- **Objetivo:** destruir al **Behemot**. Los enemigos de este nivel son "endurecidos" (HP ×1,25).
- **Mini‑jefe:** **Legionario II (Réplica)** aparece en la fase 2.
- **Recompensa:** 5000 créditos.

### Acto IV — El Espacio Oscuro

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
- **Cuadro de diálogo por radio:** retrato y texto con efecto de máquina de escribir, abajo al centro. No pausa el juego, salvo en las escenas.
- **Indicadores de borde:** flechas en el borde de la pantalla que señalan el objetivo y los enemigos peligrosos que están fuera de pantalla.
- **Avisos visuales:** el haz del Arpón cambia de color, las zonas del Vórtice se marcan antes de cerrarse y los Bulbos parpadean antes de explotar.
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

```
scape_from_darkspace/
  index.html
  css/style.css
  js/
    core/      loop.js, input.js, camera.js, audio.js, save.js, utils.js (vec2, rand, clamp), spatialgrid.js, pool.js
    world/     starfield.js, asteroid.js, pickup.js, poi.js
    player/    ship.js, weapons.js, abilities.js, drones.js
    enemies/   base.js, ai.js (steering), minor.js, carriers.js, legion.js, mines.js
    bosses/    bossbase.js (partes + fases), leviathan.js, behemoth.js, progenitor.js
    allies/    asil.js, friendly.js
    mission/   mission.js (motor de objetivos/disparadores), dialogue.js, waves.js
    ui/        hud.js, minimap.js, menus.js, hangar.js, codex.js
    data/      ships.js, weapons.js, enemies.js, upgrades.js, missions/m01.js … m17.js, d1-3.js, side.js
    main.js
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
- **Vants completos** (órbita, R, clic derecho con la regla del enemigo de más vida cerca del clic).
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
- Confirmar si se prefiere **apuntar con el ratón** (lo propuesto) o rotar con teclas adicionales.
- Decidir si el nivel 1 se gana **llegando al punto de salto o aguantando las oleadas** (lo propuesto: cualquiera de las dos cosas).
- Nombres finales de enemigos y naves (los de este documento son propuestas).
- Si se querrán sprites dibujados por el usuario: definir el tamaño y el formato (PNG con transparencia, orientados hacia la derecha = ángulo 0).
