// Enemigos del nivel 8: Cirial (reproducción por generaciones), Arpón rápido y Réplica inteligente.
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = process.argv[2] || path.join(__dirname, '..');
global.window = global;
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [...html.matchAll(/src="(js\/[^"]+)"/g)].map((m) => m[1])
  .filter((f) => !/main\.js|input\.js|loop\.js|debug\.js|starfield\.js|hud\.js|minimap\.js/.test(f));
for (const f of files) vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });

const input = {
  mouse: { x: 0, y: 0, worldX: 0, worldY: 0 },
  down: () => false, pressed: () => false, mouseDown: () => false, mousePressed: () => false,
  axis: () => ({ x: 0, y: 0 }), updateWorldMouse() {},
};
const cam = new G.Camera(); cam.resize(1600, 900);
const game = new G.Game(input, cam);
const dt = 1 / 60;
const step = (n) => { for (let i = 0; i < n; i++) { game.update(dt); cam.interpolate(1); } };
let ok = true;
const check = (name, cond, info) => { console.log((cond ? 'OK   ' : 'FALLA') + ' ' + name + (info ? '  ' + info : '')); ok = ok && !!cond; };
const fresh = () => {
  game.shipId = 'vigia'; game.level = 1; game.reset(); game.spawner.enabled = false;
  game.map.asteroids.length = 0; game.map.grid.clear(); game.enemies.length = 0; cam.interpolate(1);
  const p = game.player; p.hull = p.hullMax = 1e9; return p;
};
const spawn = (id, dx, dy) => { const p = game.player, e = game.spawnEnemy(id, p.x + dx, p.y + dy); e.face(p.x, p.y); return e; };
const cir = () => game.enemies.filter((e) => e.alive && e.defId === 'cirial');
const S = G.data.enemies.cirial.sow;

console.log('--- Cirial ---');
let p = fresh(), e = spawn('cirial', 1500, 0), moved = false, stopped = true, n0 = 0;
e.tag = 'ola';
for (let i = 0; i < 60 * 8 && !n0; i++) {
  step(1);
  if (Math.hypot(e.vx, e.vy) > 100) moved = true;
  if (e.cir.state === 'sow' && e.cir.t < 0.8) stopped = stopped && Math.hypot(e.vx, e.vy) < 1;
  n0 = cir().length - 1;
}
const kids = cir().filter((k) => k !== e);
check('Persigue, se detiene a incubar y expulsa 4 o 5 crías', moved && stopped && n0 >= 4 && n0 <= 5, `${n0} crías`);
check('Nacen pequeñas, sin recompensa y con la etiqueta de la madre',
  kids.every((k) => k.cir.gen === 2 && k.radius < e.radius * 0.35 && k.maxHp < e.maxHp * 0.1 && !k.credits && !k.research && k.tag === 'ola'));
step(120);
const still = kids.every((k) => k.cir.state === 'grow' && Math.hypot(k.vx, k.vy) < 30), r1 = kids[0].radius;
step(60);
check('Se detienen a incubar mientras crecen', still && kids[0].radius > r1);
step(60 * 3);
check('Maduran y persiguen', kids.every((k) => k.cir.state === 'chase' && Math.abs(k.cir.k - S.sizes[1]) < 1e-6 &&
  Math.abs(k.maxHp - e.maxHp * S.sizes[1] ** 2) < 1e-6));

// A su aire, con el jugador siempre lejos (no explotan) y quitando algunos para que haya sitio.
p = fresh(); e = spawn('cirial', 1500, 0);
let maxGen = 0, maxN = 0, badSow = false;
for (let i = 0; i < 60 * 90; i++) {
  step(1);
  const L = cir(); maxN = Math.max(maxN, L.length);
  for (const k of L) {
    maxGen = Math.max(maxGen, k.cir.gen);
    if (k.cir.gen === 4 && k.cir.state === 'sow') badSow = true;
    if (G.vec.dist(k.x, k.y, p.x, p.y) < 700) { k.x += 900; k.prevX = k.x; }
  }
  if (i % 600 === 599) L.filter((k) => k.cir.gen === 2).slice(0, 3).forEach((k) => { k.alive = false; });
}
check('Llega a la 4.ª generación, que no se reproduce, sin pasar del tope', maxGen === 4 && !badSow && maxN <= S.max, `gen ${maxGen}, máx ${maxN}`);
p = fresh(); e = spawn('cirial', 300, 0); G.AI.cirialInit(e, 4, 'chase'); G.AI.cirialResize(e, S.sizes[3]);
for (let i = 0; i < 300 && e.alive; i++) step(1);
const bl = game.hazards.list.find((h) => h.type === 'blast');
check('La 4.ª persigue y explota según su tamaño', !e.alive && bl && bl.r === 70 && bl.dmg === 25, bl ? `r ${bl.r}, daño ${bl.dmg}` : '');

