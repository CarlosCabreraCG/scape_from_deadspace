// Prueba sin navegador del nivel 1 reescrito: coordenadas, esquirlas, caja negra, primer Strain, director de Strains,
// embestida, mini-impulso, propulsión final y fin de partida sin congelar.
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = process.argv[2] || path.join(__dirname, '..');
global.window = global;
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [...html.matchAll(/src="(js\/[^"]+)"/g)].map((m) => m[1])
  .filter((f) => !/main\.js|input\.js|loop\.js|debug\.js|starfield\.js|hud\.js|minimap\.js/.test(f));
for (const f of files) vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });
console.warn = () => {};

const keys = new Set(), pressedOnce = new Set(); let mouseL = false;
const input = {
  mouse: { x: 0, y: 0, worldX: 0, worldY: 0 },
  down: (c) => keys.has(c), pressed: (c) => pressedOnce.has(c),
  mouseDown: (b) => b === 0 && mouseL, mousePressed: () => false,
  axis() { return { x: (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0), y: (keys.has('KeyS') ? 1 : 0) - (keys.has('KeyW') ? 1 : 0) }; },
  updateWorldMouse() {},
};
const cam = new G.Camera(); cam.resize(1600, 900);
const game = new G.Game(input, cam);
const step = (n = 1) => { for (let i = 0; i < n; i++) { game.update(1 / 60); pressedOnce.clear(); } };
const press = (c) => { pressedOnce.add(c); step(1); };
const talk = () => { for (let i = 0; i < 3000 && game.dialogue.active && game.state === 'playing'; i++) press('Enter'); };
let ok = true;
const check = (name, cond, info) => { console.log((cond ? 'OK   ' : 'FALLA') + ' ' + name + (info ? '  ' + info : '')); ok = ok && cond; };
const tp = (x, y, n = 2) => { const p = game.player; p.x = p.prevX = x; p.y = p.prevY = y; p.vx = p.vy = 0; step(n); };
const god = () => { game.player.hullMax = game.player.hull = 1e9; };
const CELL = 500, H = 16000, px = (X) => X * CELL, py = (Y) => H - Y * CELL;
const stepIndex = (t, extra) => game.mission.steps.findIndex((s) => s.type === t && (!extra || extra(s)));
const start = () => {
  game.mapId = 'm01'; game.missionDef = G.data.missionDefs.m01; game.sortie = { secondaryDone: {} }; game.level = 1; game.retryFrom = null; game.waveSetId = null;
  game.reset(); god();
  return game.player;
};

console.log('--- Mapa y arranque ---');
let p = start(); const m = game.map;
check('Mapa de 16 × 32 cuadros', m.w === 8000 && m.h === 16000);
check('El jugador aparece en 6×0 (centro-abajo)', p.x === px(6) && p.y === py(0));
check('No hay enemigos al empezar (ni siquiera en el anillo)', game.enemies.length === 0 && !game.strains.enabled);
check('Cañones bloqueados al empezar', p.weaponsLocked === true);
check('Durante la intro aún no se marca la zona de búsqueda', !game.map.poi('ultima').discovered && !(game.objective && game.objective.x != null));
talk();
const U0 = game.map.poi('ultima');
check('Al acabar el último diálogo de la intro aparece la zona de búsqueda', U0.discovered && game.objective && game.objective.x === U0.x && game.objective.y === U0.y, game.objective && game.objective.text);
{
  const okLayout = () => {
    const E = ['esq1', 'esq2', 'esq3', 'alde'].map((id) => game.map.poi(id));
    return E[0].y > E[1].y && E[1].y > E[2].y && E[2].y > E[3].y && E[3].y <= py(27.5) && E.every((q) => q.x > px(1) && q.x < px(15));
  };
  const seen = new Set(); let allOk = okLayout();
  for (let i = 0; i < 25; i++) { game.sortie = { secondaryDone: {} }; game.reset(); allOk = allOk && okLayout(); seen.add(Math.round(game.map.poi('esq1').x) + ':' + Math.round(game.map.poi('alde').x)); }
  check('Restos aleatorios en cada partida, cada vez más arriba y ALDE siempre lo más arriba', allOk && seen.size > 15, `variantes=${seen.size}`);
  game.sortie = { secondaryDone: {} }; game.reset(); const before = game.map.poi('esq2').x + ':' + game.map.poi('alde').y;
  game.retry(); check('Al reintentar se conserva la misma disposición', game.map.poi('esq2').x + ':' + game.map.poi('alde').y === before);
  start();
}
check('Ya no existen Corvus ni el punto de salto', !m.poi('corvus') && !m.poi('salto'));
for (let i = 0; i < 600; i++) step(1);
check('Sin enemigos tras 10 s', game.enemies.length === 0);

