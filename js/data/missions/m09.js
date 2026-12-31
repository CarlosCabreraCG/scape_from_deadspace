// Misión 9 — Gemelos (DISENO.md 6, Acto III). Cerco de 5 oleadas -> dos Leviatanes (el segundo llega cuando el primero
// baja del 50 %) con oleadas sin fin -> contraataque de 4 oleadas que cierran dos Vástagos.
// Con los dos Leviatanes en juego, una nave desconocida (Asil) irrumpe solo unos segundos (`stay`) y arrasa lo que alcanza.
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};

G.data.maps.m09 = {
  w: 14000, h: 14000, seed: 1909,
  start: { x: 2000, y: 12000 },
  radar: true,
  asteroids: { count: 320, clusters: 10, minR: 16, maxR: 90 },
  pois: [
    { id: 'cuna', kind: 'bio', label: 'Firma masiva', x: 9000, y: 6500, discovered: true },
  ],
  pickups: [
    { kind: 'repair',  x: 4500, y: 10000, value: 50 },
    { kind: 'repair',  x: 6500, y: 8200,  value: 50 },
    { kind: 'repair',  x: 8000, y: 9000,  value: 50 },
    { kind: 'repair',  x: 10500, y: 7500, value: 50 },
    { kind: 'repair',  x: 3000, y: 11200, value: 50 },
    { kind: 'repair',  x: 7600, y: 5600,  value: 50 },
    { kind: 'repair',  x: 9800, y: 5000,  value: 50 },
    { kind: 'credits', x: 5200, y: 7600,  value: 150 },
    { kind: 'credits', x: 11200, y: 9600, value: 200 },
  ],
};