console.log('--- Arpón ---');
p = fresh(); e = spawn('arpon', 1800, 0);
let tHit = 0;
for (let i = 1; i < 60 * 15 && !tHit; i++) { step(1); if (p.status.pullT > 0) tHit = i / 60; }
check('Desde 1800 px engancha al jugador en menos de 7 s', tHit > 0 && tHit < 7, `${tHit.toFixed(1)} s`);

console.log('--- Réplica ---');
for (const ship of ['vigia', 'bastion', 'tesla']) {
  p = fresh(); game.mirrorShip = ship; game.mirrorUpgrades = null; game.mirrorPlain = false;
  const V = G.data.enemies.legionario1, l = spawn('legionario2', 450, 0);
  const dps = G.Mirror.gunDps(l.mirror, l.def.legion) * l.mirror.gun, vDps = V.weapon.dmg * 2 / V.weapon.interval;
  check(`Copiando ${ship}: más casco y más daño que el Vástago`, l.maxHp > V.hp && dps > vDps, `casco ${l.maxHp}, ${dps.toFixed(0)} daño/s frente a ${vDps}`);
}
p = fresh(); game.mirrorShip = 'bastion';
let l = spawn('legionario2', 450, 0); step(2);
{ let top = 0; const x0 = p.x; p.x = p.prevX = l.x - 3000; for (let i = 0; i < 90; i++) { G.AI.kiteShooter(l, dt, game); top = Math.max(top, Math.hypot(l.vx, l.vy)); }
  check('Nunca más lenta que el jugador, aunque copie una nave lenta', l.def.speed < p.topSpeed && Math.abs(top - p.topSpeed) < 2, `${top.toFixed(0)}`);
  p.x = p.prevX = x0; }
const shots = game.projectiles.pool.active;
const face = () => { l.x = p.x + 450; l.y = p.y; l.vx = l.vy = 0; l.angle = Math.PI; shots.length = 0; };
face(); p.vx = 0; p.vy = 250; l.mirror.cycle = 0; l.mirror.fireCd = 0;
G.Mirror.update(l, dt, game, l.lg);
{ const c = shots.filter((b) => b.team === G.TEAM_ENEMY), vy = c.reduce((s, b) => s + b.vy, 0) / (c.length || 1);
  check('Dispara a donde va a estar el jugador', c.length > 0 && Math.abs(vy - 250) < 40, `vy ${vy.toFixed(0)}`); }
p.vy = 0;
let good = 0;
for (const off of [-8, 8]) {   // balas desde el jugador (hacia +x) que le dan descentradas: se aparta hacia su lado
  face(); l.lg.dodgeCd = 0; l.mirror.dashes = 0; l.lg.shieldT = 0;
  game.projectiles.spawn(l.x - 200, l.y - off, 0, 900, 1, 1000, 3, '#fff', G.TEAM_PLAYER);
  G.Mirror.update(l, dt, game, l.lg);
  if (l.vy * Math.sign(off) > 250) good++;
}
check('Esquiva las balas apartándose de su trayectoria', good === 2);
face(); l.lg.dodgeCd = 0; G.Mirror.update(l, dt, game, l.lg);
check('Sin peligro no malgasta la esquiva', l.lg.dodgeCd <= 0);
const T = l.def.legion.smart;
l.shieldHp = 0; l.mirror.retreatCd = l.mirror.retreatT = 0; G.Mirror.tactics(l, dt, game, T);
check('Sin escudo se retira a recuperarlo', l.def.keepDistance === T.far);
l.shieldHp = l.shieldMax; G.Mirror.tactics(l, dt, game, T);
const mid = l.def.keepDistance === T.mid;
p.shield = 0; p.hull = p.hullMax * 0.2; G.Mirror.tactics(l, dt, game, T);
check('Con escudo vuelve, y se echa encima de un jugador débil', mid && l.def.keepDistance === T.near);
p = fresh(); game.mirrorPlain = true; l = spawn('legionario2', 450, 0); game.mirrorPlain = false;
check('En la arena S6 conserva el casco de la nave copiada', l.maxHp === G.data.ships.bastion.hull);

console.log('--- Guardado ---');
{ const st = G.Save.memoryStorage(), a = new G.Progress(st); a.data.codex.bulbo = 7; a.save();
  const b = new G.Progress(st);
  check('Las bajas del antiguo Bulbo pasan al Cirial', b.data.codex.cirial === 7 && !b.data.codex.bulbo); }
console.log(ok ? '\nTODO OK' : '\nHAY FALLOS');
process.exit(ok ? 0 : 1);
