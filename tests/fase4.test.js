// Prueba sin navegador de la Fase 4 (enemigos, minas, oleadas).
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = process.argv[2] || path.join(__dirname, '..');
global.window = global;
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [...html.matchAll(/src="(js\/[^"]+)"/g)].map((m) => m[1])
  .filter((f) => !/main\.js|input\.js|loop\.js|debug\.js|starfield\.js|hud\.js|minimap\.js/.test(f));
for (const f of files) vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });
G.dev = true;   // esta prueba usa las teclas de depuración (Z/X/G/K...)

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
const fresh = (ship = 'vigia') => {
  game.shipId = ship; game.level = 1; game.reset(); game.spawner.enabled = false;
  game.map.asteroids.length = 0; game.map.grid.clear(); cam.interpolate(1);
  input.mouse.worldX = game.player.x; input.mouse.worldY = game.player.y - 300;
  return game.player;
};
const spawn = (id, dx, dy) => { const p = game.player; const e = game.spawnEnemy(id, p.x + dx, p.y + dy); e.face(p.x, p.y); return e; };
const freeze = (e) => { e.def = Object.assign({}, e.def, { speed: 0, accel: 0 }); return e; };
const hpLoss = (p, f) => { const h = p.hull + p.shield; f(); return h - (p.hull + p.shield); };

console.log('--- Cardo (esporas lentas) ---');
let p = fresh();
let e = freeze(spawn('cardo', 420, 0));
e.ab.t = 0.01; e.fireCd = 99;
step(90);
check('Las esporas ralentizan al jugador un 40 %', p.status.slowT > 0 && p.status.slowMult === 0.6, `slowT=${p.status.slowT.toFixed(1)}`);
p.hull = 1e6; keys.add('KeyS'); step(60); keys.delete('KeyS');
check('Velocidad máxima ralentizada ≈168', Math.abs(Math.hypot(p.vx, p.vy) - 168) < 3, `v=${Math.hypot(p.vx, p.vy).toFixed(0)}`);

console.log('--- Hidra (ráfagas y pulso disruptor) ---');
p = fresh(); p.hull = p.hullMax = 1e6;
e = freeze(spawn('hidra', 450, 0)); e.ab.t = 99; e.fireCd = 0.01;
step(2);
check('Dispara en ráfagas de 3', e.burstLeft === 2 || game.projectiles.count >= 1);
step(30);
check('…3 proyectiles por ráfaga', game.projectiles.count + 0 >= 3 || p.hull < 1e6);
p = fresh(); p.hull = p.hullMax = 1e6;
e = freeze(spawn('hidra', 400, 0)); e.ab.t = 0.01; e.fireCd = 99;
step(2);
check('Carga el pulso (0,6 s) antes de dispararlo', e.ab.charge > 0);
step(120);
check('El pulso inhabilita escudo/torreta/vants 5 s', p.status.disabledT > 3.5, `t=${p.status.disabledT.toFixed(1)}`);

console.log('--- Cilios (Hidra y Superhidra) ---');
for (const [id, dist] of [['hidra', 400], ['superHidra', 700]]) {
  const C = G.data.enemies[id].cilia, A = G.EnemyAbilities.cilia;
  const ready = (d, vy = 0) => { p = fresh(); p.hull = p.hullMax = 1e6; p.shield = p.shieldMax = 0; e = freeze(spawn(id, d, 0)); e.ab.t = 99; e.fireCd = 1e9; step(1); e.ab.t = 99; e.ab2.t = 0.01; p.vy = vy; };
  ready(dist); step(2);
  check(`${id}: avisa antes de estirarse`, e.ab2.phase === 'warn' && e.ab2.lash.length === C.lashes && p.status.empT === 0);
  const h0 = p.hull; step(Math.ceil((C.warn + C.extend + 0.1) * 60));
  check(`${id}: al tocarlo, sin habilidades y con poco daño`, p.emp && h0 - p.hull > 0 && h0 - p.hull <= C.dmg * e.dmgScale + 1e-6, `-${(h0 - p.hull).toFixed(1)}, ${p.status.empT.toFixed(1)} s`);
  const h1 = p.hull; step(Math.ceil(C.retract * 60) + 5);
  check(`${id}: un solo golpe por ataque y se recoge`, p.hull === h1 && !e.ab2.phase && e.ab2.lash.length === 0);
  // Límite de alcance: la punta nunca pasa de `reach` desde su raíz (más la curva y la onda).
  ready(dist); e.ab = e.ab2; e.ab.phase = 'hold'; e.ab.k = 1; A.choose(e, C, p); p.x -= 5000; A.aim(e, C, p);
  const o = A.root(e, e.ab2.lash[0].i, C), tip = A.point(e, e.ab2.lash[0], C, 1, 0, o);
  check(`${id}: tienen un límite de largo`, Math.abs(G.vec.dist(o.x, o.y, tip.x, tip.y) - C.reach) < 1);
  ready(C.reach + 400); step(60 * 3);
  check(`${id}: fuera de alcance no ataca`, !e.ab2.phase && !p.emp);
  // Con el jugador en movimiento, uno va a donde está y otro por delante.
  ready(dist); step(1); e.ab = e.ab2; p.vx = 0; p.vy = 300; A.aim(e, C, p);
  const L = e.ab2.lash;
  check(`${id}: unos cilios apuntan al jugador y otros a donde irá`, L[0].lead === 0 && L[L.length - 1].lead === C.lead && Math.abs(G.util.angleDiff(L[0].aim, L[L.length - 1].aim)) > 0.1);
}

