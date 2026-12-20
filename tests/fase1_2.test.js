// Prueba sin navegador de la lógica (Fases 1 y 2).
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = process.argv[2] || path.join(__dirname, '..');
global.window = global;
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [...html.matchAll(/src="(js\/[^"]+)"/g)].map((m) => m[1])
  .filter((f) => !/main\.js|input\.js|loop\.js|debug\.js|starfield\.js|hud\.js|minimap\.js/.test(f));
for (const f of files) vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });

const keys = new Set(), pressedOnce = new Set(); let mouseL = false;
const input = {
  mouse: { x: 0, y: 0, worldX: 0, worldY: 0 },
  down: (c) => keys.has(c), pressed: (c) => pressedOnce.has(c),
  mouseDown: (b) => b === 0 && mouseL,
  axis() { return { x: (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0), y: (keys.has('KeyS') ? 1 : 0) - (keys.has('KeyW') ? 1 : 0) }; },
  updateWorldMouse() {},
};
const cam = new G.Camera(); cam.resize(1600, 900);
const game = new G.Game(input, cam);
const dt = 1 / 60;
const step = (n) => { for (let i = 0; i < n; i++) { game.update(dt); pressedOnce.clear(); } };
const press = (c) => { pressedOnce.add(c); step(1); };
let ok = true;
const check = (name, cond, info) => { console.log((cond ? 'OK   ' : 'FALLA') + ' ' + name + (info ? '  ' + info : '')); ok = ok && cond; };
const fresh = () => { game.reset(); game.spawner.enabled = false; return game.player; };
const aim = (dx, dy) => { input.mouse.worldX = game.player.x + dx; input.mouse.worldY = game.player.y + dy; };

console.log('--- Fase 1 ---');
let p = fresh(); aim(0, -500);
keys.add('KeyW'); step(120); keys.delete('KeyW');
check('W alcanza velocidad máxima', Math.abs(p.vy + 280) < 1, `vy=${p.vy.toFixed(1)}`);
keys.add('KeyS'); let slow = false, tZero = null;
for (let i = 0; i < 120; i++) { step(1); if (p.vy < 0 && p.vy > -270) slow = true; if (tZero === null && p.vy >= 0) tZero = (i + 1) * dt; }
keys.delete('KeyS');
check('Invertir: frena primero y luego acelera', slow && tZero && Math.abs(tZero - 0.56) < 0.05 && Math.abs(p.vy - 280) < 1, `t0=${tZero && tZero.toFixed(2)}`);

p = fresh(); keys.add('KeyD'); step(90); const v0 = p.vx;
aim(-500, 300); step(60); keys.delete('KeyD');
check('Girar no cambia la velocidad', Math.abs(p.vx - v0) < 0.01 && Math.abs(p.vy) < 0.01);

fresh(); const esp = game.spawnEnemy('espina', game.player.x + 400, game.player.y);
esp.takeDamage(25, game);
check('Espina <20 % muta en Strain con más vida', esp.defId === 'strain' && esp.osc && esp.hp > 30 && esp.hp === esp.maxHp, `hp=${esp.hp}`);

console.log('--- Fase 2 ---');
p = fresh();
check('Empieza en el punto de inicio del mapa', p.x === 4000 && p.y === 4000);
check('Se generan asteroides', game.map.asteroids.length > 150, `n=${game.map.asteroids.length}`);
check('Ningún asteroide cerca del inicio', game.map.asteroids.every((a) => G.vec.dist(a.x, a.y, 4000, 4000) >= 700));
check('Objetivo inicial sin posición', game.objective && game.objective.x == null, game.objective && game.objective.text);

// Escaneo
const corvus = game.map.poi('corvus');
check('Corvus no descubierto al empezar', !corvus.discovered);
const e1 = game.spawnEnemy('strain', p.x + 1800, p.y); e1.def = Object.assign({}, e1.def, { speed: 0, accel: 0 });
press('KeyF');
check('Escaneo entra en enfriamiento', game.scanner.cd > 7.9);
step(60);
check('El escaneo descubre Corvus', corvus.discovered);
check('El escaneo marca a un enemigo a 1800 px', e1.scanT > 3, `scanT=${e1.scanT.toFixed(2)}`);
check('El objetivo pasa a tener posición', game.objective.x === corvus.x);
press('KeyF');
check('No se puede escanear durante el enfriamiento', game.scanner.cd < 7.9);
step(60 * 8);
check('El enfriamiento termina a los 8 s', game.scanner.ready);

