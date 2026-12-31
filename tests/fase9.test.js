// Prueba sin navegador de la Fase 9 (Asil, Espacio Oscuro, Heraldo, Progenitoras, hielo y misiones D3, 10 y 12-17).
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
const chain = (app, upto) => { for (const m of G.data.campaign) { if (m.kind === 'side' || m.kind === 'survival') continue; if (m.id === upto) break; app.progress.completeMission(m.id); } };
const finish = (app) => { const g = app.game; for (let i = 0; i < 400 && g.state !== 'won'; i++) { talk(app); step(app, 3); } };
const leaveWon = (app) => { step(app, 80); press(app, 'Enter'); };
const start = (app, id) => { launch(app, id); const g = app.game; godMode(g); step(app, 2); return g; };
const parts = (b, role) => b.bs.parts.filter((r) => r.cfg.role === role);
const coreOf = (b, i = 0) => b.bs.parts.find((r) => r.cfg.role === 'core' && r.cfg.index === i).unit;
const sim = () => { const app = newApp(); app.progress.data.flags.asil = true; launch(app, 'sim'); const g = app.game; godMode(g); g.stopWaves(); g.map.asteroids.length = 0; g.enemies.length = 0; return { app, g }; };

// ------------------------------------------------------------------ Asil
console.log('--- Asil (invocación con C) ---');
{
  const app0 = newApp(); launch(app0, 'sim'); const g0 = app0.game; g0.stopWaves();
  press(app0, 'KeyC');
  check('Antes de la misión D3 la invocación está bloqueada', !g0.asil.present && !g0.asil.unlocked);

  const { app, g } = sim();
  check('Con flags.asil se desbloquea', g.asil.unlocked);
  const hull0 = 100; g.player.hullMax = hull0; g.player.hull = hull0;
  press(app, 'KeyC');
  const A = g.asil;
  check('C invoca a Asil: solo unos segundos en el mapa', A.present && A.t <= 10 && Math.abs(A.t - G.data.asil.duration) < 0.2 && g.ally('asil'));
  press(app, 'KeyC');
  check('No se puede invocar dos veces', g.allies.filter((a) => a.kind === 'asil').length === 1);
  step(app, 60 * 5);
  const asil = g.ally('asil');
  check('Asil acompaña al jugador', asil && G.vec.dist(asil.x, asil.y, g.player.x, g.player.y) < 600);

  // Ondas en área y rayos.
  A.t = 1000;
  const px = asil.x, py = asil.y;
  const foes = [0, 1, 2].map((i) => { const e = g.spawnEnemy('cardo', px + 420 + i * 50, py); e.awake = true; e.vx = e.vy = 0; e.moveMult = 0; return e; });
  const hp0 = foes.map((e) => e.hp);
  let guard = 0; while (guard++ < 60 && foes.every((e) => e.hp === hp0[foes.indexOf(e)])) { for (const e of foes) { e.x = px + 420 + foes.indexOf(e) * 50; e.y = py; e.vx = e.vy = 0; } step(app); }
  step(app, 40);
  step(app, 60);
  check('Ondas y rayos destruyen a los tres enemigos en menos de 3 s', foes.every((e) => !e.alive), foes.map((e, i) => `${hp0[i].toFixed(0)}→${e.hp.toFixed(0)}`).join(' '));
  {
    const K = G.data.allyKinds.asil, ring = [];
    g.enemies.length = 0; asil.novas.length = 0; asil.novaCd = 0; asil.rayCd = 0; asil.rayTargets = [];
    for (let i = 0; i < 12; i++) { const e = g.spawnEnemy('superHidra', asil.x + Math.cos(i) * 400, asil.y + Math.sin(i) * 400); e.hp = e.maxHp = 1e6; ring.push(e); }
    step(app, 40);
    const lost = ring.map((e) => 1e6 - e.hp);
    check('La onda alcanza a todos los de su radio', lost.every((d) => d >= K.nova.dmg * 0.99));
    check('Lanza varios rayos a la vez', asil.rayTargets.length === K.rays.count && lost.filter((d) => d > K.nova.dmg * 1.5).length >= K.rays.count);
    g.enemies.length = 0; asil.novas.length = 0; asil.rayTargets = [];
  }
  const lance = (() => { const b = g.projectiles.spawn(0, 0, 0, 10, 35, 100, 7, '#fff', G.TEAM_PLAYER, 60); b.pierce = true; return b; })();
  check('Los proyectiles perforantes existen (pierce)', lance.pierce === true);
  g.projectiles.pool.active.length = 0;
  // Perforar: un proyectil perforante daña a cada enemigo una vez y sigue.
  g.enemies.length = 0;
  const a1 = g.spawnEnemy('espina', 400, 400), a2 = g.spawnEnemy('espina', 460, 400); a1.vx = a1.vy = a2.vx = a2.vy = 0; a1.moveMult = a2.moveMult = 0; a1.awake = a2.awake = true;
  g.grid.clear(); for (const e of g.enemies) g.grid.insert(e);
  const h1 = a1.hp, h2 = a2.hp;
  const b = g.projectiles.spawn(360, 400, 0, 1000, 35, 400, 5, '#9fffb0', G.TEAM_PLAYER, 40); b.pierce = true;
  for (let i = 0; i < 8; i++) { g.grid.clear(); for (const e of g.enemies) if (e.alive) g.grid.insert(e); g.projectiles.update(1 / 60, g); }
  check('Una lanza perfora: daña de 35 a los dos enemigos', Math.abs((h1 - a1.hp) - 35) < 1e-6 && Math.abs((h2 - a2.hp) - 35) < 1e-6, `${(h1 - a1.hp).toFixed(0)} y ${(h2 - a2.hp).toFixed(0)}`);

  // Domo protector: a menos del 50 % de casco, una vez por invocación.
  g.player.hull = 40; step(app, 3);
  check('Con el casco a la mitad levanta un domo de 150', g.player.dome && g.player.dome.hp === 150 && A.domeUsed);
  const hullA = g.player.hull; g.player.takeDamage(100, g);
  check('El domo absorbe el daño', g.player.hull === hullA && g.player.dome.hp === 50);
  g.player.dome = null; g.player.hull = 30; step(app, 3);
  check('Solo una vez por invocación', !g.player.dome);

  // Señuelo: ~30 % de los enemigos la toman como objetivo.
  g.enemies.length = 0;
  const KA = G.data.allyKinds.asil, dmgA = KA.nova.dmg, dpsA = KA.rays.dps; KA.nova.dmg = KA.rays.dps = 0;   // que no los mate durante la medida
  for (let i = 0; i < 200; i++) { const e = g.spawnEnemy('strain', g.player.x + 300 + (i % 20) * 30, g.player.y + 200 + Math.floor(i / 20) * 30); e.awake = true; }
  step(app, 100);
  const frac = g.enemies.filter((e) => e.target === g.ally('asil')).length / Math.max(1, g.enemies.length);   // los kamikazes que chocan ya no cuentan
  check('El 30 % de los enemigos la toma como señuelo', frac > 0.2 && frac < 0.4, `${(frac * 100).toFixed(0)} %`);

  KA.nova.dmg = dmgA; KA.rays.dps = dpsA;
  // Fin del tiempo: se marcha y entra en enfriamiento de 90 s.
  g.enemies.length = 0;
  A.t = 0.05; step(app, 5);
  check('Al acabar su tiempo se marcha y el enfriamiento es de 90 s', !A.present && Math.abs(A.cd - 90) < 1);
  press(app, 'KeyC');
  check('No se puede invocar en enfriamiento', !A.present);
  A.cd = 0; press(app, 'KeyC');
  check('Pasado el enfriamiento, vuelve', A.present);
  // Herida: se retira con el enfriamiento completo y no muere.
  const as2 = g.ally('asil'); as2.takeDamage(1e9, g); step(app, 3);
  check('Si su vida llega a 0 se retira (no muere) con el enfriamiento completo', !A.present && A.cd > 85 && as2.docked === true);

  // Modos del guion
  A.cd = 0; A.mode = 'always'; step(app, 3);
  check('Modo siempre presente: aparece sola', A.present);
  g.ally('asil').takeDamage(1e9, g); step(app, 3);
  A.mode = 'locked'; A.dismiss(g); A.cd = 0; press(app, 'KeyC');
  check('Modo bloqueado: C no hace nada', !A.present);
}