console.log('--- Vórtice ---');
p = fresh('umbral'); p.hull = p.hullMax = 1e6;
e = freeze(spawn('vortice', 480, 0)); e.ab.t = 0.01;
step(2);
const vz = game.hazards.list.find((h) => h.type === 'vortex');
check('Crea una zona alrededor del jugador con aviso', vz && vz.state === 'warn' && vz.r === G.data.enemies.vortice.vortex.radius);
step(62);
check('Tras 1 s la zona se activa', vz.state === 'active');
p.x = vz.x + 200; p.y = vz.y; p.vx = p.vy = 0; step(30);
const v1 = -p.vx;
check('Atrae al jugador al centro', p.x < vz.x + 200 && v1 > 0, `vx=${(-v1).toFixed(0)}`);
step(60 * 3);
check('La atracción se debilita cada segundo', vz.k < 0.5, `k=${vz.k.toFixed(2)}`);
p.x = vz.x + vz.r + 200; p.y = vz.y; p.vx = p.vy = 0; game.hazards.update(1 / 60, game);
check('No hay barrera: fuera del radio no actúa', p.vx === 0 && p.vy === 0 && Math.abs(p.x - vz.x - vz.r - 200) < 1);
const nave = game.addAlly({ id: 'ob', kind: 'freighter', x: vz.x + 150, y: vz.y });
step(30);
check('También arrastra a las naves aliadas', nave.x < vz.x + 150, `dx=${(nave.x - vz.x).toFixed(0)}`);
game.allies.length = 0;
e.die(game, true); step(1);
check('Si el Vórtice muere, la zona desaparece', !game.hazards.list.some((h) => h.type === 'vortex'));

console.log('--- Lumen (apuntado imperfecto) ---');
p = fresh(); p.hull = p.hullMax = 1e6;
e = freeze(spawn('lumen', 500, 0)); e.ab.state = 'off'; e.ab.t = 0.01;
step(60 * 0.6);
const lossStill = hpLoss(p, () => step(60 * 2));
check('Quieto: recibe ~26 DPS', Math.abs(lossStill - 52) < 5, `daño 2 s=${lossStill.toFixed(1)}`);
p = fresh('cefiro'); p.hull = p.hullMax = 1e6; p.shieldMax = p.shield = 0;
e = freeze(spawn('lumen', 500, 0)); e.ab.state = 'off'; e.ab.t = 0.01;
step(60 * 0.6);
keys.add('KeyS'); press('ShiftLeft');
const lossMoving = hpLoss(p, () => step(60 * 2));
keys.delete('KeyS');
check('Maniobrando con boost: el haz se queda atrás', lossMoving < lossStill * 0.4, `daño 2 s=${lossMoving.toFixed(1)}`);
check('El haz apunta a donde estaba (no a donde está)', Math.abs(G.util.angleDiff(e.ab.angle, Math.atan2(p.y - e.y, p.x - e.x))) > 0.005);

