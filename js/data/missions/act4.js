// Acto IV — El Espacio Oscuro (DISENO.md 6): misiones 12 a 17. Visión limitada a ~700 px (`dark: true` en el mapa; el
// escaneo y la luz de los disparos abren huecos). Asil: invocable con C salvo donde el guion lo cambia (`asil: 'always'`
// en la 12 y la 17, `'locked'` en la 16).
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};
G.data.waveSets = G.data.waveSets || {};

const act4Map = (id, seed, w, h, start, extra) => {
  G.data.maps[id] = Object.assign({
    w, h, seed, start, radar: true, dark: true,
    asteroids: { count: 220, clusters: 8, minR: 16, maxR: 90 },
    pois: [], pickups: [
      { kind: 'repair', x: start.x + 1400, y: start.y - 1200, value: 60 },
      { kind: 'repair', x: start.x + 3200, y: start.y - 2600, value: 60 },
      { kind: 'credits', x: start.x + 2400, y: start.y - 1800, value: 250 },
    ],
  }, extra);
};

// ---------------------------------------------------------------- Supervivencia infinita (post-juego)
// Oleadas sin fin al nivel del progreso, con récord local de tiempo (Progress.recordSurvival). Disponible tras la misión 17.
G.data.campaign.push({ id: 'sv', label: 'SV', act: 0, kind: 'survival', level: 'progress', repeatable: true, requires: ['m17'],
  title: 'Supervivencia infinita', desc: 'Oleadas sin fin al nivel de tu progreso. Se guarda tu mejor tiempo. Sal desde la pausa (Esc) cuando quieras: te quedas con lo conseguido.',
  rewards: { credits: 0 } });
G.data.missionDefs.sv = {
  map: 'sideA', waveSet: 'arena',
  steps: [
    { type: 'waves', waveSet: 'arena' },
    { type: 'freeRoam', text: 'Supervivencia infinita: aguanta todo lo que puedas (Esc para salir)' },
  ],
  dialogues: {},
};

// ---------------------------------------------------------------- 12 — Emboscada
act4Map('m12', 1212, 12000, 12000, { x: 2000, y: 10000 });
G.data.waveSets.m12 = {
  firstDelay: 10,
  waves: [
    { groups: [{ type: 'strain', count: 10 }, { type: 'espina', count: 2, delay: 3 }], timeout: 40, after: 8 },
    { groups: [{ type: 'acechador', count: 2 }, { type: 'strain', count: 8, delay: 3 }], timeout: 40, after: 8 },
    { groups: [{ type: 'medula', count: 1 }, { type: 'espina', count: 4, delay: 2 }, { type: 'strain', count: 8, delay: 4 }], timeout: 40, after: 8 },
    { groups: [{ type: 'acechador', count: 3 }, { type: 'cardo', count: 2, delay: 3 }], timeout: 40, after: 8 },
    { groups: [{ type: 'medula', count: 2 }, { type: 'hidra', count: 1, delay: 2 }, { type: 'megaParasito', count: 2, delay: 3 }, { type: 'strain', count: 10, delay: 4 }], timeout: 45, after: 8 },
    { groups: [{ type: 'acechador', count: 3 }, { type: 'egida', count: 1, delay: 2 }, { type: 'espina', count: 4, delay: 3 }, { type: 'macroAcechador', count: 1, delay: 5 }], timeout: 45, after: 8 },
    { groups: [{ type: 'hidra', count: 2 }, { type: 'medula', count: 1, delay: 2 }, { type: 'acechador', count: 2, delay: 3 }, { type: 'strain', count: 12, delay: 4 }], timeout: 45, after: 8 },
    { groups: [{ type: 'hidra', count: 2 }, { type: 'vortice', count: 1, delay: 2 }, { type: 'medula', count: 2, delay: 3 }, { type: 'acechador', count: 4, delay: 4 }, { type: 'strain', count: 16, delay: 5 }, { type: 'megaParasito', count: 3, delay: 6 }, { type: 'macroAcechador', count: 1, delay: 8 }], timeout: 55, after: 5 },
  ],
};
G.data.missionDefs.m12 = {
  map: 'm12', asil: 'always',
  steps: [
    { type: 'dialogue', id: 'intro' },
    { type: 'surviveWaves', waveSet: 'm12', text: 'Sobrevive a la emboscada (8 oleadas)' },
    { type: 'dialogue', id: 'outro', final: true },
  ],
  dialogues: {
    intro: [
      ['asil', 'Hemos entrado en el Espacio Oscuro, piloto. Aquí no hay luz que no traigamos nosotros. Quédate cerca de mí.'],
      ['ofelia', 'Visibilidad mínima: sus sensores solo ven a setecientos metros. Escanea con F y dispara para ver.'],
      ['sistema', 'Aviso: Acechador (camuflado) y Médula (cura a los suyos) detectados. Es una emboscada.'],
      ['asil', 'Estaré a tu lado mientras dure. No hace falta llamarme.'],
    ],
    outro: [
      ['asil', 'Hemos resistido. Mi pueblo os regala una nave: la Aurora, nuestra mejor obra, hecha con vuestra tecnología.'],
      ['ofelia', 'Gracias, Asil. Lo vamos a necesitar: lo siguiente es una Progenitora.'],
    ],
  },
};

