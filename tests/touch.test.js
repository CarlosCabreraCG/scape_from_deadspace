// Prueba sin navegador de la capa táctil: tamaño y sitio de los controles, bordes de los joysticks, textos y arrastre en los menús.
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = process.argv[2] || path.join(__dirname, '..');
global.window = global;
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [...html.matchAll(/src="(js\/[^"]+)"/g)].map((m) => m[1]).filter((f) => !/main\.js|loop\.js|debug\.js|starfield\.js/.test(f));
for (const f of files) vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });
let ok = true;
const check = (name, cond, info) => { console.log((cond ? 'OK   ' : 'FALLA') + ' ' + name + (info ? '  ' + info : '')); ok = ok && cond; };

const T = G.Touch, pulses = [], keys = new Set();
const input = { touchMove: null, touchAim: null, wheel: 0, pulse: (c) => pulses.push(c), setKey: (c, on) => (on ? keys.add(c) : keys.delete(c)), setButton(b, on) { this.fire = on; } };
const cam = new G.Camera();
const sys = { teleport: true, activeShield: true, nova: true };   // peor caso: más sistemas de los que tiene ninguna nave
const game = { state: 'playing', scanner: { cd: 3.2 }, asil: { unlocked: true, cd: 0 }, player: { angle: 0, sys, cd: { teleport: 0, shield: 0, special: 0 }, drones: { auto: true, count: 2, max: 3 } } };
const app = { screen: 'mission', game, camera: cam };
T.input = input; T.app = app; T.canvas = { getBoundingClientRect: () => ({ left: 0, top: 0 }), setPointerCapture() {} };
const ev = (id, x, y) => ({ pointerId: id, pointerType: 'touch', clientX: x, clientY: y, preventDefault() {} });

check('Sin táctil los textos no cambian', T.text('Escanea (F)') === 'Escanea (F)');
T.active = true;
check('En táctil no se citan teclas', T.text('Escanea (F) los restos') === 'Escanea (SCAN) los restos' && /joystick/.test(T.text('Utiliza SHIFT para un microimpulso.')));

for (const [w, h] of [[640, 300], [800, 300], [800, 360], [844, 390], [915, 412], [1280, 800]]) {
  cam.resize(w, h); G.HUD.k = Math.max(0.75, Math.min(1, h / 440)); G.Minimap.R = 50; G.Minimap.margin = 10;
  T.update(1 / 60, app);
  const R = T.cfg.joyR * T.s, L = T.home(true), J = T.home(false), B = T.btns;
  const joy = [{ x: L.x, y: L.y, r: R }, { x: J.x, y: J.y, r: R }], all = joy.concat(B);
  const inside = all.every((c) => c.x - c.r >= 0 && c.y - c.r >= 0 && c.x + c.r <= w && c.y + c.r <= h);
  let overlap = '';
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) if (Math.hypot(all[i].x - all[j].x, all[i].y - all[j].y) < all[i].r + all[j].r) overlap += (all[i].id || 'joy') + '/' + (all[j].id || 'joy') + ' ';
  check(`${w}×${h}: controles dentro de la pantalla y sin pisarse`, inside && !overlap, `R=${R.toFixed(0)} ${overlap}`);
}

cam.resize(844, 390); T.update(1 / 60, app);
const boost = G.Keys.code('boost'), h = T.home(true), a = T.home(false), R = T.cfg.joyR * T.s;
T.down(ev(1, h.x, h.y)); T.move(ev(1, h.x + R * 0.5, h.y)); T.update(1 / 60, app);
check('A media inclinación, media velocidad y sin impulso', Math.abs(input.touchMove.x - 0.5) < 0.01 && !pulses.includes(boost));
T.move(ev(1, h.x + R, h.y)); T.update(1 / 60, app);
check('En el borde: impulso inmediato', pulses.filter((c) => c === boost).length === 1);
T.move(ev(1, h.x - R, h.y)); T.update(1 / 60, app);
check('Invertir la dirección: otro impulso', pulses.filter((c) => c === boost).length === 2);
T.up(ev(1, h.x, h.y)); check('Al soltar se deja de mover', input.touchMove === null);
T.down(ev(2, a.x, a.y)); T.move(ev(2, a.x, a.y - R)); T.update(1 / 60, app);
check('Joystick derecho: dispara, apunta y lanza misiles en el borde', input.fire && input.touchAim.y === -1 && keys.has(G.Keys.code('missile')));
T.up(ev(2, a.x, a.y)); check('Al soltar deja de disparar y conserva la dirección', !input.fire && !keys.size && input.touchAim.y === -1);
pulses.length = 0; T.down(ev(3, 420, 340)); T.up(ev(3, 420, 340));
check('Un toque corto en el centro pasa el diálogo', pulses.includes('Enter'));
pulses.length = 0; { const m = T.btns.find((b) => b.id === 'map'); T.down(ev(4, m.x, m.y)); T.up(ev(4, m.x, m.y)); }
check('Tocar el radar abre el mapa', pulses.length === 1 && pulses[0] === G.Keys.code('map'));

app.screen = 'hangar'; T.down(ev(5, 100, 300)); T.move(ev(5, 100, 300 - T.cfg.dragRow * 2)); T.up(ev(5, 100, 240));
check('En los menús, arrastrar desplaza las listas', input.wheel === 1);

const mf = JSON.parse(fs.readFileSync(path.join(root, 'manifest.webmanifest'), 'utf8'));
check('Manifest instalable a pantalla completa y con iconos que existen', mf.display === 'fullscreen' && /rel="manifest"/.test(html) && mf.icons.every((i) => fs.existsSync(path.join(root, i.src))));

console.log(ok ? '\nTODO OK' : '\nHAY FALLOS');
process.exit(ok ? 0 : 1);
