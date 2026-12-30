// Prueba sin navegador de la Fase 7 (nodrizas, legionarios, misiones 4, 5, 7, 8, D2 y secundarias).
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = process.argv[2] || path.join(__dirname, '..');
global.window = global;
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [...html.matchAll(/src="(js\/[^"]+)"/g)].map((m) => m[1])
  .filter((f) => !/main\.js|input\.js|loop\.js|debug\.js|starfield\.js|hud\.js|minimap\.js/.test(f));
for (const f of files) vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });
console.warn = () => {};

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
const done = (app, ...ids) => { for (const id of ids) app.progress.completeMission(id); };
const alive = (g, type) => g.enemies.filter((e) => e.alive && e.defId === type);

// ------------------------------------------------------------------ Nodrizas
console.log('--- Nodrizas (DISENO 3.3) ---');
{
  const app = newApp(); launch(app, 'sim'); const g = app.game; godMode(g); g.stopWaves();
  g.map.asteroids.length = 0;
  const stat = (id) => G.data.enemies[id];
  check('Cifras de DISENO 3.3 (HP y velocidad)', stat('matrizEnjambre').hp === 600 && stat('matrizArtillera').hp === 900 && stat('matrizFocal').hp === 1000 &&
    stat('matrizSembradora').hp === 800 && stat('matrizSimbionte').hp === 1200 && stat('matrizArtillera').speed === 40 && stat('matrizSimbionte').speed === 30);

  // Artillera: 6 torretas de 60 HP pegadas, Espinas y Cardos con tope de 10.
  g.enemies.length = 0; g.level = 1;
  const art = g.spawnEnemy('matrizArtillera', g.player.x + 600, g.player.y);
  const tur = g.enemies.filter((e) => e.defId === 'torretaMatriz');
  check('La Artillera nace con 6 torretas de 60 HP pegadas', tur.length === 6 && tur.every((t) => t.parent === art && t.maxHp === 60));
  step(app, 60 * 90);
  const kids = g.enemies.filter((e) => e.alive && (e.defId === 'espina' || e.defId === 'cardo' || e.defId === 'strain'));
  check('Genera Espinas y Cardos sin pasar de 10 vivos', kids.length > 0 && kids.length <= 10 && alive(g, 'cardo').length >= 1, `${kids.length} crías`);
  check('Las torretas siguen al casco', tur.every((t) => t.alive && G.vec.dist(t.x, t.y, art.x, art.y) < 60));
  const K = G.data.enemies.matrizArtillera.keepDistance, dArt = G.vec.dist(art.x, art.y, g.player.x, g.player.y);
  check('Se acerca, pero mantiene la distancia', dArt > K[0] - 40 && dArt < K[1] + 40, `${dArt.toFixed(0)} px`);
  const own = g.mines.list.filter((m) => m.owner === art);
  check('Deja minas a su paso, con tope', own.length > 2 && own.length <= G.data.enemies.matrizArtillera.mines.max, `${own.length}`);
  { const M = G.data.enemies.matrizArtillera, n = g.mines.count, st = { t: 0 }, q = { def: M, x: 0, y: 0, vx: 0, vy: 0, radius: M.radius, angle: 0, ab: st };
    G.EnemyAbilities.mines.update(q, 0.1, g); check('Parada no suelta minas', g.mines.count === n);
    q.vx = 40; G.EnemyAbilities.mines.update(q, 0.1, g); const m = g.mines.list[g.mines.list.length - 1];
    check('En movimiento caen por detrás, desde los cilios', g.mines.count === n + 1 && m.x < -M.radius * 0.6 && Math.hypot(m.x, m.y) > M.radius); m.alive = false; }
  art.ab.openT = 0; const hp0 = art.hp; art.takeDamage(100, g);
  const closedLoss = hp0 - art.hp; art.ab.openT = 1; const hp1 = art.hp; art.takeDamage(100, g);
  check('Con las aberturas abiertas recibe ×1,5 de daño', Math.abs((hp1 - art.hp) / closedLoss - 1.5) < 1e-6, `${closedLoss}→${(hp1 - art.hp)}`);
  art.takeDamage(1e9, g); step(app, 3);
  check('Al caer la nodriza, las torretas caen con ella', tur.every((t) => !t.alive));

  // Focal: haz giratorio de 360° cada 10 s, 15 DPS.
  g.enemies.length = 0; g.hazards.list.length = 0;
  const foc = g.spawnEnemy('matrizFocal', g.player.x + 200, g.player.y); foc.awake = true;
  step(app, 70);
  const a0 = foc.ab2.angle; step(app, 60 * 5);
  const turned = Math.abs(G.util.angleDiff(a0, foc.ab2.angle));
  check('El haz gira una vuelta cada 10 s', Math.abs(turned - Math.PI) < 0.15, `giro 5 s = ${(turned * 180 / Math.PI).toFixed(0)}°`);
  const sp = g.enemies.filter((e) => e.alive && (e.defId === 'lumen' || e.defId === 'marcador'));
  check('Cría Lumen o Marcadores (máx. 4)', sp.length >= 1 && sp.length <= 4, `${sp.length}`);

  // Sembradora: minas a su paso.
  g.enemies.length = 0; g.mines.list.length = 0;
  const sem = g.spawnEnemy('matrizSembradora', g.player.x + 700, g.player.y); sem.awake = true;
  step(app, 60 * 20);
  check('La Sembradora deja un campo de minas', g.mines.list.length >= 4, `${g.mines.list.length} minas`);
  check('Y suelta Sembradores', alive(g, 'sembrador').length >= 1);

  // Simbionte: Égida pegada que protege.
  g.enemies.length = 0;
  const sim = g.spawnEnemy('matrizSimbionte', g.player.x + 800, g.player.y); sim.awake = true;
  step(app, 5);
  const eg = g.enemies.find((e) => e.defId === 'egidaAcoplada');
  check('La Simbionte lleva una Égida pegada que la protege (×0,5)', eg && eg.parent === sim && sim.protectedBy === eg);
  const h2 = sim.hp; sim.ab.openT = 0; sim.takeDamage(100, g);
  check('Mientras vive la Égida, recibe la mitad', Math.abs((h2 - sim.hp) - 50) < 1e-6);
  eg.die(g, true); step(app, 2);
  const h3 = sim.hp; sim.takeDamage(100, g);
  check('Sin Égida, recibe todo', Math.abs((h3 - sim.hp) - 100) < 1e-6);
  step(app, 60 * 40);
  check('Cría Parásitos y Acechadores', g.enemies.some((e) => e.alive && e.defId === 'parasito') && alive(g, 'acechador').length >= 1);
}

