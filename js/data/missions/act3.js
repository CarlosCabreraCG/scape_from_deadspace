// Acto III (parte 2) — D3 "El emisario" y 10 "Hielo para el Módulo Kinsa" (DISENO.md 6). Las misiones 9 y 11 están en m09.js y m11.js.
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};
G.data.waveSets = G.data.waveSets || {};

// ---------------------------------------------------------------- D3 — El emisario
// Escena de diálogo en la base: Asil explica la guerra de su pueblo y se desbloquea su invocación (C) con un tutorial.
G.data.maps.d3 = {
  w: 5000, h: 5000, seed: 303,
  start: { x: 2500, y: 3400 },
  radar: false,
  asteroids: { count: 40, clusters: 3, minR: 14, maxR: 50 },
  pois: [{ id: 'base', kind: 'station', label: 'Módulo Kinsa: hangar de visitantes', x: 2500, y: 2500, discovered: true }],
  pickups: [],
};

G.data.missionDefs.d3 = {
  map: 'd3',
  steps: [
    { type: 'dialogue', id: 'intro', scene: true },
    { type: 'dialogue', id: 'guerra', scene: true },
    { type: 'asilMode', mode: 'normal', unlock: true },
    { type: 'dialogue', id: 'tutorial', scene: true },
    { type: 'asilCall', say: 'tutorial2' },
    { type: 'wait', time: 7, text: 'Asil combate a tu lado: dispara una lanza de luz que perfora, te protege con un domo y atrae a parte de los enemigos' },
    { type: 'dialogue', id: 'outro', final: true },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'Piloto, quiero que oiga esto en persona. Asil, adelante.'],
      ['desconocido', 'Gracias, comandante. Piloto: vi cómo luchabas contra los gemelos. No esperaba tanto de los hijos de la luz.'],
    ],
    guerra: [
      ['desconocido', 'Mi pueblo lleva mil ciclos en guerra con los Incursores del Espacio Oscuro. Yo soy su emisario: me enviaron a buscar aliados.'],
      ['ofelia', 'Los Incursores vinieron de ahí. Del otro lado de una puerta. ¿Es eso cierto?'],
      ['desconocido', 'Cierto. Y la puerta sigue abierta. Si la cerramos, esta guerra termina. Para eso necesito tu ayuda, piloto.'],
    ],
    tutorial: [
      ['desconocido', 'Mi nave puede combatir a tu lado. Llámame con la tecla C: acudiré durante cuarenta segundos.'],
      ['desconocido', 'Después necesitaré noventa para reponerme. No me pidas más de lo que puedo dar.'],
    ],
    tutorial2: [
      ['ofelia', 'Pruébalo ahora, piloto. Pulsa C.'],
    ],
    outro: [
      ['desconocido', 'Mi lanza de luz atraviesa a cuantos se pongan en la línea. Si tu casco cae a la mitad, levantaré un domo sobre ti. Una vez por llamada.'],
      ['ofelia', 'Con Asil de nuestra parte, cambia el rumbo de la guerra. Descansa: mañana vamos a por hielo para el Módulo Kinsa.'],
    ],
  },
};

// ---------------------------------------------------------------- Misión 10 — Hielo para el Módulo Kinsa
// Hay que romper asteroides helados (HP 60; sueltan de 1 a 3 cubos), cada cubo ralentiza un 3 % (máx. 10 a la vez) y se
// entregan en el colector de la base. Los Sembradores minan los campos de hielo. Decisión: tras los 20 cubos, la misión
// espera 45 s más por si se quiere cumplir el objetivo secundario (entregar 30 en total).
G.data.maps.m10 = {
  w: 11000, h: 11000, seed: 1010,
  start: { x: 1500, y: 9700 },
  radar: true,
  asteroids: { count: 420, clusters: 12, minR: 22, maxR: 100, iceFrac: 0.3 },
  pois: [
    { id: 'colector', kind: 'station', label: 'Colector del Módulo Kinsa', x: 1800, y: 9200, discovered: true },
    { id: 'campo1', kind: 'bio', label: 'Campo de hielo', x: 5200, y: 7600 },
    { id: 'campo2', kind: 'bio', label: 'Campo de hielo', x: 7800, y: 4800 },
    { id: 'campo3', kind: 'bio', label: 'Campo de hielo', x: 4000, y: 3600 },
  ],
  pickups: [
    { kind: 'repair',  x: 3600, y: 8400, value: 40 },
    { kind: 'repair',  x: 6200, y: 6000, value: 40 },
    { kind: 'credits', x: 8800, y: 8600, value: 160 },
  ],
};

