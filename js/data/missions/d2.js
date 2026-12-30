// D2 — Ecos (DISENO.md 6, misión de descanso del Acto II). Patrulla tranquila por un campo de restos de la guerra.
// Se captan transmisiones que no son humanas y que anticipan la llegada de Asil. Combate mínimo.
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};

G.data.maps.d2 = {
  w: 9000, h: 9000, seed: 808,
  start: { x: 900, y: 8000 },
  radar: true,
  asteroids: { count: 220, clusters: 8, minR: 14, maxR: 70 },
  pois: [
    { id: 'e1', kind: 'ruin',   label: 'Casco de un crucero',    x: 2600, y: 6200 },
    { id: 'e2', kind: 'wreck',  label: 'Restos de un carguero',  x: 4800, y: 4400 },
    { id: 'e3', kind: 'ruin',   label: 'Estación abandonada',    x: 6800, y: 5800 },
    { id: 'e4', kind: 'beacon', label: 'Fuente de la señal',     x: 7600, y: 2000 },
    { id: 'salto', kind: 'jump', label: 'Punto de salto',        x: 1200, y: 8300 },
  ],
  pickups: [
    { kind: 'repair',  x: 3600, y: 5200, value: 40 },
    { kind: 'repair',  x: 5800, y: 5000, value: 40 },
    { kind: 'credits', x: 2000, y: 7000, value: 60 },
    { kind: 'credits', x: 5200, y: 3000, value: 90 },
    { kind: 'credits', x: 7000, y: 3600, value: 110 },
  ],
};

G.data.missionDefs.d2 = {
  map: 'd2',
  steps: [
    // Un par de guardias dormidos y nada más: es una misión tranquila.
    { type: 'spawn', enemy: 'strain', count: 3, at: { poi: 'e3' }, dist: 380, dormant: true, wake: 700, tag: 'guardia' },
    { type: 'spawn', enemy: 'espina', at: { poi: 'e4' }, dist: 380, dormant: true, wake: 700, tag: 'guardia' },
    { type: 'reachArea', poi: 'e1', r: 350, say: 'intro' },
    { type: 'dialogue', id: 'eco1' },
    { type: 'reachArea', poi: 'e2', r: 350 },
    { type: 'dialogue', id: 'eco2' },
    { type: 'reachArea', poi: 'e3', r: 350 },
    { type: 'dialogue', id: 'eco3' },
    { type: 'reachArea', poi: 'e4', r: 350 },
    { type: 'dialogue', id: 'eco4', final: true },
    { type: 'reachArea', poi: 'salto', r: 250, text: 'Vuelve al punto de salto' },
    { type: 'dialogue', id: 'outro', final: true },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'Nada de contactos esta vez, piloto. Recorre estos restos y dime qué ves. Me interesa más lo que oigas que lo que dispares.'],
    ],
    eco1: [
      ['sistema', 'Aviso: señal en banda ancha. Origen: no determinado. Patrón: repetitivo.'],
      ['okafor', 'No es un código nuestro. Parece una frecuencia... ¿musical?'],
    ],
    eco2: [
      ['desconocido', '···  hijos de la luz  ···  han despertado a los que duermen  ···'],
      ['ofelia', 'Esto no es un Incursor. Los Incursores no hablan.'],
    ],
    eco3: [
      ['desconocido', '···  vamos  ···  resistid  ···  nuestra nave sigue el rastro  ···'],
      ['okafor', 'Se acerca algo. Algo grande, y no es de ellos... creo.'],
    ],
    eco4: [
      ['desconocido', '···  dos lunas  ···  una puerta que se abre  ···  esperad  ···'],
      ['ofelia', 'Ha cesado. Quien sea, está de camino. Vuelve a casa, piloto.'],
    ],
    outro: [
      ['okafor', 'He grabado las transmisiones. Tienen la misma estructura que el lenguaje Axion, pero invertido. Como si alguien lo hubiera escrito antes que nosotros.'],
      ['ofelia', 'Descanso concedido. Mañana, el Módulo Kinsa necesitará a todos sus pilotos.'],
    ],
  },
};