// ---------------------------------------------------------------- 13 — Progenitora Alfa
// Emboscadas sin fin durante los jefes del acto (13, 15 y las dos primeras fases de la 17).
G.data.waveSets.act4Boss = {
  firstDelay: 25, loop: true, quiet: true, maxAlive: 16,
  waves: [
    { groups: [{ type: 'megaParasito', count: 2 }, { type: 'parasito', count: 4, delay: 2 }], timeout: 25, after: 15 },
    { groups: [{ type: 'macroAcechador', count: 1 }], timeout: 30, after: 15 },
  ],
};
act4Map('m13', 1313, 16000, 16000, { x: 2000, y: 14000 }, { pois: [{ id: 'alfa', kind: 'bio', label: 'Progenitora Alfa', x: 11000, y: 6500, discovered: true }] });
G.data.missionDefs.m13 = {
  map: 'm13',
  steps: [
    { type: 'dialogue', id: 'intro' },
    { type: 'spawn', enemy: 'progenitoraAlfa', at: { poi: 'alfa' }, tag: 'alfa', checkpoint: true },
    { type: 'call', fn: (g) => { g.bossBar = { tag: 'alfa', name: 'Progenitora Alfa' }; } },
    { type: 'waves', waveSet: 'act4Boss' },
    { type: 'boss', tag: 'alfa', name: 'la Progenitora Alfa', text: 'Destruye los 4 úteros y después el corazón' },
    { type: 'dialogue', id: 'outro', final: true },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'La primera Progenitora. Mide más de mil doscientos metros: es casi un escenario en sí misma.'],
      ['asil', 'Sus cuatro úteros producen Matrices. Mientras uno viva, el corazón está protegido. Y la rodean ocho torretas de haz.'],
      ['asil', 'Llámame con C cuando la lluvia de Matrices sea demasiado densa. Mis ondas barrerán a las crías.'],
    ],
    outro: [
      ['asil', 'La primera ha caído. Quedan dos más, y la Reina.'],
      ['ofelia', 'Necesitamos saber dónde están. Hay unas ruinas en el Espacio Oscuro que podrían decírnoslo.'],
    ],
  },
};