// ------------------------------------------------------------------ Legionarios
console.log('--- Legionarios (DISENO 3.4) ---');
{
  const app = newApp(); launch(app, 'sim'); const g = app.game; godMode(g); g.level = 1; g.map.asteroids.length = 0;
  g.stopWaves(); g.enemies.length = 0;
  const l1 = g.spawnEnemy('legionario1', g.player.x + 500, g.player.y);
  check('Vástago: 1200 de casco y velocidad 250', l1.maxHp === 1200 && l1.def.speed === 250);
  let near = 0, shots = 0, lastN = g.projectiles.count;
  for (let i = 0; i < 60 * 12; i++) { step(app); if (G.vec.dist(l1.x, l1.y, g.player.x, g.player.y) < 700) near++; if (g.projectiles.count > lastN) shots++; lastN = g.projectiles.count; }
  check('Vástago se mantiene a distancia y dispara', near > 600 && shots > 5, `cerca ${near}/720, disparos ${shots}`);
  // Velocidad siempre igual a la del jugador y puntería adelantada.
  { const pl = g.player, top = () => { l1.x = pl.x + 3000; l1.y = pl.y; l1.vx = l1.vy = 0; for (let i = 0; i < 240 && Math.hypot(l1.vx, l1.vy) < pl.topSpeed - 1; i++) { G.AI.kiteShooter(l1, 1 / 60, g); } return Math.hypot(l1.vx, l1.vy); };
    const seen = [];
    for (const [mv, mult] of [[280, 1], [420, 1], [420, 0.6]]) { pl.maxSpeed = mv; pl.status.slowT = mult < 1 ? 9 : 0; pl.status.slowMult = mult; step(app, 2); seen.push([top(), mv * mult]); }
    check('Vástago: siempre a la velocidad del jugador', seen.every(([a, b]) => Math.abs(a - b) < 2), seen.map((s) => s.map((v) => v.toFixed(0)).join('=')).join(' '));
    pl.status.slowT = 0; g.projectiles.pool.active.length = 0;
    l1.x = pl.x + 400; l1.y = pl.y; pl.vx = 0; pl.vy = 250; l1.angle = Math.PI;
    G.AI.shoot(l1, g, l1.def.weapon);
    const b = g.projectiles.pool.active[g.projectiles.pool.active.length - 1], t = (pl.x - b.x) / b.vx;
    check('Vástago: dispara a donde estará el jugador', t > 0 && Math.abs((b.y + b.vy * t) - (pl.y + pl.vy * t)) < 25, `error ${Math.abs((b.y + b.vy * t) - (pl.y + pl.vy * t)).toFixed(0)} px`);
    pl.vy = 0; }
  check('Lleva nombre propio', l1.def.title === 'Legionario I — Vástago');

  // Réplica: copia la mejor nave que tenga el jugador.
  app.progress.data.ships.push('umbral'); app.progress.data.ships.push('bastion');
  press(app, 'Escape'); click(app, 'VOLVER AL HANGAR'); click(app, 'CONTINUAR');
  launch(app, 'sim'); const g2 = app.game; godMode(g2); g2.map.asteroids.length = 0; g2.stopWaves(); g2.enemies.length = 0;
  check('La mejor nave de la flota es el Bastión', g2.mirrorShip === 'bastion');
  const l2 = g2.spawnEnemy('legionario2', g2.player.x + 500, g2.player.y);
  const B = G.data.ships.bastion;
  check('Réplica: más casco que el Vástago; escudo y velocidad de la nave', l2.maxHp === G.data.enemies.legionario2.hp && l2.maxHp > G.data.enemies.legionario1.hp && l2.shieldMax === B.shield &&
    Math.abs(l2.def.speed - B.maxSpeed) < 1e-6, `hp ${l2.maxHp} escudo ${l2.shieldMax}`);
  check('Copia sus sistemas (misiles y escudo activo; ni boost ni teletransporte)', l2.legionCfg.missiles && l2.legionCfg.shield && !l2.legionCfg.boost && !l2.legionCfg.teleport);
  check('El Bastión no tiene vants', !g2.enemies.some((e) => e.defId === 'dronLegion' && e.owner === l2));
  const hpA = l2.hp; l2.takeDamage(40, g2);
  check('El escudo pasivo absorbe primero', l2.hp === hpA && l2.shieldHp === B.shield - 40);
  step(app, 2);
  l2.shieldHp = 0; l2.shieldDelay = 99; l2.takeDamage(20, g2); l2.takeDamage(20, g2);
  check('Más de 30 de daño en 1 s activa el escudo Q', l2.lg && l2.lg.shieldT > 0);
  const h = l2.hp; l2.takeDamage(100, g2);
  check('Con el escudo Q es inmune', l2.hp === h);
  l2.die(g2, true); step(app, 3);

  // Con el Umbral como mejor nave, usa el teletransporte para escapar del cuerpo a cuerpo.
  app.progress.data.ships = ['vigia', 'umbral'];
  press(app, 'Escape'); click(app, 'VOLVER AL HANGAR'); click(app, 'CONTINUAR');
  launch(app, 'sim'); const g3 = app.game; godMode(g3); g3.map.asteroids.length = 0; g3.stopWaves(); g3.enemies.length = 0;
  const l3 = g3.spawnEnemy('legionario2', g3.player.x + 80, g3.player.y); step(app, 2);
  check('Con el Umbral copia el teletransporte', l3.legionCfg.teleport === true);
  let jumped = false; const x0 = l3.x, y0 = l3.y;
  for (let i = 0; i < 90 && !jumped; i++) { g3.player.x = g3.player.prevX = l3.x - 60; g3.player.y = g3.player.prevY = l3.y; step(app); if (G.vec.dist(l3.x, l3.y, x0, y0) > 300) jumped = true; }
  check('Se teletransporta cuando lo acorralan', jumped);
}

