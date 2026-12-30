// Misiones secundarias repetibles (DISENO.md 6.S). Aparecen en el hangar al completar la misión 3 y nunca bloquean la
// campaña. Su nivel es el del progreso del jugador (`level: 'progress'`) y su recompensa crece con él (Progress.rewardCredits).
// Ids: s1 chatarreo · s2 escolta · s3 cacería · s4 pilotaje · s5 supervivencia.
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};
G.data.waveSets = G.data.waveSets || {};

// ---------- Mapas ----------
G.data.maps.sideA = {   // chatarreo, cacería y supervivencia: campo abierto
  w: 9000, h: 9000, seed: 1101, tokens: 0,
  start: { x: 4500, y: 6800 },
  radar: true,
  asteroids: { count: 260, clusters: 8, minR: 16, maxR: 80 },
  pois: [{ id: 'centro', kind: 'wreck', label: 'Restos', x: 4500, y: 4500, discovered: true }],
  pickups: [
    { kind: 'repair', x: 3000, y: 5800, value: 40 },
    { kind: 'repair', x: 6000, y: 5800, value: 40 },
  ],
};
G.data.maps.sideEsc = {  // escolta: ruta de oeste a este
  w: 12000, h: 6000, seed: 1102, tokens: 0,
  start: { x: 900, y: 3000 },
  radar: true,
  asteroids: { count: 240, clusters: 7, minR: 16, maxR: 80 },
  pois: [
    { id: 'origen',  kind: 'station', label: 'Puerto de carga',   x: 1200, y: 3000, discovered: true },
    { id: 'destino', kind: 'jump',    label: 'Punto de entrega',  x: 11000, y: 3000, discovered: true },
  ],
  pickups: [{ kind: 'repair', x: 4200, y: 3200, value: 40 }, { kind: 'repair', x: 8000, y: 2800, value: 40 }],
};
G.data.maps.sidePil = {  // pilotaje: campo denso
  w: 8000, h: 8000, seed: 1103, tokens: 0,
  start: { x: 4000, y: 7000 },
  radar: false,
  asteroids: { count: 520, clusters: 10, minR: 18, maxR: 90 },
  pois: [],
  pickups: [],
};

// ---------- Oleadas ligeras ----------
G.data.waveSets.sideLight = {
  firstDelay: 8,
  waves: [
    { groups: [{ type: 'strain', count: 6 }], timeout: 25, after: 15 },
    { groups: [{ type: 'strain', count: 6 }, { type: 'espina', count: 1, delay: 3 }], timeout: 25, after: 15 },
    { groups: [{ type: 'strain', count: 8 }, { type: 'espina', count: 2, delay: 3 }], timeout: 30, after: 15 },
    { groups: [{ type: 'strain', count: 8 }, { type: 'cardo', count: 1, delay: 2 }], timeout: 30, after: 15 },
    { groups: [{ type: 'strain', count: 10 }, { type: 'espina', count: 2, delay: 3 }], timeout: 30, after: 15 },
  ],
};
G.data.waveSets.sideEscort = {
  firstDelay: 15,
  waves: [
    { groups: [{ type: 'strain', count: 8 }, { type: 'espina', count: 2, delay: 3 }], timeout: 35, after: 15 },
    { groups: [{ type: 'strain', count: 10 }, { type: 'cardo', count: 1, delay: 3 }], timeout: 35, after: 15 },
    { groups: [{ type: 'espina', count: 4 }, { type: 'strain', count: 10, delay: 3 }], timeout: 35, after: 15 },
    { groups: [{ type: 'strain', count: 12 }, { type: 'marcador', count: 1, delay: 3 }, { type: 'cardo', count: 1, delay: 4 }], timeout: 40, after: 15 },
    { groups: [{ type: 'strain', count: 12 }, { type: 'espina', count: 3, delay: 3 }, { type: 'hidra', count: 1, delay: 5 }], timeout: 40, after: 15 },
    { groups: [{ type: 'strain', count: 14 }, { type: 'cardo', count: 2, delay: 3 }], timeout: 40, after: 15 },
  ],
};

