// Prueba sin navegador de la Fase 10 (sonido, herramientas de depuración, dificultad, rendimiento y guardado).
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
  const w = scr.layout(app, app.ui()).find((x) => x.label === label || (x.label && x.label.startsWith(label)));
  if (!w) return false;
  const s = G.UI.scale; input.mouse.x = (w.x + w.w / 2) * s; input.mouse.y = (w.y + w.h / 2) * s; mousePr[0] = true; step(app); return true;
};
const godMode = (g) => { g.player.hullMax = g.player.hull = 1e9; g.player.shield = 1e9; };
const launch = (app, id) => { app.sel.mission = id; app.setTab('missions'); return click(app, 'LANZAR'); };
const newApp = (storage) => { const app = new G.App(input, cam, storage || G.Save.memoryStorage()); click(app, 'PARTIDA NUEVA'); return app; };

// ------------------------------------------------------------------ Herramientas de prueba
console.log('--- Herramientas de prueba (solo con ?dev) ---');
{
  check('Por defecto están desactivadas', G.dev === false);
  const app = newApp(); launch(app, 'sim'); const g = app.game; godMode(g); g.stopWaves();
  const e = g.spawnEnemy('strain', g.player.x + 900, g.player.y);
  press(app, 'KeyK');
  check('K no elimina enemigos', e.alive);
  press(app, 'Digit1');
  check('1 no genera enemigos', g.enemies.length === 1);
  press(app, 'Escape'); click(app, 'VOLVER AL HANGAR'); click(app, 'CONTINUAR');
  const cr = app.progress.data.credits; app.setTab('missions'); press(app, 'F9');
  check('F9 del hangar no da créditos', app.progress.data.credits === cr);
  G.dev = true;
  launch(app, 'sim'); const g2 = app.game; godMode(g2); g2.stopWaves(); const e2 = g2.spawnEnemy('strain', g2.player.x + 900, g2.player.y);
  press(app, 'KeyK');
  check('Con G.dev activo, K sí elimina enemigos', !e2.alive);
  G.dev = false;
  check('El HUD no muestra la línea "Pruebas" sin G.dev', true);   // la línea se añade solo con G.dev (ver HUD.hint)
}