// ------------------------------------------------------------------ Misiones
const prep = (app, id) => {   // lanza la misión con el jugador invulnerable y sin oleadas de fondo
  launch(app, id); const g = app.game; godMode(g); step(app, 2); return g;
};
const leaveWon = (app) => { step(app, 80); press(app, 'Enter'); click(app, 'CONTINUAR'); };
const leaveLost = (app) => { step(app, 70); press(app, 'Escape'); click(app, 'CONTINUAR'); };
const finish = (app) => { const g = app.game; for (let i = 0; i < 400 && g.state !== 'won'; i++) { talk(app); step(app, 3); } };
const take = (app, k) => {  // va al objeto; si es una pieza, limpia su oleada y espera quieto
  const g = app.game;
  g.hazards.list.length = 0; tp(app, k.x, k.y, 3);
  if (!k.alive || !k.ambush) return;
  for (const e of g.enemies) if (e.alive) e.die(g, true);   // también guardias cercanos: si empujan la nave, no está quieta
  for (let i = 0; i < 6 * 60 && k.alive; i++) { g.player.x = k.x; g.player.y = k.y; g.player.vx = g.player.vy = 0; step(app); }
};
const grab = (app, item) => {  // escanea de cerca y recoge todos los objetos de ese tipo
  const g = app.game;
  for (const k of g.map.pickups.filter((q) => q.item === item)) {
    g.hazards.list.length = 0; tp(app, k.x + 120, k.y, 2); g.scanner.cd = 0; g.scanner.trigger(g); step(app, 20);
    take(app, k);
  }
};
const chainTo = (app, upTo) => {
  const order = ['m01', 'm02', 'd1', 'm03', 'm04', 'm05', 'm06', 'm07', 'm08'];
  done(app, ...order.slice(0, order.indexOf(upTo) + 1));
};