// ---------- Utilidades ----------
// Posiciones repartidas al azar (pero siempre las mismas) por un rectángulo.
const sidePoints = (seed, n, x0, y0, x1, y1) => {
  const r = G.util.rng(seed), out = [];
  for (let i = 0; i < n; i++) out.push({ x: x0 + r() * (x1 - x0), y: y0 + r() * (y1 - y0) });
  return out;
};

// Nodriza de la cacería: la que toca según el progreso (nivel 3-: Enjambre, 4-5: Artillera, 6-7: Focal, 8-9: Sembradora, 10+: Simbionte).
G.data.huntMatrix = function (level) {
  return level <= 3 ? 'matrizEnjambre' : level <= 5 ? 'matrizArtillera' : level <= 7 ? 'matrizFocal' : level <= 9 ? 'matrizSembradora' : 'matrizSimbionte';
};

// Circuito de anillos (desafío de pilotaje): una elipse con 12 puntos.
const pilotRings = (() => {
  const r = G.util.rng(55), out = [];
  for (let i = 0; i < 12; i++) {
    const a = Math.PI / 2 + (i / 12) * Math.PI * 2;
    out.push({ x: 4000 + Math.cos(a) * 2900 + (r() - 0.5) * 300, y: 4000 + Math.sin(a) * 2700 + (r() - 0.5) * 300 });
  }
  return out;
})();

// ---------- S1: Chatarreo ----------
G.data.missionDefs.s1 = {
  map: 'sideA',
  steps: [
    { type: 'waves', waveSet: 'sideLight', say: 'intro' },
    { type: 'any', text: 'Recoge 15 contenedores antes de que se agote el tiempo', of: [
      { type: 'collect', item: 'contenedor', count: 15, guide: true, spawn: sidePoints(31, 15, 900, 900, 8100, 8100) },
      { type: 'timer', time: 240, fail: true, failText: 'Se acabó el tiempo: contenedores insuficientes' },
    ] },
    { type: 'waves', waveSet: null },
    { type: 'dialogue', id: 'outro' },
  ],
  dialogues: {
    intro: [['ofelia', 'Chatarreo: hay contenedores sueltos de las últimas batallas. Recoge 15 en cuatro minutos. Habrá patrullas ligeras.']],
    outro: [['ofelia', 'Cargamento recuperado. Buen trabajo.']],
  },
};

// ---------- S2: Escolta de carguero ----------
G.data.missionDefs.s2 = {
  map: 'sideEsc',
  steps: [
    { type: 'dialogue', id: 'intro' },
    { type: 'escort', say: 'go', speed: 100, leash: 700, waveSet: 'sideEscort', allyFrac: 0.4,
      ally: { id: 'carguero', kind: 'freighter', label: 'Carguero Bruma', hp: 700, poi: 'origen', dx: 150 },
      path: [{ x: 4200, y: 2600 }, { x: 7200, y: 3400 }, { poi: 'destino' }],
      doneText: 'El Bruma llega a su destino', failText: 'El carguero Bruma ha sido destruido' },
    { type: 'waves', waveSet: null },
    { type: 'dialogue', id: 'outro' },
  ],
  dialogues: {
    intro: [['ofelia', 'El carguero Bruma lleva suministros a la colonia. Es lento y no tiene armas: no lo pierdas de vista, no avanza si te alejas.']],
    go: [['sistema', 'Carguero Bruma en ruta. Distancia al punto de entrega: 10 000 metros.']],
    outro: [['ofelia', 'Entrega completada. La colonia os lo agradece.']],
  },
};

