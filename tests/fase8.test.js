// Prueba sin navegador de la Fase 8 (jefes masivos: Leviatán y Behemot; misiones 6, 9 y 11).
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = process.argv[2] || path.join(__dirname, '..');
global.window = global;
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [...html.matchAll(/src="(js\/[^"]+)"/g)].map((m) => m[1])
  .filter((f) => !/main\.js|input\.js|loop\.js|debug\.js|starfield\.js|hud\.js|minimap\.js/.test(f));
for (const f of files) vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });
console.warn = () => {};
// Esta prueba no trata la carga por cuadros: todo el mapa se procesa y el anillo exterior no genera enemigos (ver chunks.test.js).
G.data.world.activeRadius = 200; G.data.world.wild.enemies = 0;

const keys = new Set(), pressedOnce = new Set(); const mouse = [false, false, false], mousePr = [false, false, false];
const input = {
  mouse: { x: 0, y: 0, worldX: 0, worldY: 0 }, wheel: 0,
  down: (c) => keys.has(c), pressed: (c) => pressedOnce.has(c),
  mouseDown: (b) => mouse[b], mousePressed: (b) => mousePr[b],
  axis() { return { x: (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0), y: (keys.has('KeyS') ? 1 : 0) - (keys.has('KeyW') ? 1 : 0) }; },
  updateWorldMouse() {},
};
const cam = new G.Camera(); cam.resize(1600, 900);
let ok = true;
const check = (name, cond, info) => { console.log((cond ? 'OK   ' : 'FALLA') + ' ' + name + (info ? '  ' + info : '')); ok = ok && cond; };

const step = (app, n = 1) => { for (let i = 0; i < n; i++) { app.update(1 / 60); pressedOnce.clear(); mousePr.fill(false); input.wheel = 0; } };
const press = (app, c) => { pressedOnce.add(c); step(app); };
const click = (app, label) => {
  const scr = app.screen === 'mission' ? G.Screens.pause : G.Screens[app.screen];
  const w = scr.layout(app, app.ui()).find((x) => x.label === label);
  if (!w) return false;
  const s = G.UI.scale; input.mouse.x = (w.x + w.w / 2) * s; input.mouse.y = (w.y + w.h / 2) * s; mousePr[0] = true; step(app); return true;
};
const talk = (app) => { const g = app.game; for (let i = 0; i < 4000 && g.dialogue.active && g.state === 'playing'; i++) press(app, 'Enter'); };
const tp = (app, x, y, n = 2) => { const p = app.game.player; p.x = p.prevX = x; p.y = p.prevY = y; p.vx = p.vy = 0; step(app, n); };
const godMode = (g) => { g.player.hullMax = g.player.hull = 1e9; g.player.shield = 1e9; };
const launch = (app, id) => { app.sel.mission = id; app.setTab('missions'); return click(app, 'LANZAR'); };
const newApp = () => { const app = new G.App(input, cam, G.Save.memoryStorage()); click(app, 'PARTIDA NUEVA'); return app; };
const chain = (app, upto) => { for (const m of G.data.campaign) { if (m.kind === 'side') continue; if (m.id === upto) break; app.progress.completeMission(m.id); } };
const finish = (app) => { const g = app.game; for (let i = 0; i < 400 && g.state !== 'won'; i++) { talk(app); step(app, 3); } };
const leaveWon = (app) => { step(app, 80); press(app, 'Enter'); click(app, 'CONTINUAR'); };
const leaveLost = (app) => { step(app, 70); press(app, 'Escape'); click(app, 'CONTINUAR'); };
const parts = (b, role) => b.bs.parts.filter((r) => r.cfg.role === role);
const coreOf = (b, i = 0) => b.bs.parts.find((r) => r.cfg.role === 'core' && r.cfg.index === i).unit;
const sim = () => { const app = newApp(); launch(app, 'sim'); const g = app.game; godMode(g); g.stopWaves(); g.map.asteroids.length = 0; g.enemies.length = 0; return { app, g }; };

