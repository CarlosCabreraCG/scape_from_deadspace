// Misión 3 — Escolta del Obregon (Acto I). La comandante Ofelia manda a Lendin a escoltar la evacuación de las estaciones: debe
// adentrarse en la zona, unirse al transporte Obregon y acompañarlo por 3 estaciones hasta completar la evacuación y su viaje de regreso, defendiéndolo de oleadas.
// Ritmo (docs/ai/niveles.md): sin enemigos mientras suenan los diálogos; las oleadas solo atacan en los tramos entre estaciones.
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};
G.data.waveSets = G.data.waveSets || {};

G.data.maps.obregon = {
  w: 12000, h: 12000, seed: 404,
  start: { x: 11400, y: 10900 },   // lejos del Obregon: la introducción de Ofelia suena entera durante el vuelo
  radar: true,
  wildEnemies: false,   // solo las oleadas del guion: así los diálogos de cada parada suenan sin hostiles encima
  asteroids: { count: 420, clusters: 12, minR: 16, maxR: 80 },
  // Ruta del Obregon (fija): zona de encuentro -> estaciones Alfa, Beta y Gamma -> viaje de regreso. Cada tramo mide ~3000-4000 px.
  pois: [
    { id: 'obregon', kind: 'beacon',  label: 'Transporte Obregon', x: 3000, y: 9500,  discovered: true },
    { id: 'estA',    kind: 'station', label: 'Estación Alfa',      x: 5600, y: 7000,  discovered: true },
    { id: 'estB',    kind: 'station', label: 'Estación Beta',      x: 8600, y: 5000,  discovered: true },
    { id: 'estC',    kind: 'station', label: 'Estación Gamma',     x: 6500, y: 2800,  discovered: true },
  ],
  pickups: [
    { kind: 'repair',  x: 2200, y: 10000, value: 30 },
    { kind: 'credits', x: 4200, y: 8400,  value: 80 },
    { kind: 'repair',  x: 7000, y: 6100,  value: 40 },
    { kind: 'credits', x: 7600, y: 3900,  value: 80 },
    { kind: 'repair',  x: 8200, y: 2000,  value: 40 },
    { kind: 'credits', x: 9200, y: 2100,  value: 100 },
  ],
};

