// Misión 5 — Rastro Axion II (DISENO.md 6, Acto II). 1) Escoltar al Obregon hasta la cápsula de la piloto Vega y protegerlo un
// minuto mientras la recoge (se retira solo). 2) Vega pasa las coordenadas de las 3 piezas: emboscada en cada una y 5 s quieto.
// A mitad aparece el Legionario I (Vástago). Desde aquí el Obregon lleva dos torretas y salen Mega-strains.
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};
G.data.waveSets = G.data.waveSets || {};

G.data.maps.m05 = {
  w: 11000, h: 11000, seed: 606,
  start: { x: 1000, y: 9600 },
  radar: true,
  asteroids: { count: 380, clusters: 10, minR: 16, maxR: 80 },
  pois: [
    { id: 'p1',      kind: 'ruin',   label: 'Restos de la flota', x: 3600, y: 6800 },
    { id: 'p2',      kind: 'wreck',  label: 'Restos de la flota', x: 6400, y: 4600 },
    { id: 'p3',      kind: 'ruin',   label: 'Restos de la flota', x: 8200, y: 7400 },
    { id: 'piloto',  kind: 'beacon', label: 'Cápsula de Vega',    x: 6000, y: 7600, discovered: true },
  ],
  pickups: [
    { kind: 'repair',  x: 2800, y: 8400, value: 35 },
    { kind: 'repair',  x: 5600, y: 5800, value: 35 },
    { kind: 'repair',  x: 7600, y: 5400, value: 35 },
    { kind: 'credits', x: 4300, y: 9400, value: 100 },
    { kind: 'credits', x: 9200, y: 4000, value: 140 },
    // Fragmento de plano (Bastión) escondido entre los restos: se ve al escanear.
    { kind: 'item', item: 'planoBastion', x: 8800, y: 8400, value: 1, hidden: true },
  ],
};

// Oleadas continuas de la escolta (ida) y del minuto de recogida: cada una da paso a la siguiente a los `timeout` s.
const m05Wave = (groups, timeout = 11) => ({ groups, timeout, clearAt: 4, after: 0.5 });
G.data.waveSets.m05ob = {
  firstDelay: 4,
  waves: [
    m05Wave([{ type: 'strain', count: 10 }, { type: 'espina', count: 3, delay: 3 }]),
    m05Wave([{ type: 'marcador', count: 1 }, { type: 'cardo', count: 2, delay: 2 }, { type: 'strain', count: 8, delay: 4 }]),
    m05Wave([{ type: 'vortice', count: 1 }, { type: 'espina', count: 4, delay: 2 }, { type: 'strain', count: 10, delay: 5 }]),
    m05Wave([{ type: 'hidra', count: 1 }, { type: 'strain', count: 12, delay: 3 }]),
    m05Wave([{ type: 'cardo', count: 3 }, { type: 'strain', count: 14, delay: 3 }]),
    m05Wave([{ type: 'vortice', count: 1 }, { type: 'espina', count: 4, delay: 2 }, { type: 'strain', count: 12, delay: 4 }]),
  ],
};
G.data.waveSets.m05pod = {
  firstDelay: 2,
  waves: [
    m05Wave([{ type: 'strain', count: 16 }, { type: 'espina', count: 4, delay: 3 }], 9),
    m05Wave([{ type: 'marcador', count: 1 }, { type: 'cardo', count: 3, delay: 2 }, { type: 'strain', count: 10, delay: 4 }], 9),
    m05Wave([{ type: 'vortice', count: 2 }, { type: 'strain', count: 14, delay: 3 }], 9),
    m05Wave([{ type: 'hidra', count: 2 }, { type: 'espina', count: 4, delay: 3 }, { type: 'strain', count: 10, delay: 5 }], 10),
    m05Wave([{ type: 'marcador', count: 1 }, { type: 'vortice', count: 1, delay: 2 }, { type: 'strain', count: 16, delay: 3 }], 10),
    m05Wave([{ type: 'hidra', count: 1 }, { type: 'cardo', count: 4, delay: 2 }, { type: 'strain', count: 18, delay: 4 }], 10),
    m05Wave([{ type: 'strain', count: 22 }, { type: 'espina', count: 6, delay: 3 }], 10),
  ],
};