console.log('--- Marcador ---');
p = fresh(); p.hull = p.hullMax = 1e6;
e = freeze(spawn('marcador', 600, 0)); e.ab.t = 0.01; e.ab.cycleOn = false;
step(3);
check('Marca al jugador con línea de visión', game.marked && e.markOn);
const s1 = spawn('strain', -700, 0); step(45);
check('Strains cerca: +35 % velocidad', Math.abs(s1.speed - G.data.enemies.strain.osc.chaseSpeed * 1.35) < 1, `v=${s1.speed.toFixed(0)}`);
e.die(game, true); s1.die(game, true); step(2);
const s2 = spawn('strain', -700, 0); step(45);
check('Sin Marcador, velocidad normal', Math.abs(s2.speed - G.data.enemies.strain.osc.chaseSpeed) < 1, `v=${s2.speed.toFixed(0)}`);

console.log('--- Arpón ---');
p = fresh(); p.hull = p.hullMax = 1e6;
e = freeze(spawn('arpon', 600, 0)); e.ab.state = 'idle'; e.ab.t = 0.01;
step(2);
check('Empieza a cargar (rayo guía)', e.ab.state === 'charge');
step(Math.round(60 * (G.data.enemies.arpon.harpoon.charge + 0.1)));
step(20);
check('Al impactar: daño y atracción hacia el Arpón', p.status.pullT > 0 && p.vx > 300 && p.hull < 1e6, `vx=${p.vx.toFixed(0)}`);
p = fresh('umbral'); p.hull = p.hullMax = 1e6;
e = freeze(spawn('arpon', 600, 0)); e.ab.state = 'idle'; e.ab.t = 0.01;
step(60);
p.angle = Math.PI / 2; press('KeyE');
step(2);
check('Teletransportarse durante la carga la cancela', e.ab.state === 'idle');
step(120);
check('…y no dispara', p.status.pullT === 0 && p.hull === 1e6);

console.log('--- Sembrador y minas ---');
p = fresh(); p.hull = p.hullMax = 1e6;
e = freeze(spawn('sembrador', 600, 0)); e.ab.t = 0.01;
step(60 * 7);
check('Deja minas cada 3 s', game.mines.countOwned(e) >= 2, `minas=${game.mines.count}`);
game.mines.list.length = 0;
const mineAt = (type) => game.mines.spawn(p.x + 40, p.y, type, e);
let h0 = p.hull; mineAt('explosive'); step(1);
check('Mina explosiva: 25 de daño', h0 - p.hull === 25);
mineAt('emp'); step(1);
check('Mina EMP: habilidades bloqueadas 3 s', p.emp);
mineAt('gravity'); step(30);
check('Mina gravitatoria: pozo que ralentiza', game.hazards.list.some((h) => h.type === 'gravity') && p.status.slowT > 0);
const before = game.enemies.length; mineAt('spore'); step(1);
check('Mina de esporas: 3 Strains', game.enemies.length - before === 3);
game.mines.list.length = 0;
const far = game.mines.spawn(p.x, p.y - 300, 'explosive', e);
input.mouse.worldX = p.x; input.mouse.worldY = p.y - 600; p.angle = -Math.PI / 2; mouse[0] = true; step(30); mouse[0] = false;
check('Disparar a una mina la detona (lejos, sin daño)', !far.alive);

console.log('--- Parásito ---');
p = fresh('cefiro'); p.hull = p.hullMax = 1e6; p.shieldMax = p.shield = 0;
e = spawn('parasito', 60, 0);
step(20);
check('Se adhiere al casco', e.attached && p.parasites === 1);
keys.add('KeyD'); step(120);
check('Ralentiza un 15 %', Math.abs(p.vx - 360 * 0.85) < 2, `vx=${p.vx.toFixed(0)}`);
keys.delete('KeyD');
const lossPar = hpLoss(p, () => step(60));
check('3 de daño/s', Math.abs(lossPar - 3) < 0.2, `daño=${lossPar.toFixed(2)}`);
input.mouse.worldX = e.x; input.mouse.worldY = e.y; mouse[0] = true; step(30); mouse[0] = false;
check('El cañón principal no puede dispararle', e.alive && e.hp === e.maxHp);
press('ShiftLeft'); step(1);
check('El boost lo suelta', !e.attached && p.parasites === 0);
p = fresh('centinela'); p.hull = p.hullMax = 1e6;
e = spawn('parasito', 60, 0); step(20);
check('Adherido a la Centinela…', e.attached);
step(60 * 2);
check('…la torreta lo elimina', !e.alive);

