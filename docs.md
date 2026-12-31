# docs.md — Escape from Darkspace

## datos_para_humano

Valores actuales para revisar rápido. Formato: `variable = valor  # qué es`.
Cada encabezado es el archivo `.js` donde se editan (carpeta `js/data/` salvo que se indique).
Los valores son los **base**: luego se escalan (ver `enemies.js` → escala por nivel, y `upgrades.js` → mejoras).

---

## maps.js  (y `missions/*.js`)
Cada mapa es `w` × `h` px = su **zona de misión** (cuadros de 500 px: m01 = 16 × 16). Alrededor hay un anillo explorable de 20 cuadros por lado (todo configurable en `maps.js` → `G.data.world`):
```
world.cell = 500            # px por cuadro
world.margin = 20           # cuadros explorables fuera de la zona de misión, por lado
world.activeRadius = 5      # 5 a cada lado = 11 x 11 cuadros cargados
world.graceSec = 10         # s de gracia al cruzar la línea roja
world.maxDormant = 120      # memoria: enemigos simples guardados
world.wild = {credits, repair, enemies}   # probabilidad por cuadro del anillo
world.tokensDefault = 1     # fichas por mapa (tokens: n en el mapa lo cambia)
world.tokenReward = null    # PENDIENTE: nave que dan todas las fichas
```

```
# --- maps.js ---
sandbox.w = 8000          # ancho mapa Simulador de combate
sandbox.h = 8000          # alto mapa Simulador
sandbox.start = (4000, 4000)   # aparición del jugador
sandbox.asteroids.count = 240  # cantidad de asteroides

# --- missions/m01.js --- (Nivel 1 "Señal perdida")
m01.w = 8000
m01.h = 8000
m01.start = (1000, 7000)

# --- missions/m02.js ---
m02.w = 12000   m02.h = 12000
# --- missions/d1.js ---   (D1, mapa "halcon")
halcon.w = 5000   halcon.h = 5000
# --- missions/m03.js ---  (mapa "halley")
halley.w = 10000  halley.h = 10000
# --- missions/m04.js ---
m04.w = 11000     m04.h = 11000
# --- missions/m05.js ---
m05.w = 11000     m05.h = 11000
# --- missions/m06.js ---
m06.w = 12000     m06.h = 6000
# --- missions/m07.js ---
m07.w = 10000     m07.h = 10000
# --- missions/m08.js ---
m08.w = 12000     m08.h = 12000
# --- missions/d2.js ---
d2.w = 9000       d2.h = 9000
# --- missions/m09.js ---
m09.w = 14000     m09.h = 14000
# --- missions/act3.js --- (D3 y M10)
d3.w = 5000       d3.h = 5000
m10.w = 11000     m10.h = 11000
# --- missions/m11.js ---
m11.w = 14000     m11.h = 14000
# --- missions/side.js --- (secundarias)
sideA.w = 9000    sideA.h = 9000     # chatarreo, cacería, supervivencia
sideEsc.w = 12000 sideEsc.h = 6000   # escolta
sidePil.w = 8000  sidePil.h = 8000   # pilotaje
```
Misiones m12–m17 no tienen archivo de mapa propio todavía (revisar `campaign.js`).

Otros valores relacionados con el mapa (en `js/world/map.js`, no en `data/`):
```
exploreCell = 500   # px por cuadro de "explorado" (viene de world.cell)
SpatialGrid(256)    # celda de colisiones de asteroides (map.js:7)
```

---

## ships.js  (stats de las naves del jugador)
Variables por nave: `hull` = vida del casco · `shield` = escudo · `shieldRegen` = escudo regenerado/s · `resist` = resistencia al daño (0.05 = 5 %) · `maxSpeed` = velocidad máxima px/s · `accel` = aceleración px/s² · `turnRate` = giro °/s · `cannons` = nº de cañones.

