// Prueba sin navegador de la Fase 5 (hangar, economía y guardado).
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = process.argv[2] || path.join(__dirname, '..');
global.window = global;
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [...html.matchAll(/src="(js\/[^"]+)"/g)].map((m) => m[1])
  .filter((f) => !/main\.js|input\.js|loop\.js|debug\.js|starfield\.js|hud\.js|minimap\.js/.test(f));
for (const f of files) vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });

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

console.log('--- Guardado ---');
let storage = G.Save.memoryStorage();
let pr = new G.Progress(storage);
check('Partida nueva: 0 créditos y solo la Vigía', pr.credits === 0 && pr.data.ships.join() === 'vigia' && pr.data.currentShip === 'vigia');
check('La Lanza empieza bloqueada', pr.shipState('lanza') === 'locked' && !pr.buyShip('lanza'), pr.shipLock('lanza'));

console.log('--- Misiones y desbloqueos ---');
check('Misión 2 bloqueada hasta completar la 1', pr.missionState('m02') === 'locked' && pr.completeMission('m02') === null);
G.devUnlimited = true;   // ?dev en el navegador
check('Con ?dev todas las misiones están abiertas', G.data.campaign.every((m) => pr.missionState(m.id) === 'available'));
G.devUnlimited = false;
let r = pr.completeMission('m01');
check('Completar la misión 1: +800 y Lanza a la venta', r && r.credits === 800 && pr.credits === 800 && r.unlocked.includes('lanza') && pr.shipState('lanza') === 'buyable');
check('Repetir una misión ya cobrada no da créditos', pr.completeMission('m01').credits === 0 && pr.credits === 800);
check('…y desbloquea la siguiente', pr.missionState('m02') === 'available');

console.log('--- Compra de naves ---');
check('Sin créditos suficientes no se compra', !pr.canBuyShip('lanza') && !pr.buyShip('lanza'));
let b = pr.bankSortie({ credits: 1000, kills: 12, inventory: {}, killsByType: {} });
check('Los créditos de una salida se suman', b.credits === 1000 && pr.credits === 1800);
check('Comprar la Lanza (1500)', pr.buyShip('lanza') && pr.credits === 300 && pr.owns('lanza'));
check('No se compra dos veces', !pr.buyShip('lanza') && pr.credits === 300);
check('Equipar la Lanza', pr.equip('lanza') && pr.data.currentShip === 'lanza');
check('No se equipa una nave que no tienes', !pr.equip('aurora') && pr.data.currentShip === 'lanza');

console.log('--- Mejoras ---');
pr.data.research = 6;
check('Armamento pide créditos e investigación', pr.upgradeCost('lanza', 'weapons').credits === G.data.ships.lanza.upgradeBase && pr.upgradeCost('lanza', 'weapons').research === G.data.ships.lanza.researchBase);
check('Casco y arsenal solo créditos; sistemas solo investigación', pr.upgradeCost('lanza', 'hull').research === 0 && pr.upgradeCost('lanza', 'arsenal').research === 0 && pr.upgradeCost('lanza', 'systems').credits === 0);
check('La Vigía no admite mejora de escudo ni de arsenal', pr.upgradeCost('vigia', 'shield') === null && pr.upgradeCost('vigia', 'arsenal') === null);
check('Comprar Armamento 1', pr.buyUpgrade('lanza', 'weapons') && pr.upgradesOf('lanza').weapons === 1 && pr.credits === 0);
check('Sin créditos no se mejora', !pr.buyUpgrade('lanza', 'hull'));
pr.data.credits = 1e6;
for (let i = 0; i < 5; i++) pr.buyUpgrade('lanza', 'hull');
check('Máximo 3 niveles', pr.upgradesOf('lanza').hull === 3 && pr.upgradeCost('lanza', 'hull') === null);
check('Coste creciente (×1, ×2, ×3,5)', G.data.upgradeCost('lanza', 'weapons', 2).credits === 600 && G.data.upgradeCost('lanza', 'weapons', 3).credits === 1050);
pr.data.credits = 0; pr.save();

console.log('--- Recargar la página ---');
pr = new G.Progress(storage);
check('Se conservan naves, nave equipada, mejoras y créditos',
  pr.owns('lanza') && pr.data.currentShip === 'lanza' && pr.upgradesOf('lanza').weapons === 1 && pr.upgradesOf('lanza').hull === 3 &&
  pr.credits === 0 && pr.isDone('m01'));
const bad = G.Save.memoryStorage(); bad.setItem(G.Save.KEY, '{esto no es json');
check('Un guardado corrupto empieza de cero', new G.Progress(bad).data.ships.join() === 'vigia');
const old = G.Save.memoryStorage(); old.setItem(G.Save.KEY, JSON.stringify({ credits: 42, ships: ['vigia', 'cefiro'] }));
const po = new G.Progress(old);
check('Un guardado antiguo se completa con los campos nuevos', po.credits === 42 && po.owns('cefiro') && po.data.options.difficulty === 'normal' && po.plans('ship:colmena') === 0);