console.log('--- Mini-impulso ---');
p = start(); tp(px(6), py(4)); keys.add('KeyD'); step(60); keys.delete('KeyD');
const v0 = Math.hypot(p.vx, p.vy); check('Vigía: 5 cargas', p.dashCharges === 5 && p.dashMax === 5);
keys.add('KeyD'); pressedOnce.add('ShiftLeft'); step(1); keys.delete('KeyD');
check('Shift gasta una carga y da un empujón', p.dashCharges === 4 && Math.hypot(p.vx, p.vy) > v0 * 1.4, `v=${Math.hypot(p.vx, p.vy).toFixed(0)}`);
for (let i = 0; i < 4; i++) press('ShiftLeft');
check('Se pueden gastar las 5 cargas', p.dashCharges === 0);
press('ShiftLeft'); check('Sin cargas no hay impulso', p.dashCharges === 0);
step(Math.ceil(G.data.abilities.dash.recharge * 60) + 5);
check('Una carga se recarga cada ~3,5 s', p.dashCharges === 1, `n=${p.dashCharges}`);

console.log('--- Strains: perseguidor / precipitador ---');
p = start(); tp(px(6), py(10)); const O = G.data.enemies.strain.osc;
const sA = game.spawnEnemy('strain', p.x + 1200, p.y); sA.mode = 1; sA.modeT = 99; sA.face(p.x, p.y);
let maxErr = 0, top = 0; for (let i = 0; i < 90; i++) { step(1); maxErr = Math.max(maxErr, Math.abs(G.util.angleDiff(sA.heading, Math.atan2(p.y - sA.y, p.x - sA.x)))); top = Math.max(top, sA.speed); }
check('Perseguidor: vector perfecto y algo más rápido que la nave', maxErr < 1e-6 && Math.abs(top - O.chaseSpeed) < 1 && O.chaseSpeed > p.maxSpeed, `err=${maxErr.toExponential(1)} v=${top.toFixed(0)}`);
// Precipitador: se dispara como una bala con el rumbo imperfecto y lo mantiene.
p = start(); tp(px(6), py(10)); p.hull = p.hullMax = 1e9;
const sB = game.spawnEnemy('strain', p.x + O.range + 150, p.y); sB.mode = 2; sB.rushLeft = 3; sB.face(p.x, p.y);
let n = 0; while (sB.rushT <= 0 && n++ < 400) step(1);
const err = Math.abs(G.util.angleDiff(sB.heading, Math.atan2(p.y - sB.y, p.x - sB.x)));
check('Precipitador: embiste al acercarse con un error de puntería (nunca perfecto)', sB.rushT > 0 && err >= O.aimMin - 0.02 && err <= O.aimMax + 0.05, `err=${err.toFixed(2)} rad`);
const h0 = sB.heading; p.y += 300; p.prevY = p.y; step(30);
check('Mantiene rumbo aunque el jugador se mueva y gana velocidad de bala', Math.abs(sB.heading - h0) < 1e-6 && sB.speed > O.chaseSpeed * 1.5, `v=${sB.speed.toFixed(0)}`);
check('Vuelve a dirigirse al jugador 1,5 s antes que en la versión anterior', O.hold + O.recoverTime <= 2.7 - 1.5 + 0.01, `hold+recuperación=${(O.hold + O.recoverTime).toFixed(1)} s`);
// Hace 2-3 embestidas y vuelve a perseguidor.
p = start(); tp(px(6), py(10)); p.hull = p.hullMax = 1e9;
const sC = game.spawnEnemy('strain', p.x + 600, p.y); sC.mode = 2; sC.rushLeft = 3; sC.noSuicide = true; sC.face(p.x, p.y);
let rushes = 0, prevRush = 0, backToChase = false;
for (let i = 0; i < 60 * 20; i++) { p.x = p.prevX = px(6); p.y = p.prevY = py(10); step(1); if (sC.rushT > 0 && prevRush <= 0) rushes++; prevRush = sC.rushT; if (rushes >= 3 && sC.mode === 1) { backToChase = true; break; } }
check('Precipitador: hace 3 embestidas y luego pasa a perseguidor', rushes === 3 && backToChase, `embestidas=${rushes}`);
const sD = sC; let mode = sD.mode, switches = 0;
for (let i = 0; i < 60 * 25; i++) { p.x = p.prevX = px(6); p.y = p.prevY = py(10); step(1); if (sD.mode !== mode) { switches++; mode = sD.mode; } }
check('Oscila de forma continua entre los dos comportamientos', switches >= 3, `cambios=${switches}`);
let m1 = 0, m2 = 0; for (let i = 0; i < 200; i++) { const q = new G.Enemy('strain', px(6) + 2000, py(10)); G.AI.oscillator(q, 1 / 60, game); if (q.mode === 1) m1++; else if (q.mode === 2) m2++; }
check('Cada Strain arranca con un comportamiento al azar', m1 > 60 && m2 > 60, `persigue=${m1} precipita=${m2}`);

