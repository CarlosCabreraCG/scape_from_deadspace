// Prueba sin navegador de la Fase 6 (motor de misiones, radio, aliados y misiones 1, 2, D1 y 3).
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
  const s = G.UI.scale; input.mouse.x = (w.x + w.w / 2) * s; input.mouse.y = (w.y + w.h / 2) * s; mousePr[0] = true; step(app);
  return true;
};
// Pasa la radio pulsando Enter (como haría el jugador con prisa).
// stopAtScene: se detiene en cuanto empieza a sonar una escena (para comprobarla).
const talk = (app, stopAtScene = false) => {
  const g = app.game;
  for (let i = 0; i < 4000 && g.dialogue.active && g.state === 'playing'; i++) {
    if (stopAtScene && g.dialogue.cur && g.dialogue.cur.scene) return;
    press(app, 'Enter');
  }
};
const tp = (app, x, y, n = 2) => { const p = app.game.player; p.x = p.prevX = x; p.y = p.prevY = y; p.vx = p.vy = 0; step(app, n); };
const godMode = (g) => { g.player.hullMax = g.player.hull = 1e9; };
const launch = (app, id) => { app.sel.mission = id; app.setTab('missions'); return click(app, 'LANZAR'); };
const newApp = () => { const app = new G.App(input, cam, G.Save.memoryStorage()); click(app, 'PARTIDA NUEVA'); return app; };

// ------------------------------------------------------------------ Radio
console.log('--- Radio (diálogos) ---');
{
  const d = new G.Dialogue();
  const until = d.play([['ofelia', 'Hola, piloto.'], ['piloto', 'Recibido.']]);
  check('play() devuelve el número de línea en que acaba el bloque', until === 2 && d.active && d.finished === 0);
  d.update(0.1, null);
  check('Efecto máquina de escribir (45 caracteres/s)', d.cur && Math.floor(d.chars) === 4, `chars=${d.chars.toFixed(1)}`);
  let t = 0; while (d.active && t < 30) { d.update(1 / 60, null); t += 1 / 60; }
  check('Las líneas avanzan solas', d.finished === 2 && !d.active, `t=${t.toFixed(1)} s`);
  d.play([['ofelia', 'Una línea bastante larga para probar el avance con Enter.']]);
  const en = { pressed: (c) => c === 'Enter' };
  d.update(1 / 60, null); d.update(1 / 60, en);
  check('Enter completa la línea', d.chars === d.cur.text.length);
  d.update(1 / 60, en);
  check('…y otro Enter pasa a la siguiente', d.finished === 3);
  d.play([['ofelia', 'Escena.']], { scene: true });
  check('Las líneas de escena se marcan como escena', d.scene);
}

// ------------------------------------------------------------------ Misión 1
// El detalle del guion (esquirlas, caja negra, Strains, propulsión) está en tests/m01.test.js.
console.log('--- Misión 1: Señal perdida (resumen) ---');
let app = newApp();
check('La misión 1 se puede lanzar desde el hangar', launch(app, 'm01') && app.screen === 'mission');
let g = app.game, p = g.player;
check('Mapa de 16 × 32 cuadros, radar apagado y sin oleadas al empezar', g.mapId === 'm01' && !g.radarEnabled && !g.spawner.enabled && g.map.w === 8000 && g.map.h === 16000);
check('La radio arranca el tutorial (sin pausar)', g.dialogue.active && !g.dialogue.scene);
check('Objetivo secundario: la caja negra', g.mission.secondary.length === 1 && !g.mission.secondary[0].done);
godMode(g);
g.mission.goto(g.mission.steps.findIndex((q) => q.type === 'reachY')); step(app, 2);
tp(app, 3000, 15600, 3);
step(app, 60 * 9);
check('Misión cumplida', g.state === 'won' && g.mission.state === 'victory');
step(app, 80); press(app, 'Enter');
let r = app.result;
check('Pantalla de resultados de victoria', app.screen === 'result' && r.reason === 'victory');
check('Recompensa: 800 créditos y la Lanza en la tienda', r.reward && r.reward.credits === 800 && r.reward.unlocked.includes('lanza') &&
  app.progress.shipState('lanza') === 'buyable');
check('Misión 1 completada y la 2 disponible', app.progress.isDone('m01') && app.progress.missionState('m02') === 'available');
check('Secundarios en el resumen', r.secondary.length === 1 && !r.secondary[0].done);
click(app, 'CONTINUAR');