console.log('--- Misión 4: Rastro Axion I ---');
{
  const app = newApp(); chainTo(app, 'm03'); let g = prep(app, 'm04');
  g.stopWaves();
  check('Mapa con 6 restos y guardias dormidos (Vórtice y Marcador)', g.map.pois.filter((q) => /^r/.test(q.id)).length === 6 &&
    g.enemies.some((e) => e.defId === 'vortice' && !e.awake) && g.enemies.some((e) => e.defId === 'marcador' && !e.awake));
  const pieces = g.map.pickups.filter((q) => q.item === 'piezaAxion');
  check('6 piezas ocultas con señal débil', pieces.length === 6 && pieces.every((q) => q.hidden && q.weak));
  const pk = pieces[0];
  tp(app, pk.x + 1100, pk.y, 2); g.scanner.cd = 0; g.scanner.trigger(g); step(app, 40);
  check('Escaneo lejano: solo da una zona aproximada, no la pieza', !pk.revealed && pk.hint && G.vec.dist(pk.hint.x, pk.hint.y, pk.x, pk.y) >= 60 &&
    g.objective && g.objective.x === pk.hint.x, g.objective && g.objective.text);
  tp(app, pk.x + 250, pk.y, 2); g.scanner.cd = 0; g.scanner.trigger(g); step(app, 20);
  check('Escaneo de cerca (< 450 px): aparece la pieza', pk.revealed);
  const inv0 = g.inventory.piezaAxion || 0;
  tp(app, pk.x, pk.y, 3);
  check('No se recoge al tocarla: salta la emboscada', pk.alive && g.enemies.some((e) => e.tag === pk.ambush));
  take(app, pk);
  check('Se recoge', (g.inventory.piezaAxion || 0) === inv0 + 1);
  grab(app, 'piezaAxion');
  check('Con 3 piezas termina la parte principal', g.inventory.piezaAxion >= 3 && g.mission.index >= 9, `paso=${g.mission.index}`);
  grab(app, 'planoColmena');
  check('Secundario: 3 fragmentos de plano (Colmena)', g.sortie.secondaryDone.planos === true && g.inventory.planoColmena === 3);
  finish(app);
  check('Misión 4 cumplida', g.state === 'won');
  step(app, 80); press(app, 'Enter');
  check('Recompensa 1800 + 400 del secundario', app.result.reward.credits === 1800 && app.progress.plans('ship:colmena') === 3);
  check('Los 3 fragmentos desbloquean la Colmena (a la venta)', app.progress.shipState('colmena') === 'buyable');
}