console.log('--- Esquirlas y escáner ---');
p = start(); const sc = game.scanner;
const P = (id) => game.map.poi(id), R = 500;
talk(); tp(P('ultima').x, P('ultima').y, 3);
check('Al llegar a la zona de búsqueda toca escanear', game.mission.cur.def.type === 'findPoi' && game.mission.cur.def.poi === 'esq1');
tp(P('esq1').x + 60, P('esq1').y, 5);
check('Las esquirlas NO se descubren al acercarse', !P('esq1').discovered);
tp(P('esq1').x, P('esq1').y + 1700, 3); sc.cd = 0; press('KeyF'); step(80);
check('F solo ve cerca: desde >3 cuadros no encuentra nada', !P('esq1').discovered && sc.maxR === 1500);
tp(P('esq1').x, P('esq1').y + 400, 3); sc.cd = 0; press('KeyF'); step(60);
check('F descubre las esquirlas cercanas y brillan', P('esq1').discovered && P('esq1').glowT > 0);
check('El escaneo no revela las siguientes (lejos)', !P('esq2').discovered);
check('Suena "found"; aún no se marca dónde seguir', game.mission.cur.def.id === 'found' && !(game.objective && game.objective.x === P('esq2').x));
talk();
check('Tras el último diálogo de "found" aparece la flecha hacia la siguiente zona', game.objective && game.objective.x === P('esq2').x && game.objective.y === P('esq2').y + R, game.objective && game.objective.text);
step(60 * 8);
check('El brillo se apaga', P('esq1').glowT <= 0);
tp(P('esq2').x, P('esq2').y + 1700, 3); sc.cd = 0; press('KeyF'); step(60);
check('Desde más de 3 cuadros aún no se ve la siguiente', !P('esq2').discovered);
tp(P('esq2').x, P('esq2').y + R, 3); sc.cd = 0; press('KeyF'); step(60);
check('Escaneando cerca aparece el rastro siguiente', P('esq2').discovered);
tp(P('esq3').x, P('esq3').y + R, 3); sc.cd = 0; press('KeyF'); step(60);
check('…y luego el siguiente', P('esq3').discovered);
if (G.vec.dist(P('esq3').x, P('esq3').y, P('alde').x, P('alde').y) > 1520) {
  tp(P('esq3').x, P('esq3').y, 3); sc.cd = 0; press('KeyF'); step(60);
  check('Desde la última esquirla el módulo ALDE aún no se ve', !P('alde').discovered);
}
tp(P('alde').x, P('alde').y + R, 3); sc.cd = 0; press('KeyF'); step(60);
check('Acercándose, el escáner descubre el módulo ALDE', P('alde').discovered && P('alde').label === 'Módulo ALDE');

