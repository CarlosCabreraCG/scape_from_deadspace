// Misión 6 — Contra el reloj (DISENO.md 6, Acto II). Un Leviatán acumula energía para disparar contra la base.
// Hay que recorrer ~9000 px esquivando enemigos y campos de minas, y destruir el Leviatán a disparos y misiles:
// su núcleo solo es vulnerable mientras lo tiene abierto (ventanas de 4 s cada 12 s).
// La cuenta atrás (5:00) es su barra de energía.
// Durante toda la misión llegan oleadas sin pausa contra el jugador (waveSet m06). Liza y Marco lo acompañan con mucha
// vida; los enemigos no los toman como objetivo (oleadas sin `targetAlly`).
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};
G.data.waveSets = G.data.waveSets || {};

G.data.maps.m06 = {
  w: 12000, h: 6000, seed: 1606,
  start: { x: 1200, y: 3000 },
  radar: true,
  asteroids: { count: 240, clusters: 8, minR: 16, maxR: 80 },
  pois: [
    { id: 'leviatan', kind: 'bio', label: 'Leviatán', x: 10600, y: 3000, discovered: true },
  ],
  pickups: [
    { kind: 'repair',  x: 3600, y: 3300, value: 40 },
    { kind: 'repair',  x: 6600, y: 2700, value: 40 },
    { kind: 'repair',  x: 8900, y: 3400, value: 40 },
    { kind: 'credits', x: 4800, y: 2000, value: 100 },
    { kind: 'credits', x: 7600, y: 4200, value: 140 },
  ],
};

// Oleadas continuas: se repiten hasta que cae el Leviatán; maxAlive evita que se acumulen sin límite.
const m06Wave = (groups, timeout = 10) => ({ groups, timeout, clearAt: 5, after: 0.5 });
G.data.waveSets.m06 = {
  firstDelay: 8, loop: true, quiet: true, maxAlive: 45,
  waves: [
    m06Wave([{ type: 'strain', count: 10 }, { type: 'espina', count: 2, delay: 3 }]),
    m06Wave([{ type: 'strain', count: 8 }, { type: 'cardo', count: 2, delay: 3 }]),
    m06Wave([{ type: 'espina', count: 4 }, { type: 'strain', count: 10, delay: 3 }]),
    m06Wave([{ type: 'vortice', count: 1 }, { type: 'strain', count: 10, delay: 3 }]),
    m06Wave([{ type: 'marcador', count: 1 }, { type: 'strain', count: 14, delay: 2 }]),
    m06Wave([{ type: 'cardo', count: 2 }, { type: 'espina', count: 3, delay: 2 }, { type: 'strain', count: 10, delay: 4 }]),
  ],
};

// Compañeros: orbitan alrededor del jugador y disparan (aliados tipo `escort` sin `guard`).
G.data.m06Escorts = [
  { id: 'liza',  kind: 'escort', label: 'Liza Coleman', color: '#ff9fd0', hp: 8000, orbit: 0 },
  { id: 'marco', kind: 'escort', label: 'Marco Rosso',  color: '#ffb36b', hp: 8000, orbit: Math.PI },
];

G.data.missionDefs.m06 = {
  map: 'm06',
  steps: [
    // Campos de minas permanentes a lo largo de la ruta y guardias dormidos.
    { type: 'mineField', at: { x: 3200, y: 2300 }, r: 650, count: 16, avoid: [{ x: 1200, y: 3000 }], avoidR: 800 },
    { type: 'mineField', at: { x: 5400, y: 3800 }, r: 750, count: 20 },
    { type: 'mineField', at: { x: 7500, y: 2300 }, r: 750, count: 22 },
    { type: 'mineField', at: { x: 9100, y: 3400 }, r: 650, count: 16 },
    { type: 'spawn', enemy: 'strain', count: 6, at: { x: 2800, y: 3500 }, dormant: true, wake: 800, tag: 'guardia' },
    { type: 'spawn', enemy: 'espina', count: 3, at: { x: 4400, y: 2400 }, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'spawn', enemy: 'cardo', count: 2, at: { x: 6200, y: 3000 }, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'spawn', enemy: 'marcador', at: { x: 7000, y: 3600 }, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'spawn', enemy: 'strain', count: 8, at: { x: 8200, y: 2800 }, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'spawn', enemy: 'sembrador', at: { x: 9000, y: 2400 }, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'spawn', enemy: 'leviatan', at: { poi: 'leviatan' }, tag: 'leviatan', bossOpts: { passive: true, orbit: null, keep: 700 }, say: 'intro', checkpoint: true },
    // Después del punto de control, para que compañeros y oleadas vuelvan también al reintentar.
    { type: 'call', fn: (g) => { for (const c of G.data.m06Escorts) g.addAlly(Object.assign({}, c, { x: g.player.x + Math.cos(c.orbit) * 200, y: g.player.y + Math.sin(c.orbit) * 200 })); } },
    { type: 'waves', waveSet: 'm06' },
    { type: 'boss', tag: 'leviatan', name: 'Leviatán', time: 300, text: 'Destruye el Leviatán antes de que dispare',
      failText: 'El Leviatán ha disparado contra la base' },
    { type: 'dialogue', id: 'outro', final: true },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'Piloto, el Leviatán ha empezado a cargar energía. Calculamos cinco minutos antes de que dispare contra el Módulo Kinsa.'],
      ['liza', 'Marco y yo vamos con usted, Capitán. Vienen a por su nave: usted avance, nosotros disparamos.'],
      ['okafor', 'Las rocas que rodean su núcleo detienen los cañones, pero no los misiles. Rompe alguna para abrirte un flanco.'],
      ['okafor', 'El núcleo solo se abre cuatro segundos de cada doce. Cada placa que destruyas hará que encaje más daño.'],
      ['ofelia', 'No dejarán de llegar criaturas mientras esa cosa viva: no te entretengas con ellas. Y esquiva las minas: no son nuestras.'],
    ],
    outro: [
      ['sistema', 'Núcleo del Leviatán destruido. Descarga de energía cancelada.'],
      ['ofelia', 'Lo has conseguido. El Módulo Kinsa sigue en pie... pero esa cosa es solo una de muchas.'],
    ],
  },
};