// Oleadas de cada tramo: ataques continuos. Cada oleada pasa a la siguiente a los pocos segundos aunque queden hostiles (`clearAt`),
// así que el jugador casi nunca ve la pantalla vacía hasta llegar a la estación. Parte de los enemigos va a por el Obregon.
const m03Wave = (groups, timeout = 10, clearAt = 4) => ({ groups, timeout, clearAt, after: 0.5 });
G.data.waveSets.m03a = {
  firstDelay: 1,
  waves: [
    m03Wave([{ type: 'strain', count: 10 }, { type: 'strain', count: 8, delay: 4 }]),
    m03Wave([{ type: 'espina', count: 4 }, { type: 'strain', count: 12, delay: 3 }]),
    m03Wave([{ type: 'strain', count: 12 }, { type: 'parasito', count: 5, delay: 3 }]),
    m03Wave([{ type: 'espina', count: 5 }, { type: 'strain', count: 12, delay: 2 }, { type: 'strain', count: 8, delay: 6 }]),
    m03Wave([{ type: 'strain', count: 16 }, { type: 'espina', count: 4, delay: 4 }]),
    m03Wave([{ type: 'strain', count: 14 }, { type: 'parasito', count: 5, delay: 2 }, { type: 'espina', count: 5, delay: 6 }]),
    m03Wave([{ type: 'strain', count: 18 }, { type: 'espina', count: 6, delay: 3 }]),
  ],
};
G.data.waveSets.m03b = {
  firstDelay: 1,
  waves: [
    m03Wave([{ type: 'lumen', count: 1 }, { type: 'strain', count: 12, delay: 2 }]),
    m03Wave([{ type: 'strain', count: 12 }, { type: 'parasito', count: 5, delay: 2 }, { type: 'cardo', count: 3, delay: 5 }]),
    m03Wave([{ type: 'lumen', count: 2 }, { type: 'espina', count: 5, delay: 2 }, { type: 'strain', count: 10, delay: 5 }]),
    m03Wave([{ type: 'strain', count: 18 }, { type: 'parasito', count: 5, delay: 3 }, { type: 'cardo', count: 3, delay: 6 }]),
    m03Wave([{ type: 'lumen', count: 2 }, { type: 'strain', count: 16, delay: 2 }, { type: 'espina', count: 4, delay: 6 }]),
    m03Wave([{ type: 'cardo', count: 4 }, { type: 'strain', count: 16, delay: 3 }, { type: 'parasito', count: 6, delay: 5 }]),
    m03Wave([{ type: 'lumen', count: 2 }, { type: 'strain', count: 18 }, { type: 'espina', count: 6, delay: 4 }]),
  ],
};
G.data.waveSets.m03c = {
  firstDelay: 1,
  waves: [
    m03Wave([{ type: 'lumen', count: 2 }, { type: 'strain', count: 14, delay: 2 }]),
    m03Wave([{ type: 'espina', count: 6 }, { type: 'parasito', count: 6, delay: 3 }, { type: 'cardo', count: 4, delay: 5 }]),
    m03Wave([{ type: 'strain', count: 20 }, { type: 'lumen', count: 2, delay: 3 }]),
    m03Wave([{ type: 'strain', count: 18 }, { type: 'espina', count: 6, delay: 3 }, { type: 'cardo', count: 3, delay: 6 }]),
    m03Wave([{ type: 'lumen', count: 3 }, { type: 'strain', count: 16, delay: 2 }, { type: 'parasito', count: 6, delay: 5 }]),
    m03Wave([{ type: 'strain', count: 22 }, { type: 'espina', count: 6, delay: 4 }, { type: 'cardo', count: 4, delay: 7 }]),
    m03Wave([{ type: 'lumen', count: 3 }, { type: 'strain', count: 20 }, { type: 'espina', count: 6, delay: 5 }]),
  ],
};
G.data.waveSets.m03d = {
  firstDelay: 2,
  waves: [
    m03Wave([{ type: 'strain', count: 14 }, { type: 'espina', count: 4, delay: 3 }]),
    m03Wave([{ type: 'lumen', count: 2 }, { type: 'strain', count: 14, delay: 2 }, { type: 'cardo', count: 3, delay: 5 }]),
    m03Wave([{ type: 'espina', count: 6 }, { type: 'parasito', count: 6, delay: 2 }, { type: 'strain', count: 14, delay: 5 }]),
    m03Wave([{ type: 'strain', count: 22 }, { type: 'lumen', count: 3, delay: 3 }, { type: 'espina', count: 5, delay: 6 }]),
    m03Wave([{ type: 'cardo', count: 5 }, { type: 'strain', count: 20, delay: 2 }, { type: 'parasito', count: 6, delay: 5 }]),
    m03Wave([{ type: 'lumen', count: 3 }, { type: 'strain', count: 24 }, { type: 'espina', count: 6, delay: 4 }]),
    m03Wave([{ type: 'strain', count: 26 }, { type: 'cardo', count: 5, delay: 4 }, { type: 'lumen', count: 3, delay: 6 }]),
    m03Wave([{ type: 'strain', count: 26 }, { type: 'espina', count: 8, delay: 3 }, { type: 'cardo', count: 5, delay: 7 }]),
  ],
};

// Cazas de escolta que protegen al Obregon (aliados tipo `escort`; reciben daño y pueden morir).
G.data.m03Escorts = [
  { id: 'giovanni', kind: 'escort', label: 'Giovanni Rocha', color: '#ffc46b', hp: 480, orbit: 0 },
  { id: 'liza',     kind: 'escort', label: 'Liza Coleman',   color: '#ff9fd0', hp: 640, orbit: Math.PI },
];
G.data.m03AddEscorts = (g, list) => {
  const o = g.ally('obregon');
  if (!o) return;
  for (const c of list) if (!g.ally(c.id)) g.addAlly(Object.assign({ guard: 'obregon' }, c, { x: o.x + Math.cos(c.orbit) * 200, y: o.y + Math.sin(c.orbit) * 200 }));
};