// Radar por código
game.setRadar(false); check('Radar se apaga por código', game.radarEnabled === false);
game.setRadar(true); check('Radar se enciende por código', game.radarEnabled === true);

// Recorrido de objetivos: ir a Corvus, recoger caja negra, ir al salto
p.x = corvus.x - 200; p.y = corvus.y; p.vx = p.vy = 0; step(2);
check('Llegar a Corvus avanza al paso "caja negra"', game.objective.text.includes('caja negra'));
const bb = game.map.pickups.find((k) => k.item === "cajaNegra");
p.x = bb.x - 100; p.y = bb.y; step(30);
check('Imán + recogida de la caja negra', game.inventory.cajaNegra === 1);
check('Objetivo pasa al punto de salto', game.objective.text.includes('salto'));
const salto = game.map.poi('salto'); p.x = salto.x; p.y = salto.y; step(2);
check('Llegar al salto completa el sector', game.objective.text.includes('completado'));

// Objetos de reparación
p = fresh(); p.hull = 50; const rep = game.map.pickups.find((k) => k.kind === 'repair');
p.x = rep.x; p.y = rep.y; step(2);
check('Reparación +25 casco', p.hull === 75, `hull=${p.hull}`);

// Límites del mapa
p = fresh(); p.hullMax = p.hull = 1e9; const mp = game.map; p.x = mp.minX + 20; p.y = 4000; p.vx = -280; keys.add('KeyA'); step(60); keys.delete('KeyA');
check('Cruza la línea roja sin chocar (zona exterior)', p.x < mp.minX && p.x > mp.minX - mp.hardPad, `x=${p.x.toFixed(1)}`);
check('Aviso fuera de las antenas', mp.edgeWarning && game.chunks.outside && game.chunks.oobT < 10 && game.chunks.oobT > 8, `t=${game.chunks.oobT}`);
step(60 * 11);
check('Tras 10 s el piloto automático toma el mando', game.chunks.recalling || mp.inPlayable(p.x, p.y));
step(60 * 30);
check('El piloto automático devuelve la nave a la zona jugable', mp.inPlayable(p.x, p.y) && !game.chunks.recalling, `x=${p.x.toFixed(0)}`);
p = fresh(); const mp2 = game.map; p.x = mp2.minX - mp2.hardPad - 5000; p.vx = -300; keys.add('KeyA'); step(30); keys.delete('KeyA');
check('Tope duro del mapa', p.x >= mp2.minX - mp2.hardPad - 1, `x=${p.x.toFixed(1)}`);

// Asteroides
p = fresh(); const ast = game.map.asteroids.find((a) => a.r > 50);
p.x = ast.x - ast.radius - 60; p.y = ast.y; p.vx = 0; p.vy = 0; keys.add('KeyD'); step(90); keys.delete('KeyD');
check('El jugador no atraviesa asteroides', G.vec.dist(p.x, p.y, ast.x, ast.y) >= ast.radius + p.hitRadius - 0.5);
// Disparo contra asteroide: el proyectil se detiene antes de llegar a un enemigo detrás
p = fresh(); p.x = ast.x - ast.radius - 120; p.y = ast.y;
const behind = game.spawnEnemy('strain', ast.x + ast.radius + 40, ast.y); behind.def = Object.assign({}, behind.def, { speed: 0, accel: 0 });
aim(1000, 0); p.angle = 0; mouseL = true; step(40); mouseL = false;
check('Los asteroides bloquean los disparos', behind.alive && behind.hp === behind.maxHp);

// Exploración
p = fresh(); step(20);
const exploredCount = game.map.explored.reduce((s, v) => s + v, 0);
check('Se marcan zonas exploradas', exploredCount > 5, `celdas=${exploredCount}`);

// Rendimiento
p = fresh(); p.hull = p.hullMax = 1e9;
for (let i = 0; i < 300; i++) game.spawnEnemy(i % 3 ? 'strain' : 'espina', 4000 + Math.cos(i) * (900 + i), 4000 + Math.sin(i) * (900 + i));
const t0 = process.hrtime.bigint(); step(300); const ms = Number(process.hrtime.bigint() - t0) / 1e6 / 300;
check('Lógica con 300 enemigos + asteroides < 4 ms/paso', ms < 4, `${ms.toFixed(2)} ms/paso`);

console.log(ok ? '\nTODO OK' : '\nHAY FALLOS');
process.exit(ok ? 0 : 1);
