// Enemigos (DISENO.md, sección 3). Valores base; se escalan por nivel con levelScale().
// turnRate en grados/s. accel en px/s².
// Campos comunes:
//   ai        : comportamiento de movimiento (G.AI)
//   ability   : habilidad especial (G.EnemyAbilities), con sus parámetros en un campo propio
//   threat    : se señala con flecha en el borde cuando está fuera de pantalla
//   markable  : recibe la bonificación del Marcador (Strains)
//   noContact : no hace daño ni rebota al tocar al jugador
//   stealth   : invisible salvo de cerca (revealRadius) o escaneado
//   research  : PI que da al destruirlo el jugador (sin campo = 0). Multiplicador global: G.data.research.killMult
G.data = G.data || {};

G.data.enemies = {
  // ---------- Clase menor (3.1) ----------
  strain: {
    name: 'Strain', shape: 'strain', color: '#ff4fd8',
    radius: 9, hp: 12, speed: 380, accel: 900, turnRate: 180,
    contactDmg: 15, dieOnContact: true, credits: 2,
    ai: 'chaser', trail: true, markable: true,
    // Comportamiento OSCILANTE (G.AI.oscillator), todos los Strains por igual:
    //  1) Perseguidor: vector PERFECTO hacia el jugador a `chaseSpeed` (algo más que la nave) durante chaseTime s.
    //  2) Precipitador: de 2 a 3 embestidas ("balas") a `rushSpeed` cuando está a menos de `range`: el rumbo apunta al jugador con un
    //     error de `aimMin`..`aimMax` rad (nunca perfecto: hay que moverse mucho o usar el impulso); mantiene rumbo `hold` s y tras
    //     `recoverTime` s vuelve a apuntar. Luego vuelve a perseguidor, y así.
    osc: { chaseSpeed: 340, rushSpeed: 650, range: 340, hold: 0.8, cooldown: 0.25, recoverTime: 0.4, recoverTurn: 0.5, decel: 700,
           aimMin: 0.06, aimMax: 0.36, chaseTime: [2.5, 4.5], rushes: [2, 3] },
  },

  // Mega-strain: cazador de naves rápidas. Como el Strain, pero persigue algo más rápido, encadena 4-5 embestidas, ralentiza al
  // chocar y, si el jugador se aleja más de `catchUp.start` px, acelera a `catchUp.speed` hasta estar a `catchUp.stop` px.
  // Aparece en lugar de un Strain en las misiones con `megaStrain` (probabilidad; 0.2 = 1 de cada 5).
  strainMega: {
    name: 'Mega-strain', shape: 'strain', color: '#ff8a1f',
    radius: 13, hp: 24, speed: 400, accel: 1000, turnRate: 190,
    contactDmg: 18, dieOnContact: true, credits: 4,
    contactSlow: { mult: 0.6, duration: 3 },
    ai: 'chaser', trail: true, markable: true,
    osc: { chaseSpeed: 370, rushSpeed: 680, range: 340, hold: 0.8, cooldown: 0.25, recoverTime: 0.4, recoverTurn: 0.5, decel: 700,
           aimMin: 0.06, aimMax: 0.36, chaseTime: [2.5, 4.5], rushes: [4, 5],
           catchUp: { start: 750, stop: 400, speed: 580 } },
  },

  // Forma mutada de la Espina al bajar del 20 % de vida.
  strainFrenetico: {
    name: 'Strain frenético', shape: 'strain', color: '#ff3b3b',
    radius: 9, hp: 12, speed: 460, accel: 1200, turnRate: 220,
    contactDmg: 20, dieOnContact: true, credits: 0,
    ai: 'chaser', trail: true, markable: true,
  },

  espina: {
    name: 'Espina', shape: 'espina', color: '#ff9a3c',
    radius: 13, hp: 30, speed: 220, accel: 420, turnRate: 240,
    contactDmg: 8, credits: 4, threat: true,
    ai: 'kiteShooter', keepDistance: [350, 450],
    // Débil de cuerpo pero de disparos fuertes. Al bajar del 20 % muta en un Strain idéntico a los normales (oscilante) con `hpMult` veces su vida.
    weapon: { dmg: 16, interval: 1.1, projSpeed: 720, range: 950, spread: 3, radius: 5, color: '#ffae4a' },
    onLowHp: { threshold: 0.2, transformTo: 'strain', hpMult: 4 },
    chase: { boost: 1.7, ramp: 300, giveUp: 1300, fade: 500, slack: 0.6 },
  },

  cardo: {
    name: 'Cardo', shape: 'cardo', color: '#7dff6a',
    radius: 15, hp: 80, speed: 160, accel: 320, turnRate: 200,
    contactDmg: 10, credits: 10, threat: true,
    ai: 'kiteShooter', keepDistance: [380, 480],
    // Patrón cíclico (ver G.AI.shoot): dos disparos LENTOS al punto donde está el jugador y dos RÁPIDOS que apuntan por delante de su
    // movimiento (`lead` = fracción de la predicción; 1 = intercepción perfecta). `wait` multiplica el intervalo hasta el siguiente.
    weapon: { dmg: 10, interval: 1.2, projSpeed: 460, range: 920, spread: 5, radius: 5, color: '#a6ff7a',
      pattern: [{ speedMult: 0.55, wait: 1.1 }, { speedMult: 0.55, wait: 1.3 },
                { speedMult: 2.2, lead: 0.85, dmgMult: 0.8, spreadMult: 0.35, wait: 0.55 }, { speedMult: 2.2, lead: 0.85, dmgMult: 0.8, spreadMult: 0.35, wait: 1.6 }] },
    ability: 'sporeVolley',
    // Persecución (G.AI.kiteShooter): si el jugador se aleja de la distancia de combate acelera hasta `boost` veces; si se aleja MUCHO
    // (más de `giveUp` px de más) pierde el ritmo y baja a `slack` veces: una nave veloz se les escapa.
    chase: { boost: 1.7, ramp: 350, giveUp: 1300, fade: 500, slack: 0.55 },
    spore: { interval: 6, count: 2, dmg: 6, speed: 320, radius: 7, color: '#d4ff4a', slowMult: 0.6, slowDuration: 3 },
  },

  hidra: {
    name: 'Hidra', shape: 'hidra', color: '#ff5a8a',
    radius: 24, hp: 220, speed: 110, accel: 200, turnRate: 120,
    contactDmg: 20, credits: 25, research: 3, threat: true,
    ai: 'kiteShooter', keepDistance: [420, 560],
    weapon: { dmg: 14, interval: 2.2, burst: 3, burstGap: 0.15, projSpeed: 480, range: 760, spread: 3, radius: 6, color: '#ff7aa0' },
    ability: 'disruptPulse',
    pulse: { interval: 9, charge: 0.6, count: 2, speed: 380, radius: 9, color: '#9ab8ff', duration: 5 },
    heads: 3,
    // Cilios (G.EnemyAbilities.cilia): `count` pelos de `rest` px; cada `interval` s, `lashes` de ellos se estiran como
    // tentáculos hasta `reach` px, repartidos entre donde está el jugador y donde estará dentro de `lead` s.
    // Fases (s): warn (avisa y apunta) → extend → hold → retract. Tocarlos: `dmg` y `emp` s sin habilidades.
    ability2: 'cilia',
    cilia: { count: 16, rest: 22, width: 5, lashes: 2, reach: 520, interval: 6, firstDelay: 3, lead: 0.7,
      warn: 0.7, extend: 0.3, hold: 0.6, retract: 0.6, dmg: 8, emp: 2.5, color: '#ff9fc0' },
  },

  // Superhidra: Hidra enorme de cinco cabezas y melena de cilios mucho más largos.
  superHidra: {
    name: 'Superhidra', shape: 'hidra', color: '#e03a78',
    radius: 62, hp: 1500, speed: 85, accel: 150, turnRate: 80,
    contactDmg: 35, credits: 150, research: 8, threat: true,
    ai: 'kiteShooter', keepDistance: [380, 540],
    weapon: { dmg: 16, interval: 2.4, burst: 5, burstGap: 0.13, projSpeed: 500, range: 860, spread: 5, radius: 7, color: '#ff7aa0' },
    ability: 'disruptPulse',
    pulse: { interval: 10, charge: 0.8, count: 4, speed: 380, radius: 11, color: '#9ab8ff', duration: 5 },
    heads: 5,
    ability2: 'cilia',
    cilia: { count: 34, rest: 58, width: 9, lashes: 4, reach: 850, interval: 5, firstDelay: 3, lead: 0.9,
      warn: 0.8, extend: 0.4, hold: 0.9, retract: 0.8, dmg: 14, emp: 3.5, color: '#ff8ab4' },
  },

  vortice: {
    name: 'Vórtice', shape: 'vortice', color: '#b07dff',
    radius: 48, hp: 440, speed: 115, accel: 230, turnRate: 150,
    contactDmg: 10, credits: 22, research: 1, threat: true,
    ai: 'kiteShooter', keepDistance: [420, 560],
    ability: 'vortex',
    // Zona: `radius` px, `duration` s, `pull` = fuerza con la que arrastra al centro al jugador atrapado (px/s²).
    vortex: { interval: 14, firstDelay: 4, radius: 300, duration: 8, warn: 1, range: 900 },
    // Cañones gemelos (`gap` = separación desde el eje) con patrón como el del Cardo: dos lentos y uno rápido anticipado.
    weapon: { dmg: 8, interval: 1.4, projSpeed: 480, range: 740, spread: 4, radius: 5, color: '#c9a0ff', twin: true, gap: 22,
      pattern: [{ speedMult: 0.7, wait: 1 }, { speedMult: 0.7, wait: 1.1 }, { speedMult: 1.8, lead: 0.8, spreadMult: 0.4, wait: 1.4 }] },
  },

  lumen: {
    name: 'Lumen', shape: 'lumen', color: '#ff3fd0',
    radius: 28, hp: 160, speed: 150, accel: 300, turnRate: 190,
    contactDmg: 8, credits: 12, research: 1, threat: true,
    ai: 'kiteShooter', keepDistance: [600, 820],
    ability: 'beam',
    // Apuntado imperfecto pero ágil: gira a 70°/s hacia donde estaba el jugador hace 0,3 s; rayo largo y más intenso.
    beam: { on: 3.5, off: 3, warm: 0.45, dps: 26, turnRate: 55, delay: 0.3, length: 1100, width: 7, color: '#ff3fd0' },
  },

  marcador: {
    name: 'Marcador', shape: 'marcador', color: '#ff6060',
    radius: 44, hp: 260, speed: 140, accel: 280, turnRate: 200,
    contactDmg: 8, credits: 20, research: 1, threat: true,
    ai: 'kiteShooter', keepDistance: [500, 700],
    ability: 'marker',
    marker: { range: 850, on: 6, off: 2, strainRadius: 700, speedBonus: 0.35, turnBonus: 1.0, color: '#ff4040' },
    // Despliegue de Strains (G.EnemyAbilities.brood), en ciclo mientras el jugador esté a menos de `range`:
    // `stream` s soltando 1 cada `every` s -> oleada mayor (tamaño al azar de `waves`) -> `pause` s sin soltar nada.
    // `max`: tope de Strains suyos vivos a la vez. No dan créditos.
    ability2: 'brood',
    brood: { range: 1100, stream: 5, every: 1.5, waves: [5, 9, 13], pause: 5, max: 30 },
  },

  arpon: {
    name: 'Arpón', shape: 'arpon', color: '#ff7040',
    radius: 20, hp: 180, speed: 210, accel: 460, turnRate: 220,
    contactDmg: 12, credits: 22, research: 2, threat: true,
    ai: 'kiteShooter', keepDistance: [420, 600],
    chase: { boost: 1.8, ramp: 300, giveUp: 1600, fade: 600, slack: 0.7 },   // acelera si el jugador se le escapa
    ability: 'harpoon',
    // retry: s hasta volver a apuntar si pierde el blanco · chargeMove: fracción de velocidad mientras carga.
    harpoon: { range: 850, charge: 1.4, cooldown: 3.2, firstDelay: 0.6, retry: 1, chargeMove: 0.4, dmg: 30, speed: 1400, radius: 6, pullDuration: 1, pullSpeed: 450, color: '#ff5030' },
  },

  sembrador: {
    name: 'Sembrador', shape: 'sembrador', color: '#e0c060',
    radius: 15, hp: 100, speed: 130, accel: 260, turnRate: 180,
    contactDmg: 8, credits: 12, research: 1, threat: true,
    ai: 'kiteShooter', keepDistance: [450, 650],
    ability: 'mines',
    mines: { interval: 3, max: 12 },
  },

  // ---------- Nuevos (3.2) ----------
  parasito: {
    name: 'Parásito', shape: 'parasito', color: '#c6ff3a',
    radius: 6, hp: 15, speed: 300, accel: 900, turnRate: 240,
    contactDmg: 0, credits: 3,
    ai: 'chaser', trail: true,
    attach: { dps: 3, slow: 0.15, minMult: 0.4, detachCooldown: 1 },
  },

  // Megaparásito: además de roer, bloquea los disparadores (cañones, misiles y rayo) `jam.duration` s al adherirse y cada
  // `jam.every` s mientras siga pegado (reloj común: varios a la vez no lo encadenan). No se suelta a la primera: hacen falta
  // `shakes` impulsos (dash, boost, salto...) separados al menos `shakeGap` s; los que lleguen antes no cuentan.
  megaParasito: {
    name: 'Megaparásito', shape: 'parasito', color: '#ff5ad0',
    radius: 13, hp: 90, speed: 320, accel: 900, turnRate: 220,
    contactDmg: 0, credits: 15, research: 1, threat: true,
    ai: 'chaser', trail: true,
    attach: { dps: 5, slow: 0.1, minMult: 0.4, detachCooldown: 4, shakes: 3, shakeGap: 2, jam: { duration: 1.5, every: 3.5 } },
  },

  // Égida: por sí sola es durísima (recibe 1/`armor` del daño), pero cuando ayuda a los suyos pierde esa coraza.
  //   guard: cada `every` s da a sus `targets` aliados más cercanos un escudo de luz de `hp` puntos durante `duration` s;
  //          si la Égida cae, el escudo cae con ella.
  //   dome : de vez en cuando levanta una cúpula hexagonal (`radius` = centro a vértice) que la acompaña: todo lo de dentro es
  //          inmune salvo que el jugador esté también dentro.
  egida: {
    name: 'Égida', shape: 'egida', color: '#6fb7ff',
    radius: 32, hp: 90, speed: 120, accel: 240, turnRate: 150,
    contactDmg: 8, credits: 15, research: 1, threat: true,
    ai: 'support', keepDistance: [400, 550],
    ability: 'aegis',
    aegis: { armor: 20, guard: { first: 2, every: 6, duration: 5, range: 480, targets: 4, hp: 200 },
      dome: { first: 10, every: 20, duration: 7, radius: 270, moveMult: 0.35 } },
  },

  medula: {
    name: 'Médula', shape: 'medula', color: '#7dff9a',
    radius: 15, hp: 80, speed: 110, accel: 220, turnRate: 150,
    contactDmg: 6, credits: 15, research: 1, threat: true,
    ai: 'support', keepDistance: [550, 700],
    ability: 'healAura',
    aura: { radius: 220, hps: 8, color: '#7dff9a' },
  },

  acechador: {
    name: 'Acechador', shape: 'acechador', color: '#b07dff',
    radius: 10, hp: 45, speed: 260, accel: 700, turnRate: 300,
    contactDmg: 0, noContact: true, credits: 12, research: 1,
    ai: 'stalker', stealth: true, revealRadius: 150,
    strike: { dmg: 12, hits: 2, gap: 0.15, retreat: 1.5, behind: 60 },
  },

  // Macro-acechador (G.AI.macroStalker): camuflado, se coloca `behind` px a la espalda del jugador, se descubre `charge` s y
  // suelta `count` Acechadores en abanico (máx. `max` vivos). Queda visible `linger` s (el momento de dispararle) y se retira.
  macroAcechador: {
    name: 'Macro-acechador', shape: 'macroAcechador', color: '#8a4dff',
    radius: 36, hp: 700, speed: 270, accel: 620, turnRate: 220,
    contactDmg: 0, noContact: true, credits: 60, research: 4, threat: true,
    ai: 'macroStalker', stealth: true, revealRadius: 220,
    ambush: { behind: 330, charge: 0.8, count: 7, max: 14, kid: 'acechador', linger: 3, retreat: 4, patience: 7 },
  },

  // Cirial: kamikaze que se reproduce. Ciclo (G.AI.cirial): espora lanzada -> se detiene a incubar mientras crece ->
  // maduro, persigue; cada `interval` s se para `charge` s y expulsa `count` esporas de la generación siguiente.
  // La última generación ya no se reproduce: solo persigue y explota. Casco, daño y radio van con el tamaño (e.cir.k).
  cirial: {
    name: 'Cirial', shape: 'cirial', color: '#ffd24a',
    radius: 26, hp: 220, speed: 150, accel: 320, turnRate: 150,
    contactDmg: 0, noContact: true, credits: 25, research: 2, threat: true,
    ai: 'cirial', ability: 'fuse',
    fuse: { trigger: 70, delay: 1, radius: 140, dmg: 50 },
    // sizes: tamaño maduro de cada generación (su longitud es el límite) · born: fracción del tamaño al nacer · agile: velocidad
    // extra de los pequeños · max: Cirials vivos a la vez (sin sitio para una camada, espera). Las crías no dan créditos ni PI.
    sow: { sizes: [1, 0.8, 0.64, 0.5], count: [4, 5], firstDelay: 3, interval: 9, charge: 1.6, max: 36,
      born: 0.35, throwSpeed: 420, flight: 0.7, grow: 5, agile: 0.9 },
  },

  // ---------- De misión (Fase 6) ----------
  // Nivel 1: el primer Incursor que ve la humanidad. Strain con HP ×5, más grande; no se destruye al chocar.
  strainElite: {
    name: 'Strain de élite', shape: 'strain', color: '#ff2fa0',
    radius: 15, hp: 60, speed: 300, accel: 700, turnRate: 150,
    contactDmg: 18, credits: 40, threat: true,
    ai: 'chaser', trail: true,
  },

  // PROVISIONAL (Fase 6): Matriz Enjambre simplificada para el secundario del nivel 2. Duerme hasta que la
  // dañan o el jugador se acerca; entonces abre sus 2 aberturas y suelta Strains (recibe ×1,5 de daño mientras genera).
  // La Fase 7 la completa (DISENO 3.3).
  matrizEnjambre: {
    name: 'Matriz Enjambre', shape: 'matriz', color: '#d04fff',
    radius: 48, hp: 600, speed: 50, accel: 60, turnRate: 30,
    contactDmg: 25, credits: 80, research: 4, threat: true,
    ai: 'drifter', ability: 'spawner', dormant: true,
    spawner: { type: 'strain', count: 4, interval: 5, max: 20, open: 1.2, openDmg: 1.5, wakeRadius: 650 },
  },

  // ---------- Nodrizas (Fase 7, DISENO 3.3) ----------
  // `children`: enemigos que nacen pegados a la nodriza (G.Enemy.parent) y mueren con ella.
  // Las aberturas (open/openDmg) se abren al generar: ×1,5 de daño mientras están abiertas.
  matrizArtillera: {
    name: 'Matriz Artillera', shape: 'matriz', color: '#ff8a3c',
    radius: 52, hp: 900, speed: 40, accel: 50, turnRate: 25,
    contactDmg: 25, credits: 120, research: 5, threat: true,
    // Se acerca hasta `keepDistance` y ahí rodea a su objetivo, sin dejar de moverse.
    ai: 'drifter', keepDistance: [420, 520], ability: 'spawner', ability2: 'mines',
    // Cilios fijos alrededor del cuerpo (solo dibujo): de los traseros van cayendo minas mientras avanza.
    fringe: { count: 40, rest: 34, width: 6, color: '#ffb98a' },
    mines: { interval: 2.2, max: 14, minSpeed: 10 },
    spawner: { groups: [{ type: 'espina', count: 2, interval: 8 }, { type: 'cardo', count: 1, interval: 16, delay: 3 }],
      max: 10, open: 1.2, openDmg: 1.5, wakeRadius: 700 },
    children: [
      { type: 'torretaMatriz', dx: 34, dy: -26 }, { type: 'torretaMatriz', dx: 34, dy: 26 },
      { type: 'torretaMatriz', dx: -6, dy: -36 }, { type: 'torretaMatriz', dx: -6, dy: 36 },
      { type: 'torretaMatriz', dx: -44, dy: -22 }, { type: 'torretaMatriz', dx: -44, dy: 22 },
    ],
  },
  matrizFocal: {
    name: 'Matriz Focal', shape: 'matriz', color: '#ffd24a',
    radius: 54, hp: 1000, speed: 35, accel: 45, turnRate: 25,
    contactDmg: 25, credits: 140, research: 5, threat: true,
    ai: 'drifter', ability: 'spawner', ability2: 'sweepBeam',
    spawner: { groups: [{ type: ['lumen', 'marcador'], count: 1, interval: 12, max: 4 }, { type: 'strain', count: 3, interval: 8, delay: 2, max: 9 }],
      max: 12, open: 1.2, openDmg: 1.5, wakeRadius: 700 },
    sweep: { period: 10, dps: 15, length: 700, width: 7, color: '#ffd24a' },
  },
  matrizSembradora: {
    name: 'Matriz Sembradora', shape: 'matriz', color: '#e0c060',
    radius: 50, hp: 800, speed: 60, accel: 70, turnRate: 30,
    contactDmg: 25, credits: 120, research: 5, threat: true,
    ai: 'drifter', ability: 'spawner', ability2: 'mines',
    spawner: { groups: [{ type: 'sembrador', count: 1, interval: 15 }], max: 3, open: 1.2, openDmg: 1.5, wakeRadius: 700 },
    mines: { interval: 2, max: 14 },
  },
  matrizSimbionte: {
    name: 'Matriz Simbionte', shape: 'matriz', color: '#7dffb0',
    radius: 56, hp: 1200, speed: 30, accel: 40, turnRate: 20,
    contactDmg: 25, credits: 150, research: 5, threat: true,
    ai: 'drifter', ability: 'spawner',
    spawner: { groups: [{ type: 'parasito', count: 3, interval: 10, max: 8 }, { type: 'acechador', count: 1, interval: 14, delay: 4, max: 3 }],
      max: 10, open: 1.2, openDmg: 1.5, wakeRadius: 700 },
    children: [{ type: 'egidaAcoplada', dx: 18, dy: 0 }],
  },
  // Defensas pegadas a las nodrizas.
  torretaMatriz: {
    name: 'Torreta', shape: 'torreta', color: '#ffb070',
    radius: 11, hp: 60, speed: 0, accel: 0, turnRate: 200,
    contactDmg: 0, noContact: true, credits: 8,
    ai: 'turret',
    weapon: { dmg: 9, interval: 1.4, projSpeed: 480, range: 760, spread: 3, radius: 5, color: '#ffb070' },
  },
  egidaAcoplada: {
    name: 'Égida', shape: 'egida', color: '#6fb7ff',
    radius: 14, hp: 90, speed: 0, accel: 0, turnRate: 120,
    contactDmg: 0, noContact: true, credits: 15,
    ai: 'turret', ability: 'shieldAura',
    aura: { radius: 200, reduction: 0.5, color: '#6fb7ff' },
  },

  // ---------- Clase Legionario (Fase 7, DISENO 3.4) ----------
  // Naves "espejo" con nombre propio. legion: habilidades que usa (G.AI.legion). `mirror` = copia la mejor nave que
  // tenga el jugador (Game.mirrorShip): casco, escudo, velocidad y un sistema (G.Game.setupLegion).
  legionario1: {
    name: 'Vástago', title: 'Legionario I — Vástago', shape: 'legionario', color: '#ff9a7a',
    radius: 13, hp: 1200, speed: 250, accel: 520, turnRate: 360,
    contactDmg: 8, credits: 150, research: 5, threat: true, mini: true,
    ai: 'legion', keepDistance: [300, 460],
    matchSpeed: true,   // se mueve siempre a la velocidad del jugador (mejoras, boost y ralentizaciones incluidas); `speed` es solo la ficha
    // strains: "misiles" vivos; lanza `count` Strains ya en modo precipitador (máx. `max` vivos a la vez, sin créditos).
    legion: { dodge: true, dodgeEvery: [1.6, 2.8], strains: { interval: 6, first: 3, count: 2, max: 6, range: 900 } },
    weapon: { dmg: 8, interval: 0.5, projSpeed: 620, range: 760, spread: 1.5, radius: 4, color: '#ffb59a', twin: true,
      pattern: [{ lead: 1 }] },   // apunta a donde estará el jugador
  },
  // Réplica: casco, escudo, velocidad, armas, habilidades y vants salen de la mejor nave del jugador (G.Mirror).
  // dmgFactor reduce el daño de sus armas; fire = [s disparando, s de pausa].
  // tough: como mínimo tiene el casco de su ficha (`hp`) y sus cañones hacen `minDps`: siempre por encima del Vástago.
  // smart: anticipa el disparo, esquiva las balas que le van a dar (`react` s antes) y elige distancia (G.Mirror.tactics):
  //   `mid` de normal, `far` si le queda poco escudo (hasta recuperarlo o `retreat` s) y `near` si el jugador está débil.
  legionario2: {
    name: 'Réplica', title: 'Legionario II — Réplica', shape: 'legionario', color: '#ff7ab0',
    radius: 14, hp: 1800, speed: 280, accel: 560, turnRate: 420,
    contactDmg: 8, credits: 300, research: 8, threat: true, mini: true,
    ai: 'legion', keepDistance: [320, 480],
    matchSpeed: 'min',   // al menos tan rápida como el jugador, aunque copie una nave lenta
    legion: { mirror: true, dmgFactor: 0.4, fire: [1.4, 0.7], missileRange: 900, tough: { minDps: 45 },
      smart: { react: 0.35, dodgeEvery: [0.7, 1.3], mid: [320, 480], far: [620, 760], near: [200, 320],
        lowShield: 0.25, okShield: 0.7, retreat: 5, retreatCd: 9 } },
  },
  dronLegion: {
    name: 'Vant hostil', shape: 'dron', color: '#ff9acb',
    radius: 6, hp: 18, speed: 300, accel: 800, turnRate: 360,
    contactDmg: 0, noContact: true, credits: 5,
    ai: 'wingman',
    weapon: { dmg: 3, interval: 0.9, projSpeed: 520, range: 520, spread: 4, radius: 3, color: '#ff9acb' },
  },

  // Dianas del campo de tiro (D1): estáticas, inofensivas y sin créditos.
  diana: {
    name: 'Diana', shape: 'diana', color: '#6fe6ff',
    radius: 16, hp: 20, speed: 0, accel: 0, turnRate: 0,
    contactDmg: 0, noContact: true, credits: 0,
    ai: 'drifter',
  },
};

