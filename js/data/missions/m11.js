// Misión 11 — Behemot (DISENO.md 6, Acto III). Destruir al Behemot (masivo endurecido). Los enemigos de este nivel son
// endurecidos (HP ×1,25, ver G.data.hardenedMult). Le escoltan Égidas. Mini-jefe: el Legionario II (Réplica) aparece
// cuando el Behemot entra en la fase 2.
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};

G.data.maps.m11 = {
  w: 14000, h: 14000, seed: 2111,
  start: { x: 2000, y: 12000 },
  radar: true,
  asteroids: { count: 300, clusters: 9, minR: 16, maxR: 90 },
  pois: [
    { id: 'nido', kind: 'bio', label: 'Firma masiva', x: 9000, y: 6000, discovered: true },
  ],
  pickups: [
    { kind: 'repair',  x: 4800, y: 9800,  value: 60 },
    { kind: 'repair',  x: 7000, y: 8200,  value: 60 },
    { kind: 'repair',  x: 8800, y: 9400,  value: 60 },
    { kind: 'repair',  x: 11000, y: 7000, value: 60 },
    { kind: 'credits', x: 5600, y: 7400,  value: 200 },
    { kind: 'credits', x: 11600, y: 9000, value: 260 },
  ],
};

// Emboscadas sin fin mientras dura el combate con el Behemot.
G.data.waveSets = G.data.waveSets || {};
G.data.waveSets.m11 = {
  firstDelay: 20, loop: true, quiet: true, maxAlive: 24,
  waves: [
    { groups: [{ type: 'megaParasito', count: 2 }, { type: 'strain', count: 8, delay: 2 }], timeout: 25, after: 12 },
    { groups: [{ type: 'macroAcechador', count: 1 }, { type: 'espina', count: 4, delay: 3 }], timeout: 30, after: 12 },
  ],
};

G.data.missionDefs.m11 = {
  map: 'm11',
  steps: [
    { type: 'dialogue', id: 'intro' },
    { type: 'spawn', enemy: 'behemot', at: { poi: 'nido' }, tag: 'behemot', checkpoint: true },
    { type: 'spawn', enemy: 'egida', count: 2, at: { poi: 'nido' }, dist: 520, tag: 'escolta' },
    { type: 'call', fn: (g) => { g.bossBar = { tag: 'behemot', name: 'Behemot' }; } },
    { type: 'waves', waveSet: 'm11' },
    { type: 'waitBoss', tag: 'behemot', phase: 2, text: 'Destruye al Behemot (rompe las placas y ataca los núcleos)' },
    { type: 'spawn', enemy: 'legionario2', at: 'player', dist: 1000, tag: 'replica', say: 'replica' },
    { type: 'boss', tag: 'behemot', name: 'Behemot' },
    { type: 'waves', waveSet: null },
    { type: 'killAll', tag: 'replica', text: 'Derrota a la Réplica' },
    { type: 'dialogue', id: 'outro', final: true },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'El Behemot: una evolución del Leviatán. Tres núcleos, y su armadura vuelve a crecer a los veinte segundos.'],
      ['okafor', 'Cada núcleo está protegido por dos placas. Rómpelas y ataca el núcleo antes de que se regeneren.'],
      ['sistema', 'Aviso: Égidas escoltan al objetivo. Su grito desactiva vants y escudo. La carga se telegrafía con una franja roja.'],
    ],
    replica: [
      ['sistema', 'Contacto: nave de casco humano. Idéntica a tu nave más avanzada.'],
      ['ofelia', 'Otra Réplica, como la de los faros. Acaba con ella.'],
    ],
    outro: [
      ['ofelia', 'Behemot abatido. Con esto, el frente del Módulo Kinsa queda a salvo.'],
      ['desconocido', '···  bien hecho, hijo de la luz  ···  aún queda el Espacio Oscuro  ···'],
    ],
  },
};
