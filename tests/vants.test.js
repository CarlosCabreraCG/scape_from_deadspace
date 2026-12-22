// Prueba sin navegador de los vants equipables (compra, equipado, aviso antes de lanzar y efectos de cada tipo).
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


const done = (app, ...ids) => { for (const id of ids) app.progress.completeMission(id); };
console.log('--- Vants equipables ---');
{
  const app = newApp(), pr = app.progress;
  check('Sin BISMO los vants no están habilitados', !pr.vantsUnlocked() && !pr.canBuyVant('escudo'));
  done(app, 'm01', 'm02', 'd1');
  pr.data.credits = 20000;
  check('Tras BISMO se habilitan y se pueden comprar', pr.vantsUnlocked() && pr.canBuyVant('escudo'));
  app.sel.mission = 'sim'; app.setTab('missions');
  check('Sin vants equipados el lanzamiento avisa y no empieza', click(app, 'LANZAR') && app.screen === 'hangar' && !!app.vantWarn);
  check('DE ACUERDO lleva a NAVES con la nave actual y resalta la casilla', click(app, 'DE ACUERDO') && app.tab === 'ships' && app.sel.ship === pr.data.currentShip && app.vantHighlight > 0 && !app.vantWarn);
  check('Comprar vants gasta créditos y sube coste de mejoras', pr.buyVant('escudo') && pr.buyVant('combate') && pr.buyVant('resistencia') && pr.data.credits < 20000 && pr.vantUpgradeCost('escudo', 'count') > 0);
  check('Mejorar cantidad y potencia', pr.buyVantUpgrade('combate', 'count') && pr.buyVantUpgrade('combate', 'power') && pr.vantLevels('combate').count === 1);
  check('Casilla de vants abre el selector', (() => { const w = G.Screens.hangar.layout(app, cam).find((x) => x.onClick && x.h === 60 && x.w === 210); w.onClick(); return !!app.vantPopup; })());
  pr.equipVant('vigia', 'escudo'); app.vantPopup = null;
  check('Cada nave tiene su propia configuración', pr.vantOf('vigia') === 'escudo' && pr.vantOf('lanza') === null);
  app.setTab('missions');
  check('Con vants equipados lanza sin aviso', click(app, 'LANZAR') && app.screen === 'mission');
  let g = app.game, p = g.player;
  check('Escudo: 3 vants y escudo aumentado', p.drones.type === 'escudo' && p.drones.max === 3 && p.shieldMax > 0);
  g.stopWaves(); g.enemies.length = 0;
  p.drones.auto = true;
  const e = g.spawnEnemy('dianaMovil', p.x + 250, p.y); e.hp = 1e5; const hp0 = e.hp; g.input.mouse.worldX = e.x; g.input.mouse.worldY = e.y;
  let minN = 3, minHp = hp0;
  for (let i = 0; i < 120; i++) { step(app); minN = Math.min(minN, p.drones.list.length); minHp = Math.min(minHp, e.hp); }
  check('Escudo activo: un vant se lanza y explota (daña al enemigo y muere)', minN < 3 && minHp < hp0);
  p.drones.auto = false; g.enemies.length = 0;
  step(app, 60 * 70);
  check('Los vants reaparecen con el tiempo', p.drones.list.length === 3);

  pr.equipVant('vigia', 'combate'); app.setScreen('hangar'); app.setTab('missions'); click(app, 'LANZAR');
  g = app.game; p = g.player; g.stopWaves(); step(app, 2);
  check('Combate: 4 vants (1 de mejora) aumentan daño y velocidad pasivamente', p.drones.max === 4 && p.dmgMult > 1 && p.vantSpeed > 1);

  pr.equipVant('vigia', 'resistencia'); app.setScreen('hangar'); app.setTab('missions'); click(app, 'LANZAR');
  g = app.game; p = g.player; g.stopWaves(); g.enemies.length = 0; step(app, 2);
  const mx = p.hullMax; p.hull = mx * 0.3; p.drones.auto = true;
  step(app, 240);
  check('Resistencia: se sacrifica un vant y cura el casco bajo el 50 %', p.drones.list.length < 2 && p.hull > mx * 0.45);
  check('Resistencia: casco máximo aumentado', mx > G.data.ships.vigia.hull);
}
console.log(ok ? '\nTODO OK' : '\nHAY FALLOS');
process.exit(ok ? 0 : 1);