// Oleadas generales, mientras se buscan las piezas.
G.data.waveSets.m05 = {
  firstDelay: 30,
  waves: [
    { groups: [{ type: 'strain', count: 12 }, { type: 'espina', count: 3, delay: 3 }], timeout: 35, after: 22 },
    { groups: [{ type: 'cardo', count: 2 }, { type: 'espina', count: 2, delay: 2 }, { type: 'strain', count: 12, delay: 4 }], timeout: 40, after: 22 },
    { groups: [{ type: 'sembrador', count: 1 }, { type: 'marcador', count: 2, delay: 2 }, { type: 'cardo', count: 2, delay: 4 }, { type: 'strain', count: 10, delay: 5 }], timeout: 45, after: 20 },
    { groups: [{ type: 'espina', count: 4 }, { type: 'vortice', count: 2, delay: 3 }, { type: 'lumen', count: 1, delay: 4 }, { type: 'strain', count: 14, delay: 5 }], timeout: 45, after: 18 },
    { groups: [{ type: 'hidra', count: 2 }, { type: 'marcador', count: 1, delay: 2 }, { type: 'cardo', count: 3, delay: 3 }, { type: 'strain', count: 14, delay: 5 }], timeout: 50, after: 16 },
    { groups: [{ type: 'hidra', count: 2 }, { type: 'marcador', count: 1, delay: 2 }, { type: 'vortice', count: 3, delay: 3 }, { type: 'lumen', count: 2, delay: 5 }, { type: 'strain', count: 16, delay: 7 }], timeout: 55, after: 16 },
  ],
};

// Oleadas al buscar cada pieza (la 1.ª, 2.ª y 3.ª, cada vez más dura); después, 5 s quieto sobre ella.
const m05Hold = { time: 5, r: 100, speed: 40, trigger: 320, waves: [
  [['strain', 10], ['espina', 4], ['cardo', 2]],
  [['strain', 12], ['cardo', 2], ['vortice', 2], ['lumen', 2], ['sembrador', 1], ['marcador', 1], ['hidra', 1]],
  [['strain', 16], ['cardo', 3], ['vortice', 3], ['lumen', 2], ['marcador', 2], ['hidra', 3]],
] };

// Dos disparadores automáticos del Obregon (desde esta misión): se pasan como `turrets` en los datos del aliado.
G.data.obregonTurrets = { count: 2, range: 800, dmg: 8, interval: 0.3, speed: 800, color: '#ffd9a0' };
// Transporte a escoltar (mismo de la misión 3).
const m05Obregon = { id: 'obregon', kind: 'freighter', label: 'Obregon', hp: 3200, turrets: G.data.obregonTurrets };

