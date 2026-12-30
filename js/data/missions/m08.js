// Misión 8 — Red de Faros (DISENO.md 6, Acto II). Reactivar 4 estaciones-faro: activar una = quedarse 8 s dentro de su
// radio (la cuenta se pausa si el jugador sale). Cada faro activado atrae a una oleada. Enemigos nuevos: Arpón y Cirial.
// Al caer la oleada llega un legionario: un Vástago en el faro 2, dos en el 3 y la Réplica (su estreno) en el 4.
// Secundario: el último fragmento de plano del Bastión.
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};

G.data.maps.m08 = {
  w: 12000, h: 12000, seed: 909,
  start: { x: 1200, y: 10600 },
  radar: true,
  asteroids: { count: 500, clusters: 12, minR: 16, maxR: 90 },
  pois: [
    { id: 'f1', kind: 'station', label: 'Faro 1', x: 3800, y: 8400 },
    { id: 'f2', kind: 'station', label: 'Faro 2', x: 8200, y: 9000 },
    { id: 'f3', kind: 'station', label: 'Faro 3', x: 9000, y: 4400 },
    { id: 'f4', kind: 'station', label: 'Faro 4', x: 4200, y: 2600 },
    { id: 'salto', kind: 'jump', label: 'Punto de salto', x: 1200, y: 10900 },
  ],
  pickups: [
    { kind: 'repair',  x: 2500, y: 9300, value: 40 },
    { kind: 'repair',  x: 6000, y: 8800, value: 40 },
    { kind: 'repair',  x: 8800, y: 6800, value: 40 },
    { kind: 'repair',  x: 6600, y: 3200, value: 40 },
    { kind: 'credits', x: 5200, y: 6000, value: 120 },
    { kind: 'credits', x: 10200, y: 2800, value: 160 },
  ],
};

// Un faro activado atrae a su oleada: se genera a unos 800 px del jugador y hay que destruirla antes del siguiente.
const m08Wave = (n, groups) => groups.map((g) => Object.assign({ type: 'spawn', at: 'player', dist: 850, tag: 'ola' + n }, g))
  .concat([{ type: 'killAll', tag: 'ola' + n, text: `El faro ${n} atrae a una oleada: destrúyela` }]);

// Tras la oleada del faro: legionarios que hay que derrotar, con barra de jefe y punto de control propio.
const m08Legion = (enemy, count, tag, name, text) => [
  { type: 'spawn', enemy, count, at: 'player', dist: 950, spread: count > 1 ? 220 : 0, tag, say: tag, checkpoint: true },
  { type: 'boss', tag, name, text },
];

G.data.missionDefs.m08 = {
  map: 'm08',
  megaStrain: 0.15,   // además de los Mega-strains fijos de cada oleada
  steps: [
    { type: 'discover', poi: 'f1' }, { type: 'discover', poi: 'f2' }, { type: 'discover', poi: 'f3' }, { type: 'discover', poi: 'f4' },
    { type: 'dialogue', id: 'intro' },
    { type: 'channel', poi: 'f1', r: 320, time: 8, checkpoint: true, text: 'Reactiva el faro 1: permanece dentro de su radio', say: 'f1' },
    ...m08Wave(1, [{ enemy: 'strain', count: 12 }, { enemy: 'arpon', count: 2 }, { enemy: 'cirial', count: 1 }]),
    { type: 'channel', poi: 'f2', r: 320, time: 8, checkpoint: true, text: 'Reactiva el faro 2', say: 'f2' },
    ...m08Wave(2, [{ enemy: 'cirial', count: 1 }, { enemy: 'hidra', count: 1 }, { enemy: 'espina', count: 4 }, { enemy: 'strainMega', count: 3 }, { enemy: 'strain', count: 8 }]),
    ...m08Legion('legionario1', 1, 'vastago', 'Legionario I — Vástago', 'Derrota al Vástago'),
    { type: 'channel', poi: 'f3', r: 320, time: 8, checkpoint: true, text: 'Reactiva el faro 3', say: 'f3' },
    ...m08Wave(3, [{ enemy: 'superHidra', count: 1 }, { enemy: 'arpon', count: 2 }, { enemy: 'cardo', count: 2 }, { enemy: 'strainMega', count: 4 }, { enemy: 'strain', count: 8 }]),
    ...m08Legion('legionario1', 2, 'vastagos', 'Vástagos', 'Derrota a los dos Vástagos'),
    { type: 'channel', poi: 'f4', r: 320, time: 8, checkpoint: true, text: 'Reactiva el faro 4', say: 'f4' },
    ...m08Wave(4, [{ enemy: 'superHidra', count: 1 }, { enemy: 'cirial', count: 2 }, { enemy: 'arpon', count: 3 }, { enemy: 'hidra', count: 1 }, { enemy: 'strainMega', count: 6 }, { enemy: 'strain', count: 8 }]),
    ...m08Legion('legionario2', 1, 'replica', 'Legionario II — Réplica', 'Derrota a la Réplica'),
    { type: 'dialogue', id: 'outro', final: true },
  ],
  secondary: [
    { id: 'plano', text: 'Recupera el fragmento de plano (Bastión) de los restos', credits: 300,
      step: { type: 'collect', item: 'planoBastion', count: 1, hidden: true, weak: true, guide: false,
        spawn: [{ x: 10200, y: 9800 }] } },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'La energía que alimenta la Tierra pasa por cuatro faros de este sector. Los han apagado. Hay que reactivarlos.'],
      ['okafor', 'Cada faro tarda ocho segundos en arrancar, y el arranque se nota: atrae a lo que quede cerca. Tienes que quedarte dentro de su radio.'],
      ['sistema', 'Nuevos patrones: Arpón (rápido, con rayo guía y atracción) y Cirial (explosivo, se reproduce por esporas). Rompe la línea de visión del Arpón o salta cuando el rayo se ponga rojo.'],
      ['ofelia', 'Los Ciriales se detienen para soltar cuatro o cinco crías, y las crías crecen y hacen lo mismo. Destruya al mayor antes de que siembre, y no lo haga de cerca.'],
    ],
    f1: [['halcon', 'Faro 1 en rango. Inicia el arranque.']],
    f2: [['halcon', 'Faro 2: mucho tráfico en la zona.']],
    f3: [['halcon', 'Faro 3. Cuidado con los Arpones, no te quedes en línea recta.']],
    f4: [['halcon', 'Faro 4, el último.']],
    vastago: [
      ['ofelia', 'Una firma humana entre los restos... Es un Vástago. Ha venido a por el faro, o a por usted.'],
    ],
    vastagos: [
      ['halcon', '¡Dos contactos, vienen juntos!'],
      ['ofelia', 'Dos Vástagos. No deje que lo encierren: vaya a por uno y cambie de rumbo sin parar.'],
    ],
    replica: [
      ['sistema', 'Contacto nuevo: nave de casco humano. Idéntica a tu nave más avanzada.'],
      ['okafor', 'No es un Vástago. Copia lo mejor que tenemos, y piensa: esquiva, se retira a recuperar el escudo y ataca cuando lo ve débil.'],
      ['ofelia', 'Que no recupere el escudo, Capitán. Persígala cuando huya.'],
    ],
    outro: [
      ['ofelia', 'Red restablecida. La Tierra tiene energía de nuevo.'],
      ['okafor', 'Hay algo más: los faros han detectado una nave grande acercándose. No es de ellos, y su firma es... bella.'],
    ],
  },
};