G.data.waveSets = G.data.waveSets || {};
// Cerco inicial: cinco oleadas casi sin pausa.
G.data.waveSets.m09cerco = {
  firstDelay: 3, maxAlive: 60,
  waves: [
    { groups: [{ type: 'strain', count: 34 }, { type: 'espina', count: 10, delay: 3 }, { type: 'cardo', count: 4, delay: 6 }, { type: 'strainMega', count: 5, delay: 8 }, { type: 'parasito', count: 6, delay: 10 }], timeout: 28, clearAt: 6, after: 3 },
    { groups: [{ type: 'hidra', count: 4 }, { type: 'strain', count: 32, delay: 3 }, { type: 'arpon', count: 3, delay: 6 }, { type: 'egida', count: 2, delay: 7 }, { type: 'megaParasito', count: 2, delay: 9 }, { type: 'strainElite', count: 4, delay: 11 }], timeout: 34, clearAt: 6, after: 3 },
    { groups: [{ type: 'cirial', count: 3 }, { type: 'lumen', count: 4, delay: 3 }, { type: 'strain', count: 30, delay: 5 }, { type: 'espina', count: 12, delay: 9 }, { type: 'parasito', count: 8, delay: 6 }, { type: 'megaParasito', count: 2, delay: 12 }], timeout: 36, clearAt: 6, after: 3 },
    { groups: [{ type: 'superHidra', count: 2 }, { type: 'egida', count: 3, delay: 3 }, { type: 'strainMega', count: 12, delay: 5 }, { type: 'cardo', count: 6, delay: 9 }, { type: 'strain', count: 26, delay: 12 }, { type: 'megaParasito', count: 3, delay: 7 }, { type: 'strainElite', count: 6, delay: 14 }, { type: 'macroAcechador', count: 1, delay: 16 }], timeout: 50, clearAt: 6, after: 4 },
    { groups: [{ type: 'matrizArtillera', count: 1 }, { type: 'arpon', count: 4, delay: 4 }, { type: 'vortice', count: 3, delay: 6 }, { type: 'marcador', count: 3, delay: 7 }, { type: 'strain', count: 40, delay: 9 }, { type: 'hidra', count: 3, delay: 14 }, { type: 'parasito', count: 10, delay: 8 }, { type: 'megaParasito', count: 3, delay: 16 }, { type: 'strainElite', count: 6, delay: 18 }, { type: 'macroAcechador', count: 2, delay: 11 }], timeout: 60, clearAt: 8, after: 4 },
  ],
};
// Mientras viva el primer Leviatán: oleadas sin fin.
G.data.waveSets.m09uno = {
  firstDelay: 8, loop: true, quiet: true, maxAlive: 55,
  waves: [
    { groups: [{ type: 'strain', count: 26 }, { type: 'espina', count: 8, delay: 3 }, { type: 'arpon', count: 2, delay: 5 }, { type: 'parasito', count: 6, delay: 7 }], timeout: 16, clearAt: 10, after: 2 },
    { groups: [{ type: 'hidra', count: 3 }, { type: 'strainMega', count: 8, delay: 3 }, { type: 'cardo', count: 5, delay: 6 }, { type: 'megaParasito', count: 2, delay: 8 }], timeout: 18, clearAt: 6, after: 2 },
    { groups: [{ type: 'strain', count: 24 }, { type: 'lumen', count: 3, delay: 3 }, { type: 'cirial', count: 2, delay: 5 }, { type: 'parasito', count: 8, delay: 7 }, { type: 'macroAcechador', count: 1, delay: 9 }], timeout: 18, clearAt: 8, after: 2 },
    { groups: [{ type: 'egida', count: 3 }, { type: 'espina', count: 12, delay: 2 }, { type: 'strain', count: 24, delay: 4 }, { type: 'megaParasito', count: 2, delay: 7 }], timeout: 18, clearAt: 8, after: 2 },
  ],
};
// Con los dos en juego: más densas y con Superhidras.
G.data.waveSets.m09dos = {
  firstDelay: 5, loop: true, quiet: true, maxAlive: 75,
  waves: [
    { groups: [{ type: 'strain', count: 34 }, { type: 'arpon', count: 4, delay: 3 }, { type: 'cardo', count: 5, delay: 5 }, { type: 'parasito', count: 8, delay: 6 }], timeout: 14, clearAt: 12, after: 1.5 },
    { groups: [{ type: 'superHidra', count: 1 }, { type: 'strainMega', count: 12, delay: 3 }, { type: 'espina', count: 10, delay: 5 }, { type: 'megaParasito', count: 3, delay: 7 }, { type: 'macroAcechador', count: 1, delay: 8 }], timeout: 18, clearAt: 8, after: 1.5 },
    { groups: [{ type: 'hidra', count: 4 }, { type: 'egida', count: 3, delay: 2 }, { type: 'strain', count: 30, delay: 4 }, { type: 'parasito', count: 8, delay: 6 }, { type: 'strainElite', count: 4, delay: 7 }], timeout: 16, clearAt: 10, after: 1.5 },
    { groups: [{ type: 'cirial', count: 3 }, { type: 'lumen', count: 4, delay: 3 }, { type: 'marcador', count: 2, delay: 5 }, { type: 'strain', count: 26, delay: 6 }, { type: 'megaParasito', count: 3, delay: 8 }], timeout: 18, clearAt: 10, after: 1.5 },
  ],
};
// Contraataque tras la muerte de los gemelos.
G.data.waveSets.m09final = {
  firstDelay: 5, maxAlive: 70,
  waves: [
    { groups: [{ type: 'strain', count: 44 }, { type: 'strainMega', count: 10, delay: 4 }, { type: 'arpon', count: 4, delay: 7 }, { type: 'strainElite', count: 8, delay: 9 }, { type: 'parasito', count: 8, delay: 11 }], timeout: 30, clearAt: 6, after: 3 },
    { groups: [{ type: 'superHidra', count: 2 }, { type: 'cirial', count: 3, delay: 3 }, { type: 'espina', count: 14, delay: 6 }, { type: 'egida', count: 3, delay: 8 }, { type: 'megaParasito', count: 4, delay: 10 }, { type: 'macroAcechador', count: 2, delay: 12 }], timeout: 48, clearAt: 5, after: 3 },
    { groups: [{ type: 'matrizArtillera', count: 1 }, { type: 'matrizEnjambre', count: 1, delay: 3 }, { type: 'hidra', count: 4, delay: 6 }, { type: 'strain', count: 34, delay: 9 }, { type: 'parasito', count: 10, delay: 11 }, { type: 'strainElite', count: 8, delay: 13 }], timeout: 60, clearAt: 8, after: 4 },
    { groups: [{ type: 'superHidra', count: 1 }, { type: 'strain', count: 44, delay: 3 }, { type: 'lumen', count: 4, delay: 5 }, { type: 'cardo', count: 8, delay: 8 }, { type: 'arpon', count: 4, delay: 11 }, { type: 'megaParasito', count: 4, delay: 13 },
      { type: 'legionario1', count: 2, last: true, say: 'vastagos' }], timeout: 65 },
  ],
};

