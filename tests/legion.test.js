// Supervivencia contra legionarios (S6).
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = process.argv[2] || path.join(__dirname, '..');
global.window = global;
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [...html.matchAll(/src="(js\/[^"]+)"/g)].map((m) => m[1])
  .filter((f) => !/main\.js|input\.js|loop\.js|debug\.js|starfield\.js|hud\.js|minimap\.js/.test(f));
for (const f of files) vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });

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
// Partida limpia en una zona sin asteroides, con la nave elegida.
const fresh = (ship) => {
  game.shipId = ship; game.reset(); game.spawner.enabled = false; game.map.asteroids.length = 0; game.map.grid.clear();
  cam.interpolate(1); return game.player;
};
const aim = (dx, dy) => { const p = game.player; input.mouse.worldX = p.x + dx; input.mouse.worldY = p.y + dy; p.angle = Math.atan2(dy, dx); };
const still = (e) => { e.def = Object.assign({}, e.def, { speed: 0, accel: 0, weapon: null }); return e; };


const god = (p) => { p.hull = p.hullMax = 1e12; };
const launch = (dev) => {
  G.dev = true;
  const app = new G.App(input, cam, G.Save.memoryStorage());
  for (const m of G.data.campaign) { if (m.kind === "side") continue; if (m.id === "m04") break; app.progress.completeMission(m.id); }
  app.startSortie("s6", { dev });
  return app;
};
const run = (app, s) => { for (let i = 0; i < s * 60; i++) { if (app.game.dialogue.scene) pressedOnce.add("Enter"); app.update(dt); pressedOnce.clear(); } };
const legion = (g) => g.enemies.filter((e) => e.alive && e.tag === "legion");

console.log("--- Jugador ---");
let app = launch(false), g = app.game; god(g.player); run(app, 8);
check("Llega la primera oleada con un legionario", g.legionWave === 1 && legion(g).length === 1);
check("Copia la nave equipada", legion(g)[0].mirror.ship.id === g.shipId);
legion(g)[0].die(g, true); run(app, 7);
check("Siguiente oleada tras el descanso", g.legionWave === 2);
for (let i = 0; i < 6; i++) { for (const e of legion(g)) e.die(g, true); run(app, 7); }
check("Las oleadas crecen hasta 4", g.legionWave === 8 && legion(g).length === 4, "oleada " + g.legionWave);
app.endSortie("abandon");
check("Guarda créditos y récord", app.progress.data.records.legion.wave === 7 && app.result.credits > 0);

console.log("--- Desarrollador ---");
const seen = new Set();
app = launch(true); g = app.game; god(g.player);
const before = JSON.stringify(app.progress.data);
let maxed = true;
for (let i = 0; i < 40; i++) {
  run(app, 9); god(g.player);
  for (const e of legion(g)) {
    const S = e.mirror.ship; seen.add(S.id);
    maxed = maxed && S.upgrades.weapons === 3 && (!S.drones || S.drones.max === G.data.droneMax);
    e.die(g, true);
  }
}
const top = ["aurora", "vortice", "bastion", "meteoro", "colmena", "incinerador"];
check("Solo las mejores naves, sin desbloquear", [...seen].every((id) => top.includes(id)) && seen.size >= 5, [...seen].join(","));
check("Con todas las mejoras y 5 vants", maxed);
app.endSortie("abandon");
check("No cambia el guardado", JSON.stringify(app.progress.data) === before);
console.log(ok ? "\nTODO OK" : "\nHAY FALLOS");
process.exit(ok ? 0 : 1);
