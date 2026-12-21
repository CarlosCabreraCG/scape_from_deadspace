// Prueba sin navegador de la Fase 3 (sistemas del jugador). Reutiliza el arnés de las fases anteriores.
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = process.argv[2] || path.join(__dirname, '..');
global.window = global;
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [...html.matchAll(/src="(js\/[^"]+)"/g)].map((m) => m[1])
  .filter((f) => !/main\.js|input\.js|loop\.js|debug\.js|starfield\.js|hud\.js|minimap\.js/.test(f));
for (const f of files) vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });

const keys = new Set(), pressedOnce = new Set(); const mouse = [false, false, false], mousePr = [false, false, false];
const input = {
  mouse: { x: 0, y: 0, worldX: 0, worldY: 0 },
  down: (c) => keys.has(c), pressed: (c) => pressedOnce.has(c),
  mouseDown: (b) => mouse[b], mousePressed: (b) => mousePr[b],
  axis() { return { x: (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0), y: (keys.has('KeyS') ? 1 : 0) - (keys.has('KeyW') ? 1 : 0) }; },
  updateWorldMouse() {},
};
const cam = new G.Camera(); cam.resize(1600, 900);
const game = new G.Game(input, cam);
const dt = 1 / 60;
const step = (n) => { for (let i = 0; i < n; i++) { game.update(dt); cam.interpolate(1); pressedOnce.clear(); mousePr.fill(false); } };
const press = (c) => { pressedOnce.add(c); step(1); };
let ok = true;
const check = (name, cond, info) => { console.log((cond ? 'OK   ' : 'FALLA') + ' ' + name + (info ? '  ' + info : '')); ok = ok && cond; };
// Partida limpia en una zona sin asteroides, con la nave elegida.
const fresh = (ship) => {
  game.shipId = ship; game.reset(); game.spawner.enabled = false; game.map.asteroids.length = 0; game.map.grid.clear();
  cam.interpolate(1); return game.player;
};
const aim = (dx, dy) => { const p = game.player; input.mouse.worldX = p.x + dx; input.mouse.worldY = p.y + dy; p.angle = Math.atan2(dy, dx); };
const still = (e) => { e.def = Object.assign({}, e.def, { speed: 0, accel: 0, weapon: null }); return e; };

console.log('--- Naves ---');
for (const id of G.data.shipOrder) {
  game.shipId = id; game.reset();
  const p = game.player, s = G.data.ships[id];
  check(`${s.name}: stats y sistemas cargados`, p.hullMax === s.hull && p.cannons === s.cannons && !!p.drones === !!s.systems.drones,
    Object.keys(s.systems).join(',') || '(sin sistemas)');
}

console.log('--- Misiles ---');
let p = fresh('lanza'); aim(0, -600);
const tgt = still(game.spawnEnemy('espina', p.x + 150, p.y - 500));
keys.add('Space'); step(1); keys.delete('Space');
check('Espacio lanza un misil y gasta munición', game.missiles.count === 1 && p.missileAmmo === 7);
step(120);
check('El misil sigue al objetivo y lo destruye (45 > 30 HP)', !tgt.alive);
const a1 = still(game.spawnEnemy('strain', p.x, p.y - 400)), a2 = still(game.spawnEnemy('strain', p.x + 40, p.y - 400));
a1.maxHp = a1.hp = 100; a2.maxHp = a2.hp = 100;
aim(0, -400); keys.add('Space'); step(1); keys.delete('Space'); step(90);
check('Daño directo 45 + área 40 al vecino', a1.hp + a2.hp === 200 - 85, `hp=${a1.hp},${a2.hp}`);
p.missileAmmo = 0; p.missileReloadT = 0; step(Math.round(60 * (G.data.weapons.missile.reload + 0.05)));
check(`Recarga 1 misil cada ${G.data.weapons.missile.reload} s`, p.missileAmmo === 1);
p.applyStatus('emp', { duration: 3 }); keys.add('Space'); step(5); keys.delete('Space');
check('EMP bloquea los misiles', p.missileAmmo >= 1 && game.missiles.count === 0);

console.log('--- Torreta ---');
p = fresh('centinela'); aim(0, -500);
const ts = still(game.spawnEnemy('strain', p.x + 300, p.y + 100));
step(90);
check('La torreta destruye un enemigo cercano sin disparar a mano', !ts.alive);
const ts2 = still(game.spawnEnemy('strain', p.x + 300, p.y)); p.applyStatus('disable', { duration: 5 }); step(60);
check('Inhabilitada, la torreta no dispara', ts2.alive && ts2.hp === ts2.maxHp);

