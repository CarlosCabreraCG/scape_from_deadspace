// Misión 6 — Contra el reloj (DISENO.md 6, Acto II). Un Leviatán acumula energía para disparar contra la base.
// Hay que recorrer ~9000 px en 4:30 min esquivando enemigos y campos de minas, y disparar el Torpedo de Túnel
// (tecla de misiles, Espacio) al núcleo del Leviatán mientras lo tiene abierto (ventanas de 4 s cada 12 s).
// Las torretas del Leviatán intentan derribar el torpedo. La cuenta atrás es su barra de energía.
// Decisión: el jugador dispone de 3 torpedos (con uno solo, un fallo de puntería sería irrecuperable).
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};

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
    { type: 'spawn', enemy: 'leviatan', at: { poi: 'leviatan' }, tag: 'leviatan', bossOpts: { passive: true, torpedoOnly: true }, say: 'intro' },
    { type: 'torpedoRun', tag: 'leviatan', name: 'Leviatán', time: 270, ammo: 3, checkpoint: true,
      failText: 'El Leviatán ha disparado contra la base' },
    { type: 'dialogue', id: 'outro', scene: true },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'Piloto, el Leviatán ha empezado a cargar energía. Calculamos cuatro minutos y medio antes de que dispare contra Halcón-3.'],
      ['okafor', 'Aquí está el Torpedo de Túnel: viaja por el espacio de Axion, pero a baja velocidad. Se lanza con la tecla de misiles (Espacio).'],
      ['okafor', 'Su núcleo solo se abre cuatro segundos de cada doce. Las torretas intentarán derribar el torpedo: acércate mucho antes de lanzarlo.'],
      ['ofelia', 'Tienes tres torpedos. No falles. Y esquiva las minas: no son nuestras.'],
    ],
    outro: [
      ['sistema', 'Núcleo del Leviatán destruido. Descarga de energía cancelada.'],
      ['ofelia', 'Lo has conseguido. Halcón-3 sigue en pie... pero esa cosa es solo una de muchas.'],
    ],
  },
};