// ---------------------------------------------------------------- 14 — El Archivo
act4Map('m14', 1414, 14000, 14000, { x: 1800, y: 12400 }, { pois: [
  { id: 't1', kind: 'ruin', label: 'Terminal', x: 4200, y: 10000 },
  { id: 't2', kind: 'ruin', label: 'Terminal', x: 8200, y: 11000 },
  { id: 't3', kind: 'ruin', label: 'Terminal', x: 6600, y: 6200 },
  { id: 't4', kind: 'ruin', label: 'Terminal', x: 10800, y: 3200 },
] });
G.data.waveSets.m14 = {
  firstDelay: 50,
  waves: [
    { groups: [{ type: 'strain', count: 10 }, { type: 'acechador', count: 2, delay: 3 }], timeout: 40, after: 35 },
    { groups: [{ type: 'espina', count: 4 }, { type: 'medula', count: 1, delay: 2 }, { type: 'megaParasito', count: 2, delay: 4 }], timeout: 40, after: 35 },
    { groups: [{ type: 'acechador', count: 3 }, { type: 'hidra', count: 1, delay: 3 }, { type: 'strain', count: 8, delay: 4 }, { type: 'macroAcechador', count: 1, delay: 6 }], timeout: 45, after: 35 },
  ],
};
G.data.missionDefs.m14 = {
  map: 'm14',
  steps: [
    { type: 'spawn', enemy: 'espina', count: 3, at: { poi: 't2' }, dist: 380, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'spawn', enemy: 'acechador', count: 2, at: { poi: 't3' }, dist: 320, dormant: true, wake: 700, tag: 'guardia' },
    { type: 'dialogue', id: 'intro' },
    { type: 'waves', waveSet: 'm14' },
    { type: 'scanTerminal', poi: 't1', text: 'Terminal 1/4: acércate y escanea (F)' },
    { type: 'scanTerminal', poi: 't2', text: 'Terminal 2/4: acércate y escanea (F)', say: 'a2' },
    { type: 'scanTerminal', poi: 't3', text: 'Terminal 3/4: acércate y escanea (F)', say: 'a3' },
    { type: 'spawn', enemy: 'legionario3', at: { poi: 't4' }, dist: 450, dormant: true, wake: 1100, tag: 'heraldo', say: 'heraldo', checkpoint: true },
    { type: 'boss', tag: 'heraldo', name: 'Legionario III — Heraldo', text: 'El Heraldo custodia el último terminal: derrótalo' },
    { type: 'scanTerminal', poi: 't4', text: 'Terminal 4/4: escanea (F)' },
    { type: 'waves', waveSet: null },
    { type: 'dialogue', id: 'outro', final: true },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'Ruinas de una civilización que los Incursores aniquilaron. Quizá guarden la ubicación de las otras dos Progenitoras.'],
      ['asil', 'Hay cuatro terminales. Se activan escaneando cerca: el pulso les basta.'],
    ],
    a2: [['sistema', 'Terminal 1 activado: fragmentos de un mapa estelar.']],
    a3: [['sistema', 'Terminal 2 activado. Registros de un idioma que ya has oído en la radio.']],
    heraldo: [
      ['sistema', 'Contacto: nave de casco humano. Armamento superior al de tu mejor nave. Custodia el último terminal.'],
      ['asil', 'El Heraldo. Es lo más cercano a un general que tienen. Cuidado: cuando esté herido, llamará a más copias.'],
    ],
    outro: [
      ['sistema', 'Terminales activados. Reconstruyendo registro histórico...'],
      ['asil', 'No quería que lo vieras así. Los Incursores... eran ellos. La civilización de estas ruinas. Transformada por la Reina.'],
      ['ofelia', 'Nunca fueron invasores. Eran víctimas. Y ahora son nuestra guerra.'],
      ['sistema', 'Coordenadas obtenidas: Progenitora Beta en el sector noreste.'],
    ],
  },
};