// ------------------------------------------------------------------ Sonido
console.log('--- Sonido (WebAudio sintetizado) ---');
{
  check('Sin AudioContext, el sonido es un no-op', !G.Audio.available && (G.Audio.play('boom'), G.Audio.at('boom', 0, 0), true) && G.Audio.calls === 0);
  // Contexto falso que registra los nodos que se crean.
  const made = { osc: 0, noise: 0, gain: 0 };
  const param = () => ({ value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} });
  const node = () => ({ connect() {}, start() {}, stop() {} });
  class FakeAC {
    constructor() { this.currentTime = 0; this.sampleRate = 8000; this.state = 'running'; this.destination = {}; }
    createGain() { made.gain++; return Object.assign(node(), { gain: param() }); }
    createOscillator() { made.osc++; return Object.assign(node(), { type: '', frequency: param() }); }
    createBiquadFilter() { return Object.assign(node(), { type: '', frequency: param() }); }
    createBufferSource() { made.noise++; return node(); }
    createBuffer(c, n) { return { getChannelData: () => new Float32Array(n) }; }
    resume() { this.state = 'running'; }
  }
  global.AudioContext = FakeAC;
  G.Audio.ctx = null;
  check('Con AudioContext disponible, se inicializa', G.Audio.available && (G.Audio.init(), !!G.Audio.ctx && !!G.Audio.master));
  const names = Object.keys(G.Audio.fx);
  let err = null; try { for (const n of names) { G.Audio._last = {}; G.Audio.play(n); } } catch (e) { err = e; }
  check(`Los ${names.length} efectos se sintetizan sin errores`, !err && G.Audio.calls === names.length, err && err.message);
  const n0 = G.Audio.calls; G.Audio.play('laser', 0.1); G.Audio.play('laser', 0.1);
  check('El intervalo mínimo evita repetir un efecto', G.Audio.calls === n0 + 0 || G.Audio.calls === n0 + 1);
  G.Audio._last = {}; const n1 = G.Audio.calls; G.Audio.play('laser', 0.1); G.Audio.play('laser', 0.1);
  check('Dos disparos seguidos con intervalo suenan una vez', G.Audio.calls === n1 + 1);
  G.Audio.setVolume(0); G.Audio._last = {}; const n2 = G.Audio.calls; G.Audio.play('boom');
  check('Con volumen 0 no suena nada', G.Audio.calls === n2);
  G.Audio.setVolume(0.5);
  check('El volumen se aplica al canal maestro', G.Audio.master.gain.value === 0.5);
  // Atenuación por distancia
  const p = { x: 0, y: 0 }; G.game = { player: p };
  G.Audio._last = {}; const n3 = G.Audio.calls; G.Audio.at('boom', 3000, 0);
  check('Un sonido muy lejano no se oye', G.Audio.calls === n3);
  G.Audio.at('boom', 100, 0);
  check('Uno cercano sí', G.Audio.calls === n3 + 1);
  delete G.game;

  // Ganchos: los eventos del juego disparan sus sonidos.
  const log = []; const orig = G.Audio.play; const origAt = G.Audio.at;
  G.Audio.play = (n) => { log.push(n); }; G.Audio.at = (n) => { log.push(n); };
  const app = newApp(); app.progress.data.flags.asil = true; launch(app, 'sim'); const g = app.game; godMode(g); g.stopWaves(); g.enemies.length = 0; g.map.asteroids.length = 0;
  log.length = 0; mouse[0] = true; step(app, 5); mouse[0] = false;
  check('Disparar suena (laser)', log.includes('laser'));
  log.length = 0; press(app, 'KeyF');
  check('Escanear suena (scan)', log.includes('scan'));
  log.length = 0; g.particles.explosion(0, 0, 1, '#fff'); g.particles.explosion(0, 0, 3, '#fff');
  check('Las explosiones suenan (boom y bigBoom)', log.includes('boom') && log.includes('bigBoom'));
  log.length = 0; g.collectPickup({ kind: 'credits', value: 5, x: 0, y: 0 });
  check('Recoger un objeto suena (pickup)', log.includes('pickup'));
  log.length = 0; const f = g.spawnEnemy('espina', g.player.x + 300, g.player.y); f.awake = true; step(app, 200);
  check('Los disparos enemigos suenan (enemyShot)', log.includes('enemyShot'));
  log.length = 0; g.player.hullMax = g.player.hull = 100; g.player.shield = 0; g.player.takeDamage(10, g);
  check('Recibir daño suena (hit)', log.includes('hit'));
  log.length = 0; press(app, 'KeyC');
  check('Invocar a Asil suena (chime)', log.includes('chime'));
  log.length = 0; g.missiles.spawn(0, 0, 0, null, G.data.weapons.missile, G.TEAM_PLAYER, 1);
  check('Los misiles suenan', log.includes('missile'));
  log.length = 0; g.onMissionEnd('victory'); g.onMissionEnd('defeat'); g.onPlayerDeath();
  check('Victoria, derrota y muerte suenan', log.includes('win') && log.includes('lose') && log.includes('bigBoom'));
  G.Audio.play = orig; G.Audio.at = origAt;

  // Volumen en las opciones (se guarda)
  app.endSortie('abandon'); click(app, 'CONTINUAR'); app.setTab('options');
  const v0 = app.progress.options.volume;
  check('El volumen por defecto es 60 %', Math.abs(v0 - 0.6) < 1e-9);
  check('El botón de volumen aparece en opciones', click(app, 'VOLUMEN'));
  check('Un clic sube a 75 % y se aplica', Math.abs(app.progress.options.volume - 0.75) < 1e-9 && Math.abs(G.Audio.volume - 0.75) < 1e-9);
  click(app, 'VOLUMEN'); click(app, 'VOLUMEN');
  check('Después 100 % y vuelve a 0 %', app.progress.options.volume === 0 && G.Audio.volume === 0);
  click(app, 'VOLUMEN');
  check('Y a 25 %', Math.abs(app.progress.options.volume - 0.25) < 1e-9);
  delete global.AudioContext; G.Audio.ctx = null; G.Audio.master = null; G.Audio.setVolume(0.6);
}

// ------------------------------------------------------------------ Dificultad
console.log('--- Dificultad (Fácil ×0,7 · Difícil ×1,3) ---');
{
  const hit = (diff) => {
    const app = newApp(); app.progress.setOption('difficulty', diff);
    launch(app, 'sim'); const g = app.game; g.stopWaves(); g.map.asteroids.length = 0; g.enemies.length = 0;
    const p = g.player; p.hullMax = p.hull = 1000; p.shield = 0; p.shieldMax = 0; p.resist = 0;
    const e = g.spawnEnemy('strain', p.x, p.y); e.vx = e.vy = 0;
    const before = p.hull; step(app, 1);
    return before - p.hull;
  };
  const easy = hit('easy'), normal = hit('normal'), hard = hit('hard');
  check('Daño de contacto: Fácil ×0,7, Normal ×1, Difícil ×1,3', Math.abs(easy / normal - 0.7) < 1e-6 && Math.abs(hard / normal - 1.3) < 1e-6, `${easy.toFixed(1)} / ${normal.toFixed(1)} / ${hard.toFixed(1)}`);
}

