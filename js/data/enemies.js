// Enemigos (DISENO.md, sección 3). Valores base; se escalan por nivel con levelScale().
// turnRate en grados/s. accel en px/s².
// Campos comunes:
//   ai        : comportamiento de movimiento (G.AI)
//   ability   : habilidad especial (G.EnemyAbilities), con sus parámetros en un campo propio
//   threat    : se señala con flecha en el borde cuando está fuera de pantalla
//   markable  : recibe la bonificación del Marcador (Strains)
//   noContact : no hace daño ni rebota al tocar al jugador
//   stealth   : invisible salvo de cerca (revealRadius) o escaneado
G.data = G.data || {};

G.data.enemies = {
  // ---------- Clase menor (3.1) ----------
  strain: {
    name: 'Strain', shape: 'strain', color: '#ff4fd8',
    radius: 9, hp: 12, speed: 340, accel: 900, turnRate: 180,
    contactDmg: 15, dieOnContact: true, credits: 2,
    ai: 'chaser', trail: true, markable: true,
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
    weapon: { dmg: 8, interval: 1.5, projSpeed: 450, range: 700, spread: 4, radius: 5, color: '#ffae4a' },
    onLowHp: { threshold: 0.2, transformTo: 'strainFrenetico' },
  },

  cardo: {
    name: 'Cardo', shape: 'cardo', color: '#7dff6a',
    radius: 15, hp: 80, speed: 160, accel: 320, turnRate: 200,
    contactDmg: 10, credits: 10, threat: true,
    ai: 'kiteShooter', keepDistance: [380, 480],
    weapon: { dmg: 10, interval: 1.2, projSpeed: 460, range: 720, spread: 5, radius: 5, color: '#a6ff7a' },
    ability: 'sporeVolley',
    spore: { interval: 6, count: 2, dmg: 6, speed: 320, radius: 7, color: '#d4ff4a', slowMult: 0.6, slowDuration: 3 },
  },

  hidra: {
    name: 'Hidra', shape: 'hidra', color: '#ff5a8a',
    radius: 24, hp: 220, speed: 110, accel: 200, turnRate: 120,
    contactDmg: 20, credits: 25, threat: true,
    ai: 'kiteShooter', keepDistance: [420, 560],
    weapon: { dmg: 14, interval: 2.2, burst: 3, burstGap: 0.15, projSpeed: 480, range: 760, spread: 3, radius: 6, color: '#ff7aa0' },
    ability: 'disruptPulse',
    pulse: { interval: 9, charge: 0.6, count: 2, speed: 380, radius: 9, color: '#9ab8ff', duration: 5 },
  },

  vortice: {
    name: 'Vórtice', shape: 'vortice', color: '#b07dff',
    radius: 16, hp: 120, speed: 90, accel: 180, turnRate: 150,
    contactDmg: 10, credits: 15, threat: true,
    ai: 'kiteShooter', keepDistance: [420, 560],
    ability: 'vortex',
    vortex: { interval: 14, firstDelay: 4, radius: 240, duration: 7, warn: 1, range: 900 },
  },

  lumen: {
    name: 'Lumen', shape: 'lumen', color: '#ff3fd0',
    radius: 14, hp: 60, speed: 120, accel: 240, turnRate: 150,
    contactDmg: 8, credits: 12, threat: true,
    ai: 'kiteShooter', keepDistance: [450, 600],
    ability: 'beam',
    // Apuntado imperfecto: gira a 55°/s hacia donde estaba el jugador hace 0,35 s.
    beam: { on: 3, off: 4, warm: 0.5, dps: 20, turnRate: 55, delay: 0.35, length: 750, width: 6, color: '#ff3fd0' },
  },

  marcador: {
    name: 'Marcador', shape: 'marcador', color: '#ff6060',
    radius: 14, hp: 70, speed: 140, accel: 280, turnRate: 200,
    contactDmg: 8, credits: 14, threat: true,
    ai: 'kiteShooter', keepDistance: [500, 700],
    ability: 'marker',
    marker: { range: 850, on: 6, off: 2, strainRadius: 700, speedBonus: 0.35, turnBonus: 1.0, color: '#ff4040' },
  },

  arpon: {
    name: 'Arpón', shape: 'arpon', color: '#ff7040',
    radius: 20, hp: 140, speed: 80, accel: 160, turnRate: 120,
    contactDmg: 12, credits: 22, threat: true,
    ai: 'kiteShooter', keepDistance: [450, 650],
    ability: 'harpoon',
    harpoon: { range: 800, charge: 2.5, cooldown: 5, firstDelay: 2, dmg: 30, speed: 1400, radius: 6, pullDuration: 1, pullSpeed: 450, color: '#ff5030' },
  },

  sembrador: {
    name: 'Sembrador', shape: 'sembrador', color: '#e0c060',
    radius: 15, hp: 100, speed: 130, accel: 260, turnRate: 180,
    contactDmg: 8, credits: 12, threat: true,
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

  egida: {
    name: 'Égida', shape: 'egida', color: '#6fb7ff',
    radius: 16, hp: 90, speed: 120, accel: 240, turnRate: 150,
    contactDmg: 8, credits: 15, threat: true,
    ai: 'support', keepDistance: [400, 550],
    ability: 'shieldAura',
    aura: { radius: 200, reduction: 0.5, color: '#6fb7ff' },
  },

  medula: {
    name: 'Médula', shape: 'medula', color: '#7dff9a',
    radius: 15, hp: 80, speed: 110, accel: 220, turnRate: 150,
    contactDmg: 6, credits: 15, threat: true,
    ai: 'support', keepDistance: [550, 700],
    ability: 'healAura',
    aura: { radius: 220, hps: 8, color: '#7dff9a' },
  },

  acechador: {
    name: 'Acechador', shape: 'acechador', color: '#b07dff',
    radius: 10, hp: 45, speed: 260, accel: 700, turnRate: 300,
    contactDmg: 0, noContact: true, credits: 12,
    ai: 'stalker', stealth: true, revealRadius: 150,
    strike: { dmg: 12, hits: 2, gap: 0.15, retreat: 1.5, behind: 60 },
  },

  bulbo: {
    name: 'Bulbo', shape: 'bulbo', color: '#ffd24a',
    radius: 22, hp: 160, speed: 70, accel: 120, turnRate: 90,
    contactDmg: 0, noContact: true, credits: 18, threat: true,
    ai: 'chaser', ability: 'fuse',
    fuse: { trigger: 70, delay: 1, radius: 140, dmg: 50 },
  },
};

// Orden del selector de pruebas (Z/X + G).
G.data.enemyOrder = ['strain', 'espina', 'cardo', 'hidra', 'vortice', 'lumen', 'marcador', 'arpon',
  'sembrador', 'parasito', 'egida', 'medula', 'acechador', 'bulbo'];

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