// ------------------------------------------------------------------ Misión 2
console.log('--- Misión 2: Cinturón de Kuiper ---');
app = newApp(); app.progress.completeMission('m01');
launch(app, 'm02'); g = app.game; godMode(g);
check('Mapa de 12000 con muchos asteroides', g.map.w === 12000 && g.map.asteroids.length > 500, `ast=${g.map.asteroids.length}`);
check('3 puntos de búsqueda ocultos y sin muestras biológicas', ['p1', 'p2', 'p3'].every((id) => g.map.poi(id) && g.map.poi(id).hidden) && !g.map.pickups.some((k) => k.item === 'muestra'));
check('Empieza con la intro (nivel 2 reescrito: ver m02.test.js)', g.mission.cur.def.type === 'introFight');
// Saltar al final: escena de cierre y victoria
g.mission.goto(g.mission.steps.findIndex((d) => d.id === 'outro')); step(app, 3);
check('Escena final en cola', g.mission.cur.def.id === 'outro' && g.state === 'playing');
talk(app);
check('Misión 2 cumplida', g.state === 'won');
step(app, 80); press(app, 'Enter');
check('Recompensa 1200 y Céfiro a la venta', app.result.reward.credits === 1200 && app.progress.shipState('cefiro') === 'buyable');
click(app, 'CONTINUAR');

// Fracaso y abandono
launch(app, 'm02'); g = app.game;
g.mission.fail('Escuadra perdida'); step(app, 3); step(app, 70);
const crBefore = app.progress.credits;
press(app, 'Escape');
check('Esc tras fracasar: resultados de "misión fallida" con el motivo', app.screen === 'result' && app.result.reason === 'defeat' &&
  /Escuadra perdida/.test(app.result.failText) && !app.result.reward);
check('Sin recompensa de misión (las bajas sí se cobran)', app.progress.credits === crBefore + app.result.credits);
click(app, 'CONTINUAR');

// ------------------------------------------------------------------ D1
console.log('--- Nivel 3 (D1): BISMO y campo de pruebas ---');
app = newApp(); for (const id of ['m01', 'm02']) app.progress.completeMission(id);
launch(app, 'd1'); g = app.game; godMode(g);
check('Mapa de Freya II sin oleadas ni enemigos silvestres', g.mapId === 'halcon' && !g.spawner.enabled && g.map.def.wildEnemies === false);
check('BISMO está lejos (> 6000 px)', G.vec.dist(g.player.x, g.player.y, g.map.poi('bismo').x, g.map.poi('bismo').y) > 6000);
const nFirst = g.map.pickups.length;
check('Créditos sueltos por el camino (1.ª vez)', g.map.pickups.filter((k) => k.kind === 'credits' && k.value >= 30 && k.value <= 50).length >= 7);
check('Aún no hay vants', !g.player.drones || g.player.drones.max === 0);
check('Primero suena la intro (firmas en los cascos) y aún no hay enemigos', g.dialogue.active && g.enemies.length === 0);
talk(app);
check('Tras la intro: a BISMO (lugar fijo)', /BISMO/.test(g.objective.text), g.objective.text);
tp(app, 7500, 2200); talk(app);
check('Farlon habla pero aún no hay vants', !g.player.drones || g.player.drones.max === 0);
check('Tras Farlon: al campo de tiro', /Campo de tiro/.test(g.objective.text), g.objective.text);
tp(app, 2000, 1800); talk(app);
let dianas = g.enemies.filter((e) => e.tag === 'diana1');
check('6 dianas MÓVILES', dianas.length === 6 && dianas.every((e) => e.def.speed > 0 && e.def.ai === 'wanderer'));
const p0 = dianas.map((e) => [e.x, e.y]); step(app, 120);
check('Las dianas se mueven solas', dianas.some((e, i) => G.vec.dist(e.x, e.y, p0[i][0], p0[i][1]) > 30));
for (const e of dianas) e.takeDamage(999, g);
step(app, 2); talk(app);
const imit = g.enemies.filter((e) => e.tag === 'diana2');
check('Ronda 2: 5 imitadores de Strain y 2 de Espina (sin créditos)', imit.filter((e) => e.defId === 'dianaStrain').length === 5 && imit.filter((e) => e.defId === 'dianaEspina').length === 2 && imit.every((e) => e.credits === 0));
check('Los imitadores de Strain son oscilantes', imit.filter((e) => e.defId === 'dianaStrain').every((e) => !!e.osc));
for (const e of imit) e.takeDamage(1e6, g);
step(app, 2); talk(app);
check('Tras la ronda: al simulador', /Simulador/.test(g.objective.text), g.objective.text);
tp(app, 3000, 6500); step(app, 2); talk(app);
check('En el simulador se acoplan 3 vants', g.player.drones && g.player.drones.max === 3);
const holo = g.enemies.filter((e) => e.tag === 'sim1');
check('Simulador: 8 imitadores de Strain holográficos sin créditos', holo.length === 8 && holo.every((e) => e.holo && e.credits === 0));
check('Punto de control del simulador', g.mission.checkpoint && g.mission.checkpoint.drones === 3);
g.player.takeDamage(1e12, g, false); step(app, 70); press(app, 'Enter');
check('Al reintentar se conservan los vants y la ronda', g.player.drones && g.player.drones.max === 3 && g.enemies.filter((e) => e.tag === 'sim1').length === 8);
godMode(g);
for (const e of g.enemies) e.takeDamage(1e6, g);
step(app, 2); talk(app); step(app, 2);
for (const e of g.enemies) e.takeDamage(1e6, g);
step(app, 2); talk(app);
check('D1 cumplida', g.state === 'won');
check('Los hologramas no cuentan para el códice', !g.killsByType.strain && !g.killsByType.espina && !g.killsByType.dianaStrain);
step(app, 80); press(app, 'Enter');
check('Recompensa: 300 y Sistemas nivel 1 gratis', app.result.reward.credits === 300 && app.progress.upgradesOf('vigia').systems === 1);
click(app, 'CONTINUAR');
launch(app, 'd1'); g = app.game;
check('Al repetir el nivel no salen los créditos del camino (no son infinitos)', app.progress.isDone('d1') && g.sortie.firstTime === false && g.map.pickups.length <= nFirst - 7, `${g.map.pickups.length} vs ${nFirst}`);