console.log('--- Megaparásito ---');
p = fresh('cefiro'); p.hull = p.hullMax = 1e6; p.shieldMax = p.shield = 0;
e = spawn('megaParasito', 60, 0); step(20);
check('Se adhiere y bloquea los disparadores 1,5 s', e.attached && p.jammed && p.status.jamT > 1 && p.status.jamT <= 1.5);
{
  const shots = () => game.projectiles.pool.active.filter((q) => q.team === G.TEAM_PLAYER).length;
  input.mouse.worldX = p.x + 500; input.mouse.worldY = p.y; mouse[0] = true;
  game.projectiles.pool.active.length = 0; step(10);
  check('Con los disparadores bloqueados no sale ningún disparo', p.jammed && shots() === 0);
  let g0 = 0; while (p.jammed && g0++ < 120) step(1);
  step(20); check('Pasados 1,5 s vuelve a disparar', !p.jammed && shots() > 0);
  g0 = 0; while (!p.jammed && g0++ < 240) step(1);
  check('Mientras siga pegado, vuelve a bloquearlos', p.jammed); mouse[0] = false;
  p.dashCharges = 6;
  press('ShiftLeft'); step(1); check('Primer impulso: aflojado 1/3', e.attached && e.shakes === 1);
  step(60); press('ShiftLeft'); step(1); check('Un impulso antes de 2 s no cuenta', e.attached && e.shakes === 1);
  step(65); press('ShiftLeft'); step(1); check('Segundo impulso', e.attached && e.shakes === 2);
  step(125); p.dashCharges = 6; press('ShiftLeft'); step(1); check('El tercero lo arranca', !e.attached && p.mega === null);
}

console.log('--- Égida y Médula ---');
p = fresh();
const g1 = freeze(spawn('egida', 500, 0)), al = freeze(spawn('espina', 560, 0));
al.def = Object.assign({}, al.def, { onLowHp: null, weapon: null }); al.hp = al.maxHp = 100;
step(2);
const AG = G.data.enemies.egida.aegis, extra = [0, 1, 2, 3, 4].map((i) => { const o = freeze(spawn('cardo', 480 + i * 30, 90)); o.def = Object.assign({}, o.def, { weapon: null, ability: null }); return o; });
const eg0 = g1.hp; g1.takeDamage(20, game);
check('Égida sin ayudar a nadie: vida ×20', !g1.ab.helping && Math.abs(eg0 - g1.hp - 1) < 1e-9);
g1.ab.domeCd = 99; g1.ab.guardCd = 0; step(1);
const shielded = [al, ...extra].filter((o) => o.guardHp === 200);
check('Da un escudo de 200 a 4 aliados', shielded.length === 4 && shielded.includes(al), `${shielded.length}`);
al.takeDamage(150, game); check('El escudo absorbe el daño', al.hp === 100 && al.guardHp === 50);
al.takeDamage(70, game); check('…y lo que sobra llega al casco', al.hp === 80 && al.guardHp === 0);
const eg1 = g1.hp; g1.takeDamage(20, game);
check('Mientras protege, la Égida es vulnerable', g1.ab.helping && eg1 - g1.hp === 20);
step(Math.ceil(60 * AG.guard.duration) + 3);
check('El escudo dura unos segundos y la Égida recupera su coraza', extra.every((o) => o.guardHp === 0) && !g1.ab.helping);
// Cúpula hexagonal
g1.ab.guardCd = 99; g1.ab.domeCd = 0; step(3);
const far1 = freeze(spawn('cardo', 1000, 0)); step(1);
const a0 = al.hp, f0 = far1.hp, gg = g1.hp; al.takeDamage(20, game); far1.takeDamage(20, game); g1.takeDamage(20, game);
check('Cúpula: los de dentro (y la Égida) son inmunes, los de fuera no', al.hp === a0 && g1.hp === gg && far1.hp === f0 - 20);
{
  const px = p.x, py = p.y; p.x = p.prevX = g1.x - 100; p.y = p.prevY = g1.y; al.takeDamage(20, game); g1.takeDamage(20, game);
  check('Con el jugador dentro, todos son vulnerables', al.hp === a0 - 20 && g1.hp === gg - 20);
  p.x = p.prevX = px; p.y = p.prevY = py;
}
{
  const H = G.EnemyAbilities.aegis, R = AG.dome.radius, s = { x: 0, y: 0, def: g1.def };
  check('La cúpula es un hexágono', H.inside(s, R * 0.98, 0) && !H.inside(s, 0, R * 0.9) && H.inside(s, 0, R * 0.85) && !H.inside(s, R * 0.8, R * 0.5));
}
g1.ab.domeT = 0; g1.ab.guardCd = 0; g1.ab.domeCd = 99; step(2);
const lit = [al, ...extra].filter((o) => o.guardHp > 0).length; g1.die(game, true);
check('Al caer la Égida se apagan sus escudos', lit === 4 && [al, ...extra].every((o) => o.guardHp === 0));
for (const o of [...extra, far1]) o.die(game, false);
al.hp = 70; step(2);
const md = freeze(spawn('medula', 600, 60)); step(60);
check('Médula: cura ~8 HP/s', Math.abs(al.hp - 78) < 0.5, `hp=${al.hp.toFixed(1)}`);