console.log('--- Misión 5: Rastro Axion II ---');
{
  const app = newApp(); chainTo(app, 'm04'); let g = prep(app, 'm05');
  g.player.hullMax = g.player.hull = 1e9;
  const ob = () => g.ally('obregon');
  check('El Obregon sale con dos torretas', ob() && ob().turrets.count === 2);
  const escortar = (hasta) => {
    for (let i = 0; i < 60 * 200 && !hasta(); i++) {
      const o = ob(); if (o) { g.player.x = o.x - 200; g.player.y = o.y; o.hp = o.maxHp; }
      for (const e of g.enemies) if (e.alive && !e.rock && i % 60 === 0) e.die(g, true);
      talk(app); step(app);
    }
  };
  escortar(() => g.mission.cur.def.type === 'recoverPod');
  {
    const sn = g.mission.checkpoint;
    check('El punto de control guarda la vida', sn && sn.player.hull > 0 && sn.allyHp.some(([id]) => id === 'obregon'));
    sn.player.hull = 0.5; sn.allyHp = [['obregon', 0.4]];
    g.retry(); step(app, 2);
    check('Al reintentar, el jugador vuelve con el 50 %', Math.abs(g.player.hull / g.player.hullMax - 0.5) < 0.02, `${g.player.hull}/${g.player.hullMax}`);
    check('Y el Obregon con su 40 %', ob() && Math.abs(ob().hp / ob().maxHp - 0.4) < 0.02);
    g.player.hullMax = g.player.hull = 1e9;
  }
  check('Llega a la cápsula y empieza la recogida', g.mission.cur.def.type === 'recoverPod' && g.ally('vega') && ob().spin > 0);
  const t0 = g.time;
  escortar(() => g.mission.cur.def.type !== 'recoverPod');
  check('Tras un minuto el Obregon se retira solo', g.time - t0 >= 60 && !ob() && !g.cinematic, `t=${(g.time - t0).toFixed(0)} s`);
  step(app, 5);
  check('Las 3 piezas quedan marcadas a la vista', g.map.pickups.filter((q) => q.item === 'piezaAxion' && !q.hidden).length === 3 && g.map.poi('p3').discovered);
  check('Campo de minas permanente', g.mines.count > 40, `${g.mines.count} minas`);
  g.stopWaves(); g.mines.list.length = 0;
  for (const k of g.map.pickups.filter((q) => q.item === 'piezaAxion').slice(0, 2)) { tp(app, k.x + 150, k.y, 2); take(app, k); }
  check('Con 2 piezas aparece el Legionario I y su barra de jefe', g.enemies.some((e) => e.defId === 'legionario1' && e.tag === 'vastago') &&
    g.bossBar && /Vástago/.test(g.bossBar.name));
  step(app, 120);
  const lv = g.enemies.find((e) => e.defId === 'legionario1');
  check('Vástago ataca (se mantiene a distancia y dispara)', lv && G.vec.dist(lv.x, lv.y, g.player.x, g.player.y) < 800 && lv.maxHp > 69);
  lv.takeDamage(1e9, g); step(app, 3);
  check('Al derrotarlo aparece la última pieza', g.map.pickups.some((q) => q.item === 'piezaAxion' && q.alive));
  grab(app, 'piezaAxion');
  check('Tres piezas Axion', g.inventory.piezaAxion >= 3);
  finish(app);
  check('Misión 5 cumplida', g.state === 'won');
  step(app, 80); press(app, 'Enter');
  check('Recompensa 2700', app.result.reward.credits === 2700);
}

console.log('--- D2: Ecos ---');
{
  const app = newApp(); chainTo(app, 'm08'); let g = prep(app, 'd2');
  let guard = 0;
  for (const id of ['e1', 'e2', 'e3', 'e4']) {
    const q = g.map.poi(id); tp(app, q.x, q.y, 3); talk(app);
    if (++guard > 20) break;
  }
  const s = g.map.poi('salto'); tp(app, s.x, s.y, 3); finish(app);
  check('D2 se completa recorriendo los 4 puntos y volviendo al salto', g.state === 'won');
  step(app, 80); press(app, 'Enter');
  check('Recompensa 500', app.result.reward.credits === 500);
}