```
# vigia  (nave 1, inicial)
vigia.hull = 100          # Vida (casco) de la nave 1
vigia.shield = 0          # Escudo
vigia.shieldRegen = 0
vigia.resist = 0.00
vigia.maxSpeed = 280      # Velocidad máxima
vigia.accel = 500
vigia.turnRate = 540
vigia.cannons = 1
vigia.systems.dash = true     # mini-impulso (tecla de boost, Shift): ver weapons.js -> abilities.dash
vigia.price = 0

# lanza   hull=110 shield=30  shieldRegen=6  resist=0.05 maxSpeed=290 accel=520 turnRate=540 cannons=2  systems: misiles          price=1500  (desbloq: m01)
# cefiro  hull=85  shield=30  shieldRegen=8  resist=0.00 maxSpeed=360 accel=750 turnRate=720 cannons=2  systems: boost 2.5 s     price=2500  (desbloq: m02)
# centinela hull=200 shield=60 shieldRegen=6 resist=0.15 maxSpeed=260 accel=380 turnRate=360 cannons=3 (mejorable a 5)  systems: torreta+misiles guiados+en grupo         price=3500  (desbloq: m03)
# umbral  hull=110 shield=40  shieldRegen=8  resist=0.05 maxSpeed=300 accel=560 turnRate=600 cannons=2  systems: teleport+boost 1.5 s price=4000 (desbloq: m03)
# colmena hull=140 shield=50  shieldRegen=7  resist=0.10 maxSpeed=260 accel=460 turnRate=450 cannons=1  systems: 4 vants+bot     price=5500  (3 fragmentos)
# bastion hull=230 shield=80  shieldRegen=8  resist=0.25 maxSpeed=220 accel=360 turnRate=360 cannons=3  systems: misiles+escudo Q+bot price=7500 (3 fragmentos)
# aurora  hull=180 shield=100 shieldRegen=12 resist=0.15 maxSpeed=320 accel=620 turnRate=600 cannons=3  systems: todo            price=12000 (desbloq: m12)

# shipCommon (todas las naves)
shipCommon.radius = 14          # tamaño visual
shipCommon.hitRadius = 10       # colisión
shipCommon.idleBrake = 0.3      # frenado sin teclas (30 % de accel)
shipCommon.shieldDelay = 3      # s sin daño antes de regenerar escudo
shipCommon.contactInvuln = 0.15 # invulnerabilidad tras choque
```

---

## weapons.js  (balas, misiles, habilidades)
```
# Cañón láser (arma principal de la nave)
laserCannon.dmg = 10          # daño por proyectil y por cañón
laserCannon.rate = 6          # disparos/s
laserCannon.projSpeed = 900   # VELOCIDAD DE BALA del jugador (px/s)
laserCannon.range = 750       # alcance px

# Misil autoguiado
missile.dmg = 45              # daño directo
missile.aoeDmg = 40           # daño de área
missile.aoeR = 70             # radio del área
missile.speed = 500           # velocidad inicial
missile.maxSpeed = 700
missile.range = 1200
missile.ammo = 8              # munición máx
missile.reload = 3            # s por recarga de 1 misil
missile.interval = 0.6        # s entre misiles

# Torreta (Centinela)
turret.dmg = 6   turret.rate = 4   turret.projSpeed = 850   turret.range = 450

# Vant (Colmena / Aurora)
drone.dmg = 5    drone.rate = 3    drone.projSpeed = 800    drone.range = 350
abilities.drones.hp = 30      # vida de cada vant
abilities.drones.speed = 420

# Habilidades
abilities.dash.charges = 5          # mini-impulso de la Vigía: cargas máximas
abilities.dash.recharge = 3.5       # s por carga
abilities.dash.speed = 1.9          # velocidad tras el impulso = maxSpeed × esto (decae sola)
abilities.boost.cooldown = 10        abilities.boost.speedMult = 1.8
abilities.teleport.distance = 320    abilities.teleport.cooldown = 6
abilities.activeShield.duration = 2.5  abilities.activeShield.cooldown = 18
abilities.repairBot.rate = 4         # HP/s fuera de combate
abilities.repairBot.combatRate = 1.5 # HP/s en combate
```

---

## upgrades.js  (mejoras de la nave, 3 niveles cada una)
```
upgrades.maxLevel = 3
upgrades.costMult = [1, 2, 3.5]   # coste = ship.upgradeBase × esto
upgrades.lines.weapons.dmg = 0.15   # +15 % daño por nivel
upgrades.lines.hull.hp = 0.15       # +15 % casco por nivel
upgrades.lines.hull.resist = 0.03   # +3 % resistencia por nivel
upgrades.lines.engines.speed = 0.07 # +7 % velocidad por nivel
upgrades.lines.engines.accel = 0.10 # +10 % aceleración por nivel
upgrades.lines.systems.cooldown = 0.10  # −10 % enfriamiento por nivel
```
(`upgradeBase` por nave está en `ships.js`: vigia 100, lanza 300, cefiro 400, centinela 550, umbral 600, colmena 800, bastion 1000, aurora 1500.)