G.data.missionDefs.m09 = {
  map: 'm09',
  megaStrain: 0.18,
  steps: [
    { type: 'dialogue', id: 'intro' },
    { type: 'surviveWaves', waveSet: 'm09cerco', say: 'cerco', text: 'Rompe el cerco' },
    { type: 'spawn', enemy: 'leviatan', at: { poi: 'cuna' }, tag: 'leviatan', say: 'primero', checkpoint: true },
    { type: 'waves', waveSet: 'm09uno' },
    { type: 'call', fn: (g) => { g.bossBar = { tag: 'leviatan', name: 'Leviatán' }; } },
    { type: 'waitBoss', tag: 'leviatan', below: 0.5, text: 'Destruye al primer Leviatán' },
    { type: 'spawn', enemy: 'leviatan', at: 'player', dist: 2400, tag: 'leviatan', say: 'segundo' },
    { type: 'waves', waveSet: 'm09dos' },
    { type: 'wait', time: 6 },
    { type: 'call', fn: (g) => {
      const p = g.player;
      g.addAlly({ id: 'asil', kind: 'asil', label: 'Nave desconocida', x: p.x - 500, y: p.y + 300, angle: 0,
        stay: G.data.asil.duration, stayMsg: 'La nave desconocida se desvanece' });
      g.particles.emit(p.x - 500, p.y + 300, 0, 0, 0.8, 100, '#d8e8ff', 'ring', 0);
      g.toast('Una nave desconocida ataca a los Incursores', '#d8e8ff');
    }, say: 'asil' },
    { type: 'boss', tag: 'leviatan', name: 'Leviatanes' },
    { type: 'surviveWaves', waveSet: 'm09final', checkpoint: true, say: 'contraataque', text: 'Resiste el contraataque' },
    { type: 'call', fn: (g) => {   // vuelve para presentarse
      g.addAlly({ id: 'asil', kind: 'asil', label: 'Nave desconocida', x: g.player.x - 400, y: g.player.y + 250, angle: 0 });
    } },
    { type: 'dialogue', id: 'outro', final: true },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'Dos firmas masivas en el mismo sector. Gemelos: nunca habíamos visto algo así.'],
      ['sistema', 'Múltiples contactos alrededor. Nos han rodeado.'],
      ['ofelia', 'Es un cerco. Ábrase paso primero, piloto; los gemelos vendrán después.'],
    ],
    cerco: [
      ['ofelia', 'Vienen por todas partes. ¡No se detenga!'],
      ['okafor', 'Hay Megaparásitos entre ellos: si uno se le pega, le bloqueará los disparadores. Arránquelo con tres impulsos, dejando dos segundos entre cada uno; si se precipita, no cuentan.'],
    ],
    primero: [
      ['ofelia', 'Cerco roto. El primer Leviatán está delante, y no va a estar solo.'],
      ['okafor', 'Este es distinto: lo rodean dos capas de rocas que giran, y las que rompas vuelven a formarse en unos segundos. Abre un hueco y aprovéchalo. Los misiles las atraviesan.'],
      ['okafor', 'Lo demás, como en la misión 6: el núcleo solo se abre por instantes. Destruye las placas para hacerle más daño.'],
      ['sistema', 'Aviso: este Leviatán despliega un ejército de Strains y Strains de élite, y puede liberar Vórtices. A partir del 25 % de vida, se enfurece.'],
    ],
    segundo: [
      ['sistema', 'Segunda firma detectada. Se acerca desde el noreste.'],
      ['ofelia', 'Otro. ¡Piloto, mantén la distancia!'],
    ],
    asil: [
      ['sistema', 'Contacto desconocido: nave no catalogada. Armamento de energía. Está disparando a los Incursores.'],
      ['ofelia', 'No es nuestra. Pero está de nuestro lado... por ahora. No le dispares.'],
      ['desconocido', '···  hijos de la luz  ···  la puerta está abierta  ···'],
    ],
    contraataque: [
      ['sistema', 'Aviso: firmas camufladas de gran tamaño. Macro-acechadores: vigile su espalda.'],
      ['ofelia', 'Los dos Leviatanes han caído... y todo lo que los seguía viene a por usted. ¡Aguante!'],
    ],
    vastagos: [
      ['ofelia', 'Dos Vástagos cierran la marcha. Acabe con ellos y esto termina.'],
    ],
    outro: [
      ['desconocido', 'Soy Asil. He seguido a estos Incursores durante mucho tiempo. Necesito hablar con vuestro mando.'],
      ['ofelia', 'Aquí el comandante Ofelia. Llévala al Módulo Kinsa, piloto. Quiero oír lo que tiene que decir.'],
    ],
  },
};
