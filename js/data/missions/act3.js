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
    { type: 'wait', time: 7, text: 'Asil combate a tu lado unos segundos: ondas que arrasan en área, varios rayos a la vez y un domo que te protege' },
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
      ['desconocido', 'Mi nave puede combatir a tu lado. Llámame con la tecla C: acudiré, pero solo unos segundos.'],
      ['desconocido', 'Después necesitaré noventa para reponerme. No me pidas más de lo que puedo dar.'],
    ],
    tutorial2: [
      ['ofelia', 'Pruébalo ahora, piloto. Pulsa C.'],
    ],
    outro: [
      ['desconocido', 'Mis ondas destruyen cuanto me rodea y mis rayos persiguen al resto: llámame cuando estés rodeado. Si tu casco cae a la mitad, levantaré un domo sobre ti. Una vez por llamada.'],
      ['ofelia', 'Con Asil de nuestra parte, cambia el rumbo de la guerra. Descansa: mañana vamos a por hielo para el Módulo Kinsa.'],
    ],
  },
};

// ---------------------------------------------------------------- Misión 10 — Hielo para el Módulo Kinsa
// Hay que romper asteroides helados (HP 60; sueltan de 1 a 3 cubos), cada cubo ralentiza un 3 % (máx. 10 a la vez) y se
// entregan en el colector de la base. Nivel muy difícil: guarniciones en los tres campos y oleadas sin fin, más duras a
// partir de los 10 cubos. Con los 20 llega un asalto final de 4 oleadas, durante el que aún se puede cumplir el secundario (30).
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
    { kind: 'repair',  x: 2600, y: 7400, value: 40 },
    { kind: 'repair',  x: 5000, y: 4600, value: 40 },
    { kind: 'credits', x: 8800, y: 8600, value: 160 },
  ],
};

// Oleadas sin fin durante la recogida.
G.data.waveSets.m10 = {
  firstDelay: 12, loop: true, quiet: true, maxAlive: 55,
  waves: [
    { groups: [{ type: 'strain', count: 26 }, { type: 'espina', count: 8, delay: 3 }, { type: 'cardo', count: 3, delay: 5 }], timeout: 20, clearAt: 8, after: 4 },
    { groups: [{ type: 'sembrador', count: 3 }, { type: 'arpon', count: 3, delay: 3 }, { type: 'strain', count: 24, delay: 5 }], timeout: 22, clearAt: 8, after: 4 },
    { groups: [{ type: 'hidra', count: 3 }, { type: 'marcador', count: 2, delay: 2 }, { type: 'strainMega', count: 10, delay: 5 }], timeout: 22, clearAt: 5, after: 4 },
    { groups: [{ type: 'cirial', count: 3 }, { type: 'egida', count: 2, delay: 2 }, { type: 'strain', count: 26, delay: 4 }, { type: 'espina', count: 6, delay: 7 }], timeout: 24, clearAt: 8, after: 4 },
  ],
};
// Desde los 10 cubos.
G.data.waveSets.m10b = {
  firstDelay: 5, loop: true, quiet: true, maxAlive: 75,
  waves: [
    { groups: [{ type: 'superHidra', count: 1 }, { type: 'strain', count: 32, delay: 3 }, { type: 'arpon', count: 3, delay: 6 }], timeout: 20, clearAt: 10, after: 2.5 },
    { groups: [{ type: 'lumen', count: 4 }, { type: 'egida', count: 3, delay: 2 }, { type: 'strainMega', count: 14, delay: 4 }, { type: 'cardo', count: 6, delay: 6 }, { type: 'macroAcechador', count: 1, delay: 9 }], timeout: 20, clearAt: 8, after: 2.5 },
    { groups: [{ type: 'sembrador', count: 3 }, { type: 'vortice', count: 3, delay: 2 }, { type: 'strain', count: 34, delay: 4 }, { type: 'espina', count: 10, delay: 7 }], timeout: 20, clearAt: 10, after: 2.5 },
    { groups: [{ type: 'cirial', count: 4 }, { type: 'hidra', count: 4, delay: 3 }, { type: 'arpon', count: 4, delay: 5 }, { type: 'strain', count: 24, delay: 7 }], timeout: 22, clearAt: 8, after: 2.5 },
  ],
};
// Asalto final; lo cierra una Réplica.
G.data.waveSets.m10final = {
  firstDelay: 6, maxAlive: 75,
  waves: [
    { groups: [{ type: 'strain', count: 46 }, { type: 'espina', count: 14, delay: 3 }, { type: 'arpon', count: 4, delay: 6 }, { type: 'strainMega', count: 8, delay: 8 }], timeout: 32, clearAt: 6, after: 3 },
    { groups: [{ type: 'superHidra', count: 2 }, { type: 'egida', count: 3, delay: 3 }, { type: 'cardo', count: 8, delay: 5 }, { type: 'strain', count: 30, delay: 8 }, { type: 'macroAcechador', count: 2, delay: 12 }], timeout: 50, clearAt: 6, after: 3 },
    { groups: [{ type: 'matrizArtillera', count: 2 }, { type: 'cirial', count: 4, delay: 4 }, { type: 'lumen', count: 4, delay: 7 }, { type: 'strain', count: 34, delay: 10 }], timeout: 60, clearAt: 8, after: 4 },
    { groups: [{ type: 'superHidra', count: 2 }, { type: 'hidra', count: 4, delay: 3 }, { type: 'strainMega', count: 16, delay: 5 }, { type: 'arpon', count: 5, delay: 8 }, { type: 'strain', count: 40, delay: 10 },
      { type: 'legionario2', count: 1, last: true, say: 'replica' }], timeout: 70 },
  ],
};