---

## enemies.js  (vida, velocidad y daño de enemigos)
Campos: `hp` = vida · `speed` = velocidad px/s · `contactDmg` = daño al chocar · `credits` = créditos al morir · `weapon.dmg` / `weapon.projSpeed` = daño y VELOCIDAD DE BALA enemiga · `weapon.interval` = s entre disparos.

```
# Escala por nivel de misión (enemies.js, final del archivo)
levelScale(nivel) = 1 + 0.08 × (nivel − 1)   # multiplica HP y daño (nivel 1 = ×1)
hardenedMult(nivel) = 1.25 si nivel >= 11     # HP extra "endurecidos"

# --- Clase menor ---
strain.hp = 12       strain.speed = 380 (antes 340)  strain.contactDmg = 15 (kamikaze)      strain.credits = 2
strain.osc = {chaseSpeed:340, rushSpeed:650, range:340, hold:0.8, recoverTime:0.4, aimMin:0.06, aimMax:0.36, chaseTime:[2.5,4.5], rushes:[2,3]}
   # Strain oscilante: PERSEGUIDOR (vector perfecto a chaseSpeed) <-> PRECIPITADOR (2-3 embestidas a rushSpeed con error de puntería aimMin..aimMax rad; vuelve a apuntar tras hold+recoverTime = 1,2 s, antes 2,7 s)
strainFrenetico.hp = 12  speed = 460  contactDmg = 20
espina.hp = 30       speed = 220  contactDmg = 8   weapon.dmg = 8   weapon.projSpeed = 450  weapon.interval = 1.5  credits = 4
cardo.hp = 80        speed = 160  contactDmg = 10  weapon.dmg = 10  weapon.projSpeed = 460  weapon.interval = 1.2  credits = 10
hidra.hp = 220       speed = 110  contactDmg = 20  weapon.dmg = 14 (ráfaga de 3)  weapon.projSpeed = 480  interval = 2.2  credits = 25
vortice.hp = 440     speed = 115   contactDmg = 10  (agujero gravitatorio, sin arma)  credits = 15
lumen.hp = 160        speed = 150  contactDmg = 8   beam.dps = 20 (rayo continuo)     credits = 12
marcador.hp = 260     speed = 140  contactDmg = 8   credits = 14
arpon.hp = 180       speed = 210   contactDmg = 12  harpoon.dmg = 30  harpoon.speed = 1400  credits = 22
sembrador.hp = 100   speed = 130  contactDmg = 8   (minas cada 3 s, máx 12)          credits = 12
parasito.hp = 15     speed = 300  attach.dps = 3   credits = 3
egida.hp = 90        speed = 120  (coraza ×20 salvo al ayudar; escudo de 200 a 4 aliados; cúpula)  # def.aegis
medula.hp = 80       speed = 110  (cura aura 8 HP/s)
acechador.hp = 45    speed = 260
macroAcechador.hp = 700   speed = 270  (suelta 7 Acechadores)  # def.ambush
megaParasito.hp = 90      speed = 320  attach.jam = 1,5 s cada 3,5 s  attach.shakes = 3
cirial.hp = 220       speed = 150   fuse.dmg = 50 (explota)
strainElite.hp = 60  speed = 300
legionario1 (Vástago).hp = 1200   speed = 250  weapon.dmg = 6   weapon.projSpeed = 620
legionario2 (Réplica).hp = 1800  speed = 280  weapon.dmg = 7   weapon.projSpeed = 650
dronLegion.hp = 18   speed = 300  weapon.dmg = 3   weapon.projSpeed = 520
diana.hp = 20        (blanco de práctica, inmóvil)

# --- Matrices (miniboss) ---
matrizEnjambre.hp = 600    matrizArtillera.hp = 900    matrizFocal.hp = 1000
matrizSembradora.hp = 800  matrizSimbionte.hp = 1200
torretaMatriz.hp = 60      egidaAcoplada.hp = 90

# --- Minas (G.data.mines) ---
mines.types.explosive.dmg = 25     mines.radius = 90
```