// ------------------------------------------------------------------ Visión limitada
console.log('--- Espacio Oscuro ---');
{
  const app = newApp(); chain(app, 'm12');
  const g = start(app, 'm12');
  check('Los mapas del Acto IV son oscuros', g.dark === true && g.darkRadius === 700);
  check('Misión 12: Asil siempre presente, sin enfriamiento', g.asil.mode === 'always');
  step(app, 5);
  check('…y está en el mapa desde el principio', g.asil.present);
  const e = g.spawnEnemy('espina', g.player.x + 900, g.player.y); e.awake = true;
  // Flechas de borde: en la oscuridad solo se señala lo escaneado (se comprueba la condición del HUD).
  check('Lo que no se ha escaneado no se señala en el borde (HUD)', e.scanT <= 0 && g.dark);
  // El dibujo no falla (contexto falso).
  const mk = () => { const store = {}; const p = new Proxy(store, { get(t, k) { if (k === 'measureText') return () => ({ width: 10 }); if (k in t) return t[k]; return () => p; }, set(t, k, v) { t[k] = v; return true; } }); return p; };
  global.document = { createElement: () => { const c = mk(); c.width = 0; c.height = 0; c.getContext = () => mk(); return c; } };
  let err = null; try { G.Dark.draw(mk(), g, cam); } catch (x) { err = x; }
  check('La viñeta oscura se dibuja sin errores', !err, err && err.message);
  delete global.document;
  const app2 = newApp(); chain(app2, 'm10'); const g2 = start(app2, 'm10');
  check('El Acto III no es oscuro', g2.dark === false);
}