console.log('--- Misión 7: Defensa del Módulo Kinsa ---');
{
  const app = newApp(); chainTo(app, 'm06'); let g = prep(app, 'm07');
  const base = g.ally('halcon');
  check('La base tiene 5000 de casco', base && base.maxHp === 5000 && base.kind === 'base');
  // Torretas aliadas: disparan a un enemigo cercano.
  g.stopWaves();
  const foe = g.spawnEnemy('espina', base.x + 400, base.y); foe.awake = true; foe.vx = foe.vy = 0;
  const hp0 = foe.hp; step(app, 90);
  check('Las torretas de la base disparan a los enemigos cercanos', !foe.alive || foe.hp < hp0 || foe.transformed);
  g.enemies.length = 0;
  // Recorre las 8 oleadas eliminando a los enemigos al vuelo.
  g.startWaves('m07', { ally: base, frac: 0.45 });
  let sawArt = 0, seenWave = 0, guard = 0, targetBase = 0;   // se limpia cada segundo: aquí se prueba el guion, no el aguante de la base
  const seen = new Set(), vas = new Set(); let mega = 0, vasLate = true, vasBase = false;
  while (g.state === 'playing' && !g.spawner.done && guard++ < 60 * 60 * 12) {
    for (const e of g.enemies) {
      if (e.alive && e.defId === 'matrizArtillera' && !seen.has(e)) { seen.add(e); sawArt++; }
      if (e.alive && e.target === base) targetBase++;
      if (e.defId === 'strainMega' && !seen.has(e)) { seen.add(e); mega++; }
      if (e.defId === 'legionario1') {
        if (!vas.has(e)) { vas.add(e); vasLate = vasLate && g.spawner.index === 7 && g.spawner.queue.length === 0 && !g.enemies.some((o) => o.alive && o.defId === 'superHidra'); }
        vasBase = vasBase || !!e.target;
      }
    }
    if (guard % 60 === 0) for (const e of g.enemies) if (e.alive) e.die(g, true);
    step(app);
  }
  check('Las 8 oleadas se completan', g.spawner.done && g.spawner.total === 8, `t=${(guard / 60).toFixed(0)} s`);
  check('Incluyen 3 Matrices Artilleras', sawArt === 3, `${sawArt}`);
  check('Parte de los enemigos va a por la base', targetBase > 0);
  check('Hay Mega-strains repartidos por las oleadas', mega >= 8 && mega < 80, `${mega}`);
  check('Al final, tras los enemigos comunes, salen 2 Vástagos a por el jugador', vas.size === 2 && vasLate && !vasBase);
  // Mientras quede un Vástago, la misión no termina aunque pase el tiempo de la oleada.
  { const d = new G.WaveDirector('m07'); d.index = 7; d.t = 0; const keep = g.spawner; g.spawner = d; let n = 0;
    while (!d.finale && n++ < 60 * 120) { if (n % 60 === 0) for (const e of g.enemies) if (e.alive) e.die(g, true); d.update(1 / 60, g); }
    d.elapsed = 9999; d.update(1 / 60, g); const waits = d.finale && !d.done;
    for (const e of d.members) e.die(g, true); d.update(1 / 60, g);
    check('La oleada final solo acaba al derrotar a los Vástagos', waits && d.done); g.spawner = keep; }
  check('Hidra, Superhidra y Égida aparecen', ['hidra', 'superHidra', 'egida'].every((t) => G.data.waveSets.m07.waves.some((w) => w.groups.some((q) => q.type === t))));
  finish(app);
  check('Misión 7 cumplida con la base intacta: secundario cobrado', g.state === 'won' && g.sortie.secondaryDone.baseIntacta === true);
  // Fracaso si cae la base.
  leaveWon(app);
  g = prep(app, 'm07'); talk(app); g.ally('halcon').takeDamage(1e9, g); step(app, 3);
  check('Si cae el Módulo Kinsa, misión fallida', g.state === 'failed' && /Módulo Kinsa/.test(g.endReason));
  // Secundario perdido si la base baja del 50 %.
  leaveLost(app);
  const app2 = newApp(); chainTo(app2, 'm06'); g = prep(app2, 'm07'); g.ally('halcon').hp = 2000;
  g.stopWaves(); g.startWaves('m07', { ally: g.ally('halcon'), frac: 0 });
  let guard2 = 0; while (g.state === 'playing' && !g.spawner.done && guard2++ < 60 * 60 * 12) { if (g.spawner.state === 'running' && g.spawner.elapsed > 8) for (const e of g.enemies) if (e.alive) e.die(g, true); step(app2); }
  step(app2, 5);
  check('Con la base por debajo del 50 % no se cobra el secundario', !g.sortie.secondaryDone.baseIntacta);
}

