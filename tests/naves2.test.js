// Segunda línea de naves: Tesla, Incinerador y Meteoro.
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

console.log('--- Tesla ---');
let p = fresh('tesla'); aim(0, -500);
const near = still(game.spawnEnemy('espina', p.x + 120, p.y)); near.maxHp = near.hp = 1000;
const far = still(game.spawnEnemy('espina', p.x - 500, p.y));
press('KeyQ'); step(30);
check('El campo eléctrico daña y repele', near.hp <= 965 && G.vec.dist(p.x, p.y, near.x, near.y) > 170, `hp=${near.hp.toFixed(0)}`);
check('Fuera del campo no hay daño', far.hp === far.maxHp);
check('Entra en recarga', p.cd.special > 0);

console.log('--- Incinerador ---');
p = fresh('incinerador');
check('Empieza con una torreta', p.turrets.length === 1);
check('Arsenal da hasta 4 torretas', new G.PlayerShip('incinerador', 0, 0, { arsenal: 3 }).turrets.length === 4 && G.data.upgradeAvailable('incinerador', 'arsenal'));
check('El Centinela sigue con una torreta; sus misiles le dan Arsenal', new G.PlayerShip('centinela', 0, 0, { arsenal: 3 }).turrets.length === 1 && G.data.upgradeAvailable('centinela', 'arsenal'));
p.turrets = [];
const a = still(game.spawnEnemy('strain', p.x + 150, p.y)), b = still(game.spawnEnemy('strain', p.x - 600, p.y));
press('KeyQ');
check('La explosión daña solo dentro del área', !a.alive && b.alive);
check('Recarga corta', p.cd.special > 0 && p.cd.special <= G.data.abilities.nova.cooldown);

console.log('--- Meteoro ---');
p = fresh('meteoro'); aim(500, 0);
check('Muchos misiles', p.missileAmmoMax === 14);
game.map.asteroids.push({ x: p.x + 150, y: p.y, radius: 40, rot: 0, spin: 0 }); game.map.grid.insert(game.map.asteroids[0]);
const e = still(game.spawnEnemy('espina', p.x + 320, p.y));
press('KeyQ');
check('Gana barras extra', p.ramT > 0 && p.ramHull > 0 && p.ramShield > 0);
const hull = p.hull, shield = p.shield;
p.takeDamage(100, game);
check('El daño gasta primero las barras extra', p.hull === hull && p.shield === shield);
keys.add('KeyD'); step(90); keys.delete('KeyD');
check('Destruye el asteroide', game.map.asteroids.length === 0);
check('Destruye al enemigo que embiste', !e.alive);
check('Va más rápida', p.vx > p.maxSpeed * 1.5, `vx=${p.vx.toFixed(0)}`);
step(60 * 4);
check('Al acabar, las barras extra se vacían', p.ramT === 0 && p.ramHull === 0 && p.ramShield === 0);
check('Sistemas alarga el modo bala', (() => { const s = new G.PlayerShip('meteoro', 0, 0, { systems: 2 }); G.Abilities.special(s, game); return s.ramT === 6; })());

console.log('--- Enlace (Tesla) ---');
p = fresh('tesla'); aim(0, -400);
const row = [0, 1, 2, 3, 4, 5].map((i) => { const k = still(game.spawnEnemy('espina', p.x + i * 90, p.y - 300)); k.maxHp = k.hp = 1000; return k; });
const lone = still(game.spawnEnemy('espina', p.x - 700, p.y - 300));
p.missileAmmo = 0; mouse[0] = true; step(1); mouse[0] = false; step(40);
const hit = () => row.filter((k) => k.hp < 1000).length;
check('Enlaza 4 enemigos cercanos', hit() === 4 && lone.hp === lone.maxHp, `n=${hit()}`);
check('Con varios, cada uno recibe el daño base', row.slice(0, 4).every((k) => 1000 - k.hp < 50), `${(1000 - row[0].hp).toFixed(0)}`);
G.PlayerWeapons.chain(lone, { link: p, dmg: 40 }, game);
check('Con uno solo, toda la energía va a él', lone.maxHp - lone.hp > 80, `${(lone.maxHp - lone.hp).toFixed(0)}`);
const [h0, h3, h4] = [row[0].hp, row[3].hp, row[4].hp];
row[0].takeDamage(100, game);
check('El daño a uno pasa a los enlazados', row[3].hp < h3 && h3 - row[3].hp < h0 - row[0].hp && row[4].hp === h4);
step(60 * 4); const h = row[3].hp; row[0].takeDamage(100, game);
check('El enlace caduca', row[3].hp === h);
check('Armamento sube el número enlazado', (() => {
  const s = new G.PlayerShip('tesla', 0, 0, { weapons: 2 });
  G.PlayerWeapons.chain(row[0], { link: s, dmg: 1 }, game);
  return row[0].link.group.length === 6;
})());