console.log('--- Boost ---');
p = fresh('cefiro'); aim(500, 0);
p.applyStatus('slow', { duration: 5, mult: 0.6 });
press('ShiftLeft');
check('Boost quita la ralentización', p.status.slowT === 0 && p.boosting);
keys.add('KeyD'); step(60);
check('Boost: velocidad máxima ×1,8', Math.abs(p.vx - 360 * 1.8) < 2, `vx=${p.vx.toFixed(0)}`);
step(150); keys.delete('KeyD');
check('El boost termina a los 2,5 s', !p.boosting);
check('Ralentización no se aplica durante el boost', (() => { p.boostT = 1; return !p.applyStatus('slow', { duration: 2, mult: 0.5 }); })());

console.log('--- Teletransporte ---');
p = fresh('umbral'); aim(1, 0); const x0 = p.x, y0 = p.y; p.vx = 0;
press('KeyE');
check('Salta 320 px en la dirección a la que apunta', Math.abs(p.x - x0 - 320) < 8 && Math.abs(p.y - y0) < 1, `dx=${(p.x - x0).toFixed(0)}`);
check('Inmunidad breve y enfriamiento de 6 s', p.immuneT > 0 && p.cd.teleport > 5.9);
check('Durante la inmunidad no recibe daño', !p.takeDamage(50, game, false) && p.hull === p.hullMax);
p = fresh('umbral');
game.map.asteroids.push({ x: p.x + 250, y: p.y, r: 60, radius: 60 }); game.map.grid.insert(game.map.asteroids[0]);
aim(1, 0); press('KeyE');
check('No aterriza dentro de un asteroide', G.vec.dist(p.x, p.y, game.map.asteroids[0].x, game.map.asteroids[0].y) >= 60 + p.hitRadius);
p = fresh('umbral'); aim(1, 0); p.applyStatus('pull', { duration: 2, x: p.x - 500, y: p.y, speed: 450 }); step(10);
check('Atraído: se mueve hacia el punto de atracción', p.vx < -400);
press('KeyE');
check('El teletransporte rompe la atracción', p.status.pullT === 0);

console.log('--- Escudo activable (Q) ---');
p = fresh('bastion');
const near1 = still(game.spawnEnemy('espina', p.x + 60, p.y));
press('KeyQ');
check('Q: invulnerable', p.shieldQT > 0 && !p.takeDamage(80, game, false) && p.hull === p.hullMax);
check('Q: empuja a los enemigos cercanos', G.vec.dist(p.x, p.y, near1.x, near1.y) >= 150);
step(60 * 3);
check('Q dura 2,5 s', p.shieldQT === 0);
p.cd.shield = 0; p.applyStatus('disable', { duration: 5 });
check('Inhabilitado: no se puede activar Q', !G.Abilities.activeShield(p, game));
p.shield = 80; p.takeDamage(20, game, false);
check('Inhabilitado: el escudo pasivo no absorbe', p.shield === 80 && p.hull < p.hullMax);

console.log('--- Bot de reparación ---');
p = fresh('bastion'); p.hull = 100; step(60 * 2);
check('Fuera de combate: ~4 HP/s', Math.abs(p.hull - 108) < 0.5, `hull=${p.hull.toFixed(1)}`);
p.hull = 100; still(game.spawnEnemy('strain', p.x + 500, p.y)); step(60 * 2);
check('En combate: ~1,5 HP/s', Math.abs(p.hull - 103) < 0.5, `hull=${p.hull.toFixed(1)}`);
p.hull = 0.6 * p.hullMax - 1; step(60 * 5);
check('En combate: tope del 60 %', Math.abs(p.hull - 0.6 * p.hullMax) < 0.01, `hull=${p.hull.toFixed(1)}/${p.hullMax}`);

console.log('--- Vants ---');
p = fresh('colmena'); aim(0, -500); step(60);
const dr = p.drones;
check('Empieza con 4 vants orbitando', dr.count === 4 && dr.list.every((d) => d.state === 'orbit'));
check('Orbitan a ~70 px', dr.list.every((d) => Math.abs(G.vec.dist(p.x, p.y, d.x, d.y) - 70) < 12));
const far = still(game.spawnEnemy('espina', p.x + 450, p.y)); far.maxHp = far.hp = 500;
step(30);
check('Con R en OFF no persiguen (enemigo lejos)', dr.list.every((d) => d.state === 'orbit'));
press('KeyR');
check('R activa el automático', dr.auto);
step(5);
check('Automático: atacan al enemigo visible más cercano', dr.list.every((d) => d.state === 'attack' && d.target === far));
step(120);
check('Los vants le hacen daño', far.hp < 500, `hp=${far.hp}`);
press('KeyR'); step(2);
check('R en OFF: los que atacaban en automático vuelven a orbitar', dr.list.every((d) => d.state === 'orbit'));