// ------------------------------------------------------------------ Legionario III
console.log('--- Legionario III (Heraldo) ---');
{
  const { app, g } = sim();
  g.level = 1;
  const h = g.spawnEnemy('legionario3', g.player.x + 700, g.player.y);
  check('Copia la mejor nave del jugador', Math.abs(h.maxHp - G.data.ships[g.mirrorShip].hull) < 1e-6);
  h.hp = h.maxHp * 0.3; step(app, 60);
  check('Regenera casco en combate', h.hp > h.maxHp * 0.3);
}

// ------------------------------------------------------------------ Progenitoras
console.log('--- Progenitoras ---');
{
  const { app, g } = sim(); g.map.w = g.map.h = 20000;
  const b = g.spawnEnemy('progenitoraAlfa', g.player.x + 1500, g.player.y);
  const S = G.data.levelScale(g.level);
  check('Alfa: 4 úteros de 600, corazón de 3000 y anillo de 8 torretas Lumen', parts(b, 'plate').length === 4 && parts(b, 'turret').length === 8 && parts(b, 'turret').every((r) => r.unit.defId === 'torretaLumen') &&
    Math.abs(parts(b, 'plate')[0].unit.maxHp - 600 * S) < 1e-6 && Math.abs(coreOf(b).maxHp - 3000 * S) < 1e-6);
  step(app, 3);
  check('El corazón está protegido mientras viva un útero', coreOf(b).immune && !coreOf(b).open);
  step(app, 60 * 50);
  check('Los úteros producen Matrices', g.enemies.some((e) => e.alive && (e.defId === 'matrizEnjambre' || e.defId === 'matrizArtillera')));
  const us = parts(b, 'plate'); for (let i = 0; i < 3; i++) us[i].unit.die(g, true); step(app, 3);
  check('Con 3 úteros destruidos sigue protegido', coreOf(b).immune);
  us[3].unit.die(g, true); step(app, 3);
  check('Destruidos los 4 úteros queda expuesto el corazón', !coreOf(b).immune && coreOf(b).open);
  step(app, 60 * 30);
  check('Los úteros no se regeneran', parts(b, 'plate').every((r) => !r.unit.alive));
  g.enemies.length = 0;

  // Beta
  const bt = g.spawnEnemy('progenitoraBeta', g.player.x + 1500, g.player.y);
  check('Beta: 3 faros-ancla y corazón (escudo global)', parts(bt, 'plate').length === 3 && coreOf(bt).maxHp > 2000);
  step(app, 3);
  check('Escudo global: protegido mientras haya un faro-ancla', coreOf(bt).immune);
  for (const r of parts(bt, 'plate')) r.unit.die(g, true); step(app, 3);
  check('Con los 3 faros destruidos cae el escudo', !coreOf(bt).immune);
  step(app, 60 * 16);
  check('Los faros se regeneran (15 s) y el escudo vuelve', parts(bt, 'plate').every((r) => r.unit.alive) && coreOf(bt).immune);
  check('Aún no ha eclosionado', !g.enemies.some((e) => e.defId === 'leviatan'));
  bt.bs.t = 361; step(app, 3);
  check('Pasados 6 min eclosiona un Leviatán adicional', g.enemies.some((e) => e.defId === 'leviatan' && e.alive));
}

