// Misión 3 — Estación Halley-9 (DISENO.md 6, Acto I). Defensa de 3 cápsulas, colapso de la estación
// y escolta de la lanzadera con los supervivientes hasta el punto de salto. Enemigos nuevos: Lumen y Parásito.
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};
G.data.waveSets = G.data.waveSets || {};

G.data.maps.halley = {
  w: 10000, h: 10000, seed: 404,
  start: { x: 1500, y: 8600 },
  radar: true,
  asteroids: { count: 300, clusters: 9, minR: 16, maxR: 80 },
  pois: [
    { id: 'estacion', kind: 'station', label: 'Estación Halley-9', x: 6000, y: 4200 },
    { id: 'capA',     kind: 'beacon',  label: 'Cápsula A',         x: 5250, y: 4750 },
    { id: 'capB',     kind: 'beacon',  label: 'Cápsula B',         x: 6700, y: 3500 },
    { id: 'capC',     kind: 'beacon',  label: 'Cápsula C',         x: 6800, y: 5000 },
    { id: 'salto',    kind: 'jump',    label: 'Punto de salto',    x: 8800, y: 1100 },
  ],
  pickups: [
    { kind: 'repair',  x: 3200, y: 6800, value: 30 },
    { kind: 'repair',  x: 5900, y: 5400, value: 40 },
    { kind: 'repair',  x: 7600, y: 2600, value: 40 },
    { kind: 'credits', x: 2400, y: 4600, value: 80 },
    { kind: 'credits', x: 8600, y: 6400, value: 100 },
  ],
};

// Oleadas de cada defensa (45 s) y de la escolta. Parte de los enemigos va a por la cápsula o la lanzadera.
G.data.waveSets.m03a = {
  firstDelay: 2,
  waves: [
    { groups: [{ type: 'strain', count: 8 }, { type: 'strain', count: 8, delay: 6 }], timeout: 16, after: 2 },
    { groups: [{ type: 'espina', count: 3 }, { type: 'strain', count: 10, delay: 4 }], timeout: 16, after: 2 },
    { groups: [{ type: 'strain', count: 10 }, { type: 'parasito', count: 4, delay: 3 }], timeout: 18, after: 2 },
    { groups: [{ type: 'strain', count: 12 }, { type: 'espina', count: 3, delay: 3 }], timeout: 18, after: 2 },
  ],
};
G.data.waveSets.m03b = {
  firstDelay: 2,
  waves: [
    { groups: [{ type: 'lumen', count: 1 }, { type: 'strain', count: 8, delay: 3 }], timeout: 16, after: 2 },
    { groups: [{ type: 'strain', count: 10 }, { type: 'parasito', count: 4, delay: 2 }], timeout: 16, after: 2 },
    { groups: [{ type: 'lumen', count: 1 }, { type: 'espina', count: 3, delay: 2 }, { type: 'strain', count: 8, delay: 5 }], timeout: 18, after: 2 },
    { groups: [{ type: 'strain', count: 14 }, { type: 'parasito', count: 4, delay: 4 }], timeout: 18, after: 2 },
  ],
};
G.data.waveSets.m03c = {
  firstDelay: 2,
  waves: [
    { groups: [{ type: 'lumen', count: 2 }, { type: 'strain', count: 10, delay: 2 }], timeout: 16, after: 2 },
    { groups: [{ type: 'espina', count: 4 }, { type: 'parasito', count: 6, delay: 3 }], timeout: 16, after: 2 },
    { groups: [{ type: 'strain', count: 16 }, { type: 'lumen', count: 1, delay: 4 }], timeout: 18, after: 2 },
    { groups: [{ type: 'strain', count: 16 }, { type: 'espina', count: 4, delay: 4 }], timeout: 18, after: 2 },
  ],
};
G.data.waveSets.m03d = {
  firstDelay: 4,
  waves: [
    { groups: [{ type: 'strain', count: 10 }], timeout: 18, after: 3 },
    { groups: [{ type: 'espina', count: 3 }, { type: 'strain', count: 8, delay: 3 }], timeout: 20, after: 3 },
    { groups: [{ type: 'lumen', count: 1 }, { type: 'parasito', count: 4 }, { type: 'strain', count: 10, delay: 4 }], timeout: 20, after: 3 },
    { groups: [{ type: 'strain', count: 14 }, { type: 'espina', count: 3, delay: 4 }], timeout: 20, after: 3 },
    { groups: [{ type: 'strain', count: 16 }, { type: 'lumen', count: 1, delay: 3 }], timeout: 20, after: 3 },
  ],
};

// La estación se parte: explosiones alrededor del núcleo y la estación pasa a ser un campo de ruinas.
G.data.m03Collapse = function (g) {
  const st = g.map.poi('estacion'), U = G.util;
  st.kind = 'ruin';
  st.label = 'Ruinas de Halley-9';
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + U.rand(-0.3, 0.3), d = U.rand(120, 420), t = 0.6 + i * 0.25;
    g.hazards.add({ type: 'blast', x: st.x + Math.cos(a) * d, y: st.y + Math.sin(a) * d, r: 130, dmg: 18, t, maxT: t });
  }
  g.particles.explosion(st.x, st.y, 4, '#ff9a6a');
  g.particles.explosion(st.x, st.y, 2.5, '#ffe2b0');
  g.camera.shake(1);
};