console.log('--- Efecto de las mejoras en la nave ---');
const base = new G.PlayerShip('lanza');
let s = new G.PlayerShip('lanza', 0, 0, { weapons: 2, hull: 3, engines: 1, systems: 2, arsenal: 2 });
check('Armamento 2: daño ×1,30', Math.abs(s.dmgMult - 1.3) < 1e-9);
check('Casco 3: +45 % de casco y +9 % de resistencia', s.hullMax === Math.round(110 * 1.45) && s.hull === s.hullMax && Math.abs(s.resist - 0.14) < 1e-9, `casco=${s.hullMax}`);
check('Motores 1: +7 % velocidad y +10 % aceleración', Math.abs(s.maxSpeed - base.maxSpeed * 1.07) < 1e-9 && Math.abs(s.accel - base.accel * 1.1) < 1e-9);
check('Sistemas 2: enfriamiento ×0,8; Arsenal 2: +4 misiles', Math.abs(s.cdMult - 0.8) < 1e-9 && s.missileAmmoMax === 12 && s.missileAmmo === 12);
s = new G.PlayerShip('colmena', 0, 0, null, { type: 'avispa', count: 5 });
check('La Colmena despliega los vants equipados', s.drones.max === 5 && s.drones.count === 5);
s = new G.PlayerShip('umbral', 0, 0, { systems: 1 });
s.cd.teleport = 0; s.angle = 0; G.Abilities.teleport(s, { map: null, detachParasites() {}, particles: new G.Particles(), time: 0 });
check('El enfriamiento del salto baja un 10 %', Math.abs(s.cd.teleport - 5.4) < 1e-9, `cd=${s.cd.teleport}`);

console.log('--- Fragmentos de plano y códice ---');
pr = new G.Progress(G.Save.memoryStorage());
b = pr.bankSortie({ credits: 0, inventory: { planoColmena: 2 }, killsByType: { strain: 3, strainFrenetico: 1 } });
check('2 fragmentos: la Colmena sigue bloqueada', pr.shipState('colmena') === 'locked' && pr.shipLock('colmena').includes('2/3'));
check('El códice registra las bajas (el Strain frenético cuenta como Espina)', pr.data.codex.strain === 3 && pr.data.codex.espina === 1 &&
  b.newCodex.includes('strain') && b.newCodex.includes('espina'));
b = pr.bankSortie({ credits: 0, inventory: { planoColmena: 5 }, killsByType: { strain: 1 } });
check('3 fragmentos: la Colmena se puede comprar', pr.shipState('colmena') === 'buyable' && pr.plans('ship:colmena') === 3);
check('Una entrada ya vista no es nueva', !b.newCodex.includes('strain') && pr.data.codex.strain === 4);

console.log('--- Recompensas especiales ---');
pr = new G.Progress(G.Save.memoryStorage());
for (const id of ['m01', 'm02', 'd1']) pr.completeMission(id);
check('D1: Sistemas nivel 1 gratis en la nave equipada', pr.upgradesOf('vigia').systems === 1);
check('Créditos de m01+m02+D1 = 2300', pr.credits === 2300);
check('Céfiro a la venta tras la misión 2', pr.shipState('cefiro') === 'buyable');
for (const m of G.data.campaign) pr.completeMission(m.id);
check('D3 activa a Asil', pr.data.flags.asil === true);
check('Aurora a la venta tras la misión 12', pr.shipState('aurora') === 'buyable');
check('Nivel del simulador = misión más avanzada', pr.simLevel() === 17);

console.log('--- Partida: mejoras, dificultad y bajas ---');
const game = new G.Game(input, cam);
game.upgrades = { weapons: 1 }; game.enemyDmgMult = 1.3; game.reset(); game.spawner.enabled = false;
check('La partida usa las mejoras de la nave', Math.abs(game.player.dmgMult - 1.15) < 1e-9);
const en = game.spawnEnemy('strain', game.player.x + 300, game.player.y);
check('Dificultad: daño enemigo ×1,3', Math.abs(en.dmgScale - 1.3) < 1e-9);
en.takeDamage(999, game);
check('Las bajas se cuentan por tipo', game.killsByType.strain === 1 && game.credits === 2);