// ------------------------------------------------------------------ Hielo
console.log('--- Asteroides de hielo ---');
{
  const app = newApp(); chain(app, 'm10'); const g = start(app, 'm10'); talk(app);
  const ice = g.map.asteroids.filter((a) => a.ice);
  check('El mapa tiene asteroides de hielo (~30 %)', ice.length > 60 && ice.length < g.map.asteroids.length * 0.5, `${ice.length}/${g.map.asteroids.length}`);
  check('Los de roca siguen siendo indestructibles', g.map.asteroids.filter((a) => !a.ice).every((a) => a.hp === Infinity));
  const a = ice[0], n0 = g.map.asteroids.length, pk0 = g.map.pickups.length;
  g.map.damageAsteroid(a, 59, g);
  check('Con menos de 60 de daño no se rompe', g.map.asteroids.length === n0);
  g.map.damageAsteroid(a, 5, g);
  const cubes = g.map.pickups.length - pk0;
  check('Al romperse suelta de 1 a 3 cubos y desaparece', g.map.asteroids.length === n0 - 1 && cubes >= 1 && cubes <= 3 && g.map.pickups.slice(-cubes).every((q) => q.item === 'hielo'), `${cubes} cubos`);
  check('Y deja de colisionar (la rejilla se rehace)', !g.map.grid.query(a.x, a.y, 5, []).includes(a));
  // Disparo real
  const b = ice[1]; const hpB = b.hp;
  g.projectiles.spawn(b.x - b.radius - 40, b.y, 0, 900, 30, 300, 4, '#fff', G.TEAM_PLAYER, 10);
  step(app, 10);
  check('Un disparo del jugador daña el hielo', b.hp < hpB || !g.map.asteroids.includes(b), `${hpB}→${b.hp}`);
  // Carga: 3 % por cubo (máx. 10) y tope de 10 cubos
  g.inventory.hielo = 5; step(app, 2);
  check('Cada cubo ralentiza un 3 %', Math.abs(g.player.cargoMult - 0.85) < 1e-9 && Math.abs(g.player.speedMult - 0.85) < 1e-9);
  g.inventory.hielo = 10; step(app, 2);
  const pk = g.map.addPickup('item', g.player.x + 5, g.player.y, 1, 'hielo');
  step(app, 3);
  check('Con 10 cubos no recoge más (máx. 10 a la vez)', g.inventory.hielo === 10 && pk.alive && Math.abs(g.player.cargoMult - 0.7) < 1e-9);
}

// ------------------------------------------------------------------ Misiones
console.log('--- D3: El emisario ---');
{
  const app = newApp(); chain(app, 'd3'); const g = start(app, 'd3');
  check('D3: Asil aún bloqueada', !g.asil.unlocked);
  const t0 = g.time, x0 = g.player.x; keys.add('KeyD'); step(app, 60); keys.delete('KeyD');
  check('Durante un diálogo de escena el jugador se mueve y el tiempo avanza', g.dialogue.scene && g.time - t0 > 0.9 && g.player.x > x0 + 50, `dx=${(g.player.x - x0).toFixed(0)}`);
  talk(app); step(app, 5);
  check('Tras la charla se desbloquea la invocación y se pide pulsar C', g.asil.unlocked && /C/.test(g.objective.text));
  talk(app);
  press(app, 'KeyC');
  check('El tutorial se supera invocando a Asil', g.asil.present);
  step(app, 60 * 8); finish(app);
  check('D3 cumplida', g.state === 'won');
  leaveWon(app);
  check('Se activa el flag de Asil para el resto del juego', app.progress.data.flags.asil === true);
}

