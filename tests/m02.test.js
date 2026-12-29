// Prueba sin navegador del nivel 2 reescrito: intro con enemigos, escaneos, Strains en asteroides, envíos de paquetes, oleada,
// cajas negras opcionales y puntos de control. También la nueva Espina.
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = process.argv[2] || path.join(__dirname, '..');
global.window = global;
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [...html.matchAll(/src="(js\/[^"]+)"/g)].map((m) => m[1])
  .filter((f) => !/main\.js|input\.js|loop\.js|debug\.js|starfield\.js|hud\.js|minimap\.js/.test(f));
for (const f of files) vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });
console.warn = () => {};

const keys = new Set(), pressedOnce = new Set();
const input = {
  mouse: { x: 0, y: 0, worldX: 0, worldY: 0 },
  down: (c) => keys.has(c), pressed: (c) => pressedOnce.has(c),
  mouseDown: () => false, mousePressed: () => false,
  axis() { return { x: 0, y: 0 }; }, updateWorldMouse() {},
};
const cam = new G.Camera(); cam.resize(1600, 900);
const game = new G.Game(input, cam);
const step = (n = 1) => { for (let i = 0; i < n; i++) { game.update(1 / 60); pressedOnce.clear(); } };
const press = (c) => { pressedOnce.add(c); step(1); };
let ok = true;
const check = (name, cond, info) => { console.log((cond ? 'OK   ' : 'FALLA') + ' ' + name + (info ? '  ' + info : '')); ok = ok && cond; };
const tp = (x, y, n = 2) => { const p = game.player; p.x = p.prevX = x; p.y = p.prevY = y; p.vx = p.vy = 0; step(n); };
const god = () => { game.player.hullMax = game.player.hull = 1e9; };
const cur = () => game.mission.cur && game.mission.cur.def;
const until = (f, max = 4000) => { for (let i = 0; i < max && !f(); i++) step(1); return f(); };
const start = () => {
  game.mapId = 'm02'; game.missionDef = G.data.missionDefs.m02; game.sortie = { secondaryDone: {} }; game.level = 2; game.retryFrom = null; game.waveSetId = null;
  game.reset(); god(); return game.player;
};
const killTag = (t) => { for (const e of game.enemies) if (e.alive && e.tag === t) e.die(game, true); };
const killAllEnemies = () => { for (const e of game.enemies) e.alive = false; step(2); };

console.log('--- Espina nueva ---');
{
  start(); const esp = game.spawnEnemy('espina', game.player.x + 400, game.player.y);
  const w = G.data.enemies.espina.weapon;
  check('Disparos más fuertes que antes (daño 8, vel. 450)', w.dmg > 8 && w.projSpeed > 450, `dmg=${w.dmg} v=${w.projSpeed}`);
  const hp0 = esp.hp; esp.takeDamage(hp0 * 0.85, game);
  check('Al bajar del 20 % muta en Strain normal', esp.defId === 'strain' && !!esp.osc);
  check('El Strain mutado tiene mucha más vida que un Strain normal', esp.maxHp >= G.data.enemies.strain.hp * 3 && esp.hp === esp.maxHp, `hp=${esp.hp}`);
  esp.takeDamage(G.data.enemies.strain.hp * 1.2, game);
  check('Ya no muere de un solo disparo tras mutar', esp.alive);
}

