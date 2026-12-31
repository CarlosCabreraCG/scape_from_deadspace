// Prueba sin navegador de la interfaz: iconos (G.Icons), pantallas y pestañas en varios tamaños, y HUD.
// Usa un contexto falso que sigue transformaciones y recortes: detecta coordenadas no válidas, textos cortados, fuera de
// la pantalla o encimados, y save/restore descuadrados.
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = process.argv[2] || path.join(__dirname, '..');
global.window = global;
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [...html.matchAll(/src="(js\/[^"]+)"/g)].map((m) => m[1]).filter((f) => !/main\.js|loop\.js|debug\.js|starfield\.js/.test(f));
for (const f of files) vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });
let ok = true;
const check = (name, cond, info) => { console.log((cond ? 'OK   ' : 'FALLA') + ' ' + name + (info ? '  ' + info : '')); ok = ok && !!cond; };

// ---------- Contexto falso ----------
// texts: { s, x0, y0, x1, y1 (px de pantalla), clip, alpha }. ops: nº de trazos pintados.
function mkCtx() {
  let m = [1, 0, 0, 1, 0, 0], clip = null, path = [];
  const st = [], keep = ['globalAlpha', 'fillStyle', 'strokeStyle', 'lineWidth', 'font', 'textAlign', 'textBaseline', 'lineCap', 'lineJoin'];
  const num = (...v) => { for (const n of v) if (typeof n !== 'number' || !isFinite(n)) throw new Error('coordenada no válida: ' + v.join(', ')); };
  const T = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const pt = (x, y) => { num(x, y); path.push(T(x, y)); };
  const size = () => +/([\d.]+)px/.exec(c.font)[1];
  const paint = (style) => { if (typeof style !== 'object' && !/^(#[0-9a-f]{3,8}|rgba?\([\d.,\s e-]+\))$/i.test(style)) throw new Error('color no válido: ' + style); c.ops++; };
  const c = {
    globalAlpha: 1, fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, font: '10px x', textAlign: 'left', textBaseline: 'alphabetic', lineCap: 'butt', lineJoin: 'miter',
    texts: [], ops: 0, gradients: 0, depth: () => st.length,
    save() { st.push([m.slice(), clip, keep.map((k) => c[k])]); },
    restore() { const s = st.pop(); if (!s) throw new Error('restore sin save'); m = s[0]; clip = s[1]; keep.forEach((k, i) => { c[k] = s[2][i]; }); },
    translate(x, y) { num(x, y); [m[4], m[5]] = T(x, y); },
    scale(x, y) { num(x, y); m[0] *= x; m[1] *= x; m[2] *= y; m[3] *= y; },
    rotate(a) { num(a); const C = Math.cos(a), S = Math.sin(a), [p, q, r, s] = m; m = [p * C + r * S, q * C + s * S, r * C - p * S, s * C - q * S, m[4], m[5]]; },
    beginPath() { path = []; }, closePath() {}, moveTo: pt, lineTo: pt,
    quadraticCurveTo(a, b, x, y) { pt(a, b); pt(x, y); }, bezierCurveTo(a, b, d, e, x, y) { pt(a, b); pt(d, e); pt(x, y); },
    arc(x, y, r, a, b) { num(x, y, r, a, b); if (r < 0) throw new Error('radio negativo'); pt(x - r, y - r); pt(x + r, y + r); },
    ellipse(x, y, a, b) { num(x, y, a, b); }, arcTo() {}, rect(x, y, w, h) { pt(x, y); pt(x + w, y + h); }, setLineDash() {},
    clip() {
      const X = path.map((p) => p[0]), Y = path.map((p) => p[1]), r = [Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y)];
      clip = clip ? [Math.max(clip[0], r[0]), Math.max(clip[1], r[1]), Math.min(clip[2], r[2]), Math.min(clip[3], r[3])] : r;
    },
    fill() { paint(c.fillStyle); }, stroke() { paint(c.strokeStyle); },
    fillRect(...v) { num(...v); paint(c.fillStyle); }, strokeRect(...v) { num(...v); paint(c.strokeStyle); },
    measureText: (s) => ({ width: String(s).length * size() * 0.55 }),   // ancho de Consolas
    fillText(s, x, y) {
      num(x, y); paint(c.fillStyle);
      if (s === undefined || s === null || /undefined|NaN/.test(s)) throw new Error('texto no válido: ' + s);
      if (!String(s).trim()) return;
      const z = size(), w = c.measureText(s).width, x0 = c.textAlign === 'center' ? x - w / 2 : c.textAlign === 'right' ? x - w : x;
      const y0 = c.textBaseline === 'middle' ? y - z * 0.4 : c.textBaseline === 'bottom' ? y - z * 0.9 : y + z * 0.1;   // alto de las mayúsculas
      const a = T(x0, y0), b = T(x0 + w, y0 + z * 0.75);
      c.texts.push({ s: String(s), x0: a[0], y0: a[1], x1: b[0], y1: b[1], clip, alpha: c.globalAlpha });
    },
    createRadialGradient() { c.gradients++; return { addColorStop() {} }; }, createLinearGradient() { c.gradients++; return { addColorStop() {} }; },
  };
  return c;
}
const hits = (a, b, e) => a.x0 < b.x1 - e && b.x0 < a.x1 - e && a.y0 < b.y1 - e && b.y0 < a.y1 - e;

// ---------- Iconos ----------
console.log('--- Iconos ---');
{
  const I = G.Icons, D = G.data;
  let err = '';
  for (const id of [...I.ids, 'no-existe', undefined]) for (const s of [8, 14, 16, 24, 48, 96]) {
    const c = mkCtx();
    try { I.draw(c, id, 50, 50, s, '#6fe6ff'); if (!c.ops || c.depth()) err += `${id}@${s} `; } catch (e) { err += `${id}@${s}: ${e.message} `; }
  }
  check(`Los ${I.ids.length} iconos se dibujan a 8-96 px`, !err, err);
  const need = [
    ...Object.keys(D.weapons).map((k) => 'weapon:' + k), ...D.shipOrder.map((k) => 'ship:' + k), ...Object.keys(D.ships).map((k) => 'ship:' + k), ...Object.keys(D.systemNames).map((k) => 'sys:' + k),
    ...Object.values(D.ships).flatMap((s) => Object.keys(s.systems)).map((k) => 'sys:' + k),
    ...D.upgrades.order.map((k) => 'upg:' + k), ...Object.keys(D.upgrades.lines).map((k) => 'upg:' + k), ...D.droneOrder.map((k) => 'drone:' + k), 'droneLine:' + D.droneDmgLine.stat, ...Object.values(D.droneTypes).map((t) => 'droneLine:' + t.spec.stat),
    ...D.campaign.map((m) => 'mission:' + m.kind), 'mission:sim', 'state:done', 'state:available', 'state:locked', ...D.difficultyOrder.map((k) => 'difficulty:' + k), ...G.Screens.hangar.tabs.map((t) => 'tab:' + t[0]),
    ...Object.values(G.Screens.hangar.keyIcon), 'credits', 'research', 'plan', 'speed', 'accel', 'turn', 'resist', 'asil', 'scan', 'volume0', 'volume1', 'volume2', 'volume3',
  ];
  const miss = [...new Set(need)].filter((id) => !I.has(id));
  check('Armas, naves, sistemas, mejoras, vants, misiones, dificultad y pestañas tienen icono propio', !miss.length, miss.join(' '));
  check('Todas las acciones reasignables tienen icono', G.Keys.actions.every(([id]) => G.Screens.hangar.keyIcon[id]));
  const sig = (id) => { const o = []; const c = mkCtx(); for (const k of ['moveTo', 'lineTo', 'arc', 'quadraticCurveTo', 'bezierCurveTo']) c[k] = (...v) => o.push(k + v.map((n) => n.toFixed(2)).join()); I.draw(c, id, 0, 0, 48); return o.join('|'); };
  for (const [name, ids] of [['armas', Object.keys(D.weapons).map((k) => 'weapon:' + k)], ['naves', D.shipOrder.map((k) => 'ship:' + k)], ['mejoras', D.upgrades.order.map((k) => 'upg:' + k)], ['vants', D.droneOrder.map((k) => 'drone:' + k)]]) {
    check(`Los iconos de ${name} son distintos entre sí`, new Set(ids.concat('unknown').map(sig)).size === ids.length + 1);
  }
  check('Un id desconocido usa el de reserva', !I.has('no-existe') && sig('no-existe') === sig('unknown') && !I.has('toString'));
}

// ---------- Pantallas ----------
const input = { mouse: { x: -99, y: -99, worldX: 0, worldY: 0 }, wheel: 0, capture: null, down: () => false, pressed: () => false, mouseDown: () => false, mousePressed: () => false, axis: () => ({ x: 0, y: 0 }), updateWorldMouse() {} };
const cam = new G.Camera();
const SIZES = [[800, 360], [1024, 600], [1280, 720], [1920, 1080]];

// Construye y dibuja una pantalla; devuelve los problemas encontrados.
function inspect(app, screen, opts = {}) {
  const v = app.ui(), W = G.Screens[screen].layout(app, v), bad = [], all = [], minH = opts.touch ? 36 : 20;
  const act = W.filter((w) => w.onClick).map((w) => ({ w, name: w.label || 'fila', x0: w.x, y0: w.y, x1: w.x + w.w, y1: w.y + w.h }));
  for (const a of act) {
    if (![a.x0, a.y0, a.x1, a.y1].every(isFinite) || a.x0 < 0 || a.y0 < 0 || a.x1 > v.viewW + 0.5 || a.y1 > v.viewH + 0.5) bad.push(`fuera: ${a.name}`);
    if (a.w.h < minH || a.w.w < (opts.touch ? 34 : 20)) bad.push(`pequeño: ${a.name} ${a.w.w}×${a.w.h}`);
  }
  for (let i = 0; i < act.length; i++) for (let j = i + 1; j < act.length; j++) if (hits(act[i], act[j], 0.5)) bad.push(`solapan: ${act[i].name} / ${act[j].name}`);
  for (const w of W) for (const hover of w.onClick ? [true, false] : [false]) {
    const c = mkCtx();
    try { if (w.draw) w.draw(c, w, hover); else G.UI.button(c, w, hover); } catch (e) { bad.push(`${w.label || 'dibujo'}: ${e.message}`); continue; }
    if (c.depth()) bad.push('save/restore descuadrado');
    for (const t of c.texts) {
      if (t.x0 < -1 || t.y0 < -1 || t.x1 > v.viewW + 1 || t.y1 > v.viewH + 1) bad.push(`texto fuera: "${t.s}"`);
      if (t.clip && (t.x0 < t.clip[0] - 1 || t.x1 > t.clip[2] + 1 || t.y0 < t.clip[1] - 1 || t.y1 > t.clip[3] + 1)) bad.push(`texto cortado: "${t.s}"`);
      if (w.onClick && (t.x0 < w.x - 1 || t.x1 > w.x + w.w + 1 || t.y0 < w.y - 1 || t.y1 > w.y + w.h + 1)) bad.push(`se sale de su botón: "${t.s}"`);
      if (!w.onClick) for (const a of act) if (hits(t, a, 1)) bad.push(`texto bajo un botón: "${t.s}" / ${a.name}`);
    }
    if (!hover) all.push(...c.texts);
  }
  for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) if (hits(all[i], all[j], 1)) bad.push(`textos encimados: "${all[i].s}" / "${all[j].s}"`);
  return [...new Set(bad)];
}
const report = (name, bad) => check(name, !bad.length, bad.slice(0, 6).join(' · ') + (bad.length > 6 ? ` · y ${bad.length - 6} más` : ''));

// Partidas de muestra: recién empezada, a medias y con todo.
function mkApp(kind) {
  const app = new G.App(input, cam, G.Save.memoryStorage()), d = app.progress.data, D = G.data;
  app.hasSave = kind !== 'nueva';
  if (kind === 'media') {
    d.completed = ['m01', 'm02', 'd1', 'm03']; d.credits = 4320; d.research = 46; d.ships = ['vigia', 'lanza', 'centinela']; d.currentShip = 'lanza';
    d.upgrades = { lanza: { weapons: 2, engines: 1, systems: 1 } }; d.plans = { 'upg:weapons': 1, 'ship:colmena': 2, 'upg:hull': 2, 'drone:avispa': 1 }; d.drones.owned.avispa = 2; d.logs.alde = true;
    for (const id of ['strain', 'cardo', 'espina', 'hidra']) if (D.enemies[id]) d.codex[id] = 37;
  } else if (kind === 'completa') {
    d.completed = D.campaign.filter((m) => m.kind !== 'side').map((m) => m.id); d.credits = 1234567; d.research = 98765; d.ships = D.shipOrder.slice(); d.currentShip = 'bastion'; d.logs.alde = true;
    for (const s of d.ships) { d.upgrades[s] = {}; for (const l of D.upgrades.order) if (D.upgradeAvailable(s, l)) d.upgrades[s][l] = D.upgradeMax(l) - 1; }
    d.drones = { owned: { avispa: 5, guardian: 2, artillero: 0 }, equipped: 'guardian', levels: { avispa: { dmg: 3, spec: 3 }, guardian: { dmg: 1 } } };
    for (const id of D.codexOrder) d.codex[id] = 1284;
    for (const k in D.plans.pool) d.plans[k] = 9;
  }
  return app;
}

for (const isTouch of [false, true]) {
  G.Touch.active = isTouch;
  for (const [w, h] of isTouch ? [[800, 360]] : SIZES) {
    cam.resize(w, h);
    const tag = `${w}×${h}${isTouch ? ' táctil' : ''}`, o = { touch: isTouch };
    console.log(`--- Pantallas ${tag} ---`);
    const apps = ['nueva', 'media', 'completa'].map(mkApp);
    report(`${tag}: menú principal`, apps.flatMap((app) => { const a = inspect(app, 'menu', o); app.confirm = { id: 'newGame', t: 9 }; const b = inspect(app, 'menu', o); app.confirm = null; return a.concat(b); }));
    for (const [tab] of G.Screens.hangar.tabs) {
      const bad = [];
      for (const app of apps) {
        app.setTab(tab);
        const run = (what) => bad.push(...inspect(app, 'hangar', o).map((b) => `[${what}] ${b}`));
        if (tab === 'missions') for (const id of ['sim', ...G.data.campaign.map((m) => m.id)]) { app.sel.mission = id; run(id); }
        else if (tab === 'ships') for (const id of G.data.shipOrder) { app.sel.ship = id; run(id); }
        else if (tab === 'upgrades') for (const id of app.progress.data.ships) { app.sel.upgradeShip = id; run(id); }
        else if (tab === 'codex') for (const id of G.data.codexOrder) { app.sel.codex = id; run(id); }
        else if (tab === 'options') for (const v of [0, 0.25, 0.6, 1]) { app.progress.options.volume = v; app.confirm = v === 1 ? { id: 'wipe', t: 3 } : null; run('volumen ' + v); }
        else if (tab === 'controls') { run('controles'); app.rebind = 'missile'; run('esperando tecla'); app.rebind = null; }
        else run(tab);
      }
      report(`${tag}: pestaña ${tab}`, [...new Set(bad)]);
    }
    // Resultados: de una salida corta a una con todo
    const app = apps[1], base = { missionId: 'm05', time: 754, credits: 1840, research: 22, kills: 143, plans: [], newCodex: [], logs: [], secondary: [], reward: null, failText: '' };
    const full = { reason: 'victory', missionId: 'd1', reward: { credits: 1500, research: 16, first: true, unlocked: ['centinela', 'umbral', 'incinerador'] },
      secondary: [{ text: 'Recupera la caja negra de ALDE', done: true }, { text: 'No pierdas ninguna estación', done: false }], plans: [{ key: 'ship:colmena', have: 2, of: 3 }, { key: 'upg:weapons', have: 1, of: 0 }],
      newCodex: ['hidra', 'cardo', 'lumen', 'marcador', 'arpon'], logs: ['alde'], record: { key: 'survival', time: 301, wave: 9, best: true } };
    const bad = [];
    for (const r of [{ reason: 'abandon' }, { reason: 'dead' }, { reason: 'defeat', failText: 'El Obregon ha sido destruido' }, full]) { app.result = Object.assign({}, base, r); bad.push(...inspect(app, 'result', o).map((b) => `[${r.reason}] ${b}`)); }
    report(`${tag}: resultados`, bad);
    report(`${tag}: créditos finales`, [0, 5, 12, 20, 60].flatMap((t) => { app.creditsT = t; return inspect(app, 'credits', o); }));
    // Pausa, HUD y fin de partida sobre una salida real
    app.startSortie('m02');
    const g = app.game; for (let i = 0; i < 30; i++) g.update(1 / 60);
    g.state = 'paused';
    report(`${tag}: pausa`, inspect(app, 'pause', o));
    if (g.mission) g.mission.secondary = [{ def: { text: 'Destruye las dos torretas del cinturón' }, done: true }, { def: { text: 'Sin perder ninguna escuadra' } }, { def: { text: 'Termina en menos de diez minutos' }, failed: true }];
    report(`${tag}: pausa con secundarios`, inspect(app, 'pause', o));
  }
}

// Modo desarrollador (?dev): botones «−» y «LANZAR (DESARROLLADOR)»
console.log('--- Modo desarrollador ---');
G.Touch.active = false; G.dev = G.devUnlimited = true;
for (const [w, h] of SIZES) {
  cam.resize(w, h);
  const app = mkApp('completa'), bad = [];
  for (const tab of ['missions', 'ships', 'upgrades', 'drones']) for (const id of tab === 'missions' ? ['m01', 's6'] : G.data.shipOrder) {
    app.setTab(tab); app.sel.mission = tab === 'missions' ? id : 'sim'; if (tab !== 'missions') app.sel.ship = app.sel.upgradeShip = id;
    bad.push(...inspect(app, 'hangar').map((b) => `[${tab} ${id}] ${b}`));
  }
  report(`${w}×${h}: hangar en modo desarrollador`, [...new Set(bad)]);
}
G.dev = G.devUnlimited = false;

// ---------- HUD ----------
console.log('--- HUD ---');
G.Touch.active = false;
for (const [w, h] of SIZES) {
  cam.resize(w, h);
  const app = mkApp('completa'), bad = [];
  let grads = 0;
  for (const ship of G.data.shipOrder) {
    app.progress.data.currentShip = ship; app.startSortie('sim');
    const g = app.game, v = app.ui(), k = G.UI.scale > 1 ? 1 : Math.max(0.55, Math.min(1, h / 600));
    const hud = Object.assign(Object.create(cam), { viewW: v.viewW / k, viewH: v.viewH / k, worldToScreen: v.worldToScreen });
    for (let i = 0; i < 20; i++) g.update(1 / 60);
    g.asil.unlocked = true; g.hurtFlash = 0.6; g.bossBar = { tag: 'jefe', name: 'Leviatán' };
    const e = g.spawnEnemy('strain', g.player.x + 4000, g.player.y); if (e) e.tag = 'jefe';
    for (const st of ['playing', 'cd', 'dead', 'failed', 'won', 'paused']) {
      g.state = st === 'cd' ? 'playing' : st; g.deadT = 2; g.endReason = 'El Obregon ha sido destruido';
      if (st === 'cd') { for (const q in g.player.cd) g.player.cd[q] = 5; g.scanner.cd = 3; g.player.dashCharges = 0; }
      const c = mkCtx();
      try { G.HUD.draw(c, g, hud); G.HUD.draw(c, g, hud); } catch (x) { bad.push(`${ship} ${st}: ${x.stack.split('\n').slice(0, 2).join(' ')}`); continue; }
      grads += c.gradients;
      if (c.depth()) bad.push(`${ship} ${st}: save/restore`);
      for (const t of c.texts) if (t.x0 < -1 || t.x1 > hud.viewW + 1) bad.push(`${ship}: texto fuera "${t.s}"`);
      if (st === 'cd') {   // habilidades y contadores: sin pisarse (primera pasada)
        const L = c.texts.slice(0, c.texts.length / 2).filter((t) => t.x1 < G.HUD.statsWidth && t.y1 < G.HUD.statsBottom);
        for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (hits(L[i], L[j], 1)) bad.push(`${ship}: encimados "${L[i].s}" / "${L[j].s}"`);
      }
    }
    if (!G.HUD.abilityList(g).every((a) => G.Icons.has(a.icon))) bad.push(`${ship}: habilidad sin icono`);
  }
  report(`${w}×${h}: HUD de todas las naves (jugando, enfriamientos, fin y pausa)`, [...new Set(bad)]);
  check(`${w}×${h}: el HUD no crea gradientes en cada fotograma`, grads <= 1, `creados: ${grads}`);
}

// ---------- Botones ----------
console.log('--- Botones ---');
{
  const app = mkApp('media'), w = { x: 10, y: 10, w: 200, h: 40, label: 'PRUEBA' };
  const look = (o, hover) => { const c = mkCtx(), log = []; for (const k of ['fill', 'stroke', 'fillRect']) { const f = c[k]; c[k] = (...a) => { log.push(k + c.fillStyle + c.strokeStyle + c.lineWidth); f(...a); }; } G.UI.button(c, Object.assign({}, w, o), hover); return log.join(); };
  const s = [look({}), look({}, true), look({ selected: true }), look({ enabled: false }), look({ primary: true })];
  check('Reposo, encima, seleccionado, desactivado y principal se ven distintos', new Set(s).size === 5);
  cam.resize(1280, 720); app.setTab('upgrades'); app.sel.upgradeShip = 'lanza';
  const b = G.Screens.hangar.layout(app, app.ui()).find((x) => x.cost);
  check('Los botones con precio conservan su etiqueta completa', b && b.label === `MEJORAR · ${G.data.costText(b.cost)}`, b && b.label);
}

console.log(ok ? '\nTODO OK' : '\nHAY FALLOS');
process.exit(ok ? 0 : 1);