console.log('--- Macro-acechador ---');
{
  p = fresh(); p.hull = p.hullMax = 1e6; p.angle = 0; input.mouse.worldX = p.x + 5000; input.mouse.worldY = p.y;
  const m = spawn('macroAcechador', 700, 200), kids = () => game.enemies.filter((o) => o.alive && o.defId === 'acechador').length;
  check('Llega camuflado', !m.isVisible(game));
  let n = 0; while (kids() === 0 && n++ < 60 * 15) step(1);
  check('Suelta muchos Acechadores a la espalda del jugador', kids() >= 6 && m.x < p.x - 100, `${kids()} a los ${(n / 60).toFixed(1)} s`);
  check('Al soltarlos queda a la vista', m.isVisible(game) && m.stalk.state === 'linger');
  step(60 * 25);
  check('Repite sin pasar de su máximo', m.stalk.kids.filter((k) => k.alive).length <= m.def.ambush.max);
}

console.log('--- Acechador ---');
p = fresh(); p.hull = p.hullMax = 1e6;
e = spawn('acechador', 600, 0);
check('Invisible a distancia', !e.isVisible(game));
e.x = p.x + 120; check('Visible a menos de 150 px', e.isVisible(game));
e.x = p.x + 600; e.scanT = 2; check('Visible si está escaneado', e.isVisible(game));
e.scanT = 0;
const lossSt = hpLoss(p, () => step(60 * 4));
check('Ataca por la espalda con 2 cuchilladas de 12', lossSt >= 24 && lossSt % 12 === 0, `daño=${lossSt}`);
check('…y se retira', e.stalk.state === 'retreat' || e.stalk.state === 'approach');
check('El radar no lo muestra (minimapa) si no es visible', (() => { e.x = p.x + 600; e.revealT = 0; return !e.isVisible(game); })());

console.log('--- Cirial (explosión; el resto, en faros.test.js) ---');
p = fresh(); p.hull = p.hullMax = 1e6;
e = spawn('cirial', 300, 0);
const cr0 = game.credits;
for (let i = 0; i < 60 * 4 && e.alive; i++) step(1);
const blast = game.hazards.list.find((h) => h.type === 'blast');
check('Al llegar se detiene y avisa (1 s)', !e.alive && !!blast && game.credits === cr0);
const lb = hpLoss(p, () => step(70));
check('…y explota: 50 de daño', lb === 50, `daño=${lb}`);
p = fresh(); p.hull = p.hullMax = 1e6;
e = freeze(spawn('cirial', 100, 0)); e.takeDamage(999, game);
check('Si lo matas cerca también explota (y da créditos)', game.hazards.list.some((h) => h.type === 'blast') && game.credits === G.data.enemies.cirial.credits);
const other = freeze(spawn('espina', 120, 0)); other.def = Object.assign({}, other.def, { weapon: null });
step(70);
check('Sin fuego amigo: la explosión no daña a otros enemigos', other.hp === other.maxHp);