console.log('--- Diseño del mapa ---');
let p = start();
{
  const okL = () => { const a = ['p1', 'p2', 'p3'].map((id) => game.map.poi(id)); return a[0].y > a[1].y && a[1].y > a[2].y; };
  let all = okL(); const seen = new Set();
  for (let i = 0; i < 25; i++) { game.sortie = { secondaryDone: {} }; game.reset(); all = all && okL(); seen.add(Math.round(game.map.poi('p2').x)); }
  check('3 puntos aleatorios y cada uno más arriba', all && seen.size > 15);
  game.sortie = { secondaryDone: {} }; game.reset(); const b = game.map.poi('p3').x; game.retry();
  check('Al reintentar se conserva la disposición', game.map.poi('p3').x === b);
  start();
}
check('Las muestras biológicas ya no existen', !game.map.pickups.some((k) => k.item === 'muestra'));
check('3 cajas negras ocultas recogibles', game.map.pickups.filter((k) => k.item === 'cajaJaktfalk' && k.hidden && !k.revealed).length === 3);
check('Los escombros no se ven sin escáner', ['p1', 'p2', 'p3'].every((id) => game.map.poi(id).hidden && game.map.poi(id).scanOnly && !game.map.poi(id).discovered));

console.log('--- Intro ---');
p = start(); let P1 = game.map.poi('p1');
check('Al empezar no hay enemigos', game.enemies.filter((e) => e.alive && e.osc && !e.ambient).length === 0 && !game.strains.enabled);
check('Hay flecha hacia el primer punto', game.objective && Math.abs(game.objective.x - P1.x) < 1 && /primer punto/.test(game.objective.text), game.objective && game.objective.text);
until(() => game.dialogue.finished >= 2, 3000);
check('No hay enemigos antes de la 4.ª línea', game.enemies.filter((e) => e.alive && !e.ambient).length === 0);
until(() => game.enemies.some((e) => e.alive && e.tag === 'intro'), 3000);
check('Aparecen Strains con la 4.ª línea', game.enemies.some((e) => e.alive && e.tag === 'intro' && e.defId === 'strain') && game.dialogue.finished <= 4, `fin=${game.dialogue.finished}`);
check('Todavía no hay Espinas', !game.enemies.some((e) => e.alive && e.defId === 'espina'));
until(() => game.enemies.some((e) => e.alive && e.defId === 'espina'), 3000);
check('La primera Espina llega tras la línea 6', game.dialogue.finished >= 6, `fin=${game.dialogue.finished}`);
killTag('intro'); step(3);
check('Al destruir al último hostil suena meetEnemy y ya se pide escanear (F)', cur().type === 'scanPulse' && game.dialogue.active && /Escanea/.test(game.objective.text), cur().type);
{ const r = game.mission.vars.restos, o = game.objective;
  check('Los restos se marcan con flecha y círculo', !!r && o.x === r.x && o.y === r.y && o.zone > 0); }
until(() => !game.dialogue.active, 3000);
step(300);
check('Sin escanear no se avanza al primer punto', cur().type === 'scanPulse');
check('El diálogo de la aleación aún no suena', !game.dialogue.active);
press('KeyF'); step(5);
check('Tras escanear suena el diálogo de la aleación', cur().type === 'dialogue' && cur().id === 'meetAlloy', cur().type);
until(() => cur().type === 'reachArea', 3000);
check('Tras escanear sigue el viaje al primer punto', cur().type === 'reachArea' && cur().poi === 'p1', cur().type);
{ // otra partida: F en mitad de meetEnemy (se sigue jugando desde aquí)
  p = start(); until(() => game.enemies.some((e) => e.alive && e.defId === 'espina'), 6000); killTag('intro'); step(3);
  const talking = game.dialogue.active; press('KeyF'); step(2);
  check('Escanear en mitad de meetEnemy cumple el objetivo sin esperar', talking && cur().type === 'dialogue' && cur().id === 'meetAlloy', cur().type);
  until(() => cur().type === 'reachArea', 3000); P1 = game.map.poi('p1'); }