// ------------------------------------------------------------------ Estructura
console.log('--- Jefe: estructura (bossbase.js) ---');
{
  const { app, g } = sim();
  const b = g.spawnEnemy('leviatan', g.player.x + 1100, g.player.y);
  const S = G.data.levelScale(g.level);
  check('El Leviatán tiene 6 placas de 300, 1 núcleo de 2000 y 4 torretas', parts(b, 'plate').length === 6 && parts(b, 'core').length === 1 && parts(b, 'turret').length === 4 &&
    Math.abs(parts(b, 'plate')[0].unit.maxHp - 300 * S) < 1e-6 && Math.abs(coreOf(b).maxHp - 2000 * S) < 1e-6);
  check('Las partes van pegadas al cuerpo', parts(b, 'plate').every((r) => r.unit.parent === b));
  step(app, 2);
  check('El cuerpo no recibe disparos (noHit) y su vida es la del núcleo', b.ghost && Math.abs(b.maxHp - coreOf(b).maxHp) < 1e-6);
  b.takeDamage(1e9, g);
  check('Daño directo al cuerpo: nada', b.alive && b.hp === coreOf(b).hp);
  // Un disparo del jugador atraviesa el cuerpo y golpea la placa.
  const plate = parts(b, 'plate')[0].unit;
  step(app, 2);
  const hp0 = plate.hp;
  g.projectiles.spawn(plate.x - 60, plate.y, 0, 800, 20, 400, 3, '#fff', G.TEAM_PLAYER, 10);
  g.grid.clear(); for (const e of g.enemies) if (e.alive) g.grid.insert(e);
  step(app, 4);
  check('Los disparos llegan a las placas', plate.hp < hp0, `${hp0.toFixed(0)}→${plate.hp.toFixed(0)}`);

  // Núcleo cerrado / abierto y placas que protegen.
  const core = coreOf(b);
  step(app, 2);
  const h0 = core.hp; core.takeDamage(500, g);
  check('Núcleo cerrado: inmune', core.immune && core.hp === h0);
  let guard = 0; while (!b.bs.open && guard++ < 60 * 20) step(app);
  check('A los pocos segundos se abre', b.bs.open && core.open && !core.immune, `${(guard / 60).toFixed(1)} s`);
  const mult6 = core.damageMult, h1 = core.hp; core.takeDamage(100, g);
  check('Con 6 placas vivas recibe un 35 % del daño', Math.abs(mult6 - 0.35) < 1e-9 && Math.abs((h1 - core.hp) - 35) < 1e-6, `×${mult6.toFixed(2)}`);
  for (const r of parts(b, 'plate')) r.unit.die(g, true);
  step(app, 2);
  const h2 = core.hp; core.takeDamage(100, g);
  check('Sin placas recibe todo el daño', core.damageMult === 1 && Math.abs((h2 - core.hp) - 100) < 1e-6);
  let w = 0; while (b.bs.open && w++ < 60 * 10) step(app);   // sincroniza con el inicio de la fase cerrada
  let openT = 0; for (let i = 0; i < 60 * 36; i++) { step(app); if (b.bs.open) openT++; }
  check('Ventana de 4 s cada 12 s (3 ciclos = 12 s abierto)', Math.abs(openT / 60 - 12) < 0.5, `${(openT / 60).toFixed(1)} s de 36`);
}