G.data.missionDefs.m05 = {
  map: 'm05',
  megaStrain: 0.2,   // 1 de cada 5 Strains sale como Mega-strain
  steps: [
    // 1) Escolta hasta la cápsula y minuto de recogida.
    { type: 'escortRoute', checkpoint: true, say: 'intro', ally: Object.assign({ x: 1600, y: 9300 }, m05Obregon), speed: 110, leash: 850, allyFrac: 0.45,
      failText: 'El Obregon ha sido destruido', legs: [{ to: 'piloto', waveSet: 'm05ob', arrive: true, goText: 'Escolta al Obregon hasta la cápsula' }] },
    { type: 'recoverPod', checkpoint: true, say: 'recover', ally: Object.assign({ poi: 'piloto' }, m05Obregon),
      pod: { id: 'vega', label: 'Cápsula de Vega' }, time: 60, waveSet: 'm05pod', allyFrac: 0.5, done: 'secured', failText: 'El Obregon ha sido destruido' },
    // 2) Vega marca las piezas. Las minas y los guardias se siembran aquí (se rehacen al reintentar desde este punto).
    { type: 'spawn', enemy: 'espina', count: 5, at: { poi: 'p1' }, dist: 320, dormant: true, wake: 900, tag: 'guardia', checkpoint: true },
    { type: 'spawn', enemy: 'vortice', at: { poi: 'p1' }, dist: 420, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'spawn', enemy: 'cardo', count: 4, at: { poi: 'p2' }, dist: 320, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'spawn', enemy: 'marcador', at: { poi: 'p2' }, dist: 420, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'mineField', at: { x: 6000, y: 6000 }, r: 4600, count: 90, avoid: ['player', { poi: 'piloto' }], avoidR: 700 },
    { type: 'call', fn: (g) => { for (const id of ['p1', 'p2', 'p3']) { const q = g.map.poi(id); q.label = 'Pieza Axion'; g.discoverPoi(q); } } },
    { type: 'waves', waveSet: 'm05', say: 'coords' },
    { type: 'collect', item: 'piezaAxion', count: 2, hold: m05Hold,
      spawn: [{ poi: 'p1', dx: 140, dy: -120 }, { poi: 'p2', dx: -130, dy: 100 }, { poi: 'p3', dx: -140, dy: -90 }],
      text: 'Recupera las piezas Axion marcadas (¡cuidado con las minas!)' },
    { type: 'spawn', enemy: 'legionario1', at: 'player', dist: 950, tag: 'vastago', say: 'vastago', checkpoint: true },
    { type: 'boss', tag: 'vastago', name: 'Legionario I — Vástago' },
    { type: 'spawn', enemy: 'sembrador', at: { poi: 'p3' }, dist: 300, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'spawn', enemy: 'hidra', count: 3, at: { poi: 'p3' }, dist: 380, spread: 160, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'spawn', enemy: 'lumen', count: 2, at: { poi: 'p3' }, dist: 420, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'collect', item: 'piezaAxion', count: 3, hold: m05Hold, text: 'Recupera la última pieza Axion' },
    { type: 'waves', waveSet: null },
    { type: 'dialogue', id: 'outro', final: true },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'Segundo campo de restos: aquí cayó la flota de reconocimiento. La piloto Vega sigue viva, en su cápsula.'],
      ['vega', '¿Alguien me recibe? Mi nave está inutilizada. La cápsula sigue emitiendo, pero no puedo moverme.'],
      ['ofelia', 'El Obregon puede recogerla. Lleva dos torretas nuevas, pero no llegará solo: escóltalo.'],
    ],
    recover: [
      ['obregon', 'En posición. Iniciando maniobra de recogida: necesitamos un minuto. No dejes que nos hagan pedazos.'],
    ],
    secured: [
      ['obregon', 'Cápsula asegurada, Obregon empieza la retirada.'],
    ],
    coords: [
      ['vega', 'Gracias, piloto. Antes de caer registré dónde quedaron las piezas. Te paso las coordenadas: ya las tienes marcadas.'],
      ['okafor', 'Acércate con cuidado y mantente quieto sobre cada una para recuperarla.'],
    ],
    vastago: [
      ['sistema', 'Aviso: contacto no identificado. Firma de casco humano. Nave de combate.'],
      ['ofelia', '¿Una nave nuestra? ¡Identifícate!'],
      ['sistema', 'Sin respuesta. Hostil. Pilotaje idéntico al de un caza clase Vigía.'],
    ],
    outro: [
      ['okafor', 'Las piezas encajan. Su núcleo solo baja la guardia unos segundos: ahí habrá que darle con todo.'],
      ['ofelia', 'Y esa nave... se parecía a la nuestra, pero no tenía piloto. Alguien nos está copiando. Descansa, piloto.'],
    ],
  },
};
