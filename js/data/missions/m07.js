// Misión 7 — Defensa del Módulo Kinsa (DISENO.md 6, Acto II). La base (5000 de casco, con torretas aliadas) aguanta
// 8 oleadas, incluidas 3 Matrices Artilleras. Enemigos nuevos: Hidra, Superhidra y Égida.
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

// 8 oleadas enormes y casi sin pausa; Artilleras en la 4.ª (1) y la 7.ª (2), Superhidras en la 5.ª (1) y la 8.ª (2).
// Al caer los enemigos comunes de la 8.ª aparecen dos Vástagos: hay que derrotarlos para terminar.
// Uno de cada cuatro enemigos va a por la base (allyFrac); el resto, a por el jugador.
G.data.waveSets.m07 = {
  firstDelay: 8,
  waves: [
    { groups: [{ type: 'strain', count: 30 }, { type: 'espina', count: 8, delay: 3 }, { type: 'cardo', count: 2, delay: 6 }], timeout: 30, after: 4 },
    { groups: [{ type: 'hidra', count: 3 }, { type: 'strain', count: 28, delay: 3 }, { type: 'cardo', count: 4, delay: 6 }], timeout: 35, after: 4 },
    { groups: [{ type: 'egida', count: 2 }, { type: 'espina', count: 10, delay: 2 }, { type: 'strain', count: 26, delay: 4 }, { type: 'lumen', count: 3, delay: 6 }], timeout: 35, after: 4 },
    { groups: [{ type: 'matrizArtillera', count: 1 }, { type: 'strain', count: 30, delay: 5 }, { type: 'hidra', count: 2, delay: 9 }, { type: 'espina', count: 6, delay: 14 }], timeout: 55, after: 5 },
    { groups: [{ type: 'superHidra', count: 1 }, { type: 'egida', count: 2, delay: 3 }, { type: 'strain', count: 26, delay: 5 }, { type: 'cardo', count: 4, delay: 9 }], timeout: 55, after: 5 },
    { groups: [{ type: 'strain', count: 36 }, { type: 'marcador', count: 3, delay: 3 }, { type: 'vortice', count: 3, delay: 4 }, { type: 'espina', count: 10, delay: 5 }], timeout: 45, after: 4 },
    { groups: [{ type: 'matrizArtillera', count: 2 }, { type: 'hidra', count: 3, delay: 6 }, { type: 'egida', count: 2, delay: 8 }, { type: 'cardo', count: 6, delay: 10 }, { type: 'strain', count: 20, delay: 14 }], timeout: 65, after: 6 },
    { groups: [{ type: 'superHidra', count: 2 }, { type: 'hidra', count: 3, delay: 3 }, { type: 'strain', count: 40, delay: 4 }, { type: 'egida', count: 3, delay: 5 }, { type: 'cardo', count: 6, delay: 8 }, { type: 'espina', count: 8, delay: 12 },
      { type: 'legionario1', count: 2, last: true, say: 'vastagos' }], timeout: 80, after: 6 },
  ],
};

G.data.missionDefs.m07 = {
  map: 'm07',
  megaStrain: 0.12,   // más o menos 1 de cada 8 Strains sale como Mega-strain
  steps: [
    { type: 'call', fn: (g) => {
      const q = g.map.poi('base');
      g.addAlly({ id: 'halcon', kind: 'base', label: 'Módulo Kinsa', x: q.x, y: q.y });
    } },
    { type: 'dialogue', id: 'intro' },
    { type: 'surviveWaves', waveSet: 'm07', targetAlly: 'halcon', allyFrac: 0.25, guard: 'halcon',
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
      ['sistema', 'Nuevos patrones: Hidra (pulso disruptor y cilios) y Égida (escudo de luz). Las Matrices Artilleras traen seis torretas y dejan minas a su paso.'],
      ['okafor', 'Destruye primero las Égidas: sin ellas, todo cae el doble de rápido. Y a las Matrices, solo cuando abren las aberturas.'],
      ['okafor', 'Cuidado con la melena de las Hidras: cuando se ilumina, sus cilios se estiran hacia usted o hacia donde va. Si lo tocan, se queda sin habilidades. Y viene una mucho más grande.'],
    ],
    vastagos: [
      ['ofelia', 'Dos firmas más, y no son criaturas... ¡Vástagos! Se mueven tan rápido como usted y disparan a donde va a estar: no vuele en línea recta.'],
    ],
    outro: [
      ['halcon', 'Última oleada contenida. El Módulo Kinsa sigue en pie.'],
      ['ofelia', 'Lo has conseguido, piloto. Pero esto era solo una avanzada. Mañana, los faros.'],
    ],
  },
};