console.log('--- Primer punto ---');
tp(P1.x + 100, P1.y); god();
until(() => cur().type === 'findPoi', 3000);
check('Luego se pide escanear (F), con círculo y flecha', cur().type === 'findPoi' && /Escanea/.test(game.objective.text) && game.objective.x === P1.x && game.objective.zone > 0);
check('Ya hay Strains escondidos en asteroides', game.enemies.filter((e) => e.alive && e.rock).length >= 1, `n=${game.enemies.filter((e) => e.alive && e.rock).length}`);
check('Los Strains escondidos no se ven sin escáner', game.enemies.filter((e) => e.rock).every((e) => !e.isVisible(game)));
game.scanner.cd = 0; tp(P1.x + 100, P1.y); press('KeyF'); step(60);
check('F revela los escombros y la caja negra (el imán la recoge al quedar visible)', P1.discovered && (game.inventory.cajaJaktfalk || 0) >= 1);
check('F muestra los Strains escondidos', game.enemies.filter((e) => e.alive && e.rock && e.scanT > 0).length >= 1);
until(() => !(cur().type === 'dialogue' && cur().id === 'meetScan') && cur().type !== 'findPoi', 3000);
step(400);
check('Se oculta otra vez pasado el escaneo', game.enemies.filter((e) => e.alive && e.rock).every((e) => e.scanT <= 0 && !e.isVisible(game)));
check('El director de Strains queda activo con asteroides', game.strains.enabled && game.strains.cfg.rockChance >= 0.5);
{
  killAllEnemies(); const host = game.map.asteroids[0]; const s = game.spawnEnemy('strain', host.x, host.y);
  s.awake = false; s.rock = host; host.host = s; s.scanT = 3;
  game.strains.hitHost(host); check('Disparar a un asteroide revelado destruye al Strain', !s.alive);
  const s2 = game.spawnEnemy('strain', host.x, host.y); s2.awake = false; s2.rock = host; host.host = s2;
  game.strains.hitHost(host); check('Sin escanear, el disparo lo despierta', s2.alive && s2.awake && !s2.rock);
  killAllEnemies();
}

console.log('--- Segundo punto: debris y oleada ---');
until(() => cur().type === 'reachArea' && cur().poi === 'p2', 4000);
check('Tras el diálogo la flecha va al 2.º punto', cur().poi === 'p2' && Math.abs(game.objective.x - game.map.poi('p2').x) < 1);
const P2 = game.map.poi('p2'); game.strains.disable();
tp(P2.x + 50, P2.y); god();
until(() => cur().type === 'channelFight', 100); step(3);
check('Empieza el envío del paquete (círculo) y suena debris', cur().type === 'channelFight' && game.dialogue.active && game.objective.zone > 0, game.objective.text);
tp(P2.x + 800, P2.y); step(300);
check('Fuera del círculo no avanza', game.mission.cur.progress < 0.1);
for (let i = 0; i < 200 && cur().type === 'channelFight'; i++) tp(P2.x + 50, P2.y, 20);
killTag('envio');
check('Envío completado -> se pide escanear los escombros', cur().type === 'findPoi' && cur().poi === 'p2');
check('Aún no hay oleada', !game.enemies.some((e) => e.alive && e.tag === 'ola'));
tp(P2.x + 50, P2.y); press('KeyF'); step(20);
until(() => cur().type === 'wave', 200);
step(2);
const ola = game.enemies.filter((e) => e.alive && e.tag === 'ola');
check('Tras la F aparece la oleada (Strains y Espinas)', ola.length >= 12 && ola.some((e) => e.defId === 'espina') && ola.some((e) => e.defId === 'strain'), `n=${ola.length}`);
check('La oleada está cerca del jugador', ola.every((e) => G.vec.dist(e.x, e.y, game.player.x, game.player.y) < 1600));
check('Hay punto de control en la oleada', game.mission.checkpoint && game.mission.checkpoint.index === game.mission.index);
game.player.takeDamage(1e12, game, false); step(70);
check('Morir en la oleada acaba la partida', game.state !== 'playing' || !game.player.alive);
game.retry(); god();
until(() => cur().type === 'wave', 200); step(2);
check('Al reintentar vuelve a salir la oleada', game.enemies.filter((e) => e.alive && e.tag === 'ola').length >= 12);
killTag('ola'); step(3);
check('Vencida la oleada pasa al tercer punto', cur().type === 'reachArea' && cur().poi === 'p3');