// ---------------------------------------------------------------- 15 — Progenitora Beta
act4Map('m15', 1515, 16000, 16000, { x: 2000, y: 14000 }, { pois: [{ id: 'beta', kind: 'bio', label: 'Progenitora Beta', x: 11500, y: 6000, discovered: true }] });
G.data.missionDefs.m15 = {
  map: 'm15',
  steps: [
    { type: 'dialogue', id: 'intro' },
    { type: 'spawn', enemy: 'progenitoraBeta', at: { poi: 'beta' }, tag: 'beta', checkpoint: true },
    { type: 'call', fn: (g) => { g.bossBar = { tag: 'beta', name: 'Progenitora Beta' }; } },
    { type: 'waves', waveSet: 'act4Boss' },
    { type: 'boss', tag: 'beta', name: 'la Progenitora Beta', text: 'Destruye los 3 faros-ancla a la vez y ataca el corazón' },
    { type: 'dialogue', id: 'outro', final: true },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'La Beta es un Leviatán incubándose. Si tardas más de seis minutos, eclosionará.'],
      ['asil', 'Su escudo solo cae mientras sus tres faros-ancla estén destruidos. Ellos se regeneran: rómpelos juntos.'],
    ],
    outro: [
      ['asil', 'Dos Progenitoras menos. La Reina está sola.'],
      ['ofelia', 'No te confíes. Descansa, piloto: el siguiente turno puede ser el más duro.'],
    ],
  },
};

// ---------------------------------------------------------------- 16 — Sin Asil
act4Map('m16', 1616, 14000, 14000, { x: 2000, y: 12400 }, { pois: [
  { id: 'a1', kind: 'bio', label: 'Vórtice-ancla', x: 5200, y: 9600 },
  { id: 'a2', kind: 'bio', label: 'Vórtice-ancla', x: 9000, y: 9000 },
  { id: 'a3', kind: 'bio', label: 'Vórtice-ancla', x: 11000, y: 5600 },
  { id: 'a4', kind: 'bio', label: 'Vórtice-ancla', x: 7000, y: 5000 },
  { id: 'a5', kind: 'bio', label: 'Vórtice-ancla', x: 4600, y: 3400 },
] });
G.data.waveSets.m16 = {
  firstDelay: 75,   // el Heraldo llega a los ~75 s
  waves: [
    { groups: [{ type: 'legionario3', count: 1 }, { type: 'strain', count: 8, delay: 3 }], timeout: 90, after: 30 },
    { groups: [{ type: 'macroAcechador', count: 1 }, { type: 'espina', count: 4, delay: 2 }], timeout: 50, after: 30 },
    { groups: [{ type: 'hidra', count: 1 }, { type: 'strain', count: 12, delay: 3 }, { type: 'megaParasito', count: 3, delay: 5 }], timeout: 50, after: 30 },
  ],
};
G.data.missionDefs.m16 = {
  map: 'm16', asil: 'locked',
  steps: [
    { type: 'dialogue', id: 'intro' },
    { type: 'spawn', enemy: 'vorticeAncla', at: { poi: 'a1' }, tag: 'ancla' },
    { type: 'spawn', enemy: 'vorticeAncla', at: { poi: 'a2' }, tag: 'ancla' },
    { type: 'spawn', enemy: 'vorticeAncla', at: { poi: 'a3' }, tag: 'ancla' },
    { type: 'spawn', enemy: 'vorticeAncla', at: { poi: 'a4' }, tag: 'ancla' },
    { type: 'spawn', enemy: 'vorticeAncla', at: { poi: 'a5' }, tag: 'ancla' },
    { type: 'waves', waveSet: 'm16' },
    { type: 'killAll', tag: 'ancla', text: 'Destruye los 5 Vórtices-ancla sin ayuda de Asil' },
    { type: 'waves', waveSet: null },
    { type: 'asilMode', mode: 'normal', summon: true },
    { type: 'dialogue', id: 'outro', final: true },
  ],
  dialogues: {
    intro: [
      ['asil', 'Piloto... la Reina nos ha tendido una trampa. Estoy atrapada en un campo de Vórtices gigantes. No puedo moverme.'],
      ['ofelia', 'Hay cinco Vórtices-ancla manteniendo el campo. Destrúyelos y la liberarás. Sin Asil, estás solo.'],
      ['sistema', 'Aviso: se aproxima un Heraldo (Legionario III). Tiempo estimado: 75 segundos.'],
    ],
    outro: [
      ['asil', 'Libre. Gracias, piloto. No sabía si seguiría con vida si me quedaba un ciclo más ahí dentro.'],
      ['ofelia', 'Ya no hay nada entre nosotros y la Reina. Prepara tu nave.'],
    ],
  },
};

