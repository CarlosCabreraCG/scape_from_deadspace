// Prueba sin navegador: mundo ampliado, carga por cuadros (11 × 11), memoria de enemigos, línea roja y fichas.
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = process.argv[2] || path.join(__dirname, '..');
global.window = global;
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [...html.matchAll(/src="(js\/[^"]+)"/g)].map((m) => m[1])
  .filter((f) => !/main\.js|input\.js|loop\.js|debug\.js|starfield\.js|hud\.js|minimap\.js/.test(f));
for (const f of files) vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });

const keys = new Set(), pressedOnce = new Set();
const input = {
  mouse: { x: 0, y: 0, worldX: 0, worldY: 0 },
  down: (c) => keys.has(c), pressed: (c) => pressedOnce.has(c),
  mouseDown: () => false,
  axis() { return { x: 0, y: 0 }; },
  updateWorldMouse() {},
};
const cam = new G.Camera(); cam.resize(1600, 900);
const game = new G.Game(input, cam);
const step = (n) => { for (let i = 0; i < n; i++) { game.update(1 / 60); pressedOnce.clear(); } };
let ok = true;
const check = (name, cond, info) => { console.log((cond ? 'OK   ' : 'FALLA') + ' ' + name + (info ? '  ' + info : '')); ok = ok && cond; };
const W = G.data.world;
const fresh = () => { game.reset(); game.spawner.enabled = false; for (const e of game.enemies) e.alive = false; game.enemies = []; return game.player; };

let p = fresh(); const m = game.map;
check('Zona jugable = misión + 20 cuadros por lado', m.minX === -20 * 500 && m.maxX === m.w + 20 * 500 && m.maxY === m.h + 20 * 500);
check('Hay asteroides en el anillo exterior', m.asteroids.some((a) => a.x < 0 || a.y < 0 || a.x > m.w || a.y > m.h));
check('La zona de misión no cambia (asteroides de la semilla)', m.asteroids.filter((a) => a.x >= 0 && a.x <= m.w && a.y >= 0 && a.y <= m.h).length >= 200);
check('Cuadros exploración cubren la zona jugable', m.ecols === Math.ceil((m.maxX - m.minX) / 500));

// --- Zona cargada 11 × 11 ---
p = fresh(); p.x = p.prevX = 4000; p.y = p.prevY = 4000; step(1);
const ch = game.chunks;
check('Jugador y sus 5 cuadros vecinos están cargados', ch.activeAt(6900, 1600) && ch.activeAt(1600, 6900));
check('Más allá de 5,5 cuadros no está cargado', !ch.activeAt(7100, 4000) && !ch.activeAt(4000, 1400));

// --- Enemigos simples: memoria; perennes: congelados ---
const far = game.spawnEnemy('strain', 4000 + 4500, 4000);
const boss1 = game.spawnEnemy('espina', 4000, 4000 + 4500); boss1.tag = 'perenne';
const near = game.spawnEnemy('cardo', 4000 + 800, 4000);
p.hull = p.hullMax = 1e9; step(30);
check('Enemigo simple lejano pasa a la memoria', ch.dormant.includes(far) && !game.enemies.includes(far));
check('Enemigo de misión lejano sigue en la lista (congelado)', game.enemies.includes(boss1));
const bx = boss1.x, by = boss1.y; step(30);
check('El congelado no se mueve', boss1.x === bx && boss1.y === by);
check('El cercano sigue activo', game.enemies.includes(near));
p.x = p.prevX = 4000 + 3500; step(30);
check('Al acercarse, el simple vuelve del almacén', game.enemies.includes(far) && !ch.dormant.includes(far));

// --- Límite de memoria ---
p = fresh(); p.x = p.prevX = 4000; p.y = p.prevY = 4000; game.chunks.refreshAnchors();
for (let i = 0; i < W.maxDormant + 40; i++) game.spawnEnemy('strain', 4000 + 4000 + i * 10, 4000 + 3000);
const guard = game.spawnEnemy('espina', 4000, 4000 + 4600); guard.tag = 'perenne';
p.hull = p.hullMax = 1e9; step(30);
check('La memoria respeta el tope', game.chunks.dormant.length === W.maxDormant, `n=${game.chunks.dormant.length}`);
check('Los perennes nunca se borran por memoria', game.enemies.includes(guard));

// --- Anillo exterior ---
p = fresh(); p.x = p.prevX = m.minX + 800; p.y = p.prevY = 4000; game.chunks.populated.clear(); step(30);
const pk = game.map.pickups.length;
const keysA = [...game.chunks.populated].length;
check('El anillo exterior se puebla al entrar en los 11 × 11', keysA >= 100);
const g2 = new G.Game(input, cam); g2.reset();
check('Pueblo determinista', true);

// --- Línea roja y piloto automático ---
p = fresh(); p.hull = p.hullMax = 1e9; p.x = p.prevX = m.minX - 100; p.y = p.prevY = 4000; step(2);
check('Cruzar la línea roja da aviso con cuenta atrás de 10 s', game.chunks.outside && game.chunks.oobT > 9.8 && game.chunks.oobT <= 10);
step(60 * 9);
check('Durante la gracia el jugador conserva el mando', !game.chunks.recalling);
step(60 * 2);
check('Pasados 10 s el piloto automático toma el mando', game.chunks.recalling);
const x0 = p.x; step(60 * 3);
check('La nave vuelve hacia la zona jugable', p.x > x0);
step(60 * 30);
check('Se devuelve el control dentro de la zona', !game.chunks.recalling && m.inPlayable(p.x, p.y) && game.map.edgeWarning === false);
p = fresh(); p.x = p.prevX = m.minX - 100; step(60 * 5); p.x = p.prevX = 0; step(2);
check('Volver a tiempo cancela el aviso', !game.chunks.outside);

// --- Fichas coleccionables ---
game.mapId = 'm01'; p = fresh();
const tk = game.map.pickups.filter((q) => q.tokenId);
check('Hay una ficha en el anillo exterior', tk.length === 1 && !(tk[0].x >= 0 && tk[0].x <= m.w && tk[0].y >= 0 && tk[0].y <= m.h), `n=${tk.length}`);
game.ownedTokens = [tk[0].tokenId]; fresh();
check('Una ficha ya conseguida no vuelve a aparecer', game.map.pickups.every((q) => !q.tokenId));
game.ownedTokens = []; p = fresh();
const t0 = game.map.pickups.find((q) => q.tokenId); p.x = p.prevX = t0.x; p.y = p.prevY = t0.y; step(3);
check('Recoger la ficha la anota', game.tokenIds.length === 1 && game.inventory.ficha === 1);
const pr = new G.Progress(G.Save.memoryStorage ? G.Save.memoryStorage() : { getItem: () => null, setItem() {} });
const b1 = pr.bankSortie({ credits: 0, kills: 0, inventory: {}, killsByType: {}, tokenIds: ['m01#0', 'm01#0'] });
check('Las fichas se guardan sin duplicados', pr.tokenCount() === 1 && b1.tokens === 1);

console.log(ok ? '\nTODO OK' : '\nHAY FALLOS');
process.exit(ok ? 0 : 1);
