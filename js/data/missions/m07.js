// Misión 7 — Defensa del Módulo Kinsa (DISENO.md 6, Acto II). La base (5000 de casco, con torretas aliadas) aguanta
// 8 oleadas, incluidas 2 Matrices Artilleras. Enemigos nuevos: Hidra, Superhidra y Égida.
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
    { id: 'base',   kind: 'station', label: 'Módulo Kinsa', x: 5000, y: 5000, discovered: true },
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

// 8 oleadas casi seguidas; las Artilleras llegan en la 4.ª y la 7.ª, y las Superhidras en la 5.ª y la 8.ª.
// El 40 % de los enemigos va a por la base (allyFrac); con 0,5 un bot de prueba perdía casi siempre.
G.data.waveSets.m07 = {
  firstDelay: 10,
  waves: [
    { groups: [{ type: 'strain', count: 16 }, { type: 'espina', count: 4, delay: 3 }], timeout: 35, after: 7 },
    { groups: [{ type: 'hidra', count: 2 }, { type: 'strain', count: 16, delay: 3 }, { type: 'cardo', count: 2, delay: 6 }], timeout: 40, after: 7 },
    { groups: [{ type: 'egida', count: 1 }, { type: 'espina', count: 6, delay: 2 }, { type: 'strain', count: 14, delay: 4 }, { type: 'lumen', count: 2, delay: 6 }], timeout: 40, after: 7 },
    { groups: [{ type: 'matrizArtillera', count: 1 }, { type: 'strain', count: 16, delay: 6 }, { type: 'hidra', count: 1, delay: 10 }], timeout: 65, after: 9 },
    { groups: [{ type: 'superHidra', count: 1 }, { type: 'egida', count: 1, delay: 3 }, { type: 'strain', count: 14, delay: 5 }], timeout: 65, after: 8 },
    { groups: [{ type: 'strain', count: 20 }, { type: 'marcador', count: 2, delay: 3 }, { type: 'vortice', count: 2, delay: 4 }, { type: 'espina', count: 5, delay: 5 }], timeout: 50, after: 7 },
    { groups: [{ type: 'matrizArtillera', count: 1 }, { type: 'hidra', count: 2, delay: 6 }, { type: 'egida', count: 1, delay: 8 }, { type: 'cardo', count: 3, delay: 10 }], timeout: 75, after: 10 },
    { groups: [{ type: 'superHidra', count: 1 }, { type: 'hidra', count: 2, delay: 3 }, { type: 'strain', count: 22, delay: 4 }, { type: 'egida', count: 2, delay: 5 }, { type: 'cardo', count: 3, delay: 8 }], timeout: 80, after: 8 },
  ],
};

G.data.missionDefs.m07 = {
  map: 'm07',
  steps: [
    { type: 'call', fn: (g) => {
      const q = g.map.poi('base');
      g.addAlly({ id: 'halcon', kind: 'base', label: 'Módulo Kinsa', x: q.x, y: q.y });
    } },
    { type: 'dialogue', id: 'intro' },
    { type: 'surviveWaves', waveSet: 'm07', targetAlly: 'halcon', allyFrac: 0.4, guard: 'halcon',
      failText: 'El Módulo Kinsa ha caído', text: 'Defiende el Módulo Kinsa' },
    { type: 'dialogue', id: 'outro', final: true },
  ],
  secondary: [
    { id: 'baseIntacta', text: 'El Módulo Kinsa termina con más del 50 % de casco', credits: 500,
      step: { type: 'allyHp', ally: 'halcon', min: 0.5 } },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'Nos han encontrado. El Módulo Kinsa es la última base con astilleros en este sector: no puede caer.'],
      ['halcon', 'Torretas de la base en línea. Cobertura de 950 metros. Aguantaremos mientras tú limpies los flancos.'],
      ['sistema', 'Nuevos patrones: Hidra (pulso disruptor y cilios) y Égida (escudo de luz). Las Matrices Artilleras traen sus propias torretas.'],
      ['okafor', 'Destruye primero las Égidas: sin ellas, todo cae el doble de rápido. Y a las Matrices, solo cuando abren las aberturas.'],
      ['okafor', 'Cuidado con la melena de las Hidras: cuando se ilumina, sus cilios se estiran hacia usted o hacia donde va. Si lo tocan, se queda sin habilidades. Y viene una mucho más grande.'],
    ],
    outro: [
      ['halcon', 'Última oleada contenida. El Módulo Kinsa sigue en pie.'],
      ['ofelia', 'Lo has conseguido, piloto. Pero esto era solo una avanzada. Mañana, los faros.'],
    ],
  },
};