// ------------------------------------------------------------------ Fases y ataques
console.log('--- Leviatán: 3 fases y ataques ---');
{
  const { app, g } = sim();
  const b = g.spawnEnemy('leviatan', g.player.x + 1000, g.player.y); b.tag = 'lev';
  const core = coreOf(b);
  step(app, 2);
  check('Fase 1 al empezar, sin enfurecer', b.bs.phase === 1 && b.bs.rate === 1);
  // Haz frontal: aviso de 1,5 s antes del barrido.
  let guard = 0; while (b.bs.beam.state !== 'warn' && guard++ < 60 * 20) step(app);
  check('El haz avisa antes de barrer (aviso de 1,5 s)', b.bs.beam.state === 'warn' && Math.abs(b.bs.beam.t - 1.5) < 0.1, `t=${b.bs.beam.t.toFixed(2)}`);
  let warnT = 0; while (b.bs.beam.state === 'warn' && warnT++ < 300) step(app);
  check('Después barre durante ~2 s', b.bs.beam.state === 'sweep' && Math.abs(warnT / 60 - 1.5) < 0.2);
  const p = g.player; p.shield = 0; p.shieldQT = 0; p.hullMax = p.hull = 1000;
  const o = G.Boss.front(b);
  p.x = p.prevX = o.x + 300; p.y = p.prevY = o.y; p.vx = p.vy = 0;
  b.bs.beam.base = Math.atan2(p.y - o.y, p.x - o.x); b.bs.beam.t = 1.1; b.bs.beam.cur = b.bs.beam.base;
  const hull0 = p.hull; step(app, 1);
  check('El haz hace ~40 DPS', Math.abs((hull0 - p.hull) * 60 - 40) < 12, `${((hull0 - p.hull) * 60).toFixed(1)} DPS`);
  godMode(g);
  step(app, 60 * 25);
  check('Lanza oleadas de Strains por los costados (tope 24)', b.bs.kids.length > 0 && b.bs.kids.filter((k) => k.alive).length <= 24);
  check('Despliega un ejército de Strains y Strains de élite', b.bs.army.length > 20 && g.enemies.some((e) => e.defId === 'strainElite') && b.bs.army.filter((k) => k.alive).length <= b.def.boss.army.max);
  check('Lanza lluvia de esporas lentas', g.projectiles.pool.active.some((q) => q.style === 'spore') || b.bs.timers.spores > 0);
  check('En la fase 1 no libera Vórtices', !g.enemies.some((e) => e.defId === 'vortice'));

  // Fase 2 (< 60 %): libera un Vórtice cada 20 s.
  core.hp = core.maxHp * 0.5; step(app, 2);
  check('Con el núcleo al 50 % pasa a la fase 2', b.bs.phase === 2);
  step(app, 60 * 6);
  check('Fase 2: libera un Vórtice', g.enemies.some((e) => e.defId === 'vortice' && e.alive));
  step(app, 60 * 60);
  check('Los Vórtices son 2 como máximo', b.bs.vortices.filter((k) => k.alive).length <= 2);

  // Fase 3 (< 25 %): enfurecido (+50 %) y pulso disruptor.
  core.hp = core.maxHp * 0.2; step(app, 2);
  check('Con menos del 25 % se enfurece: ataca un 50 % más rápido', b.bs.phase === 3 && b.bs.rate === 1.5);
  let pulse = false; for (let i = 0; i < 60 * 15 && !pulse; i++) { step(app); pulse = g.projectiles.pool.active.some((q) => q.effect && q.effect.status === 'disable'); }
  check('Fase 3: emite un pulso disruptor', pulse);
  check('Barra de jefe: la vida es la suma de los núcleos', Math.abs(b.hp - core.hp) < 1e-6);
  // Destruir el núcleo derriba todo.
  core.die(g, true); step(app, 3);
  check('Sin núcleos, el Leviatán cae con todas sus partes', !b.alive && b.bs.parts.every((r) => !r.unit.alive));
  check('Los Strains y Vórtices que soltó caen con él', !g.enemies.some((e) => e.alive && (e.defId === 'vortice' || (e.tag && /Cria$/.test(e.tag)))));
}

