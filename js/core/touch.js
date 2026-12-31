// Capa táctil (Android/móvil). Diseño en docs/ai/tactil.md.
// En PC no hace nada (active = false) hasta el primer toque (o ?touch en la URL para probar con el ratón).
// No acceder a window/location al cargar: las pruebas de Node cargan este archivo (solo en init()).
//
// Contrato con G.Input (js/core/input.js):
//   input.touchMove {x,y} analógico (≤1) del joystick izquierdo, o null  -> input.axis()
//   input.touchAim  {x,y} dirección unitaria del joystick derecho (se conserva al soltar)
//   input.setKey(code,on) · input.pulse(code) · input.setButton(b,on)
G.Touch = {
  active: false,
  mobile: false,                     // el puntero principal es un dedo (móvil/tableta); un portátil con pantalla táctil no cuenta
  cfg: {
    edgeIn: 0.9, edgeOut: 0.8,       // histéresis del borde (fracción del radio)
    dashRepeat: 0.28,                // s entre mini-impulsos mientras se mantiene en el borde
    dashTurn: 60,                    // grados de cambio de dirección que disparan otro impulso inmediato
    dragRow: 26,                     // px de arrastre por fila en las listas de los menús
    tapTime: 0.3, tapDist: 20,       // toque corto = Enter
    joyR: 84, knobR: 30,             // radio de los joysticks y de su pomo (× escala s)
    grab: 1.35,                      // se agarra tocando hasta a este múltiplo del radio
  },

  input: null, canvas: null, forceMouse: false,
  W: 0, H: 0, s: 1,
  ptrs: new Map(),                   // id -> { role, x, y, sx, sy, t0, btn }
  L: null, R: null,                  // estado de cada joystick: { id, cx, cy, dx, dy, edge }
  btns: [],                          // botones calculados cada frame
  held: new Set(),                   // teclas mantenidas por nosotros (misil)
  fireOn: false,
  dashLast: 0, dashAng: null, now: 0,

  init(input, canvas, app) {
    this.input = input; this.canvas = canvas; this.app = app;
    this.forceMouse = /[?&]touch\b/.test(location.search);
    this.mobile = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
    if (this.forceMouse || this.mobile) this.active = true;
    // Sin la barra del navegador: pantalla completa al primer toque (los navegadores exigen un gesto). Instalado como app ya viene así.
    window.addEventListener('pointerup', (e) => { if (e.pointerType === 'touch') this.goFull(); });
    const on = (t, f) => canvas.addEventListener(t, f, { passive: false });
    on('pointerdown', (e) => this.down(e));
    on('pointermove', (e) => this.move(e));
    on('pointerup', (e) => this.up(e));
    on('pointercancel', (e) => this.up(e));
  },

  goFull() {
    const el = document.documentElement;
    if (!this.mobile || document.fullscreenElement || !el.requestFullscreen) return;
    if (window.matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches) return;
    try {
      const p = el.requestFullscreen({ navigationUI: 'hide' });
      if (p && p.then) p.then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => { /* no permitido: se sigue igual */ });
    } catch (_) { /* nada */ }
  },

  // Textos del guion que citan teclas, dichos para el control táctil.
  words: [
    [/Mueve la nave con W, A, S y D\. Apuntas con el ratón/, 'Mueve la nave con el joystick izquierdo. Apuntas con el derecho'],
    [/use clic izquierdo para disparar/, 'use el joystick derecho para disparar'],
    [/Utiliza SHIFT para/, 'Empuja el joystick izquierdo hasta el borde para'],
    [/R activa su ataque/, 'El botón VANT activa su ataque'],
    [/al cursor/, 'a donde apuntes'],
    [/con R\)/, 'con VANT)'],
    [/\(C\)/, '(botón ASIL)'],
    [/\(F\)/g, '(SCAN)'],
    [/con F\b/g, 'con SCAN'],
  ],
  text(t) {
    if (!this.active || typeof t !== 'string') return t;
    for (const [a, b] of this.words) t = t.replace(a, b);
    return t;
  },

  // ¿Hay que gestionar el toque? (solo en misión jugando o en pantalla de fin)
  handling() {
    const a = this.app;
    return !!a && a.screen === 'mission' && a.game && ['playing', 'dead', 'won', 'failed'].includes(a.game.state);
  },
  over() { const g = this.app.game; return g.state === 'dead' || g.state === 'won' || g.state === 'failed'; },

  // Centro fijo de cada joystick (izquierdo = movimiento).
  home(left) {
    const s = this.s, R = this.cfg.joyR * s, m = 22 * s + R;
    return { x: left ? m : this.W - m, y: this.H - 14 * s - R };
  },

  pos(e) { const r = this.canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; },

  down(e) {
    if (e.pointerType === 'mouse' && !this.forceMouse) return;
    this.active = true;
    if (!this.handling()) {                 // menús: el navegador sintetiza el ratón; aquí solo se mira si arrastra (listas)
      this.ptrs.set(e.pointerId, { id: e.pointerId, role: 'menu', y: this.pos(e).y });
      return;
    }
    e.preventDefault();
    try { this.canvas.setPointerCapture(e.pointerId); } catch (_) { /* nada */ }
    const p = this.pos(e);
    const P = { id: e.pointerId, role: 'tap', x: p.x, y: p.y, sx: p.x, sy: p.y, t0: this.now };
    this.ptrs.set(e.pointerId, P);
    const b = this.btnAt(p.x, p.y);
    if (b) { P.role = 'btn'; P.btn = b; this.pressBtn(b); return; }
    if (this.over()) return;                // fin de partida: cualquier toque = Enter (al soltar)
    // Joysticks fijos (como Shadow Fight): se agarran tocando cerca de su base.
    const hl = this.home(true), hr = this.home(false), R = this.cfg.joyR * this.s * this.cfg.grab;
    if (!this.L && Math.hypot(p.x - hl.x, p.y - hl.y) <= R) { P.role = 'move'; this.L = { id: e.pointerId, cx: hl.x, cy: hl.y, dx: 0, dy: 0, edge: false }; }
    else if (!this.R && Math.hypot(p.x - hr.x, p.y - hr.y) <= R) { P.role = 'aim'; this.R = { id: e.pointerId, cx: hr.x, cy: hr.y, dx: 0, dy: 0, edge: false }; }
  },

  move(e) {
    const P = this.ptrs.get(e.pointerId);
    if (!P) return;
    const p = this.pos(e);
    if (P.role === 'menu') {                // arrastrar = rueda: una fila cada `dragRow` px (los menús avanzan 2 filas por unidad)
      const n = Math.trunc((P.y - p.y) / this.cfg.dragRow);
      if (n) { this.input.wheel += n / 2; P.y -= n * this.cfg.dragRow; }
      return;
    }
    e.preventDefault();
    P.x = p.x; P.y = p.y;
  },

  up(e) {
    const P = this.ptrs.get(e.pointerId);
    if (!P) return;
    this.ptrs.delete(e.pointerId);
    const inp = this.input;
    if (P.role === 'move') { this.L = null; inp.touchMove = null; this.dashAng = null; }
    else if (P.role === 'aim') { this.R = null; this.stopFire(); }
    else if (P.role === 'btn') P.btn.down = false;
    // Toque corto fuera de los joysticks y botones = Enter (pasa el diálogo).
    if (P.role === 'tap' && this.handling()) {
      const short = this.now - P.t0 < this.cfg.tapTime && Math.hypot(P.x - P.sx, P.y - P.sy) < this.cfg.tapDist;
      if (this.over() || short) inp.pulse('Enter');
    }
  },

  stopFire() {
    this.fireOn = false;
    this.input.setButton(0, false);
    for (const c of this.held) this.input.setKey(c, false);
    this.held.clear();
  },

  clear() {
    const inp = this.input;
    if (!inp) return;
    inp.touchMove = null; this.L = null; this.R = null; this.dashAng = null;
    if (this.fireOn || this.held.size) this.stopFire();
    this.ptrs.clear();
  },

  // ---- Botones ----
  layout() {
    const g = this.app.game, ship = g.player, sys = (ship && ship.sys) || {}, s = this.s, W = this.W, H = this.H, K = G.Keys;
    const B = [];
    const add = (id, label, x, y, r, fn, extra) => B.push(Object.assign({ id, label, x, y, r: r * s, fn, down: false, cd: 0, on: false }, extra));
    if (this.over()) {
      add('exit', 'Salir', W / 2, H - 50 * s, 38, () => this.input.pulse('Escape'));
      return B;
    }
    // Arriba a la derecha: el radar (tocarlo abre el mapa grande) y la pausa a su izquierda.
    const k = G.HUD.k || 1, mr = G.Minimap.R * k, mm = G.Minimap.margin * k;
    add('map', g.bigMap ? 'CERRAR' : '', W - mm - mr, mm + mr, mr / s, () => this.input.pulse(K.code('map')), { ghost: !g.bigMap });
    add('pause', 'II', W - mm - 2 * mr - 32 * s, mm + 20 * s, 20, () => this.input.pulse('Escape'));
    if (g.bigMap) return B;
    // Botones en arco alrededor del joystick derecho, de arriba a la izquierda. Un dedo que ya empuja el joystick no los pulsa.
    const hr = this.home(false), arc = (this.cfg.joyR + 44) * s;
    let ang = -58;
    const put = (id, label, code, secs, extra) => {
      const a = ang * Math.PI / 180; ang -= 30;
      add(id, label, hr.x + Math.cos(a) * arc, hr.y + Math.sin(a) * arc, 27, () => this.input.pulse(code), Object.assign({ cd: Math.ceil(Math.max(0, secs || 0)) }, extra));
    };
    put('scan', 'SCAN', K.code('scan'), g.scanner && g.scanner.cd);
    if (ship && ship.drones) put('drones', 'VANT', K.code('drones'), 0, { on: ship.drones.auto, sub: `${ship.drones.count}/${ship.drones.max}` });
    if (sys.teleport) put('teleport', 'SALTO', K.code('teleport'), ship.cd.teleport);
    if (sys.activeShield) put('shield', 'ESCUDO', K.code('shield'), ship.cd.shield);
    if (sys.ram || sys.nova || sys.tesla || sys.vortex) put('special', sys.ram ? 'BALA' : sys.nova ? 'NOVA' : sys.tesla ? 'TESLA' : 'POZO', K.code('shield'), ship.cd.special);
    if (g.asil && g.asil.unlocked) put('asil', 'ASIL', K.code('asil'), g.asil.present ? 0 : g.asil.cd, { on: g.asil.present, sub: g.asil.present && isFinite(g.asil.t) ? `${Math.ceil(g.asil.t)} s` : '' });
    return B;
  },
  // Hueco horizontal libre (px CSS) entre los controles en los `h` px de abajo: ahí va el cuadro de diálogo.
  band(h) {
    const s = this.s, R = this.cfg.joyR * s, top = this.H - h;
    let x1 = this.home(false).x - R;
    for (const b of this.btns) if (b.y + b.r > top) x1 = Math.min(x1, b.x - b.r);
    return { x0: this.home(true).x + R + 10 * s, x1: x1 - 10 * s };
  },
  btnAt(x, y) {
    this.layoutNow();
    for (const b of this.btns) if (Math.hypot(x - b.x, y - b.y) <= b.r + 6) return b;
    return null;
  },
  layoutNow() { if (this.app && this.app.game && this.app.game.player) this.btns = this.layout(); },
  pressBtn(b) { b.down = true; b.fn(); },

  // ---- Lógica por paso ----
  update(dt, app) {
    this.app = app; this.now += dt;
    const inp = this.input;
    if (!inp || !this.active) return;
    this.W = app.camera ? app.camera.viewW : this.canvas.clientWidth;
    this.H = app.camera ? app.camera.viewH : this.canvas.clientHeight;
    this.s = Math.max(0.8, Math.min(1.6, Math.min(this.W, this.H) / 420));
    if (!this.handling() || this.over()) {
      if (this.L || this.R || inp.touchMove || this.fireOn) { inp.touchMove = null; this.L = null; this.R = null; this.stopFire(); }
      if (app.screen === 'mission' && app.game && app.game.player) this.btns = this.layout(); else this.btns = [];
      return;
    }
    const game = app.game, ship = game.player;
    if (!inp.touchAim && ship) inp.touchAim = { x: Math.cos(ship.angle || 0), y: Math.sin(ship.angle || 0) };
    this.btns = this.layout();
    const c = this.cfg, R = c.joyR * this.s;

    // Joystick izquierdo: movimiento + dash en el borde
    if (this.L) {
      const P = this.ptrs.get(this.L.id);
      let dx = P.x - this.L.cx, dy = P.y - this.L.cy, d = Math.hypot(dx, dy);
      if (d > R) { const k = R / d; dx *= k; dy *= k; d = R; }
      this.L.dx = dx; this.L.dy = dy;
      const f = d / R;
      inp.touchMove = f < 0.08 ? { x: 0, y: 0 } : { x: dx / R, y: dy / R };
      const was = this.L.edge;
      this.L.edge = f >= c.edgeIn || (was && f >= c.edgeOut);
      if (this.L.edge && f > 0.01) {
        const ang = Math.atan2(dy, dx);
        let fire = false;
        if (!was) fire = true;
        else {
          if (this.now - this.dashLast >= c.dashRepeat) fire = true;
          if (this.dashAng !== null) {
            let da = Math.abs(ang - this.dashAng); if (da > Math.PI) da = 2 * Math.PI - da;
            if (da > c.dashTurn * Math.PI / 180) fire = true;
          }
        }
        if (fire) { inp.pulse(G.Keys.code('boost')); this.dashLast = this.now; this.dashAng = ang; }
      } else if (!this.L.edge) this.dashAng = null;
    }

    // Joystick derecho: apuntar + disparar; borde = misiles
    if (this.R) {
      const P = this.ptrs.get(this.R.id);
      let dx = P.x - this.R.cx, dy = P.y - this.R.cy, d = Math.hypot(dx, dy);
      if (d > R) { const k = R / d; dx *= k; dy *= k; d = R; }
      this.R.dx = dx; this.R.dy = dy;
      if (d > 6 * this.s) inp.touchAim = { x: dx / d, y: dy / d };
      if (!this.fireOn) { this.fireOn = true; inp.setButton(0, true); }
      const f = d / R, was = this.R.edge;
      this.R.edge = f >= c.edgeIn || (was && f >= c.edgeOut);
      const mk = G.Keys.code('missile');
      if (this.R.edge !== was || (this.R.edge && !this.held.has(mk))) {
        inp.setKey(mk, this.R.edge);
        if (this.R.edge) this.held.add(mk); else this.held.delete(mk);
      }
    }
  },

  // ---- Dibujo ----
  draw(ctx, app, camera) {
    if (!this.active || app.screen !== 'mission' || app.game.state === 'paused') return;
    const s = this.s, R = this.cfg.joyR * s, W = camera.viewW, H = camera.viewH, g = app.game;
    ctx.save();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const ring = (x, y, r, a, lw, col) => { ctx.globalAlpha = a; ctx.strokeStyle = col || '#9fe8ff'; ctx.lineWidth = lw; ctx.beginPath(); ctx.arc(x, y, r, 0, 6.2832); ctx.stroke(); };
    if (!this.over() && !g.bigMap) {
      const items = G.HUD.abilityList(g);
      for (const left of [true, false]) {
        const h = this.home(left), J = (left ? this.L : this.R) || { cx: h.x, cy: h.y, dx: 0, dy: 0, edge: false };
        ctx.globalAlpha = 0.12; ctx.fillStyle = '#9fe8ff'; ctx.beginPath(); ctx.arc(J.cx, J.cy, R, 0, 6.2832); ctx.fill();
        ring(J.cx, J.cy, R, J.edge ? 0.9 : 0.4, J.edge ? 5 : 2, J.edge ? '#ffd166' : '#9fe8ff');
        ctx.globalAlpha = 0.5; ctx.fillStyle = '#9fe8ff';
        ctx.beginPath(); ctx.arc(J.cx + J.dx, J.cy + J.dy, this.cfg.knobR * s, 0, 6.2832); ctx.fill();
        // Lo que se dispara al empujar hasta el borde (impulsos o misiles), con sus cargas o segundos.
        const it = items.find((q) => (left ? /^(IMPULSO|BOOST)/ : /^(MISIL|RAYO)/).test(q.label));
        if (it) {
          ctx.globalAlpha = it.blocked || it.frac < 1 ? 0.45 : 0.9; ctx.fillStyle = it.blocked ? '#ff8a8a' : '#e8f6ff';
          ctx.font = `bold ${Math.round(11 * s)}px sans-serif`;
          ctx.fillText(it.label + (it.secs ? ` · ${it.secs} s` : ''), J.cx, J.cy + R * 0.72);
        }
      }
    }
    ctx.font = `bold ${Math.round(11 * s)}px sans-serif`;
    for (const b of this.btns) {
      if (b.ghost) continue;   // el radar ya lo dibuja el HUD
      ctx.globalAlpha = b.cd ? 0.25 : b.down ? 0.9 : 0.55;
      ctx.fillStyle = b.on ? '#1f7a5a' : '#0b1626';
      ctx.beginPath(); ctx.arc(b.x, b.y, b.r, 0, 6.2832); ctx.fill();
      ring(b.x, b.y, b.r, b.cd ? 0.3 : 0.8, 2, b.on ? '#8fffe0' : '#9fe8ff');
      ctx.globalAlpha = b.cd ? 0.4 : 1; ctx.fillStyle = '#e8f6ff';
      const sub = b.cd ? `${b.cd} s` : b.sub;
      ctx.fillText(b.label, b.x, b.y - (sub ? 6 * s : 0));
      if (sub) ctx.fillText(sub, b.x, b.y + 8 * s);
    }
    if (this.over() && g.deadT > 1) {
      ctx.globalAlpha = 0.5 + 0.4 * Math.sin(this.now * 4); ctx.fillStyle = '#fff';
      ctx.font = `bold ${Math.round(16 * s)}px sans-serif`;
      ctx.fillText(g.state === 'won' ? 'Toca para continuar' : 'Toca para reintentar', W / 2, H * 0.64);
    }
    ctx.restore();
  },
};