console.log('--- Tercer punto: signal ---');
const P3 = game.map.poi('p3');
game.strains.disable();
const dummy = game.spawnEnemy('espina', P3.x + 600, P3.y); dummy.tag = 'x'; dummy.hp = dummy.maxHp = 1e9;
tp(P3.x + 50, P3.y); god();
until(() => cur().type === 'channelFight', 100);
check('Empieza el envío final', cur().poi === 'p3' && cur().type === 'channelFight');
{ const n0 = game.dialogue.total - 1, F = cur().flow;   // signalA ya suena (1 línea)
  const fa = () => game.enemies.filter((e) => e.alive && e.tag === 'final').length;
  let stalled = false, maxQuiet = 0, early = false, circle = true, prev = game.mission.cur.progress;
  for (let i = 0; i < 600 && cur().type === 'channelFight'; i++) {
    tp(P3.x + 50, P3.y, 20);
    if (cur().type !== 'channelFight') break;
    const pr = game.mission.cur.progress;
    if (pr < 38) { if (pr <= prev) stalled = true; if (game.dialogue.total - n0 > 4) early = true; circle = circle && game.objective.zone > 0; }
    prev = pr;
    maxQuiet = Math.max(maxQuiet, fa());
  }
  check('El contador no se detiene aunque haya hostiles', !stalled && dummy.alive);
  check('El círculo se ve durante todo el envío', circle);
  check('Sin diálogo llegan más hostiles, con un tope moderado', maxQuiet > F.talk.max && maxQuiet <= F.quiet.max, `máx=${maxQuiet}`);
  check('signalC (cierre) no suena antes de completar el envío', !early);
  check('Suenan los 6 diálogos', game.dialogue.total - n0 === 6, `líneas=${game.dialogue.total - n0}`); }
dummy.alive = false;
{ // con un diálogo en marcha: solo unos pocos Strains
  const s = { def: G.data.missionDefs.m02.steps.find((q) => q.tag === 'final'), tag: 'charla', mode: null, next: 0 };
  game.dialogue.play([['sistema', 'x', 999]]);
  for (let i = 0; i < 3600; i++) G.MissionSteps.channelFight.flow(s, game, 1 / 60);
  const l = game.enemies.filter((e) => e.alive && e.tag === 'charla');
  check('Durante un diálogo aparecen pocos Strains y ninguna Espina', l.length > 0 && l.length <= 3 && l.every((e) => e.defId === 'strain'), `n=${l.length}`);
  killTag('charla'); game.dialogue.clear(); }
killTag('final'); step(3);
until(() => cur().type === 'findPoi', 600);
check('Envío completo -> escanear', cur().type === 'findPoi' && cur().poi === 'p3');
tp(P3.x + 50, P3.y); press('KeyF'); step(90);
until(() => cur().id === 'outro' || game.state === 'won', 600);
check('Luego casi no hay Strains nuevos (director en calma)', game.strains.cfg.individualEvery[0] >= 60 && game.strains.cfg.maxAlive <= 10);
check('La caja negra del 3.er punto se recoge sola al escanear (opcional)', (game.inventory.cajaJaktfalk || 0) >= 1 && !game.map.pickups.some((q) => q.item === 'cajaJaktfalk' && q.alive && G.vec.dist(q.x, q.y, P3.x, P3.y) < 200), `inv=${game.inventory.cajaJaktfalk}`);
for (let i = 0; i < 2500 && game.state === 'playing'; i++) press('Enter');
check('Misión 2 cumplida', game.state === 'won', game.state + ' ' + (cur() && cur().type) + ' ' + (cur() && cur().id) + ' ' + game.enemies.filter((e) => e.alive && e.tag).map((e) => e.tag).join());

console.log(ok ? '\nTODO OK' : '\nHAY FALLOS');
process.exit(ok ? 0 : 1);
