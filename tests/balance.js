// Herramienta de balance (no es una prueba: no forma parte de `run_all.js`). Un bot sencillo pilota cada nave en las
// oleadas infinitas del simulador a distintos niveles y se imprime cuánto aguanta. Sirve para ver la curva de dificultad
// y detectar naves o niveles claramente desajustados después de tocar los números.
//   node tests/balance.js [segundos = 120] [repeticiones = 3]
// El bot: apunta y dispara al enemigo más cercano, se aleja de los que están pegados, usa boost / escudo / salto cuando
// va mal y escanea de vez en cuando. No es un jugador experto: los tiempos son una referencia relativa, no un objetivo.
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
global.window = global;
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [...html.matchAll(/src="(js\/[^"]+)"/g)].map((m) => m[1])
  .filter((f) => !/main\.js|input\.js|loop\.js|debug\.js|starfield\.js|hud\.js|minimap\.js/.test(f));
for (const f of files) vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });
console.warn = () => {};

const SECS = Number(process.argv[2]) || 120, RUNS = Number(process.argv[3]) || 3;
const keys = new Set(), once = new Set(); const mouse = [false, false, false];
const input = {
  mouse: { x: 0, y: 0, worldX: 0, worldY: 0 }, wheel: 0,
  down: (c) => keys.has(c), pressed: (c) => once.has(c),
  mouseDown: (b) => mouse[b], mousePressed: () => false,
  axis() { return { x: (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0), y: (keys.has('KeyS') ? 1 : 0) - (keys.has('KeyW') ? 1 : 0) }; },
  updateWorldMouse() {},
};
const cam = new G.Camera(); cam.resize(1600, 900);

function bot(g) {
  const p = g.player, held = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'ShiftLeft'];
  for (const k of held) keys.delete(k);
  once.clear();
  let near = null, nd = Infinity, close = 0, ax = 0, ay = 0;
  for (const e of g.enemies) {
    if (!e.alive || e.ghost) continue;
    const d = G.vec.dist(p.x, p.y, e.x, e.y);
    if (d < nd) { nd = d; near = e; }
    if (d < 380) { close++; ax -= (e.x - p.x) / (d || 1) / Math.max(60, d) * 100; ay -= (e.y - p.y) / (d || 1) / Math.max(60, d) * 100; }
  }
  if (near) { input.mouse.worldX = near.x + near.vx * 0.15; input.mouse.worldY = near.y + near.vy * 0.15; mouse[0] = nd < 900; }
  else mouse[0] = false;
  // Movimiento: se aleja de los cercanos; si no hay, orbita.
  const mx = close ? ax : Math.cos(g.time * 0.5), my = close ? ay : Math.sin(g.time * 0.5);
  if (mx > 0.2) keys.add('KeyD'); else if (mx < -0.2) keys.add('KeyA');
  if (my > 0.2) keys.add('KeyS'); else if (my < -0.2) keys.add('KeyW');
  if (close > 3 || p.hull < p.hullMax * 0.4) { keys.add('Space'); }
  if (close > 4 && p.sys.boost) keys.add('ShiftLeft');
  if (close > 2 && p.hull < p.hullMax * 0.5) { once.add('KeyQ'); once.add('KeyE'); }
  if (g.time % 9 < 0.05) once.add('KeyF');
}

function run(shipId, level, diff) {
  const app = new G.App(input, cam, G.Save.memoryStorage());
  app.progress.newGame();
  app.progress.data.ships = [shipId]; app.progress.data.currentShip = shipId;
  app.progress.setOption('difficulty', diff);
  app.startSortie('sim');
  const g = app.game; g.level = level; g.reset(); g.enemyDmgMult = G.data.difficulty[diff].enemyDmg;
  g.spawner = new G.WaveDirector('arena');
  let t = 0, kills0 = 0;
  while (t < SECS && g.state === 'playing') {
    bot(g);
    app.update(1 / 60); once.clear(); t += 1 / 60;
  }
  return { t, kills: g.kills, wave: g.spawner.number };
}

const ships = G.data.shipOrder, levels = [1, 5, 10, 15];
console.log(`Balance: bot en la arena (máx. ${SECS} s, ${RUNS} partidas por celda). Aguante medio en segundos / oleada.\n`);
console.log('nave'.padEnd(11) + levels.map((l) => ('nivel ' + l).padStart(14)).join(''));
for (const s of ships) {
  const row = [];
  for (const l of levels) {
    let tt = 0, ww = 0;
    for (let i = 0; i < RUNS; i++) { const r = run(s, l, 'normal'); tt += r.t; ww += r.wave; }
    row.push(`${(tt / RUNS).toFixed(0)}s / o${(ww / RUNS).toFixed(0)}`.padStart(14));
  }
  console.log(G.data.ships[s].name.padEnd(11) + row.join(''));
}
console.log('\nDificultad (Vigía, nivel 5):');
for (const d of G.data.difficultyOrder) {
  let tt = 0; for (let i = 0; i < RUNS; i++) tt += run('vigia', 5, d).t;
  console.log(`  ${G.data.difficulty[d].name.padEnd(8)} ${(tt / RUNS).toFixed(0)} s`);
}