console.log('--- Behemot ---');
{
  const { app, g } = sim();
  const b = g.spawnEnemy('behemot', g.player.x + 1100, g.player.y);
  const S = G.data.levelScale(g.level);
  check('3 núcleos de 1800, 6 placas de 400 y 2 Arpones integrados', parts(b, 'core').length === 3 && parts(b, 'plate').length === 6 && parts(b, 'turret').length === 2 &&
    Math.abs(coreOf(b, 1).maxHp - 1800 * S) < 1e-6 && Math.abs(parts(b, 'plate')[0].unit.maxHp - 400 * S) < 1e-6 && parts(b, 'turret').every((r) => r.unit.defId === 'arponIntegrado'));
  step(app, 3);
  check('Cada núcleo está protegido por sus 2 placas', [0, 1, 2].every((i) => coreOf(b, i).immune));
  for (const r of parts(b, 'plate').filter((q) => q.cfg.guard === 0)) r.unit.die(g, true);
  step(app, 3);
  check('Sin las placas de su lado, el núcleo queda vulnerable', !coreOf(b, 0).immune && coreOf(b, 1).immune && coreOf(b, 2).immune);
  const old = parts(b, 'plate').filter((q) => q.cfg.guard === 0).map((q) => q.unit);
  step(app, 60 * 15);
  check('A los 15 s las placas aún no han vuelto', parts(b, 'plate').filter((q) => q.cfg.guard === 0).every((q) => !q.unit.alive));
  step(app, 60 * 7);
  check('A los 20 s las placas vuelven a crecer y el núcleo se protege', parts(b, 'plate').filter((q) => q.cfg.guard === 0).every((q) => q.unit.alive && !old.includes(q.unit)) && coreOf(b, 0).immune);
  // Si el núcleo muere, sus placas ya no se regeneran.
  coreOf(b, 2).die(g, true);
  for (const r of parts(b, 'plate').filter((q) => q.cfg.guard === 2)) r.unit.die(g, true);
  step(app, 60 * 30);
  check('Con el núcleo destruido, sus placas no se regeneran', parts(b, 'plate').filter((q) => q.cfg.guard === 2).every((q) => !q.unit.alive));
  check('Quedan 2 núcleos y el jefe sigue vivo', b.alive && b.bs.parts.filter((r) => r.cfg.role === 'core' && r.unit.alive).length === 2);

  // Ataques: anillo de minas gravitatorias, grito (fase 2) y carga de 600 px/s telegrafiada.
  const m0 = g.mines.count; step(app, 60 * 24);
  check('Anillo de minas gravitatorias', g.mines.list.some((m) => m.type === 'gravity' && m.owner === b), `${g.mines.count - m0} minas más`);
  g.mines.list.length = 0;
  b.bs.phase = 2; b.bs.timers.scream = 0.01; b.bs.charge.state = 'idle';
  const p = g.player; p.x = p.prevX = b.x - 600; p.y = p.prevY = b.y; p.vx = p.vy = 0;
  step(app, 5);
  check('El Grito se telegrafía (1,2 s de carga)', b.bs.scream.state === 'charge');
  step(app, 90);
  check('El Grito desactiva los sistemas del jugador', p.disabled === true);
  step(app, 60 * 5);
  check('…y dura unos 4 s', p.disabled === false);
  // Carga
  b.bs.timers.charge = 0.01; b.bs.scream.state = 'idle'; b.bs.timers.scream = 99;
  p.x = p.prevX = b.x - 900; p.y = p.prevY = b.y; p.vx = p.vy = 0; p.hullMax = p.hull = 1000; p.shield = 0;
  step(app, 5);
  check('La carga se avisa 1,5 s antes', b.bs.charge.state === 'warn');
  let sp = 0, hit = false, hull0 = p.hull;
  for (let i = 0; i < 60 * 4; i++) { p.x = p.prevX = b.x - 900; p.y = p.prevY = b.y; step(app); sp = Math.max(sp, Math.hypot(b.vx, b.vy)); }
  check('Carga a 600 px/s', sp > 550, `${sp.toFixed(0)} px/s`);
  godMode(g);
  const phHull = p.hull; // godMode restaura la vida: comprobamos con una nueva carga
  p.shield = 0; p.hullMax = p.hull = 1000;
  b.bs.timers.charge = 0.01; b.bs.charge.state = 'idle'; b.bs.timers.scream = 99;
  { const a = b.angle, fx = b.x + Math.cos(a) * 520, fy = b.y + Math.sin(a) * 520;   // el jugador se queda quieto en la trayectoria
    for (let i = 0; i < 60 * 6 && p.hull >= 1000; i++) { p.x = p.prevX = fx; p.y = p.prevY = fy; p.vx = p.vy = 0; step(app); } }
  check('Embestir al jugador le hace daño', p.hull < 1000 && p.hull > 900, `${(1000 - p.hull).toFixed(1)}`);
}