console.log('--- Diálogos: tiempos y saltos ---');
{
  const d = new G.Dialogue();
  const T = G.data.dialogueTiming;
  check('Duración por línea = escribirse + tiempo en pantalla', Math.abs(G.Dialogue.duration('x'.repeat(45)) - (1 + T.holdBase + 45 * T.holdPerChar)) < 1e-9);
  check('Una línea puede fijar su tiempo en pantalla (3.er elemento)', Math.abs(G.Dialogue.duration('x'.repeat(45), 2) - 3) < 1e-9);
  const until = d.play([['ofelia', 'uno', 0.5], ['piloto', 'dos'], ['ofelia', 'tres']]);
  let t = 0; while (d.finished < 1 && t < 10) { d.update(1 / 60, null); t += 1 / 60; }
  check('El tiempo fijado se respeta', t < 0.5 + 3 / 45 + 0.1, `t=${t.toFixed(2)}`);
  d.skipTo(until);
  check('skipTo salta el resto del bloque', !d.active && d.finished === until);
}

console.log('--- ALDE: caja negra y primer Strain ---');
const alde = game.map.poi('alde');
game.mission.goto(stepIndex('reachArea', (q) => q.poi === 'alde')); step(2);
tp(alde.x + 100, alde.y, 3);
check('Al llegar suena el diálogo de los restos', game.mission.cur.def.type === 'dialogue' && game.mission.cur.def.id === 'wreck');
step(60 * 2);
check('El contador NO corre mientras suena "Recibido, recupera la caja negra"', !game.mission.vars.bb || game.mission.vars.bb.p === 0);
talk();
check('Después empieza el contador, con círculo pequeño', game.mission.cur.def.type === 'blackBoxEvent' && game.objective.zone === 150);
check('Aún sin enemigos y con cañones bloqueados', game.enemies.length === 0 && p.weaponsLocked);
const ev = game.mission.cur, bb = game.mission.vars.bb;
check('El contador dura hasta después del impulso del perseguidor (aparición + diálogo + 5 s)', bb.T > ev.def.spawnAt + 15 && bb.T < ev.def.spawnAt + 45, `T=${bb.T.toFixed(1)} s`);
tp(alde.x + 100, alde.y, 1); step(60 * 3);
check('El contador avanza dentro del círculo', bb.p > 2.5 && bb.p < ev.spawnAt, `p=${bb.p.toFixed(1)}`);
p.x = p.prevX = alde.x + 1000; p.y = p.prevY = alde.y; step(60 * 2);
check('Fuera del círculo el contador se detiene y se conserva', bb.p < 3.5 && game.objective.info.includes('vuelve'), `p=${bb.p.toFixed(1)}`);
tp(alde.x + 100, alde.y, 1);
const tot0 = game.dialogue.total; let first = null;
for (let i = 0; i < 60 * 30 && !first; i++) { step(1); first = game.enemies.find((e) => e.tag === 'elite'); }
check('El primer Strain aparece a los 6 s de contador', first && first.defId === 'strain' && first.maxHp > 12 && Math.abs(bb.p - ev.spawnAt) < 0.2, first && `p=${bb.p.toFixed(1)}/${bb.T.toFixed(0)}`);
check('Aparece QUIETO y con la firma desconocida', first.hold && first.speed === 0);
check('Solo hay strains y es el único (el primero es un hito)', game.enemies.length === 1 && !game.strains.enabled && game.bossBar && game.bossBar.tag === 'elite');
check('El diálogo "contact" se encola UNA vez (8 líneas)', game.dialogue.total - tot0 === 8, `líneas=${game.dialogue.total - tot0}`);
const pos0 = { x: first.x, y: first.y };
const base = () => game.mission.cur.base;
let guard = 0; while (game.dialogue.finished - base() < 2 && guard++ < 60 * 40) step(1);
check('Durante las primeras líneas sigue sin moverse', first.hold && first.x === pos0.x && first.y === pos0.y);
const d0 = G.vec.dist(first.x, first.y, p.x, p.y);
guard = 0; while (game.dialogue.finished - base() < 4 && guard++ < 60 * 40) step(1);
check('Al llegar el aviso de colisión ya lleva moviéndose', G.vec.dist(first.x, first.y, p.x, p.y) < d0 - 60, `${d0.toFixed(0)} -> ${G.vec.dist(first.x, first.y, p.x, p.y).toFixed(0)}`);
guard = 0; while (game.dialogue.finished - base() < 6 && guard++ < 60 * 40) step(1);
const dArr = G.vec.dist(first.x, first.y, p.x, p.y);
check('Justo al terminar "Recibido, esquive el asteroide" ya está junto al jugador (en pantalla)', dArr < 700 && dArr > 300, `d=${dArr.toFixed(0)} px`);
check('…y es entonces cuando lo persigue (se suelta)', !first.hold);
check('A esa hora aún falta contador (el impulso llega antes de que acabe)', bb.T - bb.p > 2 && bb.T - bb.p < 12, `faltan ${(bb.T - bb.p).toFixed(1)} s`);
check('Los cañones siguen bloqueados hasta "Habilitando cañones"', p.weaponsLocked);
guard = 0; while (game.dialogue.finished - base() < 7 && guard++ < 60 * 40) step(1);
check('Cañones habilitados en la última línea', !p.weaponsLocked);
step(60 * 30);
check('El diálogo "contact" no se repite', game.dialogue.total - tot0 === 8, `líneas=${game.dialogue.total - tot0}`);
check('No muere al chocar: hay que destruirlo', first.alive);
p.x = p.prevX = alde.x + 1500; step(30);
const bpBefore = bb.p; step(60);
check('El contador persiste al alejarse', bb.p === bpBefore);
// El objetivo "Recogiendo caja negra" sigue visible mientras dura el contacto.
tp(alde.x + 100, alde.y, 1); const bpMid = bb.p;
check('Con el objeto ya en escena el objetivo sigue incluyendo "Recogiendo caja negra" con su %', /Esquiva/.test(game.objective.text) && /Recogiendo caja negra/.test(game.objective.text) && /%/.test(game.objective.info) && game.objective.zones && game.objective.zones[0].r === 150, game.objective.text);
p.x = p.prevX = alde.x + 1000; p.y = p.prevY = alde.y; first.x = first.prevX = p.x + 350; first.y = first.prevY = p.y + 100;   // se aleja del círculo: el contador queda en pausa
const deathAt = { x: first.x, y: first.y };
first.takeDamage(1e9, game); step(5);
check('Al destruirlo desaparece la barra y sigue el guion', !game.bossBar && game.mission.cur.def.id === 'afterElite');
check('…y el objetivo de la caja negra NO desaparece', /Recogiendo caja negra/.test(game.objective.text) && game.objective.zones, game.objective.text);
check('Aún no hay más Strains', !game.strains.enabled && game.enemies.length === 0);
talk();
const R1 = game.map.poi('resto1'), R2 = game.map.poi('resto2');
check('Se dejan dos esquirlas donde murió el Strain', R1 && R2 && !R1.discovered && Math.hypot(R1.x - deathAt.x, R1.y - deathAt.y) < 120, R1 && `d=${Math.hypot(R1.x - deathAt.x, R1.y - deathAt.y).toFixed(0)}`);
check('Primero hay que escanear los restos del contacto', game.mission.cur.def.type === 'findPoi' && /restos del contacto/.test(game.objective.text) && /Recogiendo/.test(game.objective.text));
check('El primer escaneo NO enciende el radar ni invoca enemigos', !game.radarEnabled && game.enemies.length === 0);
sc.cd = 0; press('KeyF'); step(30);
check('El escaneo muestra los restos del contacto', R1.discovered && R1.glowT > 0 && !game.radarEnabled && game.radarBlips.length === 0 && game.enemies.length === 0);
check('Suena el resto del diálogo (enviando data / escanee toda el área)', game.mission.cur.def.id === 'afterScan');
step(60);
check('Aún sin radar ni enemigos mientras suena', !game.radarEnabled && game.enemies.length === 0);
// Segundo escaneo (durante el diálogo): lo salta y ese F cuenta.
sc.cd = 0; press('KeyF'); step(3);
check('F durante ese diálogo lo salta; el segundo escaneo cuenta', !game.dialogue.active && game.mission.cur.def.type === 'wait', game.mission.cur.def.type);
check('Punto de control justo antes del segundo escaneo', game.mission.checkpoint && game.mission.checkpoint.index === stepIndex('scanPulse'));
check('La línea de la caja negra se oculta con el escaneo general', !/Recogiendo/.test((game.objective && game.objective.text) || ''));
step(15);
check('El radar no se enciende hasta que la onda recorre el mapa (0,5 s)', !game.radarEnabled && game.radarBlips.length === 0);
const t0 = game.time; step(30);
check('Tras 0,5 s: radar, puntos rojos y emboscada de perseguidores cerca del jugador', game.radarEnabled && game.radarBlips.length >= 250 &&
  game.enemies.length >= 8 && game.enemies.every((e) => G.vec.dist(e.x, e.y, p.x, p.y) < 2000), `strains=${game.enemies.length}`);