// ---------- S3: Cacería ----------
G.data.missionDefs.s3 = {
  map: 'sideA',
  steps: [
    { type: 'call', fn: (g) => {
      const type = G.data.huntMatrix(g.progressLevel || g.level), U = G.util;
      const a = U.rand(0, Math.PI * 2), q = g.map.poi('centro');
      const e = g.spawnEnemy(type, q.x + Math.cos(a) * 500, q.y + Math.sin(a) * 500);
      e.tag = 'caza'; e.awake = false; e.wakeRadius = 900;
      g.huntName = e.def.name;
    } },
    { type: 'dialogue', id: 'intro' },
    { type: 'boss', tag: 'caza', name: 'la Matriz objetivo' },
    { type: 'dialogue', id: 'outro' },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'Cacería: una nodriza se ha instalado en los restos del centro del sector. Elimínala antes de que críe un enjambre.'],
      ['okafor', 'Recuerda: solo recibe daño extra cuando abre sus aberturas para generar. Escanéala (F) para verla desde lejos.'],
    ],
    outro: [['ofelia', 'Nodriza destruida. El sector queda despejado.']],
  },
};

// ---------- S4: Desafío de pilotaje ----------
G.data.missionDefs.s4 = {
  map: 'sidePil',
  steps: [
    { type: 'dialogue', id: 'intro' },
    { type: 'rings', points: pilotRings, r: 120, noWeapons: true },
    { type: 'call', fn: (g, m) => {
      const t = m.vars.ringTime || 999, bonus = Math.max(0, Math.round((110 - t) * 6));
      g.credits += bonus;
      g.toast(`Circuito en ${t.toFixed(1)} s · bonus de tiempo +${bonus} cr`, '#9fffb0');
    } },
    { type: 'dialogue', id: 'outro' },
  ],
  dialogues: {
    intro: [['ofelia', 'Desafío de pilotaje: doce anillos entre los asteroides, sin armas. Cuanto más rápido, más bonus. Un anillo cada vez, en orden.']],
    outro: [['ofelia', 'Circuito completado. Buenas manos, piloto.']],
  },
};

// ---------- S5: Supervivencia ----------
G.data.missionDefs.s5 = {
  map: 'sideA',
  steps: [
    { type: 'waves', waveSet: 'arena', say: 'intro' },
    { type: 'surviveTime', time: 300, perMinute: 150 },
    { type: 'waves', waveSet: null },
    { type: 'dialogue', id: 'outro' },
  ],
  dialogues: {
    intro: [['ofelia', 'Supervivencia: oleadas sin fin. Cobras 150 créditos por cada minuto que aguantes, hasta cinco. Cuando quieras, sal desde la pausa.']],
    outro: [['ofelia', 'Cinco minutos. Eso es temple.']],
  },
};

// ---------- S6: Supervivencia contra legionarios ----------
G.data.legionArena = {
  first: 4, rest: 5,            // s hasta la primera oleada y entre oleadas
  growEvery: 2, maxCount: 4,    // 1 legionario, +1 cada 2 oleadas, máximo 4 a la vez
  heraldFrom: 3, heraldStep: 0.12, heraldMax: 0.6,   // probabilidad de Heraldo (III) en vez de Réplica (II)
  min: 700, max: 900,           // distancia al jugador al aparecer
  copyHull: true,               // casco y cañones de la nave copiada, sin el refuerzo de la Réplica de campaña (def.legion.tough)
  credits: 80,                  // por baja (menos que en la campaña: las oleadas no terminan)
  devTop: 6,                    // modo desarrollador: se elige entre las 6 naves más caras
};
G.data.missionDefs.s6 = {
  map: 'sideA',
  devLaunch: true,              // con ?dev hay un segundo botón para lanzarla con las mejores naves
  steps: [{ type: 'legionArena', say: 'intro' }],
  dialogues: {
    intro: [['ofelia', 'Solo legionarios, y no van a dejar de llegar. Cada uno copia una nave. Cuando quieras, sal desde la pausa.']],
  },
};