// ------------------------------------------------------------------ Misión 6
console.log('--- Misión 6: Contra el reloj ---');
{
  const app = newApp(); chain(app, 'm06');
  const g0 = (launch(app, 'm06'), app.game); let g = g0; godMode(g); step(app, 2);
  const boss = g.enemies.find((e) => e.defId === 'leviatan');
  check('Mapa de 12000 px con el Leviatán a ~9400 px y minas permanentes', boss && g.map.w === 12000 && boss.x - g.player.x > 9000 && g.mines.count > 50, `${(boss.x - g.player.x).toFixed(0)} px, ${g.mines.count} minas`);
  check('Es un Leviatán pasivo: solo torretas y ventana de 4 s cada 12 s', boss.bsOpts && boss.bsOpts.passive);
  step(app, 5);
  check('Dos compañeros con mucha vida', ['liza', 'marco'].every((id) => g.ally(id) && g.ally(id).maxHp >= 8000));
  talk(app);
  const run = g.mission.cur;
  check('Cuenta atrás de 5:00', run.def.type === 'boss' && Math.abs(run.clock - 300) < 3 && g.objective && g.objective.timer > 290);
  g.mines.list.length = 0;

  // El núcleo solo cede al daño mientras está abierto; al agotar su casco, el Leviatán cae.
  const core = coreOf(boss);
  for (const r of parts(boss, 'turret')) r.unit.alive = false;
  let t = 0; while (boss.bs.open && t++ < 60 * 10) step(app);
  const h0 = core.hp; core.takeDamage(500, g);
  check('Núcleo cerrado: no recibe daño', core.hp === h0);
  t = 0; while (!boss.bs.open && t++ < 60 * 30) step(app);
  core.takeDamage(500, g);
  check('Núcleo abierto: encaja daño sin caer de un golpe', core.alive && core.hp < h0);
  core.takeDamage(1e9, g); step(app, 5);
  check('Destruido a disparos, cae el Leviatán', !core.alive && !boss.alive);
  finish(app);
  check('Misión 6 cumplida', g.state === 'won');
  step(app, 80); press(app, 'Enter');
  check('Recompensa 2500', app.result.reward.credits === 2500);
  click(app, 'CONTINUAR');

  // Oleadas sin fin: siguen llegando pasada la lista completa, con tope de vivos y sin fijarse en los compañeros.
  g = (launch(app, 'm06'), app.game); godMode(g); step(app, 2); talk(app); g.mines.list.length = 0; g.spawner.index = 3;   // cerca del final de la lista
  { const seen = new Set(), nw = G.data.waveSets.m06.waves.length; let peak = 0, onMate = 0;
    for (let i = 0; i < 60 * 50; i++) {
      step(app);
      let n = 0;
      for (const e of g.enemies) { if (!g.spawner.spawned.has(e) || !e.alive) continue; n++; seen.add(e); if (e.target) onMate++; }
      peak = Math.max(peak, n);
    }
    const hp = ['liza', 'marco'].map((id) => (g.ally(id) ? g.ally(id).hp : 0));
    check('Las oleadas no paran al acabar la lista', g.spawner.index > nw && !g.spawner.done && seen.size > 40, `oleada ${g.spawner.index}, ${seen.size} enemigos en 50 s`);
    check('Tope de enemigos vivos', peak < 45 + 20, `máx. ${peak}`);
    check('Los enemigos no toman a los compañeros como objetivo', onMate === 0);
    check('Los compañeros aguantan', hp.every((v) => v > 0), hp.map((v) => v.toFixed(0)).join(' / ')); }
  leaveLost(app);
  // 4) Fracaso por tiempo.
  g = (launch(app, 'm06'), app.game); godMode(g); step(app, 2); talk(app);
  g.mission.cur.clock = 0.05; step(app, 5);
  check('Si la energía se llena, misión fallida', g.state === 'failed' && /disparado contra la base/.test(g.endReason));
  leaveLost(app);
  // 5) Punto de control: reintento.
  g = (launch(app, 'm06'), app.game); godMode(g); step(app, 2);
  check('Punto de control al empezar la carrera', g.mission.checkpoint && g.mission.steps[g.mission.checkpoint.index].enemy === 'leviatan');
}

