// Misión 9 — Gemelos (DISENO.md 6, Acto III). Hay que destruir dos Leviatanes: el segundo llega cuando el primero baja
// del 50 %. A mitad de la misión aparece una nave desconocida que ataca a los Incursores: Asil, que lucha a favor del
// jugador el resto de la misión (versión guionizada: la invocación completa con la tecla C llega en la Fase 9).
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
    { kind: 'credits', x: 5200, y: 7600,  value: 150 },
    { kind: 'credits', x: 11200, y: 9600, value: 200 },
  ],
};

G.data.missionDefs.m09 = {
  map: 'm09',
  steps: [
    { type: 'dialogue', id: 'intro' },
    { type: 'spawn', enemy: 'leviatan', at: { poi: 'cuna' }, tag: 'leviatan', checkpoint: true },
    { type: 'call', fn: (g) => { g.bossBar = { tag: 'leviatan', name: 'Leviatán' }; } },
    { type: 'waitBoss', tag: 'leviatan', below: 0.5, text: 'Destruye al primer Leviatán' },
    { type: 'spawn', enemy: 'leviatan', at: 'player', dist: 2400, tag: 'leviatan', say: 'segundo' },
    { type: 'wait', time: 6 },
    { type: 'call', fn: (g) => {
      const p = g.player;
      g.addAlly({ id: 'asil', kind: 'asil', label: 'Nave desconocida', x: p.x - 500, y: p.y + 300, angle: 0 });
      g.particles.emit(p.x - 500, p.y + 300, 0, 0, 0.8, 100, '#d8e8ff', 'ring', 0);
      g.toast('Una nave desconocida ataca a los Incursores', '#d8e8ff');
    }, say: 'asil' },
    { type: 'boss', tag: 'leviatan', name: 'Leviatanes' },
    { type: 'dialogue', id: 'outro', final: true },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'Dos firmas masivas en el mismo sector. Gemelos: nunca habíamos visto algo así.'],
      ['okafor', 'Recuerda lo de la misión 6: las placas protegen el núcleo y solo se abre por instantes. Destruye las placas para hacerle más daño.'],
      ['sistema', 'Aviso: este Leviatán puede liberar Vórtices y Strains. A partir del 25 % de vida, se enfurece.'],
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
    outro: [
      ['desconocido', 'Soy Asil. He seguido a estos Incursores durante mucho tiempo. Necesito hablar con vuestro mando.'],
      ['ofelia', 'Aquí el comandante Ofelia. Llévala al Módulo Kinsa, piloto. Quiero oír lo que tiene que decir.'],
    ],
  },
};