G.data.waveSets.m10 = {
  firstDelay: 40,
  waves: [
    { groups: [{ type: 'strain', count: 10 }, { type: 'espina', count: 2, delay: 3 }], timeout: 35, after: 25 },
    { groups: [{ type: 'sembrador', count: 1 }, { type: 'strain', count: 10, delay: 3 }], timeout: 40, after: 25 },
    { groups: [{ type: 'cardo', count: 2 }, { type: 'marcador', count: 1, delay: 2 }, { type: 'strain', count: 10, delay: 4 }], timeout: 40, after: 25 },
    { groups: [{ type: 'hidra', count: 1 }, { type: 'espina', count: 3, delay: 2 }, { type: 'strain', count: 12, delay: 4 }], timeout: 40, after: 25 },
    { groups: [{ type: 'sembrador', count: 2 }, { type: 'vortice', count: 1, delay: 3 }, { type: 'strain', count: 14, delay: 5 }], timeout: 45, after: 25 },
  ],
};

G.data.missionDefs.m10 = {
  map: 'm10',
  steps: [
    { type: 'spawn', enemy: 'sembrador', count: 2, at: { poi: 'campo1' }, dist: 350, dormant: true, wake: 1000, tag: 'guardia' },
    { type: 'spawn', enemy: 'sembrador', count: 2, at: { poi: 'campo2' }, dist: 350, dormant: true, wake: 1000, tag: 'guardia' },
    { type: 'spawn', enemy: 'sembrador', at: { poi: 'campo3' }, dist: 350, dormant: true, wake: 1000, tag: 'guardia' },
    { type: 'spawn', enemy: 'espina', count: 3, at: { poi: 'campo3' }, dist: 450, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'waves', waveSet: 'm10', say: 'intro' },
    { type: 'deliver', item: 'hielo', count: 20, poi: 'colector', text: 'Rompe asteroides helados y entrega 20 cubos en el colector' },
    { type: 'waves', waveSet: null, say: 'enough' },
    { type: 'wait', time: 45, text: 'Cubos suficientes. Si quieres el secundario, sigue entregando hasta 30' },
    { type: 'dialogue', id: 'outro', final: true },
  ],
  secondary: [
    { id: 'treinta', text: 'Entrega 30 cubos de hielo en total', credits: 600,
      step: { type: 'deliver', item: 'hielo', count: 30, poi: 'colector', text: 'Entrega 30 cubos' } },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'El Módulo Kinsa necesita agua para sus reactores y los convoyes no llegan. El cinturón de hielo está cerca.'],
      ['okafor', 'Dispara a los asteroides helados: se rompen y sueltan cubos. Cada cubo que cargues te ralentiza un tres por ciento, hasta diez a la vez.'],
      ['sistema', 'Aviso: firmas de Sembradores en los campos de hielo. Minas en la zona.'],
      ['desconocido', 'Puedo ayudarte si me llamas (C). Pero cuida de las minas: mi luz las hace estallar.'],
    ],
    enough: [
      ['okafor', 'Veinte cubos entregados: con eso ya hay agua para un mes. Si te sobra tiempo, treinta serían un lujo.'],
    ],
    outro: [
      ['ofelia', 'Misión cumplida. El Módulo Kinsa tiene agua... y un amigo que no esperábamos.'],
    ],
  },
};