console.log('--- Vórtice ---');
p = fresh('vortice'); aim(600, 0);
const small = still(game.spawnEnemy('strain', p.x + 450, p.y + 180)), big = still(game.spawnEnemy('espina', p.x + 450, p.y - 180));
small.maxHp = small.hp = big.maxHp = big.hp = 1000; big.radius = 30;
press('KeyQ');
const x0 = p.vortex.x; step(30); const d1 = p.vortex.x - x0; step(30); const d2 = p.vortex.x - x0 - d1;
check('Sale rápido y frena', d1 > d2 * 2 && d1 + d2 < 450, `${d1.toFixed(0)} / ${d2.toFixed(0)}`);
step(90);
const moved = (k, y) => Math.abs(k.y - (p.y + y));
check('Atrae a los pequeños y mueve poco a los grandes', moved(small, 180) > 100 && moved(big, -180) < 80, `${moved(small, 180).toFixed(0)} / ${moved(big, -180).toFixed(0)}`);
check('Hace daño por segundo', small.hp < 1000 && big.hp < 1000);
step(60 * 3);
check('El vórtice se apaga', p.vortex === null);
const rnd = Math.random; Math.random = () => 0.1;
const shot = () => { p.hull = p.hullMax; p.shield = p.shieldMax; game.projectiles.spawn(p.x + 60, p.y, Math.PI, 600, 10, 500, 4, '#fff', G.TEAM_ENEMY); step(10); return p.shield === p.shieldMax; };
const bounced = shot(); Math.random = () => 0.9; const taken = !shot(); Math.random = rnd;
check('Repele un disparo según el azar', bounced && taken);

console.log('--- Misiles dobles, rayo y Colmena ---');
p = fresh('bastion'); aim(0, -500);
press('Space'); keys.add('Space'); step(1); keys.delete('Space');
check('El Bastión lanza guiado y grupo a la vez gastando una sola carga', game.missiles.count === 5 && p.missileAmmo === p.missileAmmoMax - 1,
  `misiles=${game.missiles.count} cargas=${p.missileAmmo}/${p.missileAmmoMax}`);
const b2 = new G.PlayerShip('bastion', 0, 0, { swarm: 2 });
check('Cada tipo se mejora por separado', b2.swarmCount === 6 && b2.swarmAoe === 1.5 && b2.missileAoe === 1 && b2.missileAmmoMax === 8);
p = fresh('centinela'); aim(0, -500);
check('Centinela: 200 de casco, 260 de velocidad y 3 cañones', p.hullMax === 200 && p.maxSpeed === 260 && p.cannons === 3);
press('Space'); keys.add('Space'); step(1); keys.delete('Space');
check('Centinela lanza guiado y grupo a la vez gastando una carga', game.missiles.count === 1 + p.swarmCount && p.missileAmmo === p.missileAmmoMax - 1, `misiles=${game.missiles.count}`);
for (const [lvl, n] of [[0, 3], [1, 4], [2, 5], [3, 5]]) {
  p = fresh('centinela'); const s5 = new G.PlayerShip('centinela', p.x, p.y, { cannons: lvl }), n0 = game.projectiles.count;
  G.PlayerWeapons.fireCannons(s5, game);
  check(`Cañones nivel ${lvl}: ${n} disparos`, s5.cannons === n && game.projectiles.count - n0 === n);
}
check('Solo el Centinela tiene la línea Cañones, de 2 niveles', G.data.shipOrder.filter((id) => G.data.upgradeAvailable(id, 'cannons')).join() === 'centinela' && G.data.upgradeMax('cannons') === 2);
p = fresh('umbral'); aim(0, -500);
const rayT = still(game.spawnEnemy('strain', p.x, p.y - 500)), mid = still(game.spawnEnemy('strain', p.x + 12, p.y - 250)),
  out = still(game.spawnEnemy('strain', p.x + 120, p.y - 250));
for (const e of [rayT, mid, out]) e.maxHp = e.hp = 1000;
keys.add('Space'); step(1); keys.delete('Space');
check('El rayo da de lleno al objetivo, menos a lo que cruza y nada a lo de fuera', rayT.hp === 910 && mid.hp === 965 && out.hp === 1000,
  `hp=${rayT.hp},${mid.hp},${out.hp}`);
const col = (up) => new G.PlayerShip('colmena', 0, 0, up, { type: 'avispa', count: 1 });
check('Colmena: 2 torretas, hasta 6', col().turrets.length === 2 && col({ turrets: 4 }).turrets.length === 6);
check('Colmena: vants +20 % (hasta +100 %) y reposición en la mitad de tiempo',
  col().drones.kind.hp === 36 && col().drones.kind.dmg === 6 && col({ hive: 4 }).drones.kind.hp === 60 && col().drones.deployTime === 3);
check('Sin Colmena no hay bonus', new G.PlayerShip('vigia', 0, 0, null, { type: 'avispa', count: 1 }).drones.kind.hp === 30);

console.log('--- Legionario espejo ---');
for (const [id, up] of [['tesla', null], ['incinerador', { arsenal: 3 }], ['meteoro', null], ['vortice', null]]) {
  p = fresh('vigia'); game.mirrorShip = id; game.mirrorUpgrades = up;
  const l = game.spawnEnemy('legionario2', p.x + 140, p.y);
  p.hull = p.hullMax = 1e9;
  l.mirror.specialCd = 0; step(5);
  check(`Copia el especial de ${id}`, l.mirror.specialCd > 0 && (id !== 'incinerador' || l.mirror.turrets.length === 4));
}
console.log(ok ? '\nTODO OK' : '\nHAY FALLOS');
process.exit(ok ? 0 : 1);
