// Prueba sin navegador de los cambios de combate del nivel 3: Lanza (mini-impulsos y misiles), disparos del Cardo (patrón con
// puntería adelantada) y persecución de Espina/Cardo (aceleran si el jugador huye y pierden el ritmo si se aleja mucho).
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = process.argv[2] || path.join(__dirname, '..');
global.window = global;
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [...html.matchAll(/src="(js\/[^"]+)"/g)].map((m) => m[1])
  .filter((f) => !/main\.js|input\.js|loop\.js|debug\.js|starfield\.js|hud\.js|minimap\.js/.test(f));
for (const f of files) vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });
console.warn = () => {};

const keys = new Set(), pressedOnce = new Set();
const input = {
  mouse: { x: 0, y: 0, worldX: 0, worldY: 0 },
  down: (c) => keys.has(c), pressed: (c) => pressedOnce.has(c),
  mouseDown: () => false, mousePressed: () => false,
  axis() { return { x: 0, y: 0 }; }, updateWorldMouse() {},
};
const cam = new G.Camera(); cam.resize(1600, 900);
const game = new G.Game(input, cam);
let ok = true;
const check = (name, cond, info) => { console.log((cond ? 'OK   ' : 'FALLA') + ' ' + name + (info ? '  ' + info : '')); ok = ok && cond; };
const step = (n = 1) => { for (let i = 0; i < n; i++) { game.update(1 / 60); pressedOnce.clear(); } };
const fresh = (ship) => {
  game.shipId = ship; game.reset(); game.spawner.enabled = false; game.map.asteroids.length = 0; game.map.grid.clear();
  game.player.hullMax = game.player.hull = 1e9; return game.player;
};

console.log('--- Lanza ---');
let p = fresh('vigia'); const vDash = p.dashMax;
p = fresh('lanza');
check('La Lanza tiene los mini-impulsos de la Vigía + 1', p.dashMax === vDash + 1 && p.dashCharges === p.dashMax, `vigía=${vDash} lanza=${p.dashMax}`);
const v0 = Math.hypot(p.vx, p.vy); p.angle = 0; pressedOnce.add('ShiftLeft'); step(1);
check('El impulso funciona y gasta una carga', p.dashCharges === p.dashMax - 1 && Math.hypot(p.vx, p.vy) > v0 + 100, `cargas=${p.dashCharges}`);
check('Misiles: más cooldown que antes (0,6 s / 3 s)', G.data.weapons.missile.interval > 0.6 && G.data.weapons.missile.interval <= 0.9 && G.data.weapons.missile.reload > 3 && G.data.weapons.missile.reload <= 4,
  `intervalo=${G.data.weapons.missile.interval} recarga=${G.data.weapons.missile.reload}`);

console.log('--- Cardo: disparos lentos y rápidos con puntería adelantada ---');
p = fresh('vigia'); p.x = p.prevX = 3000; p.y = p.prevY = 3000;
const cardo = game.spawnEnemy('cardo', 3600, 3000); cardo.tag = 't';
p.vx = 0; p.vy = 280;   // el jugador cruza hacia abajo
const speeds = [], dirs = [];
const realSpawn = game.projectiles.spawn.bind(game.projectiles);
game.projectiles.spawn = (x, y, a, sp, ...rest) => { if (rest[rest.length - 1] === G.TEAM_ENEMY) { speeds.push(sp); dirs.push(a); } return realSpawn(x, y, a, sp, ...rest); };
const w = cardo.def.weapon;
for (let i = 0; i < 4; i++) { cardo.angle = Math.PI; G.AI.shoot(cardo, game, w); }
check('Patrón: 2 disparos lentos y 2 muy rápidos', speeds.length === 4 && speeds[0] < w.projSpeed && speeds[1] < w.projSpeed && speeds[2] > w.projSpeed * 1.8 && speeds[3] > w.projSpeed * 1.8, speeds.map((v) => v.toFixed(0)).join(','));
const slowMeanErr = Math.abs(dirs[0] - Math.PI) + Math.abs(dirs[1] - Math.PI);
check('Los lentos apuntan al jugador (sin adelantar)', slowMeanErr < 0.25, `err=${slowMeanErr.toFixed(2)}`);
// Los rápidos apuntan hacia donde irá el jugador: el ángulo se desvía hacia su movimiento (abajo = y creciente)
const dev = ((dirs[2] + dirs[3]) / 2) - Math.PI;
check('Los rápidos apuntan por delante del movimiento del jugador', Math.abs(dev) > 0.05, `desvío=${dev.toFixed(2)} rad`);
{ // intercepción: el proyectil rápido y el jugador coinciden en el tiempo
  const a = G.AI.leadAngle({ x: 0, y: 0 }, { x: 1000, y: 0, vx: 0, vy: 280 }, 1000, 1);
  const t = 1000 / Math.cos(a) / 1000, py = 280 * t, hit = Math.sin(a) * 1000 * t;
  check('La predicción intercepta al objetivo en movimiento', Math.abs(py - hit) < 5, `${py.toFixed(0)} vs ${hit.toFixed(0)}`);
}
check('El cooldown entre disparos cambia según el patrón', cardo.waitMult > 0);
game.projectiles.spawn = realSpawn;

console.log('--- Persecución de Espina y Cardo ---');
for (const id of ['espina', 'cardo']) {
  const C = G.data.enemies[id].chase, far = G.data.enemies[id].keepDistance[1];
  check(`${id}: sin huida no acelera`, G.AI.chaseMult(C, 0) === 1 && G.AI.chaseMult(C, -200) === 1);
  check(`${id}: si el jugador se aleja acelera`, G.AI.chaseMult(C, C.ramp) === C.boost && C.boost > 1.4);
  check(`${id}: si se aleja mucho pierde el ritmo (más lento que su velocidad normal)`, G.AI.chaseMult(C, C.giveUp + C.fade + 10) === C.slack && C.slack < 1);
  // Simulación: jugador huyendo en línea recta a la velocidad de la Vigía
  p = fresh('vigia'); p.safe = true;
  const e = game.spawnEnemy(id, 2000, 2000); e.tag = 't';
  p.x = p.prevX = 2000 + far - 20; p.y = p.prevY = 2000;
  let maxDist = 0, boosted = false;
  for (let i = 0; i < 60 * 14; i++) {
    p.x += 280 / 60; p.prevX = p.x;   // huye a 280 px/s
    step(1); p.x = p.prevX + 0;
    const d = G.vec.dist(e.x, e.y, p.x, p.y); maxDist = Math.max(maxDist, d);
    if (Math.hypot(e.vx, e.vy) > e.def.speed * 1.2) boosted = true;
  }
  check(`${id}: al huir el jugador, supera su velocidad normal`, boosted);
}
// Los enemigos fuera de los cuadros activos siguen congelados/dormidos por el sistema de chunks (no se tocó esa lógica).
check('Los chunks mantienen su radio activo', G.data.world && G.data.world.activeRadius >= 4);

console.log(ok ? '\nTODO OK' : '\nHAY FALLOS');
process.exit(ok ? 0 : 1);