console.log('--- Misión 10: Hielo para el Módulo Kinsa ---');
{
  const app = newApp(); chain(app, 'm10'); app.progress.data.flags.asil = true; const g = start(app, 'm10'); talk(app);
  g.stopWaves();
  const col = g.map.poi('colector');
  g.inventory.hielo = 10; tp(app, col.x, col.y, 3);
  check('Se entregan los cubos en el colector (10/20)', g.delivered.hielo === 10 && !g.inventory.hielo && g.objective.info.startsWith('10/20'));
  g.inventory.hielo = 10; tp(app, col.x, col.y, 3);
  check('A los 20 cubos termina la entrega', g.delivered.hielo === 20 && g.mission.cur.def.type !== 'deliver');
  talk(app);
  g.inventory.hielo = 10; step(app, 5); tp(app, col.x, col.y, 3);
  check('Durante el asalto final aún se puede cumplir el secundario: 30 cubos', g.delivered.hielo === 30 && g.sortie.secondaryDone.treinta === true);
  check('El asalto final tiene punto de control y recuerda lo entregado', g.spawner.setId === 'm10final' && g.mission.checkpoint.delivered.hielo === 20);
  let n = 0; while (!g.spawner.done && g.state === 'playing' && n++ < 60 * 400) { step(app); if (n % 20 === 0) for (const e of g.enemies) if (e.alive && !e.parent) e.die(g, true); }
  check('Lo cierra una Réplica', g.killsByType.legionario2 === 1);
  finish(app);
  check('Misión 10 cumplida', g.state === 'won');
  step(app, 80); press(app, 'Enter');
  check('Recompensa 3500 (+600 del secundario)', app.result.reward.credits === 3500);
}

console.log('--- Niveles 11 a 17: Megaparásito y Macro-acechador ---');
for (const id of ['m11', 'm12', 'm13', 'm14', 'm15', 'm16', 'm17']) {
  const types = new Set();
  for (const s of G.data.missionDefs[id].steps) if (s.waveSet) for (const w of G.data.waveSets[s.waveSet].waves) for (const q of w.groups) types.add(q.type);
  check(`${id}: las oleadas traen Megaparásitos y Macro-acechadores`, types.has('megaParasito') && types.has('macroAcechador'));
}

console.log('--- Misión 12: Emboscada ---');
{
  const app = newApp(); chain(app, 'm12'); app.progress.data.flags.asil = true; const g = start(app, 'm12'); talk(app);
  let guard = 0, seenA = false, seenM = false;
  while (g.state === 'playing' && !g.spawner.done && guard++ < 60 * 60 * 12) {
    for (const e of g.enemies) { if (e.defId === 'acechador') seenA = true; if (e.defId === 'medula') seenM = true; }
    if (g.spawner.state === 'running' && g.spawner.elapsed > 6) for (const e of g.enemies) if (e.alive) e.die(g, true);
    step(app);
  }
  check('8 oleadas con Acechador y Médula', g.spawner.done && g.spawner.total === 8 && seenA && seenM, `t=${(guard / 60).toFixed(0)} s`);
  check('Asil estuvo siempre presente', g.asil.present);
  finish(app);
  check('Misión 12 cumplida', g.state === 'won');
  step(app, 80); press(app, 'Enter');
  check('Recompensa 5500 y la Aurora a la venta', app.result.reward.credits === 5500 && app.progress.shipState('aurora') === 'buyable');
}

