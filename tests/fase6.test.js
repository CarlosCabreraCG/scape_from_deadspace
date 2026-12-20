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
  const w = scr.layout(app, cam).find((x) => x.label === label);
  if (!w) return false;
  input.mouse.x = w.x + w.w / 2; input.mouse.y = w.y + w.h / 2; mousePr[0] = true; step(app);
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
console.log('--- Misión 3: Estación Halley-9 ---');
app = newApp(); for (const id of ['m01', 'm02', 'd1']) app.progress.completeMission(id);
launch(app, 'm03'); g = app.game; godMode(g);
const st = g.map.poi('estacion');
tp(app, st.x - 700, st.y + 300); talk(app);
const capA = g.ally('capA');
check('Defensa: aparece la cápsula A y empiezan sus oleadas', capA && g.spawner.setId === 'm03a' && /Cápsula A/.test(g.objective.text));
check('Punto de control en cada cápsula', g.mission.checkpoint.index === 2);
const left0 = g.mission.cur.left;
tp(app, capA.x + 2000, capA.y, 60);
check('La cuenta solo avanza con el jugador en la zona', g.mission.cur.left === left0 && /vuelve/.test(g.objective.info), g.objective.info);
tp(app, capA.x + 200, capA.y, 60);
check('…y avanza dentro', g.mission.cur.left < left0 - 0.9);
// Los enemigos atacan a la cápsula
const kam = g.spawnEnemy('strain', capA.x + 80, capA.y); kam.target = capA; kam.face(capA.x, capA.y);
const chp = capA.hp; step(app, 20);
check('Un Strain que va a por la cápsula la embiste y le hace daño', capA.hp < chp && !kam.alive);
const sh = g.spawnEnemy('espina', capA.x + 420, capA.y); sh.target = capA;
step(app, 60 * 3);
check('Las Espinas también le disparan', capA.hp < chp - 15, `hp=${capA.hp.toFixed(0)}`);
check('Las oleadas mandan una parte a por la cápsula', g.enemies.some((e) => e.target === capA));
capA.takeDamage(1e9, g); step(app, 2);
check('Si la cápsula cae, la misión fracasa', g.state === 'failed' && /Cápsula A/.test(g.endReason), g.endReason);
step(app, 70); press(app, 'Enter');
check('Reintento: cápsula A de nuevo con la vida completa', g.state === 'playing' && g.ally('capA') && g.ally('capA').hp === g.ally('capA').maxHp);
godMode(g);
for (const id of ['capA', 'capB', 'capC']) {
  const a = g.ally(id);
  tp(app, a.x + 150, a.y, 2);
  g.mission.cur.left = 0.02; step(app, 3);
  check(`Cápsula ${id.slice(-1)} acoplada`, a.docked && !a.alive);
}
check('Tras acoplarse, sus oleadas se detienen', !g.spawner.enabled || g.spawner.setId !== 'm03c');
talk(app);
check('Descargar datos junto al núcleo', /Axion/.test(g.objective.text));
tp(app, st.x, st.y, 60 * 9);
check('La estación colapsa', g.map.poi('estacion').kind === 'ruin');
talk(app);
const icaro = g.ally('icaro');
check('Escolta: la lanzadera Ícaro y punto de control', icaro && icaro.kind === 'shuttle' && g.mission.checkpoint.index === 10);
tp(app, icaro.x + 3000, icaro.y + 1500, 2);
const ix = icaro.x, iy = icaro.y; step(app, 60);
check('Sin el jugador cerca, la lanzadera espera', G.vec.dist(ix, iy, icaro.x, icaro.y) < 30 && icaro.waiting);
for (let i = 0; i < 60 * 3; i++) { const pp = g.player; pp.x = icaro.x - 120; pp.y = icaro.y + 60; step(app); }
check('Con el jugador cerca, avanza por su ruta', G.vec.dist(ix, iy, icaro.x, icaro.y) > 200, `d=${G.vec.dist(ix, iy, icaro.x, icaro.y).toFixed(0)}`);
icaro.takeDamage(1e9, g); step(app, 2);
check('Si cae la lanzadera, misión fallida', g.state === 'failed' && /Ícaro/.test(g.endReason));
step(app, 70); press(app, 'Enter');
check('Reintento desde la escolta, con la estación ya en ruinas', g.mission.index === 10 && g.map.poi('estacion').kind === 'ruin' && g.ally('icaro'));
godMode(g);
// Escolta completa (acompañándola todo el camino)
let guard2 = 0;
while (g.state === 'playing' && g.mission.index === 10 && guard2++ < 60 * 120) {
  const ic = g.ally('icaro'); if (!ic) break;
  g.player.x = ic.x - 100; g.player.y = ic.y + 80; ic.hp = ic.maxHp; step(app);
}
check('La lanzadera llega al punto de salto y salta', g.mission.index > 10, `paso=${g.mission.index} t=${(guard2 / 60).toFixed(0)} s`);
talk(app);
check('Misión 3 cumplida', g.state === 'won');
step(app, 80); press(app, 'Enter');
check('Recompensa 1500; Umbral y Centinela a la venta', app.result.reward.credits === 1500 &&
  app.progress.shipState('umbral') === 'buyable' && app.progress.shipState('centinela') === 'buyable');
check('Lumen y Parásito pueden entrar en el códice (aparecen en sus oleadas)',
  ['m03a', 'm03b', 'm03c', 'm03d'].some((w) => G.data.waveSets[w].waves.some((x) => x.groups.some((q) => q.type === 'lumen'))) &&
  ['m03a', 'm03b', 'm03c', 'm03d'].some((w) => G.data.waveSets[w].waves.some((x) => x.groups.some((q) => q.type === 'parasito'))));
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