// Transporte a escoltar (aliado de misión tipo carguero).
G.data.m03Obregon = { id: 'obregon', kind: 'freighter', label: 'Obregon', hp: 1800 };

G.data.missionDefs.m03 = {
  map: 'obregon',
  steps: [
    // 1) El Obregon espera en la zona: Ofelia explica la misión durante el vuelo hasta él (no hay enemigos en el camino).
    { type: 'call', fn: (g) => { if (!g.ally('obregon')) { const q = g.map.poi('obregon'); g.addAlly(Object.assign({}, G.data.m03Obregon, { x: q.x, y: q.y })); } } },
    { type: 'dialogue', id: 'intro', wait: false },
    { type: 'reachArea', poi: 'obregon', r: 700, label: 'transporte Obregon' },
    { type: 'call', fn: (g) => G.data.m03AddEscorts(g, G.data.m03Escorts) },
    { type: 'dialogue', id: 'meet', text: 'Contacto con el Obregon' },
    { type: 'dialogue', id: 'squad', text: 'Escolta asignada' },
    // 2) Escolta por tramos (punto de control al empezar cada uno). En cada estación: sin hostiles -> diálogo -> abordaje -> siguiente tramo.
    { type: 'escortRoute', checkpoint: true, ally: Object.assign({ poi: 'obregon' }, G.data.m03Obregon), speed: 95, leash: 850, allyFrac: 0.4, escorts: G.data.m03Escorts,
      legs: [{ to: 'estA', waveSet: 'm03a', say: 'stopA', hold: 14, boardText: 'Cubre el abordaje en la Estación Alfa' }] },
    { type: 'escortRoute', checkpoint: true, ally: Object.assign({ poi: 'estA' }, G.data.m03Obregon), speed: 95, leash: 850, allyFrac: 0.4, escorts: G.data.m03Escorts,
      legs: [{ to: 'estB', waveSet: 'm03b', say: 'stopB', hold: 14,
        events: [{ at: 0.4, say: 'ataque1', endSay: 'salvos1', hits: [{ target: 'liza', type: 'strain', n: 10 }, { target: 'giovanni', type: 'lumen', n: 2 }] }],
        boardText: 'Cubre el abordaje en la Estación Beta' }] },
    { type: 'escortRoute', checkpoint: true, ally: Object.assign({ poi: 'estB' }, G.data.m03Obregon), speed: 95, leash: 850, allyFrac: 0.4, escorts: G.data.m03Escorts,
      legs: [{ to: 'estC', waveSet: 'm03c', say: 'stopC', hold: 14,
        events: [{ at: 0.45, say: 'ataque2', hits: [{ target: 'liza', type: 'strain', n: 14 }, { target: 'giovanni', type: 'lumen', n: 2 }, { target: 'giovanni', type: 'cardo', n: 3 }] }], boardText: 'Cubre el abordaje en la Estación Gamma' }] },
    { type: 'escortRoute', checkpoint: true, ally: Object.assign({ poi: 'estC' }, G.data.m03Obregon), speed: 95, leash: 850, allyFrac: 0.4, escorts: G.data.m03Escorts,
      legs: [{ waveSet: 'm03d', final: true, startSay: 'ajuste',
        launch: { ready: 'Todo listo, activando motor de pulsos.', ack: 'Recibido.', engine: 'Activando motor.', pilot: 'Saliendo de la zona de hostiles.' }, goText: 'Protege al Obregon mientras prepara el viaje de regreso',
        // Tras la última evacuación no va a ningún punto: gira en curva hacia abajo, prepara motores y enciende el motor de pulsos.
        curve: { from: 'estB', heading: 90, radius: 800, slow: 900, tail: 8000, pulseTime: 4.5, pulseSpeed: 1100, preSpeed: 260 },
        // El ataque sobre los escoltas se intensifica al final.
        events: [
          { at: 0.25, say: 'ataque3', hits: [{ target: 'liza', type: 'strain', n: 16 }, { target: 'liza', type: 'espina', n: 4 }, { target: 'giovanni', type: 'lumen', n: 3 }, { target: 'giovanni', type: 'cardo', n: 3 }] },
          { at: 0.6, say: 'ataque4', endSay: 'salvos2', hits: [{ target: 'liza', type: 'strain', n: 22 }, { target: 'liza', type: 'espina', n: 6 }, { target: 'giovanni', type: 'lumen', n: 4 }, { target: 'giovanni', type: 'cardo', n: 4 }] },
        ], doneText: 'El Obregon parte con los evacuados' }] },
    { type: 'waves', waveSet: null },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'Piloto, las estaciones de este sector están siendo evacuadas. Todas reportan lo mismo: contactos hostiles cada vez más cerca.'],
      ['ofelia', 'El transporte Obregon recorrerá las estaciones recogiendo al personal. Va sin escolta y los hostiles ya lo detectaron.'],
      ['ofelia', 'Adéntrate en la zona, únete al Obregon y acompáñalo en la evacuación de las estaciones. Te lo marco en el HUD.'],
    ],
    meet: [
      ['obregon', 'Aquí el Obregon. Contacto visual con su nave, Capitán Lendin. Nos alegra verlo.'],
      ['obregon', 'Tenemos tres estaciones por evacuar. Vamos lentos: si se aleja demasiado nos detenemos y lo esperamos.'],
      ['piloto', 'Recibido, Obregon. Yo me encargo de los hostiles. Usted siga la ruta.'],
    ],
    squad: [
      ['obregon', 'Capitán, le asignaron dos cazas de escolta para el recorrido: Giovanni Rocha y Liza Coleman.'],
      ['giovanni', 'Giovanni Rocha, a sus órdenes. Me pego al casco del Obregon; usted marque los blancos.'],
      ['liza', 'Liza Coleman. Cubro el otro flanco. Si algo se acerca al transporte, lo tumbo.'],
      ['piloto', 'Bien. Formación cerrada: el Obregon es lo primero.'],
    ],
    ataque1: [
      ['liza', '¡Me vienen encima, una jauría entera! ¡Lendin, ayuda!'],
      ['giovanni', 'Y a mí me persiguen Lumen: esos haces cortan el casco. ¡Que alguien los distraiga!'],
    ],
    salvos1: [
      ['liza', 'Sigo entera. Gracias, Capitán.'],
      ['giovanni', 'Los Lumen están fuera. Sigo con ustedes.'],
    ],
    ataque2: [
      ['liza', 'Más contactos hacia mí. ¡Se están enfocando en los escoltas!'],
      ['giovanni', 'Lumen y Cardos otra vez sobre mí. ¡No aguanto mucho!'],
    ],
    ataque3: [
      ['ofelia', 'Lendin, los hostiles quieren romper la escolta antes del salto. Protege a tus alas.'],
      ['liza', '¡Son muchísimos! ¡Giovanni, pégate a mí!'],
    ],
    ataque4: [
      ['giovanni', '¡Lumen por todos lados! ¡Capitán, no me dejen solo!'],
      ['liza', '¡Es el último empujón! ¡Aguantemos hasta el salto!'],
    ],
    salvos2: [
      ['liza', 'Despejado… Estamos todos, Capitán.'],
      ['giovanni', 'Lo logramos. Que el Obregon salte ya.'],
    ],
    stopA: [
      ['obregon', 'Estación Alfa a la vista. Iniciamos el abordaje del personal.'],
      ['ofelia', 'Cubra el abordaje, piloto: con las naves en maniobra somos blancos fáciles.'],
    ],
    stopB: [
      ['obregon', 'Estación Beta: faltan cuarenta evacuados. Abordaje en curso.'],
      ['piloto', 'Perímetro despejado. Tómense su tiempo, Obregon.'],
    ],
    stopC: [
      ['obregon', 'Última estación. Con esto la bodega queda completa.'],
      ['ofelia', 'Con esto cerramos la evacuación. Lendin, que nada alcance al Obregon mientras se prepara para el regreso.'],
    ],
    ajuste: [
      ['obregon', 'Evacuados a bordo. Ajustando cálculos de ruta: virando hacia el corredor de regreso.'],
      ['obregon', 'Preparando motores para el camino de vuelta. Necesitamos unos instantes más, Capitán.'],
    ],
  },
};