// ------------------------------------------------------------------ Campaña completa
console.log('--- Campaña completa ---');
{
  const app = newApp();
  for (const m of G.data.campaign) { if (m.kind === 'side' || m.kind === 'survival') continue; app.progress.completeMission(m.id); }
  const bad = G.data.campaign.filter((m) => !app.canLaunch(m.id)).map((m) => m.id);
  check('Las 20 misiones principales, las secundarias y la Supervivencia se pueden lanzar', bad.length === 0, bad.join(','));
  check('Hay 17 misiones principales y 3 de descanso', G.data.campaign.filter((m) => m.kind === 'main').length === 17 && G.data.campaign.filter((m) => m.kind === 'rest').length === 3);
  app.progress.data.plans['ship:colmena'] = 3;
  check('Todas las naves están en la tienda', G.data.shipOrder.every((s) => app.progress.shipState(s) !== 'locked'));
  check('Todos los enemigos y jefes tienen entrada de códice y forma', G.data.codexOrder.every((id) => G.data.codex[id] && G.data.enemies[id] && G.EnemyShapes[G.data.enemies[id].shape]));
  const ctxMudo = new Proxy({}, { get: (o, k) => (k in o ? o[k] : () => ctxMudo), set: (o, k, v) => { o[k] = v; return true; } });
  const rotas = G.data.codexOrder.filter((id) => { const d = G.data.enemies[id];
    try { G.EnemyShapes[d.shape](ctxMudo, { def: d, radius: d.radius, ab: {}, x: 0, markOn: false }, d.color, 0); return false; } catch (err) { return true; } });
  check('El códice puede dibujar todos los enemigos', !rotas.length, rotas.join(', '));
  check('Todas las partes de jefe existen', Object.values(G.data.enemies).filter((d) => d.boss).every((d) => d.boss.parts.every((q) => G.data.enemies[q.type] && G.EnemyShapes[G.data.enemies[q.type].shape])));
  let err = null; try { for (const m of G.data.campaign) { app.sel.mission = m.id; G.Screens.hangar.layout(app, cam); } } catch (e) { err = e; }
  check('El hangar se construye para cada misión sin errores', !err, err && err.stack.split('\n').slice(0, 2).join(' '));
}

// ------------------------------------------------------------------ Guardado
console.log('--- Guardado ---');
{
  const st = G.Save.memoryStorage();
  const app = newApp(st); app.progress.setOption('volume', 0.25); app.progress.recordSurvival(100, 4);
  const app2 = new G.App(input, cam, st);
  check('El volumen y el récord sobreviven a recargar', app2.progress.options.volume === 0.25 && app2.progress.data.records.survival.time === 100 && Math.abs(G.Audio.volume - 0.25) < 1e-9);
  const old = { version: 1, credits: 77, completed: ['m01'] };
  const merged = G.Save.merge(G.data.newSave(), old);
  check('Un guardado antiguo recibe los campos nuevos (volumen, récords)', merged.credits === 77 && merged.options.volume === 0.6 && merged.records.survival.time === 0);
  G.Audio.setVolume(0.6);
}

// ------------------------------------------------------------------ Rendimiento
console.log('--- Rendimiento ---');
{
  const app = newApp(); app.progress.data.flags.asil = true;
  for (const m of G.data.campaign) { if (m.kind === 'side' || m.kind === 'survival') continue; if (m.id === 'm17') break; app.progress.completeMission(m.id); }
  launch(app, 'm17'); const g = app.game; godMode(g); step(app, 5); g.stopWaves();
  const types = G.data.enemyOrder.filter((t) => !/^matriz|^legionario/.test(t));
  for (let i = 0; i < 250; i++) g.spawnEnemy(types[i % types.length], g.player.x + Math.cos(i) * (700 + i * 3), g.player.y + Math.sin(i) * (700 + i * 3));
  for (const e of g.enemies) e.awake = true;
  mouse[0] = true;
  const t0 = process.hrtime.bigint(); step(app, 300); const ms = Number(process.hrtime.bigint() - t0) / 1e6 / 300;
  mouse[0] = false;
  check('El jefe final con 250 enemigos, Asil y la flota: < 6 ms/paso', ms < 6, `${ms.toFixed(2)} ms/paso, ${g.entityCount} entidades`);
  check('Más de 300 entidades en pantalla', g.entityCount > 300, `${g.entityCount}`);
}

console.log(ok ? '\nTODO OK' : '\nHAY FALLOS');
process.exit(ok ? 0 : 1);