// Drones de práctica de Farlon (nivel 3, campo de pruebas): inofensivos (daño mínimo, sin créditos ni códice al ser `holo`).
//  dianaMovil  : diana que se desplaza sola dentro de su zona (IA 'wanderer'): hay que anticipar el disparo.
//  dianaStrain : imita al Strain (oscilante: persigue y embiste) pero más lento y casi sin daño.
//  dianaEspina : imita a la Espina (se mantiene a distancia y dispara) con un arma débil; no muta.
G.data.enemies.dianaMovil = {
  name: 'Diana móvil', shape: 'diana', color: '#6fe6ff',
  radius: 16, hp: 20, speed: 170, accel: 400, turnRate: 0,
  contactDmg: 0, noContact: true, credits: 0,
  ai: 'wanderer', wander: { radius: 420, reach: 60 },
};
G.data.enemies.dianaStrain = Object.assign({}, G.data.enemies.strain, {
  name: 'Dron Strain (práctica)', color: '#6fe6ff', contactDmg: 3, credits: 0, markable: false,
  osc: Object.assign({}, G.data.enemies.strain.osc, { chaseSpeed: 250, rushSpeed: 480 }),
});
G.data.enemies.dianaEspina = Object.assign({}, G.data.enemies.espina, {
  name: 'Dron Espina (práctica)', color: '#6fe6ff', contactDmg: 2, credits: 0, threat: false, onLowHp: null,
  weapon: Object.assign({}, G.data.enemies.espina.weapon, { dmg: 4, interval: 1.7, projSpeed: 560, range: 760, color: '#8ff0ff' }),
});