// ---------------------------------------------------------------- 17 — Corazón Oscuro (final)
act4Map('m17', 1717, 18000, 18000, { x: 2400, y: 15600 }, { dark: false, pois: [{ id: 'corazon', kind: 'bio', label: 'Corazón Oscuro', x: 12200, y: 8200, discovered: true }] });
G.data.missionDefs.m17 = {
  map: 'm17', asil: 'always',
  steps: [
    { type: 'dialogue', id: 'intro' },
    // Fase 1 — Coraza (úteros + faros-ancla + torretas Lumen). Punto de control al empezar cada fase.
    { type: 'ensureBoss', enemy: 'corazonOscuro', tag: 'reina', poi: 'corazon', name: 'Corazón Oscuro', fleet: 4, startHp: 1, dark: false, checkpoint: true },
    { type: 'waves', waveSet: 'act4Boss' },
    { type: 'waitBoss', tag: 'reina', phase: 2, text: 'Fase 1 — Coraza: destruye los úteros y los faros-ancla, y ataca el corazón' },
    // Fase 2 — Despertar: el escenario se oscurece y aparecen Acechadores.
    { type: 'dialogue', id: 'despertar', wait: false },
    { type: 'ensureBoss', enemy: 'corazonOscuro', tag: 'reina', poi: 'corazon', name: 'Corazón Oscuro', fleet: 4, startHp: 0.55, dark: true, checkpoint: true },
    { type: 'waves', waveSet: 'act4Boss' },
    { type: 'waitBoss', tag: 'reina', phase: 3, text: 'Fase 2 — Despertar: escanea (F); la luz de tus disparos te guía' },
    // Fase 3 — Colapso: la Reina absorbe a sus criaturas; cordones y el asalto final al núcleo.
    { type: 'dialogue', id: 'colapso', wait: false },
    { type: 'ensureBoss', enemy: 'corazonOscuro', tag: 'reina', poi: 'corazon', name: 'Corazón Oscuro', fleet: 4, startHp: 0.22, dark: false, checkpoint: true },
    { type: 'waves', waveSet: null },   // la Reina se cura con las criaturas: aquí solo las suyas
    { type: 'boss', tag: 'reina', name: 'el Corazón Oscuro', text: 'Fase 3 — Colapso: destruye los cordones y acaba con su corazón' },
    { type: 'dialogue', id: 'final', final: true },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'Toda la flota humana está contigo, piloto. Y Asil. Esta es la última batalla.'],
      ['asil', 'La Reina absorbe a sus propias criaturas para curarse. Habrá que romper sus cordones y dejarla indefensa. Después, todo el fuego al corazón.'],
      ['okafor', 'Armas cargadas. No fallaremos.'],
    ],
    despertar: [
      ['sistema', 'Alerta: la Reina absorbe la luz del sector. Visibilidad reducida.'],
      ['asil', 'Es su despertar. Escanea con F: la luz de tus disparos y mi propia luz te guiarán. ¡Cuidado con los Acechadores!'],
    ],
    colapso: [
      ['asil', '¡Está debilitada! Sujetaré su núcleo con un rayo tractor. Destruye los cordones que la alimentan.'],
      ['ofelia', 'Cuando el núcleo quede expuesto, dale con todo hasta que no quede nada.'],
    ],
    final: [
      ['sistema', 'Núcleo del Corazón Oscuro destruido. La puerta del Espacio Oscuro se cierra.'],
      ['asil', 'Se acabó. La puerta se cierra. Mi pueblo, el tuyo... somos libres.'],
      ['ofelia', 'Piloto, ha sido un honor. La Tierra nunca olvidará lo que hiciste.'],
      ['asil', 'Hijos de la luz... hasta pronto.'],
    ],
  },
};