// Guarnición de un campo de hielo: dormida hasta que el jugador se acerca. Grupos: [enemigo, cantidad, distancia al campo].
const m10Guard = (poi, groups) => groups.map(([enemy, count, dist]) => ({ type: 'spawn', enemy, count, at: { poi }, dist, spread: 60 + count * 14, dormant: true, wake: 1000, tag: 'guardia' }));

G.data.missionDefs.m10 = {
  map: 'm10',
  megaStrain: 0.18,
  steps: [
    ...m10Guard('campo1', [['sembrador', 3, 350], ['arpon', 3, 450], ['espina', 8, 400], ['strainMega', 6, 300]]),
    ...m10Guard('campo2', [['sembrador', 3, 350], ['superHidra', 1, 300], ['lumen', 3, 450], ['cirial', 3, 500], ['egida', 2, 300]]),
    ...m10Guard('campo3', [['matrizArtillera', 1, 300], ['hidra', 4, 450], ['espina', 10, 450], ['cardo', 5, 500], ['sembrador', 2, 350]]),
    { type: 'waves', waveSet: 'm10', say: 'intro' },
    { type: 'deliver', item: 'hielo', count: 10, poi: 'colector', text: 'Rompe asteroides helados y entrega 10 cubos en el colector' },
    { type: 'waves', waveSet: 'm10b', say: 'mitad', checkpoint: true },
    { type: 'deliver', item: 'hielo', count: 20, poi: 'colector', text: 'Rompe asteroides helados y entrega 20 cubos en el colector' },
    { type: 'surviveWaves', waveSet: 'm10final', say: 'enough', checkpoint: true, text: 'Resiste el asalto final (secundario: entrega hasta 30 cubos)' },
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
      ['ofelia', 'Hay guarniciones en los tres campos y no dejarán de llegar refuerzos. Haga viajes cortos: cargado de hielo será un blanco lento.'],
      ['desconocido', 'Puedo ayudarte unos segundos si me llamas (C). Pero cuida de las minas: mi luz las hace estallar.'],
    ],
    mitad: [
      ['okafor', 'Diez cubos: vamos por la mitad.'],
      ['sistema', 'Aviso: las firmas hostiles aumentan. Superhidras en camino.'],
    ],
    enough: [
      ['okafor', 'Veinte cubos entregados: con eso ya hay agua para un mes. Treinta serían un lujo.'],
      ['ofelia', 'Olvídese del lujo si no puede: vienen todos a la vez. ¡Aguante el asalto!'],
    ],
    replica: [
      ['sistema', 'Contacto: Réplica.'],
      ['ofelia', 'Han mandado a la mejor. Derríbela, Capitán, y vuelva a casa.'],
    ],
    outro: [
      ['ofelia', 'Misión cumplida. El Módulo Kinsa tiene agua... y un amigo que no esperábamos.'],
    ],
  },
};