// Orden del selector de pruebas (Z/X + G).
// Atracción de las zonas de Vórtice (enemigo y jefes), sin barrera. Cada segundo activo se multiplica por `decay`.
// pull: aceleración sobre el jugador (px/s²; la Céfiro acelera 750) · ally: arrastre de naves aliadas (px/s).
G.data.vortexPull = { pull: 900, decay: 0.75, ally: 260 };

G.data.enemyOrder = ['strain', 'strainMega', 'espina', 'cardo', 'hidra', 'superHidra', 'vortice', 'lumen', 'marcador', 'arpon',
  'sembrador', 'parasito', 'megaParasito', 'egida', 'medula', 'acechador', 'macroAcechador', 'cirial', 'strainElite', 'matrizEnjambre',
  'matrizArtillera', 'matrizFocal', 'matrizSembradora', 'matrizSimbionte', 'legionario1', 'legionario2'];

// Minas del Sembrador (DISENO.md 3.1).
G.data.mines = {
  life: 30,            // s
  trigger: 45,         // distancia de activación (además del radio del jugador)
  radius: 90,          // radio del efecto
  visibleRadius: 250,  // se ven a simple vista a menos de esto (o escaneadas)
  hitRadius: 8,        // los disparos del jugador las detonan
  types: {
    explosive: { weight: 40, color: '#ff5a3a', dmg: 25 },
    emp:       { weight: 20, color: '#7fb2ff', duration: 3 },
    gravity:   { weight: 20, color: '#b07dff', duration: 4, radius: 130, slow: 0.5, pull: 260 },
    spore:     { weight: 20, color: '#c6ff3a', spawn: 3 },
  },
};

// Multiplicador de HP y daño según el nivel (DISENO.md 3: 1 + 0,08·(nivel−1)).
G.data.levelScale = function (level) {
  return 1 + 0.08 * (level - 1);
};
// Desde el nivel 11 los enemigos son "endurecidos": HP ×1,25 extra.
G.data.hardenedMult = function (level) {
  return level >= 11 ? 1.25 : 1;
};