G.data.missionDefs.m03 = {
  map: 'halley',
  steps: [
    { type: 'reachArea', poi: 'estacion', r: 900, say: 'intro' },
    { type: 'dialogue', id: 'arrive', text: 'Contacto con supervivientes' },
    { type: 'defend', checkpoint: true, say: 'capA', time: 45, r: 550, waveSet: 'm03a',
      ally: { id: 'capA', kind: 'capsule', label: 'Cápsula A', hp: 260, poi: 'capA' } },
    { type: 'defend', checkpoint: true, say: 'capB', time: 45, r: 550, waveSet: 'm03b',
      ally: { id: 'capB', kind: 'capsule', label: 'Cápsula B', hp: 260, poi: 'capB' } },
    { type: 'defend', checkpoint: true, say: 'capC', time: 45, r: 550, waveSet: 'm03c',
      ally: { id: 'capC', kind: 'capsule', label: 'Cápsula C', hp: 260, poi: 'capC' } },
    { type: 'dialogue', id: 'axion', text: 'Escucha al doctor Vidal' },
    { type: 'channel', poi: 'estacion', r: 280, time: 8, checkpoint: true, text: 'Descarga los datos Axion junto al núcleo de la estación' },
    { type: 'call', fn: (g) => G.data.m03Collapse(g) },
    { type: 'dialogue', id: 'collapse', text: '¡La estación se derrumba!' },
    { type: 'discover', poi: 'salto' },
    { type: 'escort', checkpoint: true, say: 'escort', speed: 130, leash: 700, waveSet: 'm03d', allyFrac: 0.4,
      ally: { id: 'icaro', kind: 'shuttle', label: 'Lanzadera Ícaro', hp: 500, poi: 'estacion', dx: -250, dy: -350 },
      path: [{ x: 6500, y: 3000 }, { x: 7500, y: 2100 }, { poi: 'salto' }],
      doneText: 'La Ícaro salta con los supervivientes', failText: 'La lanzadera Ícaro ha sido destruida' },
    { type: 'waves', waveSet: null },
    { type: 'dialogue', id: 'outro', scene: true },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'Halley-9 dejó de emitir hace once horas. Era una estación de investigación de partículas: civiles, en su mayoría.'],
      ['ofelia', 'Si queda alguien vivo, lo sacamos. La lanzadera Ícaro va de camino; tú despejas el paso.'],
    ],
    arrive: [
      ['vidal', '¿Hay alguien ahí? ¡Aquí el doctor Vidal, de Halley-9! Esas cosas están por todas partes, dentro y fuera.'],
      ['vidal', 'Tenemos tres cápsulas de escape, pero el acoplamiento con la lanzadera tarda casi un minuto. Solas no aguantarán.'],
      ['ofelia', 'Las cubrirás una a una. Quédate junto a cada cápsula hasta que se acople.'],
    ],
    capA: [
      ['icaro', 'Ícaro en posición. Iniciando el acoplamiento de la cápsula A.'],
    ],
    capB: [
      ['icaro', 'Cápsula A a bordo. Vamos a por la B. ¡Ojo con esa luz rosa: es un haz! Y si algo se te pega al casco, sacúdetelo.'],
    ],
    capC: [
      ['vidal', 'La última cápsula... somos nosotros. Por favor, no nos dejes aquí.'],
    ],
    axion: [
      ['vidal', 'Estamos dentro. Gracias. Pero nuestros módulos de investigación siguen en el núcleo.'],
      ['vidal', 'Partículas Axion, piloto. Se lo explico luego. Acérquese al núcleo y su nave descargará lo que pueda.'],
    ],
    collapse: [
      ['sistema', 'Alerta: fallo estructural masivo en Halley-9.'],
      ['vidal', '¡No! ¡La estación se parte! Los módulos... se están dispersando por todo el sector.'],
      ['ofelia', 'Olvida los datos. Saca esa lanzadera de ahí. ¡Ya!'],
    ],
    escort: [
      ['icaro', 'Ícaro con todos a bordo. Rumbo al punto de salto. No te separes: sin escolta no me muevo.'],
    ],
    outro: [
      ['icaro', 'Salto completado. Supervivientes a salvo.'],
      ['vidal', 'Antes de que nadie lo pregunte: las partículas Axion amplifican el efecto túnel. Una nave podría atravesar el espacio a corta distancia.'],
      ['vidal', 'Tenemos un prototipo en Halcón-3 que lo usa. Se llama Umbral. Creo que usted debería pilotarlo.'],
      ['ofelia', 'Y yo creo que esos módulos perdidos son ahora el objetivo número uno. Descansa, piloto. Mañana salimos a buscarlos.'],
    ],
  },
};