---

## bosses.js  (jefes y sus partes destruibles)
El jefe en sí tiene `hp: 1`; su vida real está en las **partes** (placas + núcleo).
```
# Leviatán (m06, m09)
placaLeviatan.hp = 300      nucleoLeviatan.hp = 2000     torretaEspina.hp = 80
leviatan.speed = 38         leviatan.radius = 300
rocaLeviatan.hp = 220       leviatan.boss.orbit.regen = 14   leviatan.boss.army.every = 26

# Behemot (m11)
placaBehemot.hp = 400       nucleoBehemot.hp = 1800      arponIntegrado.hp = 120
behemot.speed = 52          behemot.radius = 340

# Legionario III — Heraldo
legionario3.hp = 234        legionario3.speed = 320

# Progenitora Alfa
uteroAlfa.hp = 600    corazonAlfa.hp = 3000   torretaLumen.hp = 140   vorticeAncla.hp = 420
progenitoraAlfa.speed = 12   radius = 620

# Progenitora Beta
faroAncla.hp = 450    corazonBeta.hp = 2600
progenitoraBeta.speed = 16   radius = 560

# Corazón Oscuro (final)
corazonReina.hp = 4200   cordon.hp = 500
corazonOscuro.speed = 10   radius = 700
```

---

## progression.js  (dificultad)
```
difficulty.easy.enemyDmg = 0.7     # Fácil: enemigos hacen 70 % de daño
difficulty.normal.enemyDmg = 1
difficulty.hard.enemyDmg = 1.3
newSave().credits = 0              # créditos iniciales
```


---

## Nivel 1 (m01.js): nomenclatura de coordenadas y valores
```
# Coordenadas del nivel (cuadros de 500 px). 0×0 = esquina INFERIOR IZQUIERDA; X crece a la derecha, Y hacia arriba.
# El motor usa píxeles con Y hacia abajo: en m01.js px(X) = X·500 y py(Y) = 16000 − Y·500.
# Son PUNTOS de la cuadrícula (6×0 = 3000 px desde la izquierda, en el borde inferior).
m01.w = 8000   m01.h = 16000        # 16 × 32 cuadros (zona de misión)
start = 6×0                         # aparición del jugador (mirando hacia arriba)
ultima (marca de búsqueda) = 4×7    # la antigua posición subida 2 cuadros
esq1..esq3 y alde = ALEATORIOS en cada partida (se conservan al reintentar): esq1 en Y 6–9, cada esquirla más arriba que la anterior,
               ALDE en Y 27,5–30 (siempre lo más arriba); X entre 2 y 14. 'ultima' (zona de búsqueda) 1 cuadro bajo esq1. Ver layout() en m01.js
meta = fila 0 (y >= 15500 px)       # reachY; el motor experimental propulsa la nave y cierra la misión
blackBoxEvent: r = 150 px; el contador empieza al acabar el diálogo 'wreck'; spawnAt = 6 s; after = 5 s (dura hasta DESPUÉS del impulso:
               T = spawnAt + duración del diálogo hasta la línea 6 + after); dist = 2100 px, showDist = 520 px, hpMult = 4
               el Strain aparece QUIETO y se mueve desde la línea 4 de 'contact'; está a la vista al acabar la línea 6; cañones en la línea 8
               osc primer Strain = {chaseSpeed:190, rushSpeed:560, range:520}
scanRange = 1500 px (3 cuadros) en m01; por defecto 2500 px
strainField (strains.js): individualEvery = [8, 16] s · rockChance = 0.5 · wakeRadius = 350 · alertRadius = 800
                          hordeEvery = [30, 50] s · hordeSize = [10, 15] · disperseCount = 14 · maxAlive = 60
                          disperseAtY = filas 25, 21, 17, 13, 9, 5 y 2,5 (cruzar una fila dispara un anillo de dispersos)
ambush = 10 perseguidores a 900–1500 px del jugador justo tras el escaneo (+0,5 s)
```
Personajes: Capitán Maurice Lendin (`piloto`) y comandante Ofelia Blommor (`ofelia`, estación Freya II). Los textos están en `js/data/missions/m01.js`.


---

