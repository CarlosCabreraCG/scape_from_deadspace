// Misión 4 — Rastro Axion I (DISENO.md 6, Acto II). Hay que recuperar 3 de 6 piezas de investigación.
// Las piezas emiten una señal débil: el escaneo (F) lejano solo marca una zona aproximada; hay que escanear de cerca
// (menos de 450 px) para que aparezcan. Enemigos nuevos: Vórtice y Marcador.
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};
G.data.waveSets = G.data.waveSets || {};

G.data.maps.m04 = {
  w: 11000, h: 11000, seed: 505,
  start: { x: 1000, y: 9800 },
  radar: true,
  asteroids: { count: 450, clusters: 12, minR: 16, maxR: 90 },
  pois: [
    { id: 'r1', kind: 'wreck', label: 'Restos de investigación', x: 2800, y: 8200 },
    { id: 'r2', kind: 'wreck', label: 'Restos de investigación', x: 5200, y: 9400 },
    { id: 'r3', kind: 'wreck', label: 'Restos de investigación', x: 3600, y: 5600 },
    { id: 'r4', kind: 'wreck', label: 'Restos de investigación', x: 7600, y: 7600 },
    { id: 'r5', kind: 'wreck', label: 'Restos de investigación', x: 6200, y: 3600 },
    { id: 'r6', kind: 'wreck', label: 'Restos de investigación', x: 9200, y: 5000 },
  ],
  pickups: [
    { kind: 'repair',  x: 4100, y: 7300, value: 35 },
    { kind: 'repair',  x: 6800, y: 5600, value: 35 },
    { kind: 'repair',  x: 8200, y: 3200, value: 35 },
    { kind: 'credits', x: 2000, y: 6000, value: 90 },
    { kind: 'credits', x: 8800, y: 8800, value: 120 },
  ],
};

G.data.waveSets.m04 = {
  firstDelay: 40,
  waves: [
    { groups: [{ type: 'strain', count: 8 }, { type: 'espina', count: 2, delay: 3 }], timeout: 35, after: 28 },
    { groups: [{ type: 'marcador', count: 1 }, { type: 'strain', count: 10, delay: 2 }], timeout: 40, after: 28 },
    { groups: [{ type: 'vortice', count: 1 }, { type: 'espina', count: 3, delay: 3 }], timeout: 40, after: 26 },
    { groups: [{ type: 'marcador', count: 1 }, { type: 'vortice', count: 1, delay: 2 }, { type: 'strain', count: 12, delay: 4 }], timeout: 45, after: 24 },
    { groups: [{ type: 'cardo', count: 2 }, { type: 'marcador', count: 2, delay: 3 }, { type: 'strain', count: 12, delay: 5 }], timeout: 45, after: 22 },
    { groups: [{ type: 'vortice', count: 2 }, { type: 'espina', count: 3, delay: 3 }, { type: 'strain', count: 14, delay: 5 }], timeout: 45, after: 20 },
  ],
};

// Una pieza oculta junto a cada resto (hacen falta 3 de 6).
const m04Pieces = [
  { poi: 'r1', dx: 130, dy: -90 }, { poi: 'r2', dx: -150, dy: 60 }, { poi: 'r3', dx: 90, dy: 140 },
  { poi: 'r4', dx: -120, dy: -110 }, { poi: 'r5', dx: 160, dy: 70 }, { poi: 'r6', dx: -90, dy: 120 },
];

G.data.missionDefs.m04 = {
  map: 'm04',
  steps: [
    { type: 'spawn', enemy: 'vortice', at: { poi: 'r3' }, dist: 320, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'spawn', enemy: 'marcador', at: { poi: 'r5' }, dist: 300, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'spawn', enemy: 'strain', count: 5, at: { poi: 'r5' }, dist: 340, dormant: true, wake: 800, tag: 'guardia' },
    { type: 'spawn', enemy: 'espina', count: 3, at: { poi: 'r4' }, dist: 300, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'spawn', enemy: 'vortice', at: { poi: 'r6' }, dist: 300, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'spawn', enemy: 'marcador', at: { poi: 'r6' }, dist: 300, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'waves', waveSet: 'm04', say: 'intro' },
    { type: 'collect', item: 'piezaAxion', count: 3, spawn: m04Pieces, hidden: true, weak: true, guide: true,
      text: 'Recupera 3 piezas Axion: escanea (F) y sigue la señal débil' },
    { type: 'waves', waveSet: null },
    { type: 'dialogue', id: 'outro', scene: true },
  ],
  secondary: [
    { id: 'planos', text: 'Encuentra los 3 fragmentos de plano (Colmena)', credits: 400,
      step: { type: 'collect', item: 'planoColmena', count: 3, hidden: true, weak: true, guide: false,
        spawn: [{ x: 2000, y: 4200 }, { x: 8400, y: 9400 }, { x: 5600, y: 1800 }] } },
  ],
  dialogues: {
    intro: [
      ['okafor', 'Desde ahora, atento a los planos: con ellos fabricaremos naves, mejoras y vants por mucho menos. Algunos diseños no existen sin ellos.'],
      ['ofelia', 'Los módulos Axion de Halley-9 se dispersaron por todo el sector. Quiero tres piezas, las que encuentres.'],
      ['vidal', 'Las piezas emiten una señal muy débil. El escaneo solo le dirá hacia dónde mirar: tendrá que acercarse y escanear otra vez.'],
      ['sistema', 'Aviso: patrones nuevos. Un emisor de Vórtice y un Marcador detectados en el sector.'],
      ['vidal', 'Y si ve algo que parece un plano de ingeniería en esos restos, tráigamelo. Con tres fragmentos reconstruimos una nave.'],
    ],
    outro: [
      ['vidal', 'Tres piezas intactas. El tejido Axion aún conserva carga... esto va a ser útil.'],
      ['ofelia', 'Hay más piezas por ahí. Descansa: el siguiente campo está lleno de minas.'],
    ],
  },
};