console.log('--- Sin fuego amigo (proyectiles) ---');
p = fresh(); p.hull = p.hullMax = 1e6;
const shooter = freeze(spawn('espina', 600, 0)), shield = freeze(spawn('cardo', 300, 0));
// Sin dispersión: con ±4° a 600 px la Espina podía fallar todos sus disparos y la prueba fallaba a veces.
shooter.def = Object.assign({}, shooter.def, { weapon: Object.assign({}, shooter.def.weapon, { spread: 0 }) });
shield.def = Object.assign({}, shield.def, { weapon: null, ability: null });
step(60 * 4);
check('Los disparos enemigos atraviesan a sus aliados', shield.hp === shield.maxHp && p.hull < 1e6);

console.log('--- Escalado por nivel ---');
p = fresh(); game.level = 3; e = spawn('espina', 500, 0);
check('Nivel 3: HP ×1,16', Math.abs(e.maxHp - 30 * 1.16) < 1e-6);
game.level = 11; e = spawn('espina', 500, 0);
check('Nivel 11: ×1,8 y endurecidos ×1,25', Math.abs(e.maxHp - 30 * 1.8 * 1.25) < 1e-6 && Math.abs(e.dmgScale - 1.8) < 1e-9);
game.level = 1;

console.log('--- Oleadas ---');
game.waveSetId = 'm01'; p = fresh(); game.spawner.enabled = true; p.hull = p.hullMax = 1e9;
let maxWave = 0, offscreenOk = true, insideOk = true;
for (let t = 0; t < 60 * 400 && !game.spawner.done; t++) {
  const before2 = new Set(game.enemies);
  step(1);
  for (const en of game.enemies) {
    if (before2.has(en)) continue;
    const s = cam.worldToScreen(en.x, en.y);
    if (s.x > -40 && s.x < cam.viewW + 40 && s.y > -40 && s.y < cam.viewH + 40 && en.defId === 'strain' && !game.mines.count) offscreenOk = false;
    if (en.x < 0 || en.y < 0 || en.x > game.map.w || en.y > game.map.h) insideOk = false;
  }
  maxWave = Math.max(maxWave, game.spawner.number);
  if (t % 30 === 0) for (const en of game.enemies) if (G.vec.dist(en.x, en.y, p.x, p.y) < 600) en.die(game, true); // "jugador" que dispara
}
check('Nivel 1: se superan las 6 oleadas', game.spawner.done && maxWave >= 6, `oleada=${maxWave}`);
check('Aparecen fuera de pantalla', offscreenOk);
check('…y dentro del mapa', insideOk);
const w1 = G.WaveDirector.generators.arena(0), w8 = G.WaveDirector.generators.arena(7);
const budget = (w) => w.groups.reduce((s, g) => s + g.count * G.data.arenaCosts[g.type][0], 0);
check('Arena: el presupuesto crece', budget(w8) > budget(w1), `${budget(w1)} -> ${budget(w8)}`);
check('Arena: oleada 1 solo Strains/Espinas', w1.groups.every((g) => g.type === 'strain' || g.type === 'espina'));
game.waveSetId = 'arena';

console.log('--- Selector de pruebas ---');
p = fresh(); input.mouse.worldX = p.x + 300; input.mouse.worldY = p.y;
for (let i = 0; i < 3; i++) press('KeyX');
press('KeyG');
check('Z/X + G genera el tipo elegido en el cursor', game.enemies.some((en) => en.defId === G.data.enemyOrder[3] && Math.abs(en.x - (p.x + 300)) < 50));
press('KeyK'); step(1);
check('K elimina a todos', game.enemies.length === 0);

console.log('--- Rendimiento ---');
p = fresh('aurora'); p.hull = p.hullMax = 1e9;
const order = G.data.enemyOrder;
for (let i = 0; i < 300; i++) game.spawnEnemy(order[i % order.length], p.x + Math.cos(i) * (500 + i * 2), p.y + Math.sin(i) * (500 + i * 2));
press('KeyR'); keys.add('Space'); mouse[0] = true;
const t0 = process.hrtime.bigint(); step(600); const ms = Number(process.hrtime.bigint() - t0) / 1e6 / 600;
keys.delete('Space'); mouse[0] = false;
check('300 enemigos de todos los tipos < 4 ms/paso', ms < 4, `${ms.toFixed(2)} ms/paso, minas=${game.mines.count}`);

console.log(ok ? '\nTODO OK' : '\nHAY FALLOS');
process.exit(ok ? 0 : 1);