// ------------------------------------------------------------------ Anillos de rocas
console.log('--- Leviatán: dos capas de rocas que se regeneran ---');
{
  const { app, g } = sim();
  const b = g.spawnEnemy('leviatan', g.player.x + 1200, g.player.y), O = b.def.boss.orbit;
  step(app, 3);
  const rocks = parts(b, 'orbit');
  check('Dos capas de rocas alrededor del cuerpo', O.layers.length === 2 && rocks.length === O.layers[0].count + O.layers[1].count && rocks.every((r) => r.unit.alive));
  check('Cada capa a su distancia, por fuera del cuerpo', rocks.every((r) => Math.abs(G.vec.dist(r.unit.x, r.unit.y, b.x, b.y) - r.L.dist) < 5 && r.L.dist - r.unit.radius > b.radius));
  const ang = () => Math.atan2(rocks[0].unit.y - b.y, rocks[0].unit.x - b.x), a0 = ang();
  step(app, 60);
  const turn = (ang() - a0) / G.util.DEG;
  check('Los anillos giran', Math.abs(turn - O.layers[0].spin) < 1, `${turn.toFixed(1)}°/s`);
  const u = rocks[0].unit; u.die(g, true); step(app, 60 * (O.regen - 2));
  check('Una roca rota deja hueco', !rocks[0].unit.alive);
  step(app, 60 * 3);
  check('Y vuelve a formarse pasado el tiempo', rocks[0].unit.alive && rocks[0].unit !== u && rocks[0].unit.hp === rocks[0].unit.maxHp);
  const c = g.spawnEnemy('leviatan', g.player.x - 1200, g.player.y); c.bsOpts = { passive: true, orbit: null }; step(app, 3);
  check('Una misión puede quitarlos (nivel 6)', parts(c, 'orbit').length === 0);
}

// ------------------------------------------------------------------ Misiles y caparazón
console.log('--- Los misiles atraviesan el caparazón ---');
for (const id of ['leviatan', 'behemot']) {
  const { g } = sim(); const b = g.spawnEnemy(id, g.player.x + 900, g.player.y), core = coreOf(b), W = G.data.weapons.missile;
  core.immune = false; core.damageMult = 1;
  // Se dispara desde fuera del anillo, apuntando al núcleo a través de una roca.
  const k = core.shells[0], a = Math.atan2(core.y - k.y, core.x - k.x), d = k.radius + 40;
  const x = k.x - Math.cos(a) * d, y = k.y - Math.sin(a) * d;
  g.grid.clear(); for (const e of g.enemies) if (e.alive) g.grid.insert(e);
  const h0 = core.hp;
  g.missiles.spawn(x, y, a, core, W, G.TEAM_PLAYER);
  for (let i = 0; i < 120 && g.missiles.count; i++) g.missiles.update(1 / 60, g);
  check(`${id}: el misil llega al núcleo a través de la roca`, h0 - core.hp >= W.dmg * 0.99, `${(h0 - core.hp).toFixed(0)} de daño`);
  const h1 = core.hp, s1 = k.hp;
  g.projectiles.spawn(x, y, a, 800, 10, 600, 3, '#fff', G.TEAM_PLAYER);
  for (let i = 0; i < 60; i++) g.projectiles.update(1 / 60, g);
  check(`${id}: la bala se queda en la roca`, core.hp === h1 && k.hp < s1);
  input.mouse.worldX = k.x; input.mouse.worldY = k.y;
  const t = G.PlayerWeapons.aimedEnemy(g.player, g, 5000, true);
  check(`${id}: el misil no fija las rocas como objetivo`, t && !t.def.missileThrough);
  check(`${id}: se puede sobrevolar entero`, b.def.noContact && b.bs.parts.every((r) => r.unit.def.noContact));
}

