// Misión 5 — Rastro Axion II (DISENO.md 6, Acto II). Las 3 piezas restantes están en un campo de restos lleno de
// minas permanentes. A mitad de camino aparece el Legionario I (Vástago), el primer "espejo" de una nave humana.
// Secundario: rescatar a la piloto Vega (escolta corta).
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
    { id: 'piloto',  kind: 'beacon', label: 'Baliza de socorro',  x: 5200, y: 8200 },
    { id: 'rescate', kind: 'jump',   label: 'Punto de recogida',  x: 1500, y: 9300 },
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

G.data.waveSets.m05 = {
  firstDelay: 50,
  waves: [
    { groups: [{ type: 'strain', count: 8 }, { type: 'espina', count: 2, delay: 3 }], timeout: 35, after: 30 },
    { groups: [{ type: 'cardo', count: 1 }, { type: 'strain', count: 10, delay: 2 }], timeout: 40, after: 30 },
    { groups: [{ type: 'sembrador', count: 1 }, { type: 'marcador', count: 1, delay: 2 }, { type: 'strain', count: 8, delay: 4 }], timeout: 45, after: 26 },
    { groups: [{ type: 'espina', count: 4 }, { type: 'vortice', count: 1, delay: 3 }, { type: 'strain', count: 12, delay: 5 }], timeout: 45, after: 24 },
  ],
};

G.data.missionDefs.m05 = {
  map: 'm05',
  steps: [
    // Minas permanentes por todo el campo (menos junto a la salida y a la piloto).
    { type: 'mineField', at: { x: 6000, y: 6000 }, r: 4600, count: 90, avoid: [{ x: 1000, y: 9600 }, { poi: 'piloto' }], avoidR: 700 },
    { type: 'spawn', enemy: 'espina', count: 3, at: { poi: 'p1' }, dist: 320, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'spawn', enemy: 'cardo', count: 2, at: { poi: 'p2' }, dist: 320, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'spawn', enemy: 'sembrador', at: { poi: 'p3' }, dist: 300, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'waves', waveSet: 'm05', say: 'intro' },
    { type: 'collect', item: 'piezaAxion', count: 2, hidden: true, weak: true,
      spawn: [{ poi: 'p1', dx: 140, dy: -120 }, { poi: 'p2', dx: -130, dy: 100 }],
      text: 'Recupera las piezas Axion (¡cuidado con las minas! Escanea con F)' },
    { type: 'spawn', enemy: 'legionario1', at: 'player', dist: 950, tag: 'vastago', say: 'vastago', checkpoint: true },
    { type: 'boss', tag: 'vastago', name: 'Legionario I — Vástago' },
    { type: 'collect', item: 'piezaAxion', count: 3, hidden: true, weak: true,
      spawn: [{ poi: 'p3', dx: -140, dy: -90 }],
      text: 'Recupera la última pieza Axion' },
    { type: 'waves', waveSet: null },
    { type: 'dialogue', id: 'outro', scene: true },
  ],
  secondary: [
    { id: 'piloto', text: 'Rescata a la piloto Vega y llévala al punto de recogida', credits: 500,
      step: { type: 'escort', ally: { id: 'vega', kind: 'pod', label: 'Cápsula de Vega', hp: 220, poi: 'piloto' },
        path: [{ poi: 'rescate' }], speed: 120, leash: 600, doneText: 'Vega a salvo', failText: 'La cápsula de Vega ha sido destruida' } },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'Segundo campo de restos: aquí cayó la flota de reconocimiento. Hay minas por todas partes, y no son nuestras.'],
      ['okafor', 'Tres piezas más y podremos terminar el Torpedo de Túnel. Se activan al escanear a menos de 450 metros.'],
      ['vega', '¿Alguien me recibe? Soy la piloto Vega, mi nave está inutilizada. Mi cápsula sigue emitiendo, pero no puedo moverme.'],
    ],
    vastago: [
      ['sistema', 'Aviso: contacto no identificado. Firma de casco humano. Nave de combate.'],
      ['ofelia', '¿Una nave nuestra? ¡Identifícate!'],
      ['sistema', 'Sin respuesta. Hostil. Pilotaje idéntico al de un caza clase Vigía.'],
    ],
    outro: [
      ['okafor', 'Las piezas encajan. Con esto, el Torpedo de Túnel está terminado: un proyectil que viaja por el espacio de Axion.'],
      ['ofelia', 'Y esa nave... se parecía a la nuestra, pero no tenía piloto. Alguien nos está copiando. Descansa, piloto.'],
    ],
  },
};