// Clic derecho: el de más vida cerca del clic
p = fresh('colmena'); aim(0, -500); step(30);
const e1 = still(game.spawnEnemy('espina', p.x + 300, p.y - 300)); e1.hp = 20;
const e2 = still(game.spawnEnemy('espina', p.x + 380, p.y - 300)); e2.hp = 28;
const e3 = still(game.spawnEnemy('espina', p.x + 900, p.y - 300)); e3.hp = 30; // fuera del radio de 180
input.mouse.worldX = p.x + 310; input.mouse.worldY = p.y - 300; mousePr[2] = true; step(1);
const attackers = p.drones.list.filter((d) => d.state === 'attack');
check('Clic derecho manda UN vant', attackers.length === 1);
check('…contra el de más vida a <180 px del clic (no el más cercano)', attackers[0] && attackers[0].target === e2);
for (let i = 0; i < 3; i++) { mousePr[2] = true; step(1); }
check('4 clics = 4 vants enviados', p.drones.list.every((d) => d.state === 'attack'));
const oldest = p.drones.list.reduce((a, b) => (a.attackSince <= b.attackSince ? a : b));
input.mouse.worldX = e3.x; input.mouse.worldY = e3.y; mousePr[2] = true; step(1);
check('Sin vants libres se reasigna el que lleva más tiempo atacando', oldest.target === e3);
e2.die(game, true); step(2);
const freed = p.drones.list.filter((d) => d.state === 'orbit').length;
check('Al morir el objetivo, sus vants vuelven a orbitar', freed >= 1, `libres=${freed}`);

// Intercepción, destrucción y reposición
p = fresh('colmena'); step(30);
const d0 = p.drones.list[0];
// El disparo sale justo al lado del vant y va hacia él (el vant se mueve en órbita).
const nx = d0.x + d0.vx / 60, ny = d0.y + d0.vy / 60;
game.projectiles.spawn(nx - 8, ny, 0, 450, 8, 100, 5, '#fff', G.TEAM_ENEMY);
step(1);
check('Un vant intercepta un disparo enemigo', d0.hp === 22, `hp=${d0.hp}`);
p.drones.damage(d0, 100, game); step(1);
check('Vant destruido desaparece', p.drones.count === 3);
step(60 * 6 + 5);
check('Se repone uno a los 6 s', p.drones.count === 4);
const dk = p.drones.list[0];
const k = still(game.spawnEnemy('strain', dk.x + dk.vx / 60, dk.y + dk.vy / 60));
const hpBefore = p.hull;
step(1);
check('…y no daña a la nave', p.hull === hpBefore);
check('Un Strain que choca con un vant explota contra él', !k.alive);

// Inhabilitado: vants quietos y sin disparar
p = fresh('colmena'); step(30);
press('KeyR');
const de = still(game.spawnEnemy('espina', p.x + 200, p.y)); de.maxHp = de.hp = 500;
p.applyStatus('disable', { duration: 3 });
const rel0 = p.drones.list.map((d) => [d.x - p.x, d.y - p.y]);
step(60);
const rel1 = p.drones.list.map((d) => [d.x - p.x, d.y - p.y]);
check('Inhabilitados: los vants quedan inmóviles junto a la nave', rel0.every((r, i) => Math.abs(r[0] - rel1[i][0]) < 0.01 && Math.abs(r[1] - rel1[i][1]) < 0.01));
check('Inhabilitados: no disparan', de.hp === 500);
mousePr[2] = true; input.mouse.worldX = de.x; input.mouse.worldY = de.y; step(1);
check('Inhabilitados: ignoran las órdenes', p.drones.list.every((d) => d.state !== 'attack' || d.target !== de || d.frozen));
step(60 * 3);
check('Al acabar, vuelven a actuar', p.drones.list.some((d) => d.state === 'attack'));

console.log('--- Ralentización ---');
p = fresh('vigia'); aim(500, 0); p.applyStatus('slow', { duration: 3, mult: 0.6 });
keys.add('KeyD'); step(90); keys.delete('KeyD');
check('Ralentizado: velocidad máxima ×0,6', Math.abs(p.vx - 280 * 0.6) < 2, `vx=${p.vx.toFixed(0)}`);

console.log('--- Rendimiento ---');
p = fresh('aurora'); p.hull = p.hullMax = 1e9; press('KeyR');
for (let i = 0; i < 300; i++) game.spawnEnemy(i % 3 ? 'strain' : 'espina', p.x + Math.cos(i) * (500 + i), p.y + Math.sin(i) * (500 + i));
keys.add('Space'); mouse[0] = true;
const t0 = process.hrtime.bigint(); step(300); const ms = Number(process.hrtime.bigint() - t0) / 1e6 / 300;
keys.delete('Space'); mouse[0] = false;
check('300 enemigos + vants + misiles < 4 ms/paso', ms < 4, `${ms.toFixed(2)} ms/paso`);

console.log(ok ? '\nTODO OK' : '\nHAY FALLOS');
process.exit(ok ? 0 : 1);