check('Los de la emboscada empiezan como perseguidores', game.enemies.filter((e) => e.mode === 1).length >= 8);
check('Nada se congela: el diálogo suena sin escena y el tiempo avanza', game.dialogue.active && !game.dialogue.scene && game.time > t0);
step(2);
check('Se activa el director de Strains', game.strains.enabled);
check('Objetivo: fila 0', /fila 0/.test(game.objective.text) && game.objective.y === py(1));
check('7 eventos de dispersos a lo largo de la huida', game.strains.cfg.disperseAtY.length === 7);

// Morir ahora: se reintenta ANTES del segundo escaneo; al repetirlo vuelven los puntos rojos y la primera oleada.
p.takeDamage(1e12, game, false); step(70); press('Enter');
p = game.player; p.hullMax = p.hull = 1e9;
check('Tras morir se reinicia desde antes del segundo escaneo', game.state === 'playing' && game.mission.cur.def.type === 'scanPulse' && game.mission.index === stepIndex('scanPulse'), `paso=${game.mission.cur && game.mission.cur.def.type}`);
check('…sin radar, sin puntos rojos y sin Strains', !game.radarEnabled && game.radarBlips.length === 0 && game.enemies.length === 0 && !game.strains.enabled);
check('…y la caja negra sigue en el objetivo', /Recogiendo caja negra/.test(game.objective.text));
game.scanner.cd = 0; press('KeyF'); step(35);
check('Al escanear de nuevo se pintan otra vez los puntos rojos y viene la oleada', game.radarEnabled && game.radarBlips.length >= 250 && game.enemies.length >= 8, `blips=${game.radarBlips.length} strains=${game.enemies.length}`);
talk();