// ------------------------------------------------------------------ Misión 3
console.log('--- Misión 3: Escolta del Obregon ---');
app = newApp(); for (const id of ['m01', 'm02', 'd1']) app.progress.completeMission(id);
launch(app, 'm03'); g = app.game; godMode(g);
const ob = () => g.ally('obregon');
step(app, 3);
check('Mapa del Obregon: sin enemigos silvestres ni oleadas al empezar', g.mapId === 'obregon' && g.map.def.wildEnemies === false && g.enemies.every((e) => e.ambient) && !g.spawner.enabled);
check('El Obregon ya espera en la zona y suena la intro de Ofelia', ob() && ob().kind === 'freighter' && g.dialogue.active, `ob=${!!ob()} act=${g.dialogue.active} tot=${g.dialogue.total} idx=${g.mission.index}`);
check('Objetivo: llegar al Obregon', /Obregon/.test(g.objective.text), g.objective.text);
tp(app, ob().x - 300, ob().y + 200); talk(app);
const route = () => g.mission.cur;
check('Empieza la escolta: oleadas del tramo 1 y punto de control', route().def.type === 'escortRoute' && g.spawner.setId === 'm03a' && g.mission.checkpoint.index === g.mission.index);
check('Giovanni y Liza escoltan al Obregon (cazas que pueden morir)', ['giovanni', 'liza'].every((id) => g.ally(id) && g.ally(id).kind === 'escort' && g.ally(id).guard === 'obregon'));
{ const gi = g.ally('giovanni'); step(app, 60 * 6);
  check('Los escoltas se quedan junto al Obregon', G.vec.dist(gi.x, gi.y, ob().x, ob().y) < 400, `d=${G.vec.dist(gi.x, gi.y, ob().x, ob().y).toFixed(0)}`); }
// Sin el jugador cerca, el Obregon espera
tp(app, ob().x + 3500, ob().y, 2);
{ step(app, 120); const x0 = ob().x, y0 = ob().y; step(app, 60);
  check('Sin el jugador cerca, el Obregon espera', G.vec.dist(x0, y0, ob().x, ob().y) < 30 && ob().waiting); }
// Atacan al Obregon
{ const a = ob(); tp(app, a.x - 100, a.y + 80, 2);
  const kam = g.spawnEnemy('strain', a.x + 80, a.y); kam.target = a; kam.face(a.x, a.y);
  const hp0 = a.hp; step(app, 20);
  check('Un Strain que va a por el Obregon lo embiste', a.hp < hp0 && !kam.alive);
  a.hp = a.maxHp; }