console.log('--- Pantallas ---');
storage = G.Save.memoryStorage();
const step = (app, n = 1) => { for (let i = 0; i < n; i++) { app.update(1 / 60); pressedOnce.clear(); mousePr.fill(false); input.wheel = 0; } };
const click = (app, label) => {
  const scr = app.screen === 'mission' ? G.Screens.pause : G.Screens[app.screen];
  const w = scr.layout(app, app.ui()).find((x) => x.label === label);
  if (!w) return false;
  const s = G.UI.scale; input.mouse.x = (w.x + w.w / 2) * s; input.mouse.y = (w.y + w.h / 2) * s; mousePr[0] = true; step(app);
  return true;
};
let app = new G.App(input, cam, storage);
check('Arranca en el menú principal, sin partida guardada', app.screen === 'menu' && !app.hasSave);
check('PARTIDA NUEVA lleva al hangar', click(app, 'PARTIDA NUEVA') && app.screen === 'hangar' && G.Save.exists(storage));
check('La misión 1 se puede lanzar; la 4 todavía no (no tiene definición)', app.canLaunch('m01') && !app.canLaunch('m04'));
check('LANZAR el simulador empieza una salida', click(app, 'LANZAR') && app.screen === 'mission' && app.game.state === 'playing');
check('…con la nave y las mejoras del guardado', app.game.player.id === 'vigia');
const g = app.game; g.spawner.enabled = false;
g.spawnEnemy('espina', g.player.x + 300, g.player.y).takeDamage(999, g);
g.player.takeDamage(1e6, g, false);
step(app, 70); pressedOnce.add('Enter'); step(app);
check('Tras morir, Enter reintenta', g.state === 'playing' && g.credits === 0);
g.spawnEnemy('strain', g.player.x + 300, g.player.y).takeDamage(999, g);
pressedOnce.add('Escape'); step(app);
check('Esc pausa y aparece el menú de pausa', g.state === 'paused');
check('VOLVER AL HANGAR termina la salida', click(app, 'VOLVER AL HANGAR') && app.screen === 'result');
check('Se cobran los dos intentos (4 + 2 créditos) y el códice', app.result.credits === 6 && app.progress.credits === 6 &&
  app.result.newCodex.length === 2 && app.result.kills === 2, `cr=${app.result.credits}`);
check('CONTINUAR vuelve al hangar', click(app, 'CONTINUAR') && app.screen === 'hangar');
app.progress.data.credits = 1500; app.progress.data.research = 100; app.progress.completeMission('m01');
app.setTab('ships'); app.sel.ship = 'lanza';
check('Comprar en la pestaña NAVES', click(app, 'COMPRAR · 1500 cr + 10 PI') && app.progress.owns('lanza'));
check('…y EQUIPAR', click(app, 'EQUIPAR') && app.progress.data.currentShip === 'lanza');
app.setTab('upgrades');
check('Mejorar en la pestaña MEJORAS', click(app, `MEJORAR · ${G.data.costText(G.data.upgradeCost('lanza', 'weapons', 1))}`) &&
  Object.values(app.progress.upgradesOf('lanza')).reduce((a, n) => a + n, 0) === 1);
app.setTab('options');
check('Dificultad en OPCIONES', click(app, 'Difícil ×1.3') && app.progress.options.difficulty === 'hard');
for (const t of ['missions', 'ships', 'upgrades', 'codex', 'logs', 'options']) { app.setTab(t); input.wheel = 3; step(app); }
check('Todas las pestañas se construyen sin errores', true);
{
  const texts = [], ctx = new Proxy({}, { get: (t, k) => k === 'measureText' ? (s) => ({ width: s.length * 7 }) : k === 'fillText' ? (s) => texts.push(s) : k in t ? t[k] : () => {}, set: (t, k, v) => { t[k] = v; return true; } });
  const read = () => { texts.length = 0; const W = []; G.Screens.hangar.logs(app, { x: 0, y: 0, w: 1200, h: 600, c: false }, W); W.forEach((w) => w.draw(ctx, w, false)); return texts.join(' '); };
  const had = app.progress.data.logs;
  app.progress.data.logs = {}; const no = read();
  app.progress.data.logs = { alde: true }; const yes = read();
  app.progress.data.logs = had;
  check('BITÁCORAS: bloqueada da la pista sin destripar; recuperada se lee', /\?\?\?/.test(no) && /caja negra/.test(no) && !/ENTRADA/.test(no) && /ENTRADA 4/.test(yes));
}

app = new G.App(input, cam, storage);
check('Al recargar: CONTINUAR y todo conservado', app.hasSave && click(app, 'CONTINUAR') && app.screen === 'hangar' &&
  app.progress.owns('lanza') && app.progress.data.currentShip === 'lanza' && app.progress.options.difficulty === 'hard');
click(app, 'LANZAR');
check('La salida usa la Lanza mejorada y la dificultad', app.game.player.id === 'lanza' && app.game.enemyDmgMult === 1.3 &&
  Object.values(app.game.player.upgrades).reduce((a, n) => a + n, 0) === 1);
pressedOnce.add('Escape'); step(app); click(app, 'VOLVER AL HANGAR'); click(app, 'CONTINUAR');
app.setTab('options');
click(app, 'BORRAR PARTIDA');
check('Borrar partida pide confirmación', app.progress.owns('lanza') && app.confirm && app.confirm.id === 'wipe');
click(app, '¿SEGURO? PULSA OTRA VEZ');
check('…y al confirmar empieza de cero', !app.progress.owns('lanza') && new G.Progress(storage).credits === 0);

console.log(ok ? '\nTODO OK' : '\nHAY FALLOS');
process.exit(ok ? 0 : 1);