console.log('--- Caja negra completada después ---');
game.strains.disable(); game.enemies = []; game.chunks.dormant = [];
tp(alde.x + 100, alde.y, 1); step(60 * 50);
check('Volver y completar el contador da la caja negra y desbloquea la bitácora', game.inventory.cajaNegra === 1 && game.mission.secondary[0].done);
const pr = new G.Progress(G.Save.memoryStorage());
const bk = pr.bankSortie({ credits: 0, kills: 0, inventory: { cajaNegra: 1 }, killsByType: {}, tokenIds: [] });
check('La bitácora de ALDE queda guardada', pr.data.logs.alde === true && bk.logs.includes('alde'));

console.log('--- Director de Strains ---');
game.enemies = []; game.chunks.dormant = [];
const D = game.strains;
p.x = p.prevX = px(8); p.y = p.prevY = py(14); step(2);
const Rm = G.data.world.activeRadius * CELL, near = (e) => Math.max(Math.abs(e.x - p.x), Math.abs(e.y - p.y));
let n0 = game.enemies.length; D.horde(); step(1);
const hordeN = game.enemies.length - n0;
check('Horda: 10–15 Strains juntos en el borde de la zona cargada', hordeN >= 10 && hordeN <= 15 && game.enemies.every((e) => near(e) > Rm - 500), `n=${hordeN}`);
game.enemies = []; D.dispersed(); step(1);
check('Dispersos: 14 Strains alrededor, todos en el borde', game.enemies.length >= 10 && game.enemies.every((e) => near(e) > Rm - 600), `n=${game.enemies.length}`);
const angs = game.enemies.map((e) => Math.atan2(e.y - p.y, e.x - p.x));
check('…repartidos en todas las direcciones', Math.max(...angs) - Math.min(...angs) > 4);
game.enemies = [];
let rocks = 0, frees = 0;
for (let i = 0; i < 40; i++) { game.enemies = []; D.cfg.rockChance = 0.5; D.individual(); const e = game.enemies[0]; if (e) { if (e.rock) rocks++; else frees++; } }
check('Individuales: a veces en el espacio y a veces escondidos en asteroides', rocks > 3 && frees > 3, `rocas=${rocks} libres=${frees}`);
// Escondido: invisible hasta escanear; no despierta si pasas lejos; el disparo al asteroide revelado lo destruye.
const a0 = game.map.asteroids.find((a) => a.x > 3000 && a.x < 5000 && a.y > 4000 && a.y < 12000 && !a.ice);
tp(a0.x + 2200, a0.y, 3);
let hid = null;
for (let i = 0; i < 400 && !hid; i++) { game.enemies = []; D.cfg.rockChance = 1; D.individual(); hid = game.enemies.find((e) => e.rock); }
check('Un Strain escondido no se ve ni sale en el radar', hid && !hid.isVisible(game));
const ast = hid.rock; p.x = p.prevX = ast.x + 1200; p.y = p.prevY = ast.y; step(60);
check('Si pasas lejos y no disparas, sigue dormido', hid.rock && !hid.awake);
hid.scanT = 5; check('El escáner lo revela', hid.isVisible(game));
const k0 = game.kills; game.strains.hitHost(ast); step(2);
check('Disparar al asteroide revelado destruye al Strain antes de que despierte', !hid.alive && game.kills === k0 + 1);
let hid2 = null;
for (let i = 0; i < 30 && !hid2; i++) { game.enemies = []; D.individual(); hid2 = game.enemies.find((e) => e.rock); }
if (hid2) {
  const a2 = hid2.rock; p.x = p.prevX = a2.x + 200; p.y = p.prevY = a2.y; step(5);
  check('Pasar muy cerca lo despierta', !hid2.rock && hid2.awake);
}
// Alerta: un Strain atacado despierta a los latentes cercanos.
game.enemies = []; const vigil = game.spawnEnemy('strain', p.x + 1500, p.y);
const sleeper = game.spawnEnemy('strain', p.x + 1500 + 300, p.y); sleeper.awake = false; sleeper.wakeRadius = 10;
vigil.takeDamage(1, game);
check('Un Strain atacado alerta a los latentes cercanos', sleeper.awake);
const sl2 = game.spawnEnemy('strain', p.x + 1500, p.y + 300); sl2.awake = false; sl2.wakeRadius = 10; sl2.rock = { host: sl2 }; sl2.scanT = 0;
vigil.takeDamage(1, game);
check('…incluido uno escondido en un asteroide', sl2.awake && !sl2.rock);
// Dispersos por fila.
p = start(); game.strains.enable({ disperseAtY: [py(14)], individualEvery: [999, 999], hordeEvery: [999, 999] });
tp(px(8), py(15), 2); const ev0 = game.strains.events; tp(px(8), py(13.5), 2);
check('Al cruzar una fila marcada se disparan los dispersos', game.strains.events === ev0 + 1 && game.enemies.length >= 10);