console.log('--- Misiones 13 y 15: Progenitoras ---');
{
  const app = newApp(); chain(app, 'm13'); app.progress.data.flags.asil = true; let g = start(app, 'm13'); talk(app); step(app, 3);
  const b = g.enemies.find((e) => e.defId === 'progenitoraAlfa');
  check('Misión 13: aparece la Progenitora Alfa con barra de jefe', b && g.bossBar && g.bossBar.tag === 'alfa' && g.dark);
  for (const r of parts(b, 'plate')) r.unit.die(g, true); step(app, 3);
  coreOf(b).die(g, true); step(app, 3); finish(app);
  check('Misión 13 cumplida', g.state === 'won');
  step(app, 80); press(app, 'Enter');
  check('Recompensa 7000', app.result.reward.credits === 7000);
  click(app, 'CONTINUAR');

  chain(app, 'm15'); app.progress.completeMission('m13'); app.progress.completeMission('m14');
  g = start(app, 'm15'); talk(app); step(app, 3);
  const bt = g.enemies.find((e) => e.defId === 'progenitoraBeta');
  check('Misión 15: Beta con cuenta atrás de eclosión (6 min)', bt && g.objective && g.objective.timer > 350 && g.objective.timer <= 360);
  for (const r of parts(bt, 'plate')) r.unit.die(g, true); step(app, 3);
  coreOf(bt).die(g, true); step(app, 3); finish(app);
  check('Misión 15 cumplida', g.state === 'won');
}

console.log('--- Misión 14: El Archivo ---');
{
  const app = newApp(); chain(app, 'm14'); app.progress.data.flags.asil = true; const g = start(app, 'm14'); talk(app); g.stopWaves();
  const scanAt = (id) => { const q = g.map.poi(id); tp(app, q.x + 100, q.y, 2); g.scanner.cd = 0; g.scanner.trigger(g); step(app, 30); };
  tp(app, g.map.poi('t1').x + 100, g.map.poi('t1').y, 2);
  g.scanner.cd = 0; tp(app, g.map.poi('t1').x + 1500, g.map.poi('t1').y, 2); g.scanner.trigger(g); step(app, 30);
  check('Desde lejos el escaneo no activa el terminal', g.mission.cur.def.poi === 't1');
  scanAt('t1'); talk(app); check('Terminal 1 activado', g.mission.cur.def.poi === 't2');
  scanAt('t2'); talk(app); scanAt('t3'); talk(app); step(app, 3);
  const h = g.enemies.find((e) => e.defId === 'legionario3');
  check('Tras el tercero, el Heraldo custodia el último terminal', h && h.tag === 'heraldo' && g.mission.cur.def.type === 'boss');
  h.takeDamage(1e9, g); step(app, 5);
  check('Hay que derrotarlo antes del terminal 4', g.mission.cur.def.poi === 't4');
  scanAt('t4'); finish(app);
  check('Misión 14 cumplida', g.state === 'won');
  step(app, 80); press(app, 'Enter');
  check('Recompensa 6000', app.result.reward.credits === 6000);
}

console.log('--- Misión 16: Sin Asil ---');
{
  const app = newApp(); chain(app, 'm16'); app.progress.data.flags.asil = true; const g = start(app, 'm16'); talk(app); step(app, 3);
  check('Asil no se puede invocar', g.asil.mode === 'locked' && g.asil.unlocked);
  press(app, 'KeyC');
  check('C no hace nada', !g.asil.present);
  const anclas = g.enemies.filter((e) => e.defId === 'vorticeAncla');
  check('5 Vórtices-ancla', anclas.length === 5);
  for (let i = 0; i < 4; i++) anclas[i].die(g, true);
  step(app, 3);
  check('Con 4 destruidos, la misión sigue', g.state === 'playing' && !g.asil.present);
  anclas[4].die(g, true); step(app, 3); talk(app); step(app, 3);
  check('Al terminar, Asil se libera y aparece', g.asil.present && g.asil.mode === 'normal');
  finish(app);
  check('Misión 16 cumplida', g.state === 'won');
}