// ------------------------------------------------------------------ Misión 9
console.log('--- Misión 9: Gemelos ---');
{
  const app = newApp(); chain(app, 'm09');
  launch(app, 'm09'); const g = app.game; godMode(g); step(app, 2); talk(app); step(app, 3);
  // Vacía una tanda finita de oleadas eliminando a todos (salvo a los jefes) en cuanto salen.
  const sweep = () => {
    let n = 0, k = 0; const id = g.spawner.setId;
    while (g.spawner.setId === id && !g.spawner.done && g.state === 'playing' && n++ < 60 * 400) {
      step(app);
      if (n % 20 === 0) for (const e of g.enemies) if (e.alive && !e.def.boss && !e.parent) { e.die(g, true); k++; }
    }
    return k;
  };
  check('Empieza con el cerco: aún no hay Leviatanes', g.spawner.setId === 'm09cerco' && !g.enemies.some((e) => e.defId === 'leviatan'));
  const k0 = sweep(); step(app, 3); talk(app);
  check('El cerco son 5 oleadas con más de 200 enemigos', k0 > 200, `${k0} bajas`);
  let levs = g.enemies.filter((e) => e.defId === 'leviatan');
  check('Aparece un solo Leviatán (nivel 9)', levs.length === 1 && g.level === 9 && g.bossBar && g.bossBar.tag === 'leviatan');
  const b1 = levs[0];
  check('Con el Leviatán llegan oleadas sin fin', g.spawner.setId === 'm09uno' && g.spawner.total === Infinity);
  step(app, 120);
  check('Mientras el primero esté sobre el 50 %, no llega el segundo', g.enemies.filter((e) => e.defId === 'leviatan').length === 1);
  const c1 = coreOf(b1); c1.hp = c1.maxHp * 0.45; step(app, 5);
  levs = g.enemies.filter((e) => e.defId === 'leviatan' && e.alive);
  check('Al bajar del 50 % llega el segundo', levs.length === 2);
  talk(app);
  check('Asil aún no ha llegado', !g.ally('asil'));
  step(app, 60 * 7); talk(app); step(app, 5);
  const asil = g.ally('asil');
  check('Una nave desconocida (Asil) se une al combate', asil && asil.kind === 'asil' && /desconocida/.test(asil.label));
  // Asil dispara a los enemigos.
  const foe = g.spawnEnemy('espina', asil.x + 300, asil.y); foe.awake = true;
  const hp0 = foe.hp; step(app, 60);
  check('Asil ataca a los Incursores', !foe.alive || foe.hp < hp0 || foe.transformed);
  check('Asil acompaña al jugador', G.vec.dist(asil.x, asil.y, g.player.x, g.player.y) < 700);
  step(app, Math.ceil(60 * G.data.asil.duration));
  check('Asil solo se queda unos segundos', !g.ally('asil') && g.state === 'playing');
  // Destruir a los dos.
  for (const b of g.enemies.filter((e) => e.defId === 'leviatan' && e.alive)) coreOf(b).die(g, true);
  step(app, 5); talk(app);
  check('Tras los gemelos, contraataque con punto de control', g.spawner.setId === 'm09final' && g.mission.checkpoint.index === g.mission.index);
  check('Salieron parásitos y Megaparásitos', g.killsByType.parasito > 0 && g.killsByType.megaParasito > 0);
  const k1 = sweep();
  check('El contraataque termina con los Vástagos', k1 > 150 && g.killsByType.legionario1 === 2, `${k1} bajas`);
  step(app, 3); finish(app);
  check('Misión 9 cumplida con los dos Leviatanes destruidos', g.state === 'won' && !g.enemies.some((e) => e.defId === 'leviatan' && e.alive));
  step(app, 80); press(app, 'Enter');
  check('Recompensa 4000', app.result.reward.credits === 4000);
}

// ------------------------------------------------------------------ Misión 11
console.log('--- Misión 11: Behemot ---');
{
  const app = newApp(); chain(app, 'm11');
  launch(app, 'm11'); const g = app.game; godMode(g); step(app, 2); talk(app); step(app, 3);
  const b = g.enemies.find((e) => e.defId === 'behemot');
  check('Behemot con 2 Égidas de escolta', b && g.enemies.filter((e) => e.defId === 'egida').length === 2 && g.level === 11);
  const eg = g.enemies.find((e) => e.defId === 'egida');
  check('Los enemigos del nivel 11 son endurecidos (HP ×1,25)', Math.abs(eg.maxHp - 90 * G.data.levelScale(11) * 1.25) < 1e-6, `${eg.maxHp.toFixed(1)}`);
  check('Aún no hay Réplica', !g.enemies.some((e) => e.defId === 'legionario2'));
  coreOf(b, 0).hp = coreOf(b, 0).maxHp * 0.1; coreOf(b, 1).hp = coreOf(b, 1).maxHp * 0.1; step(app, 5);
  check('El Behemot pasa a la fase 2', b.bs.phase >= 2);
  talk(app); step(app, 3);
  const rep = g.enemies.find((e) => e.defId === 'legionario2');
  check('En la fase 2 aparece el Legionario II (Réplica)', rep && rep.tag === 'replica');
  for (let i = 0; i < 3; i++) coreOf(b, i).die(g, true);
  step(app, 5);
  check('Con el Behemot caído hay que derrotar a la Réplica', g.state === 'playing' && g.objective && /Réplica/.test(g.objective.text));
  rep.die(g, true); step(app, 3); finish(app);
  check('Misión 11 cumplida', g.state === 'won');
  step(app, 80); press(app, 'Enter');
  check('Recompensa 5000', app.result.reward.credits === 5000);
}

