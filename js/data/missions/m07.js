// Misión 7 — Defensa de Halcón-3 (DISENO.md 6, Acto II). La base (5000 de casco, con torretas aliadas) aguanta
// 8 oleadas, incluidas 2 Matrices Artilleras. Enemigos nuevos: Hidra y Égida.
// Secundario: que la base termine con más del 50 % de casco. Un fragmento de plano (Bastión) está entre los restos.
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};
G.data.waveSets = G.data.waveSets || {};

G.data.maps.m07 = {
  w: 10000, h: 10000, seed: 707,
  start: { x: 5000, y: 6200 },
  radar: true,
  asteroids: { count: 260, clusters: 8, minR: 16, maxR: 80 },
  pois: [
    { id: 'base',   kind: 'station', label: 'Halcón-3', x: 5000, y: 5000, discovered: true },
    { id: 'restos', kind: 'wreck',   label: 'Restos de un carguero', x: 2400, y: 2600 },
  ],
  pickups: [
    { kind: 'repair',  x: 4300, y: 5800, value: 40 },
    { kind: 'repair',  x: 5700, y: 4200, value: 40 },
    { kind: 'credits', x: 3200, y: 6400, value: 100 },
    { kind: 'credits', x: 6800, y: 3600, value: 120 },
    // Fragmento de plano (Bastión) entre los restos: se ve con el escaneo.
    { kind: 'item', item: 'planoBastion', x: 2480, y: 2680, value: 1, hidden: true },
  ],
};

// 8 oleadas; las Artilleras llegan en la 4.ª y la 7.ª. Parte de los enemigos va a por la base.
G.data.waveSets.m07 = {
  firstDelay: 12,
  waves: [
    { groups: [{ type: 'strain', count: 12 }, { type: 'espina', count: 2, delay: 3 }], timeout: 40, after: 12 },
    { groups: [{ type: 'hidra', count: 1 }, { type: 'strain', count: 12, delay: 3 }], timeout: 45, after: 12 },
    { groups: [{ type: 'egida', count: 1 }, { type: 'espina', count: 4, delay: 2 }, { type: 'strain', count: 10, delay: 4 }], timeout: 45, after: 12 },
    { groups: [{ type: 'matrizArtillera', count: 1 }, { type: 'strain', count: 12, delay: 6 }], timeout: 70, after: 14 },
    { groups: [{ type: 'hidra', count: 2 }, { type: 'egida', count: 1, delay: 2 }, { type: 'cardo', count: 2, delay: 3 }], timeout: 55, after: 12 },
    { groups: [{ type: 'strain', count: 16 }, { type: 'marcador', count: 1, delay: 3 }, { type: 'vortice', count: 1, delay: 4 }, { type: 'espina', count: 4, delay: 5 }], timeout: 55, after: 12 },
    { groups: [{ type: 'matrizArtillera', count: 1 }, { type: 'hidra', count: 1, delay: 8 }, { type: 'egida', count: 1, delay: 8 }], timeout: 80, after: 14 },
    { groups: [{ type: 'hidra', count: 2 }, { type: 'cardo', count: 3, delay: 2 }, { type: 'strain', count: 18, delay: 4 }, { type: 'egida', count: 2, delay: 5 }], timeout: 70, after: 8 },
  ],
};

G.data.missionDefs.m07 = {
  map: 'm07',
  steps: [
    { type: 'call', fn: (g) => {
      const q = g.map.poi('base');
      g.addAlly({ id: 'halcon', kind: 'base', label: 'Halcón-3', x: q.x, y: q.y });
    } },
    { type: 'dialogue', id: 'intro' },
    { type: 'surviveWaves', waveSet: 'm07', targetAlly: 'halcon', allyFrac: 0.45, guard: 'halcon',
      failText: 'Halcón-3 ha caído', text: 'Defiende Halcón-3' },
    { type: 'dialogue', id: 'outro', scene: true },
  ],
  secondary: [
    { id: 'baseIntacta', text: 'Halcón-3 termina con más del 50 % de casco', credits: 500,
      step: { type: 'allyHp', ally: 'halcon', min: 0.5 } },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'Nos han encontrado. Halcón-3 es la última base con astilleros en este sector: no puede caer.'],
      ['halcon', 'Torretas de la base en línea. Cobertura de 950 metros. Aguantaremos mientras tú limpies los flancos.'],
      ['sistema', 'Nuevos patrones: Hidra (pulso disruptor) y Égida (escudo de luz). Las Matrices Artilleras traen sus propias torretas.'],
      ['okafor', 'Destruye primero las Égidas: sin ellas, todo cae el doble de rápido. Y a las Matrices, solo cuando abren las aberturas.'],
    ],
    outro: [
      ['halcon', 'Última oleada contenida. Halcón-3 sigue en pie.'],
      ['ofelia', 'Lo has conseguido, piloto. Pero esto era solo una avanzada. Mañana, los faros.'],
    ],
  },
};