const follow = (cond, max = 60 * 150) => {
  for (let i = 0; i < max && g.state === 'playing' && !cond(); i++) { const a = ob(); if (!a) break; g.player.x = a.x - 100; g.player.y = a.y + 80; a.hp = a.maxHp; step(app); }
  return cond();
};
const legs = ['estA', 'estB', 'estC'];
for (let k = 0; k < legs.length; k++) {
  const idx = g.mission.index;
  check(`Tramo ${k + 1}: el Obregon llega a la parada`, follow(() => route().ph === 'wait' || g.mission.index !== idx), `ph=${route() && route().ph}`);
  check(`Tramo ${k + 1}: al llegar paran las oleadas`, g.spawner.setId === null);
  // Un hostil cerca impide el diálogo y el abordaje
  const a = ob(), foe = g.spawnEnemy('strain', a.x + 400, a.y); foe.tag = 'x'; foe.hold = true; foe.hp = 1e9;   // (los cazas de escolta lo derribarían)
  for (const e of g.enemies) if (e !== foe) e.alive = false;   // (el jugador destruiría la oleada que quedara)
  const n0 = g.dialogue.total; tp(app, a.x - 100, a.y + 80, 2); step(app, 150);
  if (k === 1) check('Los ataques dirigidos del tramo 2 se lanzaron (Liza: Strains; Giovanni: Lumen) y nadie muere por guion',
    route().evs.length === 1 && route().evs[0].st >= 1 && route().evs[0].foes.some((e) => e.type === 'lumen' || (e.def && e.def.name === 'Lumen')), JSON.stringify(route().evs.map((v) => v.st)));
  check(`Parada ${k + 1}: con un hostil cerca no suena el diálogo y se pide destruirlo`, g.dialogue.total === n0 && route().ph === 'wait' && /Destruye a los hostiles/.test(g.objective.text), g.objective.text);
  { const pl = g.player, h0 = pl.hullMax * 0.5; pl.hull = h0; step(app, 60);
    check(`Parada ${k + 1}: reparación rápida del jugador junto a la estación`, pl.hull > h0 + pl.hullMax * 0.04, `hull=${pl.hull}`); }
  foe.alive = false; tp(app, a.x - 100, a.y + 80, 5);
  check(`Parada ${k + 1}: sin hostiles suena el diálogo y empieza el abordaje`, g.dialogue.total > n0 && route().ph === 'hold' && /abordaje/i.test(g.objective.text), g.objective.text);
  if (k === 0) {   // el abordaje solo avanza con el jugador cerca
    const l0 = route().left; tp(app, a.x + 3000, a.y, 60);
    check('El abordaje no avanza si el jugador se aleja', route().left === l0);
  }
  check(`Parada ${k + 1}: tras el abordaje sigue el siguiente tramo`, follow(() => g.mission.index !== idx), `paso=${g.mission.index}`);
  check(`Tramo ${k + 2}: punto de control y nuevas oleadas`, g.mission.checkpoint.index === g.mission.index && g.spawner.setId === ['m03b', 'm03c', 'm03d'][k], g.spawner.setId);
}
// Fracaso y reintento desde el tramo en curso
ob().takeDamage(1e9, g); step(app, 2);
check('Si cae el Obregon, misión fallida', g.state === 'failed' && /Obregon/.test(g.endReason), g.endReason);
step(app, 70); press(app, 'Enter');
check('Reintento: el Obregon reaparece en la estación anterior con la vida completa', g.state === 'playing' && ob() && ob().hp === ob().maxHp && G.vec.dist(ob().x, ob().y, g.map.poi('estC').x, g.map.poi('estC').y) < 200);
godMode(g);
let sawPulse = false, vyMax = 0, launchSeen = false, allyImmune = false, playerSafeEarly = false, playerAnim = false;
check('Último tramo: curva hacia abajo, preparación y motor de pulsos', follow(() => {
  const r = g.mission.cur, o = ob();
  if (r && r.ph === 'launch') { launchSeen = true; if (o && o.immune) allyImmune = true; if (g.player.safe) playerSafeEarly = true; }
  if (r && r.ph === 'pulse') { sawPulse = true; if (g.player.safe && g.cinematic) playerAnim = true; }
  if (o && o.alive) vyMax = Math.max(vyMax, o.vy);
  return !r || r.def.type !== 'escortRoute' || g.state !== 'playing'; }) && sawPulse && vyMax > 60, `pulso=${sawPulse} vyMax=${vyMax.toFixed(0)} paso=${g.mission.index}`);