<!-- tiempos_de_dialogos -->
## tiempos_de_dialogos

```
Misión m01. Velocidad de escritura 45 car/s; en pantalla 1.4 s + 0.028 s por carácter (salvo tiempo fijado en la línea).

intro
   1.   8.8 s  ofelia: Piloto, aquí la comandante Blommor desde Freya2. Seguimos si…
   2.   7.3 s  ofelia: Mueve la nave con W, A, S y D. Apuntas con el ratón: la nave…
   3.   4.7 s  ofelia: Dirígete a una de sus posibles ubicaciones. Te la marco en e…
   4.   3.0 s  piloto: Recibido, comandante. En camino.
      total 23.9 s

scan
   1.   6.3 s  ofelia: Si no hay nada utiliza un pulso de escaneo con F. He puesto …
      total 6.3 s

found
   1.   5.6 s  sistema: Contacto... esquirlas metálicas detectadas, el patrón corres…
   2.   3.4 s  piloto: Lendin a Freya II, el módulo está cerca.
   3.   4.8 s  ofelia: Recibido, los sensores indican presencia de esquirlas más al…
      total 13.8 s

wreck
   1.   3.0 s  piloto: Comandante, encontré el módulo.
   2.   2.3 s  ofelia: Reporte el estado.
   3.   4.2 s  piloto: Sin sobrevivientes, el módulo parece haber implosionado.
   4.   5.0 s  ofelia: Recibido, recupera la caja negra. Necesitamos saber qué ha p…
      total 14.4 s

contact
   1.   3.0 s  sistema: Firma desconocida aproximándose
   2.   4.5 s  ofelia: Es una de las cápsulas de emergencia, confirme Capitán Lendi…
   3.   3.7 s  piloto: Eso parece, trataré de establecer comunicación
   4.   4.0 s  sistema: Aviso: Colisión inminente con objeto, en 10..., 9...
   5.   6.0 s  piloto: Comandante, el objeto empezó a acelerar a mi posición, ¡es m…
   6.   4.0 s  ofelia: Recibio, esquive el asteroide y reaunde la búsqueada
   7.   3.1 s  piloto: ¡No es un asteroide! ¡Me persigue!
   8.   4.1 s  sistema: Habilitando cañones, use clic izquierdo para disparar.
      total 32.3 s

afterElite
   1.   2.6 s  ofelia: Lendin, confirme estado
   2.   3.4 s  piloto: Logré destruirlo, procedo a escanear...
      total 5.9 s

afterScan
   1.   6.5 s  piloto: El objeto tenía incrustradas escombros de Alde, y una firma …
   2.   6.6 s  ofelia: Piloto, escanee toda el área con énfasis en la firma, mis se…
      total 13.1 s

horde
   1.   4.2 s  sistema: Radar activo. Contactos: 12... 48... 160... más de 300.
   2.   4.9 s  piloto: Comandante... hay muchos más cerca, todos se dirigen hacia m…
   3.   5.6 s  ofelia: Lo veo. Te daré el paquete de coordenadas para que retornes …
      total 14.6 s

flee
   1.   2.8 s  ofelia: ¡Vienen hacia ti! ¡Muévete!
   2.   3.4 s  ofelia: No olvides activar el pulso del escaner.
      total 6.2 s

outro
   1.   4.3 s  piloto: Paquetes recibidos, activado motor experimental de pulsos.
   2.   4.3 s  ofelia: Recibido, mantenga la discreción sobre lo visto al llegar
      total 8.6 s
```
<!-- /tiempos_de_dialogos -->


---

## Control de tiempos de diálogos
- Valores generales: `G.data.dialogueTiming = { speed: 45 car/s, holdBase: 1.4 s, holdPerChar: 0.028 s }` (js/mission/dialogue.js).
- Una línea concreta fija su tiempo en pantalla con un tercer elemento: `['ofelia', 'Texto', 3.5]` (segundos tras escribirse).
- Tabla de duraciones: `node tests/dialog_times.js m01 --write` actualiza la sección `tiempos_de_dialogos` de este archivo.
- Cortar un diálogo si el jugador actúa: paso `{ type: 'dialogue', id, skipWhen: 'scan' }` (F durante el diálogo lo salta y ese F cuenta para el paso `scanPulse`). API: `game.dialogue.skipTo(n)`.