console.log('--- Final: propulsión y fin de partida ---');
p = start(); const iY = stepIndex('reachY'); game.mission.goto(iY); step(2);
tp(px(7), py(0.5), 2); step(5);
check('En la fila 0 arranca la propulsión', !!game.cinematic);
const vA = p.vy; step(60 * 2);
check('La nave sale propulsada y acelerando', p.vy > vA && p.vy > 500, `vy=${p.vy.toFixed(0)}`);
mouseL = false; input.mouse.worldX = p.x + 1000; input.mouse.worldY = p.y - 1000; keys.add('KeyW'); keys.add('KeyA');
const ang0 = p.angle, x1 = p.x; step(60); keys.clear();
check('Sin control: ni giro ni movimiento a voluntad', Math.abs(G.util.angleDiff(p.angle, Math.PI / 2)) < 0.05 && p.x - x1 > -40 && p.vy > 1000, `ang=${p.angle.toFixed(2)}`);
step(60 * 6);
check('Misión cumplida', game.state === 'won');
const yW = p.y; step(60 * 2);
check('Al acabar NO se congela: la animación sigue', game.state === 'won' && p.y > yW + 100, `dy=${(p.y - yW).toFixed(0)}`);
check('La nave ya no puede recibir daño', p.safe === true);

p = start(); game.mission.win(); step(2);
check('Otro nivel: tras ganar el jugador aún puede moverse', game.state === 'won' && !game.cinematic);
const xW = p.x; keys.add('KeyD'); step(60); keys.delete('KeyD');
check('…sigue controlando la nave', p.x > xW + 50, `dx=${(p.x - xW).toFixed(0)}`);

console.log(ok ? '\nTODO OK' : '\nHAY FALLOS');
process.exit(ok ? 0 : 1);