check('Salida: aliados inmunes desde el aviso, el jugador aún vulnerable hasta encender su motor, y luego animación inmune',
  launchSeen && allyImmune && !playerSafeEarly && playerAnim, `launch=${launchSeen} aliInm=${allyImmune} jugTempranoSeguro=${playerSafeEarly} anim=${playerAnim}`);
talk(app);
check('Misión 3 cumplida', g.state === 'won');
step(app, 80); press(app, 'Enter');
check('Recompensa 1500; Umbral y Centinela a la venta', app.result.reward.credits === 1500 &&
  app.progress.shipState('umbral') === 'buyable' && app.progress.shipState('centinela') === 'buyable');
check('Lumen, Parásito y Cardo aparecen en sus oleadas (códice)',
  ['lumen', 'parasito', 'cardo'].every((t) => ['m03a', 'm03b', 'm03c', 'm03d'].some((w) => G.data.waveSets[w].waves.some((x) => x.groups.some((q) => q.type === t)))));
click(app, 'CONTINUAR');

// ------------------------------------------------------------------ Varios
console.log('--- Simulador y abandono ---');
launch(app, 'sim'); g = app.game;
check('El simulador sigue con oleadas infinitas y objetivos de exploración', g.spawner.setId === 'arena' && /Corvus/.test(g.objective.text));
press(app, 'Escape'); click(app, 'VOLVER AL HANGAR');
check('Abandonar: "regreso al hangar"', app.result.reason === 'abandon' && !app.result.reward);
click(app, 'CONTINUAR');
launch(app, 'm03'); g = app.game;
press(app, 'Escape'); click(app, 'VOLVER AL HANGAR');
check('Abandonar una misión no la completa de nuevo ni da recompensa', app.result.reason === 'abandon' && !app.result.reward);
click(app, 'CONTINUAR');

console.log('--- Definiciones ---');
const types = new Set(Object.keys(G.MissionSteps));
let bad = [];
const walk = (s, where) => { if (!types.has(s.type)) bad.push(`${where}:${s.type}`); for (const k of s.of || []) walk(k, where); };
for (const [id, def] of Object.entries(G.data.missionDefs)) {
  for (const s of def.steps) {
    walk(s, id);
    for (const ref of [s.say, s.type === 'dialogue' && s.id].filter(Boolean)) if (!def.dialogues[ref]) bad.push(`${id}: diálogo ${ref}`);
    if (s.waveSet && !G.data.waveSets[s.waveSet]) bad.push(`${id}: oleadas ${s.waveSet}`);
    // Los POI que crea el guion en marcha (paso shardsAtDeath) no están en el mapa.
    const dyn = def.steps.filter((q) => q.type === 'shardsAtDeath').flatMap((q) => Array.from({ length: q.count || 2 }, (_, i) => (q.id || 'resto') + (i + 1)));
    if (s.poi && !dyn.includes(s.poi) && !G.data.maps[def.map].pois.some((q) => q.id === s.poi)) bad.push(`${id}: POI ${s.poi}`);
  }
  for (const d of Object.values(def.dialogues || {})) for (const [who] of d) if (!G.data.speakers[who]) bad.push(`${id}: personaje ${who}`);
}
check('Misiones 1, 2, D1 y 3 definidas', ['m01', 'm02', 'd1', 'm03'].every((id) => G.data.missionDefs[id]));
check('Todos los pasos, diálogos, oleadas, POI y personajes existen', bad.length === 0, bad.join(', '));

console.log('--- Rendimiento ---');
app = newApp(); app.progress.completeMission('m01'); launch(app, 'm02'); g = app.game; godMode(g);
for (let i = 0; i < 250; i++) g.spawnEnemy(['strain', 'espina', 'cardo', 'sembrador'][i % 4], g.player.x + Math.cos(i) * (600 + i * 3), g.player.y + Math.sin(i) * (600 + i * 3));
const tA = process.hrtime.bigint(); step(app, 300); const ms = Number(process.hrtime.bigint() - tA) / 1e6 / 300;
check('Misión 2 (650 asteroides + anillo) con 250 enemigos < 5 ms/paso', ms < 5, `${ms.toFixed(2)} ms/paso`);

console.log(ok ? '\nTODO OK' : '\nHAY FALLOS');
process.exit(ok ? 0 : 1);