console.log('--- Dibujo (sin navegador: contexto falso que acepta todo) ---');
{
  const mkCtx = () => {
    const store = {};
    const proxy = new Proxy(store, {
      get(t, k) { if (k === 'measureText') return () => ({ width: 10 }); if (k in t) return t[k]; return () => proxy; },
      set(t, k, v) { t[k] = v; return true; },
    });
    return proxy;
  };
  const ctx = mkCtx();
  const { app, g } = sim();
  let err = null;
  try {
    // Todos los tipos de enemigo (también los del códice y las partes de jefe).
    const ids = Object.keys(G.data.enemies);
    for (const id of ids) { const e = g.spawnEnemy(id, g.player.x + 800, g.player.y + 300); e.face(g.player.x, g.player.y); }
    step(app, 30);
    for (const e of g.enemies) { e.drawAbility(ctx, g); e.draw(ctx, 0.5, g); }
    // Jefes en cada estado de aviso.
    g.enemies.length = 0;
    const b = g.spawnEnemy('leviatan', g.player.x + 900, g.player.y);
    for (const st of ['warn', 'sweep']) { b.bs.beam.state = st; b.bs.beam.t = 1; step(app, 2); b.drawAbility(ctx, g); }
    const c = coreOf(b); c.open = true; c.draw(ctx, 0.5, g); b.drawAbility(ctx, g);
    const bh = g.spawnEnemy('behemot', g.player.x - 900, g.player.y);
    for (const st of ['warn', 'go']) { bh.bs.charge.state = st; bh.bs.charge.t = 1; bh.bs.charge.dx = 1; bh.bs.charge.dy = 0; bh.drawAbility(ctx, g); }
    bh.bs.scream.state = 'charge'; bh.bs.scream.t = 1; bh.drawAbility(ctx, g);
    // Aliados: todos los tipos.
    for (const kind of Object.keys(G.data.allyKinds)) { const a = g.addAlly({ id: 'k' + kind, kind, label: kind, x: g.player.x + 100, y: g.player.y + 100 }); a.draw(ctx, 0.5, 1); }
    // Mapa con una pieza de señal débil con pista.
    const pk = g.map.addPickup('item', g.player.x + 200, g.player.y, 1, 'piezaAxion', true, true);
    pk.hint = { x: pk.x + 50, y: pk.y + 50 }; pk.hintT = 5;
    g.map.draw(ctx, cam, 1);
    g.mines.draw(ctx, g);
  } catch (e) { err = e; }
  check('Todas las formas, jefes, avisos y aliados se dibujan sin errores', !err, err ? err.stack.split('\n').slice(0, 3).join(' | ') : '');
}

console.log('--- Definiciones ---');
{
  const missing = ['m06', 'm09', 'm11'].filter((id) => !G.data.missionDefs[id]);
  check('Misiones 6, 9 y 11 definidas', missing.length === 0);
  check('Los jefes están en el códice', G.data.codexOrder.includes('leviatan') && G.data.codexOrder.includes('behemot') && G.data.codex.leviatan && G.data.codex.behemot);
  check('Los jefes no están en el selector de pruebas', !G.data.enemyOrder.includes('leviatan'));
}

console.log(ok ? '\nTODO OK' : '\nHAY FALLOS');
process.exit(ok ? 0 : 1);