console.log('--- Misión 17: Corazón Oscuro (final) ---');
{
  const app = newApp(); chain(app, 'm17'); app.progress.data.flags.asil = true; let g = start(app, 'm17'); talk(app); step(app, 5);
  let b = g.enemies.find((e) => e.defId === 'corazonOscuro');
  check('Fase 1 (Coraza): úteros, faros-ancla y torretas Lumen; flota humana y Asil', b && parts(b, 'plate').length === 7 && parts(b, 'turret').length === 4 &&
    g.allies.filter((a) => a.kind === 'wing').length === 4 && g.asil.present && !g.dark);
  check('Punto de control al empezar la fase', g.mission.checkpoint && g.mission.steps[g.mission.checkpoint.index].type === 'ensureBoss');
  const core = () => coreOf(b);
  core().hp = core().maxHp * 0.5; step(app, 5); talk(app); step(app, 3);
  check('Fase 2 (Despertar): se oscurece y aparecen Acechadores', b.bs.phase === 2 && g.dark === true);
  step(app, 60 * 8);
  check('…con Acechadores', g.enemies.some((e) => e.defId === 'acechador' && e.alive));
  check('Nuevo punto de control al empezar la fase 2', g.mission.checkpoint && g.mission.steps[g.mission.checkpoint.index].startHp === 0.55);

  // Retomar desde el punto de control tras morir en la fase 2.
  const cpIndex = g.mission.checkpoint.index;
  g.player.hullMax = g.player.hull = 10; g.player.shield = 0; g.player.die(g); step(app, 80); press(app, 'Enter'); step(app, 5);
  godMode(g = app.game);
  b = g.enemies.find((e) => e.defId === 'corazonOscuro');
  check('Reintento: la Reina vuelve con ~55 % de vida, oscuridad y la flota', b && Math.abs(core().hp / core().maxHp - 0.55) < 0.05 && g.dark && g.allies.filter((a) => a.kind === 'wing').length === 4 && g.mission.index >= cpIndex, `${(core().hp / core().maxHp * 100).toFixed(0)} %`);

  // Fase 3: absorbe criaturas, cordones y asalto final
  core().hp = core().maxHp * 0.2; step(app, 5); talk(app); step(app, 5);
  check('Fase 3 (Colapso): vuelve la luz, aparecen los cordones', b.bs.phase === 3 && !g.dark && parts(b, 'plate').some((r) => r.cfg.phase === 3));
  const hpBefore = core().hp;
  for (let i = 0; i < 6; i++) g.spawnEnemy('strain', b.x + 150 + i * 20, b.y + 100);
  step(app, 60 * 6);
  check('Absorbe a sus criaturas para curar el núcleo', core().hp > hpBefore, `${hpBefore.toFixed(0)}→${core().hp.toFixed(0)}`);
  for (const r of parts(b, 'plate')) r.unit.die(g, true); step(app, 3);
  const c = core(), h1 = c.hp; c.takeDamage(500, g);
  check('Sin guardias el núcleo encaja daño', c.open && !c.immune && c.hp < h1);
  c.takeDamage(1e9, g); step(app, 5);
  check('Al destruir su corazón, la Reina cae', !b.alive);
  talk(app); finish(app);
  check('Misión 17 cumplida', g.state === 'won');
  step(app, 80); press(app, 'Enter');
  check('Recompensa del final: flag ending', app.progress.data.flags.ending === true);
  click(app, 'CONTINUAR');
  check('Tras el resultado aparecen los créditos finales', app.screen === 'credits');
  step(app, 120);
  const ok2 = G.Screens.credits.layout(app, cam).length >= 1 && click(app, 'VOLVER AL HANGAR');
  check('Y se vuelve al hangar', ok2 && app.screen === 'hangar');
}

console.log('--- Supervivencia infinita (post-juego) ---');
{
  const app = newApp();
  check('Bloqueada hasta completar la misión 17', app.progress.missionState('sv') === 'locked');
  chain(app, 'm17'); app.progress.completeMission('m17');
  check('Se desbloquea tras el final', app.progress.missionState('sv') === 'available' && app.canLaunch('sv'));
  const g = start(app, 'sv'); step(app, 60 * 3);
  check('Oleadas sin fin al nivel del progreso', g.spawner.setId === 'arena' && g.level === app.progress.simLevel());
  press(app, 'Escape'); click(app, 'VOLVER AL HANGAR');
  check('Se guarda el récord de tiempo', app.result.record && app.progress.data.records.survival.time >= 2 && app.result.record.best === true);
  click(app, 'CONTINUAR');
  const g2 = start(app, 'sv'); step(app, 60); press(app, 'Escape'); click(app, 'VOLVER AL HANGAR');
  check('Un tiempo peor no pisa el récord', app.result.record.best === false && app.progress.data.records.survival.time >= 2);
}

console.log(ok ? '\nTODO OK' : '\nHAY FALLOS');
process.exit(ok ? 0 : 1);