console.log('--- Misión 8: Red de Faros ---');
{
  const app = newApp(); chainTo(app, 'm07'); let g = prep(app, 'm08');
  talk(app);
  grab(app, 'planoBastion');
  const f1 = g.map.poi('f1');
  tp(app, f1.x, f1.y, 2); step(app, 60 * 4);
  const mid = g.mission.cur.progress;
  tp(app, f1.x + 1500, f1.y, 2); step(app, 60 * 3);
  check('La cuenta del faro se pausa si el jugador sale del radio', Math.abs(g.mission.cur.progress - mid) < 0.1, `${mid.toFixed(1)} → ${g.mission.cur.progress.toFixed(1)}`);
  tp(app, f1.x, f1.y, 2); step(app, 60 * 5);
  check('Activar el faro (8 s) atrae a una oleada con un Arpón', g.enemies.some((e) => e.defId === 'arpon') && g.mission.cur.def.type === 'killAll');
  const types = new Set(), tags = [], duel = {};
  for (let n = 1; n <= 4; n++) {
    let guard = 0;
    while (g.state === 'playing' && guard++ < 60 * 60) {
      const cur = g.mission.cur; if (!cur) break;
      if (cur.def.tag && cur.def.type !== 'spawn' && !tags.includes(cur.def.tag)) {
        tags.push(cur.def.tag);
        if (cur.def.type === 'boss') duel[cur.def.tag] = g.enemies.filter((e) => e.alive && e.tag === cur.def.tag).map((e) => e.defId).join();
      }
      if (cur.def.type === 'killAll' || cur.def.type === 'boss') { for (const e of g.enemies) if (e.alive) { types.add(e.defId); e.die(g, true); } }
      else if (cur.def.type === 'channel') { const q = g.map.poi(cur.def.poi); g.player.x = q.x; g.player.y = q.y; }
      else if (cur.def.type === 'dialogue') talk(app);
      if (cur.def.tag === 'replica' && cur.def.type === 'boss') break;
      step(app);
      if (g.mission.cur && g.mission.cur.def.type === 'channel' && g.mission.cur.def.poi === 'f' + (n + 1)) break;
    }
  }
  for (let i = 0; i < 6 && g.state === 'playing'; i++) { for (const e of g.enemies) if (e.alive) { types.add(e.defId); e.die(g, true); } step(app, 5); talk(app); }
  check('Enemigos nuevos: Arpón y Cirial', types.has('arpon') && types.has('cirial'), [...types].join(','));
  check('También los mejorados: Mega-strain y Superhidra', types.has('strainMega') && types.has('superHidra'));
  check('Tras cada oleada: un Vástago en el faro 2, dos en el 3 y la Réplica en el 4', tags.join() === 'ola1,ola2,vastago,ola3,vastagos,ola4,replica' &&
    duel.vastago === 'legionario1' && duel.vastagos === 'legionario1,legionario1' && duel.replica === 'legionario2', tags.join());
  finish(app);
  check('Misión 8 cumplida', g.state === 'won');
  check('Secundario: último fragmento del Bastión', g.sortie.secondaryDone.plano === true && g.inventory.planoBastion === 1);
  step(app, 80); press(app, 'Enter');
  check('Recompensa 3200 (+300 secundario)', app.result.reward.credits === 3200);
}

console.log('--- Fragmentos: Colmena y Bastión ---');
{
  const app = newApp();
  app.progress.data.completed.push('m04');
  const out = app.progress.bankSortie({ credits: 0, kills: 0, inventory: { planoBastion: 3, planoColmena: 3 }, killsByType: {} });
  check('3 fragmentos de cada plano desbloquean las naves', app.progress.shipState('colmena') === 'buyable' && app.progress.shipState('bastion') === 'buyable');
}

console.log('--- Secundarias repetibles ---');
{
  const app = newApp(); chainTo(app, 'm03');
  check('Las 5 secundarias están disponibles tras la misión 3', ['s1', 's2', 's3', 's4', 's5'].every((id) => app.progress.missionState(id) === 'available' && app.canLaunch(id)));
  const app0 = newApp(); check('Antes de la 3, bloqueadas', ['s1', 's2', 's3', 's4', 's5'].every((id) => app0.progress.missionState(id) === 'locked'));
  check('No bloquean la campaña: m04 solo exige m03', G.data.missionById('m04').requires.join() === 'm03');

  // S1 Chatarreo
  let g = prep(app, 's1');
  check('S1: nivel = progreso', g.level === app.progress.simLevel());
  grab(app, 'contenedor');
  check('S1: 15 contenedores', g.inventory.contenedor === 15 || g.state === 'won');
  finish(app);
  check('S1 cumplida', g.state === 'won');
  step(app, 80); press(app, 'Enter');
  const r1 = app.result.reward.credits;
  check('S1 paga recompensa (500 + 60·nivel)', r1 === 500, `${r1}`);
  click(app, 'CONTINUAR');
  g = prep(app, 's1'); grab(app, 'contenedor'); finish(app); step(app, 80); press(app, 'Enter');
  check('S1 repetible: vuelve a pagar', app.result.reward.credits === r1);
  click(app, 'CONTINUAR');
  g = prep(app, 's1'); g.mission.cur.kids[1].left = 0.05; step(app, 20);
  check('S1: se agota el tiempo y se pierde', g.state === 'failed' && /tiempo/i.test(g.endReason));
  leaveLost(app);

  // Recompensa escalada por el progreso
  const lvl = newApp(); chainTo(lvl, 'm07');
  check('Recompensa escala con el progreso (S1 en nivel 7: 500 + 4·60)', lvl.progress.rewardCredits(G.data.missionById('s1')) === 740, `${lvl.progress.rewardCredits(G.data.missionById('s1'))}`);
  check('Y no pasa de ~40 % de una principal', ['s1', 's2', 's3', 's4', 's5'].every((id) => lvl.progress.rewardCredits(G.data.missionById(id)) <= 0.4 * 3000));

  // S2 Escolta
  app.progress.data.credits = 0;
  g = prep(app, 's2'); talk(app); step(app, 2);
  check('S2: carguero lento, 700 de casco', g.ally('carguero') && g.ally('carguero').maxHp === 700 && g.ally('carguero').kind === 'freighter');
  let guard = 0;
  while (g.state === 'playing' && g.ally('carguero') && guard++ < 60 * 400) { const c = g.ally('carguero'); g.player.x = c.x - 100; g.player.y = c.y + 60; c.hp = c.maxHp; step(app); }
  finish(app);
  check('S2: el carguero llega a su destino', g.state === 'won', `t=${(guard / 60).toFixed(0)} s`);
  leaveWon(app);

  // S3 Cacería
  check('S3: la nodriza depende del progreso', G.data.huntMatrix(3) === 'matrizEnjambre' && G.data.huntMatrix(5) === 'matrizArtillera' &&
    G.data.huntMatrix(7) === 'matrizFocal' && G.data.huntMatrix(9) === 'matrizSembradora' && G.data.huntMatrix(12) === 'matrizSimbionte');
  g = prep(app, 's3');
  const caza = g.enemies.find((e) => e.tag === 'caza');
  check('S3: aparece la Matriz Enjambre (progreso 3) con barra de jefe', caza && caza.defId === 'matrizEnjambre');
  talk(app); step(app, 5);
  check('S3: barra de jefe', !!g.bossBar);
  caza.takeDamage(1e9, g); step(app, 5); finish(app);
  check('S3 cumplida al destruirla', g.state === 'won');
  step(app, 80); press(app, 'Enter'); click(app, 'CONTINUAR');

  // S4 Pilotaje
  g = prep(app, 's4'); talk(app);
  check('S4: sin armas', g.player.weaponsLocked === true);
  const credits0 = g.credits;
  const ring = g.mission.cur;
  check('S4: 12 anillos y asteroides retirados de ellos', ring.pts.length === 12 && ring.pts.every((q) => g.map.isFree(q.x, q.y, 100)));
  for (let i = 0; i < 12; i++) { const q = ring.pts[i]; g.player.x = q.x; g.player.y = q.y; step(app, 2); }
  step(app, 3);
  check('S4: bonus de créditos según el tiempo', g.credits > credits0 && g.player.weaponsLocked === false, `+${g.credits - credits0} cr`);
  finish(app);
  check('S4 cumplida', g.state === 'won');
  step(app, 80); press(app, 'Enter'); click(app, 'CONTINUAR');

  // S5 Supervivencia
  g = prep(app, 's5');
  const c5 = g.credits; step(app, 60 * 61);
  check('S5: +150 créditos por minuto', g.credits - c5 >= 150 && g.mission.cur.paid === 1, `+${g.credits - c5}`);
  check('S5: oleadas infinitas en marcha', g.spawner.setId === 'arena' && g.state === 'playing');
  step(app, 60 * 240);
  finish(app);
  check('S5: a los 5 minutos se gana', g.state === 'won');
}

console.log(ok ? '\nTODO OK' : '\nHAY FALLOS');
process.exit(ok ? 0 : 1);
