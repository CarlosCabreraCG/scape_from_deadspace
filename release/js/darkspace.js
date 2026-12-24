// Escape from Darkspace — versión final generada por tools/build.js. No editar: se regenera.

// ---- js/core/utils.js ----
// Utilidades generales. Namespace global G.
window.G = window.G || {};

G.dev = false;
G.devUnlimited = false;

G.util = {
  clamp(v, min, max) { return v < min ? min : v > max ? max : v; },
  lerp(a, b, t) { return a + (b - a) * t; },
  rand(min, max) { return min + Math.random() * (max - min); },
  randInt(min, max) { return Math.floor(min + Math.random() * (max - min + 1)); },

  // Hash entero determinista de 2 coordenadas + semilla -> entero sin signo de 32 bits.
  hash2(x, y, seed) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 982451653)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return h >>> 0;
  },

  DEG: Math.PI / 180,

  // Diferencia angular más corta de a hacia b, en (-PI, PI].
  angleDiff(a, b) {
    const TAU = Math.PI * 2;
    return ((((b - a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
  },

  // Gira `current` hacia `target` como máximo `maxStep` radianes.
  turnTowards(current, target, maxStep) {
    const d = G.util.angleDiff(current, target);
    return current + (d > maxStep ? maxStep : d < -maxStep ? -maxStep : d);
  },

  // ¿El segmento (x0,y0)-(x1,y1) toca el círculo (cx,cy,r)? Evita que proyectiles rápidos atraviesen objetivos.
  segCircle(x0, y0, x1, y1, cx, cy, r) {
    const dx = x1 - x0, dy = y1 - y0;
    const l2 = dx * dx + dy * dy;
    let t = l2 > 0 ? ((cx - x0) * dx + (cy - y0) * dy) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = x0 + dx * t - cx, py = y0 + dy * t - cy;
    return px * px + py * py <= r * r;
  },

  // Generador pseudoaleatorio con semilla (mulberry32). Devuelve una función () -> [0,1).
  rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  },
};

// Vectores 2D como funciones sobre números sueltos (evita crear objetos en bucles calientes).
G.vec = {
  len(x, y) { return Math.sqrt(x * x + y * y); },
  dist(ax, ay, bx, by) { const dx = bx - ax, dy = by - ay; return Math.sqrt(dx * dx + dy * dy); },
  angle(ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); },
  // Normaliza (x,y); devuelve {x,y}. Si la longitud es 0 devuelve {0,0}.
  norm(x, y) {
    const l = Math.sqrt(x * x + y * y);
    return l > 0 ? { x: x / l, y: y / l } : { x: 0, y: 0 };
  },
};

;

// ---- js/core/pool.js ----
// Pool genérico de objetos reutilizables (proyectiles, partículas...).
// Recorre `active` de atrás hacia delante y usa releaseAt(i) para liberar sin romper la iteración.
G.Pool = class {
  constructor(create) {
    this.create = create;
    this.active = [];
    this.free = [];
  }

  obtain() {
    const o = this.free.pop() || this.create();
    this.active.push(o);
    return o;
  }

  // Quita el elemento i intercambiándolo con el último (O(1)).
  releaseAt(i) {
    const a = this.active;
    const o = a[i];
    const last = a.pop();
    if (o !== last) a[i] = last;
    this.free.push(o);
  }

  clear() {
    while (this.active.length) this.free.push(this.active.pop());
  }

  get count() { return this.active.length; }
};

;

// ---- js/core/spatialgrid.js ----
// Rejilla espacial uniforme para acelerar colisiones. Se vacía y se rellena cada paso lógico.
// Los objetos deben tener x, y, radius.
G.SpatialGrid = class {
  constructor(cell = 256) {
    this.cell = cell;
    this.cells = new Map();
    this.used = [];
    this.stamp = 0;
  }

  _key(cx, cy) { return (cx + 32768) * 65536 + (cy + 32768); }

  clear() {
    for (const a of this.used) a.length = 0;
    this.used.length = 0;
    // Evita que el mapa crezca sin límite si el jugador viaja muy lejos.
    if (this.cells.size > 4000) this.cells.clear();
  }

  insert(o) {
    const c = this.cell, r = o.radius;
    const x0 = Math.floor((o.x - r) / c), x1 = Math.floor((o.x + r) / c);
    const y0 = Math.floor((o.y - r) / c), y1 = Math.floor((o.y + r) / c);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const k = this._key(cx, cy);
        let a = this.cells.get(k);
        if (!a) { a = []; this.cells.set(k, a); }
        if (a.length === 0) this.used.push(a);
        a.push(o);
      }
    }
  }

  // Devuelve (en `out`) los objetos de las celdas que toca el círculo (x,y,r), sin duplicados.
  // Es una fase amplia: hay que comprobar la distancia real después.
  query(x, y, r, out) {
    out.length = 0;
    const s = ++this.stamp, c = this.cell;
    const x0 = Math.floor((x - r) / c), x1 = Math.floor((x + r) / c);
    const y0 = Math.floor((y - r) / c), y1 = Math.floor((y + r) / c);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const a = this.cells.get(this._key(cx, cy));
        if (!a) continue;
        for (let i = 0; i < a.length; i++) {
          const o = a[i];
          if (o._qs !== s) { o._qs = s; out.push(o); }
        }
      }
    }
    return out;
  }
};

;

// ---- js/core/keys.js ----
// Teclas reasignables (Opciones > Controles). Sin DOM: lo cargan también las pruebas.
// El código del juego pide el código de tecla con G.Keys.code('accion') en vez de escribir 'KeyF' a mano.
// Esc, Enter, Tab (mapa) y las teclas de pruebas (?dev) son fijas.
G.Keys = {
  // [id, etiqueta, tecla por defecto]
  actions: [
    ['up', 'Mover arriba', 'KeyW'],
    ['down', 'Mover abajo', 'KeyS'],
    ['left', 'Mover izquierda', 'KeyA'],
    ['right', 'Mover derecha', 'KeyD'],
    ['missile', 'Misiles', 'Space'],
    ['boost', 'Boost', 'ShiftLeft'],
    ['teleport', 'Salto (teletransporte)', 'KeyE'],
    ['shield', 'Escudo activo / especial', 'KeyQ'],
    ['drones', 'Vants automáticos', 'KeyR'],
    ['scan', 'Escanear', 'KeyF'],
    ['asil', 'Asil', 'KeyC'],
    ['map', 'Mapa grande', 'KeyM'],
    ['hint', 'Ocultar ayuda', 'KeyH'],
  ],
  reserved: new Set(['Escape', 'Enter', 'Tab', 'F3', 'F4', 'F8', 'F9']),
  map: {},   // sobrescrituras { accion: código }; lo no listado usa la tecla por defecto

  def(id) { const a = this.actions.find((x) => x[0] === id); return a ? a[2] : null; },
  code(id) { return this.map[id] || this.def(id); },

  // Carga lo guardado descartando acciones desconocidas, teclas reservadas y duplicados.
  load(saved) {
    this.map = {};
    if (!saved || typeof saved !== 'object') return;
    const used = new Set();
    for (const [id, , d] of this.actions) {
      const c = saved[id];
      const code = typeof c === 'string' && c && !this.reserved.has(c) ? c : d;
      if (used.has(code)) continue;      // duplicado: se conserva el primero
      used.add(code);
      if (code !== d) this.map[id] = code;
    }
  },

  // Asigna una tecla; si otra acción la usaba, se intercambian. Devuelve false si la tecla es reservada.
  set(id, code) {
    if (this.reserved.has(code) || !this.def(id)) return false;
    const old = this.code(id);
    for (const [other] of this.actions) {
      if (other !== id && this.code(other) === code) this.map[other] = old;
    }
    this.map[id] = code;
    this.prune();
    return true;
  },

  prune() { for (const [id, , d] of this.actions) if (this.map[id] === d) delete this.map[id]; },
  reset() { this.map = {}; },
  // Copia a guardar en las opciones.
  save() { return Object.assign({}, this.map); },

  // Nombre legible de un código de tecla.
  label(code) {
    if (/^Key[A-Z]$/.test(code)) return code.slice(3);
    if (/^Digit\d$/.test(code)) return code.slice(5);
    if (/^Numpad/.test(code)) return 'Núm ' + code.slice(6);
    const n = { Space: 'Espacio', ShiftLeft: 'Shift izq.', ShiftRight: 'Shift der.', ControlLeft: 'Ctrl izq.', ControlRight: 'Ctrl der.',
      AltLeft: 'Alt izq.', AltRight: 'Alt der.', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→',
      Backquote: '`', Minus: '-', Equal: '=', Comma: ',', Period: '.', Slash: '/', Semicolon: ';', Quote: "'",
      BracketLeft: '[', BracketRight: ']', Backslash: '\\', Backspace: 'Retroceso', CapsLock: 'Bloq Mayús' };
    return n[code] || code;
  },
};

;

// ---- js/core/input.js ----
// Entrada de teclado y ratón.
// Teclas por e.code (independiente de la distribución del teclado): 'KeyW', 'Space', 'ShiftLeft', 'F3'...
// down(code)     -> mantenida
// pressed(code)  -> pulsada desde el último paso lógico
// released(code) -> soltada desde el último paso lógico
// Los flancos (pressed/released) se limpian en endStep(), que el bucle llama tras CADA paso de lógica.
G.Input = class {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.keysPressed = new Set();
    this.keysReleased = new Set();

    // Ratón en coordenadas CSS de pantalla.
    this.mouse = { x: 0, y: 0, worldX: 0, worldY: 0, inside: false };
    this.buttons = [false, false, false];          // 0 izq, 1 central, 2 der
    this.buttonsPressed = [false, false, false];
    this.buttonsReleased = [false, false, false];
    this.wheel = 0;

    // Entrada táctil (la rellena G.Touch; en PC se queda siempre en null y no cambia nada).
    this.touchMove = null;   // { x, y } analógico del joystick izquierdo (longitud 0–1)
    this.touchAim = null;    // { x, y } dirección unitaria del joystick derecho (se conserva al soltarlo)

    // Teclas cuyo comportamiento por defecto bloqueamos (scroll, foco, menú del navegador).
    this.blocked = new Set(['Space', 'Tab', 'F3', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
    this.capture = null;   // si es una función, recibe la siguiente tecla pulsada (reasignar controles) y el juego no la ve

    window.addEventListener('keydown', (e) => {
      if (this.blocked.has(e.code)) e.preventDefault();
      if (e.repeat) return;
      if (this.capture) { e.preventDefault(); const f = this.capture; this.capture = null; f(e.code); return; }
      if (!this.keys.has(e.code)) this.keysPressed.add(e.code);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      if (this.blocked.has(e.code)) e.preventDefault();
      this.keys.delete(e.code);
      this.keysReleased.add(e.code);
    });

    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - r.left;
      this.mouse.y = e.clientY - r.top;
      this.mouse.inside = true;
    });
    canvas.addEventListener('mouseleave', () => { this.mouse.inside = false; });
    canvas.addEventListener('mousedown', (e) => {
      if (e.button > 2) return;
      e.preventDefault();
      canvas.focus();
      if (!this.buttons[e.button]) this.buttonsPressed[e.button] = true;
      this.buttons[e.button] = true;
    });
    // mouseup en window para no perder la suelta si el cursor sale del canvas.
    window.addEventListener('mouseup', (e) => {
      if (e.button > 2) return;
      this.buttons[e.button] = false;
      this.buttonsReleased[e.button] = true;
    });
    // Sin menú contextual del navegador sobre el juego.
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); this.wheel += Math.sign(e.deltaY); }, { passive: false });

    // Al perder el foco se sueltan todas las teclas (evita naves que siguen avanzando solas).
    window.addEventListener('blur', () => this.releaseAll());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.releaseAll(); });
  }

  down(code) { return this.keys.has(code); }
  pressed(code) { return this.keysPressed.has(code); }
  released(code) { return this.keysReleased.has(code); }
  mouseDown(b) { return this.buttons[b]; }
  mousePressed(b) { return this.buttonsPressed[b]; }
  mouseReleased(b) { return this.buttonsReleased[b]; }

  // ---- API para la capa táctil (G.Touch): simula teclas y el botón izquierdo del ratón ----
  setKey(code, on) {
    if (on) { if (!this.keys.has(code)) { this.keysPressed.add(code); this.keys.add(code); } }
    else if (this.keys.delete(code)) this.keysReleased.add(code);
  }
  pulse(code) { this.keysPressed.add(code); }                      // pulsación de un solo paso
  setButton(b, on) {
    if (on && !this.buttons[b]) this.buttonsPressed[b] = true;
    if (!on && this.buttons[b]) this.buttonsReleased[b] = true;
    this.buttons[b] = on;
  }

  // Dirección WASD sin normalizar: x,y en {-1,0,1}. W = arriba (y negativa), D = derecha.
  // Con el joystick táctil activo devuelve su vector analógico (longitud ≤ 1).
  axis() {
    if (this.touchMove) return this.touchMove;
    const K = G.Keys;
    return {
      x: (this.down(K.code('right')) ? 1 : 0) - (this.down(K.code('left')) ? 1 : 0),
      y: (this.down(K.code('down')) ? 1 : 0) - (this.down(K.code('up')) ? 1 : 0),
    };
  }

  // Recalcula la posición del ratón en el mundo con la cámara actual.
  // En táctil, el "cursor" es un punto delante de la nave en la dirección del joystick derecho (`player` = la nave).
  updateWorldMouse(camera, player) {
    if (this.touchAim && player) {
      this.mouse.worldX = player.x + this.touchAim.x * 520;
      this.mouse.worldY = player.y + this.touchAim.y * 520;
      return;
    }
    const p = camera.screenToWorld(this.mouse.x, this.mouse.y);
    this.mouse.worldX = p.x;
    this.mouse.worldY = p.y;
  }

  releaseAll() {
    for (const k of this.keys) this.keysReleased.add(k);
    this.keys.clear();
    for (let i = 0; i < 3; i++) {
      if (this.buttons[i]) this.buttonsReleased[i] = true;
      this.buttons[i] = false;
    }
  }

  endStep() {
    this.keysPressed.clear();
    this.keysReleased.clear();
    this.buttonsPressed.fill(false);
    this.buttonsReleased.fill(false);
    this.wheel = 0;
  }
};

;

// ---- js/core/touch.js ----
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
    [/use click derecho para disparar/, 'use el joystick derecho para disparar'],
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

;

// ---- js/core/camera.js ----
// Cámara 2D: sigue a un objetivo con suavizado y adelanto hacia el cursor.
// Guarda la posición anterior para interpolar el render entre pasos lógicos.
G.Camera = class {
  constructor() {
    this.x = 0; this.y = 0;          // posición lógica (centro de la vista, en mundo)
    this.prevX = 0; this.prevY = 0;  // posición en el paso anterior
    this.rx = 0; this.ry = 0;        // posición interpolada para el render
    this.zoom = 1;
    this.viewW = 0; this.viewH = 0;  // tamaño de la pantalla en px CSS

    this.followLerp = 0.12;          // suavizado por paso (60 Hz)
    this.lookAhead = 80;             // adelanto máximo hacia el cursor (px de mundo)
    this.baseWorldWidth = 1600;      // ancho de mundo visible aproximado

    this.trauma = 0;                 // sacudida (0..1), decae sola
    this.shakeX = 0; this.shakeY = 0;
  }

  resize(w, h) {
    this.viewW = w;
    this.viewH = h;
    // Se ven ~1600 px de mundo a lo ancho; limitado para ventanas muy estrechas o muy anchas.
    // En pantallas pequeñas (móvil en horizontal) se ve más mundo: todo se dibuja menos grande.
    const small = Math.min(w, h) < 520;
    this.zoom = small ? G.util.clamp(w / (this.baseWorldWidth * 1.35), 0.3, 2) : G.util.clamp(w / this.baseWorldWidth, 0.5, 2);
  }

  // Coloca la cámara de golpe (sin suavizado ni interpolación).
  snapTo(x, y) {
    this.x = this.prevX = this.rx = x;
    this.y = this.prevY = this.ry = y;
  }

  // Un paso lógico: sigue a (tx,ty) con adelanto hacia (aimX,aimY) si se da.
  update(dt, tx, ty, aimX, aimY) {
    this.prevX = this.x;
    this.prevY = this.y;

    let gx = tx, gy = ty;
    if (aimX !== undefined) {
      const dx = aimX - tx, dy = aimY - ty;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > 0) {
        const a = Math.min(this.lookAhead, d * 0.25);
        gx += (dx / d) * a;
        gy += (dy / d) * a;
      }
    }
    this.x += (gx - this.x) * this.followLerp;
    this.y += (gy - this.y) * this.followLerp;

    // Sacudida
    this.trauma = Math.max(0, this.trauma - dt * 1.5);
    const s = this.trauma * this.trauma * 14;
    this.shakeX = (Math.random() * 2 - 1) * s;
    this.shakeY = (Math.random() * 2 - 1) * s;
  }

  shake(amount) { this.trauma = Math.min(1, this.trauma + amount); }

  // Calcula la posición de render interpolada (alpha en [0,1]).
  interpolate(alpha) {
    this.rx = G.util.lerp(this.prevX, this.x, alpha) + this.shakeX;
    this.ry = G.util.lerp(this.prevY, this.y, alpha) + this.shakeY;
  }

  // Aplica la transformación de mundo al contexto (que ya está en px CSS).
  apply(ctx) {
    ctx.translate(this.viewW / 2, this.viewH / 2);
    ctx.scale(this.zoom, this.zoom);
    ctx.translate(-this.rx, -this.ry);
  }

  worldToScreen(wx, wy) {
    return { x: (wx - this.rx) * this.zoom + this.viewW / 2, y: (wy - this.ry) * this.zoom + this.viewH / 2 };
  }
  screenToWorld(sx, sy) {
    return { x: (sx - this.viewW / 2) / this.zoom + this.x, y: (sy - this.viewH / 2) / this.zoom + this.y };
  }

  // Rectángulo de mundo visible (con margen opcional), útil para descartar dibujado.
  visibleRect(margin = 0) {
    const hw = this.viewW / 2 / this.zoom + margin, hh = this.viewH / 2 / this.zoom + margin;
    return { x0: this.rx - hw, y0: this.ry - hh, x1: this.rx + hw, y1: this.ry + hh };
  }
};

;

// ---- js/core/loop.js ----
// Bucle de juego: lógica a paso fijo (1/60 s) con acumulador y render interpolado.
// update(dt) se llama 0..N veces por frame; render(alpha) una vez por frame.
G.Loop = class {
  constructor(update, render, onStepEnd) {
    this.update = update;
    this.render = render;
    this.onStepEnd = onStepEnd;  // se llama tras cada paso lógico (p. ej. input.endStep)
    this.step = 1 / 60;
    this.maxFrame = 0.1;         // dt máximo por frame (evita la "espiral de la muerte")
    this.acc = 0;
    this.last = 0;
    this.running = false;
    this.time = 0;               // tiempo lógico acumulado (s)

    // Estadísticas
    this.fps = 0;
    this.ups = 0;
    this._frames = 0;
    this._updates = 0;
    this._statT = 0;

    this._frame = this._frame.bind(this);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this._frame);
  }

  stop() { this.running = false; }

  _frame(now) {
    if (!this.running) return;
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (dt > this.maxFrame) dt = this.maxFrame;
    if (dt < 0) dt = 0;

    this.acc += dt;
    while (this.acc >= this.step) {
      this.update(this.step);
      if (this.onStepEnd) this.onStepEnd();
      this.time += this.step;
      this.acc -= this.step;
      this._updates++;
    }

    this.render(this.acc / this.step);
    this._frames++;

    this._statT += dt;
    if (this._statT >= 0.5) {
      this.fps = Math.round(this._frames / this._statT);
      this.ups = Math.round(this._updates / this._statT);
      this._frames = this._updates = 0;
      this._statT = 0;
    }

    requestAnimationFrame(this._frame);
  }
};

;

// ---- js/core/save.js ----
// Guardado en localStorage (o en memoria si el navegador no lo permite).
// Un "storage" es cualquier objeto con getItem/setItem/removeItem (localStorage o memoryStorage()).
G.Save = {
  KEY: 'escapeFromDarkspace.save',
  VERSION: 1,

  // El modo desarrollador guarda aparte: probar mejoras no toca la partida real.
  key() { return G.devUnlimited ? this.KEY + '.dev' : this.KEY; },

  // Almacén en memoria: lo usan las pruebas y el navegador si localStorage no está disponible.
  memoryStorage() {
    const m = new Map();
    return {
      getItem: (k) => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => { m.set(k, String(v)); },
      removeItem: (k) => { m.delete(k); },
    };
  },

  // localStorage si se puede escribir en él; si no, null.
  browserStorage() {
    try {
      const s = window.localStorage, k = '__efd_test';
      s.setItem(k, '1');
      s.removeItem(k);
      return s;
    } catch (e) {
      return null;
    }
  },

  exists(storage) {
    try { return !!(storage.getItem(this.key()) || storage.getItem(this.KEY)); } catch (e) { return false; }
  },

  // Carga el guardado y rellena lo que falte con los valores de una partida nueva.
  // Un guardado corrupto se ignora (se empieza de cero).
  load(storage) {
    const base = G.data.newSave();
    let raw = null;
    try { raw = storage.getItem(this.key()); } catch (e) { /* sin acceso */ }
    if (!raw) return base;
    try {
      const d = JSON.parse(raw);
      if (!d || typeof d !== 'object' || Array.isArray(d)) return base;
      return this.merge(base, d);
    } catch (e) {
      return base;
    }
  },


  write(storage, data) {
    data.version = this.VERSION;
    try {
      storage.setItem(this.key(), JSON.stringify(data));
      return true;
    } catch (e) {
      return false;
    }
  },

  clear(storage) {
    try { storage.removeItem(this.key()); } catch (e) { /* nada */ }
  },

  // Mezcla recursiva: los valores guardados sustituyen a los de base si son del mismo tipo;
  // las claves que solo existen en el guardado (p. ej. mejoras por nave) se conservan.
  merge(base, d) {
    const isObj = (o) => o && typeof o === 'object' && !Array.isArray(o);
    if (d === undefined || d === null) return base;
    if (Array.isArray(base)) return Array.isArray(d) ? d.slice() : base;
    if (isObj(base)) {
      if (!isObj(d)) return base;
      const out = Object.assign({}, base);
      for (const k of Object.keys(d)) out[k] = k in base ? this.merge(base[k], d[k]) : d[k];
      return out;
    }
    return typeof d === typeof base ? d : base;
  },
};

;

// ---- js/core/audio.js ----
// Sonido sintetizado con WebAudio (DISENO.md 9, Fase 10): sin archivos de audio. Cada efecto es un par de osciladores
// y/o ruido filtrado con una envolvente corta. G.Audio.play(nombre, intervaloMínimo, volumen).
// Sin AudioContext (pruebas en Node) todo es no-op. El navegador solo deja sonar tras un gesto del usuario: main.js llama a
// G.Audio.resume() en el primer clic o tecla. El volumen general (0..1) es la opción `volume` del guardado.
G.Audio = {
  ctx: null,
  master: null,
  noiseBuf: null,
  volume: 0.6,
  _last: {},
  calls: 0,       // efectos que se han reproducido de verdad (para las pruebas)

  get available() { return typeof window !== 'undefined' && !!(window.AudioContext || window.webkitAudioContext); },

  init() {
    if (this.ctx || !this.available) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
      // 1 s de ruido blanco reutilizable
      const n = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, n, n);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { this.ctx = null; }
  },

  resume() {
    this.init();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master) this.master.gain.value = this.volume;
  },

  // Tono con envolvente (freq inicial → final), tipo de onda y volumen.
  tone(freq, freq2, dur, type, vol, delay = 0) {
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, freq2), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  },

  // Ráfaga de ruido filtrado (explosiones, impactos, misiles).
  noise(dur, vol, f1, f2, delay = 0) {
    const c = this.ctx, t = c.currentTime + delay;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf;
    f.type = 'lowpass';
    f.frequency.setValueAtTime(f1, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(40, f2), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  },

  // gap: segundos mínimos entre dos reproducciones del mismo efecto; v: multiplicador de volumen (0..1).
  play(name, gap = 0, v = 1) {
    if (!this.ctx || this.volume <= 0 || v <= 0.02) return;
    const now = this.ctx.currentTime;
    if (gap && this._last[name] !== undefined && now - this._last[name] < gap) return;
    this._last[name] = now;
    const fx = this.fx[name];
    if (!fx) return;
    this.calls++;
    fx(this, Math.min(1, v));
  },

  // Igual que play(), con el volumen atenuado según la distancia al jugador (alcance 1400 px).
  at(name, x, y, gap = 0) {
    if (!this.ctx) return;
    const g = G.game, p = g && g.player;
    this.play(name, gap, p ? Math.max(0, 1 - G.vec.dist(x, y, p.x, p.y) / 1400) : 1);
  },

  fx: {
    laser:     (a, v) => a.tone(900, 260, 0.09, 'square', 0.07 * v),
    enemyShot: (a, v) => a.tone(320, 140, 0.1, 'sawtooth', 0.05 * v),
    missile:   (a, v) => { a.noise(0.35, 0.12 * v, 2400, 300); a.tone(180, 90, 0.3, 'sawtooth', 0.05 * v); },
    boom:      (a, v) => { a.noise(0.35, 0.22 * v, 1800, 120); a.tone(110, 40, 0.3, 'sine', 0.16 * v); },
    bigBoom:   (a, v) => { a.noise(0.9, 0.35 * v, 1400, 60); a.tone(70, 28, 0.8, 'sine', 0.3 * v); },
    hit:       (a, v) => { a.noise(0.12, 0.2 * v, 900, 200); a.tone(140, 70, 0.12, 'square', 0.08 * v); },
    pickup:    (a, v) => { a.tone(660, 660, 0.07, 'triangle', 0.09 * v); a.tone(990, 990, 0.1, 'triangle', 0.09 * v, 0.07); },
    scan:      (a, v) => { a.tone(300, 1500, 0.5, 'sine', 0.1 * v); a.noise(0.5, 0.03 * v, 4000, 800); },
    alarm:     (a, v) => { a.tone(740, 740, 0.16, 'square', 0.09 * v); a.tone(520, 520, 0.16, 'square', 0.09 * v, 0.18); },
    chime:     (a, v) => { [523, 659, 784].forEach((f, i) => a.tone(f, f, 0.35, 'sine', 0.09 * v, i * 0.1)); },
    ui:        (a, v) => a.tone(620, 420, 0.05, 'square', 0.05 * v),
    win:       (a, v) => { [523, 659, 784, 1046].forEach((f, i) => a.tone(f, f, 0.3, 'triangle', 0.1 * v, i * 0.12)); },
    lose:      (a, v) => { [392, 311, 233].forEach((f, i) => a.tone(f, f * 0.9, 0.4, 'sawtooth', 0.08 * v, i * 0.2)); },
    teleport:  (a, v) => a.tone(1400, 200, 0.2, 'sine', 0.1 * v),
    boost:     (a, v) => a.noise(0.4, 0.12 * v, 600, 3000),
    shield:    (a, v) => a.tone(300, 600, 0.3, 'triangle', 0.1 * v),
  },
};

;

// ---- js/data/ships.js ----
// Naves del jugador (DISENO.md, sección 4). Solo datos, sin lógica.
// systems: sistemas especiales de cada nave (ver G.data.abilities y G.data.weapons).
//   missiles (guiados) · swarm (en grupo): las dos comparten cargas y se disparan a la vez · ray: true (rayo)
//   hive: true (vants: reposición en la mitad de tiempo y bonus de vida y daño, línea 'hive') · turret: { base, upgrade }
//   missiles: true · turret: true · boost: { duration } · teleport: true · activeShield: true
//   ram: true (modo bala) · nova: true (explosión) · tesla: true (escudo proyectado), las tres en la tecla de especial (G.data.abilities)
//   link: true (en vez de cañones, disparo que encadena enemigos: G.data.weapons.link) · vortex: true (especial) · deflect: probabilidad de repeler
//   un disparo enemigo (deflectPerShield: extra por nivel de Escudo)
//   turret: { perArsenal: n } suma n torretas por nivel de Arsenal · missileAmmo: munición propia · outline: silueta propia
//   missiles: true | { wave, ammo, perUp, volleyUp } (wave = ráfaga en onda sin guiado; volleyUp = hasta 3 misiles guiados por disparo según Arsenal)
//   dash: ... | { charges, boost } (boost = s de boost de velocidad al usarlo) · cannon (fuera de systems): { dmg, range } multiplicadores de los cañones
//   repairBot: true (los vants no son un sistema: toda nave tiene su slot, G.data.droneTypes) · dash: true | { charges } (mini-impulso con cargas, tecla de boost; `charges` sustituye las de abilities.dash)
G.data = G.data || {};

// Tienda (Fase 5):
//   price       : créditos para comprarla una vez desbloqueada
//   research    : puntos de investigación que también cuesta (researchBase: los del nivel 1 de sus mejoras)
//   unlock      : { mission: 'm01' } se desbloquea al completar esa misión · los planos que pida, en G.data.plans.ships
//                 (sin unlock = disponible desde el principio)
//   upgradeBase : coste del nivel 1 de cada mejora (ver G.data.upgrades.costMult)
G.data.ships = {
  vigia:     { name: 'Vigía',     hull: 100, shield: 0,   shieldRegen: 0,  resist: 0.00, maxSpeed: 280, accel: 500, turnRate: 540, cannons: 1, color: '#8fd3ff',
               systems: { dash: true }, price: 0, research: 0, upgradeBase: 100, researchBase: 4,
               desc: 'Nave de entrenamiento. Sencilla y barata de mejorar.' },
  lanza:     { name: 'Lanza',     hull: 110, shield: 30,  shieldRegen: 6,  resist: 0.05, maxSpeed: 290, accel: 520, turnRate: 540, cannons: 2, color: '#b4ff8f',
               systems: { missiles: { volleyUp: true }, dash: { charges: 6 } }, price: 1500, research: 10, unlock: { mission: 'm01' }, upgradeBase: 300, researchBase: 6,
               desc: 'Caza de línea con lanzamisiles autoguiados y mini-impulsos (uno más que la Vigía).' },
  cefiro:    { name: 'Céfiro',    hull: 85,  shield: 30,  shieldRegen: 8,  resist: 0.00, maxSpeed: 360, accel: 750, turnRate: 720, cannons: 2, color: '#ffe38f',
               systems: { dash: { charges: 6, boost: 1.2 }, swarm: { ammo: 6, perUp: 3 } }, cannon: { dmg: 1.3, range: 1.4 }, price: 2500, research: 25, unlock: { mission: 'm02' }, upgradeBase: 400, researchBase: 8,
               desc: 'La más rápida. Cada mini-impulso da un golpe de velocidad; ráfagas de misiles en grupo y cañones de mayor alcance y daño.' },
  centinela: { name: 'Centinela', hull: 170, shield: 60,  shieldRegen: 6,  resist: 0.15, maxSpeed: 230, accel: 380, turnRate: 360, cannons: 2, color: '#ffb08f',
               systems: { turret: true, missiles: true, dash: { charges: 4 } }, price: 3500, research: 45, unlock: { mission: 'm03' }, upgradeBase: 550, researchBase: 10,
               desc: 'Blindada y lenta. Dos cañones, misiles y una torreta automática que cubre los flancos.' },
  umbral:    { name: 'Umbral',    hull: 110, shield: 40,  shieldRegen: 8,  resist: 0.05, maxSpeed: 300, accel: 560, turnRate: 600, cannons: 2, color: '#c99bff',
               systems: { ray: true, teleport: true, boost: { duration: 1.5 }, dash: { charges: 4 } }, price: 4000, research: 60, unlock: { mission: 'm03' }, upgradeBase: 600, researchBase: 12,
               desc: 'Prototipo con salto corto y un rayo instantáneo de partículas Axion.' },
  colmena:   { name: 'Colmena',   hull: 140, shield: 50,  shieldRegen: 7,  resist: 0.10, maxSpeed: 260, accel: 460, turnRate: 450, cannons: 1, color: '#8fffe0',
               systems: { turret: { base: 2, upgrade: 1 }, hive: true, repairBot: true, dash: { charges: 4 } }, price: 5500, research: 80, upgradeBase: 800, researchBase: 14,
               desc: 'Nodriza: dos torretas, vants reforzados que se reponen el doble de rápido y bot de reparación.' },
  bastion:   { name: 'Bastión',   hull: 230, shield: 80,  shieldRegen: 8,  resist: 0.25, maxSpeed: 220, accel: 360, turnRate: 360, cannons: 3, color: '#ff8fa8',
               systems: { missiles: true, swarm: true, activeShield: true, repairBot: true, dash: { charges: 3 } }, price: 7500, research: 110, unlock: { mission: 'm04' }, upgradeBase: 1000, researchBase: 16,
               desc: 'Fortaleza volante con escudo activable, misiles guiados y en grupo.' },
  aurora:    { name: 'Aurora',    hull: 180, shield: 100, shieldRegen: 12, resist: 0.15, maxSpeed: 320, accel: 620, turnRate: 600, cannons: 3, color: '#f0f4ff',
               systems: { missiles: true, teleport: true, activeShield: true, dash: { charges: 4 } },
               price: 12000, research: 180, unlock: { mission: 'm12' }, upgradeBase: 1500, researchBase: 20,
               desc: 'Regalo de Asil: tecnología humana y alienígena combinadas.' },

  // --- Segunda línea (asalto): cada una con una habilidad especial propia ---
  tesla:     { name: 'Tesla',     hull: 130, shield: 70,  shieldRegen: 8,  resist: 0.08, maxSpeed: 290, accel: 520, turnRate: 540, cannons: 1, color: '#66f0ff',
               systems: { link: true, missiles: true, tesla: true }, price: 3000, research: 35, unlock: { mission: 'm02' }, upgradeBase: 500, researchBase: 9,
               outline: [[15, -7], [3, -5], [-5, -14], [-12, -10], [-7, 0], [-12, 10], [-5, 14], [3, 5], [15, 7], [6, 0]],
               desc: 'Su disparo enlaza enemigos cercanos: el daño a uno pasa a los demás. Campo eléctrico defensivo.' },
  incinerador: { name: 'Incinerador', hull: 150, shield: 50, shieldRegen: 6, resist: 0.12, maxSpeed: 270, accel: 480, turnRate: 480, cannons: 2, color: '#ff8a3c',
               systems: { turret: { perArsenal: 1 }, nova: true }, price: 4500, research: 60, unlock: { mission: 'm03' }, upgradeBase: 650, researchBase: 12,
               outline: [[14, 0], [8, -9], [-2, -13], [-12, -12], [-9, -4], [-13, 0], [-9, 4], [-12, 12], [-2, 13], [8, 9]],
               desc: 'Torretas automáticas (hasta 4 con Arsenal) y una explosión alrededor de la nave.' },
  meteoro:   { name: 'Meteoro',   hull: 220, shield: 90,  shieldRegen: 7,  resist: 0.20, maxSpeed: 215, accel: 340, turnRate: 330, cannons: 2, color: '#d9a066',
               systems: { missiles: true, ram: true }, missileAmmo: 14, price: 6500, research: 90, unlock: { mission: 'm04' }, upgradeBase: 850, researchBase: 15,
               outline: [[18, 0], [11, -10], [-3, -15], [-13, -9], [-13, 9], [-3, 15], [11, 10]],
               desc: 'Pesada y lenta, con muchos misiles. Su modo bala lo arrasa todo, asteroides incluidos.' },
  vortice:   { name: 'Vórtice',   hull: 120, shield: 80,  shieldRegen: 10, resist: 0.08, maxSpeed: 370, accel: 760, turnRate: 720, cannons: 3, color: '#b58cff',
               systems: { vortex: true }, deflect: 0.25, deflectPerShield: 0.05, price: 10000, research: 150, unlock: { mission: 'm12' }, upgradeBase: 1300, researchBase: 18,
               outline: [[19, 0], [2, -4], [-10, -17], [-6, -5], [-13, -3], [-13, 3], [-6, 5], [-10, 17], [2, 4]],
               desc: 'Regalo de Asil: veloz, repele disparos y lanza un pozo de gravedad.' },
};

// Nombres legibles de los sistemas (HUD / tienda).
G.data.systemNames = {
  missiles: 'Misil guiado', swarm: 'Misiles en grupo', ray: 'Rayo', hive: 'Enjambre', turret: 'Torreta', boost: 'Boost', teleport: 'Teletransporte',
  activeShield: 'Escudo activo', repairBot: 'Bot de reparación', dash: 'Impulso',
  ram: 'Modo bala', nova: 'Explosión', tesla: 'Escudo eléctrico', link: 'Disparo de enlace', vortex: 'Vórtice',
};

G.data.shipOrder = ['vigia', 'lanza', 'cefiro', 'centinela', 'umbral', 'colmena', 'bastion', 'aurora', 'tesla', 'incinerador', 'meteoro', 'vortice'];

// Parámetros comunes a todas las naves.
G.data.shipCommon = {
  radius: 14,             // tamaño visual
  hitRadius: 10,          // caja de colisión (algo menor que el dibujo, más justo para el jugador)
  idleBrake: 0.3,         // frenado sin teclas = 30 % de la aceleración
  shieldDelay: 3,         // s sin recibir daño antes de regenerar escudo
  contactInvuln: 0.15,    // invulnerabilidad tras un golpe por contacto
};

;

// ---- js/data/upgrades.js ----
// Mejoras compradas (DISENO.md 2.4): líneas por nave con 3 niveles cada una.
// Los efectos se aplican en el constructor de G.PlayerShip. El coste depende de la nave (upgradeBase en créditos,
// researchBase en puntos de investigación) y de `pay` de cada línea (0 = esa moneda no se pide):
//   solo créditos: cantidades (casco, misiles, vants) · solo investigación: software (sistemas) · ambas: el resto.
G.data = G.data || {};

G.data.upgrades = {
  maxLevel: 3,
  costMult: [1, 2, 3.5, 5],   // coste del nivel 1, 2, 3 (y 4, en las líneas con `max`) = base de la nave × esto
  order: ['weapons', 'hull', 'shield', 'engines', 'arsenal', 'swarm', 'ray', 'turrets', 'hive', 'systems'],
  lines: {
    weapons: { name: 'Armamento', desc: '+15 % de daño en todas las armas por nivel.', dmg: 0.15, pay: { credits: 1, research: 1 } },
    hull:    { name: 'Casco',     desc: '+15 % de casco y +3 % de resistencia por nivel.', hp: 0.15, resist: 0.03, pay: { credits: 1, research: 0 } },
    shield:  { name: 'Escudo',    desc: '+20 % de escudo y +15 % de regeneración por nivel.', hp: 0.20, regen: 0.15, pay: { credits: 1, research: 1 } },
    engines: { name: 'Motores',   desc: '+7 % de velocidad máxima y +10 % de aceleración por nivel.', speed: 0.07, accel: 0.10, pay: { credits: 1, research: 1 } },
    arsenal: { name: 'Arsenal',   desc: '+2 cargas y +25 % de daño de área por nivel (Lanza dispara 2 y luego 3 a la vez).', missiles: 2, aoe: 0.25, pay: { credits: 1, research: 0 } },
    swarm:   { name: 'Misil en grupo', desc: '+1 misil por ráfaga y +25 % de daño de área por nivel (Céfiro, además +3 cargas).', count: 1, aoe: 0.25, pay: { credits: 1, research: 0 } },
    ray:     { name: 'Rayo',      desc: '+25 % de daño del rayo por nivel.', dmg: 0.25, pay: { credits: 1, research: 1 } },
    turrets: { name: 'Torretas',  desc: '+1 torreta por nivel (hasta 6).', max: 4, pay: { credits: 1, research: 0 } },
    hive:    { name: 'Enjambre',  desc: '+20 % de vida y daño de los vants por nivel (de +20 % a +100 %).', max: 4, base: 0.2, step: 0.2, pay: { credits: 1, research: 1 } },
    systems: { name: 'Sistemas',  desc: '−10 % de enfriamiento en las habilidades por nivel.', cooldown: 0.10, pay: { credits: 0, research: 2 } },
  },
};

// ¿La nave admite esa línea? Cada tipo de arma tiene la suya (los vants se mejoran aparte).
G.data.upgradeAvailable = function (shipId, line) {
  const s = G.data.ships[shipId], sys = s.systems;
  if (line === 'shield') return s.shield > 0;
  if (line === 'arsenal') return !!sys.missiles || !!(sys.turret && sys.turret.perArsenal);
  if (line === 'swarm') return !!sys.swarm;
  if (line === 'ray') return !!sys.ray;
  if (line === 'turrets') return !!(sys.turret && sys.turret.upgrade);
  if (line === 'hive') return !!sys.hive;
  return true;
};

G.data.upgradeMax = (line) => G.data.upgrades.lines[line].max || G.data.upgrades.maxLevel;

// Nombre y descripción de una línea en una nave concreta (Arsenal son misiles guiados o, en el Incinerador, torretas).
G.data.upgradeText = function (shipId, line) {
  const L = G.data.upgrades.lines[line];
  if (line !== 'arsenal') return L;
  const t = G.data.ships[shipId].systems.turret;
  return t && t.perArsenal ? { name: 'Torretas', desc: '+1 torreta por nivel.' } : { name: 'Misil guiado', desc: L.desc };
};

// Coste { credits, research } de comprar el nivel `level` (1..3) de una línea en la nave `shipId`.
G.data.upgradeCost = function (shipId, line, level) {
  const s = G.data.ships[shipId], P = G.data.upgrades.lines[line].pay, m = G.data.upgrades.costMult[level - 1];
  return { credits: Math.round(s.upgradeBase * m * P.credits), research: Math.round(s.researchBase * m * P.research) };
};

// "1500 cr + 10 PI"
G.data.costText = function (c) {
  return [c.credits ? `${c.credits} cr` : '', c.research ? `${c.research} PI` : ''].filter(Boolean).join(' + ') || 'gratis';
};

;

// ---- js/data/plans.js ----
// Planos y vants (diseño y reglas: docs/ai/planos.md). Claves de plano: 'ship:<id>', 'upg:<línea>', 'drone:<tipo>'.
G.data = G.data || {};

G.data.plans = {
  shipPenalty: 2,        // naves y vants: sin ningún plano cuestan ×(1 + 2) = ×3; con todos, el precio base
  upgradeDiscount: 0.4,  // mejoras: con todos los planos, −40 %; sin ellos, precio completo
  maxStock: 9,           // planos de mejora o de vant que se pueden guardar de cada tipo

  // Qué pide cada compra. Sin entrada = solo créditos y/o investigación. required = sin ellos no se puede comprar.
  ships: {
    umbral:  { need: 3 },
    colmena: { need: 3, required: true },
    bastion: { need: 3 },
    aurora:  { need: 5 },
  },
  // Por línea de mejora, una regla por nivel (1, 2, 3). Los planos gastados no vuelven.
  upgrades: {
    weapons: [{ need: 1 }, { need: 1 }, { need: 2 }],
    hull:    [{ need: 1 }, { need: 1 }, { need: 2 }],
    shield:  [{ need: 1 }, { need: 1 }, { need: 2 }],
    systems: [{ need: 1 }, { need: 1 }, { need: 2 }],
    arsenal: [{ need: 1 }, { need: 1 }, { need: 2, required: true }],
    swarm:   [{ need: 1 }, { need: 1 }, { need: 2 }],
    ray:     [{ need: 1 }, { need: 1 }, { need: 2 }],
  },

  // Aparición en los mapas. gates[n] = nivel mínimo para que salga cuando ya se tienen n planos de ese tipo.
  // El peso sube de `rare` a `common` durante los `ramp` niveles siguientes a la puerta.
  ramp: 6,
  perMap: 2, mapChance: 0.5,   // huecos por mapa de misión y probabilidad de cada uno
  wildChance: 0.015,           // probabilidad por cuadro del anillo exterior
  pool: {
    'ship:colmena':    { gates: [4, 4, 5], rare: 3, common: 4 },
    'ship:umbral':     { gates: [4], rare: 1, common: 4 },
    'ship:bastion':    { gates: [5, 5, 7], rare: 1, common: 3 },
    'ship:aurora':     { gates: [9, 9, 11, 13, 14], rare: 0.3, common: 2 },
    'upg:weapons':     { gates: [4], rare: 3, common: 4 },
    'upg:hull':        { gates: [4], rare: 3, common: 4 },
    'upg:shield':      { gates: [5], rare: 2, common: 4 },
    'upg:arsenal':     { gates: [4], rare: 2, common: 4 },
    'upg:swarm':       { gates: [4], rare: 1, common: 3 },
    'upg:ray':         { gates: [5], rare: 1, common: 3 },
    'upg:systems':     { gates: [6], rare: 1, common: 3 },
    'drone:avispa':    { gates: [4], rare: 2, common: 3 },
    'drone:guardian':  { gates: [5], rare: 1, common: 3 },
    'drone:artillero': { gates: [7, 8, 10], rare: 0.5, common: 3 },
  },
};

// Tipos de vant. Todas las naves tienen un slot de vants (y `shipSlots - 1` vacíos, para otras cosas) a partir de
// completar la misión droneUnlockMission. Se empieza con 1 vant y las mejoras son: número (hasta droneMax), daño y una
// propia de cada tipo (`spec`), ambas con droneLineMax niveles. `buy.plans`: como en las naves.
G.data.shipSlots = 3;
G.data.droneUnlockMission = 'd1';
G.data.droneMax = 6;
G.data.droneCostMult = [1, 2, 3.5, 5, 7];    // coste del 2.º … 6.º vant = upgrade × esto
G.data.droneLineMax = 3;                     // niveles de daño y de la mejora propia (coste = upgrade × upgrades.costMult)
G.data.droneDmgLine = { name: 'Daño', stat: 'dmg', step: 0.2 };   // +20 % por nivel
G.data.droneOrder = ['avispa', 'guardian', 'artillero'];
G.data.droneTypes = {
  avispa:    { name: 'Avispa', color: '#8fffe0', hp: 30, dmg: 5, rate: 3, desc: 'El vant de Farlon: equilibrado.', spec: { name: 'Cadencia', stat: 'rate', step: 0.15 },
               buy: { credits: 0, research: 0 }, upgrade: { credits: 800, research: 10 }, upgradePlans: { need: 1 } },
  guardian:  { name: 'Guardián', color: '#7fb2ff', hp: 90, dmg: 3, rate: 3, desc: 'Casco grueso: para muchos más disparos, pega poco.', spec: { name: 'Blindaje', stat: 'hp', step: 0.25 },
               buy: { credits: 3000, research: 40 }, plans: { need: 2 }, upgrade: { credits: 1000, research: 14 }, upgradePlans: { need: 1 } },
  artillero: { name: 'Artillero', color: '#ffb45e', hp: 30, dmg: 16, rate: 1.2, desc: 'Disparo pesado y lento. Solo se fabrica con sus planos.', spec: { name: 'Alcance', stat: 'range', step: 0.15 },
               buy: { credits: 5000, research: 60 }, plans: { need: 3, required: true }, upgrade: { credits: 1400, research: 20 }, upgradePlans: { need: 1 } },
};

// Mejora `line` ('dmg' | 'spec') de un tipo de vant.
G.data.droneLine = (type, line) => (line === 'dmg' ? G.data.droneDmgLine : G.data.droneTypes[type].spec);

// Ficha de un vant con sus niveles { dmg, spec }. `range` multiplica el alcance de G.data.weapons.drone.
G.data.droneStats = function (type, levels) {
  const out = Object.assign({ range: 1 }, G.data.droneTypes[type]);
  for (const line of ['dmg', 'spec']) {
    const L = G.data.droneLine(type, line);
    out[L.stat] = Math.round(out[L.stat] * (1 + L.step * ((levels && levels[line]) || 0)) * 100) / 100;
  }
  return out;
};

G.data.planName = function (key) {
  const [kind, id] = key.split(':');
  if (kind === 'ship') return 'Nave ' + G.data.ships[id].name;
  if (kind === 'drone') return 'Vant ' + G.data.droneTypes[id].name;
  return 'Mejora de ' + G.data.upgrades.lines[id].name;
};

// Precio final de una compra según los planos que se tienen (`have`).
// mode: 'penalty' (naves y vants: faltar planos encarece) | 'discount' (mejoras: tenerlos abarata).
// Devuelve { credits, research, need, used (se consumen al comprar), required, blocked }.
G.data.quote = function (base, rule, have, mode) {
  const P = G.data.plans;
  const need = rule ? rule.need : 0, used = Math.min(need, have || 0), frac = need ? used / need : 1;
  const mult = !need ? 1 : mode === 'penalty' ? 1 + P.shipPenalty * (1 - frac) : 1 - P.upgradeDiscount * frac;
  return { credits: Math.round(base.credits * mult), research: Math.round(base.research * mult), need, used,
    required: !!(rule && rule.required), blocked: !!(rule && rule.required && used < need) };
};

// Peso de un plano en el nivel dado (0 = todavía no puede salir).
G.data.planWeight = function (key, level, have) {
  const e = G.data.plans.pool[key];
  const gate = e.gates[Math.min(have || 0, e.gates.length - 1)];
  if (level < gate) return 0;
  return e.rare + (e.common - e.rare) * Math.min(1, (level - gate) / G.data.plans.ramp);
};

// Elige una clave de una lista [{ key, weight }]; null si está vacía. `r` en [0, 1).
G.data.pickPlan = function (pool, r) {
  let total = 0;
  for (const p of pool) total += p.weight;
  let x = r * total;
  for (const p of pool) { x -= p.weight; if (x < 0) return p.key; }
  return null;
};

;

// ---- js/data/weapons.js ----
// Armas (DISENO.md, sección 2.3).
G.data = G.data || {};

G.data.weapons = {
  laserCannon: {
    name: 'Cañón láser',
    dmg: 10,          // por proyectil y cañón
    rate: 6,          // disparos/s
    projSpeed: 900,
    range: 1000,
    radius: 3,
    length: 16,       // longitud visual del rayo
    color: '#7fe9ff',
  },

  // Misil guiado (línea de mejora 'arsenal'): daño directo + daño de área a los demás enemigos del radio.
  missile: {
    name: 'Misil',
    dmg: 45, aoeDmg: 40, aoeR: 70,
    interval: 0.75,     // s entre misiles (Lanza)
    speed: 500, maxSpeed: 700, accel: 400,
    turnRate: 240,      // grados/s
    range: 1200,
    ammo: 8, reload: 3.6, // munición máxima; recarga 1 cada 3,6 s
    radius: 5,
    retargetRadius: 500,
    color: '#ffb45e',
  },

  // Misiles en grupo (línea 'swarm'): pequeños, sin guiado, avanzan en onda; cada ráfaga lanza `count`.
  // Menos daño de área que el guiado.
  waveMissile: {
    name: 'Misil en grupo', count: 4, interval: 0.9, spread: 0.12,
    dmg: 22, aoeDmg: 14, aoeR: 40,
    speed: 520, maxSpeed: 560, accel: 100, turnRate: 0, range: 1300,
    radius: 3.5, retargetRadius: 0, homing: false,
    waveAmp: 0.55, waveFreq: 9,   // desviación máxima (rad) y frecuencia de la onda
    color: '#ffd27a',
  },

  // Rayo (Umbral, línea 'ray'): instantáneo, al enemigo más cercano al puntero. Daña todo lo que toque un rectángulo
  // de la nave al objetivo, algo más ancho que el dibujo: `dmg` al objetivo y `areaDmg` a los demás.
  ray: {
    name: 'Rayo', dmg: 90, areaDmg: 35, range: 900, cooldown: 3,
    width: 6, hitHalfWidth: 10,   // ancho dibujado y semiancho de la zona de daño (px)
    show: 0.12,                   // s que se ve
    color: '#d9b8ff',
  },

  // Torreta automática: apunta sola al enemigo más cercano.
  turret: {
    name: 'Torreta',
    dmg: 6, rate: 4, projSpeed: 850, range: 650,
    radius: 2.5, length: 10, color: '#ffe38f',
    turnRate: 360, fireCone: 10,  // grados: dispara si está alineada
  },

  // Disparo de enlace (Tesla): golpea a un enemigo y salta al más cercano sin tocar, y así sucesivamente.
  link: {
    name: 'Enlace',
    dmg: 40, interval: 0.9,        // s entre disparos; las mejoras de Sistemas lo acortan
    soloMult: 2.5,                 // si no hay a quién saltar, toda la energía va al único alcanzado (40 × 2,5 = 100)
    projSpeed: 850, range: 900, radius: 6, length: 22, color: '#66f0ff',
    count: 4, countPerLevel: 1,    // enemigos enlazados; +1 por nivel de Armamento
    jump: 300,                     // distancia máxima de cada salto
    duration: 3, share: 0.35,      // s enlazados y fracción del daño que pasa a los demás
  },

  // Arma de los vants.
  drone: {
    name: 'Vant',
    dmg: 5, rate: 3, projSpeed: 800, range: 500,
    radius: 2.5, length: 8, color: '#8fffe0',
  },
};

// Habilidades del jugador (DISENO.md 2.2, 2.3 y 2.5).
G.data.abilities = {
  boost: { cooldown: 10, speedMult: 1.8, accelMult: 2.5 },
  // Mini-impulso de la Vigía (tecla de boost): sacude la nave en la dirección que pulsas para esquivar.
  dash: {
    charges: 5,         // cargas máximas
    recharge: 3.5,      // s para recuperar 1 carga
    speed: 1.9,         // la velocidad pasa a ser maxSpeed × esto (luego decae sola)
    keep: 0.3,          // fracción de la velocidad anterior que se conserva
  },
  teleport: { distance: 320, cooldown: 6, immune: 0.3 },
  activeShield: { duration: 2.5, cooldown: 18, pushRadius: 150 },
  // Especiales de la segunda línea (tecla de especial / escudo). El daño se multiplica por la mejora de Armamento
  // y las recargas se acortan con Sistemas.
  ram: {                 // Meteoro: modo bala
    duration: 4, durationPerLevel: 1,   // s; +1 por nivel de Sistemas
    cooldown: 30, speedMult: 2.2, accelMult: 3,
    hull: 0.8, shield: 2,               // barras extra temporales = casco máximo × 0,8 y escudo máximo × 2
    dmg: 150, rehit: 0.5, reach: 12,    // daño al embestir, s entre golpes al mismo objetivo, alcance extra
  },
  nova: { cooldown: 7, radius: 220, dmg: 70 },                             // Incinerador
  tesla: { duration: 3, cooldown: 16, radius: 170, dmg: 35, rehit: 0.5, push: 420 },   // Tesla: descarga al tocar el campo (push: px/s hacia fuera)
  vortex: {              // Vórtice: pozo de gravedad que sale rápido y frena
    cooldown: 14, duration: 4, durationPerLevel: 0.5,   // +0,5 s por nivel de Sistemas
    speed: 900, drag: 2,           // recorre como mucho speed / drag = 450 px
    radius: 260, pull: 420,        // alcance y px/s con que arrastra
    heavyRadius: 18, heavyPull: 0.07,   // enemigos de radio mayor: solo se mueven un poco
    dps: 14, tick: 0.25,
  },
  repairBot: {
    rate: 4,            // HP/s fuera de combate
    combatRate: 1.5,    // HP/s en combate
    combatCap: 0.6,     // tope en combate (fracción del casco máximo)
    safeDelay: 2,       // s sin recibir daño para dejar de estar "en combate"
    combatRadius: 800,  // enemigos a menos de esto = en combate
  },
  drones: {
    hp: 30, radius: 6,
    deployTime: 6,      // s en reponer un vant destruido
    orbitRadius: 70, orbitSpeed: 120,   // px, grados/s
    speed: 420, accel: 1400,
    attackRadius: 160,  // distancia a la que rodean a su objetivo
    closeRange: 120,    // en órbita disparan a lo que pase a menos de esto
  },
};

// Disposición de los cañones según cuántos tenga la nave.
// off = desplazamiento lateral (px), ang = desviación en grados (abanico).
G.data.cannonLayouts = {
  1: [{ off: 0, ang: 0 }],
  2: [{ off: -6, ang: 0 }, { off: 6, ang: 0 }],
  3: [{ off: 0, ang: 0 }, { off: -9, ang: -6 }, { off: 9, ang: 6 }],
};

;

// ---- js/data/enemies.js ----
// Enemigos (DISENO.md, sección 3). Valores base; se escalan por nivel con levelScale().
// turnRate en grados/s. accel en px/s².
// Campos comunes:
//   ai        : comportamiento de movimiento (G.AI)
//   ability   : habilidad especial (G.EnemyAbilities), con sus parámetros en un campo propio
//   threat    : se señala con flecha en el borde cuando está fuera de pantalla
//   markable  : recibe la bonificación del Marcador (Strains)
//   noContact : no hace daño ni rebota al tocar al jugador
//   stealth   : invisible salvo de cerca (revealRadius) o escaneado
G.data = G.data || {};

G.data.enemies = {
  // ---------- Clase menor (3.1) ----------
  strain: {
    name: 'Strain', shape: 'strain', color: '#ff4fd8',
    radius: 9, hp: 12, speed: 380, accel: 900, turnRate: 180,
    contactDmg: 15, dieOnContact: true, credits: 2,
    ai: 'chaser', trail: true, markable: true,
    // Comportamiento OSCILANTE (G.AI.oscillator), todos los Strains por igual:
    //  1) Perseguidor: vector PERFECTO hacia el jugador a `chaseSpeed` (algo más que la nave) durante chaseTime s.
    //  2) Precipitador: de 2 a 3 embestidas ("balas") a `rushSpeed` cuando está a menos de `range`: el rumbo apunta al jugador con un
    //     error de `aimMin`..`aimMax` rad (nunca perfecto: hay que moverse mucho o usar el impulso); mantiene rumbo `hold` s y tras
    //     `recoverTime` s vuelve a apuntar. Luego vuelve a perseguidor, y así.
    osc: { chaseSpeed: 340, rushSpeed: 650, range: 340, hold: 0.8, cooldown: 0.25, recoverTime: 0.4, recoverTurn: 0.5, decel: 700,
           aimMin: 0.06, aimMax: 0.36, chaseTime: [2.5, 4.5], rushes: [2, 3] },
  },

  // Forma mutada de la Espina al bajar del 20 % de vida.
  strainFrenetico: {
    name: 'Strain frenético', shape: 'strain', color: '#ff3b3b',
    radius: 9, hp: 12, speed: 460, accel: 1200, turnRate: 220,
    contactDmg: 20, dieOnContact: true, credits: 0,
    ai: 'chaser', trail: true, markable: true,
  },

  espina: {
    name: 'Espina', shape: 'espina', color: '#ff9a3c',
    radius: 13, hp: 30, speed: 220, accel: 420, turnRate: 240,
    contactDmg: 8, credits: 4, threat: true,
    ai: 'kiteShooter', keepDistance: [350, 450],
    // Débil de cuerpo pero de disparos fuertes. Al bajar del 20 % muta en un Strain idéntico a los normales (oscilante) con `hpMult` veces su vida.
    weapon: { dmg: 16, interval: 1.1, projSpeed: 560, range: 760, spread: 3, radius: 5, color: '#ffae4a' },
    onLowHp: { threshold: 0.2, transformTo: 'strain', hpMult: 4 },
    chase: { boost: 1.7, ramp: 300, giveUp: 1300, fade: 500, slack: 0.6 },
  },

  cardo: {
    name: 'Cardo', shape: 'cardo', color: '#7dff6a',
    radius: 15, hp: 80, speed: 160, accel: 320, turnRate: 200,
    contactDmg: 10, credits: 10, threat: true,
    ai: 'kiteShooter', keepDistance: [380, 480],
    // Patrón cíclico (ver G.AI.shoot): dos disparos LENTOS al punto donde está el jugador y dos RÁPIDOS que apuntan por delante de su
    // movimiento (`lead` = fracción de la predicción; 1 = intercepción perfecta). `wait` multiplica el intervalo hasta el siguiente.
    weapon: { dmg: 10, interval: 1.2, projSpeed: 460, range: 720, spread: 5, radius: 5, color: '#a6ff7a',
      pattern: [{ speedMult: 0.55, wait: 1.1 }, { speedMult: 0.55, wait: 1.3 },
                { speedMult: 2.2, lead: 0.85, dmgMult: 0.8, spreadMult: 0.35, wait: 0.55 }, { speedMult: 2.2, lead: 0.85, dmgMult: 0.8, spreadMult: 0.35, wait: 1.6 }] },
    ability: 'sporeVolley',
    // Persecución (G.AI.kiteShooter): si el jugador se aleja de la distancia de combate acelera hasta `boost` veces; si se aleja MUCHO
    // (más de `giveUp` px de más) pierde el ritmo y baja a `slack` veces: una nave veloz se les escapa.
    chase: { boost: 1.7, ramp: 350, giveUp: 1300, fade: 500, slack: 0.55 },
    spore: { interval: 6, count: 2, dmg: 6, speed: 320, radius: 7, color: '#d4ff4a', slowMult: 0.6, slowDuration: 3 },
  },

  hidra: {
    name: 'Hidra', shape: 'hidra', color: '#ff5a8a',
    radius: 24, hp: 220, speed: 110, accel: 200, turnRate: 120,
    contactDmg: 20, credits: 25, threat: true,
    ai: 'kiteShooter', keepDistance: [420, 560],
    weapon: { dmg: 14, interval: 2.2, burst: 3, burstGap: 0.15, projSpeed: 480, range: 760, spread: 3, radius: 6, color: '#ff7aa0' },
    ability: 'disruptPulse',
    pulse: { interval: 9, charge: 0.6, count: 2, speed: 380, radius: 9, color: '#9ab8ff', duration: 5 },
  },

  vortice: {
    name: 'Vórtice', shape: 'vortice', color: '#b07dff',
    radius: 16, hp: 120, speed: 90, accel: 180, turnRate: 150,
    contactDmg: 10, credits: 15, threat: true,
    ai: 'kiteShooter', keepDistance: [420, 560],
    ability: 'vortex',
    vortex: { interval: 14, firstDelay: 4, radius: 240, duration: 7, warn: 1, range: 900 },
  },

  lumen: {
    name: 'Lumen', shape: 'lumen', color: '#ff3fd0',
    radius: 14, hp: 80, speed: 150, accel: 300, turnRate: 190,
    contactDmg: 8, credits: 12, threat: true,
    ai: 'kiteShooter', keepDistance: [600, 820],
    ability: 'beam',
    // Apuntado imperfecto pero ágil: gira a 70°/s hacia donde estaba el jugador hace 0,3 s; rayo largo y más intenso.
    beam: { on: 3.5, off: 3, warm: 0.45, dps: 26, turnRate: 55, delay: 0.3, length: 1100, width: 7, color: '#ff3fd0' },
  },

  marcador: {
    name: 'Marcador', shape: 'marcador', color: '#ff6060',
    radius: 14, hp: 70, speed: 140, accel: 280, turnRate: 200,
    contactDmg: 8, credits: 14, threat: true,
    ai: 'kiteShooter', keepDistance: [500, 700],
    ability: 'marker',
    marker: { range: 850, on: 6, off: 2, strainRadius: 700, speedBonus: 0.35, turnBonus: 1.0, color: '#ff4040' },
  },

  arpon: {
    name: 'Arpón', shape: 'arpon', color: '#ff7040',
    radius: 20, hp: 140, speed: 80, accel: 160, turnRate: 120,
    contactDmg: 12, credits: 22, threat: true,
    ai: 'kiteShooter', keepDistance: [450, 650],
    ability: 'harpoon',
    harpoon: { range: 800, charge: 2.5, cooldown: 5, firstDelay: 2, dmg: 30, speed: 1400, radius: 6, pullDuration: 1, pullSpeed: 450, color: '#ff5030' },
  },

  sembrador: {
    name: 'Sembrador', shape: 'sembrador', color: '#e0c060',
    radius: 15, hp: 100, speed: 130, accel: 260, turnRate: 180,
    contactDmg: 8, credits: 12, threat: true,
    ai: 'kiteShooter', keepDistance: [450, 650],
    ability: 'mines',
    mines: { interval: 3, max: 12 },
  },

  // ---------- Nuevos (3.2) ----------
  parasito: {
    name: 'Parásito', shape: 'parasito', color: '#c6ff3a',
    radius: 6, hp: 15, speed: 300, accel: 900, turnRate: 240,
    contactDmg: 0, credits: 3,
    ai: 'chaser', trail: true,
    attach: { dps: 3, slow: 0.15, minMult: 0.4, detachCooldown: 1 },
  },

  egida: {
    name: 'Égida', shape: 'egida', color: '#6fb7ff',
    radius: 16, hp: 90, speed: 120, accel: 240, turnRate: 150,
    contactDmg: 8, credits: 15, threat: true,
    ai: 'support', keepDistance: [400, 550],
    ability: 'shieldAura',
    aura: { radius: 200, reduction: 0.5, color: '#6fb7ff' },
  },

  medula: {
    name: 'Médula', shape: 'medula', color: '#7dff9a',
    radius: 15, hp: 80, speed: 110, accel: 220, turnRate: 150,
    contactDmg: 6, credits: 15, threat: true,
    ai: 'support', keepDistance: [550, 700],
    ability: 'healAura',
    aura: { radius: 220, hps: 8, color: '#7dff9a' },
  },

  acechador: {
    name: 'Acechador', shape: 'acechador', color: '#b07dff',
    radius: 10, hp: 45, speed: 260, accel: 700, turnRate: 300,
    contactDmg: 0, noContact: true, credits: 12,
    ai: 'stalker', stealth: true, revealRadius: 150,
    strike: { dmg: 12, hits: 2, gap: 0.15, retreat: 1.5, behind: 60 },
  },

  bulbo: {
    name: 'Bulbo', shape: 'bulbo', color: '#ffd24a',
    radius: 22, hp: 160, speed: 70, accel: 120, turnRate: 90,
    contactDmg: 0, noContact: true, credits: 18, threat: true,
    ai: 'chaser', ability: 'fuse',
    fuse: { trigger: 70, delay: 1, radius: 140, dmg: 50 },
  },

  // ---------- De misión (Fase 6) ----------
  // Nivel 1: el primer Incursor que ve la humanidad. Strain con HP ×5, más grande; no se destruye al chocar.
  strainElite: {
    name: 'Strain de élite', shape: 'strain', color: '#ff2fa0',
    radius: 15, hp: 60, speed: 300, accel: 700, turnRate: 150,
    contactDmg: 18, credits: 40, threat: true,
    ai: 'chaser', trail: true,
  },

  // PROVISIONAL (Fase 6): Matriz Enjambre simplificada para el secundario del nivel 2. Duerme hasta que la
  // dañan o el jugador se acerca; entonces abre sus 2 aberturas y suelta Strains (recibe ×1,5 de daño mientras genera).
  // La Fase 7 la completa (DISENO 3.3).
  matrizEnjambre: {
    name: 'Matriz Enjambre', shape: 'matriz', color: '#d04fff',
    radius: 48, hp: 600, speed: 50, accel: 60, turnRate: 30,
    contactDmg: 25, credits: 80, threat: true,
    ai: 'drifter', ability: 'spawner', dormant: true,
    spawner: { type: 'strain', count: 4, interval: 5, max: 20, open: 1.2, openDmg: 1.5, wakeRadius: 650 },
  },

  // ---------- Nodrizas (Fase 7, DISENO 3.3) ----------
  // `children`: enemigos que nacen pegados a la nodriza (G.Enemy.parent) y mueren con ella.
  // Las aberturas (open/openDmg) se abren al generar: ×1,5 de daño mientras están abiertas.
  matrizArtillera: {
    name: 'Matriz Artillera', shape: 'matriz', color: '#ff8a3c',
    radius: 52, hp: 900, speed: 40, accel: 50, turnRate: 25,
    contactDmg: 25, credits: 120, threat: true,
    ai: 'drifter', ability: 'spawner',
    spawner: { groups: [{ type: 'espina', count: 2, interval: 8 }, { type: 'cardo', count: 1, interval: 16, delay: 3 }],
      max: 10, open: 1.2, openDmg: 1.5, wakeRadius: 700 },
    children: [{ type: 'torretaMatriz', dx: -6, dy: -34 }, { type: 'torretaMatriz', dx: -6, dy: 34 }],
  },
  matrizFocal: {
    name: 'Matriz Focal', shape: 'matriz', color: '#ffd24a',
    radius: 54, hp: 1000, speed: 35, accel: 45, turnRate: 25,
    contactDmg: 25, credits: 140, threat: true,
    ai: 'drifter', ability: 'spawner', ability2: 'sweepBeam',
    spawner: { groups: [{ type: ['lumen', 'marcador'], count: 1, interval: 12, max: 4 }, { type: 'strain', count: 3, interval: 8, delay: 2, max: 9 }],
      max: 12, open: 1.2, openDmg: 1.5, wakeRadius: 700 },
    sweep: { period: 10, dps: 15, length: 700, width: 7, color: '#ffd24a' },
  },
  matrizSembradora: {
    name: 'Matriz Sembradora', shape: 'matriz', color: '#e0c060',
    radius: 50, hp: 800, speed: 60, accel: 70, turnRate: 30,
    contactDmg: 25, credits: 120, threat: true,
    ai: 'drifter', ability: 'spawner', ability2: 'mines',
    spawner: { groups: [{ type: 'sembrador', count: 1, interval: 15 }], max: 3, open: 1.2, openDmg: 1.5, wakeRadius: 700 },
    mines: { interval: 2, max: 14 },
  },
  matrizSimbionte: {
    name: 'Matriz Simbionte', shape: 'matriz', color: '#7dffb0',
    radius: 56, hp: 1200, speed: 30, accel: 40, turnRate: 20,
    contactDmg: 25, credits: 150, threat: true,
    ai: 'drifter', ability: 'spawner',
    spawner: { groups: [{ type: 'parasito', count: 3, interval: 10, max: 8 }, { type: 'acechador', count: 1, interval: 14, delay: 4, max: 3 }],
      max: 10, open: 1.2, openDmg: 1.5, wakeRadius: 700 },
    children: [{ type: 'egidaAcoplada', dx: 18, dy: 0 }],
  },
  // Defensas pegadas a las nodrizas.
  torretaMatriz: {
    name: 'Torreta', shape: 'torreta', color: '#ffb070',
    radius: 11, hp: 60, speed: 0, accel: 0, turnRate: 200,
    contactDmg: 0, noContact: true, credits: 8,
    ai: 'turret',
    weapon: { dmg: 9, interval: 1.4, projSpeed: 480, range: 760, spread: 3, radius: 5, color: '#ffb070' },
  },
  egidaAcoplada: {
    name: 'Égida', shape: 'egida', color: '#6fb7ff',
    radius: 14, hp: 90, speed: 0, accel: 0, turnRate: 120,
    contactDmg: 0, noContact: true, credits: 15,
    ai: 'turret', ability: 'shieldAura',
    aura: { radius: 200, reduction: 0.5, color: '#6fb7ff' },
  },

  // ---------- Clase Legionario (Fase 7, DISENO 3.4) ----------
  // Naves "espejo" con nombre propio. legion: habilidades que usa (G.AI.legion). `mirror` = copia la mejor nave que
  // tenga el jugador (Game.mirrorShip): casco, escudo, velocidad y un sistema (G.Game.setupLegion).
  legionario1: {
    name: 'Vástago', title: 'Legionario I — Vástago', shape: 'legionario', color: '#ff9a7a',
    radius: 13, hp: 140, speed: 250, accel: 520, turnRate: 360,
    contactDmg: 8, credits: 150, threat: true, mini: true,
    ai: 'legion', keepDistance: [300, 460],
    // strains: "misiles" vivos; lanza `count` Strains ya en modo precipitador (máx. `max` vivos a la vez, sin créditos).
    legion: { dodge: true, dodgeEvery: [1.6, 2.8], strains: { interval: 6, first: 3, count: 2, max: 6, range: 900 } },
    weapon: { dmg: 8, interval: 0.5, projSpeed: 620, range: 760, spread: 3, radius: 4, color: '#ffb59a', twin: true },
  },
  // Réplica: casco, escudo, velocidad, armas, habilidades y vants salen de la mejor nave del jugador (G.Mirror).
  // dmgFactor reduce el daño de sus armas; fire = [s disparando, s de pausa].
  legionario2: {
    name: 'Réplica', title: 'Legionario II — Réplica', shape: 'legionario', color: '#ff7ab0',
    radius: 14, hp: 100, speed: 280, accel: 560, turnRate: 420,
    contactDmg: 8, credits: 300, threat: true, mini: true,
    ai: 'legion', keepDistance: [320, 480],
    legion: { mirror: true, dmgFactor: 0.3, fire: [1.2, 0.9], missileRange: 900 },
  },
  dronLegion: {
    name: 'Vant hostil', shape: 'dron', color: '#ff9acb',
    radius: 6, hp: 18, speed: 300, accel: 800, turnRate: 360,
    contactDmg: 0, noContact: true, credits: 5,
    ai: 'wingman',
    weapon: { dmg: 3, interval: 0.9, projSpeed: 520, range: 520, spread: 4, radius: 3, color: '#ff9acb' },
  },

  // Dianas del campo de tiro (D1): estáticas, inofensivas y sin créditos.
  diana: {
    name: 'Diana', shape: 'diana', color: '#6fe6ff',
    radius: 16, hp: 20, speed: 0, accel: 0, turnRate: 0,
    contactDmg: 0, noContact: true, credits: 0,
    ai: 'drifter',
  },
};

// Drones de práctica de Farlon (nivel 3, campo de pruebas): inofensivos (daño mínimo, sin créditos ni códice al ser `holo`).
//  dianaMovil  : diana que se desplaza sola dentro de su zona (IA 'wanderer'): hay que anticipar el disparo.
//  dianaStrain : imita al Strain (oscilante: persigue y embiste) pero más lento y casi sin daño.
//  dianaEspina : imita a la Espina (se mantiene a distancia y dispara) con un arma débil; no muta.
G.data.enemies.dianaMovil = {
  name: 'Diana móvil', shape: 'diana', color: '#6fe6ff',
  radius: 16, hp: 20, speed: 170, accel: 400, turnRate: 0,
  contactDmg: 0, noContact: true, credits: 0,
  ai: 'wanderer', wander: { radius: 420, reach: 60 },
};
G.data.enemies.dianaStrain = Object.assign({}, G.data.enemies.strain, {
  name: 'Dron Strain (práctica)', color: '#6fe6ff', contactDmg: 3, credits: 0, markable: false,
  osc: Object.assign({}, G.data.enemies.strain.osc, { chaseSpeed: 250, rushSpeed: 480 }),
});
G.data.enemies.dianaEspina = Object.assign({}, G.data.enemies.espina, {
  name: 'Dron Espina (práctica)', color: '#6fe6ff', contactDmg: 2, credits: 0, threat: false, onLowHp: null,
  weapon: Object.assign({}, G.data.enemies.espina.weapon, { dmg: 4, interval: 1.7, color: '#8ff0ff' }),
});

// Orden del selector de pruebas (Z/X + G).
G.data.enemyOrder = ['strain', 'espina', 'cardo', 'hidra', 'vortice', 'lumen', 'marcador', 'arpon',
  'sembrador', 'parasito', 'egida', 'medula', 'acechador', 'bulbo', 'strainElite', 'matrizEnjambre',
  'matrizArtillera', 'matrizFocal', 'matrizSembradora', 'matrizSimbionte', 'legionario1', 'legionario2'];

// Minas del Sembrador (DISENO.md 3.1).
G.data.mines = {
  life: 30,            // s
  trigger: 45,         // distancia de activación (además del radio del jugador)
  radius: 90,          // radio del efecto
  visibleRadius: 250,  // se ven a simple vista a menos de esto (o escaneadas)
  hitRadius: 8,        // los disparos del jugador las detonan
  types: {
    explosive: { weight: 40, color: '#ff5a3a', dmg: 25 },
    emp:       { weight: 20, color: '#7fb2ff', duration: 3 },
    gravity:   { weight: 20, color: '#b07dff', duration: 4, radius: 130, slow: 0.5, pull: 260 },
    spore:     { weight: 20, color: '#c6ff3a', spawn: 3 },
  },
};

// Multiplicador de HP y daño según el nivel (DISENO.md 3: 1 + 0,08·(nivel−1)).
G.data.levelScale = function (level) {
  return 1 + 0.08 * (level - 1);
};
// Desde el nivel 11 los enemigos son "endurecidos": HP ×1,25 extra.
G.data.hardenedMult = function (level) {
  return level >= 11 ? 1.25 : 1;
};

;

// ---- js/data/codex.js ----
// Códice de enemigos (hangar). Una entrada se desbloquea con la primera baja de ese tipo.
// El orden es el de G.data.enemyOrder; los stats se leen de G.data.enemies.
G.data = G.data || {};

G.data.codex = {
  strain:    'Enjambre básico de los Incursores. Persigue a su presa y se destruye al impactar. Uno solo no es peligroso; cien sí.',
  espina:    'Disparador ligero que mantiene la distancia. Herido de muerte muta en un Strain frenético, más rápido y rojo.',
  cardo:     'Lanza esporas lentas que entorpecen los motores durante unos segundos. El boost las sacude.',
  hidra:     'Ráfagas de tres disparos. Su pulso disruptor, que se ve venir, apaga escudos, torreta y vants.',
  vortice:   'Crea un círculo del que no se puede salir. Si el Vórtice muere, el círculo desaparece.',
  lumen:     'Haz continuo que apunta a donde estabas, no a donde estás. Muévete y fallará.',
  marcador:  'Marca su objetivo con un láser fino. Mientras marca, los Strains cercanos son casi infalibles. Prioritario.',
  arpon:     'Fija el objetivo con un rayo guía que pasa de amarillo a rojo y lo atrae. Rompe la línea de visión o salta.',
  sembrador: 'Deja minas explosivas, EMP, gravitatorias o de esporas. Se ven de cerca o con el escaneo.',
  parasito:  'Se adhiere al casco, ralentiza y corroe. Se suelta con boost, salto o escudo activo, o con la torreta y los vants.',
  egida:     'Protege con un escudo de luz a los aliados cercanos: reciben la mitad de daño. Prioritario.',
  medula:    'Cura a los aliados cercanos y huye de ti.',
  acechador: 'Invisible salvo de muy cerca o escaneado. Ataca por la espalda y se retira.',
  bulbo:     'Kamikaze lento y enorme. Parpadea antes de explotar, también si lo matas demasiado cerca.',
  strainElite: 'El primer Incursor que vio un humano. Un Strain cinco veces más resistente que no se deshace al embestir. ' +
    'Nadie sabe si es un líder o solo un explorador.',
  matrizEnjambre: 'Nodriza lenta que pare Strains sin descanso. Sus aberturas solo se abren al generar: es entonces cuando más daño recibe.',
  matrizArtillera: 'Nodriza con dos torretas de 60 de casco. Pare Espinas y Cardos: destruye primero las torretas y ataca cuando abra sus aberturas.',
  matrizFocal: 'Su haz da una vuelta completa cada diez segundos: hay que saltarlo, no huir de él. Cría Lumen y Marcadores.',
  matrizSembradora: 'Deja un rastro de minas a su paso y suelta Sembradores. No la persigas a ciegas: escanea (F) antes.',
  matrizSimbionte: 'Lleva una Égida pegada que reduce a la mitad el daño que recibe. Cría Parásitos y Acechadores.',
  legionario1: 'Vástago. Una nave "espejo" con la mitad de los medios de la tuya: imitan nuestros cazas, y sus pilotos no existen.',
  legionario2: 'Réplica. Copia la mejor nave que tengas, con sus mejoras, sus armas, sus habilidades y sus vants.',
};

// Tipos que cuentan para la entrada de otro (las formas mutadas).
G.data.codexAlias = { strainFrenetico: 'espina' };

;

// ---- js/data/bosses.js ----
// Jefes de la Clase Masiva (DISENO.md 3.5). El cuerpo (leviatan, behemot) es un enemigo "fantasma" (noHit) y sus partes
// (placas, núcleos, torretas) son enemigos normales pegados a él: ver js/bosses/bossbase.js.
// Posiciones de las partes (dx, dy) en el sistema del jefe: +x = hacia delante (donde mira), +y = a su derecha.
// Los valores de HP se escalan por nivel como los de cualquier enemigo (G.data.levelScale).
G.data = G.data || {};

Object.assign(G.data.enemies, {
  // ---------- Partes ----------
  // Caparazón: rocas que rodean cada núcleo (def.boss.shell); hay que romper alguna para abrirse un flanco.
  // El radio real lo fija G.Boss según el del núcleo.
  caparazon: {
    name: 'Caparazón', shape: 'caparazon', color: '#8d7fa6', role: 'shell',
    radius: 60, hp: 250, speed: 0, accel: 0, turnRate: 0, contactDmg: 0, noContact: true, credits: 10, ai: 'inert',
  },
  placaLeviatan: {
    name: 'Placa del Leviatán', shape: 'placa', color: '#9a4ad8', role: 'plate',
    radius: 40, hp: 300, speed: 0, accel: 0, turnRate: 0, contactDmg: 0, noContact: true, credits: 20, ai: 'inert',
  },
  nucleoLeviatan: {
    name: 'Núcleo del Leviatán', shape: 'nucleo', color: '#ff6aa8', role: 'core',
    radius: 54, hp: 2000, speed: 0, accel: 0, turnRate: 0, contactDmg: 0, noContact: true, credits: 300, ai: 'inert',
  },
  torretaEspina: {
    name: 'Torreta Espina', shape: 'torreta', color: '#ffae4a', role: 'turret',
    radius: 14, hp: 80, speed: 0, accel: 0, turnRate: 220, contactDmg: 0, noContact: true, credits: 15, ai: 'turret',
    weapon: { dmg: 8, interval: 1.5, projSpeed: 450, range: 800, spread: 4, radius: 5, color: '#ffae4a' },
  },
  placaBehemot: {
    name: 'Placa del Behemot', shape: 'placa', color: '#d8704a', role: 'plate',
    radius: 44, hp: 400, speed: 0, accel: 0, turnRate: 0, contactDmg: 0, noContact: true, credits: 25, ai: 'inert',
  },
  nucleoBehemot: {
    name: 'Núcleo del Behemot', shape: 'nucleo', color: '#ff8a4a', role: 'core',
    radius: 48, hp: 1800, speed: 0, accel: 0, turnRate: 0, contactDmg: 0, noContact: true, credits: 400, ai: 'inert',
  },
  arponIntegrado: {
    name: 'Arpón integrado', shape: 'arpon', color: '#ff7040', role: 'turret',
    radius: 18, hp: 120, speed: 0, accel: 0, turnRate: 150, contactDmg: 0, noContact: true, credits: 30,
    ai: 'turret', ability: 'harpoon',
    harpoon: { range: 900, charge: 2.5, cooldown: 6, firstDelay: 4, dmg: 30, speed: 1400, radius: 6, pullDuration: 1, pullSpeed: 450, color: '#ff5030' },
  },

  // ---------- Leviatán (niveles 6 y 9) ----------
  // Placas de 300, núcleo de 2000 que solo se expone en ventanas de 4 s cada 12 s, 4 torretas tipo Espina.
  leviatan: {
    name: 'Leviatán', shape: 'leviatan', color: '#c04aff',
    radius: 300, hp: 1, speed: 38, accel: 30, turnRate: 16,
    contactDmg: 0, noContact: true, noHit: true, credits: 600, threat: true,
    ai: 'boss', ability: 'bossFx',
    boss: {
      kind: 'leviatan', shell: { count: 6 }, coreRule: 'window', window: { closed: 8, open: 4 }, phases: [0.6, 0.25], enrage: 1.5, keep: 700,
      parts: [
        { type: 'nucleoLeviatan', role: 'core', index: 0, dx: 190, dy: 0 },
        { type: 'placaLeviatan', role: 'plate', dx: 60, dy: -195 },   { type: 'placaLeviatan', role: 'plate', dx: 60, dy: 195 },
        { type: 'placaLeviatan', role: 'plate', dx: -40, dy: -215 },  { type: 'placaLeviatan', role: 'plate', dx: -40, dy: 215 },
        { type: 'placaLeviatan', role: 'plate', dx: -130, dy: -160 }, { type: 'placaLeviatan', role: 'plate', dx: -130, dy: 160 },
        { type: 'torretaEspina', role: 'turret', dx: 20, dy: -100 }, { type: 'torretaEspina', role: 'turret', dx: 20, dy: 100 },
        { type: 'torretaEspina', role: 'turret', dx: -60, dy: -100 }, { type: 'torretaEspina', role: 'turret', dx: -60, dy: 100 },
      ],
      beam: { every: 9, warn: 1.5, sweep: 2.2, arc: 120, dps: 40, length: 1000, width: 9, color: '#ff4a9a' },
      spores: { every: 7, count: 9, fan: 70, speed: 230, dmg: 6, color: '#d4ff4a', slowMult: 0.6, slowDuration: 3 },
      strains: { every: 15, count: 8, max: 24 },
      vortex: { every: 20, max: 2 },
      pulse: { every: 10, count: 2, speed: 380, duration: 5 },
    },
  },

  // ---------- Behemot (nivel 11): "masivo endurecido" ----------
  // 3 núcleos de 1800 protegidos por placas de 400 que se regeneran a los 20 s, 2 Arpones integrados.
  behemot: {
    name: 'Behemot', shape: 'behemot', color: '#ff7a3a',
    radius: 340, hp: 1, speed: 52, accel: 40, turnRate: 14,
    contactDmg: 0, noContact: true, noHit: true, credits: 1000, threat: true,
    ai: 'boss', ability: 'bossFx',
    boss: {
      kind: 'behemot', shell: { count: 6 }, coreRule: 'plates', regen: 20, phases: [0.6, 0.25], enrage: 1.5, keep: 600,
      parts: [
        { type: 'nucleoBehemot', role: 'core', index: 0, dx: 200, dy: 0 },
        { type: 'nucleoBehemot', role: 'core', index: 1, dx: -80, dy: -180 },
        { type: 'nucleoBehemot', role: 'core', index: 2, dx: -80, dy: 180 },
        { type: 'placaBehemot', role: 'plate', guard: 0, dx: 265, dy: -200 }, { type: 'placaBehemot', role: 'plate', guard: 0, dx: 265, dy: 200 },
        { type: 'placaBehemot', role: 'plate', guard: 1, dx: 70, dy: -290 },  { type: 'placaBehemot', role: 'plate', guard: 1, dx: -290, dy: -170 },
        { type: 'placaBehemot', role: 'plate', guard: 2, dx: 70, dy: 290 },   { type: 'placaBehemot', role: 'plate', guard: 2, dx: -290, dy: 170 },
        { type: 'arponIntegrado', role: 'turret', dx: 150, dy: -255 }, { type: 'arponIntegrado', role: 'turret', dx: 150, dy: 255 },
      ],
      mines: { every: 20, count: 8 },
      scream: { every: 16, charge: 1.2, duration: 4, range: 1300 },
      charge: { every: 18, warn: 1.5, speed: 600, time: 1.1, dmg: 45 },
    },
  },
});

// Orden del códice: los enemigos normales y después los jefes. (Los jefes NO van en enemyOrder: son el selector de
// pruebas y la prueba de rendimiento, que generan muchos de cada tipo.)
G.data.codexOrder = G.data.enemyOrder.concat(['leviatan', 'behemot']);

G.data.codex.leviatan = 'Manta de metal vivo del tamaño de una estación. Solo su núcleo es vulnerable y solo lo abre un instante: las placas lo protegen, el haz avisa antes de barrer.';
G.data.codex.behemot = 'Evolución del Leviatán: tres núcleos y una armadura que vuelve a crecer a los 20 s. Grita para apagar tus sistemas y embiste en línea recta.';

// =====================================================================================================
// Fase 9 — Acto IV: Legionario III, Progenitoras y Corazón Oscuro (DISENO.md 3.4 y 3.5)
// =====================================================================================================
Object.assign(G.data.enemies, {
  // ---------- Legionario III — Heraldo (niveles 14-16) ----------
  // Igual que la Réplica (mejor nave del jugador, con todo) y además regenera casco en combate (fracción por segundo).
  legionario3: {
    name: 'Heraldo', title: 'Legionario III — Heraldo', shape: 'legionario', color: '#ff5a9a',
    radius: 16, hp: 234, speed: 320, accel: 640, turnRate: 450,
    contactDmg: 10, credits: 600, threat: true, mini: true,
    ai: 'legion', keepDistance: [340, 500],
    legion: { mirror: true, dmgFactor: 0.3, fire: [1.2, 0.9], missileRange: 900, regen: 0.01 },
  },

  // Vórtice-ancla (misión 16): Vórtice gigante e inmóvil que mantiene atrapada a Asil.
  vorticeAncla: {
    name: 'Vórtice-ancla', shape: 'vortice', color: '#c07dff',
    radius: 30, hp: 420, speed: 0, accel: 0, turnRate: 60,
    contactDmg: 10, credits: 80, threat: true,
    ai: 'drifter', ability: 'vortex',
    vortex: { interval: 9, firstDelay: 3, radius: 300, duration: 6, warn: 1, range: 1100 },
  },

  // ---------- Partes de las Progenitoras ----------
  // Útero de la Alfa: produce Matrices Enjambre y Artilleras; protege al corazón mientras viva.
  uteroAlfa: {
    name: 'Útero', shape: 'placa', color: '#e06aff', role: 'plate',
    radius: 48, hp: 600, speed: 0, accel: 0, turnRate: 0, contactDmg: 0, noContact: true, credits: 60,
    ai: 'inert', ability: 'spawner',
    spawner: { groups: [{ type: 'matrizEnjambre', count: 1, interval: 28, max: 2 }, { type: 'matrizArtillera', count: 1, interval: 45, delay: 12, max: 1 }],
      max: 3, open: 1.2, openDmg: 1.5, wakeRadius: 1400 },
  },
  corazonAlfa: {
    name: 'Corazón de la Alfa', shape: 'nucleo', color: '#ff4a6a', role: 'core',
    radius: 70, hp: 3000, speed: 0, accel: 0, turnRate: 0, contactDmg: 0, noContact: true, credits: 800, ai: 'inert',
  },
  // Torreta Lumen: haz continuo como el del Lumen, pegada al casco.
  torretaLumen: {
    name: 'Torreta Lumen', shape: 'torreta', color: '#ff3fd0', role: 'turret',
    radius: 16, hp: 140, speed: 0, accel: 0, turnRate: 120, contactDmg: 0, noContact: true, credits: 25,
    ai: 'turret', ability: 'beam',
    beam: { on: 3, off: 4, warm: 0.5, dps: 20, turnRate: 55, delay: 0.35, length: 750, width: 6, color: '#ff3fd0' },
  },
  // Faro-ancla de la Beta: mientras viva alguno, el escudo global la protege. Se regeneran a los 15 s.
  faroAncla: {
    name: 'Faro-ancla', shape: 'placa', color: '#7dd8ff', role: 'plate',
    radius: 36, hp: 450, speed: 0, accel: 0, turnRate: 0, contactDmg: 0, noContact: true, credits: 40, ai: 'inert',
  },
  corazonBeta: {
    name: 'Corazón de la Beta', shape: 'nucleo', color: '#ff6aa8', role: 'core',
    radius: 62, hp: 2600, speed: 0, accel: 0, turnRate: 0, contactDmg: 0, noContact: true, credits: 800, ai: 'inert',
  },
  corazonReina: {
    name: 'Corazón Oscuro', shape: 'nucleo', color: '#b04aff', role: 'core',
    radius: 78, hp: 4200, speed: 0, accel: 0, turnRate: 0, contactDmg: 0, noContact: true, credits: 2000, ai: 'inert',
  },
  // Cordón (fase 3 de la Reina): hay que destruirlos para dejar el núcleo al descubierto.
  cordon: {
    name: 'Cordón', shape: 'placa', color: '#d06aff', role: 'plate',
    radius: 34, hp: 500, speed: 0, accel: 0, turnRate: 0, contactDmg: 0, noContact: true, credits: 50, ai: 'inert',
  },

  // ---------- Progenitora Alfa (nivel 13) ----------
  // 4 úteros de 600 que producen Matrices; al destruirlos queda expuesto el corazón (3000). Anillo de 8 torretas Lumen.
  progenitoraAlfa: {
    name: 'Progenitora Alfa', shape: 'progenitora', color: '#d04aa0',
    radius: 620, hp: 1, speed: 12, accel: 14, turnRate: 6,
    contactDmg: 0, noContact: true, noHit: true, credits: 1500, threat: true,
    ai: 'boss', ability: 'bossFx',
    boss: {
      kind: 'progenitora', coreRule: 'plates', regen: 1e9, phases: [0.6, 0.25], enrage: 1.3, keep: 900, shell: { count: 6 },
      parts: [
        { type: 'corazonAlfa', role: 'core', index: 0, dx: 0, dy: 0 },
        { type: 'uteroAlfa', role: 'plate', guard: 0, dx: 230, dy: -230 }, { type: 'uteroAlfa', role: 'plate', guard: 0, dx: 230, dy: 230 },
        { type: 'uteroAlfa', role: 'plate', guard: 0, dx: -230, dy: -230 }, { type: 'uteroAlfa', role: 'plate', guard: 0, dx: -230, dy: 230 },
        ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ type: 'torretaLumen', role: 'turret', dx: Math.round(Math.cos(i * Math.PI / 4) * 440), dy: Math.round(Math.sin(i * Math.PI / 4) * 440) })),
      ],
    },
  },

  // ---------- Progenitora Beta (nivel 15): un Leviatán incubándose ----------
  // Escudo global: el corazón solo es vulnerable mientras estén destruidos sus 3 Faros-ancla (se regeneran a los 15 s).
  // Si se tarda más de 6 min eclosiona un Leviatán adicional.
  progenitoraBeta: {
    name: 'Progenitora Beta', shape: 'progenitora', color: '#6aa0ff',
    radius: 560, hp: 1, speed: 16, accel: 18, turnRate: 8,
    contactDmg: 0, noContact: true, noHit: true, credits: 1500, threat: true,
    ai: 'boss', ability: 'bossFx',
    boss: {
      kind: 'progenitora', coreRule: 'plates', regen: 15, phases: [0.6, 0.25], enrage: 1.4, keep: 850, shell: { count: 6 },
      hatch: { at: 360 },
      parts: [
        { type: 'corazonBeta', role: 'core', index: 0, dx: 0, dy: 0 },
        { type: 'faroAncla', role: 'plate', guard: 0, dx: 400, dy: 0 },
        { type: 'faroAncla', role: 'plate', guard: 0, dx: -200, dy: -346 },
        { type: 'faroAncla', role: 'plate', guard: 0, dx: -200, dy: 346 },
        { type: 'torretaEspina', role: 'turret', dx: 220, dy: -180 }, { type: 'torretaEspina', role: 'turret', dx: 220, dy: 180 },
        { type: 'torretaEspina', role: 'turret', dx: -220, dy: -80 }, { type: 'torretaEspina', role: 'turret', dx: -220, dy: 80 },
      ],
      spores: { every: 8, count: 7, fan: 80, speed: 220, dmg: 6, color: '#d4ff4a', slowMult: 0.6, slowDuration: 3 },
      strains: { every: 13, count: 6, max: 20 },
      vortex: { every: 22, max: 1 },
    },
  },

  // ---------- Corazón Oscuro — la Progenitora Reina (nivel 17, jefe final) ----------
  // Fase 1 Coraza: úteros + faros-ancla + torretas Lumen. Fase 2 Despertar: oscuridad y Acechadores. Fase 3 Colapso:
  // absorbe a sus criaturas para curarse, aparecen cordones que protegen el núcleo hasta destruirlos.
  corazonOscuro: {
    name: 'Corazón Oscuro', shape: 'progenitora', color: '#b04aff',
    radius: 700, hp: 1, speed: 10, accel: 12, turnRate: 5,
    contactDmg: 0, noContact: true, noHit: true, credits: 4000, threat: true,
    ai: 'boss', ability: 'bossFx',
    boss: {
      kind: 'progenitora', coreRule: 'plates', regen: 1e9, phases: [0.6, 0.25], enrage: 1.4, keep: 950, shell: { count: 6 },
      parts: [
        { type: 'corazonReina', role: 'core', index: 0, dx: 0, dy: 0 },
        { type: 'uteroAlfa', role: 'plate', guard: 0, dx: 260, dy: -240 }, { type: 'uteroAlfa', role: 'plate', guard: 0, dx: 260, dy: 240 },
        { type: 'uteroAlfa', role: 'plate', guard: 0, dx: -260, dy: -240 }, { type: 'uteroAlfa', role: 'plate', guard: 0, dx: -260, dy: 240 },
        { type: 'faroAncla', role: 'plate', guard: 0, dx: 440, dy: 0, regen: 15, untilPhase: 2 },
        { type: 'faroAncla', role: 'plate', guard: 0, dx: -220, dy: -380, regen: 15, untilPhase: 2 },
        { type: 'faroAncla', role: 'plate', guard: 0, dx: -220, dy: 380, regen: 15, untilPhase: 2 },
        ...[0, 1, 2, 3].map((i) => ({ type: 'torretaLumen', role: 'turret', dx: Math.round(Math.cos(i * Math.PI / 2 + 0.4) * 520), dy: Math.round(Math.sin(i * Math.PI / 2 + 0.4) * 520) })),
        // Cordones de la fase 3
        ...[0, 1, 2, 3].map((i) => ({ type: 'cordon', role: 'plate', guard: 0, phase: 3, regen: 1e9, dx: Math.round(Math.cos(i * Math.PI / 2 + 0.8) * 300), dy: Math.round(Math.sin(i * Math.PI / 2 + 0.8) * 300) })),
      ],
      spores: { every: 9, count: 9, fan: 90, speed: 230, dmg: 7, color: '#d4ff4a', slowMult: 0.6, slowDuration: 3 },
      strains: { every: 12, count: 8, max: 24 },
      stalkers: { every: 12, max: 4, phase: 2 },
      absorb: { every: 5, radius: 650, heal: 60, phase: 3 },
      pulse: { every: 11, count: 2, speed: 380, duration: 5 },
    },
  },
});

G.data.codexOrder = G.data.codexOrder.concat(['legionario3', 'progenitoraAlfa', 'progenitoraBeta', 'corazonOscuro']);
Object.assign(G.data.codex, {
  legionario3: 'Heraldo. La copia más perfecta de tu mejor nave, con sus mejoras, armas y vants. Su casco se regenera en pleno combate.',
  progenitoraAlfa: 'La primera gran nodriza. Sus cuatro úteros paren Matrices; cuando caen, el corazón queda al descubierto. Un anillo de torretas Lumen la defiende.',
  progenitoraBeta: 'Un Leviatán incubándose. Su escudo global solo cae si destruyes sus tres Faros-ancla a la vez. Tarda seis minutos en eclosionar.',
  corazonOscuro: 'La Reina. Combina las defensas de las Progenitoras, apaga la luz del escenario y se cura con sus propias criaturas. Para detenerla hay que destrozar su corazón a disparos.',
});

;

// ---- js/data/maps.js ----
// Definición de mapas. Coordenadas de mundo: (0,0) esquina superior izquierda, (w,h) inferior derecha.
// kind de POI: wreck (restos), beacon (baliza), jump (punto de salto), station (estación).
G.data = G.data || {};

G.data.maps = {
  // Mapa del simulador de combate (y de las pruebas). Los mapas de las misiones están en js/data/missions/.
  sandbox: {
    w: 8000, h: 8000, seed: 4242, tokens: 0,
    start: { x: 4000, y: 4000 },
    radar: true,
    asteroids: { count: 240, clusters: 7, minR: 16, maxR: 85 },
    pois: [
      { id: 'corvus',   kind: 'wreck',   label: 'Restos de Corvus',  x: 5600, y: 2500 },
      { id: 'baliza',   kind: 'beacon',  label: 'Baliza abandonada', x: 1500, y: 1800 },
      { id: 'estacion', kind: 'station', label: 'Estación minera',   x: 1400, y: 6400 },
      { id: 'salto',    kind: 'jump',    label: 'Punto de salto',    x: 7300, y: 7200, discovered: true },
    ],
    pickups: [
      { kind: 'repair',  x: 4500, y: 3500, value: 25 },
      { kind: 'repair',  x: 2200, y: 5200, value: 25 },
      { kind: 'credits', x: 3000, y: 4700, value: 50 },
      { kind: 'credits', x: 6400, y: 5200, value: 50 },
      { kind: 'credits', x: 1600, y: 2000, value: 100 },
    ],
  },
};

// Mundo ampliado y carga por cuadros. Coordenadas: cada mapa define su ZONA DE MISIÓN (w × h, con (0,0) arriba a la izquierda);
// alrededor hay un anillo explorable de `margin` cuadros por lado (coordenadas negativas o mayores que w/h).
G.data.world = {
  cell: 500,              // lado de un cuadro (px)
  margin: 20,             // cuadros explorables fuera de la zona de misión, por cada lado
  activeRadius: 5,        // cuadros cargados alrededor del jugador: 5 a cada lado = 11 × 11 (jugador al centro)
  graceSec: 10,           // s de margen al cruzar la línea roja antes de que el piloto automático tome el mando
  recallInset: 1500,      // el piloto automático lleva la nave hasta esta distancia dentro de la línea roja (px)
  recallDone: 1000,       // ...y devuelve el mando al estar a esta distancia dentro (px)
  hardPad: 4000,          // tope duro: la nave no puede pasar de la línea roja + esto
  maxDormant: 120,        // memoria: enemigos simples guardados (al pasar el tope se borran los más lejanos)
  outerAsteroidDensity: 0.5,  // densidad de asteroides del anillo exterior respecto a la zona de misión
  outerAsteroidMax: 2500,     // tope de asteroides del anillo exterior
  // Contenido disperso del anillo (se genera una vez por cuadro, de forma determinista, al entrar en los 11 × 11)
  wild: { credits: 0.10, repair: 0.025, enemies: 0.12, safeCells: 3 },
  wildCredits: [25, 50, 75, 100],
  // Enemigos simples del anillo: id, nivel mínimo de misión y peso
  wildEnemies: [
    { id: 'strain', minLevel: 1, weight: 5 },
    { id: 'espina', minLevel: 1, weight: 4 },
    { id: 'cardo', minLevel: 3, weight: 3 },
    { id: 'acechador', minLevel: 5, weight: 2 },
    { id: 'hidra', minLevel: 6, weight: 1 },
  ],
  tokensDefault: 1,       // fichas coleccionables por mapa (si el mapa no define `tokens`)
  tokenReward: null,      // PENDIENTE: id de la nave que se desbloquea con todas las fichas (ver G.Progress.tokenCount)
  bigMapCells: 25,        // cuadros que abarca el mapa grande (M), centrado en el jugador
};
// Total de fichas del juego (suma de los mapas de misión que las tienen).
G.data.tokenTotal = function () {
  let n = 0;
  for (const id in G.data.maps) { const t = G.data.maps[id].tokens; n += t === undefined ? G.data.world.tokensDefault : t; }
  return n;
};

// Aspecto de cada tipo de POI en mapas e indicadores.
G.data.poiStyle = {
  wreck:   { color: '#ff7b5c', icon: 'x' },
  beacon:  { color: '#ffd36b', icon: 'o' },
  jump:    { color: '#6fb7ff', icon: 'ring' },
  station: { color: '#9fffb0', icon: 'square' },
  bio:     { color: '#e080ff', icon: 'o' },
  ruin:    { color: '#ff9a6a', icon: 'x' },
  shard:   { color: '#ffe38f', icon: 'o' },
};

G.data.pickupStyle = {
  repair:  { color: '#5dff8a', label: '+' },
  credits: { color: '#ffd36b', label: '$' },
  item:    { color: '#6fe6ff', label: '◆' },
  research: { color: '#c99bff', label: 'I' },
  plan:    { color: '#ff9ad5', label: 'P' },
};

G.data.itemNames = {
  cajaNegra: 'Caja negra de ALDE',
  cajaJaktfalk: 'Caja negra de escuadra Jaktfalk',
  planoColmena: 'Fragmento de plano (Colmena)',
  planoBastion: 'Fragmento de plano (Bastión)',
  muestra: 'Muestra biológica',
  piezaAxion: 'Pieza de investigación Axion',
  contenedor: 'Contenedor de chatarra',
  hielo: 'Cubo de hielo',
  ficha: 'Ficha coleccionable',
};

;

// ---- js/data/campaign.js ----
// Catálogo de misiones de la campaña (DISENO.md 6), tal como se ve en el hangar.
// Aquí solo hay lo que necesitan el hangar y la economía (orden, requisitos y recompensas).
// El contenido jugable de cada misión (mapa, pasos, oleadas, diálogos) va en la Fase 6, en
// G.data.missionDefs[id]: una misión del catálogo se puede lanzar en cuanto tiene su definición.
//   kind     : main (principal) · rest (descanso)
//   level    : nivel de la misión (escalado de enemigos, DISENO.md 3)
//   requires : misiones que hay que completar antes
//   rewards  : { credits, freeUpgrade: 'systems' (nivel 1 gratis en la nave equipada), flags: { ... } }
//              Las naves no se dan aquí: se desbloquean solas según G.data.ships[id].unlock.
G.data = G.data || {};

G.data.campaign = [
  // Acto I — Contacto
  { id: 'm01', label: '1',  act: 1, kind: 'main', level: 1,  title: 'Señal perdida',
    desc: 'Encuentra a la patrulla Corvus, desaparecida. Después, huye al punto de salto o aguanta 6 oleadas.',
    rewards: { credits: 800 } },
  { id: 'm02', label: '2',  act: 1, kind: 'main', level: 2,  title: 'Cinturón de Kuiper',
    desc: 'Las escuadras enviadas por ALDE quedaron incomunicadas. Recorre tres puntos de búsqueda y transmíteles las coordenadas de regreso bajo el acoso de los hostiles.',
    rewards: { credits: 1200 } },
  { id: 'd1',  label: 'D1', act: 1, kind: 'rest', level: 2,  title: 'BISMO y campo de pruebas',
    desc: 'Lleva las muestras a BISMO, prueba tu puntería con las dianas de Farlon y los vants en el simulador.',
    rewards: { credits: 300, freeUpgrade: 'systems' } },
  { id: 'm03', label: '3',  act: 1, kind: 'main', level: 3,  title: 'Escolta del Obregon',
    desc: 'Adéntrate en la zona y escolta al transporte Obregon mientras evacua las estaciones, defendiéndolo de las oleadas.',
    rewards: { credits: 1500 } },
  // Acto II — La amenaza crece
  { id: 'm04', label: '4',  act: 2, kind: 'main', level: 4,  title: 'Rastro Axion I',
    desc: 'Recupera 3 de las 6 piezas de investigación. Hay fragmentos de plano escondidos.',
    rewards: { credits: 1800 } },
  { id: 'm05', label: '5',  act: 2, kind: 'main', level: 5,  title: 'Rastro Axion II',
    desc: 'Recupera las piezas restantes en un campo de minas. Cuidado con el Vástago.',
    rewards: { credits: 2200 } },
  { id: 'm06', label: '6',  act: 2, kind: 'main', level: 6,  title: 'Contra el reloj',
    desc: 'Llega hasta el Leviatán y destrúyelo antes de que termine de cargar su disparo.',
    rewards: { credits: 2500 } },
  { id: 'm07', label: '7',  act: 2, kind: 'main', level: 7,  title: 'Defensa de Halcón-3',
    desc: 'Protege la base durante 8 oleadas, con Matrices Artilleras incluidas.',
    rewards: { credits: 3000 } },
  { id: 'm08', label: '8',  act: 2, kind: 'main', level: 8,  title: 'Red de Faros',
    desc: 'Reactiva 4 estaciones-faro para devolver la energía a la Tierra.',
    rewards: { credits: 3200 } },
  { id: 'd2',  label: 'D2', act: 2, kind: 'rest', level: 8,  title: 'Ecos',
    desc: 'Patrulla tranquila por un campo de restos. Transmisiones que no son humanas.',
    rewards: { credits: 500 } },
  // Acto III — Aliados
  { id: 'm09', label: '9',  act: 3, kind: 'main', level: 9,  title: 'Gemelos',
    desc: 'Destruye dos Leviatanes. Una nave desconocida se une al combate.',
    rewards: { credits: 4000 } },
  { id: 'd3',  label: 'D3', act: 3, kind: 'rest', level: 9,  title: 'El emisario',
    desc: 'Asil explica la guerra de su pueblo contra los Incursores.',
    rewards: { credits: 0, flags: { asil: true } } },
  { id: 'm10', label: '10', act: 3, kind: 'main', level: 10, title: 'Hielo para Halcón-3',
    desc: 'Rompe asteroides helados y entrega 20 cubos de hielo en la base.',
    rewards: { credits: 3500 } },
  { id: 'm11', label: '11', act: 3, kind: 'main', level: 11, title: 'Behemot',
    desc: 'Destruye al Behemot. Los enemigos de este nivel son endurecidos.',
    rewards: { credits: 5000 } },
  // Acto IV — El Espacio Oscuro
  { id: 'm12', label: '12', act: 4, kind: 'main', level: 12, title: 'Emboscada',
    desc: 'Sobrevive a 8 oleadas en el Espacio Oscuro junto a Asil.',
    rewards: { credits: 5500 } },
  { id: 'm13', label: '13', act: 4, kind: 'main', level: 13, title: 'Progenitora Alfa',
    desc: 'Destruye la primera gran nodriza.',
    rewards: { credits: 7000 } },
  { id: 'm14', label: '14', act: 4, kind: 'main', level: 14, title: 'El Archivo',
    desc: 'Explora las ruinas y activa 4 terminales. El Heraldo custodia el último.',
    rewards: { credits: 6000 } },
  { id: 'm15', label: '15', act: 4, kind: 'main', level: 15, title: 'Progenitora Beta',
    desc: 'Destruye la Progenitora Beta antes de que eclosione el Leviatán.',
    rewards: { credits: 8000 } },
  { id: 'm16', label: '16', act: 4, kind: 'main', level: 16, title: 'Sin Asil',
    desc: 'Destruye 5 Vórtices-ancla sin ayuda de Asil mientras llega un Heraldo.',
    rewards: { credits: 7000 } },
  { id: 'm17', label: '17', act: 4, kind: 'main', level: 17, title: 'Corazón Oscuro',
    desc: 'Destruye a la Reina con toda la flota humana y Asil.',
    rewards: { credits: 0, flags: { ending: true } } },
];

// Cada misión requiere la anterior de la lista.
G.data.campaign.forEach((m, i) => { if (!m.requires) m.requires = i ? [G.data.campaign[i - 1].id] : []; });

// Misiones secundarias repetibles (DISENO.md 6.S): disponibles tras la misión 3, nunca bloquean la campaña y se pueden
// jugar tantas veces como se quiera (cobran en cada victoria). Su nivel es el del progreso del jugador y la recompensa
// sube con él: credits + perLevel × (nivel − 3).
G.data.campaign.push(
  { id: 's1', label: 'S1', act: 0, kind: 'side', level: 'progress', repeatable: true, requires: ['m03'], title: 'Chatarreo',
    desc: 'Recoge 15 contenedores de chatarra en cuatro minutos. Patrullas ligeras por la zona.',
    rewards: { credits: 500, perLevel: 60 } },
  { id: 's2', label: 'S2', act: 0, kind: 'side', level: 'progress', repeatable: true, requires: ['m03'], title: 'Escolta de carguero',
    desc: 'Protege al carguero Bruma, lento y sin armas, hasta su punto de entrega.',
    rewards: { credits: 600, perLevel: 70 } },
  { id: 's3', label: 'S3', act: 0, kind: 'side', level: 'progress', repeatable: true, requires: ['m03'], title: 'Cacería',
    desc: 'Destruye una nodriza instalada en el sector (la que toque según tu progreso).',
    rewards: { credits: 700, perLevel: 80 } },
  { id: 's4', label: 'S4', act: 0, kind: 'side', level: 'progress', repeatable: true, requires: ['m03'], title: 'Desafío de pilotaje',
    desc: 'Circuito de doce anillos entre asteroides, sin armas. Bonus de créditos según el tiempo.',
    rewards: { credits: 300, perLevel: 30 } },
  { id: 's5', label: 'S5', act: 0, kind: 'side', level: 'progress', repeatable: true, requires: ['m03'], title: 'Supervivencia',
    desc: 'Oleadas sin fin durante cinco minutos. 150 créditos por cada minuto aguantado.',
    rewards: { credits: 300, perLevel: 40 } },
  { id: 's6', label: 'S6', act: 0, kind: 'side', level: 'progress', repeatable: true, requires: ['m03'], title: 'Duelo con legionarios',
    desc: 'Oleadas sin fin de legionarios que copian naves, mejoras, habilidades y vants.',
    rewards: { research: 0 }, rewardNote: 'créditos por cada legionario destruido' },
);

G.data.actNames = { 0: 'Misiones secundarias', 1: 'Acto I — Contacto', 2: 'Acto II — La amenaza crece', 3: 'Acto III — Aliados', 4: 'Acto IV — El Espacio Oscuro' };

// Salida de entrenamiento, siempre disponible: oleadas infinitas en el mapa de pruebas.
// Da los créditos de las bajas y de los objetos recogidos. Es PROVISIONAL hasta que haya misiones jugables;
// después puede quedarse como modo de práctica o convertirse en el modo Supervivencia (Fase 9).
G.data.simulator = {
  id: 'sim', label: 'SIM', title: 'Simulador de combate', kind: 'sim',
  desc: 'Oleadas sin fin para entrenar y conseguir créditos. Los enemigos escalan con tu progreso en la campaña. ' +
    'Sal cuando quieras desde la pausa (Esc): te quedas con todo lo conseguido.',
  map: 'sandbox', waveSet: 'arena',
  // Objetivos de exploración opcionales mientras llegan las oleadas (no terminan la salida).
  steps: [
    { type: 'findPoi', poi: 'corvus', text: 'Escanea el área (F) para localizar a la patrulla Corvus' },
    { type: 'reachArea', poi: 'corvus', r: 260, text: 'Investiga los restos de Corvus' },
    { type: 'collect', item: 'cajaNegra', spawn: [{ poi: 'corvus', dx: 110, dy: -60 }], text: 'Recoge la caja negra' },
    { type: 'reachArea', poi: 'salto', r: 200, text: 'Dirígete al punto de salto' },
    { type: 'toast', msg: '¡Objetivo cumplido!', color: '#9fffb0' },
    { type: 'freeRoam', text: 'Sector completado — exploración libre' },
  ],
};

// Definiciones jugables de las misiones (motor de misiones, js/mission/mission.js). Cada misión del
// catálogo se puede lanzar en cuanto tiene la suya; están en js/data/missions/.
G.data.missionDefs = G.data.missionDefs || {};

G.data.missionById = function (id) {
  if (id === 'sim') return G.data.simulator;
  return G.data.campaign.find((m) => m.id === id) || null;
};

;

// ---- js/data/progression.js ----
// Progresión y guardado (Fase 5): partida nueva, dificultad y fragmentos de plano.
G.data = G.data || {};

// Dificultad (DISENO.md 9, Fase 10). Multiplica el daño de los enemigos.
G.data.difficulty = {
  easy:   { name: 'Fácil',   enemyDmg: 0.7 },
  normal: { name: 'Normal',  enemyDmg: 1 },
  hard:   { name: 'Difícil', enemyDmg: 1.3 },
};
G.data.difficultyOrder = ['easy', 'normal', 'hard'];

// Puntos de investigación: segunda moneda. Están escondidos en los mapas (solo los revela el escaneo, F) y los dan
// las misiones.
G.data.research = {
  perMap: 5, value: 4,          // depósitos ocultos en la zona de misión de cada mapa
  wildChance: 0.03, wildValue: 3,   // probabilidad por cuadro del anillo exterior
  mainBase: 10, perLevel: 2,    // recompensa de misión principal: mainBase + perLevel × nivel
  side: 8,                      // recompensa de las secundarias (un mapa puede fijar rewards.research)
};

// Objetos de misión que son fragmentos de plano -> nave que desbloquean.
G.data.fragmentItems = {
  planoColmena: 'colmena',
  planoBastion: 'bastion',
};

// Estado de una partida nueva. Es también el "esquema" del guardado: al cargar,
// los campos que falten en un guardado antiguo se rellenan con estos valores.
G.data.newSave = function () {
  return {
    version: 1,
    credits: 0,
    research: 0,                         // puntos de investigación
    completed: [],                       // ids de misiones completadas
    ships: ['vigia'],                    // naves compradas
    currentShip: 'vigia',
    upgrades: {},                        // { shipId: { weapons, hull, engines, systems } }
    plans: {},                           // { clave de plano: unidades } (G.data.plans)
    drones: { owned: { avispa: 0 }, equipped: 'avispa' },   // owned[tipo] = vants extra comprados (0 = 1 vant)
    logs: {},                            // bitácoras desbloqueadas { id: true } (G.data.logs)
    tokens: [],                          // ids de fichas coleccionables conseguidas (anillo exterior de cada mapa)
    codex: {},                           // { enemyId: bajas } (una entrada aparece con la primera baja)
    flags: {},                           // desbloqueos de historia (p. ej. asil)
    options: { showHint: true, difficulty: 'normal', volume: 0.6, keys: {} },
    stats: { kills: 0, sorties: 0 },
    records: { survival: { time: 0, wave: 0 } },   // modo Supervivencia (post-juego)
  };
};

;

// ---- js/data/logs.js ----
// Bitácoras: textos de lore que se desbloquean con objetos opcionales. Se guardan en `data.logs` (G.Progress.bankSortie).
// PROVISIONAL: textos de relleno hasta que se escriban los definitivos. Aún no hay pantalla para leerlas.
G.data = G.data || {};

// Objeto del inventario de la salida -> id de bitácora que desbloquea.
G.data.logItems = { cajaNegra: 'alde' };

G.data.logs = {
  alde: {
    title: 'Bitácora del Módulo ALDE',
    text: 'PROVISIONAL. Registro recuperado de la caja negra del módulo de investigación ALDE, destruido mientras se alejaba de Freya II ' +
          'para las pruebas de motores de pulsos y partículas Axión.',
  },
};

;

// ---- js/data/missions/m01.js ----
// Misión 1 — Señal perdida (Acto I). Cap. Maurice Lendin busca el módulo de investigación ALDE desde la estación Freya II
// (cmdte. Ofelia Blommor). Mapa de 16 × 32 cuadros de 500 px; radar apagado por guion.
//
// NOMENCLATURA DE COORDENADAS DEL NIVEL (cuadros, no píxeles): el punto 0×0 es la esquina INFERIOR IZQUIERDA y crece como el plano
// cartesiano (derecha = X, arriba = Y). El motor usa píxeles con Y hacia abajo: px(X) y py(Y) convierten. Para que 8×24 sea el
// centro de un cuadro habría que sumar 0,5; aquí son los PUNTOS de la cuadrícula (6×0 = 3000 px desde la izquierda, en el borde inferior).
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};

(function () {
  const CELL = 500, W = 16 * CELL, H = 32 * CELL;
  const px = (X) => X * CELL, py = (Y) => H - Y * CELL;
  const at = (X, Y) => ({ x: px(X), y: py(Y) });

  G.data.maps.m01 = {
    w: W, h: H, seed: 101,
    start: at(6, 0),
    radar: false,
    scanRange: 1500,      // el escáner solo ve a 3 cuadros (por defecto 2500 px)
    wildEnemies: false,   // solo hay Strains y los gestiona el director (paso strainField), no los del anillo exterior
    asteroids: { count: 260, clusters: 9, minR: 16, maxR: 70 },
    // Los restos cambian de sitio en cada partida (se conservan al reintentar): suben de esquirla en esquirla y ALDE queda siempre lo
    // más arriba. Rangos en cuadros; la zona de búsqueda (`ultima`) queda un cuadro por debajo de la primera esquirla.
    layout(map, sortie) {
      const r = (a, b) => a + Math.random() * (b - a), cl = (v, a, b) => Math.max(a, Math.min(b, v));
      let L = sortie.m01Layout;
      if (!L) {
        const ay = r(27.5, 30), ax = r(5, 11);
        const y3 = ay - r(3, 5), x3 = cl(ax + r(-4, 4), 2, 14);
        const y1 = r(6, 9), x1 = r(3, 13);
        const y2 = (y1 + y3) / 2 + r(-1, 1), x2 = cl((x1 + x3) / 2 + r(-3, 3), 2, 14);
        L = sortie.m01Layout = {
          esq1: [x1, y1], esq2: [x2, y2], esq3: [x3, y3], alde: [ax, ay],
          ultima: [cl(x1 + r(-1, 1), 1.5, 14.5), y1 - r(0.8, 1.4)],
        };
      }
      for (const id in L) {
        const q = map.poi(id);
        q.x = px(L[id][0]); q.y = py(L[id][1]);
        map.clearAsteroids(q.x, q.y, 320);
      }
    },
    pois: [
      { id: 'ultima', kind: 'beacon', label: 'Última posición conocida de ALDE', ...at(4, 7), hidden: true, scanOnly: true },
      // Restos esquirlas: solo los descubre y hace brillar el escáner.
      { id: 'esq1', kind: 'shard', label: 'Restos esquirlas', ...at(4, 8),  hidden: true, scanOnly: true, glow: true },
      { id: 'esq2', kind: 'shard', label: 'Restos esquirlas', ...at(5, 14), hidden: true, scanOnly: true, glow: true },
      { id: 'esq3', kind: 'shard', label: 'Restos esquirlas', ...at(5, 20), hidden: true, scanOnly: true, glow: true },
      { id: 'alde', kind: 'wreck',  label: 'Módulo ALDE',      ...at(8, 24), hidden: true, scanOnly: true },
    ],
    pickups: [
      { kind: 'credits', ...at(3, 4),  value: 40 },
      { kind: 'repair',  ...at(7, 10), value: 30 },
      { kind: 'credits', ...at(6, 17), value: 60 },
      { kind: 'repair',  ...at(10, 20), value: 30 },
    ],
  };

  G.data.missionDefs.m01 = {
    map: 'm01',
    steps: [
      // 1) Intro por radio; SOLO al terminar aparece la zona de búsqueda (marca en el HUD y en el minimapa).
      { type: 'lockWeapons', on: true },
      { type: 'dialogue', id: 'intro' },
      { type: 'discover', poi: 'ultima' },
      { type: 'reachArea', poi: 'ultima', r: 500, label: 'última posición conocida de ALDE' },
      // 2) Escáner (F, alcance corto: 3 cuadros): las esquirlas solo brillan al escanear cerca. Cada rastro está más arriba que el anterior;
      //    ALDE, lo más arriba. La flecha hacia la siguiente zona solo sale al acabar el último diálogo de "found".
      { type: 'findPoi', poi: 'esq1', say: 'scan', text: 'Activa el escáner (F) para detectar las esquirlas' },
      { type: 'dialogue', id: 'found' },
      { type: 'findPoi', poi: 'esq2', text: 'Sigue el rastro: avanza y escanea (F)', hint: { poi: 'esq2', dy: 500 } },
      { type: 'findPoi', poi: 'esq3', text: 'Sigue el rastro: avanza y escanea (F)', hint: { poi: 'esq3', dy: 500 } },
      { type: 'findPoi', poi: 'alde', text: 'Avanza y escanea (F): el rastro lleva a ALDE', hint: { poi: 'alde', dy: 500 } },
      { type: 'reachArea', poi: 'alde', r: 450, checkpoint: true, text: 'Acércate a los restos del Módulo ALDE' },
      // 3) La caja negra: el contador empieza al acabar el diálogo de los restos, en un círculo pequeño, y dura hasta después del
      //    primer impulso del perseguidor. El primer Strain aparece quieto y está a la vista al acabar la línea 6 del contacto.
      { type: 'dialogue', id: 'wreck' },
      { type: 'blackBoxEvent', poi: 'alde', r: 150, spawnAt: 6, after: 5, contactSay: 'contact', dist: 2100, showDist: 520, hpMult: 4,
        moveAtLine: 4, arriveAtLine: 6, unlockAtLine: 8,
        // Si tras el aviso de colisión el jugador dejó la zona y está a < approachDist px, el objeto avanza muy lento hacia él; si lo
        // toca, se corta el diálogo y suena `hitSay` (cañones en su línea hitUnlockAtLine).
        approachDist: 1500, hitSay: 'contactHit', hitUnlockAtLine: 2,
        osc: { chaseSpeed: 190, rushSpeed: 560, range: 520 } },
      // 4) Primer escaneo: solo los restos del primer Strain (esquirlas donde murió). Luego el segundo escaneo (F) muestra a todos los
      //    enemigos. Si el jugador muere a partir de aquí, se reintenta desde ANTES del segundo escaneo. Nada se congela.
      { type: 'dialogue', id: 'afterElite' },
      { type: 'shardsAtDeath', count: 2, id: 'resto' },
      { type: 'findPoi', poi: 'resto1', text: 'Escanea (F) los restos del contacto', hint: { poi: 'resto1' } },
      { type: 'dialogue', id: 'afterScan', skipWhen: 'scan' },   // F durante este diálogo lo salta y cuenta como el segundo escaneo
      { type: 'scanPulse', checkpoint: true, hideBlackBox: true },
      { type: 'wait', time: 0.5 },     // la onda del escáner recorre el mapa antes de que todo se ponga rojo
      { type: 'enableRadar' },
      { type: 'blips', count: 280, min: 1300, max: 4800, speed: 22 },
      { type: 'ambush', count: 10, min: 900, max: 1500 },
      { type: 'dialogue', id: 'horde', wait: false },
      // 5) Huida a la fila 0: llegan Strains individuales, hordas y dispersos (uno por cada fila que cruzas).
      { type: 'strainField', say: 'flee',
        cfg: { disperseAtY: [py(25), py(21), py(17), py(13), py(9), py(5), py(2.5)] } },
      { type: 'reachY', y: H - CELL, label: 'Regresa a la fila 0 (Freya II)', text: 'Regresa a la fila 0 (Freya II)' },
      // 6) Llega a la fila 0: motor experimental, propulsión sin control y misión cumplida.
      { type: 'propulsion', angle: Math.PI / 2, say: 'outro' },
      { type: 'wait', time: 7 },
    ],
    secondary: [
      // Si el jugador mata al primer Strain y vuelve, puede completar el contador: desbloquea la bitácora de ALDE.
      { id: 'cajaNegra', text: 'Recupera la caja negra de ALDE (desbloquea su bitácora)', credits: 150,
        step: { type: 'blackBox', poi: 'alde', r: 150, time: 40, item: 'cajaNegra' } },
    ],
  dialogues: {
    intro: [
      ['ofelia', 'Piloto, aquí la comandante Ofelia Blommor desde Freya2. Seguimos sin establecer comunicación con el módulo de investigación ALDE, continúe con la búsqueda.'],
      ['ofelia', 'Mueve la nave con W, A, S y D. Apuntas con el ratón: la nave gira, pero no cambia de rumbo. Acostúmbrate a la inercia.'],
      ['ofelia', 'Dirígete a una de sus posibles ubicaciones. Te la marco en el HUD.'],
      ['piloto', 'Recibido, comandante. En camino.'],
    ],
    scan: [
      ['ofelia', 'Si no hay nada utiliza un pulso de escaneo con F. He puesto en prioridad a la aleación del módulo.'],
    ],
    found: [
      ["sistema", 'Contacto... esquirlas metálicas detectadas, el patrón corresponde al casco de ALDE.'],
      ["piloto", 'Lendin a Freya II, el módulo está cerca.'],
      ["ofelia", 'Recibido, los sensores indican presencia de esquirlas más al frente.'],
    ],
    wreck: [
      ['piloto', 'Comandante, encontré el módulo.'],
      ['ofelia', 'Reporte el estado.'],
      ['piloto', 'Sin sobrevivientes, el módulo parece haber implosionado.'],
      ['ofelia', 'Recibido, recupera la caja negra. Necesitamos saber qué ha pasado aquí.']
    ],
    contact: [
      ['sistema', 'Firma desconocida aproximándose'],
      ['ofelia', 'Es una de las cápsulas de emergencia, confirme Capitán Lendin'],
      ['piloto', 'Eso parece, trataré de establecer comunicación'],
      ['sistema', 'Aviso: Colisión inminente con objeto, en 10..., 9...'],
      
      ['piloto', 'Comandante, el objeto empezó a acelerar a mi posición, ¡es mucho más grande que las cápsulas!'],
      ['ofelia', 'Recibio, esquive el asteroide y reanude la búsqueada'],
      ['piloto', '¡No es un asteroide! ¡Me persigue!'],
      ['sistema', 'Habilitando cañones, use click derecho para disparar.']
    ],
    // Alternativa: el objeto toca al jugador en mitad del contacto (reemplaza el resto de líneas).
    contactHit: [
      ['piloto', '¡El objeto me atacó!', 1.6],
      ['sistema', 'Habilitando cañones, use click derecho para disparar.']
    ],
    // Tras destruir al primer Strain: primero se escanean SUS restos y luego, con el segundo escaneo, toda el área.
    afterElite: [
      ['ofelia', 'Lendin, confirme estado'],
      ['piloto', 'Logré destruirlo, procedo a escanear...'],
    ],
    afterScan: [
      ['piloto', 'El objeto tenía incrustradas escombros de Alde, y una firma electromagnética partícular, enviando data'],
      ['ofelia', 'Piloto, escanee toda el área con énfasis en la firma, mis sensores detectan objetos similares en su zona']
    ],
    horde: [
      ['sistema', 'Radar activo. Contactos: 12... 48... 160... más de 300.'],
      ['piloto', 'Comandante... hay muchos más cerca, se dirigen hacia mi posición'],
      ['ofelia', 'Lo veo. Te daré el paquete de coordenadas para que retornes a Freyados. Sal de ahí.']
    ],
    flee: [
      ['ofelia', '¡Vienen hacia ti! ¡Muévete!'],
      ['ofelia', 'Utiliza SHIFT para un microimpulso.'],
    ],
    outro: [
      ['piloto', 'Paquetes recibidos, activado motor experimental de pulsos.'],
      ['ofelia', 'Recibido, mantenga la discreción sobre lo visto al llegar']
    ],
  },
  };
})();

;

// ---- js/data/missions/m02.js ----
// Misión 2 — Cinturón de Kuiper (Acto I). El resto de escuadras enviadas por ALDE desapareció y la interferencia de los hostiles impide
// mandarles los paquetes de coordenadas: hay que ir a 3 puntos de búsqueda y enviarlos desde allí (quedándose dentro del círculo).
// Los escombros (esquirlas) y las cajas negras solo aparecen con el escáner (F). En los asteroides hay Strains latentes.
// Los 3 puntos cambian de sitio en cada partida (se conservan al reintentar) y cada uno queda más arriba que el anterior.
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};

(function () {
  G.data.maps.m02 = {
    w: 12000, h: 12000, seed: 202,
    start: { x: 1200, y: 10800 },
    radar: true,
    wildEnemies: false,   // solo los enemigos del guion y los Strains del director
    scanRange: 1700,      // el escáner de un punto no debe descubrir el siguiente (los puntos distan > 1800 px en vertical)
    asteroids: { count: 650, clusters: 16, minR: 18, maxR: 110 },
    // Posiciones al azar en px (y de mundo crece hacia abajo): 1.º cerca del inicio, 2.º en medio, 3.º arriba del todo.
    layout(map, sortie) {
      const r = (a, b) => a + Math.random() * (b - a);
      let L = sortie.m02Layout;
      if (!L) {
        const x1 = r(3000, 6000), y1 = r(8600, 9500);
        const x2 = r(2500, 10000), y2 = r(4700, 5900);
        let x3 = r(2500, 10000); const y3 = r(1400, 2900);
        if (Math.abs(x3 - x2) < 2000) x3 = x2 < 6000 ? x2 + 2500 : x2 - 2500;
        L = sortie.m02Layout = { p1: [x1, y1], p2: [x2, y2], p3: [x3, y3] };
      }
      for (const id in L) {
        const q = map.poi(id);
        q.x = L[id][0]; q.y = L[id][1];
        map.clearAsteroids(q.x, q.y, 320);
        map.addPickup('item', q.x + 90, q.y - 60, 1, 'cajaJaktfalk', true);   // caja negra recogible, solo visible tras escanear
      }
    },
    pois: [
      { id: 'p1', kind: 'shard', label: 'Escombros del escuadrón', x: 4500, y: 8800, hidden: true, scanOnly: true, glow: true },
      { id: 'p2', kind: 'shard', label: 'Escombros del escuadrón', x: 6000, y: 6000, hidden: true, scanOnly: true, glow: true },
      { id: 'p3', kind: 'shard', label: 'Escombros del escuadrón', x: 6000, y: 3000, hidden: true, scanOnly: true, glow: true },
    ],
    pickups: [
      { kind: 'repair',  x: 3900, y: 8400, value: 30 },
      { kind: 'repair',  x: 6200, y: 5000, value: 30 },
      { kind: 'repair',  x: 8600, y: 6800, value: 30 },
      { kind: 'credits', x: 2000, y: 6800, value: 60 },
      { kind: 'credits', x: 7300, y: 3400, value: 80 },
      { kind: 'credits', x: 10400, y: 9800, value: 100 },
    ],
  };

  // Hostiles que llegan durante los envíos: pocos Strains mientras alguien habla, más (con moderación: es el nivel 2) en los silencios.
  const flow = {
    talk:  { every: [5, 8],   strains: [1, 1], espina: 0,   max: 3 },
    quiet: { every: [3.5, 5], strains: [2, 3], espina: 0.4, max: 8 },
  };

  G.data.missionDefs.m02 = {
    map: 'm02',
    steps: [
      // 1) Intro: enemigos desde la 4.ª línea; la primera Espina, tras "hostiles extraños detectados" (línea 6).
      { type: 'introFight', dialogue: 'intro', strainAt: 4, strains: 4, espinaAt: 6, espinas: 2, poi: 'p1' },
      // 2) Al destruir a los nuevos hostiles (Espinas): escaneo OBLIGATORIO (F) de sus restos, marcados con círculo y flecha. meetEnemy suena
      //    sin bloquear: si se escanea mientras habla, ya cuenta. Luego, primer punto: escanear (F) revela escombros, caja negra de
      //    Jaktfalk y Strains escondidos -> resto del diálogo.
      { type: 'scanPulse', say: 'meetEnemy', at: 'restos', zone: 200, text: 'Escanea (F) los restos del hostil' },
      { type: 'dialogue', id: 'meetAlloy' },   // recién tras escanear el jugador nota la aleación
      { type: 'reachArea', poi: 'p1', discover: false, r: 900, label: 'primer punto de búsqueda' },
      { type: 'hiddenStrains', count: 4, min: 500, max: 1600 },
      { type: 'findPoi', poi: 'p1', hint: { poi: 'p1' }, zone: 350, text: 'Escanea (F) la zona' },
      { type: 'strainField', cfg: { individualEvery: [22, 38], hordeEvery: [99999, 99999], rockChance: 0.8, maxAlive: 30 } },
      { type: 'dialogue', id: 'meetScan' },
      // 3) Segundo punto: envío del paquete (diálogo debris), F sobre los escombros y oleada.
      { type: 'reachArea', poi: 'p2', discover: false, r: 900, label: 'segundo punto de búsqueda' },
      // El contador sigue siempre que el jugador esté en el círculo, aunque haya hostiles o diálogos. Escanear durante el envío también vale
      // para el escaneo que viene después (el POI queda descubierto). debris dura ~18 s: quedan ~8 s de más acción.
      { type: 'channelFight', poi: 'p2', r: 350, time: 26, flow, events: [{ at: 0, say: 'debris' }] },
      { type: 'findPoi', poi: 'p2', hint: { poi: 'p2' }, zone: 350, text: 'Escanea (F) los escombros' },
      { type: 'wave', strains: 12, espinas: 3, min: 800, max: 1400, tag: 'ola', checkpoint: true },
      // 4) Tercer punto: tras vencer la oleada, envío final (signal).
      { type: 'reachArea', poi: 'p3', discover: false, r: 900, label: 'tercer punto de búsqueda', checkpoint: true },
      // Envío final: signalA -> hostiles -> signalB -> hostiles -> envío completo -> signalC (cierre: ahora sí Jaktfalk puede volver a Freya II).
      { type: 'channelFight', poi: 'p3', r: 350, time: 38, tag: 'final', flow, events: [
        { at: 0, say: 'signalA' },
        { at: 0.36, say: 'signalB' },
        { at: 1, say: 'signalC' },
      ] },
      { type: 'findPoi', poi: 'p3', hint: { poi: 'p3' }, zone: 350, text: 'Escanea (F) los escombros' },
      { type: 'strainField', cfg: { individualEvery: [70, 110], hordeEvery: [99999, 99999], rockChance: 0.8, maxAlive: 8 } },
      { type: 'wait', time: 3 },   // deja que el escaneo termine y la caja negra del último punto se recoja antes de la escena final
      { type: 'dialogue', id: 'outro', scene: true },
    ],
    secondary: [],
    dialogues: {
      intro: [
        ['ofelia', 'Cap. Lendin, vemos al resto de naves enviadas por ALDE, pero la comunicación es imposible.', 2.6],
        ['piloto', '¿Es por la misma interferencia que estoy captando?', 1.6],
        ['ofelia', 'Eso indican los datos de su último vuelo, los hostiles emiten un fuerte campo que interrumpe nuestra señal.', 2.8],
        ['ofelia', 'Busca a las escuadras en los puntos específicos y enviáles los paquetes de coordenadas.', 2.2],
        ['ofelia', '¡Apresúrate!, empezamos a ver menos emisiones de la escuadra.', 1.8],
        ['sistema', 'Aviso: hostiles extraños detectados', 1.6],
      ],
      meetEnemy: [
        ['piloto', 'Lendin a Freya II. Destruí a otro tipo de hostil, ¿me captan?'],
      ],
      meetAlloy: [
        ['piloto', 'Tiene trozos de la aleación de las naves, y hay esquirlas por todas partes'],
      ],
      meetScan: [
        ['sistema', 'Cuidado, parece haber hostiles ocultos en los asteroides.'],
        ['sistema', 'Mensaje de Ofelia: ve a las direcciones indicadas, rápido, otra nave ha caído'],
      ],
      debris: [
        ['piloto', 'Lendin a escuadra Jaktfalk, transmitiré el paquete de coordenadas, no aceleren sin él o irán sin rumbo al vacío.'],
        ['liza', '¡Alej...se de los asteroides. Boria t... tie...en en l.. mira, ¡atrás tuy...!'],
        ['piloto', 'Jaktfalk, respondan, ¡utilicen las coordenadas y salgan de allí!'],
      
      ],
      signalA: [
        ['piloto', 'Jaktfalk, estoy enviando las coordenadas, ¿me copian?'],
      ],
      signalB: [
        ['marco', 'Liza, sal de allí, el caso de Boria está expuesto, no hay nada por hacer.'],
        ['liza', '¡Desacopló su cabina, aún podemos ir por él!'],
        ['piloto', 'Salgan de allí, ¡ya!, veo una gran grupo de persecutores yendo a por ustedes.'],
      ],
      signalC: [
        ['liza', '...'],
        ['marco', 'Lo lamento Boria. Escuadra Jaktfalk retornando a Freya II.'],
      ],
      outro: [
        ['sistema', 'Mensaje de la comandante: Pulsos experimentales detectados, regrese ya capitán.'],
      ],
    },
  };
})();

;

// ---- js/data/missions/d1.js ----
// Nivel 3 (id `d1`, misión de descanso) — BISMO y campo de pruebas. Sin combate real (modo pacífico), en Freya II.
// Historia: el casco de Lendin y los de Liza y Marco (escuadra Jaktfalk) traen incrustaciones con la firma electromagnética de los
// "hostiles" (nombre provisional: aún no se sabe si son naves o formas de vida). Van al módulo BISMO (Biological Studies Module), donde la
// doctora Okafor extrae las muestras. Farlon (ingeniero de Freya II) se presenta, habla de los vants (se acoplan solo en el simulador) y manda al campo de tiro: dianas
// móviles y drones que imitan a Strains y Espinas. Después, el simulador de vants con otra ronda. Cierra Okafor: las muestras
// tienen comportamiento orgánico y la siguiente misión es destruir a una criatura y traer sus restos.
// Ritmo (ver docs/ai/niveles.md): cada diálogo ocurre al llegar/terminar algo y NUNCA con drones en pantalla; los drones aparecen al acabar de hablar.
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};

G.data.maps.halcon = {
  w: 10000, h: 8000, seed: 303,
  start: { x: 1400, y: 7000 },
  radar: true,
  wildEnemies: false,   // aquí no hay enemigos de verdad: solo las imitaciones de Farlon (dianas y drones)
  asteroids: { count: 140, clusters: 5, minR: 14, maxR: 50 },
  // Lugares FIJOS (no aleatorios), a propósito LEJOS entre sí: los diálogos suenan durante cada trayecto (la nave va a ~280 px/s).
  //   Freya II (inicio, suroeste) → BISMO (noreste, ~8000 px) → campo de tiro (norte-oeste, ~5500 px) → simulador (suroeste, ~4800 px).
  pois: [
    { id: 'estacion', kind: 'station', label: 'Estación Freya II',                     x: 1000, y: 7300, discovered: true },
    { id: 'bismo',    kind: 'beacon',  label: 'BISMO (Módulo de Estudios Biológicos)', x: 7500, y: 2200, discovered: true },
    { id: 'tiro',     kind: 'beacon',  label: 'Campo de tiro',                         x: 2000, y: 1800, discovered: true },
    { id: 'sim',      kind: 'beacon',  label: 'Simulador de vants',                    x: 3000, y: 6500, discovered: true },
  ],
  pickups: [],
  // Créditos sueltos por el camino para que ir de un sitio a otro compense. SOLO la primera vez que se juega el nivel
  // (sortie.firstTime lo pone G.App; sin él, como en las pruebas, salen): así no hay créditos infinitos.
  layout(map, sortie) {
    if (sortie.firstTime === false) return;
    const poi = (id) => map.poi(id), lerp = (a, b, t) => a + (b - a) * t;
    const legs = [['start', 'bismo', [0.2, 0.4, 0.6, 0.8]], ['bismo', 'tiro', [0.3, 0.65]], ['tiro', 'sim', [0.35, 0.7]]];
    const pt = (id) => (id === 'start' ? map.def.start : poi(id));
    let k = 0;
    for (const [from, to, ts] of legs) {
      const A = pt(from), B = pt(to);
      for (const t of ts) {
        const side = k % 2 ? 1 : -1, off = 160 + (k % 3) * 60;   // a un lado de la ruta, sin estorbar
        const dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy) || 1;
        const x = lerp(A.x, B.x, t) - (dy / len) * off * side, y = lerp(A.y, B.y, t) + (dx / len) * off * side;
        map.clearAsteroids(x, y, 80);
        map.addPickup('credits', x, y, 30 + (k % 3) * 10);
        k++;
      }
    }
  },
};

G.data.missionDefs.d1 = {
  map: 'halcon',
  steps: [
    // 1) Intro durante el vuelo a BISMO (que está lejos): las firmas en los cascos.
    { type: 'dialogue', id: 'intro', wait: false },
    { type: 'reachArea', poi: 'bismo', r: 260, label: 'BISMO (Módulo de Estudios Biológicos)' },
    // 2) BISMO: Okafor extrae las muestras. Farlon se presenta (durante el vuelo al campo de tiro) y habla del hangar y de los vants.
    // Balizas de investigación junto a BISMO (ocultas: hay que escanear). Salen ANTES del diálogo: escanear (F) mientras Okafor habla ya las revela.
    { type: 'pickup', kind: 'research', value: 4, hidden: true, at: [{ x: 7150, y: 2500 }, { x: 7850, y: 2450 }, { x: 7300, y: 1850 }] },
    { type: 'dialogue', id: 'bismo', text: 'Escucha a la doctora Okafor' },
    { type: 'call', fn: (g) => g.toast('Hangar: allí puedes adquirir naves', '#ffe38f') },
    { type: 'dialogue', id: 'farlon', wait: false },
    // 3) Campo de tiro. Ronda 1: dianas móviles. Ronda 2: drones persecutores que imitan a Strains y Espinas (obra de Farlon).
    { type: 'reachArea', poi: 'tiro', r: 320 },
    { type: 'dialogue', id: 'range1' },
    { type: 'spawn', enemy: 'dianaMovil', count: 6, at: { poi: 'tiro' }, ring: 260, tag: 'diana1', checkpoint: true },
    { type: 'killAll', tag: 'diana1', text: 'Campo de tiro: destruye las dianas móviles' },
    { type: 'dialogue', id: 'range2' },
    { type: 'spawn', enemy: 'dianaStrain', count: 5, at: { poi: 'tiro' }, ring: 700, tag: 'diana2', holo: true, checkpoint: true },
    { type: 'spawn', enemy: 'dianaEspina', count: 2, at: { poi: 'tiro' }, ring: 800, tag: 'diana2', holo: true },
    { type: 'killAll', tag: 'diana2', text: 'Campo de tiro: destruye a los drones persecutores' },
    { type: 'dialogue', id: 'rangeDone', wait: false },   // suena durante el vuelo al simulador
    // 4) Simulador de vants: los vants SOLO se acoplan aquí. Otra ronda de drones imitadores.
    { type: 'reachArea', poi: 'sim', r: 320 },
    { type: 'call', fn: (g) => { g.player.grantDrones(3); g.toast('Vants acoplados (3)', '#8fffe0'); } },
    { type: 'dialogue', id: 'vants', text: 'Simulador de vants' },
    { type: 'spawn', enemy: 'dianaStrain', count: 8, dist: 700, tag: 'sim1', holo: true, checkpoint: true },
    { type: 'killAll', tag: 'sim1', text: 'Simulador: derriba a los Strains (activa los vants con R)' },
    { type: 'dialogue', id: 'vants2' },
    { type: 'spawn', enemy: 'dianaEspina', count: 3, dist: 650, tag: 'sim2', holo: true, checkpoint: true },
    { type: 'spawn', enemy: 'dianaStrain', count: 6, dist: 750, tag: 'sim2', holo: true },
    { type: 'killAll', tag: 'sim2', text: 'Simulador: segunda ronda' },
    // 5) Cierre: resultado de las muestras y siguiente misión.
    { type: 'dialogue', id: 'outro', scene: true },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'Bienvenido a Freya II, piloto. Los técnicos revisaron su casco y los de la escuadra Jaktfalk.'],
      ['ofelia', 'Tienen incrustaciones con la misma firma electromagnética de los hostiles. Lo llamamos así por ahora: no sabemos si son naves o formas de vida.'],
      ['ofelia', 'Liza y Marco ya van hacia BISMO, el Módulo de Estudios Biológicos. La doctora Okafor extraerá las muestras de los tres cascos. Te lo marco.'],
    ],
    bismo: [
      ['okafor', 'Adelante, Capitán. Deje el casco en la cámara de extracción, sin tocar el tejido.'],
      ['liza', 'Capitán Lendin... gracias por sacarnos de allí.'],
      ['marco', 'Doctora, ¿eso que se pegó a nuestros cascos puede seguir... activo?'],
      ['okafor', 'Eso quiero averiguar. Denme unos minutos con las muestras.'],
      ['okafor', 'Una cosa más, Capitán. Mis balizas de investigación están dispersas por el sector: son cajas pequeñas, sin señal propia.'],
      ['okafor', 'Si las recupera podré completar mis investigaciones, y con eso mejoraremos sus naves. Escanee con F para localizarlas.'],
    ],
    farlon: [
      ['farlon', 'Perdona la intromisión, Capitán. Soy Farlon, ingeniero de Freya II. Mientras la doctora trabaja, hablemos de su nave.'],
      ['farlon', 'Estoy desarrollando naves nuevas. Mientras tanto, tengo unos vants para su nave: orbitan y paran los disparos que le tocarían. Se los acoplo en el simulador.'],
      ['farlon', 'Cuando regrese, échele un vistazo al hangar: allí puede adquirir las naves que ya están listas.'],
      ['farlon', 'Pero primero quiero ver su puntería. Campo de tiro, al oeste. Se lo marco.'],
    ],
    range1: [
      ['farlon', 'Primera prueba: dianas móviles. No se quedan quietas, anticipe el disparo.'],
    ],
    range2: [
      ['farlon', 'Nada mal. Ahora las persecutoras: las construí para imitar a los Strains y a las Espinas. Disparan débil, pero se comportan como ellos.'],
    ],
    rangeDone: [
      ['okafor', 'Yo le di a Farlon las especificaciones de comportamiento, según los datos de batalla que tenemos.'],
      ['okafor', 'Si descubre otros hostiles, estarán disponibles para la imitación en el campo de simulación.'],
      ['farlon', 'Último punto: el simulador de vants. Se lo marco.'],
    ],
    vants: [
      ['farlon', 'En el simulador sus vants se vuelven útiles. R activa su ataque automático: irán a por el enemigo visible más cercano al cursor.'],
      ['farlon', 'Son completamente automáticos: apunte hacia donde quiera que ataquen. Son hologramas, pero pican un poco.'],
    ],
    vants2: [
      ['farlon', 'Segunda ronda: Espinas y Strains juntos. Reparta a sus vants, Capitán.'],
    ],
    outro: [
      ['farlon', 'Buen trabajo. Ingeniería le deja una mejora de Sistemas de regalo.'],
      ['okafor', 'Capitán, ya tengo los resultados. Las muestras no son componentes estructurales comunes: tienen un comportamiento orgánico.'],
      ['okafor', 'Necesito más. Adéntrese en su territorio, destruya a una de esas criaturas y traiga sus restos.'],
    ],
  },
};

;

// ---- js/data/missions/m03.js ----
// Misión 3 — Escolta del Obregon (Acto I). La comandante Ofelia manda a Lendin a escoltar la evacuación de las estaciones: debe
// adentrarse en la zona, unirse al transporte Obregon y acompañarlo por 3 estaciones hasta completar la evacuación y su viaje de regreso, defendiéndolo de oleadas.
// Ritmo (docs/ai/niveles.md): sin enemigos mientras suenan los diálogos; las oleadas solo atacan en los tramos entre estaciones.
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};
G.data.waveSets = G.data.waveSets || {};

G.data.maps.obregon = {
  w: 12000, h: 12000, seed: 404,
  start: { x: 11400, y: 10900 },   // lejos del Obregon: la introducción de Ofelia suena entera durante el vuelo
  radar: true,
  wildEnemies: false,   // solo las oleadas del guion: así los diálogos de cada parada suenan sin hostiles encima
  asteroids: { count: 420, clusters: 12, minR: 16, maxR: 80 },
  // Ruta del Obregon (fija): zona de encuentro -> estaciones Alfa, Beta y Gamma -> viaje de regreso. Cada tramo mide ~3000-4000 px.
  pois: [
    { id: 'obregon', kind: 'beacon',  label: 'Transporte Obregon', x: 3000, y: 9500,  discovered: true },
    { id: 'estA',    kind: 'station', label: 'Estación Alfa',      x: 5600, y: 7000,  discovered: true },
    { id: 'estB',    kind: 'station', label: 'Estación Beta',      x: 8600, y: 5000,  discovered: true },
    { id: 'estC',    kind: 'station', label: 'Estación Gamma',     x: 6500, y: 2800,  discovered: true },
  ],
  pickups: [
    { kind: 'repair',  x: 2200, y: 10000, value: 30 },
    { kind: 'credits', x: 4200, y: 8400,  value: 80 },
    { kind: 'repair',  x: 7000, y: 6100,  value: 40 },
    { kind: 'credits', x: 7600, y: 3900,  value: 80 },
    { kind: 'repair',  x: 8200, y: 2000,  value: 40 },
    { kind: 'credits', x: 9200, y: 2100,  value: 100 },
  ],
};

// Oleadas de cada tramo: ataques continuos. Cada oleada pasa a la siguiente a los pocos segundos aunque queden hostiles (`clearAt`),
// así que el jugador casi nunca ve la pantalla vacía hasta llegar a la estación. Parte de los enemigos va a por el Obregon.
const m03Wave = (groups, timeout = 10, clearAt = 4) => ({ groups, timeout, clearAt, after: 0.5 });
G.data.waveSets.m03a = {
  firstDelay: 1,
  waves: [
    m03Wave([{ type: 'strain', count: 10 }, { type: 'strain', count: 8, delay: 4 }]),
    m03Wave([{ type: 'espina', count: 4 }, { type: 'strain', count: 12, delay: 3 }]),
    m03Wave([{ type: 'strain', count: 12 }, { type: 'parasito', count: 5, delay: 3 }]),
    m03Wave([{ type: 'espina', count: 5 }, { type: 'strain', count: 12, delay: 2 }, { type: 'strain', count: 8, delay: 6 }]),
    m03Wave([{ type: 'strain', count: 16 }, { type: 'espina', count: 4, delay: 4 }]),
    m03Wave([{ type: 'strain', count: 14 }, { type: 'parasito', count: 5, delay: 2 }, { type: 'espina', count: 5, delay: 6 }]),
    m03Wave([{ type: 'strain', count: 18 }, { type: 'espina', count: 6, delay: 3 }]),
  ],
};
G.data.waveSets.m03b = {
  firstDelay: 1,
  waves: [
    m03Wave([{ type: 'lumen', count: 1 }, { type: 'strain', count: 12, delay: 2 }]),
    m03Wave([{ type: 'strain', count: 12 }, { type: 'parasito', count: 5, delay: 2 }, { type: 'cardo', count: 3, delay: 5 }]),
    m03Wave([{ type: 'lumen', count: 2 }, { type: 'espina', count: 5, delay: 2 }, { type: 'strain', count: 10, delay: 5 }]),
    m03Wave([{ type: 'strain', count: 18 }, { type: 'parasito', count: 5, delay: 3 }, { type: 'cardo', count: 3, delay: 6 }]),
    m03Wave([{ type: 'lumen', count: 2 }, { type: 'strain', count: 16, delay: 2 }, { type: 'espina', count: 4, delay: 6 }]),
    m03Wave([{ type: 'cardo', count: 4 }, { type: 'strain', count: 16, delay: 3 }, { type: 'parasito', count: 6, delay: 5 }]),
    m03Wave([{ type: 'lumen', count: 2 }, { type: 'strain', count: 18 }, { type: 'espina', count: 6, delay: 4 }]),
  ],
};
G.data.waveSets.m03c = {
  firstDelay: 1,
  waves: [
    m03Wave([{ type: 'lumen', count: 2 }, { type: 'strain', count: 14, delay: 2 }]),
    m03Wave([{ type: 'espina', count: 6 }, { type: 'parasito', count: 6, delay: 3 }, { type: 'cardo', count: 4, delay: 5 }]),
    m03Wave([{ type: 'strain', count: 20 }, { type: 'lumen', count: 2, delay: 3 }]),
    m03Wave([{ type: 'strain', count: 18 }, { type: 'espina', count: 6, delay: 3 }, { type: 'cardo', count: 3, delay: 6 }]),
    m03Wave([{ type: 'lumen', count: 3 }, { type: 'strain', count: 16, delay: 2 }, { type: 'parasito', count: 6, delay: 5 }]),
    m03Wave([{ type: 'strain', count: 22 }, { type: 'espina', count: 6, delay: 4 }, { type: 'cardo', count: 4, delay: 7 }]),
    m03Wave([{ type: 'lumen', count: 3 }, { type: 'strain', count: 20 }, { type: 'espina', count: 6, delay: 5 }]),
  ],
};
G.data.waveSets.m03d = {
  firstDelay: 2,
  waves: [
    m03Wave([{ type: 'strain', count: 14 }, { type: 'espina', count: 4, delay: 3 }]),
    m03Wave([{ type: 'lumen', count: 2 }, { type: 'strain', count: 14, delay: 2 }, { type: 'cardo', count: 3, delay: 5 }]),
    m03Wave([{ type: 'espina', count: 6 }, { type: 'parasito', count: 6, delay: 2 }, { type: 'strain', count: 14, delay: 5 }]),
    m03Wave([{ type: 'strain', count: 22 }, { type: 'lumen', count: 3, delay: 3 }, { type: 'espina', count: 5, delay: 6 }]),
    m03Wave([{ type: 'cardo', count: 5 }, { type: 'strain', count: 20, delay: 2 }, { type: 'parasito', count: 6, delay: 5 }]),
    m03Wave([{ type: 'lumen', count: 3 }, { type: 'strain', count: 24 }, { type: 'espina', count: 6, delay: 4 }]),
    m03Wave([{ type: 'strain', count: 26 }, { type: 'cardo', count: 5, delay: 4 }, { type: 'lumen', count: 3, delay: 6 }]),
    m03Wave([{ type: 'strain', count: 26 }, { type: 'espina', count: 8, delay: 3 }, { type: 'cardo', count: 5, delay: 7 }]),
  ],
};

// Cazas de escolta que protegen al Obregon (aliados tipo `escort`; reciben daño y pueden morir).
G.data.m03Escorts = [
  { id: 'giovanni', kind: 'escort', label: 'Giovanni Rocha', color: '#ffc46b', hp: 480, orbit: 0 },
  { id: 'liza',     kind: 'escort', label: 'Liza Coleman',   color: '#ff9fd0', hp: 640, orbit: Math.PI },
];
G.data.m03AddEscorts = (g, list) => {
  const o = g.ally('obregon');
  if (!o) return;
  for (const c of list) if (!g.ally(c.id)) g.addAlly(Object.assign({ guard: 'obregon' }, c, { x: o.x + Math.cos(c.orbit) * 200, y: o.y + Math.sin(c.orbit) * 200 }));
};

// Transporte a escoltar (aliado de misión tipo carguero).
G.data.m03Obregon = { id: 'obregon', kind: 'freighter', label: 'Obregon', hp: 1800 };

G.data.missionDefs.m03 = {
  map: 'obregon',
  steps: [
    // 1) El Obregon espera en la zona: Ofelia explica la misión durante el vuelo hasta él (no hay enemigos en el camino).
    { type: 'call', fn: (g) => { if (!g.ally('obregon')) { const q = g.map.poi('obregon'); g.addAlly(Object.assign({}, G.data.m03Obregon, { x: q.x, y: q.y })); } } },
    { type: 'dialogue', id: 'intro', wait: false },
    { type: 'reachArea', poi: 'obregon', r: 700, label: 'transporte Obregon' },
    { type: 'call', fn: (g) => G.data.m03AddEscorts(g, G.data.m03Escorts) },
    { type: 'dialogue', id: 'meet', text: 'Contacto con el Obregon' },
    { type: 'dialogue', id: 'squad', text: 'Escolta asignada' },
    // 2) Escolta por tramos (punto de control al empezar cada uno). En cada estación: sin hostiles -> diálogo -> abordaje -> siguiente tramo.
    { type: 'escortRoute', checkpoint: true, ally: Object.assign({ poi: 'obregon' }, G.data.m03Obregon), speed: 95, leash: 850, allyFrac: 0.4, escorts: G.data.m03Escorts,
      legs: [{ to: 'estA', waveSet: 'm03a', say: 'stopA', hold: 14, boardText: 'Cubre el abordaje en la Estación Alfa' }] },
    { type: 'escortRoute', checkpoint: true, ally: Object.assign({ poi: 'estA' }, G.data.m03Obregon), speed: 95, leash: 850, allyFrac: 0.4, escorts: G.data.m03Escorts,
      legs: [{ to: 'estB', waveSet: 'm03b', say: 'stopB', hold: 14,
        events: [{ at: 0.4, say: 'ataque1', endSay: 'salvos1', hits: [{ target: 'liza', type: 'strain', n: 10 }, { target: 'giovanni', type: 'lumen', n: 2 }] }],
        boardText: 'Cubre el abordaje en la Estación Beta' }] },
    { type: 'escortRoute', checkpoint: true, ally: Object.assign({ poi: 'estB' }, G.data.m03Obregon), speed: 95, leash: 850, allyFrac: 0.4, escorts: G.data.m03Escorts,
      legs: [{ to: 'estC', waveSet: 'm03c', say: 'stopC', hold: 14,
        events: [{ at: 0.45, say: 'ataque2', hits: [{ target: 'liza', type: 'strain', n: 14 }, { target: 'giovanni', type: 'lumen', n: 2 }, { target: 'giovanni', type: 'cardo', n: 3 }] }], boardText: 'Cubre el abordaje en la Estación Gamma' }] },
    { type: 'escortRoute', checkpoint: true, ally: Object.assign({ poi: 'estC' }, G.data.m03Obregon), speed: 95, leash: 850, allyFrac: 0.4, escorts: G.data.m03Escorts,
      legs: [{ waveSet: 'm03d', final: true, startSay: 'ajuste',
        launch: { ready: 'Todo listo, activando motor de pulsos.', ack: 'Recibido.', engine: 'Activando motor.', pilot: 'Saliendo de la zona de hostiles.' }, goText: 'Protege al Obregon mientras prepara el viaje de regreso',
        // Tras la última evacuación no va a ningún punto: gira en curva hacia abajo, prepara motores y enciende el motor de pulsos.
        curve: { from: 'estB', heading: 90, radius: 800, slow: 900, tail: 8000, pulseTime: 4.5, pulseSpeed: 1100, preSpeed: 260 },
        // El ataque sobre los escoltas se intensifica al final.
        events: [
          { at: 0.25, say: 'ataque3', hits: [{ target: 'liza', type: 'strain', n: 16 }, { target: 'liza', type: 'espina', n: 4 }, { target: 'giovanni', type: 'lumen', n: 3 }, { target: 'giovanni', type: 'cardo', n: 3 }] },
          { at: 0.6, say: 'ataque4', endSay: 'salvos2', hits: [{ target: 'liza', type: 'strain', n: 22 }, { target: 'liza', type: 'espina', n: 6 }, { target: 'giovanni', type: 'lumen', n: 4 }, { target: 'giovanni', type: 'cardo', n: 4 }] },
        ], doneText: 'El Obregon parte con los evacuados' }] },
    { type: 'waves', waveSet: null },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'Piloto, las estaciones de este sector están siendo evacuadas. Todas reportan lo mismo: contactos hostiles cada vez más cerca.'],
      ['ofelia', 'El transporte Obregon recorrerá las estaciones recogiendo al personal. Va sin escolta y los hostiles ya lo detectaron.'],
      ['ofelia', 'Adéntrate en la zona, únete al Obregon y acompáñalo en la evacuación de las estaciones. Te lo marco en el HUD.'],
    ],
    meet: [
      ['obregon', 'Aquí el Obregon. Contacto visual con su nave, Capitán Lendin. Nos alegra verlo.'],
      ['obregon', 'Tenemos tres estaciones por evacuar. Vamos lentos: si se aleja demasiado nos detenemos y lo esperamos.'],
      ['piloto', 'Recibido, Obregon. Yo me encargo de los hostiles. Usted siga la ruta.'],
    ],
    squad: [
      ['obregon', 'Capitán, le asignaron dos cazas de escolta para el recorrido: Giovanni Rocha y Liza Coleman.'],
      ['giovanni', 'Giovanni Rocha, a sus órdenes. Me pego al casco del Obregon; usted marque los blancos.'],
      ['liza', 'Liza Coleman. Cubro el otro flanco. Si algo se acerca al transporte, lo tumbo.'],
      ['piloto', 'Bien. Formación cerrada: el Obregon es lo primero.'],
    ],
    ataque1: [
      ['liza', '¡Me vienen encima, una jauría entera! ¡Lendin, ayuda!'],
      ['giovanni', 'Y a mí me persiguen Lumen: esos haces cortan el casco. ¡Que alguien los distraiga!'],
    ],
    salvos1: [
      ['liza', 'Sigo entera. Gracias, Capitán.'],
      ['giovanni', 'Los Lumen están fuera. Sigo con ustedes.'],
    ],
    ataque2: [
      ['liza', 'Más contactos hacia mí. ¡Se están enfocando en los escoltas!'],
      ['giovanni', 'Lumen y Cardos otra vez sobre mí. ¡No aguanto mucho!'],
    ],
    ataque3: [
      ['ofelia', 'Lendin, los hostiles quieren romper la escolta antes del salto. Protege a tus alas.'],
      ['liza', '¡Son muchísimos! ¡Giovanni, pégate a mí!'],
    ],
    ataque4: [
      ['giovanni', '¡Lumen por todos lados! ¡Capitán, no me dejen solo!'],
      ['liza', '¡Es el último empujón! ¡Aguantemos hasta el salto!'],
    ],
    salvos2: [
      ['liza', 'Despejado… Estamos todos, Capitán.'],
      ['giovanni', 'Lo logramos. Que el Obregon salte ya.'],
    ],
    stopA: [
      ['obregon', 'Estación Alfa a la vista. Iniciamos el abordaje del personal.'],
      ['ofelia', 'Cubra el abordaje, piloto: con las naves en maniobra somos blancos fáciles.'],
    ],
    stopB: [
      ['obregon', 'Estación Beta: faltan cuarenta evacuados. Abordaje en curso.'],
      ['piloto', 'Perímetro despejado. Tómense su tiempo, Obregon.'],
    ],
    stopC: [
      ['obregon', 'Última estación. Con esto la bodega queda completa.'],
      ['ofelia', 'Con esto cerramos la evacuación. Lendin, que nada alcance al Obregon mientras se prepara para el regreso.'],
    ],
    ajuste: [
      ['obregon', 'Evacuados a bordo. Ajustando cálculos de ruta: virando hacia el corredor de regreso.'],
      ['obregon', 'Preparando motores para el camino de vuelta. Necesitamos unos instantes más, Capitán.'],
    ],
  },
};

;

// ---- js/data/missions/m04.js ----
// Misión 4 — Rastro Axion I (DISENO.md 6, Acto II). Hay que recuperar 3 de 6 piezas de investigación.
// Las piezas emiten una señal débil: el escaneo (F) lejano solo marca una zona aproximada; hay que escanear de cerca
// (menos de 450 px) para que aparezcan. Enemigos nuevos: Vórtice y Marcador.
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};
G.data.waveSets = G.data.waveSets || {};

G.data.maps.m04 = {
  w: 11000, h: 11000, seed: 505,
  start: { x: 1000, y: 9800 },
  radar: true,
  asteroids: { count: 450, clusters: 12, minR: 16, maxR: 90 },
  pois: [
    { id: 'r1', kind: 'wreck', label: 'Restos de investigación', x: 2800, y: 8200 },
    { id: 'r2', kind: 'wreck', label: 'Restos de investigación', x: 5200, y: 9400 },
    { id: 'r3', kind: 'wreck', label: 'Restos de investigación', x: 3600, y: 5600 },
    { id: 'r4', kind: 'wreck', label: 'Restos de investigación', x: 7600, y: 7600 },
    { id: 'r5', kind: 'wreck', label: 'Restos de investigación', x: 6200, y: 3600 },
    { id: 'r6', kind: 'wreck', label: 'Restos de investigación', x: 9200, y: 5000 },
  ],
  pickups: [
    { kind: 'repair',  x: 4100, y: 7300, value: 35 },
    { kind: 'repair',  x: 6800, y: 5600, value: 35 },
    { kind: 'repair',  x: 8200, y: 3200, value: 35 },
    { kind: 'credits', x: 2000, y: 6000, value: 90 },
    { kind: 'credits', x: 8800, y: 8800, value: 120 },
  ],
};

G.data.waveSets.m04 = {
  firstDelay: 40,
  waves: [
    { groups: [{ type: 'strain', count: 8 }, { type: 'espina', count: 2, delay: 3 }], timeout: 35, after: 28 },
    { groups: [{ type: 'marcador', count: 1 }, { type: 'strain', count: 10, delay: 2 }], timeout: 40, after: 28 },
    { groups: [{ type: 'vortice', count: 1 }, { type: 'espina', count: 3, delay: 3 }], timeout: 40, after: 26 },
    { groups: [{ type: 'marcador', count: 1 }, { type: 'vortice', count: 1, delay: 2 }, { type: 'strain', count: 12, delay: 4 }], timeout: 45, after: 24 },
    { groups: [{ type: 'cardo', count: 2 }, { type: 'marcador', count: 2, delay: 3 }, { type: 'strain', count: 12, delay: 5 }], timeout: 45, after: 22 },
    { groups: [{ type: 'vortice', count: 2 }, { type: 'espina', count: 3, delay: 3 }, { type: 'strain', count: 14, delay: 5 }], timeout: 45, after: 20 },
  ],
};

// Una pieza oculta junto a cada resto (hacen falta 3 de 6).
const m04Pieces = [
  { poi: 'r1', dx: 130, dy: -90 }, { poi: 'r2', dx: -150, dy: 60 }, { poi: 'r3', dx: 90, dy: 140 },
  { poi: 'r4', dx: -120, dy: -110 }, { poi: 'r5', dx: 160, dy: 70 }, { poi: 'r6', dx: -90, dy: 120 },
];

G.data.missionDefs.m04 = {
  map: 'm04',
  steps: [
    { type: 'spawn', enemy: 'vortice', at: { poi: 'r3' }, dist: 320, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'spawn', enemy: 'marcador', at: { poi: 'r5' }, dist: 300, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'spawn', enemy: 'strain', count: 5, at: { poi: 'r5' }, dist: 340, dormant: true, wake: 800, tag: 'guardia' },
    { type: 'spawn', enemy: 'espina', count: 3, at: { poi: 'r4' }, dist: 300, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'spawn', enemy: 'vortice', at: { poi: 'r6' }, dist: 300, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'spawn', enemy: 'marcador', at: { poi: 'r6' }, dist: 300, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'waves', waveSet: 'm04', say: 'intro' },
    { type: 'collect', item: 'piezaAxion', count: 3, spawn: m04Pieces, hidden: true, weak: true, guide: true,
      text: 'Recupera 3 piezas Axion: escanea (F) y sigue la señal débil' },
    { type: 'waves', waveSet: null },
    { type: 'dialogue', id: 'outro', scene: true },
  ],
  secondary: [
    { id: 'planos', text: 'Encuentra los 3 fragmentos de plano (Colmena)', credits: 400,
      step: { type: 'collect', item: 'planoColmena', count: 3, hidden: true, weak: true, guide: false,
        spawn: [{ x: 2000, y: 4200 }, { x: 8400, y: 9400 }, { x: 5600, y: 1800 }] } },
  ],
  dialogues: {
    intro: [
      ['okafor', 'Desde ahora, atento a los planos: con ellos fabricaremos naves, mejoras y vants por mucho menos. Algunos diseños no existen sin ellos.'],
      ['ofelia', 'Los módulos Axion de Halley-9 se dispersaron por todo el sector. Quiero tres piezas, las que encuentres.'],
      ['vidal', 'Las piezas emiten una señal muy débil. El escaneo solo le dirá hacia dónde mirar: tendrá que acercarse y escanear otra vez.'],
      ['sistema', 'Aviso: patrones nuevos. Un emisor de Vórtice y un Marcador detectados en el sector.'],
      ['vidal', 'Y si ve algo que parece un plano de ingeniería en esos restos, tráigamelo. Con tres fragmentos reconstruimos una nave.'],
    ],
    outro: [
      ['vidal', 'Tres piezas intactas. El tejido Axion aún conserva carga... esto va a ser útil.'],
      ['ofelia', 'Hay más piezas por ahí. Descansa: el siguiente campo está lleno de minas.'],
    ],
  },
};

;

// ---- js/data/missions/m05.js ----
// Misión 5 — Rastro Axion II (DISENO.md 6, Acto II). Las 3 piezas restantes están en un campo de restos lleno de
// minas permanentes. A mitad de camino aparece el Legionario I (Vástago), el primer "espejo" de una nave humana.
// Secundario: rescatar a la piloto Vega (escolta corta).
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};
G.data.waveSets = G.data.waveSets || {};

G.data.maps.m05 = {
  w: 11000, h: 11000, seed: 606,
  start: { x: 1000, y: 9600 },
  radar: true,
  asteroids: { count: 380, clusters: 10, minR: 16, maxR: 80 },
  pois: [
    { id: 'p1',      kind: 'ruin',   label: 'Restos de la flota', x: 3600, y: 6800 },
    { id: 'p2',      kind: 'wreck',  label: 'Restos de la flota', x: 6400, y: 4600 },
    { id: 'p3',      kind: 'ruin',   label: 'Restos de la flota', x: 8200, y: 7400 },
    { id: 'piloto',  kind: 'beacon', label: 'Baliza de socorro',  x: 5200, y: 8200 },
    { id: 'rescate', kind: 'jump',   label: 'Punto de recogida',  x: 1500, y: 9300 },
  ],
  pickups: [
    { kind: 'repair',  x: 2800, y: 8400, value: 35 },
    { kind: 'repair',  x: 5600, y: 5800, value: 35 },
    { kind: 'repair',  x: 7600, y: 5400, value: 35 },
    { kind: 'credits', x: 4300, y: 9400, value: 100 },
    { kind: 'credits', x: 9200, y: 4000, value: 140 },
    // Fragmento de plano (Bastión) escondido entre los restos: se ve al escanear.
    { kind: 'item', item: 'planoBastion', x: 8800, y: 8400, value: 1, hidden: true },
  ],
};

G.data.waveSets.m05 = {
  firstDelay: 50,
  waves: [
    { groups: [{ type: 'strain', count: 8 }, { type: 'espina', count: 2, delay: 3 }], timeout: 35, after: 30 },
    { groups: [{ type: 'cardo', count: 1 }, { type: 'strain', count: 10, delay: 2 }], timeout: 40, after: 30 },
    { groups: [{ type: 'sembrador', count: 1 }, { type: 'marcador', count: 1, delay: 2 }, { type: 'strain', count: 8, delay: 4 }], timeout: 45, after: 26 },
    { groups: [{ type: 'espina', count: 4 }, { type: 'vortice', count: 1, delay: 3 }, { type: 'strain', count: 12, delay: 5 }], timeout: 45, after: 24 },
  ],
};

G.data.missionDefs.m05 = {
  map: 'm05',
  steps: [
    // Minas permanentes por todo el campo (menos junto a la salida y a la piloto).
    { type: 'mineField', at: { x: 6000, y: 6000 }, r: 4600, count: 90, avoid: [{ x: 1000, y: 9600 }, { poi: 'piloto' }], avoidR: 700 },
    { type: 'spawn', enemy: 'espina', count: 3, at: { poi: 'p1' }, dist: 320, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'spawn', enemy: 'cardo', count: 2, at: { poi: 'p2' }, dist: 320, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'spawn', enemy: 'sembrador', at: { poi: 'p3' }, dist: 300, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'waves', waveSet: 'm05', say: 'intro' },
    { type: 'collect', item: 'piezaAxion', count: 2, hidden: true, weak: true,
      spawn: [{ poi: 'p1', dx: 140, dy: -120 }, { poi: 'p2', dx: -130, dy: 100 }],
      text: 'Recupera las piezas Axion (¡cuidado con las minas! Escanea con F)' },
    { type: 'spawn', enemy: 'legionario1', at: 'player', dist: 950, tag: 'vastago', say: 'vastago', checkpoint: true },
    { type: 'boss', tag: 'vastago', name: 'Legionario I — Vástago' },
    { type: 'collect', item: 'piezaAxion', count: 3, hidden: true, weak: true,
      spawn: [{ poi: 'p3', dx: -140, dy: -90 }],
      text: 'Recupera la última pieza Axion' },
    { type: 'waves', waveSet: null },
    { type: 'dialogue', id: 'outro', scene: true },
  ],
  secondary: [
    { id: 'piloto', text: 'Rescata a la piloto Vega y llévala al punto de recogida', credits: 500,
      step: { type: 'escort', ally: { id: 'vega', kind: 'pod', label: 'Cápsula de Vega', hp: 220, poi: 'piloto' },
        path: [{ poi: 'rescate' }], speed: 120, leash: 600, doneText: 'Vega a salvo', failText: 'La cápsula de Vega ha sido destruida' } },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'Segundo campo de restos: aquí cayó la flota de reconocimiento. Hay minas por todas partes, y no son nuestras.'],
      ['okafor', 'Tres piezas más y sabremos cómo se protege el núcleo de esas cosas. Se activan al escanear a menos de 450 metros.'],
      ['vega', '¿Alguien me recibe? Soy la piloto Vega, mi nave está inutilizada. Mi cápsula sigue emitiendo, pero no puedo moverme.'],
    ],
    vastago: [
      ['sistema', 'Aviso: contacto no identificado. Firma de casco humano. Nave de combate.'],
      ['ofelia', '¿Una nave nuestra? ¡Identifícate!'],
      ['sistema', 'Sin respuesta. Hostil. Pilotaje idéntico al de un caza clase Vigía.'],
    ],
    outro: [
      ['okafor', 'Las piezas encajan. Su núcleo solo baja la guardia unos segundos: ahí habrá que darle con todo.'],
      ['ofelia', 'Y esa nave... se parecía a la nuestra, pero no tenía piloto. Alguien nos está copiando. Descansa, piloto.'],
    ],
  },
};

;

// ---- js/data/missions/m06.js ----
// Misión 6 — Contra el reloj (DISENO.md 6, Acto II). Un Leviatán acumula energía para disparar contra la base.
// Hay que recorrer ~9000 px esquivando enemigos y campos de minas, y destruir el Leviatán a disparos y misiles:
// su núcleo solo es vulnerable mientras lo tiene abierto (ventanas de 4 s cada 12 s).
// La cuenta atrás (5:00) es su barra de energía.
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};

G.data.maps.m06 = {
  w: 12000, h: 6000, seed: 1606,
  start: { x: 1200, y: 3000 },
  radar: true,
  asteroids: { count: 240, clusters: 8, minR: 16, maxR: 80 },
  pois: [
    { id: 'leviatan', kind: 'bio', label: 'Leviatán', x: 10600, y: 3000, discovered: true },
  ],
  pickups: [
    { kind: 'repair',  x: 3600, y: 3300, value: 40 },
    { kind: 'repair',  x: 6600, y: 2700, value: 40 },
    { kind: 'repair',  x: 8900, y: 3400, value: 40 },
    { kind: 'credits', x: 4800, y: 2000, value: 100 },
    { kind: 'credits', x: 7600, y: 4200, value: 140 },
  ],
};

G.data.missionDefs.m06 = {
  map: 'm06',
  steps: [
    // Campos de minas permanentes a lo largo de la ruta y guardias dormidos.
    { type: 'mineField', at: { x: 3200, y: 2300 }, r: 650, count: 16, avoid: [{ x: 1200, y: 3000 }], avoidR: 800 },
    { type: 'mineField', at: { x: 5400, y: 3800 }, r: 750, count: 20 },
    { type: 'mineField', at: { x: 7500, y: 2300 }, r: 750, count: 22 },
    { type: 'mineField', at: { x: 9100, y: 3400 }, r: 650, count: 16 },
    { type: 'spawn', enemy: 'strain', count: 6, at: { x: 2800, y: 3500 }, dormant: true, wake: 800, tag: 'guardia' },
    { type: 'spawn', enemy: 'espina', count: 3, at: { x: 4400, y: 2400 }, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'spawn', enemy: 'cardo', count: 2, at: { x: 6200, y: 3000 }, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'spawn', enemy: 'marcador', at: { x: 7000, y: 3600 }, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'spawn', enemy: 'strain', count: 8, at: { x: 8200, y: 2800 }, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'spawn', enemy: 'sembrador', at: { x: 9000, y: 2400 }, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'spawn', enemy: 'leviatan', at: { poi: 'leviatan' }, tag: 'leviatan', bossOpts: { passive: true }, say: 'intro', checkpoint: true },
    { type: 'boss', tag: 'leviatan', name: 'Leviatán', time: 300, text: 'Destruye el Leviatán antes de que dispare',
      failText: 'El Leviatán ha disparado contra la base' },
    { type: 'dialogue', id: 'outro', scene: true },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'Piloto, el Leviatán ha empezado a cargar energía. Calculamos cinco minutos antes de que dispare contra Halcón-3.'],
      ['okafor', 'Rompe alguna de las rocas que rodean su núcleo y ataca por ese flanco, con cañones, misiles y todo lo que tengas.'],
      ['okafor', 'El núcleo solo se abre cuatro segundos de cada doce. Cada placa que destruyas hará que encaje más daño.'],
      ['ofelia', 'No pares hasta que no quede nada. Y esquiva las minas: no son nuestras.'],
    ],
    outro: [
      ['sistema', 'Núcleo del Leviatán destruido. Descarga de energía cancelada.'],
      ['ofelia', 'Lo has conseguido. Halcón-3 sigue en pie... pero esa cosa es solo una de muchas.'],
    ],
  },
};

;

// ---- js/data/missions/m07.js ----
// Misión 7 — Defensa de Halcón-3 (DISENO.md 6, Acto II). La base (5000 de casco, con torretas aliadas) aguanta
// 8 oleadas, incluidas 2 Matrices Artilleras. Enemigos nuevos: Hidra y Égida.
// Secundario: que la base termine con más del 50 % de casco. Un fragmento de plano (Bastión) está entre los restos.
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};
G.data.waveSets = G.data.waveSets || {};

G.data.maps.m07 = {
  w: 10000, h: 10000, seed: 707,
  start: { x: 5000, y: 6200 },
  radar: true,
  asteroids: { count: 260, clusters: 8, minR: 16, maxR: 80 },
  pois: [
    { id: 'base',   kind: 'station', label: 'Halcón-3', x: 5000, y: 5000, discovered: true },
    { id: 'restos', kind: 'wreck',   label: 'Restos de un carguero', x: 2400, y: 2600 },
  ],
  pickups: [
    { kind: 'repair',  x: 4300, y: 5800, value: 40 },
    { kind: 'repair',  x: 5700, y: 4200, value: 40 },
    { kind: 'credits', x: 3200, y: 6400, value: 100 },
    { kind: 'credits', x: 6800, y: 3600, value: 120 },
    // Fragmento de plano (Bastión) entre los restos: se ve con el escaneo.
    { kind: 'item', item: 'planoBastion', x: 2480, y: 2680, value: 1, hidden: true },
  ],
};

// 8 oleadas; las Artilleras llegan en la 4.ª y la 7.ª. Parte de los enemigos va a por la base.
G.data.waveSets.m07 = {
  firstDelay: 12,
  waves: [
    { groups: [{ type: 'strain', count: 12 }, { type: 'espina', count: 2, delay: 3 }], timeout: 40, after: 12 },
    { groups: [{ type: 'hidra', count: 1 }, { type: 'strain', count: 12, delay: 3 }], timeout: 45, after: 12 },
    { groups: [{ type: 'egida', count: 1 }, { type: 'espina', count: 4, delay: 2 }, { type: 'strain', count: 10, delay: 4 }], timeout: 45, after: 12 },
    { groups: [{ type: 'matrizArtillera', count: 1 }, { type: 'strain', count: 12, delay: 6 }], timeout: 70, after: 14 },
    { groups: [{ type: 'hidra', count: 2 }, { type: 'egida', count: 1, delay: 2 }, { type: 'cardo', count: 2, delay: 3 }], timeout: 55, after: 12 },
    { groups: [{ type: 'strain', count: 16 }, { type: 'marcador', count: 1, delay: 3 }, { type: 'vortice', count: 1, delay: 4 }, { type: 'espina', count: 4, delay: 5 }], timeout: 55, after: 12 },
    { groups: [{ type: 'matrizArtillera', count: 1 }, { type: 'hidra', count: 1, delay: 8 }, { type: 'egida', count: 1, delay: 8 }], timeout: 80, after: 14 },
    { groups: [{ type: 'hidra', count: 2 }, { type: 'cardo', count: 3, delay: 2 }, { type: 'strain', count: 18, delay: 4 }, { type: 'egida', count: 2, delay: 5 }], timeout: 70, after: 8 },
  ],
};

G.data.missionDefs.m07 = {
  map: 'm07',
  steps: [
    { type: 'call', fn: (g) => {
      const q = g.map.poi('base');
      g.addAlly({ id: 'halcon', kind: 'base', label: 'Halcón-3', x: q.x, y: q.y });
    } },
    { type: 'dialogue', id: 'intro' },
    { type: 'surviveWaves', waveSet: 'm07', targetAlly: 'halcon', allyFrac: 0.45, guard: 'halcon',
      failText: 'Halcón-3 ha caído', text: 'Defiende Halcón-3' },
    { type: 'dialogue', id: 'outro', scene: true },
  ],
  secondary: [
    { id: 'baseIntacta', text: 'Halcón-3 termina con más del 50 % de casco', credits: 500,
      step: { type: 'allyHp', ally: 'halcon', min: 0.5 } },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'Nos han encontrado. Halcón-3 es la última base con astilleros en este sector: no puede caer.'],
      ['halcon', 'Torretas de la base en línea. Cobertura de 950 metros. Aguantaremos mientras tú limpies los flancos.'],
      ['sistema', 'Nuevos patrones: Hidra (pulso disruptor) y Égida (escudo de luz). Las Matrices Artilleras traen sus propias torretas.'],
      ['okafor', 'Destruye primero las Égidas: sin ellas, todo cae el doble de rápido. Y a las Matrices, solo cuando abren las aberturas.'],
    ],
    outro: [
      ['halcon', 'Última oleada contenida. Halcón-3 sigue en pie.'],
      ['ofelia', 'Lo has conseguido, piloto. Pero esto era solo una avanzada. Mañana, los faros.'],
    ],
  },
};

;

// ---- js/data/missions/m08.js ----
// Misión 8 — Red de Faros (DISENO.md 6, Acto II). Reactivar 4 estaciones-faro: activar una = quedarse 8 s dentro de su
// radio (la cuenta se pausa si el jugador sale). Cada faro activado atrae a una oleada. Enemigos nuevos: Arpón y Bulbo.
// Secundario: el último fragmento de plano del Bastión.
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};

G.data.maps.m08 = {
  w: 12000, h: 12000, seed: 909,
  start: { x: 1200, y: 10600 },
  radar: true,
  asteroids: { count: 500, clusters: 12, minR: 16, maxR: 90 },
  pois: [
    { id: 'f1', kind: 'station', label: 'Faro 1', x: 3800, y: 8400 },
    { id: 'f2', kind: 'station', label: 'Faro 2', x: 8200, y: 9000 },
    { id: 'f3', kind: 'station', label: 'Faro 3', x: 9000, y: 4400 },
    { id: 'f4', kind: 'station', label: 'Faro 4', x: 4200, y: 2600 },
    { id: 'salto', kind: 'jump', label: 'Punto de salto', x: 1200, y: 10900 },
  ],
  pickups: [
    { kind: 'repair',  x: 2500, y: 9300, value: 40 },
    { kind: 'repair',  x: 6000, y: 8800, value: 40 },
    { kind: 'repair',  x: 8800, y: 6800, value: 40 },
    { kind: 'repair',  x: 6600, y: 3200, value: 40 },
    { kind: 'credits', x: 5200, y: 6000, value: 120 },
    { kind: 'credits', x: 10200, y: 2800, value: 160 },
  ],
};

// Un faro activado atrae a su oleada: se genera a unos 800 px del jugador y hay que destruirla antes del siguiente.
const m08Wave = (n, groups) => groups.map((g) => Object.assign({ type: 'spawn', at: 'player', dist: 850, tag: 'ola' + n }, g))
  .concat([{ type: 'killAll', tag: 'ola' + n, text: `El faro ${n} atrae a una oleada: destrúyela` }]);

G.data.missionDefs.m08 = {
  map: 'm08',
  steps: [
    { type: 'discover', poi: 'f1' }, { type: 'discover', poi: 'f2' }, { type: 'discover', poi: 'f3' }, { type: 'discover', poi: 'f4' },
    { type: 'dialogue', id: 'intro' },
    { type: 'channel', poi: 'f1', r: 320, time: 8, checkpoint: true, text: 'Reactiva el faro 1: permanece dentro de su radio', say: 'f1' },
    ...m08Wave(1, [{ enemy: 'strain', count: 12 }, { enemy: 'arpon', count: 1 }]),
    { type: 'channel', poi: 'f2', r: 320, time: 8, checkpoint: true, text: 'Reactiva el faro 2', say: 'f2' },
    ...m08Wave(2, [{ enemy: 'bulbo', count: 2 }, { enemy: 'espina', count: 3 }, { enemy: 'strain', count: 8 }]),
    { type: 'channel', poi: 'f3', r: 320, time: 8, checkpoint: true, text: 'Reactiva el faro 3', say: 'f3' },
    ...m08Wave(3, [{ enemy: 'arpon', count: 2 }, { enemy: 'cardo', count: 2 }, { enemy: 'strain', count: 10 }]),
    { type: 'channel', poi: 'f4', r: 320, time: 8, checkpoint: true, text: 'Reactiva el faro 4', say: 'f4' },
    ...m08Wave(4, [{ enemy: 'arpon', count: 2 }, { enemy: 'bulbo', count: 2 }, { enemy: 'hidra', count: 1 }, { enemy: 'strain', count: 12 }]),
    { type: 'dialogue', id: 'outro', scene: true },
  ],
  secondary: [
    { id: 'plano', text: 'Recupera el fragmento de plano (Bastión) de los restos', credits: 300,
      step: { type: 'collect', item: 'planoBastion', count: 1, hidden: true, weak: true, guide: false,
        spawn: [{ x: 10200, y: 9800 }] } },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'La energía que alimenta la Tierra pasa por cuatro faros de este sector. Los han apagado. Hay que reactivarlos.'],
      ['okafor', 'Cada faro tarda ocho segundos en arrancar, y el arranque se nota: atrae a lo que quede cerca. Tienes que quedarte dentro de su radio.'],
      ['sistema', 'Nuevos patrones: Arpón (rayo guía y atracción) y Bulbo (kamikaze lento). Rompe la línea de visión del Arpón o salta cuando el rayo se ponga rojo.'],
    ],
    f1: [['halcon', 'Faro 1 en rango. Inicia el arranque.']],
    f2: [['halcon', 'Faro 2: mucho tráfico en la zona.']],
    f3: [['halcon', 'Faro 3. Cuidado con los Arpones, no te quedes en línea recta.']],
    f4: [['halcon', 'Faro 4, el último.']],
    outro: [
      ['ofelia', 'Red restablecida. La Tierra tiene energía de nuevo.'],
      ['okafor', 'Hay algo más: los faros han detectado una nave grande acercándose. No es de ellos, y su firma es... bella.'],
    ],
  },
};

;

// ---- js/data/missions/d2.js ----
// D2 — Ecos (DISENO.md 6, misión de descanso del Acto II). Patrulla tranquila por un campo de restos de la guerra.
// Se captan transmisiones que no son humanas y que anticipan la llegada de Asil. Combate mínimo.
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};

G.data.maps.d2 = {
  w: 9000, h: 9000, seed: 808,
  start: { x: 900, y: 8000 },
  radar: true,
  asteroids: { count: 220, clusters: 8, minR: 14, maxR: 70 },
  pois: [
    { id: 'e1', kind: 'ruin',   label: 'Casco de un crucero',    x: 2600, y: 6200 },
    { id: 'e2', kind: 'wreck',  label: 'Restos de un carguero',  x: 4800, y: 4400 },
    { id: 'e3', kind: 'ruin',   label: 'Estación abandonada',    x: 6800, y: 5800 },
    { id: 'e4', kind: 'beacon', label: 'Fuente de la señal',     x: 7600, y: 2000 },
    { id: 'salto', kind: 'jump', label: 'Punto de salto',        x: 1200, y: 8300 },
  ],
  pickups: [
    { kind: 'repair',  x: 3600, y: 5200, value: 40 },
    { kind: 'repair',  x: 5800, y: 5000, value: 40 },
    { kind: 'credits', x: 2000, y: 7000, value: 60 },
    { kind: 'credits', x: 5200, y: 3000, value: 90 },
    { kind: 'credits', x: 7000, y: 3600, value: 110 },
  ],
};

G.data.missionDefs.d2 = {
  map: 'd2',
  steps: [
    // Un par de guardias dormidos y nada más: es una misión tranquila.
    { type: 'spawn', enemy: 'strain', count: 3, at: { poi: 'e3' }, dist: 380, dormant: true, wake: 700, tag: 'guardia' },
    { type: 'spawn', enemy: 'espina', at: { poi: 'e4' }, dist: 380, dormant: true, wake: 700, tag: 'guardia' },
    { type: 'reachArea', poi: 'e1', r: 350, say: 'intro' },
    { type: 'dialogue', id: 'eco1' },
    { type: 'reachArea', poi: 'e2', r: 350 },
    { type: 'dialogue', id: 'eco2' },
    { type: 'reachArea', poi: 'e3', r: 350 },
    { type: 'dialogue', id: 'eco3' },
    { type: 'reachArea', poi: 'e4', r: 350 },
    { type: 'dialogue', id: 'eco4', scene: true },
    { type: 'reachArea', poi: 'salto', r: 250, text: 'Vuelve al punto de salto' },
    { type: 'dialogue', id: 'outro', scene: true },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'Nada de contactos esta vez, piloto. Recorre estos restos y dime qué ves. Me interesa más lo que oigas que lo que dispares.'],
    ],
    eco1: [
      ['sistema', 'Aviso: señal en banda ancha. Origen: no determinado. Patrón: repetitivo.'],
      ['okafor', 'No es un código nuestro. Parece una frecuencia... ¿musical?'],
    ],
    eco2: [
      ['desconocido', '···  hijos de la luz  ···  han despertado a los que duermen  ···'],
      ['ofelia', 'Esto no es un Incursor. Los Incursores no hablan.'],
    ],
    eco3: [
      ['desconocido', '···  vamos  ···  resistid  ···  nuestra nave sigue el rastro  ···'],
      ['okafor', 'Se acerca algo. Algo grande, y no es de ellos... creo.'],
    ],
    eco4: [
      ['desconocido', '···  dos lunas  ···  una puerta que se abre  ···  esperad  ···'],
      ['ofelia', 'Ha cesado. Quien sea, está de camino. Vuelve a casa, piloto.'],
    ],
    outro: [
      ['okafor', 'He grabado las transmisiones. Tienen la misma estructura que el lenguaje Axion, pero invertido. Como si alguien lo hubiera escrito antes que nosotros.'],
      ['ofelia', 'Descanso concedido. Mañana, Halcón-3 necesitará a todos sus pilotos.'],
    ],
  },
};

;

// ---- js/data/missions/act3.js ----
// Acto III (parte 2) — D3 "El emisario" y 10 "Hielo para Halcón-3" (DISENO.md 6). Las misiones 9 y 11 están en m09.js y m11.js.
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};
G.data.waveSets = G.data.waveSets || {};

// ---------------------------------------------------------------- D3 — El emisario
// Escena de diálogo en la base: Asil explica la guerra de su pueblo y se desbloquea su invocación (C) con un tutorial.
G.data.maps.d3 = {
  w: 5000, h: 5000, seed: 303,
  start: { x: 2500, y: 3400 },
  radar: false,
  asteroids: { count: 40, clusters: 3, minR: 14, maxR: 50 },
  pois: [{ id: 'base', kind: 'station', label: 'Halcón-3: hangar de visitantes', x: 2500, y: 2500, discovered: true }],
  pickups: [],
};

G.data.missionDefs.d3 = {
  map: 'd3',
  steps: [
    { type: 'dialogue', id: 'intro', scene: true },
    { type: 'dialogue', id: 'guerra', scene: true },
    { type: 'asilMode', mode: 'normal', unlock: true },
    { type: 'dialogue', id: 'tutorial', scene: true },
    { type: 'asilCall', say: 'tutorial2' },
    { type: 'wait', time: 7, text: 'Asil combate a tu lado: dispara una lanza de luz que perfora, te protege con un domo y atrae a parte de los enemigos' },
    { type: 'dialogue', id: 'outro', scene: true },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'Piloto, quiero que oiga esto en persona. Asil, adelante.'],
      ['desconocido', 'Gracias, comandante. Piloto: vi cómo luchabas contra los gemelos. No esperaba tanto de los hijos de la luz.'],
    ],
    guerra: [
      ['desconocido', 'Mi pueblo lleva mil ciclos en guerra con los Incursores del Espacio Oscuro. Yo soy su emisario: me enviaron a buscar aliados.'],
      ['ofelia', 'Los Incursores vinieron de ahí. Del otro lado de una puerta. ¿Es eso cierto?'],
      ['desconocido', 'Cierto. Y la puerta sigue abierta. Si la cerramos, esta guerra termina. Para eso necesito tu ayuda, piloto.'],
    ],
    tutorial: [
      ['desconocido', 'Mi nave puede combatir a tu lado. Llámame con la tecla C: acudiré durante cuarenta segundos.'],
      ['desconocido', 'Después necesitaré noventa para reponerme. No me pidas más de lo que puedo dar.'],
    ],
    tutorial2: [
      ['ofelia', 'Pruébalo ahora, piloto. Pulsa C.'],
    ],
    outro: [
      ['desconocido', 'Mi lanza de luz atraviesa a cuantos se pongan en la línea. Si tu casco cae a la mitad, levantaré un domo sobre ti. Una vez por llamada.'],
      ['ofelia', 'Con Asil de nuestra parte, cambia el rumbo de la guerra. Descansa: mañana vamos a por hielo para Halcón-3.'],
    ],
  },
};

// ---------------------------------------------------------------- Misión 10 — Hielo para Halcón-3
// Hay que romper asteroides helados (HP 60; sueltan de 1 a 3 cubos), cada cubo ralentiza un 3 % (máx. 10 a la vez) y se
// entregan en el colector de la base. Los Sembradores minan los campos de hielo. Decisión: tras los 20 cubos, la misión
// espera 45 s más por si se quiere cumplir el objetivo secundario (entregar 30 en total).
G.data.maps.m10 = {
  w: 11000, h: 11000, seed: 1010,
  start: { x: 1500, y: 9700 },
  radar: true,
  asteroids: { count: 420, clusters: 12, minR: 22, maxR: 100, iceFrac: 0.3 },
  pois: [
    { id: 'colector', kind: 'station', label: 'Colector de Halcón-3', x: 1800, y: 9200, discovered: true },
    { id: 'campo1', kind: 'bio', label: 'Campo de hielo', x: 5200, y: 7600 },
    { id: 'campo2', kind: 'bio', label: 'Campo de hielo', x: 7800, y: 4800 },
    { id: 'campo3', kind: 'bio', label: 'Campo de hielo', x: 4000, y: 3600 },
  ],
  pickups: [
    { kind: 'repair',  x: 3600, y: 8400, value: 40 },
    { kind: 'repair',  x: 6200, y: 6000, value: 40 },
    { kind: 'credits', x: 8800, y: 8600, value: 160 },
  ],
};

G.data.waveSets.m10 = {
  firstDelay: 40,
  waves: [
    { groups: [{ type: 'strain', count: 10 }, { type: 'espina', count: 2, delay: 3 }], timeout: 35, after: 25 },
    { groups: [{ type: 'sembrador', count: 1 }, { type: 'strain', count: 10, delay: 3 }], timeout: 40, after: 25 },
    { groups: [{ type: 'cardo', count: 2 }, { type: 'marcador', count: 1, delay: 2 }, { type: 'strain', count: 10, delay: 4 }], timeout: 40, after: 25 },
    { groups: [{ type: 'hidra', count: 1 }, { type: 'espina', count: 3, delay: 2 }, { type: 'strain', count: 12, delay: 4 }], timeout: 40, after: 25 },
    { groups: [{ type: 'sembrador', count: 2 }, { type: 'vortice', count: 1, delay: 3 }, { type: 'strain', count: 14, delay: 5 }], timeout: 45, after: 25 },
  ],
};

G.data.missionDefs.m10 = {
  map: 'm10',
  steps: [
    { type: 'spawn', enemy: 'sembrador', count: 2, at: { poi: 'campo1' }, dist: 350, dormant: true, wake: 1000, tag: 'guardia' },
    { type: 'spawn', enemy: 'sembrador', count: 2, at: { poi: 'campo2' }, dist: 350, dormant: true, wake: 1000, tag: 'guardia' },
    { type: 'spawn', enemy: 'sembrador', at: { poi: 'campo3' }, dist: 350, dormant: true, wake: 1000, tag: 'guardia' },
    { type: 'spawn', enemy: 'espina', count: 3, at: { poi: 'campo3' }, dist: 450, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'waves', waveSet: 'm10', say: 'intro' },
    { type: 'deliver', item: 'hielo', count: 20, poi: 'colector', text: 'Rompe asteroides helados y entrega 20 cubos en el colector' },
    { type: 'waves', waveSet: null, say: 'enough' },
    { type: 'wait', time: 45, text: 'Cubos suficientes. Si quieres el secundario, sigue entregando hasta 30' },
    { type: 'dialogue', id: 'outro', scene: true },
  ],
  secondary: [
    { id: 'treinta', text: 'Entrega 30 cubos de hielo en total', credits: 600,
      step: { type: 'deliver', item: 'hielo', count: 30, poi: 'colector', text: 'Entrega 30 cubos' } },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'Halcón-3 necesita agua para sus reactores y los convoyes no llegan. El cinturón de hielo está cerca.'],
      ['okafor', 'Dispara a los asteroides helados: se rompen y sueltan cubos. Cada cubo que cargues te ralentiza un tres por ciento, hasta diez a la vez.'],
      ['sistema', 'Aviso: firmas de Sembradores en los campos de hielo. Minas en la zona.'],
      ['desconocido', 'Puedo ayudarte si me llamas (C). Pero cuida de las minas: mi luz las hace estallar.'],
    ],
    enough: [
      ['okafor', 'Veinte cubos entregados: con eso ya hay agua para un mes. Si te sobra tiempo, treinta serían un lujo.'],
    ],
    outro: [
      ['ofelia', 'Misión cumplida. Halcón-3 tiene agua... y un amigo que no esperábamos.'],
    ],
  },
};

;

// ---- js/data/missions/act4.js ----
// Acto IV — El Espacio Oscuro (DISENO.md 6): misiones 12 a 17. Visión limitada a ~700 px (`dark: true` en el mapa; el
// escaneo y la luz de los disparos abren huecos). Asil: invocable con C salvo donde el guion lo cambia (`asil: 'always'`
// en la 12 y la 17, `'locked'` en la 16).
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};
G.data.waveSets = G.data.waveSets || {};

const act4Map = (id, seed, w, h, start, extra) => {
  G.data.maps[id] = Object.assign({
    w, h, seed, start, radar: true, dark: true,
    asteroids: { count: 220, clusters: 8, minR: 16, maxR: 90 },
    pois: [], pickups: [
      { kind: 'repair', x: start.x + 1400, y: start.y - 1200, value: 60 },
      { kind: 'repair', x: start.x + 3200, y: start.y - 2600, value: 60 },
      { kind: 'credits', x: start.x + 2400, y: start.y - 1800, value: 250 },
    ],
  }, extra);
};

// ---------------------------------------------------------------- Supervivencia infinita (post-juego)
// Oleadas sin fin al nivel del progreso, con récord local de tiempo (Progress.recordSurvival). Disponible tras la misión 17.
G.data.campaign.push({ id: 'sv', label: 'SV', act: 0, kind: 'survival', level: 'progress', repeatable: true, requires: ['m17'],
  title: 'Supervivencia infinita', desc: 'Oleadas sin fin al nivel de tu progreso. Se guarda tu mejor tiempo. Sal desde la pausa (Esc) cuando quieras: te quedas con lo conseguido.',
  rewards: { credits: 0 } });
G.data.missionDefs.sv = {
  map: 'sideA', waveSet: 'arena',
  steps: [
    { type: 'waves', waveSet: 'arena' },
    { type: 'freeRoam', text: 'Supervivencia infinita: aguanta todo lo que puedas (Esc para salir)' },
  ],
  dialogues: {},
};

// ---------------------------------------------------------------- 12 — Emboscada
act4Map('m12', 1212, 12000, 12000, { x: 2000, y: 10000 });
G.data.waveSets.m12 = {
  firstDelay: 10,
  waves: [
    { groups: [{ type: 'strain', count: 10 }, { type: 'espina', count: 2, delay: 3 }], timeout: 40, after: 8 },
    { groups: [{ type: 'acechador', count: 2 }, { type: 'strain', count: 8, delay: 3 }], timeout: 40, after: 8 },
    { groups: [{ type: 'medula', count: 1 }, { type: 'espina', count: 4, delay: 2 }, { type: 'strain', count: 8, delay: 4 }], timeout: 40, after: 8 },
    { groups: [{ type: 'acechador', count: 3 }, { type: 'cardo', count: 2, delay: 3 }], timeout: 40, after: 8 },
    { groups: [{ type: 'medula', count: 2 }, { type: 'hidra', count: 1, delay: 2 }, { type: 'strain', count: 10, delay: 4 }], timeout: 45, after: 8 },
    { groups: [{ type: 'acechador', count: 3 }, { type: 'egida', count: 1, delay: 2 }, { type: 'espina', count: 4, delay: 3 }], timeout: 45, after: 8 },
    { groups: [{ type: 'hidra', count: 2 }, { type: 'medula', count: 1, delay: 2 }, { type: 'acechador', count: 2, delay: 3 }, { type: 'strain', count: 12, delay: 4 }], timeout: 45, after: 8 },
    { groups: [{ type: 'hidra', count: 2 }, { type: 'vortice', count: 1, delay: 2 }, { type: 'medula', count: 2, delay: 3 }, { type: 'acechador', count: 4, delay: 4 }, { type: 'strain', count: 16, delay: 5 }], timeout: 55, after: 5 },
  ],
};
G.data.missionDefs.m12 = {
  map: 'm12', asil: 'always',
  steps: [
    { type: 'dialogue', id: 'intro' },
    { type: 'surviveWaves', waveSet: 'm12', text: 'Sobrevive a la emboscada (8 oleadas)' },
    { type: 'dialogue', id: 'outro', scene: true },
  ],
  dialogues: {
    intro: [
      ['asil', 'Hemos entrado en el Espacio Oscuro, piloto. Aquí no hay luz que no traigamos nosotros. Quédate cerca de mí.'],
      ['ofelia', 'Visibilidad mínima: sus sensores solo ven a setecientos metros. Escanea con F y dispara para ver.'],
      ['sistema', 'Aviso: Acechador (camuflado) y Médula (cura a los suyos) detectados. Es una emboscada.'],
      ['asil', 'Estaré a tu lado mientras dure. No hace falta llamarme.'],
    ],
    outro: [
      ['asil', 'Hemos resistido. Mi pueblo os regala una nave: la Aurora, nuestra mejor obra, hecha con vuestra tecnología.'],
      ['ofelia', 'Gracias, Asil. Lo vamos a necesitar: lo siguiente es una Progenitora.'],
    ],
  },
};

// ---------------------------------------------------------------- 13 — Progenitora Alfa
act4Map('m13', 1313, 16000, 16000, { x: 2000, y: 14000 }, { pois: [{ id: 'alfa', kind: 'bio', label: 'Progenitora Alfa', x: 11000, y: 6500, discovered: true }] });
G.data.missionDefs.m13 = {
  map: 'm13',
  steps: [
    { type: 'dialogue', id: 'intro' },
    { type: 'spawn', enemy: 'progenitoraAlfa', at: { poi: 'alfa' }, tag: 'alfa', checkpoint: true },
    { type: 'call', fn: (g) => { g.bossBar = { tag: 'alfa', name: 'Progenitora Alfa' }; } },
    { type: 'boss', tag: 'alfa', name: 'la Progenitora Alfa', text: 'Destruye los 4 úteros y después el corazón' },
    { type: 'dialogue', id: 'outro', scene: true },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'La primera Progenitora. Mide más de mil doscientos metros: es casi un escenario en sí misma.'],
      ['asil', 'Sus cuatro úteros producen Matrices. Mientras uno viva, el corazón está protegido. Y la rodean ocho torretas de haz.'],
      ['asil', 'Llámame con C cuando la lluvia de Matrices sea demasiado densa. Mi lanza atraviesa a las crías.'],
    ],
    outro: [
      ['asil', 'La primera ha caído. Quedan dos más, y la Reina.'],
      ['ofelia', 'Necesitamos saber dónde están. Hay unas ruinas en el Espacio Oscuro que podrían decírnoslo.'],
    ],
  },
};

// ---------------------------------------------------------------- 14 — El Archivo
act4Map('m14', 1414, 14000, 14000, { x: 1800, y: 12400 }, { pois: [
  { id: 't1', kind: 'ruin', label: 'Terminal', x: 4200, y: 10000 },
  { id: 't2', kind: 'ruin', label: 'Terminal', x: 8200, y: 11000 },
  { id: 't3', kind: 'ruin', label: 'Terminal', x: 6600, y: 6200 },
  { id: 't4', kind: 'ruin', label: 'Terminal', x: 10800, y: 3200 },
] });
G.data.waveSets.m14 = {
  firstDelay: 50,
  waves: [
    { groups: [{ type: 'strain', count: 10 }, { type: 'acechador', count: 2, delay: 3 }], timeout: 40, after: 35 },
    { groups: [{ type: 'espina', count: 4 }, { type: 'medula', count: 1, delay: 2 }], timeout: 40, after: 35 },
    { groups: [{ type: 'acechador', count: 3 }, { type: 'hidra', count: 1, delay: 3 }, { type: 'strain', count: 8, delay: 4 }], timeout: 45, after: 35 },
  ],
};
G.data.missionDefs.m14 = {
  map: 'm14',
  steps: [
    { type: 'spawn', enemy: 'espina', count: 3, at: { poi: 't2' }, dist: 380, dormant: true, wake: 900, tag: 'guardia' },
    { type: 'spawn', enemy: 'acechador', count: 2, at: { poi: 't3' }, dist: 320, dormant: true, wake: 700, tag: 'guardia' },
    { type: 'dialogue', id: 'intro' },
    { type: 'waves', waveSet: 'm14' },
    { type: 'scanTerminal', poi: 't1', text: 'Terminal 1/4: acércate y escanea (F)' },
    { type: 'scanTerminal', poi: 't2', text: 'Terminal 2/4: acércate y escanea (F)', say: 'a2' },
    { type: 'scanTerminal', poi: 't3', text: 'Terminal 3/4: acércate y escanea (F)', say: 'a3' },
    { type: 'spawn', enemy: 'legionario3', at: { poi: 't4' }, dist: 450, dormant: true, wake: 1100, tag: 'heraldo', say: 'heraldo', checkpoint: true },
    { type: 'boss', tag: 'heraldo', name: 'Legionario III — Heraldo', text: 'El Heraldo custodia el último terminal: derrótalo' },
    { type: 'scanTerminal', poi: 't4', text: 'Terminal 4/4: escanea (F)' },
    { type: 'waves', waveSet: null },
    { type: 'dialogue', id: 'outro', scene: true },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'Ruinas de una civilización que los Incursores aniquilaron. Quizá guarden la ubicación de las otras dos Progenitoras.'],
      ['asil', 'Hay cuatro terminales. Se activan escaneando cerca: el pulso les basta.'],
    ],
    a2: [['sistema', 'Terminal 1 activado: fragmentos de un mapa estelar.']],
    a3: [['sistema', 'Terminal 2 activado. Registros de un idioma que ya has oído en la radio.']],
    heraldo: [
      ['sistema', 'Contacto: nave de casco humano. Armamento superior al de tu mejor nave. Custodia el último terminal.'],
      ['asil', 'El Heraldo. Es lo más cercano a un general que tienen. Cuidado: cuando esté herido, llamará a más copias.'],
    ],
    outro: [
      ['sistema', 'Terminales activados. Reconstruyendo registro histórico...'],
      ['asil', 'No quería que lo vieras así. Los Incursores... eran ellos. La civilización de estas ruinas. Transformada por la Reina.'],
      ['ofelia', 'Nunca fueron invasores. Eran víctimas. Y ahora son nuestra guerra.'],
      ['sistema', 'Coordenadas obtenidas: Progenitora Beta en el sector noreste.'],
    ],
  },
};

// ---------------------------------------------------------------- 15 — Progenitora Beta
act4Map('m15', 1515, 16000, 16000, { x: 2000, y: 14000 }, { pois: [{ id: 'beta', kind: 'bio', label: 'Progenitora Beta', x: 11500, y: 6000, discovered: true }] });
G.data.missionDefs.m15 = {
  map: 'm15',
  steps: [
    { type: 'dialogue', id: 'intro' },
    { type: 'spawn', enemy: 'progenitoraBeta', at: { poi: 'beta' }, tag: 'beta', checkpoint: true },
    { type: 'call', fn: (g) => { g.bossBar = { tag: 'beta', name: 'Progenitora Beta' }; } },
    { type: 'boss', tag: 'beta', name: 'la Progenitora Beta', text: 'Destruye los 3 faros-ancla a la vez y ataca el corazón' },
    { type: 'dialogue', id: 'outro', scene: true },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'La Beta es un Leviatán incubándose. Si tardas más de seis minutos, eclosionará.'],
      ['asil', 'Su escudo solo cae mientras sus tres faros-ancla estén destruidos. Ellos se regeneran: rómpelos juntos.'],
    ],
    outro: [
      ['asil', 'Dos Progenitoras menos. La Reina está sola.'],
      ['ofelia', 'No te confíes. Descansa, piloto: el siguiente turno puede ser el más duro.'],
    ],
  },
};

// ---------------------------------------------------------------- 16 — Sin Asil
act4Map('m16', 1616, 14000, 14000, { x: 2000, y: 12400 }, { pois: [
  { id: 'a1', kind: 'bio', label: 'Vórtice-ancla', x: 5200, y: 9600 },
  { id: 'a2', kind: 'bio', label: 'Vórtice-ancla', x: 9000, y: 9000 },
  { id: 'a3', kind: 'bio', label: 'Vórtice-ancla', x: 11000, y: 5600 },
  { id: 'a4', kind: 'bio', label: 'Vórtice-ancla', x: 7000, y: 5000 },
  { id: 'a5', kind: 'bio', label: 'Vórtice-ancla', x: 4600, y: 3400 },
] });
G.data.waveSets.m16 = {
  firstDelay: 75,   // el Heraldo llega a los ~75 s
  waves: [
    { groups: [{ type: 'legionario3', count: 1 }, { type: 'strain', count: 8, delay: 3 }], timeout: 90, after: 30 },
    { groups: [{ type: 'acechador', count: 3 }, { type: 'espina', count: 4, delay: 2 }], timeout: 50, after: 30 },
    { groups: [{ type: 'hidra', count: 1 }, { type: 'strain', count: 12, delay: 3 }], timeout: 50, after: 30 },
  ],
};
G.data.missionDefs.m16 = {
  map: 'm16', asil: 'locked',
  steps: [
    { type: 'dialogue', id: 'intro' },
    { type: 'spawn', enemy: 'vorticeAncla', at: { poi: 'a1' }, tag: 'ancla' },
    { type: 'spawn', enemy: 'vorticeAncla', at: { poi: 'a2' }, tag: 'ancla' },
    { type: 'spawn', enemy: 'vorticeAncla', at: { poi: 'a3' }, tag: 'ancla' },
    { type: 'spawn', enemy: 'vorticeAncla', at: { poi: 'a4' }, tag: 'ancla' },
    { type: 'spawn', enemy: 'vorticeAncla', at: { poi: 'a5' }, tag: 'ancla' },
    { type: 'waves', waveSet: 'm16' },
    { type: 'killAll', tag: 'ancla', text: 'Destruye los 5 Vórtices-ancla sin ayuda de Asil' },
    { type: 'waves', waveSet: null },
    { type: 'asilMode', mode: 'normal', summon: true },
    { type: 'dialogue', id: 'outro', scene: true },
  ],
  dialogues: {
    intro: [
      ['asil', 'Piloto... la Reina nos ha tendido una trampa. Estoy atrapada en un campo de Vórtices gigantes. No puedo moverme.'],
      ['ofelia', 'Hay cinco Vórtices-ancla manteniendo el campo. Destrúyelos y la liberarás. Sin Asil, estás solo.'],
      ['sistema', 'Aviso: se aproxima un Heraldo (Legionario III). Tiempo estimado: 75 segundos.'],
    ],
    outro: [
      ['asil', 'Libre. Gracias, piloto. No sabía si seguiría con vida si me quedaba un ciclo más ahí dentro.'],
      ['ofelia', 'Ya no hay nada entre nosotros y la Reina. Prepara tu nave.'],
    ],
  },
};

// ---------------------------------------------------------------- 17 — Corazón Oscuro (final)
act4Map('m17', 1717, 18000, 18000, { x: 2400, y: 15600 }, { dark: false, pois: [{ id: 'corazon', kind: 'bio', label: 'Corazón Oscuro', x: 12200, y: 8200, discovered: true }] });
G.data.missionDefs.m17 = {
  map: 'm17', asil: 'always',
  steps: [
    { type: 'dialogue', id: 'intro' },
    // Fase 1 — Coraza (úteros + faros-ancla + torretas Lumen). Punto de control al empezar cada fase.
    { type: 'ensureBoss', enemy: 'corazonOscuro', tag: 'reina', poi: 'corazon', name: 'Corazón Oscuro', fleet: 4, startHp: 1, dark: false, checkpoint: true },
    { type: 'waitBoss', tag: 'reina', phase: 2, text: 'Fase 1 — Coraza: destruye los úteros y los faros-ancla, y ataca el corazón' },
    // Fase 2 — Despertar: el escenario se oscurece y aparecen Acechadores.
    { type: 'dialogue', id: 'despertar', wait: false },
    { type: 'ensureBoss', enemy: 'corazonOscuro', tag: 'reina', poi: 'corazon', name: 'Corazón Oscuro', fleet: 4, startHp: 0.55, dark: true, checkpoint: true },
    { type: 'waitBoss', tag: 'reina', phase: 3, text: 'Fase 2 — Despertar: escanea (F); la luz de tus disparos te guía' },
    // Fase 3 — Colapso: la Reina absorbe a sus criaturas; cordones y el asalto final al núcleo.
    { type: 'dialogue', id: 'colapso', wait: false },
    { type: 'ensureBoss', enemy: 'corazonOscuro', tag: 'reina', poi: 'corazon', name: 'Corazón Oscuro', fleet: 4, startHp: 0.22, dark: false, checkpoint: true },
    { type: 'boss', tag: 'reina', name: 'el Corazón Oscuro', text: 'Fase 3 — Colapso: destruye los cordones y acaba con su corazón' },
    { type: 'dialogue', id: 'final', scene: true },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'Toda la flota humana está contigo, piloto. Y Asil. Esta es la última batalla.'],
      ['asil', 'La Reina absorbe a sus propias criaturas para curarse. Habrá que romper sus cordones y dejarla indefensa. Después, todo el fuego al corazón.'],
      ['okafor', 'Armas cargadas. No fallaremos.'],
    ],
    despertar: [
      ['sistema', 'Alerta: la Reina absorbe la luz del sector. Visibilidad reducida.'],
      ['asil', 'Es su despertar. Escanea con F: la luz de tus disparos y mi propia luz te guiarán. ¡Cuidado con los Acechadores!'],
    ],
    colapso: [
      ['asil', '¡Está debilitada! Sujetaré su núcleo con un rayo tractor. Destruye los cordones que la alimentan.'],
      ['ofelia', 'Cuando el núcleo quede expuesto, dale con todo hasta que no quede nada.'],
    ],
    final: [
      ['sistema', 'Núcleo del Corazón Oscuro destruido. La puerta del Espacio Oscuro se cierra.'],
      ['asil', 'Se acabó. La puerta se cierra. Mi pueblo, el tuyo... somos libres.'],
      ['ofelia', 'Piloto, ha sido un honor. La Tierra nunca olvidará lo que hiciste.'],
      ['asil', 'Hijos de la luz... hasta pronto.'],
    ],
  },
};

;

// ---- js/data/missions/m09.js ----
// Misión 9 — Gemelos (DISENO.md 6, Acto III). Hay que destruir dos Leviatanes: el segundo llega cuando el primero baja
// del 50 %. A mitad de la misión aparece una nave desconocida que ataca a los Incursores: Asil, que lucha a favor del
// jugador el resto de la misión (versión guionizada: la invocación completa con la tecla C llega en la Fase 9).
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};

G.data.maps.m09 = {
  w: 14000, h: 14000, seed: 1909,
  start: { x: 2000, y: 12000 },
  radar: true,
  asteroids: { count: 320, clusters: 10, minR: 16, maxR: 90 },
  pois: [
    { id: 'cuna', kind: 'bio', label: 'Firma masiva', x: 9000, y: 6500, discovered: true },
  ],
  pickups: [
    { kind: 'repair',  x: 4500, y: 10000, value: 50 },
    { kind: 'repair',  x: 6500, y: 8200,  value: 50 },
    { kind: 'repair',  x: 8000, y: 9000,  value: 50 },
    { kind: 'repair',  x: 10500, y: 7500, value: 50 },
    { kind: 'credits', x: 5200, y: 7600,  value: 150 },
    { kind: 'credits', x: 11200, y: 9600, value: 200 },
  ],
};

G.data.missionDefs.m09 = {
  map: 'm09',
  steps: [
    { type: 'dialogue', id: 'intro' },
    { type: 'spawn', enemy: 'leviatan', at: { poi: 'cuna' }, tag: 'leviatan', checkpoint: true },
    { type: 'call', fn: (g) => { g.bossBar = { tag: 'leviatan', name: 'Leviatán' }; } },
    { type: 'waitBoss', tag: 'leviatan', below: 0.5, text: 'Destruye al primer Leviatán' },
    { type: 'spawn', enemy: 'leviatan', at: 'player', dist: 2400, tag: 'leviatan', say: 'segundo' },
    { type: 'wait', time: 6 },
    { type: 'call', fn: (g) => {
      const p = g.player;
      g.addAlly({ id: 'asil', kind: 'asil', label: 'Nave desconocida', x: p.x - 500, y: p.y + 300, angle: 0 });
      g.particles.emit(p.x - 500, p.y + 300, 0, 0, 0.8, 100, '#d8e8ff', 'ring', 0);
      g.toast('Una nave desconocida ataca a los Incursores', '#d8e8ff');
    }, say: 'asil' },
    { type: 'boss', tag: 'leviatan', name: 'Leviatanes' },
    { type: 'dialogue', id: 'outro', scene: true },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'Dos firmas masivas en el mismo sector. Gemelos: nunca habíamos visto algo así.'],
      ['okafor', 'Recuerda lo de la misión 6: las placas protegen el núcleo y solo se abre por instantes. Destruye las placas para hacerle más daño.'],
      ['sistema', 'Aviso: este Leviatán puede liberar Vórtices y Strains. A partir del 25 % de vida, se enfurece.'],
    ],
    segundo: [
      ['sistema', 'Segunda firma detectada. Se acerca desde el noreste.'],
      ['ofelia', 'Otro. ¡Piloto, mantén la distancia!'],
    ],
    asil: [
      ['sistema', 'Contacto desconocido: nave no catalogada. Armamento de energía. Está disparando a los Incursores.'],
      ['ofelia', 'No es nuestra. Pero está de nuestro lado... por ahora. No le dispares.'],
      ['desconocido', '···  hijos de la luz  ···  la puerta está abierta  ···'],
    ],
    outro: [
      ['desconocido', 'Soy Asil. He seguido a estos Incursores durante mucho tiempo. Necesito hablar con vuestro mando.'],
      ['ofelia', 'Aquí el comandante Ofelia. Llévala a Halcón-3, piloto. Quiero oír lo que tiene que decir.'],
    ],
  },
};

;

// ---- js/data/missions/m11.js ----
// Misión 11 — Behemot (DISENO.md 6, Acto III). Destruir al Behemot (masivo endurecido). Los enemigos de este nivel son
// endurecidos (HP ×1,25, ver G.data.hardenedMult). Le escoltan Égidas. Mini-jefe: el Legionario II (Réplica) aparece
// cuando el Behemot entra en la fase 2.
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};

G.data.maps.m11 = {
  w: 14000, h: 14000, seed: 2111,
  start: { x: 2000, y: 12000 },
  radar: true,
  asteroids: { count: 300, clusters: 9, minR: 16, maxR: 90 },
  pois: [
    { id: 'nido', kind: 'bio', label: 'Firma masiva', x: 9000, y: 6000, discovered: true },
  ],
  pickups: [
    { kind: 'repair',  x: 4800, y: 9800,  value: 60 },
    { kind: 'repair',  x: 7000, y: 8200,  value: 60 },
    { kind: 'repair',  x: 8800, y: 9400,  value: 60 },
    { kind: 'repair',  x: 11000, y: 7000, value: 60 },
    { kind: 'credits', x: 5600, y: 7400,  value: 200 },
    { kind: 'credits', x: 11600, y: 9000, value: 260 },
  ],
};

G.data.missionDefs.m11 = {
  map: 'm11',
  steps: [
    { type: 'dialogue', id: 'intro' },
    { type: 'spawn', enemy: 'behemot', at: { poi: 'nido' }, tag: 'behemot', checkpoint: true },
    { type: 'spawn', enemy: 'egida', count: 2, at: { poi: 'nido' }, dist: 520, tag: 'escolta' },
    { type: 'call', fn: (g) => { g.bossBar = { tag: 'behemot', name: 'Behemot' }; } },
    { type: 'waitBoss', tag: 'behemot', phase: 2, text: 'Destruye al Behemot (rompe las placas y ataca los núcleos)' },
    { type: 'spawn', enemy: 'legionario2', at: 'player', dist: 1000, tag: 'replica', say: 'replica' },
    { type: 'boss', tag: 'behemot', name: 'Behemot' },
    { type: 'killAll', tag: 'replica', text: 'Derrota a la Réplica' },
    { type: 'dialogue', id: 'outro', scene: true },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'El Behemot: una evolución del Leviatán. Tres núcleos, y su armadura vuelve a crecer a los veinte segundos.'],
      ['okafor', 'Cada núcleo está protegido por dos placas. Rómpelas y ataca el núcleo antes de que se regeneren.'],
      ['sistema', 'Aviso: Égidas escoltan al objetivo. Su grito desactiva vants y escudo. La carga se telegrafía con una franja roja.'],
    ],
    replica: [
      ['sistema', 'Contacto nuevo: nave de casco humano. Idéntica a tu nave más avanzada.'],
      ['ofelia', 'Otra copia. Esta vez de la mejor que tenemos. Acaba con ella.'],
    ],
    outro: [
      ['ofelia', 'Behemot abatido. Con esto, el frente de Halcón-3 queda a salvo.'],
      ['desconocido', '···  bien hecho, hijo de la luz  ···  aún queda el Espacio Oscuro  ···'],
    ],
  },
};

;

// ---- js/data/missions/side.js ----
// Misiones secundarias repetibles (DISENO.md 6.S). Aparecen en el hangar al completar la misión 3 y nunca bloquean la
// campaña. Su nivel es el del progreso del jugador (`level: 'progress'`) y su recompensa crece con él (Progress.rewardCredits).
// Ids: s1 chatarreo · s2 escolta · s3 cacería · s4 pilotaje · s5 supervivencia.
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};
G.data.waveSets = G.data.waveSets || {};

// ---------- Mapas ----------
G.data.maps.sideA = {   // chatarreo, cacería y supervivencia: campo abierto
  w: 9000, h: 9000, seed: 1101, tokens: 0,
  start: { x: 4500, y: 6800 },
  radar: true,
  asteroids: { count: 260, clusters: 8, minR: 16, maxR: 80 },
  pois: [{ id: 'centro', kind: 'wreck', label: 'Restos', x: 4500, y: 4500, discovered: true }],
  pickups: [
    { kind: 'repair', x: 3000, y: 5800, value: 40 },
    { kind: 'repair', x: 6000, y: 5800, value: 40 },
  ],
};
G.data.maps.sideEsc = {  // escolta: ruta de oeste a este
  w: 12000, h: 6000, seed: 1102, tokens: 0,
  start: { x: 900, y: 3000 },
  radar: true,
  asteroids: { count: 240, clusters: 7, minR: 16, maxR: 80 },
  pois: [
    { id: 'origen',  kind: 'station', label: 'Puerto de carga',   x: 1200, y: 3000, discovered: true },
    { id: 'destino', kind: 'jump',    label: 'Punto de entrega',  x: 11000, y: 3000, discovered: true },
  ],
  pickups: [{ kind: 'repair', x: 4200, y: 3200, value: 40 }, { kind: 'repair', x: 8000, y: 2800, value: 40 }],
};
G.data.maps.sidePil = {  // pilotaje: campo denso
  w: 8000, h: 8000, seed: 1103, tokens: 0,
  start: { x: 4000, y: 7000 },
  radar: false,
  asteroids: { count: 520, clusters: 10, minR: 18, maxR: 90 },
  pois: [],
  pickups: [],
};

// ---------- Oleadas ligeras ----------
G.data.waveSets.sideLight = {
  firstDelay: 8,
  waves: [
    { groups: [{ type: 'strain', count: 6 }], timeout: 25, after: 15 },
    { groups: [{ type: 'strain', count: 6 }, { type: 'espina', count: 1, delay: 3 }], timeout: 25, after: 15 },
    { groups: [{ type: 'strain', count: 8 }, { type: 'espina', count: 2, delay: 3 }], timeout: 30, after: 15 },
    { groups: [{ type: 'strain', count: 8 }, { type: 'cardo', count: 1, delay: 2 }], timeout: 30, after: 15 },
    { groups: [{ type: 'strain', count: 10 }, { type: 'espina', count: 2, delay: 3 }], timeout: 30, after: 15 },
  ],
};
G.data.waveSets.sideEscort = {
  firstDelay: 15,
  waves: [
    { groups: [{ type: 'strain', count: 8 }, { type: 'espina', count: 2, delay: 3 }], timeout: 35, after: 15 },
    { groups: [{ type: 'strain', count: 10 }, { type: 'cardo', count: 1, delay: 3 }], timeout: 35, after: 15 },
    { groups: [{ type: 'espina', count: 4 }, { type: 'strain', count: 10, delay: 3 }], timeout: 35, after: 15 },
    { groups: [{ type: 'strain', count: 12 }, { type: 'marcador', count: 1, delay: 3 }, { type: 'cardo', count: 1, delay: 4 }], timeout: 40, after: 15 },
    { groups: [{ type: 'strain', count: 12 }, { type: 'espina', count: 3, delay: 3 }, { type: 'hidra', count: 1, delay: 5 }], timeout: 40, after: 15 },
    { groups: [{ type: 'strain', count: 14 }, { type: 'cardo', count: 2, delay: 3 }], timeout: 40, after: 15 },
  ],
};

// ---------- Utilidades ----------
// Posiciones repartidas al azar (pero siempre las mismas) por un rectángulo.
const sidePoints = (seed, n, x0, y0, x1, y1) => {
  const r = G.util.rng(seed), out = [];
  for (let i = 0; i < n; i++) out.push({ x: x0 + r() * (x1 - x0), y: y0 + r() * (y1 - y0) });
  return out;
};

// Nodriza de la cacería: la que toca según el progreso (nivel 3-: Enjambre, 4-5: Artillera, 6-7: Focal, 8-9: Sembradora, 10+: Simbionte).
G.data.huntMatrix = function (level) {
  return level <= 3 ? 'matrizEnjambre' : level <= 5 ? 'matrizArtillera' : level <= 7 ? 'matrizFocal' : level <= 9 ? 'matrizSembradora' : 'matrizSimbionte';
};

// Circuito de anillos (desafío de pilotaje): una elipse con 12 puntos.
const pilotRings = (() => {
  const r = G.util.rng(55), out = [];
  for (let i = 0; i < 12; i++) {
    const a = Math.PI / 2 + (i / 12) * Math.PI * 2;
    out.push({ x: 4000 + Math.cos(a) * 2900 + (r() - 0.5) * 300, y: 4000 + Math.sin(a) * 2700 + (r() - 0.5) * 300 });
  }
  return out;
})();

// ---------- S1: Chatarreo ----------
G.data.missionDefs.s1 = {
  map: 'sideA',
  steps: [
    { type: 'waves', waveSet: 'sideLight', say: 'intro' },
    { type: 'any', text: 'Recoge 15 contenedores antes de que se agote el tiempo', of: [
      { type: 'collect', item: 'contenedor', count: 15, guide: true, spawn: sidePoints(31, 15, 900, 900, 8100, 8100) },
      { type: 'timer', time: 240, fail: true, failText: 'Se acabó el tiempo: contenedores insuficientes' },
    ] },
    { type: 'waves', waveSet: null },
    { type: 'dialogue', id: 'outro' },
  ],
  dialogues: {
    intro: [['ofelia', 'Chatarreo: hay contenedores sueltos de las últimas batallas. Recoge 15 en cuatro minutos. Habrá patrullas ligeras.']],
    outro: [['ofelia', 'Cargamento recuperado. Buen trabajo.']],
  },
};

// ---------- S2: Escolta de carguero ----------
G.data.missionDefs.s2 = {
  map: 'sideEsc',
  steps: [
    { type: 'dialogue', id: 'intro' },
    { type: 'escort', say: 'go', speed: 100, leash: 700, waveSet: 'sideEscort', allyFrac: 0.4,
      ally: { id: 'carguero', kind: 'freighter', label: 'Carguero Bruma', hp: 700, poi: 'origen', dx: 150 },
      path: [{ x: 4200, y: 2600 }, { x: 7200, y: 3400 }, { poi: 'destino' }],
      doneText: 'El Bruma llega a su destino', failText: 'El carguero Bruma ha sido destruido' },
    { type: 'waves', waveSet: null },
    { type: 'dialogue', id: 'outro' },
  ],
  dialogues: {
    intro: [['ofelia', 'El carguero Bruma lleva suministros a la colonia. Es lento y no tiene armas: no lo pierdas de vista, no avanza si te alejas.']],
    go: [['sistema', 'Carguero Bruma en ruta. Distancia al punto de entrega: 10 000 metros.']],
    outro: [['ofelia', 'Entrega completada. La colonia os lo agradece.']],
  },
};

// ---------- S3: Cacería ----------
G.data.missionDefs.s3 = {
  map: 'sideA',
  steps: [
    { type: 'call', fn: (g) => {
      const type = G.data.huntMatrix(g.progressLevel || g.level), U = G.util;
      const a = U.rand(0, Math.PI * 2), q = g.map.poi('centro');
      const e = g.spawnEnemy(type, q.x + Math.cos(a) * 500, q.y + Math.sin(a) * 500);
      e.tag = 'caza'; e.awake = false; e.wakeRadius = 900;
      g.huntName = e.def.name;
    } },
    { type: 'dialogue', id: 'intro' },
    { type: 'boss', tag: 'caza', name: 'la Matriz objetivo' },
    { type: 'dialogue', id: 'outro' },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'Cacería: una nodriza se ha instalado en los restos del centro del sector. Elimínala antes de que críe un enjambre.'],
      ['okafor', 'Recuerda: solo recibe daño extra cuando abre sus aberturas para generar. Escanéala (F) para verla desde lejos.'],
    ],
    outro: [['ofelia', 'Nodriza destruida. El sector queda despejado.']],
  },
};

// ---------- S4: Desafío de pilotaje ----------
G.data.missionDefs.s4 = {
  map: 'sidePil',
  steps: [
    { type: 'dialogue', id: 'intro' },
    { type: 'rings', points: pilotRings, r: 120, noWeapons: true },
    { type: 'call', fn: (g, m) => {
      const t = m.vars.ringTime || 999, bonus = Math.max(0, Math.round((110 - t) * 6));
      g.credits += bonus;
      g.toast(`Circuito en ${t.toFixed(1)} s · bonus de tiempo +${bonus} cr`, '#9fffb0');
    } },
    { type: 'dialogue', id: 'outro' },
  ],
  dialogues: {
    intro: [['ofelia', 'Desafío de pilotaje: doce anillos entre los asteroides, sin armas. Cuanto más rápido, más bonus. Un anillo cada vez, en orden.']],
    outro: [['ofelia', 'Circuito completado. Buenas manos, piloto.']],
  },
};

// ---------- S5: Supervivencia ----------
G.data.missionDefs.s5 = {
  map: 'sideA',
  steps: [
    { type: 'waves', waveSet: 'arena', say: 'intro' },
    { type: 'surviveTime', time: 300, perMinute: 150 },
    { type: 'waves', waveSet: null },
    { type: 'dialogue', id: 'outro' },
  ],
  dialogues: {
    intro: [['ofelia', 'Supervivencia: oleadas sin fin. Cobras 150 créditos por cada minuto que aguantes, hasta cinco. Cuando quieras, sal desde la pausa.']],
    outro: [['ofelia', 'Cinco minutos. Eso es temple.']],
  },
};

// ---------- S6: Supervivencia contra legionarios ----------
G.data.legionArena = {
  first: 4, rest: 5,            // s hasta la primera oleada y entre oleadas
  growEvery: 2, maxCount: 4,    // 1 legionario, +1 cada 2 oleadas, máximo 4 a la vez
  heraldFrom: 3, heraldStep: 0.12, heraldMax: 0.6,   // probabilidad de Heraldo (III) en vez de Réplica (II)
  min: 700, max: 900,           // distancia al jugador al aparecer
  credits: 80,                  // por baja (menos que en la campaña: las oleadas no terminan)
  devTop: 6,                    // modo desarrollador: se elige entre las 6 naves más caras
};
G.data.missionDefs.s6 = {
  map: 'sideA',
  devLaunch: true,              // con ?dev hay un segundo botón para lanzarla con las mejores naves
  steps: [{ type: 'legionArena', say: 'intro' }],
  dialogues: {
    intro: [['ofelia', 'Solo legionarios, y no van a dejar de llegar. Cada uno copia una nave. Cuando quieras, sal desde la pausa.']],
  },
};


;

// ---- js/world/starfield.js ----
// Fondo estrellado infinito con parallax.
// Cada capa se divide en celdas en espacio de PANTALLA; el contenido de cada celda se genera
// de forma determinista con un hash (no se guarda nada en memoria y nunca se repite a la vista).
G.Starfield = class {
  constructor(seed = 1337) {
    this.seed = seed;
    // parallax: fracción del movimiento de la cámara que sigue la capa (1 = se mueve como el mundo).
    this.layers = [
      { parallax: 0.10, cell: 180, count: 7, size: [0.4, 1.0], alpha: [0.20, 0.55], twinkle: 0 },
      { parallax: 0.30, cell: 240, count: 5, size: [0.7, 1.5], alpha: [0.35, 0.75], twinkle: 0.3 },
      { parallax: 0.60, cell: 320, count: 3, size: [1.1, 2.2], alpha: [0.55, 1.00], twinkle: 0.6 },
    ];
    this.nebula = { parallax: 0.04, cell: 1100, chance: 0.45 };
    this.nebulaColors = [
      [90, 60, 160],   // violeta
      [40, 80, 150],   // azul
      [30, 110, 130],  // cian oscuro
      [120, 50, 110],  // magenta
    ];
    this.starTints = ['#ffffff', '#cfe3ff', '#fff1d6', '#d8d0ff'];
  }

  // cam: G.Camera ya interpolada. time: segundos (para el titileo). Dibuja en px CSS, sin transformación.
  draw(ctx, cam, time) {
    const w = cam.viewW, h = cam.viewH;

    // Fondo base
    ctx.fillStyle = '#04050b';
    ctx.fillRect(0, 0, w, h);

    this._drawNebulae(ctx, cam, w, h);

    for (let li = 0; li < this.layers.length; li++) {
      this._drawLayer(ctx, cam, w, h, this.layers[li], li, time);
    }
  }

  _drawNebulae(ctx, cam, w, h) {
    const n = this.nebula, U = G.util;
    // Las nebulosas son grandes: se recorren con margen de una celda.
    const ox = cam.rx * n.parallax * cam.zoom - w / 2;
    const oy = cam.ry * n.parallax * cam.zoom - h / 2;
    const c0x = Math.floor(ox / n.cell) - 1, c1x = Math.floor((ox + w) / n.cell) + 1;
    const c0y = Math.floor(oy / n.cell) - 1, c1y = Math.floor((oy + h) / n.cell) + 1;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let cy = c0y; cy <= c1y; cy++) {
      for (let cx = c0x; cx <= c1x; cx++) {
        const r = U.rng(U.hash2(cx, cy, this.seed + 999));
        if (r() > n.chance) continue;
        const px = (cx + r()) * n.cell - ox;
        const py = (cy + r()) * n.cell - oy;
        const rad = n.cell * (0.5 + r() * 0.7);
        const col = this.nebulaColors[Math.floor(r() * this.nebulaColors.length)];
        const a = 0.05 + r() * 0.07;
        const g = ctx.createRadialGradient(px, py, 0, px, py, rad);
        g.addColorStop(0, `rgba(${col[0]},${col[1]},${col[2]},${a})`);
        g.addColorStop(0.5, `rgba(${col[0]},${col[1]},${col[2]},${a * 0.45})`);
        g.addColorStop(1, `rgba(${col[0]},${col[1]},${col[2]},0)`);
        ctx.fillStyle = g;
        ctx.fillRect(px - rad, py - rad, rad * 2, rad * 2);
      }
    }
    ctx.restore();
  }

  _drawLayer(ctx, cam, w, h, L, li, time) {
    const U = G.util;
    // Origen de la capa en px de pantalla. Las capas no se escalan con el zoom
    // para que las estrellas mantengan un tamaño nítido; solo su desplazamiento.
    const ox = cam.rx * L.parallax * cam.zoom - w / 2;
    const oy = cam.ry * L.parallax * cam.zoom - h / 2;
    const c0x = Math.floor(ox / L.cell), c1x = Math.floor((ox + w) / L.cell);
    const c0y = Math.floor(oy / L.cell), c1y = Math.floor((oy + h) / L.cell);

    for (let cy = c0y; cy <= c1y; cy++) {
      for (let cx = c0x; cx <= c1x; cx++) {
        const r = U.rng(U.hash2(cx, cy, this.seed + li * 7919));
        for (let i = 0; i < L.count; i++) {
          const sx = (cx + r()) * L.cell - ox;
          const sy = (cy + r()) * L.cell - oy;
          const size = U.lerp(L.size[0], L.size[1], r());
          let alpha = U.lerp(L.alpha[0], L.alpha[1], r());
          const tint = this.starTints[Math.floor(r() * this.starTints.length)];
          const phase = r() * Math.PI * 2;
          if (L.twinkle > 0) {
            alpha *= 1 - L.twinkle * 0.5 * (1 + Math.sin(time * (1.5 + phase) + phase));
          }
          if (sx < -4 || sy < -4 || sx > w + 4 || sy > h + 4) continue;
          ctx.globalAlpha = alpha;
          ctx.fillStyle = tint;
          if (size < 1.3) {
            ctx.fillRect(sx, sy, size, size);
          } else {
            ctx.beginPath();
            ctx.arc(sx, sy, size * 0.6, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
    }
    ctx.globalAlpha = 1;
  }
};

;

// ---- js/world/particles.js ----
// Partículas con pool: puntos, chispas (líneas) y anillos de onda expansiva.
G.Particles = class {
  constructor() {
    this.pool = new G.Pool(() => ({}));
  }

  get count() { return this.pool.active.length; }

  emit(x, y, vx, vy, life, size, color, type = 'dot', drag = 2) {
    const p = this.pool.obtain();
    p.x = x; p.y = y; p.vx = vx; p.vy = vy;
    p.life = p.maxLife = life;
    p.size = size; p.color = color; p.type = type; p.drag = drag;
    return p;
  }

  // Ráfaga radial.
  burst(x, y, count, speedMin, speedMax, life, size, color, type = 'dot') {
    const U = G.util;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = U.rand(speedMin, speedMax);
      this.emit(x, y, Math.cos(a) * s, Math.sin(a) * s, life * U.rand(0.6, 1.2), size * U.rand(0.7, 1.3), color, type, 3);
    }
  }

  // Explosión completa. scale ~1 para un enemigo pequeño.
  explosion(x, y, scale, color) {
    G.Audio.at(scale >= 2 ? 'bigBoom' : 'boom', x, y, 0.05);
    this.burst(x, y, Math.round(10 * scale), 80, 320 * scale, 0.45, 2, color, 'spark');
    this.burst(x, y, Math.round(8 * scale), 30, 160 * scale, 0.6, 2.5 * scale, '#ffe2b0', 'dot');
    this.emit(x, y, 0, 0, 0.35, 28 * scale, color, 'ring', 0);
    this.emit(x, y, 0, 0, 0.18, 14 * scale, '#ffffff', 'flash', 0);
  }

  update(dt) {
    const a = this.pool.active;
    for (let i = a.length - 1; i >= 0; i--) {
      const p = a[i];
      p.life -= dt;
      if (p.life <= 0) { this.pool.releaseAt(i); continue; }
      const f = 1 / (1 + p.drag * dt);
      p.vx *= f; p.vy *= f;
      p.x += p.vx * dt; p.y += p.vy * dt;
    }
  }

  draw(ctx) {
    const a = this.pool.active;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < a.length; i++) {
      const p = a[i];
      const t = p.life / p.maxLife; // 1 -> 0
      ctx.globalAlpha = t;
      switch (p.type) {
        case 'dot': {
          const s = p.size * (0.4 + 0.6 * t);
          ctx.fillStyle = p.color;
          ctx.fillRect(p.x - s / 2, p.y - s / 2, s, s);
          break;
        }
        case 'spark': {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = p.size * 0.6;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04);
          ctx.stroke();
          break;
        }
        case 'ring': {
          ctx.strokeStyle = p.color;
          ctx.lineWidth = 2.5 * t + 0.5;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (1 - t) + 2, 0, Math.PI * 2);
          ctx.stroke();
          break;
        }
        case 'flash': {
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (0.5 + 0.5 * t), 0, Math.PI * 2);
          ctx.fill();
          break;
        }
      }
    }
    ctx.restore();
  }
};

;

// ---- js/world/projectiles.js ----
// Proyectiles con pool y colisión por segmento (no atraviesan objetivos aunque vayan rápido).
// team 0 = jugador (daña enemigos), team 1 = enemigos (daña al jugador). Sin fuego amigo entre enemigos.
G.TEAM_PLAYER = 0;
G.TEAM_ENEMY = 1;

G.Projectiles = class {
  constructor() {
    this.pool = new G.Pool(() => ({}));
    this._near = [];
  }

  get count() { return this.pool.active.length; }

  spawn(x, y, angle, speed, dmg, range, radius, color, team, length = 0) {
    const b = this.pool.obtain();
    b.x = b.prevX = x; b.y = b.prevY = y;
    b.dirX = Math.cos(angle); b.dirY = Math.sin(angle);
    b.vx = b.dirX * speed; b.vy = b.dirY * speed;
    b.life = range / speed;
    b.dmg = dmg; b.radius = radius; b.color = color; b.team = team; b.length = length;
    // Opcionales (se reinician porque los objetos del pool se reutilizan):
    b.effect = null;          // estado que aplica al jugador: { status, ...params }
    b.style = null;           // 'spore' | 'pulse' (dibujo)
    b.ignoreAttached = false; // los cañones y misiles del jugador no dañan a los parásitos adheridos
    b.pierce = false;         // lanza de luz de Asil: atraviesa a los enemigos (los daña una sola vez cada uno)
    b.hits = null;
    b.link = null;            // disparo de enlace: la nave que lo lanzó
    b.deflected = false;      // repelido por el Vórtice: ya no hace daño
    return b;
  }

  // Aplica el efecto de un proyectil enemigo al jugador.
  applyEffect(b, p, game) {
    const f = b.effect;
    if (!f) return;
    switch (f.status) {
      case 'slow':
        if (p.applyStatus('slow', { duration: f.duration, mult: f.mult })) game.toast('¡Ralentizado!', '#d4ff4a');
        break;
      case 'disable':
        p.applyStatus('disable', { duration: f.duration });
        game.toast('¡Sistemas inhabilitados!', '#9ab8ff');
        break;
      case 'pull':
        if (f.owner && f.owner.alive) p.applyStatus('pull', { duration: f.duration, x: f.owner.x, y: f.owner.y, speed: f.speed });
        break;
    }
  }

  update(dt, game) {
    const a = this.pool.active, near = this._near, U = G.util;
    for (let i = a.length - 1; i >= 0; i--) {
      const b = a[i];
      b.prevX = b.x; b.prevY = b.y;
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.life -= dt;
      let dead = b.life <= 0;

      // Los asteroides detienen todos los proyectiles.
      if (!dead && game.map) {
        const ast = game.map.hitAsteroid(b.prevX, b.prevY, b.x, b.y, b.radius);
        if (ast) {
          if (ast.ice && b.team === G.TEAM_PLAYER && b.dmg > 0) game.map.damageAsteroid(ast, b.dmg, game);   // hielo: se rompe
          if (ast.host && b.team === G.TEAM_PLAYER && game.strains) game.strains.hitHost(ast);               // Strain escondido
          game.particles.burst(b.x, b.y, 4, 40, 160, 0.2, 2, ast.ice ? '#bfe8ff' : '#c8b8a0', 'spark');
          dead = true;
        }
      }

      if (!dead && b.team === G.TEAM_PLAYER) {
        const mx = (b.prevX + b.x) / 2, my = (b.prevY + b.y) / 2;
        const half = Math.abs(b.vx * dt) + Math.abs(b.vy * dt);
        game.grid.query(mx, my, half + b.radius + 40, near);
        for (let j = 0; j < near.length; j++) {
          const e = near[j];
          if (!e.alive || e.ghost || (e.attached && b.ignoreAttached)) continue;
          if (U.segCircle(b.prevX, b.prevY, b.x, b.y, e.x, e.y, e.radius + b.radius)) {
            if (e.shells && G.Boss.covered(e, b.prevX, b.prevY, b.x, b.y, b.radius)) continue;
            if (b.pierce) {   // perfora: daña una vez a cada enemigo y sigue
              if (!b.hits) b.hits = [];
              if (b.hits.includes(e)) continue;
              b.hits.push(e);
              e.takeDamage(b.dmg, game);
              game.particles.burst(b.x, b.y, 5, 60, 240, 0.22, 2, b.color, 'spark');
              continue;
            }
            if (b.link) G.PlayerWeapons.chain(e, b, game);
            else e.takeDamage(b.dmg, game);
            game.particles.burst(b.x, b.y, 5, 60, 240, 0.22, 2, b.color, 'spark');
            dead = true;
            break;
          }
        }
        // Los disparos del jugador detonan las minas.
        if (!dead) {
          for (const m of game.mines.list) {
            if (m.alive && Math.abs(m.x - b.x) < 60 && Math.abs(m.y - b.y) < 60 &&
                U.segCircle(b.prevX, b.prevY, b.x, b.y, m.x, m.y, m.radius + b.radius)) {
              game.mines.detonate(m, game);
              dead = true;
              break;
            }
          }
        }
      } else if (!dead && b.team === G.TEAM_ENEMY) {
        const p = game.player;
        // Los vants interceptan los disparos enemigos.
        const dr = p.drones;
        if (dr && p.alive) {
          for (const d of dr.list) {
            if (d.alive && U.segCircle(b.prevX, b.prevY, b.x, b.y, d.x, d.y, d.radius + b.radius)) {
              dr.damage(d, b.dmg, game);
              game.particles.burst(b.x, b.y, 5, 60, 200, 0.2, 2, '#8fffe0', 'spark');
              dead = true;
              break;
            }
          }
        }
        // Aliados de misión (cápsulas, lanzaderas): solo les afecta el daño, no los efectos.
        if (!dead && b.dmg > 0 && game.allies) {
          for (const al of game.allies) {
            if (al.alive && U.segCircle(b.prevX, b.prevY, b.x, b.y, al.x, al.y, al.hitRadius + b.radius)) {
              al.takeDamage(b.dmg, game);
              game.particles.burst(b.x, b.y, 5, 60, 200, 0.2, 2, b.color, 'spark');
              dead = true;
              break;
            }
          }
        }
        if (!dead && !b.deflected && p.alive && U.segCircle(b.prevX, b.prevY, b.x, b.y, p.x, p.y, p.hitRadius + b.radius)) {
          if (p.deflectChance && Math.random() < p.deflectChance) {   // Vórtice: el disparo rebota hacia fuera
            const speed = Math.hypot(b.vx, b.vy), a = Math.atan2(b.prevY - p.y, b.prevX - p.x);
            b.dirX = Math.cos(a); b.dirY = Math.sin(a);
            b.vx = b.dirX * speed; b.vy = b.dirY * speed;
            b.dmg = 0; b.effect = null; b.deflected = true;
            game.particles.burst(b.x, b.y, 5, 60, 200, 0.2, 2, p.color, 'spark');
            continue;
          }
          const hit = b.dmg > 0 ? p.takeDamage(b.dmg, game, false) : !(p.immuneT > 0 || p.shieldQT > 0);
          if (hit) this.applyEffect(b, p, game);
          game.particles.burst(b.x, b.y, 6, 60, 200, 0.25, 2, b.color, 'spark');
          dead = true;
        }
      }

      if (dead) this.pool.releaseAt(i);
    }
  }

  draw(ctx, alpha) {
    const a = this.pool.active;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (let i = 0; i < a.length; i++) {
      const b = a[i];
      const x = b.prevX + (b.x - b.prevX) * alpha;
      const y = b.prevY + (b.y - b.prevY) * alpha;
      if (b.length > 0) {
        // Rayo alargado (láser del jugador)
        const tx = x - b.dirX * b.length, ty = y - b.dirY * b.length;
        ctx.strokeStyle = b.color;
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = b.radius * 2.6;
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = b.radius * 0.9;
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
      } else if (b.style === 'pulse') {
        // Pulso disruptor (Hidra): anillo eléctrico
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.9;
        ctx.beginPath(); ctx.arc(x, y, b.radius * (0.8 + 0.3 * Math.random()), 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = b.color;
        ctx.beginPath(); ctx.arc(x, y, b.radius * 1.8, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();
      } else {
        // Orbe (disparo enemigo; las esporas son más grandes y "blandas")
        ctx.globalAlpha = b.style === 'spore' ? 0.5 : 0.35;
        ctx.fillStyle = b.color;
        ctx.beginPath(); ctx.arc(x, y, b.radius * 2, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath(); ctx.arc(x, y, b.radius, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff6e0';
        ctx.beginPath(); ctx.arc(x, y, b.radius * 0.45, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }
};

;

// ---- js/world/missiles.js ----
// Misiles autoguiados con daño de área. team 0 = jugador (daña enemigos), 1 = enemigo (daña al jugador).
G.Missiles = class {
  constructor() {
    this.list = [];
    this._near = [];
  }

  get count() { return this.list.length; }

  spawn(x, y, angle, target, W, team, dmgMult = 1, extra = null) {
    G.Audio.at('missile', x, y, 0.08);
    const m = {
      x, y, prevX: x, prevY: y, angle, speed: W.speed, target, W, team,
      dmg: W.dmg * dmgMult, aoeDmg: W.aoeDmg * dmgMult,
      life: W.range / ((W.speed + W.maxSpeed) / 2), alive: true,
    };
    if (extra) Object.assign(m, extra);   // wave: { base, phase, t } para los misiles en onda
    this.list.push(m);
  }

  update(dt, game) {
    const U = G.util, near = this._near;
    for (const m of this.list) {
      if (!m.alive) continue;
      const W = m.W;
      m.prevX = m.x; m.prevY = m.y;
      m.life -= dt;

      // Re-adquirir objetivo si el suyo murió
      if (m.team === G.TEAM_PLAYER && W.homing !== false && (!m.target || !m.target.alive)) {
        m.target = null;
        let best = W.retargetRadius;
        for (const e of game.enemies) {
          if (!e.alive || e.attached || e.def.noHit) continue;
          const d = G.vec.dist(m.x, m.y, e.x, e.y);
          if (d < best) { best = d; m.target = e; }
        }
      }
      const t = m.team === G.TEAM_PLAYER ? m.target : (game.player.alive ? game.player : null);
      if (W.homing === false) {   // sin guiado: onda alrededor del rumbo inicial
        m.t += dt;
        m.angle = m.base + W.waveAmp * Math.sin(W.waveFreq * m.t + m.phase);
      } else if (t) m.angle = U.turnTowards(m.angle, Math.atan2(t.y - m.y, t.x - m.x), W.turnRate * U.DEG * dt);
      m.speed = Math.min(W.maxSpeed, m.speed + W.accel * dt);
      m.x += Math.cos(m.angle) * m.speed * dt;
      m.y += Math.sin(m.angle) * m.speed * dt;

      // Estela
      game.particles.emit(m.x - Math.cos(m.angle) * 6, m.y - Math.sin(m.angle) * 6,
        U.rand(-20, 20), U.rand(-20, 20), 0.35, 3, Math.random() < 0.5 ? '#ffb45e' : '#8c8c9c', 'dot', 2);

      // Colisiones
      if (game.map && game.map.segmentHitsAsteroid(m.prevX, m.prevY, m.x, m.y, W.radius)) { this.explode(m, game, null); continue; }
      if (m.team === G.TEAM_PLAYER) {
        game.grid.query(m.x, m.y, W.radius + 60, near);
        let hit = null;
        for (const e of near) {
          if (e.alive && !e.attached && !(e.shells && G.Boss.covered(e, m.prevX, m.prevY, m.x, m.y, W.radius)) && U.segCircle(m.prevX, m.prevY, m.x, m.y, e.x, e.y, e.radius + W.radius)) { hit = e; break; }
        }
        if (hit) { this.explode(m, game, hit); continue; }
      } else {
        const p = game.player;
        if (p.alive && U.segCircle(m.prevX, m.prevY, m.x, m.y, p.x, p.y, p.hitRadius + W.radius)) {
          p.takeDamage(m.dmg, game, false);
          this.explode(m, game, null);
          continue;
        }
      }
      if (m.life <= 0) this.explode(m, game, null);
    }
    this.list = this.list.filter((m) => m.alive);
  }

  // Impacto: daño directo al objetivo alcanzado + daño de área al resto dentro del radio.
  explode(m, game, hitEnemy) {
    m.alive = false;
    const W = m.W;
    if (m.team === G.TEAM_PLAYER) {
      if (hitEnemy) hitEnemy.takeDamage(m.dmg, game);
      game.grid.query(m.x, m.y, W.aoeR + 40, this._near);
      for (const e of this._near) {
        if (!e.alive || e === hitEnemy || e.attached) continue;
        if (G.vec.dist(m.x, m.y, e.x, e.y) < W.aoeR + e.radius) e.takeDamage(m.aoeDmg, game);
      }
    }
    game.particles.explosion(m.x, m.y, 1.3, W.color);
    game.particles.emit(m.x, m.y, 0, 0, 0.3, W.aoeR, '#ffd9a0', 'ring', 0);
    game.camera.shake(0.08);
  }

  draw(ctx, alpha) {
    for (const m of this.list) {
      const x = m.prevX + (m.x - m.prevX) * alpha, y = m.prevY + (m.y - m.prevY) * alpha;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(m.angle);
      ctx.fillStyle = 'rgba(255,180,94,0.6)';
      ctx.beginPath(); ctx.arc(-7, 0, 3 + Math.random() * 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e6e9f0';
      ctx.fillRect(-6, -2, 11, 4);
      ctx.fillStyle = m.W.color;
      ctx.beginPath(); ctx.moveTo(5, -2); ctx.lineTo(9, 0); ctx.lineTo(5, 2); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
};

;

// ---- js/world/map.js ----
// Mapa del nivel: límites, asteroides, puntos de interés (POI), objetos recogibles y zonas exploradas.
G.WorldMap = class {
  constructor(def) {
    this.def = def;
    this.w = def.w;          // ZONA DE MISIÓN: (0,0)..(w,h). Los guiones de misión usan estas coordenadas.
    this.h = def.h;
    // Zona jugable = zona de misión + anillo explorable. La línea roja (difusa) es su borde.
    const W = G.data.world;
    this.cell = W.cell;
    this.margin = W.margin * W.cell;
    this.minX = -this.margin; this.minY = -this.margin;
    this.maxX = this.w + this.margin; this.maxY = this.h + this.margin;
    this.hardPad = W.hardPad;   // tope duro por fuera de la línea roja
    this.grid = new G.SpatialGrid(256);   // solo asteroides (estáticos: se rellena una vez)
    this.asteroids = [];
    // POI: hidden = no se dibuja hasta descubrirlo; scanOnly = solo lo descubre el escáner (no al acercarse); glow = brilla unos s tras cada pulso
    this.pois = (def.pois || []).map((p) => Object.assign({}, p, { discovered: !!p.discovered, t: Math.random() * 10, glowT: 0 }));
    this.pickups = [];
    for (const pk of def.pickups || []) this.addPickup(pk.kind, pk.x, pk.y, pk.value, pk.item, pk.hidden);
    this.generateAsteroids();
    this.generateOuterAsteroids();

    // Exploración (para el mapa grande): cuadros de 500 px sobre toda la zona jugable (origen en minX, minY).
    this.exploreCell = W.cell;
    this.ecols = Math.ceil((this.maxX - this.minX) / this.exploreCell);
    this.erows = Math.ceil((this.maxY - this.minY) / this.exploreCell);
    this.explored = new Uint8Array(this.ecols * this.erows);
    this._exploreT = 0;
    this._near = [];
    this.edgeWarning = false;
  }

  poi(id) { return this.pois.find((p) => p.id === id); }

  // hidden: no se ve ni se puede recoger hasta que lo revela el escaneo (muestras del nivel 2).
  // weak (con hidden): señal débil. El escaneo lejano solo marca una zona aproximada (pk.hint, durante pk.hintT s);
  // hay que escanear de cerca (< 450 px) para que aparezca de verdad (piezas Axion del nivel 4).
  addPickup(kind, x, y, value = 0, item = null, hidden = false, weak = false) {
    const pk = { kind, x, y, value, item, hidden: !!hidden, weak: !!weak, hint: null, hintT: 0, revealed: false, alive: true, bob: Math.random() * 6, scanT: 0 };
    this.pickups.push(pk);
    return pk;
  }

  // Quita los asteroides que tapan un punto (objetos de misión y anillos tienen que poder alcanzarse).
  clearAsteroids(x, y, r) {
    const keep = this.asteroids.filter((a) => G.vec.dist(a.x, a.y, x, y) > a.r + r);
    if (keep.length === this.asteroids.length) return;
    this.asteroids = keep;
    this.grid = new G.SpatialGrid(256);   // la rejilla de colisiones es estática: se rehace sin los retirados
    for (const ast of keep) this.grid.insert(ast);
  }

  // --- Generación determinista de asteroides (en cúmulos + dispersos) ---
  generateAsteroids() {
    const def = this.def, A = def.asteroids;
    if (!A || !A.count) return;
    const rng = G.util.rng(def.seed || 1);
    const gauss = () => (rng() + rng() + rng() - 1.5) / 1.5;
    const centers = [];
    for (let i = 0; i < A.clusters; i++) centers.push({ x: rng() * this.w, y: rng() * this.h, s: 300 + rng() * 500 });
    const start = def.start || { x: this.w / 2, y: this.h / 2 };
    const near = [];

    let tries = 0;
    outer: while (this.asteroids.length < A.count && tries < A.count * 30) {
      tries++;
      let x, y;
      if (centers.length && rng() < 0.6) {
        const c = centers[Math.floor(rng() * centers.length)];
        x = c.x + gauss() * c.s;
        y = c.y + gauss() * c.s;
      } else {
        x = rng() * this.w;
        y = rng() * this.h;
      }
      const r = A.minR + (A.maxR - A.minR) * rng() * rng(); // más pequeños que grandes
      if (x < r + 50 || y < r + 50 || x > this.w - r - 50 || y > this.h - r - 50) continue;
      if (G.vec.dist(x, y, start.x, start.y) < 700) continue;
      for (const p of this.pois) if (G.vec.dist(x, y, p.x, p.y) < 380 + r) continue outer;
      this.grid.query(x, y, r + 100, near);
      for (const n of near) if (G.vec.dist(x, y, n.x, n.y) < n.r + r + 12) continue outer;

      // Polígono irregular
      const nv = 9 + Math.floor(rng() * 5), verts = [];
      for (let i = 0; i < nv; i++) {
        const a = (i / nv) * Math.PI * 2;
        const rr = r * (0.82 + rng() * 0.28);
        verts.push(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      const craters = [];
      const nc = Math.floor(rng() * 3);
      for (let i = 0; i < nc; i++) craters.push((rng() - 0.5) * r, (rng() - 0.5) * r, r * (0.12 + rng() * 0.15));
      const shade = 70 + Math.floor(rng() * 40);
      const rot = rng() * Math.PI * 2, spin = (rng() - 0.5) * 0.25;
      // Asteroides de hielo (misión 10): destructibles (HP 60) y sueltan cubos. Solo consumen rng() si el mapa los pide.
      const ice = A.iceFrac ? rng() < A.iceFrac : false;
      const ast = {
        x, y, r, radius: r * 0.92, verts, craters, rot, spin, ice, hp: ice ? 60 : Infinity,
        fill: ice ? `rgb(${shade + 10},${shade + 60},${shade + 90})` : `rgb(${shade},${shade - 8},${shade - 18})`,
        edge: ice ? 'rgb(200,240,255)' : `rgb(${shade + 40},${shade + 32},${shade + 20})`,
      };
      this.asteroids.push(ast);
      this.grid.insert(ast);
    }
  }

  // Asteroides del anillo exterior (fuera de la zona de misión). Usa su propia semilla para no alterar
  // la disposición de la zona de misión. Densidad y tope en G.data.world.
  generateOuterAsteroids() {
    const def = this.def, A = def.asteroids, W = G.data.world;
    if (!A || !A.count) return;
    const missionArea = this.w * this.h;
    const ringArea = (this.maxX - this.minX) * (this.maxY - this.minY) - missionArea;
    const total = Math.min(W.outerAsteroidMax, Math.round(A.count / missionArea * ringArea * W.outerAsteroidDensity));
    const rng = G.util.rng((def.seed || 1) + 7919);
    const near = [];
    let made = 0, tries = 0;
    while (made < total && tries < total * 20) {
      tries++;
      const x = this.minX + rng() * (this.maxX - this.minX), y = this.minY + rng() * (this.maxY - this.minY);
      if (x >= 0 && x <= this.w && y >= 0 && y <= this.h) continue;   // dentro de la zona de misión: ya generada
      const r = A.minR + (A.maxR - A.minR) * rng() * rng();
      if (x < this.minX + r + 50 || y < this.minY + r + 50 || x > this.maxX - r - 50 || y > this.maxY - r - 50) continue;
      this.grid.query(x, y, r + 100, near);
      let bad = false;
      for (const n of near) if (G.vec.dist(x, y, n.x, n.y) < n.r + r + 12) { bad = true; break; }
      if (bad) continue;
      const nv = 9 + Math.floor(rng() * 5), verts = [];
      for (let i = 0; i < nv; i++) { const a = (i / nv) * Math.PI * 2, rr = r * (0.82 + rng() * 0.28); verts.push(Math.cos(a) * rr, Math.sin(a) * rr); }
      const shade = 70 + Math.floor(rng() * 40);
      const rot = rng() * Math.PI * 2, spin = (rng() - 0.5) * 0.25;
      const ast = { x, y, r, radius: r * 0.92, verts, craters: [], rot, spin, ice: false, hp: Infinity,
        fill: `rgb(${shade},${shade - 8},${shade - 18})`, edge: `rgb(${shade + 40},${shade + 32},${shade + 20})` };
      this.asteroids.push(ast);
      this.grid.insert(ast);
      made++;
    }
  }

  // ¿Está dentro de la zona jugable (dentro de la línea roja)?
  inPlayable(x, y) { return x >= this.minX && x <= this.maxX && y >= this.minY && y <= this.maxY; }

  // Fichas coleccionables: posiciones deterministas en el anillo exterior. owned: ids ya conseguidos (no aparecen).
  placeTokens(mapId, owned) {
    const def = this.def, n = def.tokens === undefined ? G.data.world.tokensDefault : def.tokens;
    const rng = G.util.rng((def.seed || 1) + 31337);
    for (let i = 0; i < n; i++) {
      let x = 0, y = 0;
      for (let t = 0; t < 200; t++) {
        x = this.minX + 800 + rng() * (this.maxX - this.minX - 1600);
        y = this.minY + 800 + rng() * (this.maxY - this.minY - 1600);
        if (!(x >= -1000 && x <= this.w + 1000 && y >= -1000 && y <= this.h + 1000) && this.isFree(x, y, 60)) break;
      }
      const id = mapId + '#' + i;
      if (owned && owned.includes(id)) continue;
      const pk = this.addPickup('item', x, y, 1, 'ficha');
      pk.tokenId = id;
    }
  }

  // Depósitos de investigación ocultos en la zona de misión (posiciones deterministas; los revela el escaneo).
  placeResearch() {
    const def = this.def, D = G.data.research, n = def.research === undefined ? D.perMap : def.research;
    const rng = G.util.rng((def.seed || 1) + 4243);
    for (let i = 0; i < n; i++) {
      for (let t = 0; t < 100; t++) {
        const x = 200 + rng() * (this.w - 400), y = 200 + rng() * (this.h - 400);
        if (!this.isFree(x, y, 60)) continue;
        this.addPickup('research', x, y, D.value, null, true);
        break;
      }
    }
  }

  // Planos sueltos (visibles, al azar en cada salida). pool: [{ key, weight }] o null (sin planos).
  placePlans(pool) {
    if (!pool || !pool.length) return;
    const P = G.data.plans;
    for (let i = 0; i < P.perMap; i++) {
      if (Math.random() >= P.mapChance) continue;
      for (let t = 0; t < 100; t++) {
        const x = 200 + Math.random() * (this.w - 400), y = 200 + Math.random() * (this.h - 400);
        if (!this.isFree(x, y, 60)) continue;
        this.addPickup('plan', x, y, 1, G.data.pickPlan(pool, Math.random()));
        break;
      }
    }
  }

  // --- Actualización ---
  update(dt, game) {
    for (const a of this.asteroids) a.rot += a.spin * dt;
    const p = game.player;

    // Objetos recogibles: imán y recogida
    for (const pk of this.pickups) {
      if (!pk.alive) continue;
      pk.bob += dt;
      if (pk.scanT > 0) pk.scanT -= dt;
      if (pk.hintT > 0) pk.hintT -= dt;
      if (!p.alive || (pk.hidden && !pk.revealed)) continue;
      const dx = p.x - pk.x, dy = p.y - pk.y, d = Math.sqrt(dx * dx + dy * dy);
      if (!game.canCollect(pk)) continue;   // p. ej. ya lleva 10 cubos de hielo
      if (d < 26) { pk.alive = false; game.collectPickup(pk); }
      else if (d < 150) { const s = 420 * dt / d; pk.x += dx * s; pk.y += dy * s; }
    }
    this.pickups = this.pickups.filter((pk) => pk.alive);

    // POIs: se descubren al acercarse
    for (const poi of this.pois) {
      poi.t += dt;
      if (poi.glowT > 0) poi.glowT -= dt;
      if (!poi.discovered && !poi.scanOnly && p.alive && G.vec.dist(p.x, p.y, poi.x, poi.y) < 700) game.discoverPoi(poi);
    }

    // Exploración
    this._exploreT -= dt;
    if (this._exploreT <= 0 && p.alive) {
      this._exploreT = 0.25;
      const c = this.exploreCell, R = 1000;
      const px = p.x - this.minX, py = p.y - this.minY;
      const x0 = Math.max(0, Math.floor((px - R) / c)), x1 = Math.min(this.ecols - 1, Math.floor((px + R) / c));
      const y0 = Math.max(0, Math.floor((py - R) / c)), y1 = Math.min(this.erows - 1, Math.floor((py + R) / c));
      for (let cy = y0; cy <= y1; cy++) {
        for (let cx = x0; cx <= x1; cx++) {
          if (G.vec.dist(px, py, (cx + 0.5) * c, (cy + 0.5) * c) < R + c * 0.5) this.explored[cy * this.ecols + cx] = 1;
        }
      }
    }

    this.edgeWarning = p.alive && !this.inPlayable(p.x, p.y);   // fuera de la línea roja
  }

  // --- Colisiones ---
  // Mantiene un objeto dentro de los límites. bounce: fracción de velocidad que rebota.
  clampToBounds(o, bounce = 0.3) {
    const r = o.radius || 0, pad = this.hardPad;
    const x0 = this.minX - pad + r, y0 = this.minY - pad + r, x1 = this.maxX + pad - r, y1 = this.maxY + pad - r;
    if (o.x < x0) { o.x = x0; if (o.vx < 0) o.vx = -o.vx * bounce; }
    if (o.y < y0) { o.y = y0; if (o.vy < 0) o.vy = -o.vy * bounce; }
    if (o.x > x1) { o.x = x1; if (o.vx > 0) o.vx = -o.vx * bounce; }
    if (o.y > y1) { o.y = y1; if (o.vy > 0) o.vy = -o.vy * bounce; }
  }

  // Jugador contra asteroides: lo saca, rebota y aplica daño si el choque es fuerte.
  collidePlayer(p, game) {
    this.clampToBounds(p);
    const near = this.grid.query(p.x, p.y, p.hitRadius + 100, this._near);
    for (const a of near) {
      const dx = p.x - a.x, dy = p.y - a.y;
      const min = a.radius + p.hitRadius;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 1, nx = dx / d, ny = dy / d;
      if (p.ramT > 0) {   // modo bala: el asteroide se rompe (el hielo suelta sus cubos)
        game.particles.explosion(a.x, a.y, a.radius / 30, '#c8b8a0');
        game.camera.shake(0.2);
        if (a.ice) this.damageAsteroid(a, Infinity, game); else this.removeAsteroid(a);
        continue;
      }
      p.x = a.x + nx * min; p.y = a.y + ny * min;
      const vn = p.vx * nx + p.vy * ny;
      if (vn < 0) {
        p.vx -= 1.4 * vn * nx; p.vy -= 1.4 * vn * ny;
        const impact = -vn;
        game.particles.burst(a.x + nx * a.radius, a.y + ny * a.radius, 6, 40, 160, 0.3, 2, '#c8b8a0', 'spark');
        if (impact > 220) p.takeDamage((impact - 220) * 0.08, game, true);
      }
    }
  }

  // Enemigos contra asteroides y límites (solo se les empuja fuera).
  collideEnemy(e) {
    this.clampToBounds(e, 0.5);
    const near = this.grid.query(e.x, e.y, e.radius + 100, this._near);
    for (const a of near) {
      const dx = e.x - a.x, dy = e.y - a.y;
      const min = a.radius + e.radius;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 1;
      e.x = a.x + (dx / d) * min;
      e.y = a.y + (dy / d) * min;
    }
  }

  // Primer asteroide que toca un proyectil (segmento), o null.
  hitAsteroid(x0, y0, x1, y1, r) {
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const half = Math.abs(x1 - x0) + Math.abs(y1 - y0);
    const near = this.grid.query(mx, my, half + r + 100, this._near);
    for (const a of near) if (G.util.segCircle(x0, y0, x1, y1, a.x, a.y, a.radius + r)) return a;
    return null;
  }

  // Asteroide de hielo dañado por un disparo del jugador: al romperse suelta de 1 a 3 cubos.
  removeAsteroid(a) {
    this.asteroids = this.asteroids.filter((q) => q !== a);
    this.grid = new G.SpatialGrid(256);
    for (const q of this.asteroids) this.grid.insert(q);
  }

  damageAsteroid(a, dmg, game) {
    if (!a.ice) return;
    a.hp -= dmg;
    if (a.hp > 0) return;
    this.removeAsteroid(a);
    const n = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2, d = G.util.rand(0, a.r * 0.6);
      this.addPickup('item', a.x + Math.cos(ang) * d, a.y + Math.sin(ang) * d, 1, 'hielo');
    }
    game.particles.burst(a.x, a.y, 14, 40, 220, 0.5, 3, '#bfe8ff', 'spark');
    game.iceBroken = (game.iceBroken || 0) + 1;
  }

  // ¿Un proyectil (segmento) choca con un asteroide?
  segmentHitsAsteroid(x0, y0, x1, y1, r) {
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const half = Math.abs(x1 - x0) + Math.abs(y1 - y0);
    const near = this.grid.query(mx, my, half + r + 100, this._near);
    for (const a of near) if (G.util.segCircle(x0, y0, x1, y1, a.x, a.y, a.radius + r)) return true;
    return false;
  }

  // Fracción [0,1] del segmento (x0,y0)-(x1,y1) recorrida antes de chocar con un asteroide (1 = sin choque).
  // La usan los haces (Lumen) y las comprobaciones de línea de visión.
  raycast(x0, y0, x1, y1) {
    const dx = x1 - x0, dy = y1 - y0, len2 = dx * dx + dy * dy;
    if (len2 < 1e-6) return 1;
    const half = Math.sqrt(len2) / 2;
    const near = this.grid.query((x0 + x1) / 2, (y0 + y1) / 2, half + 100, this._near);
    let best = 1;
    for (const a of near) {
      // Intersección rayo-círculo: |o + t·d - c|² = r²
      const fx = x0 - a.x, fy = y0 - a.y;
      const b = fx * dx + fy * dy, c = fx * fx + fy * fy - a.radius * a.radius;
      if (c <= 0) return 0; // el origen está dentro
      const disc = b * b - len2 * c;
      if (disc < 0) continue;
      const t = (-b - Math.sqrt(disc)) / len2;
      if (t >= 0 && t < best) best = t;
    }
    return best;
  }

  // ¿Un punto está libre de asteroides?
  isFree(x, y, r) {
    if (x < this.minX + r || y < this.minY + r || x > this.maxX - r || y > this.maxY - r) return false;
    const near = this.grid.query(x, y, r + 100, this._near);
    for (const a of near) if (G.vec.dist(x, y, a.x, a.y) < a.radius + r) return false;
    return true;
  }

  // --- Dibujo ---
  draw(ctx, cam, time) {
    const v = cam.visibleRect(150);
    this.drawBounds(ctx, cam, v);
    for (const poi of this.pois) {
      if (poi.x < v.x0 - 300 || poi.x > v.x1 + 300 || poi.y < v.y0 - 300 || poi.y > v.y1 + 300) continue;
      if (poi.hidden && !poi.discovered) continue;
      if (poi.glow && !(poi.glowT > 0)) continue;
      G.PoiShapes[poi.kind](ctx, poi, time);
    }
    for (const a of this.asteroids) {
      if (a.x + a.r < v.x0 || a.x - a.r > v.x1 || a.y + a.r < v.y0 || a.y - a.r > v.y1) continue;
      this.drawAsteroid(ctx, a);
    }
    for (const pk of this.pickups) {
      const hx = pk.hint && pk.hintT > 0 ? pk.hint.x : pk.x, hy = pk.hint && pk.hintT > 0 ? pk.hint.y : pk.y;
      if (hx < v.x0 - 260 || hx > v.x1 + 260 || hy < v.y0 - 260 || hy > v.y1 + 260) continue;
      if (pk.hidden && !pk.revealed) {
        if (pk.hint && pk.hintT > 0) {   // señal débil: zona aproximada
          ctx.save();
          ctx.strokeStyle = `rgba(111,230,255,${Math.min(0.7, pk.hintT * 0.15)})`;
          ctx.lineWidth = 2; ctx.setLineDash([10, 10]);
          ctx.beginPath(); ctx.arc(pk.hint.x, pk.hint.y, 260, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
        continue;
      }
      this.drawPickup(ctx, pk);
    }
  }

  // Línea roja difusa en el borde de la zona jugable; por fuera, el espacio sin cobertura se oscurece.
  drawBounds(ctx, cam, v) {
    const x0 = this.minX, y0 = this.minY, x1 = this.maxX, y1 = this.maxY;
    ctx.fillStyle = 'rgba(60,0,10,0.35)';
    if (v.x0 < x0) ctx.fillRect(v.x0, v.y0, x0 - v.x0, v.y1 - v.y0);
    if (v.x1 > x1) ctx.fillRect(x1, v.y0, v.x1 - x1, v.y1 - v.y0);
    if (v.y0 < y0) ctx.fillRect(Math.max(x0, v.x0), v.y0, Math.min(x1, v.x1) - Math.max(x0, v.x0), y0 - v.y0);
    if (v.y1 > y1) ctx.fillRect(Math.max(x0, v.x0), y1, Math.min(x1, v.x1) - Math.max(x0, v.x0), v.y1 - y1);
    if (v.x0 > x0 + 400 && v.x1 < x1 - 400 && v.y0 > y0 + 400 && v.y1 < y1 - 400) return;   // lejos del borde
    // Borde difuso: varias pasadas anchas y tenues
    ctx.save();
    ctx.setLineDash([]);
    for (const [lw, a] of [[90, 0.05], [50, 0.08], [24, 0.12], [8, 0.18]]) {
      ctx.strokeStyle = `rgba(255,80,90,${a})`;
      ctx.lineWidth = lw;
      ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    }
    ctx.restore();
  }

  drawAsteroid(ctx, a) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);
    ctx.fillStyle = a.fill;
    ctx.strokeStyle = a.edge;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const v = a.verts;
    ctx.moveTo(v[0], v[1]);
    for (let i = 2; i < v.length; i += 2) ctx.lineTo(v[i], v[i + 1]);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Sombra lateral para dar volumen
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.arc(a.r * 0.25, a.r * 0.25, a.r * 0.7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    const c = a.craters;
    for (let i = 0; i < c.length; i += 3) { ctx.beginPath(); ctx.arc(c[i], c[i + 1], c[i + 2], 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  drawPickup(ctx, pk) {
    const st = G.data.pickupStyle[pk.kind];
    const y = pk.y + Math.sin(pk.bob * 3) * 3;
    ctx.save();
    ctx.translate(pk.x, y);
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = st.color;
    ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.rotate(pk.bob * 1.5);
    ctx.strokeStyle = st.color;
    ctx.lineWidth = 2;
    ctx.strokeRect(-7, -7, 14, 14);
    ctx.rotate(-pk.bob * 1.5);
    ctx.fillStyle = st.color;
    ctx.font = 'bold 12px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(st.label, 0, 1);
    ctx.restore();
  }
};

// Dibujo de los puntos de interés en el mundo.
G.PoiShapes = {
  // Esquirlas de metal: puntos que brillan unos segundos tras un pulso de escáner (poi.glowT).
  shard(ctx, poi, t) {
    const k = Math.min(1, poi.glowT / 1.5), rng = G.util.rng(G.util.hash2(poi.x, poi.y, 11));
    ctx.save();
    ctx.translate(poi.x, poi.y);
    for (let i = 0; i < 16; i++) {
      const a = rng() * Math.PI * 2, d = rng() * 170, s = 2 + rng() * 3;
      const tw = 0.55 + 0.45 * Math.sin(t * 6 + i * 1.7);
      const x = Math.cos(a) * d, y = Math.sin(a) * d;
      ctx.globalAlpha = k * 0.25 * tw;
      ctx.fillStyle = '#ffe38f';
      ctx.beginPath(); ctx.arc(x, y, s * 4, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = k * (0.6 + 0.4 * tw);
      ctx.fillStyle = '#fff6cf';
      ctx.beginPath(); ctx.arc(x, y, s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  },
  wreck(ctx, poi, t) {
    const rng = G.util.rng(G.util.hash2(poi.x, poi.y, 7));
    ctx.save();
    ctx.translate(poi.x, poi.y);
    for (let i = 0; i < 14; i++) {
      const a = rng() * Math.PI * 2, d = rng() * 140, s = 6 + rng() * 22;
      ctx.save();
      ctx.translate(Math.cos(a) * d, Math.sin(a) * d);
      ctx.rotate(rng() * Math.PI * 2 + t * (rng() - 0.5) * 0.2);
      ctx.fillStyle = i % 3 ? '#5b6474' : '#7a8496';
      ctx.strokeStyle = '#9aa6bb';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-s, -s * 0.3); ctx.lineTo(s * 0.6, -s * 0.5); ctx.lineTo(s, s * 0.2); ctx.lineTo(-s * 0.4, s * 0.45);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    // Luz de emergencia parpadeante
    if (Math.sin(t * 5) > 0.3) {
      ctx.fillStyle = 'rgba(255,60,60,0.9)';
      ctx.beginPath(); ctx.arc(10, -6, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,60,60,0.2)';
      ctx.beginPath(); ctx.arc(10, -6, 14, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  },

  beacon(ctx, poi, t) {
    ctx.save();
    ctx.translate(poi.x, poi.y);
    ctx.strokeStyle = '#ffd36b';
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.5 * (1 - ((t * 0.6) % 1));
    ctx.beginPath(); ctx.arc(0, 0, 20 + ((t * 0.6) % 1) * 90, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#4a4f5c';
    ctx.fillRect(-10, -10, 20, 20);
    ctx.strokeStyle = '#ffd36b';
    ctx.strokeRect(-10, -10, 20, 20);
    ctx.fillStyle = '#ffd36b';
    ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },

  jump(ctx, poi, t) {
    ctx.save();
    ctx.translate(poi.x, poi.y);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = `rgba(110,180,255,${0.25 + i * 0.15})`;
      ctx.lineWidth = 3 + i;
      ctx.beginPath();
      ctx.arc(0, 0, 90 + i * 18, t * (0.6 + i * 0.3), t * (0.6 + i * 0.3) + Math.PI * 1.4);
      ctx.stroke();
    }
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 80);
    g.addColorStop(0, 'rgba(140,200,255,0.35)');
    g.addColorStop(1, 'rgba(140,200,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 80, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },

  // Restos biológicos de Incursores (nivel 2): masa orgánica con venas luminosas.
  bio(ctx, poi, t) {
    const rng = G.util.rng(G.util.hash2(poi.x, poi.y, 11));
    ctx.save();
    ctx.translate(poi.x, poi.y);
    for (let i = 0; i < 9; i++) {
      const a = rng() * Math.PI * 2, d = rng() * 110, s = 14 + rng() * 26;
      ctx.fillStyle = i % 2 ? '#3a1a44' : '#4a2050';
      ctx.strokeStyle = '#b05ad0';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(Math.cos(a) * d, Math.sin(a) * d, s, s * 0.6, a, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.globalAlpha = 0.4 + 0.3 * Math.sin(t * 2);
    ctx.fillStyle = '#e080ff';
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },

  // Estación en ruinas (tras el colapso de Halley-9).
  ruin(ctx, poi, t) {
    const rng = G.util.rng(G.util.hash2(poi.x, poi.y, 3));
    ctx.save();
    ctx.translate(poi.x, poi.y);
    ctx.strokeStyle = '#ff9a6a';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const a = rng() * Math.PI * 2, d = 40 + rng() * 260;
      ctx.save();
      ctx.translate(Math.cos(a) * d, Math.sin(a) * d);
      ctx.rotate(rng() * 6 + t * (rng() - 0.5) * 0.15);
      ctx.fillStyle = '#3c4656';
      ctx.fillRect(-30 - rng() * 30, -10, 60 + rng() * 40, 20);
      ctx.strokeRect(-30, -10, 60, 20);
      ctx.restore();
    }
    if (Math.sin(t * 7) > 0.5) {
      ctx.fillStyle = 'rgba(255,120,60,0.35)';
      ctx.beginPath(); ctx.arc(0, 0, 50, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  },

  station(ctx, poi, t) {
    ctx.save();
    ctx.translate(poi.x, poi.y);
    ctx.rotate(t * 0.05);
    ctx.fillStyle = '#3c4656';
    ctx.strokeStyle = '#9fffb0';
    ctx.lineWidth = 2;
    ctx.fillRect(-120, -14, 240, 28); ctx.strokeRect(-120, -14, 240, 28);
    ctx.fillRect(-14, -120, 28, 240); ctx.strokeRect(-14, -120, 28, 240);
    ctx.beginPath(); ctx.arc(0, 0, 45, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#6fe6ff';
    for (const [x, y] of [[-110, 0], [110, 0], [0, -110], [0, 110]]) {
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 3 + x + y);
      ctx.fillRect(x - 6, y - 6, 12, 12);
    }
    ctx.restore();
  },
};

;

// ---- js/world/chunks.js ----
// Carga por cuadros: solo los 11 × 11 cuadros (500 px) alrededor del jugador (y de sus aliados) se procesan.
//  - Enemigos PERENNES (de misión: con etiqueta, jefes, partes de jefe, legionarios) fuera de los cuadros cargados
//    quedan congelados en su sitio (siguen en game.enemies para que la misión los cuente) y se reactivan al volver.
//  - Enemigos SIMPLES (generados por el sistema) fuera de los cuadros pasan a la memoria `dormant`.
//    Si la memoria supera G.data.world.maxDormant se borran primero los más lejanos del jugador.
//  - Cuadros nuevos del anillo exterior se "pueblan" una vez (créditos, reparación, enemigos), de forma determinista.
//  - Línea roja: al cruzarla hay `graceSec` segundos para volver; después un piloto automático devuelve la nave.
G.Chunks = class {
  constructor(game) {
    this.game = game;
    this.cfg = G.data.world;
    this.dormant = [];            // enemigos simples guardados
    this.populated = new Set();   // cuadros del anillo ya poblados
    this.anchors = [];            // cuadros activos: jugador y aliados de misión
    this.pcx = 0; this.pcy = 0;
    this.outside = false;         // fuera de la línea roja
    this.oobT = 0;                // segundos que quedan de gracia
    this.recalling = false;       // piloto automático devolviendo la nave
    this._t = 0;
    this.refreshAnchors();
    this.populate(true);
  }

  cellOf(v) { return Math.floor(v / this.cfg.cell); }

  refreshAnchors() {
    const g = this.game, p = g.player, R = this.cfg.activeRadius;
    this.pcx = this.cellOf(p.x); this.pcy = this.cellOf(p.y);
    this.anchors.length = 0;
    this.anchors.push(this.pcx, this.pcy);
    for (const a of g.allies) if (a.alive) this.anchors.push(this.cellOf(a.x), this.cellOf(a.y));
    this.R = R;
  }

  // ¿Está el punto (con su radio) dentro de los cuadros cargados (11 × 11 alrededor del jugador o de un aliado)?
  // El radio cuenta: un jefe enorme que toca la zona cargada sigue activo.
  activeAt(x, y, r = 0) {
    const c = this.cfg.cell, ext = (this.R + 0.5) * c + r, a = this.anchors;
    for (let i = 0; i < a.length; i += 2) {
      if (Math.abs(x - (a[i] + 0.5) * c) <= ext && Math.abs(y - (a[i + 1] + 0.5) * c) <= ext) return true;
    }
    return false;
  }

  isActive(e) {
    if (e.attached) return true;
    const r = e.parent || e;
    return this.activeAt(r.x, r.y, r.radius || 0);
  }

  static perennial(e) {
    return !!(e.tag || e.parent || e.def.boss || e.def.children || e.def.legion);
  }

  update(dt) {
    this.refreshAnchors();
    this.boundary(dt);
    this._t -= dt;
    if (this._t > 0) return;
    this._t = 0.25;
    this.store();
    this.restore();
    this.populate(false);
  }

  // Enemigos simples fuera de los cuadros -> memoria.
  store() {
    const g = this.game, p = g.player;
    let moved = false;
    for (const e of g.enemies) {
      if (!e.alive || this.isActive(e) || G.Chunks.perennial(e)) continue;
      this.dormant.push(e);
      e._dormant = true;
      moved = true;
    }
    if (moved) g.enemies = g.enemies.filter((e) => !e._dormant);
    // Memoria llena: se borran los simples más lejanos del jugador.
    const max = this.cfg.maxDormant;
    while (this.dormant.length > max) {
      let worst = 0, wd = -1;
      for (let i = 0; i < this.dormant.length; i++) {
        const d = G.vec.dist(p.x, p.y, this.dormant[i].x, this.dormant[i].y);
        if (d > wd) { wd = d; worst = i; }
      }
      this.dormant.splice(worst, 1);
    }
  }

  // Memoria -> juego, al volver a entrar en los cuadros cargados.
  restore() {
    if (!this.dormant.length) return;
    const g = this.game, keep = [];
    for (const e of this.dormant) {
      if (!e.alive) continue;
      if (this.activeAt(e.x, e.y, e.radius || 0)) { e._dormant = false; g.enemies.push(e); } else keep.push(e);
    }
    this.dormant = keep;
  }

  // Puebla los cuadros del anillo que acaban de entrar en la zona cargada.
  populate(initial) {
    const g = this.game, m = g.map, R = this.cfg.activeRadius;
    for (let cy = this.pcy - R; cy <= this.pcy + R; cy++) {
      for (let cx = this.pcx - R; cx <= this.pcx + R; cx++) {
        const key = cx + ',' + cy;
        if (this.populated.has(key)) continue;
        this.populated.add(key);
        const c = this.cfg.cell, x0 = cx * c, y0 = cy * c;
        if (x0 + c <= m.minX || y0 + c <= m.minY || x0 >= m.maxX || y0 >= m.maxY) continue;   // fuera de la zona jugable
        if (x0 + c > 0 && x0 < m.w && y0 + c > 0 && y0 < m.h) continue;                        // zona de misión: la guía el guion
        this.fillCell(cx, cy, x0, y0);
      }
    }
  }

  fillCell(cx, cy, x0, y0) {
    const g = this.game, m = g.map, c = this.cfg.cell, W = this.cfg.wild;
    const rng = G.util.rng(G.util.hash2(cx, cy, m.def.seed || 1));
    const pos = () => {
      for (let t = 0; t < 8; t++) {
        const x = x0 + 40 + rng() * (c - 80), y = y0 + 40 + rng() * (c - 80);
        if (m.isFree(x, y, 60)) return { x, y };
      }
      return null;
    };
    const D = G.data.research, rr = G.util.rng(G.util.hash2(cx, cy, (m.def.seed || 1) + 99));   // semilla aparte: no altera el resto
    if (rr() < D.wildChance) m.addPickup('research', x0 + 60 + rr() * (c - 120), y0 + 60 + rr() * (c - 120), D.wildValue, null, true);
    if (g.planPool && g.planPool.length && Math.random() < G.data.plans.wildChance) {
      m.addPickup('plan', x0 + c / 2, y0 + c / 2, 1, G.data.pickPlan(g.planPool, Math.random()));
    }
    if (rng() < W.credits) {
      const q = pos(), v = this.cfg.wildCredits;
      if (q) m.addPickup('credits', q.x, q.y, v[Math.floor(rng() * v.length)]);
    }
    if (rng() < W.repair) {
      const q = pos();
      if (q) m.addPickup('repair', q.x, q.y, 25);
    }
    if (rng() < W.enemies && m.def.wildEnemies !== false) {   // un nivel puede apagarlos (los gestiona su guion)
      // No aparecen enemigos junto al jugador (p. ej. al empezar cerca del anillo).
      if (Math.max(Math.abs(cx - this.pcx), Math.abs(cy - this.pcy)) <= W.safeCells) return;
      const pool = this.cfg.wildEnemies.filter((e) => e.minLevel <= g.level);
      if (!pool.length) return;
      let tot = 0; for (const e of pool) tot += e.weight;
      let r = rng() * tot, pick = pool[0];
      for (const e of pool) { r -= e.weight; if (r <= 0) { pick = e; break; } }
      const n = 1 + Math.floor(rng() * 3);
      const q = pos();
      if (!q) return;
      for (let i = 0; i < n; i++) g.spawnEnemy(pick.id, q.x + (rng() - 0.5) * 120, q.y + (rng() - 0.5) * 120);
    }
  }

  // --- Línea roja ---
  boundary(dt) {
    const g = this.game, m = g.map, p = g.player;
    if (!p.alive || g.cinematic) { this.outside = false; this.recalling = false; return; }
    const out = !m.inPlayable(p.x, p.y);
    if (this.recalling) {
      const k = this.cfg.recallDone;
      if (p.x > m.minX + k && p.x < m.maxX - k && p.y > m.minY + k && p.y < m.maxY - k) {
        this.recalling = false; this.outside = false; this.oobT = this.cfg.graceSec;
        g.toast('Control recuperado', '#6fe6ff');
      }
      return;
    }
    if (!out) { this.outside = false; this.oobT = this.cfg.graceSec; return; }
    if (!this.outside) { this.outside = true; this.oobT = this.cfg.graceSec; }
    this.oobT -= dt;
    if (this.oobT <= 0) {
      this.recalling = true;
      this.oobT = 0;
      g.toast('Fuera de cobertura: piloto automático de regreso', '#ff8a6a');
    }
  }

  // Piloto automático: sin mando del jugador, la nave vuela en línea recta hacia el interior de la zona jugable.
  recallStep(dt) {
    const g = this.game, m = g.map, p = g.player, U = G.util, i = this.cfg.recallInset;
    const tx = U.clamp(p.x, m.minX + i, m.maxX - i), ty = U.clamp(p.y, m.minY + i, m.maxY - i);
    const dx = tx - p.x, dy = ty - p.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    p.prevX = p.x; p.prevY = p.y;
    const sp = Math.max(p.maxSpeed, 300) * 1.4;
    const k = Math.min(1, 3 * dt);
    p.vx += ((dx / d) * sp - p.vx) * k;
    p.vy += ((dy / d) * sp - p.vy) * k;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.angle = U.turnTowards(p.angle, Math.atan2(dy, dx), p.turnRate * 2 * dt);
  }
};

;

// ---- js/world/scanner.js ----
// Escaneo (F): pulso que se expande y marca enemigos, POIs y objetos durante unos segundos (DISENO.md 2.6).
G.Scanner = class {
  constructor() {
    this.cooldown = 8;      // s
    this.cd = 0;
    this.maxR = 2500;       // alcance del pulso
    this.speed = 3200;      // px/s de expansión
    this.markTime = 5;      // s que permanece marcado lo detectado
    this.pulseR = -1;       // < 0: sin pulso activo
    this.count = 0;         // pulsos lanzados (los pasos de misión lo consultan)
    this.x = 0; this.y = 0;
  }

  get ready() { return this.cd <= 0; }
  get active() { return this.pulseR >= 0; }

  trigger(game) {
    const p = game.player;
    if (!this.ready || !p.alive) return false;
    this.cd = this.cooldown;
    this.count++;
    this.maxR = (game.map && game.map.def.scanRange) || 2500;   // un mapa puede acortar el alcance (nivel 1: 3 cuadros)
    G.Audio.play('scan');
    this.x = p.x; this.y = p.y;
    this.pulseR = 0;
    game.particles.emit(p.x, p.y, 0, 0, 0.4, 60, '#6fe6ff', 'ring', 0);
    return true;
  }

  update(dt, game) {
    if (this.cd > 0) this.cd = Math.max(0, this.cd - dt);
    if (this.pulseR < 0) return;

    const prev = this.pulseR;
    this.pulseR = Math.min(this.maxR, this.pulseR + this.speed * dt);
    const r = this.pulseR, ox = this.x, oy = this.y;
    const inRing = (x, y) => { const d = G.vec.dist(ox, oy, x, y); return d > prev && d <= r || (prev === 0 && d <= r); };

    for (const e of game.enemies) if (e.alive && inRing(e.x, e.y)) e.scanT = this.markTime;
    for (const pk of game.map.pickups) {
      if (!inRing(pk.x, pk.y)) continue;
      if (pk.hidden && !pk.revealed && pk.weak && G.vec.dist(this.x, this.y, pk.x, pk.y) > 450) {
        // Señal débil: solo se ve la dirección (zona de ~260 px de radio desplazada al azar).
        if (!pk.hint) { const a = Math.random() * Math.PI * 2, o = G.util.rand(60, 200); pk.hint = { x: pk.x + Math.cos(a) * o, y: pk.y + Math.sin(a) * o }; }
        pk.hintT = 14;
        game.particles.emit(pk.hint.x, pk.hint.y, 0, 0, 0.6, 60, '#6fe6ff', 'ring', 0);
        continue;
      }
      pk.scanT = this.markTime;
      if (pk.hidden && !pk.revealed) { pk.revealed = true; game.particles.emit(pk.x, pk.y, 0, 0, 0.6, 40, '#6fe6ff', 'ring', 0); }
    }
    for (const m of game.mines.list) if (inRing(m.x, m.y)) m.scanT = this.markTime;
    for (const poi of game.map.pois) {
      if (!inRing(poi.x, poi.y)) continue;
      if (!poi.discovered) game.discoverPoi(poi);
      if (poi.glow) poi.glowT = 6;
    }

    if (this.pulseR >= this.maxR) this.pulseR = -1;
  }

  // Anillo del pulso en el mundo.
  draw(ctx) {
    if (this.pulseR < 0) return;
    const k = this.pulseR / this.maxR;
    ctx.save();
    ctx.strokeStyle = `rgba(110,230,255,${0.6 * (1 - k)})`;
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(this.x, this.y, this.pulseR, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 30;
    ctx.strokeStyle = `rgba(110,230,255,${0.08 * (1 - k)})`;
    ctx.stroke();
    ctx.restore();
  }
};

;

// ---- js/world/hazards.js ----
// Peligros de área:
//  vortex  : zona del Vórtice. Aviso de 1 s y después, mientras dura, el borde es un muro para el
//            jugador que esté dentro (no puede salir ni teletransportarse fuera). Desaparece si muere el Vórtice.
//  gravity : pozo de la mina gravitatoria. Ralentiza un 50 % y atrae al centro.
//  blast   : detonación retardada (Bulbo). Parpadea y explota dañando al jugador y a los vants.
G.Hazards = class {
  constructor() {
    this.list = [];
  }

  get count() { return this.list.length; }

  add(h) {
    h.alive = true;
    h.age = 0;
    if (h.type === 'vortex') { h.state = 'warn'; h.inside = false; }
    this.list.push(h);
    return h;
  }

  update(dt, game) {
    const p = game.player;
    for (const h of this.list) {
      if (!h.alive) continue;
      h.age += dt;
      const d = G.vec.dist(h.x, h.y, p.x, p.y);
      switch (h.type) {
        case 'vortex':
          if (!h.owner.alive) { h.alive = false; break; }
          if (h.state === 'warn') {
            h.warn -= dt;
            if (h.warn <= 0) { h.state = 'active'; h.inside = p.alive && d < h.r; }
          } else {
            h.t -= dt;
            if (h.t <= 0) { h.alive = false; break; }
            if (!p.alive) break;
            if (h.inside) {
              // Muro: el jugador no puede salir.
              const lim = h.r - p.hitRadius;
              if (d > lim) {
                const nx = (p.x - h.x) / d, ny = (p.y - h.y) / d;
                p.x = h.x + nx * lim; p.y = h.y + ny * lim;
                const vn = p.vx * nx + p.vy * ny;
                if (vn > 0) { p.vx -= 1.3 * vn * nx; p.vy -= 1.3 * vn * ny; }
              }
            } else if (d < h.r - p.hitRadius) {
              h.inside = true; // quien entra, queda atrapado
            }
          }
          break;
        case 'gravity':
          h.t -= dt;
          if (h.t <= 0) { h.alive = false; break; }
          if (p.alive && d < h.r && d > 1) {
            p.applyStatus('slow', { duration: 0.2, mult: h.slow });
            p.vx += ((h.x - p.x) / d) * h.pull * dt;
            p.vy += ((h.y - p.y) / d) * h.pull * dt;
          }
          break;
        case 'blast':
          h.t -= dt;
          if (h.t <= 0) {
            h.alive = false;
            game.particles.explosion(h.x, h.y, 2.2, '#ffd24a');
            game.particles.emit(h.x, h.y, 0, 0, 0.4, h.r, '#ffe9a0', 'ring', 0);
            game.camera.shake(0.35);
            if (p.alive && d < h.r + p.hitRadius) p.takeDamage(h.dmg, game, false);
            game.damageDronesInRadius(h.x, h.y, h.r, h.dmg);
          }
          break;
      }
    }
    this.list = this.list.filter((h) => h.alive);
  }

  // ¿Algún Vórtice activo impide teletransportarse a (x1,y1)?
  blocksTeleport(x1, y1, r) {
    for (const h of this.list) {
      if (h.type === 'vortex' && h.state === 'active' && h.inside && G.vec.dist(h.x, h.y, x1, y1) > h.r - r) return true;
    }
    return false;
  }

  draw(ctx, game) {
    const t = game.time;
    for (const h of this.list) {
      ctx.save();
      switch (h.type) {
        case 'vortex': {
          if (h.state === 'warn') {
            ctx.strokeStyle = `rgba(176,125,255,${0.4 + 0.4 * Math.sin(t * 20)})`;
            ctx.lineWidth = 2;
            ctx.setLineDash([12, 10]);
            ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2); ctx.stroke();
          } else {
            ctx.fillStyle = 'rgba(120,60,200,0.08)';
            ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = h.inside ? 'rgba(200,150,255,0.9)' : 'rgba(176,125,255,0.6)';
            ctx.lineWidth = 4;
            ctx.stroke();
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = 'rgba(220,190,255,0.5)';
            for (let i = 0; i < 6; i++) {
              const a = t * 1.5 + (i / 6) * Math.PI * 2;
              ctx.beginPath(); ctx.arc(h.x, h.y, h.r - 10, a, a + 0.5); ctx.stroke();
            }
          }
          break;
        }
        case 'gravity': {
          const k = h.t / h.maxT;
          ctx.fillStyle = `rgba(110,60,180,${0.12 * k + 0.05})`;
          ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = `rgba(176,125,255,${0.6 * k})`;
          ctx.lineWidth = 1.5;
          for (let i = 0; i < 3; i++) {
            const rr = h.r * (1 - ((t * 0.8 + i / 3) % 1));
            ctx.beginPath(); ctx.arc(h.x, h.y, rr, 0, Math.PI * 2); ctx.stroke();
          }
          break;
        }
        case 'blast': {
          const blink = Math.sin(h.age * (12 + 30 * h.age)) > 0;
          ctx.strokeStyle = blink ? 'rgba(255,210,74,0.9)' : 'rgba(255,90,40,0.6)';
          ctx.lineWidth = 2;
          ctx.setLineDash([10, 8]);
          ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = blink ? 'rgba(255,230,120,0.9)' : 'rgba(255,120,40,0.9)';
          ctx.beginPath(); ctx.arc(h.x, h.y, 12, 0, Math.PI * 2); ctx.fill();
          break;
        }
      }
      ctx.restore();
    }
  }
};

;

// ---- js/world/dark.js ----
// Espacio Oscuro (DISENO.md 6, Acto IV): visión limitada a ~700 px alrededor del jugador con viñeta oscura.
// El escaneo (lo escaneado se ve unos segundos) y la luz de los disparos y de Asil abren huecos en la oscuridad.
// Se dibuja en pantalla, después del mundo y antes del HUD. Solo se activa con game.dark.
G.Dark = {
  canvas: null,

  draw(ctx, game, cam) {
    if (!game.dark || typeof document === 'undefined') return;
    const w = Math.ceil(cam.viewW), h = Math.ceil(cam.viewH);
    if (!this.canvas) this.canvas = document.createElement('canvas');
    const c = this.canvas;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const d = c.getContext('2d');
    d.globalCompositeOperation = 'source-over';
    d.clearRect(0, 0, w, h);
    d.fillStyle = 'rgba(3,0,10,0.97)';
    d.fillRect(0, 0, w, h);
    d.globalCompositeOperation = 'destination-out';
    const hole = (wx, wy, r, a) => {
      const s = cam.worldToScreen(wx, wy), rr = r * cam.zoom;
      if (s.x < -rr || s.x > w + rr || s.y < -rr || s.y > h + rr) return;
      const g = d.createRadialGradient(s.x, s.y, rr * 0.3, s.x, s.y, rr);
      g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      d.fillStyle = g; d.fillRect(s.x - rr, s.y - rr, rr * 2, rr * 2);
    };
    const p = game.player;
    hole(p.x, p.y, game.darkRadius, 1);
    for (const b of game.projectiles.pool.active) hole(b.x, b.y, b.team === G.TEAM_PLAYER ? 120 : 90, 0.85);
    for (const e of game.enemies) if (e.alive && e.scanT > 0) hole(e.x, e.y, e.radius + 70, Math.min(1, e.scanT));
    for (const a of game.allies) if (a.alive && a.kind === 'asil') hole(a.x, a.y, 260, 0.95);
    ctx.drawImage(c, 0, 0, w, h);
  },
};

;

// ---- js/player/weapons.js ----
// Armas del jugador: cañones, misiles y torreta automática.
G.PlayerWeapons = {
  // Dispara todos los cañones de la nave en la dirección `ship.angle`.
  fireCannons(ship, game) {
    G.Audio.play('laser', 0.05);
    if (ship.sys.link) return this.fireLink(ship, game);
    const w = G.data.weapons.laserCannon;
    const layout = G.data.cannonLayouts[ship.cannons] || G.data.cannonLayouts[1];
    const ca = Math.cos(ship.angle), sa = Math.sin(ship.angle);
    const nose = 16;
    for (const c of layout) {
      // Punta del cañón: adelante `nose`, lateral `off` (perpendicular a la orientación).
      const x = ship.x + ca * nose - sa * c.off;
      const y = ship.y + sa * nose + ca * c.off;
      const ang = ship.angle + c.ang * G.util.DEG;
      const cm = ship.def.cannon || {};
      const b = game.projectiles.spawn(x, y, ang, w.projSpeed, w.dmg * (cm.dmg || 1) * ship.dmgMult, w.range * (cm.range || 1), w.radius, w.color, G.TEAM_PLAYER, w.length);
      b.ignoreAttached = true; // el cañón principal no puede apuntar a la propia nave
      game.particles.emit(x, y, ca * 60 + ship.vx, sa * 60 + ship.vy, 0.06, 7, '#bff6ff', 'flash', 0);
    }
  },

  // Misiles: recarga continua y disparo con Espacio (mantener). Con los dos tipos, cada disparo lanza ambos y gasta
  // las cargas como si fuera solo el guiado.
  updateMissiles(ship, dt, game) {
    const sys = ship.sys;
    if (!sys.missiles && !sys.swarm) return;
    const W = G.data.weapons.missile;
    if (ship.missileAmmo < ship.missileAmmoMax) {
      ship.missileReloadT += dt;
      if (ship.missileReloadT >= W.reload) { ship.missileReloadT = 0; ship.missileAmmo++; }
    } else {
      ship.missileReloadT = 0;
    }
    if (!game.input.down(G.Keys.code('missile')) || ship.cd.missile > 0 || ship.missileAmmo <= 0 || ship.emp) return;

    let used = 1;
    if (sys.missiles) used = this.fireHomingMissiles(ship, game);
    if (sys.swarm) this.fireSwarmMissiles(ship, game);
    ship.missileAmmo -= used;
    ship.cd.missile = sys.missiles ? W.interval : G.data.weapons.waveMissile.interval;
  },

  // Enemigo alcanzable más cercano al cursor (dentro de `range` desde la nave), o null.
  aimedEnemy(ship, game, range) {
    const mx = game.input.mouse.worldX, my = game.input.mouse.worldY;
    let target = null, best = Infinity;
    for (const e of game.enemies) {
      if (!e.alive || e.attached || e.def.noHit || G.vec.dist(ship.x, ship.y, e.x, e.y) > range) continue;
      const d = G.vec.dist(mx, my, e.x, e.y);
      if (d < best) { best = d; target = e; }
    }
    return target;
  },

  // Guiados: alternan lado; la Lanza mejorada lanza 2 o 3 a la vez (cada uno gasta una carga). Devuelve las cargas gastadas.
  fireHomingMissiles(ship, game) {
    const W = G.data.weapons.missile, target = this.aimedEnemy(ship, game, W.range);
    const n = Math.min(ship.missileVolley, ship.missileAmmo);
    const ca = Math.cos(ship.angle), sa = Math.sin(ship.angle);
    for (let k = 0; k < n; k++) {
      ship.missileSide = -(ship.missileSide || 1);
      const off = 9 * ship.missileSide;
      const x = ship.x + ca * 4 - sa * off, y = ship.y + sa * 4 + ca * off;
      game.missiles.spawn(x, y, ship.angle + (0.25 + 0.12 * k) * ship.missileSide, target, W, G.TEAM_PLAYER, ship.dmgMult,
        { aoeDmg: W.aoeDmg * ship.dmgMult * ship.missileAoe });
    }
    return n;
  },

  // En grupo: ráfaga de misiles pequeños sin guiado que serpentean en onda.
  fireSwarmMissiles(ship, game) {
    const W = G.data.weapons.waveMissile, n = ship.swarmCount;
    const ca = Math.cos(ship.angle), sa = Math.sin(ship.angle);
    for (let k = 0; k < n; k++) {
      const side = k % 2 ? 1 : -1, off = 8 * side;
      const x = ship.x + ca * 6 - sa * off, y = ship.y + sa * 6 + ca * off;
      const a = ship.angle + (k - (n - 1) / 2) * W.spread;
      game.missiles.spawn(x, y, a, null, W, G.TEAM_PLAYER, ship.dmgMult,
        { base: a, phase: k * 0.9, t: 0, aoeDmg: W.aoeDmg * ship.dmgMult * ship.swarmAoe });
    }
  },

  // Rayo (Umbral): con Espacio, golpea al instante al enemigo más cercano al cursor y a todo lo que cruce el rectángulo
  // que va de la nave hasta él.
  updateRay(ship, game) {
    if (!ship.sys.ray || ship.cd.ray > 0 || ship.emp || !game.input.down(G.Keys.code('missile'))) return;
    const W = G.data.weapons.ray, target = this.aimedEnemy(ship, game, W.range);
    if (!target) return;
    const x0 = ship.x, y0 = ship.y, x1 = target.x, y1 = target.y;
    const len = G.vec.dist(x0, y0, x1, y1) || 1, ux = (x1 - x0) / len, uy = (y1 - y0) / len;
    const hit = game.enemies.filter((e) => {
      if (!e.alive || e.attached || e.def.noHit) return false;
      if (e !== target) {
        const dx = e.x - x0, dy = e.y - y0, along = dx * ux + dy * uy, side = Math.abs(dx * uy - dy * ux);
        if (along < -e.radius || along > len + e.radius || side > W.hitHalfWidth + e.radius) return false;
      }
      return !(e.shells && G.Boss.covered(e, x0, y0, e.x, e.y, W.hitHalfWidth));
    });
    const mult = ship.dmgMult * ship.rayMult;
    for (const e of hit) e.takeDamage((e === target ? W.dmg : W.areaDmg) * mult, game);
    ship.ray = { x0, y0, x1, y1, until: game.time + W.show, game };
    ship.cd.ray = W.cooldown * ship.cdMult;
    G.Audio.play('laser', 0.05);
    game.camera.shake(0.08);
  },

  // Disparo de enlace: un proyectil lento de cadencia que, al impactar, encadena (ver chain).
  fireLink(ship, game) {
    const L = G.data.weapons.link;
    const x = ship.x + Math.cos(ship.angle) * 16, y = ship.y + Math.sin(ship.angle) * 16;
    const b = game.projectiles.spawn(x, y, ship.angle, L.projSpeed, L.dmg * ship.dmgMult, L.range, L.radius, L.color, G.TEAM_PLAYER, L.length);
    b.ignoreAttached = true;
    b.link = ship;
  },

  // Desde el primer alcanzado salta siempre al enemigo sin enlazar más cercano (el último puede quedar lejos del primero).
  // Todos reciben el disparo y quedan enlazados: el daño que reciba uno pasa en parte a los demás.
  chain(first, b, game) {
    const L = G.data.weapons.link, ship = b.link;
    const max = L.count + L.countPerLevel * ship.upgrades.weapons;
    const group = [first];
    for (let from = first; group.length < max;) {
      let next = null, best = L.jump;
      for (const e of game.enemies) {
        if (!e.alive || e.ghost || e.attached || e.rock || e.def.noHit || group.includes(e)) continue;
        const d = G.vec.dist(from.x, from.y, e.x, e.y) - e.radius;
        if (d < best && !(e.shells && G.Boss.covered(e, from.x, from.y, e.x, e.y, 1))) { best = d; next = e; }
      }
      if (!next) break;
      group.push(next);
      from = next;
    }
    const link = { group, until: game.time + L.duration, share: L.share };
    const dmg = group.length === 1 ? b.dmg * L.soloMult : b.dmg;   // sin saltos, toda la energía a uno
    for (const e of group) { e.takeDamage(dmg, game, true); e.link = link; }
    ship.links = { group, until: link.until, game };
  },

  // Efectos en coordenadas del mundo: líneas del enlace y pozo de gravedad.
  drawEffects(ctx, ship) {
    const ray = ship.ray;
    if (ray && ray.game.time < ray.until) {
      const W = G.data.weapons.ray;
      ctx.save();
      ctx.lineCap = 'round';
      for (const [color, width] of [[W.color, W.width], ['#ffffff', W.width / 3]]) {
        ctx.strokeStyle = color; ctx.lineWidth = width;
        ctx.beginPath(); ctx.moveTo(ray.x0, ray.y0); ctx.lineTo(ray.x1, ray.y1); ctx.stroke();
      }
      ctx.restore();
    }
    const K = ship.links;
    if (K && K.game.time < K.until) {
      const alive = K.group.filter((e) => e.alive);
      ctx.strokeStyle = 'rgba(102,240,255,0.65)'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      alive.forEach((e, i) => {
        if (!i) return ctx.moveTo(e.x, e.y);
        const a = alive[i - 1];
        ctx.lineTo((a.x + e.x) / 2 + G.util.rand(-9, 9), (a.y + e.y) / 2 + G.util.rand(-9, 9));
        ctx.lineTo(e.x, e.y);
      });
      ctx.stroke();
    }
    const v = ship.vortex;
    if (!v) return;
    const R = G.data.abilities.vortex.radius;
    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.fillStyle = 'rgba(120,70,220,0.10)';
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(190,150,255,0.75)'; ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a = v.t * 7 + i * Math.PI / 2;
      ctx.beginPath(); ctx.arc(0, 0, 18 + i * 14, a, a + 2.2); ctx.stroke();
    }
    ctx.fillStyle = '#12061f';
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  },

  // Posición de la torreta i de n respecto al centro, en el marco de la nave.
  turretOffset(i, n) {
    if (n <= 1) return { x: 0, y: 0 };
    const O = [[0, -9], [0, 9], [-8, 0], [7, 0], [-7, -11], [-7, 11]][i] || [0, 0];
    return { x: O[0], y: O[1] };
  },

  // Torretas automáticas: cada una gira hacia el enemigo a su alcance más cercano al punto de apuntado y dispara si
  // está alineada. Con varias, se reparten objetivos distintos mientras los haya.
  updateTurret(ship, dt, game) {
    const W = G.data.weapons.turret, U = G.util, m = game.input.mouse;
    const near = game.enemies
      .filter((e) => e.alive && !e.def.noHit && G.vec.dist(ship.x, ship.y, e.x, e.y) - e.radius < W.range)
      .sort((a, b) => G.vec.dist(m.worldX, m.worldY, a.x, a.y) - G.vec.dist(m.worldX, m.worldY, b.x, b.y));
    const ca = Math.cos(ship.angle), sa = Math.sin(ship.angle);
    ship.turrets.forEach((t, i) => {
      t.cd = Math.max(0, t.cd - dt);
      const target = near.length ? near[i % near.length] : null;
      const o = this.turretOffset(i, ship.turrets.length);
      const tx = ship.x + ca * o.x - sa * o.y, ty = ship.y + sa * o.x + ca * o.y;
      const desired = target ? Math.atan2(target.y - ty, target.x - tx) : ship.angle;
      t.angle = U.turnTowards(t.angle, desired, W.turnRate * U.DEG * dt);
      if (target && t.cd <= 0 && Math.abs(U.angleDiff(t.angle, desired)) < W.fireCone * U.DEG) {
        game.projectiles.spawn(tx + Math.cos(t.angle) * 9, ty + Math.sin(t.angle) * 9, t.angle, W.projSpeed, W.dmg * ship.dmgMult, W.range, W.radius, W.color, G.TEAM_PLAYER, W.length);
        t.cd = 1 / W.rate;
      }
    });
  },
};

;

// ---- js/player/abilities.js ----
// Habilidades activas del jugador (boost, teletransporte, escudo Q) y bot de reparación.
G.Abilities = {
  handleInput(ship, game) {
    const i = game.input, sys = ship.sys;
    if (sys.boost && (i.pressed(G.Keys.code('boost')) || (G.Keys.code('boost') === 'ShiftLeft' && i.pressed('ShiftRight')))) this.boost(ship, game);
    if (sys.dash && (i.pressed(G.Keys.code('boost')) || (G.Keys.code('boost') === 'ShiftLeft' && i.pressed('ShiftRight')))) this.dash(ship, game);
    if (sys.teleport && i.pressed(G.Keys.code('teleport'))) this.teleport(ship, game);
    if (sys.activeShield && i.pressed(G.Keys.code('shield'))) this.activeShield(ship, game);
    if ((sys.ram || sys.nova || sys.tesla || sys.vortex) && i.pressed(G.Keys.code('shield'))) this.special(ship, game);
    if (ship.drones) {
      if (i.pressed(G.Keys.code('drones'))) ship.drones.toggleAuto(game);   // los vants son solo automáticos (sin órdenes manuales)
    }
  },

  // Boost: más velocidad y aceleración durante unos segundos. Quita las ralentizaciones.
  boost(ship, game) {
    const A = G.data.abilities.boost;
    if (ship.cd.boost > 0 || ship.emp) return false;
    ship.boostT = ship.boostDur;
    G.Audio.play('boost');
    ship.cd.boost = A.cooldown * ship.cdMult;
    ship.status.slowT = 0;
    game.detachParasites();
    game.particles.emit(ship.x, ship.y, 0, 0, 0.3, 40, '#7fc8ff', 'ring', 0);
    return true;
  },

  // Mini-impulso: arranque corto en la dirección pulsada (o la de la velocidad / la de apuntado) para esquivar.
  dash(ship, game) {
    const A = G.data.abilities.dash;
    if (ship.dashCharges <= 0 || ship.emp || !ship.alive) return false;
    const ax = game.input.axis();
    let n = G.vec.norm(ax.x, ax.y);
    if (n.x === 0 && n.y === 0) {
      const sp = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
      n = sp > 20 ? { x: ship.vx / sp, y: ship.vy / sp } : { x: Math.cos(ship.angle), y: Math.sin(ship.angle) };
    }
    const v = ship.maxSpeed * A.speed;
    ship.vx = ship.vx * A.keep + n.x * v;
    ship.vy = ship.vy * A.keep + n.y * v;
    ship.dashCharges--;
    if (ship.sys.dash && ship.sys.dash.boost) ship.boostT = Math.max(ship.boostT, ship.sys.dash.boost);   // Céfiro: golpe de velocidad
    G.Audio.play('boost', 0.05);
    ship.status.slowT = 0;
    game.detachParasites();
    for (let k = 0; k < 8; k++) game.particles.emit(ship.x, ship.y, -n.x * G.util.rand(120, 300) + G.util.rand(-60, 60), -n.y * G.util.rand(120, 300) + G.util.rand(-60, 60), 0.3, 3, '#9fd8ff', 'dot', 0);
    game.particles.emit(ship.x, ship.y, 0, 0, 0.25, 30, '#7fc8ff', 'ring', 0);
    return true;
  },

  // Teletransporte: salto fijo en la dirección a la que apunta la nave.
  teleport(ship, game) {
    const A = G.data.abilities.teleport;
    if (ship.cd.teleport > 0 || ship.emp) return false;
    const dx = Math.cos(ship.angle), dy = Math.sin(ship.angle);
    const r = ship.hitRadius + 4;
    // Busca el punto más lejano posible (sin asteroides, dentro del mapa, sin muros que lo bloqueen).
    let dist = A.distance, tx = 0, ty = 0, ok = false;
    while (dist >= 40) {
      tx = ship.x + dx * dist; ty = ship.y + dy * dist;
      if ((!game.map || game.map.isFree(tx, ty, r)) && !game.blocksTeleport(ship.x, ship.y, tx, ty)) { ok = true; break; }
      dist -= 20;
    }
    if (!ok) return false;

    game.detachParasites();
    G.Audio.play('teleport');
    const P = game.particles;
    P.burst(ship.x, ship.y, 16, 40, 220, 0.35, 2.5, '#c99bff', 'spark');
    P.emit(ship.x, ship.y, 0, 0, 0.3, 36, '#c99bff', 'ring', 0);
    ship.x = ship.prevX = tx;
    ship.y = ship.prevY = ty;
    P.emit(tx, ty, 0, 0, 0.25, 30, '#ffffff', 'flash', 0);
    P.burst(tx, ty, 16, 40, 220, 0.35, 2.5, '#e6d4ff', 'spark');

    ship.immuneT = Math.max(ship.immuneT, A.immune);
    ship.status.pullT = 0;  // romper una atracción
    ship.lastTeleportTime = game.time; // cancela la carga de los Arpones
    ship.cd.teleport = A.cooldown * ship.cdMult;
    return true;
  },

  // Escudo activable: invulnerabilidad breve y empuja a los enemigos cercanos.
  activeShield(ship, game) {
    const A = G.data.abilities.activeShield;
    if (ship.cd.shield > 0 || ship.emp || ship.disabled) return false;
    ship.shieldQT = A.duration;
    G.Audio.play('shield');
    ship.cd.shield = A.cooldown * ship.cdMult;
    game.detachParasites();
    for (const e of game.enemies) {
      if (!e.alive) continue;
      const dx = e.x - ship.x, dy = e.y - ship.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (d > A.pushRadius + e.radius) continue;
      const nx = dx / d, ny = dy / d;
      e.x = ship.x + nx * (A.pushRadius + e.radius);
      e.y = ship.y + ny * (A.pushRadius + e.radius);
      e.vx += nx * 300; e.vy += ny * 300;
      if (e.def.ai === 'chaser') e.heading = Math.atan2(ny, nx); // los perseguidores salen despedidos
    }
    game.particles.emit(ship.x, ship.y, 0, 0, 0.4, A.pushRadius, '#9fe8ff', 'ring', 0);
    game.camera.shake(0.15);
    return true;
  },

  // Especial de la segunda línea (una por nave): modo bala, explosión o escudo proyectado.
  special(ship, game) {
    const sys = ship.sys, A = G.data.abilities;
    if (ship.cd.special > 0 || ship.emp || !ship.alive) return false;
    if (sys.ram) {
      const R = A.ram;
      ship.ramT = R.duration + R.durationPerLevel * ship.upgrades.systems;
      ship.ramHull = ship.ramHullMax = Math.round(ship.hullMax * R.hull);
      ship.ramShield = ship.ramShieldMax = Math.round(ship.shieldMax * R.shield);
      ship.ramHits = new Map();
      ship.status.slowT = 0;
      game.detachParasites();
      G.Audio.play('boost');
      ship.cd.special = R.cooldown * ship.cdMult;
      game.particles.emit(ship.x, ship.y, 0, 0, 0.35, 50, '#ffb45e', 'ring', 0);
    } else if (sys.nova) {
      const N = A.nova;
      game.detachParasites();
      for (const e of this.inRadius(ship, game, N.radius)) e.takeDamage(N.dmg * ship.dmgMult, game);
      G.Audio.play('bigBoom');
      ship.cd.special = N.cooldown * ship.cdMult;
      game.particles.emit(ship.x, ship.y, 0, 0, 0.45, N.radius, '#ff8a3c', 'ring', 0);
      game.particles.emit(ship.x, ship.y, 0, 0, 0.25, N.radius * 0.6, '#ffe38f', 'flash', 0);
      game.particles.burst(ship.x, ship.y, 40, 120, 520, 0.4, 3, '#ffb45e', 'spark');
      game.camera.shake(0.35);
    } else if (sys.tesla) {
      if (ship.disabled) return false;
      ship.teslaT = A.tesla.duration;
      ship.teslaHits = new Map();
      game.detachParasites();
      G.Audio.play('shield');
      ship.cd.special = A.tesla.cooldown * ship.cdMult;
      game.particles.emit(ship.x, ship.y, 0, 0, 0.35, A.tesla.radius, '#66f0ff', 'ring', 0);
    } else if (sys.vortex) {
      const V = A.vortex, dx = Math.cos(ship.angle), dy = Math.sin(ship.angle);
      const t = V.duration + V.durationPerLevel * ship.upgrades.systems;
      ship.vortex = { x: ship.x + dx * 24, y: ship.y + dy * 24, vx: dx * V.speed, vy: dy * V.speed, t, tick: 0 };
      G.Audio.play('teleport');
      ship.cd.special = V.cooldown * ship.cdMult;
    } else return false;
    return true;
  },

  // Vórtice: avanza frenando, arrastra hacia su centro y hace daño por segundo.
  updateVortex(ship, dt, game) {
    const v = ship.vortex, V = G.data.abilities.vortex;
    if (!v) return;
    v.t -= dt;
    if (v.t <= 0) { ship.vortex = null; game.particles.emit(v.x, v.y, 0, 0, 0.3, 60, '#b58cff', 'ring', 0); return; }
    const damp = Math.exp(-V.drag * dt);
    v.x += v.vx * dt; v.y += v.vy * dt; v.vx *= damp; v.vy *= damp;
    v.tick -= dt;
    const hurt = v.tick <= 0;
    if (hurt) v.tick += V.tick;
    for (const e of this.inRadius(v, game, V.radius)) {
      if (e.attached) continue;
      if (hurt) e.takeDamage(V.dps * V.tick * ship.dmgMult, game);
      if (!e.alive || e.def.boss || e.parent) continue;
      const dx = v.x - e.x, dy = v.y - e.y, d = Math.hypot(dx, dy);
      if (d < 1) continue;
      const heavy = e.radius > V.heavyRadius, step = Math.min(d, V.pull * (heavy ? V.heavyPull : 1) * dt);
      e.x += dx / d * step; e.y += dy / d * step;
      if (heavy) continue;
      e.vx *= 0.9; e.vy *= 0.9;
      if (e.def.ai === 'chaser') e.heading = Math.atan2(dy, dx);
    }
    if (Math.random() < dt * 30) {
      const a = Math.random() * Math.PI * 2, r = V.radius * 0.8;
      game.particles.emit(v.x + Math.cos(a) * r, v.y + Math.sin(a) * r, -Math.cos(a) * r * 2, -Math.sin(a) * r * 2, 0.4, 2, '#d5bfff', 'dot', 0);
    }
  },

  // Enemigos alcanzados por un área centrada en la nave (el caparazón de un jefe sigue protegiendo su núcleo).
  inRadius(ship, game, r) {
    return game.enemies.filter((e) => e.alive && !e.ghost && !e.def.noHit &&
      G.vec.dist(ship.x, ship.y, e.x, e.y) <= r + e.radius &&
      !(e.shells && G.Boss.covered(e, ship.x, ship.y, e.x, e.y, 1)));
  },

  // Efectos continuos de los especiales.
  updateSpecial(ship, dt, game) {
    this.updateVortex(ship, dt, game);
    if (ship.teslaT > 0 && ship.disabled) ship.teslaT = 0;
    if (ship.teslaT <= 0) return;
    const T = G.data.abilities.tesla;
    for (const e of this.inRadius(ship, game, T.radius)) {
      if ((ship.teslaHits.get(e) || -Infinity) <= game.time - T.rehit) {
        ship.teslaHits.set(e, game.time);
        e.takeDamage(T.dmg * ship.dmgMult, game);
        game.particles.burst(e.x, e.y, 8, 60, 240, 0.25, 2, '#bff8ff', 'spark');
      }
      if (!e.alive || e.def.boss || e.parent) continue;   // los jefes y sus partes no se mueven
      const dx = e.x - ship.x, dy = e.y - ship.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
      e.x += nx * T.push * dt; e.y += ny * T.push * dt;
      e.vx = nx * T.push * 0.6; e.vy = ny * T.push * 0.6;
      if (e.def.ai === 'chaser') e.heading = Math.atan2(ny, nx);
    }
  },

  // Modo bala: daña todo lo que toca (lo llama Game en vez de los choques normales).
  ramContacts(ship, game) {
    const R = G.data.abilities.ram;
    for (const e of this.inRadius(ship, game, ship.hitRadius + R.reach)) {
      if ((ship.ramHits.get(e) || -Infinity) > game.time - R.rehit) continue;
      ship.ramHits.set(e, game.time);
      const dx = e.x - ship.x, dy = e.y - ship.y, d = Math.hypot(dx, dy) || 1;
      e.takeDamage(R.dmg * ship.dmgMult, game);
      game.particles.burst(e.x, e.y, 8, 80, 300, 0.25, 2.5, '#ffb45e', 'spark');
      game.camera.shake(0.12);
      if (e.alive && !e.def.boss && !e.parent) { e.vx += dx / d * 420; e.vy += dy / d * 420; }
    }
  },

  // Bot de reparación. "En combate" = daño recibido hace menos de 2 s o enemigos a menos de 800 px.
  updateRepair(ship, dt, game) {
    ship.repairing = false;
    if (!ship.sys.repairBot) return;
    const R = G.data.abilities.repairBot;
    const combat = ship.sinceHit < R.safeDelay || game.enemyNear(ship.x, ship.y, R.combatRadius);
    const rate = combat ? R.combatRate : R.rate;
    const cap = (combat ? R.combatCap : 1) * ship.hullMax;
    if (ship.hull < cap) {
      ship.hull = Math.min(cap, ship.hull + rate * dt);
      ship.repairing = true;
      if (Math.random() < dt * 6) {
        game.particles.emit(ship.x + G.util.rand(-12, 12), ship.y + G.util.rand(-12, 12), 0, -30, 0.5, 2.5, '#5dff8a', 'dot', 1);
      }
    }
  },
};

;

// ---- js/player/drones.js ----
// Vants (drones de apoyo), DISENO.md 2.5.
// - Orbitan alrededor de la nave e interceptan disparos enemigos.
// - R (en móvil, un botón): interruptor de ataque automático. Son 100 % automáticos: no hay órdenes manuales.
//   Atacan al enemigo visible más cercano al PUNTO DE APUNTADO (cursor, o la dirección del joystick derecho en móvil).
G.Drones = class {
  constructor(ship, cfg) {
    this.ship = ship;
    this.max = cfg.max;
    this.type = cfg.type || 'avispa';
    this.kind = G.data.droneStats(this.type, cfg.levels);   // casco, daño, cadencia, alcance y color (con mejoras)
    // Enjambre (Colmena): más vida y daño, y reposición en la mitad de tiempo.
    const bonus = ship.hiveBonus || 0;
    this.kind.hp = Math.round(this.kind.hp * (1 + bonus));
    this.kind.dmg = this.kind.dmg * (1 + bonus);
    this.deployTime = cfg.deployTime * (ship.sys.hive ? 0.5 : 1);
    this.timer = 0;
    this.auto = false;
    this.phase = 0;
    this.list = [];
    this._near = [];
    // Se empieza la misión con todos desplegados; los destruidos se reponen con el ciclo.
    for (let i = 0; i < this.max; i++) this.list.push(this.make(ship.x, ship.y));
  }

  get count() { return this.list.length; }

  make(x, y) {
    const A = G.data.abilities.drones;
    return {
      x, y, prevX: x, prevY: y, vx: 0, vy: 0,
      hp: this.kind.hp, maxHp: this.kind.hp, radius: A.radius,
      state: 'orbit', target: null, manual: false, attackSince: 0,
      fireCd: Math.random() * 0.3, angle: 0, circleA: Math.random() * Math.PI * 2,
      flash: 0, alive: true, frozen: null,
    };
  }

  toggleAuto(game) {
    this.auto = !this.auto;
    game.toast('Vants: ataque automático ' + (this.auto ? 'ON' : 'OFF'), '#8fffe0');
    if (!this.auto) for (const d of this.list) if (d.state === 'attack' && !d.manual) this.release(d);
  }

  release(d) {
    d.state = 'orbit';
    d.target = null;
    d.manual = false;
  }

  attack(d, target, manual, time) {
    d.state = 'attack';
    d.target = target;
    d.manual = manual;
    d.attackSince = time;
  }

  // Enemigo visible (en pantalla y no camuflado) más cercano al punto de apuntado (input.mouse.worldX/Y).
  nearestVisible(game) {
    const v = game.camera.visibleRect(0), m = game.input.mouse;
    let best = null, bd = Infinity;
    for (const e of game.enemies) {
      if (!e.alive || e.def.noHit) continue;
      if (e.x < v.x0 || e.x > v.x1 || e.y < v.y0 || e.y > v.y1) continue;
      if (e.def.stealth && !(e.scanT > 0)) continue;
      const d = G.vec.dist(m.worldX, m.worldY, e.x, e.y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  update(dt, game) {
    const A = G.data.abilities.drones, ship = this.ship, U = G.util;

    // Despliegue de reposición
    if (this.list.length < this.max) {
      this.timer += dt;
      if (this.timer >= this.deployTime) {
        this.timer = 0;
        this.list.push(this.make(ship.x, ship.y));
        game.particles.emit(ship.x, ship.y, 0, 0, 0.3, 24, '#8fffe0', 'ring', 0);
      }
    } else {
      this.timer = 0;
    }

    this.phase += A.orbitSpeed * U.DEG * dt;
    const disabled = ship.disabled;
    const autoTarget = !disabled && this.auto ? this.nearestVisible(game) : null;
    const n = this.list.length;

    for (let i = 0; i < n; i++) {
      const d = this.list[i];
      d.prevX = d.x; d.prevY = d.y;
      if (d.flash > 0) d.flash -= dt;
      d.fireCd -= dt;

      // Inhabilitados: quedan quietos junto a la nave (mantienen su posición relativa) y no disparan.
      if (disabled) {
        if (!d.frozen) d.frozen = { x: d.x - ship.x, y: d.y - ship.y };
        d.x = ship.x + d.frozen.x; d.y = ship.y + d.frozen.y;
        d.vx = ship.vx; d.vy = ship.vy;
        continue;
      }
      d.frozen = null;

      if (d.state === 'attack' && (!d.target || !d.target.alive)) this.release(d);
      if (d.state === 'orbit' && autoTarget) this.attack(d, autoTarget, false, game.time);

      if (d.state === 'attack') {
        const t = d.target;
        d.circleA += 1.4 * dt;
        this.steer(d, t.x + Math.cos(d.circleA) * A.attackRadius, t.y + Math.sin(d.circleA) * A.attackRadius, A.speed, A.accel, dt);
        d.angle = Math.atan2(t.y - d.y, t.x - d.x);
        if (G.vec.dist(d.x, d.y, t.x, t.y) < G.data.weapons.drone.range * this.kind.range) this.fire(d, t, game);
      } else {
        // Órbita: seguimiento firme de su hueco alrededor de la nave.
        const a = this.phase + (i * Math.PI * 2) / n;
        const gx = ship.x + Math.cos(a) * A.orbitRadius, gy = ship.y + Math.sin(a) * A.orbitRadius;
        let vx = (gx - d.x) * 10, vy = (gy - d.y) * 10;
        const sp = Math.sqrt(vx * vx + vy * vy), maxSp = 900;
        if (sp > maxSp) { vx *= maxSp / sp; vy *= maxSp / sp; }
        d.vx = vx; d.vy = vy;
        d.angle = a + Math.PI / 2;
        // Defensa cercana: dispara a lo que pase a menos de closeRange.
        const e = this.nearestEnemy(game, d.x, d.y, A.closeRange);
        if (e) { d.angle = Math.atan2(e.y - d.y, e.x - d.x); this.fire(d, e, game); }
      }

      d.x += d.vx * dt;
      d.y += d.vy * dt;
    }
    this.list = this.list.filter((d) => d.alive);
  }

  steer(d, gx, gy, maxV, acc, dt) {
    const dx = gx - d.x, dy = gy - d.y, dist = Math.sqrt(dx * dx + dy * dy) || 1;
    const desired = Math.min(maxV, dist * 4);
    let dvx = (dx / dist) * desired - d.vx, dvy = (dy / dist) * desired - d.vy;
    const lim = acc * dt, dl = Math.sqrt(dvx * dvx + dvy * dvy);
    if (dl > lim) { dvx *= lim / dl; dvy *= lim / dl; }
    d.vx += dvx; d.vy += dvy;
  }

  nearestEnemy(game, x, y, range) {
    const near = game.grid.query(x, y, range + 40, this._near);
    let best = null, bd = range;
    for (const e of near) {
      if (!e.alive) continue;
      const d = G.vec.dist(x, y, e.x, e.y) - e.radius;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  fire(d, t, game) {
    if (d.fireCd > 0) return;
    const W = G.data.weapons.drone;
    const a = Math.atan2(t.y - d.y, t.x - d.x);
    game.projectiles.spawn(d.x, d.y, a, W.projSpeed, this.kind.dmg * this.ship.dmgMult, W.range * this.kind.range, W.radius, this.kind.color, G.TEAM_PLAYER, W.length);
    d.fireCd = 1 / this.kind.rate;
  }

  damage(d, amount, game) {
    if (!d.alive) return;
    d.hp -= amount;
    d.flash = 0.1;
    if (d.hp <= 0) {
      d.alive = false;
      game.particles.explosion(d.x, d.y, 0.6, '#8fffe0');
    }
  }

  draw(ctx, alpha) {
    const disabled = this.ship.disabled;
    for (const d of this.list) {
      if (!d.alive) continue;
      const x = d.prevX + (d.x - d.prevX) * alpha, y = d.prevY + (d.y - d.prevY) * alpha;
      ctx.save();
      ctx.translate(x, y);
      // Línea hacia el objetivo cuando ataca por orden manual
      if (d.state === 'attack' && d.manual && d.target) {
        ctx.strokeStyle = 'rgba(143,255,224,0.18)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(d.target.x - x, d.target.y - y); ctx.stroke();
      }
      ctx.rotate(d.angle);
      ctx.fillStyle = d.flash > 0 ? '#ffffff' : disabled ? '#5b7a74' : this.kind.color;
      ctx.strokeStyle = '#e8fff9';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(7, 0); ctx.lineTo(-4, -5); ctx.lineTo(-2, 0); ctx.lineTo(-4, 5);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      if (disabled && Math.random() < 0.3) {
        ctx.strokeStyle = 'rgba(160,200,255,0.8)';
        ctx.beginPath(); ctx.moveTo(x - 5, y); ctx.lineTo(x + G.util.rand(-6, 6), y + G.util.rand(-6, 6)); ctx.stroke();
      }
      if (d.hp < d.maxHp) {
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(x - 7, y - 11, 14, 2);
        ctx.fillStyle = '#8fffe0';
        ctx.fillRect(x - 7, y - 11, 14 * Math.max(0, d.hp / d.maxHp), 2);
      }
    }
  }
};

;

// ---- js/player/ship.js ----
// Nave del jugador: movimiento con inercia (DISENO.md 2.1), apuntado con ratón, casco/escudo (2.2),
// sistemas (2.3) y estados alterados (ralentizado, inhabilitado, EMP, atraído).
G.PlayerShip = class {
  // upgrades: niveles comprados { weapons, hull, engines, systems } (DISENO.md 2.4). Opcional.
  constructor(shipId, x = 0, y = 0, upgrades = null, loadout = null) {
    const def = G.data.ships[shipId], C = G.data.shipCommon, L = G.data.upgrades.lines;
    const up = Object.assign({ weapons: 0, hull: 0, shield: 0, engines: 0, arsenal: 0, swarm: 0, ray: 0, turrets: 0, hive: 0, systems: 0 }, upgrades);
    this.upgrades = up;
    this.id = shipId;
    this.def = def;
    this.name = def.name;
    this.color = def.color;
    this.sys = def.systems || {};

    this.x = this.prevX = x;
    this.y = this.prevY = y;
    this.vx = 0; this.vy = 0;
    this.angle = -Math.PI / 2;   // mirando hacia arriba
    this.radius = C.radius;
    this.hitRadius = C.hitRadius;

    // Stats
    this.maxSpeed = def.maxSpeed * (1 + L.engines.speed * up.engines);
    this.accel = def.accel * (1 + L.engines.accel * up.engines);
    this.turnRate = def.turnRate * G.util.DEG;
    this.cannons = def.cannons;
    this.resist = Math.min(0.75, def.resist + L.hull.resist * up.hull);
    this.dmgMult = 1 + L.weapons.dmg * up.weapons;       // mejora de Armamento
    this.cdMult = 1 - L.systems.cooldown * up.systems;   // mejora de Sistemas
    this.speedMult = 1;          // calculado a partir de los estados

    this.hullMax = Math.round(def.hull * (1 + L.hull.hp * up.hull));
    this.hull = this.hullMax;
    this.shieldMax = Math.round(def.shield * (1 + L.shield.hp * up.shield));
    this.shield = this.shieldMax;
    this.shieldRegen = def.shieldRegen * (1 + L.shield.regen * up.shield);
    this.shieldDelay = 0;

    // Sistemas
    this.cd = { boost: 0, teleport: 0, shield: 0, missile: 0, ray: 0, special: 0 };
    this.ramT = 0;               // modo bala (Meteoro) en curso, con sus barras extra
    this.ramHull = this.ramHullMax = this.ramShield = this.ramShieldMax = 0;
    this.teslaT = 0;             // escudo proyectado (Tesla) en curso
    this.vortex = null;          // pozo de gravedad lanzado (Vórtice)
    this.links = null;           // último enlace disparado (solo para dibujarlo)
    this.ray = null;             // último rayo disparado (solo para dibujarlo)
    this.deflectChance = (def.deflect || 0) + (def.deflectPerShield || 0) * up.shield;
    this.boostT = 0;
    this.dashMax = this.sys.dash ? (this.sys.dash.charges || G.data.abilities.dash.charges) : 0;   // mini-impulso (Vigía 5, Lanza 6)
    this.dashCharges = this.dashMax;
    this.dashT = 0;              // s hacia la siguiente carga
    this.boostDur = this.sys.boost ? this.sys.boost.duration : 0;
    this.shieldQT = 0;           // escudo activable en curso
    this.immuneT = 0;            // inmunidad total (teletransporte)
    this.safe = false;           // fin de misión: inmune sin efecto visual
    // Misiles guiados (`missiles`) y en grupo (`swarm`): comparten cargas y cada tipo tiene su línea de mejora.
    const ms = typeof this.sys.missiles === 'object' ? this.sys.missiles : {};
    const sw = typeof this.sys.swarm === 'object' ? this.sys.swarm : {};
    this.missileAmmoMax = this.sys.missiles ? (def.missileAmmo || G.data.weapons.missile.ammo) + L.arsenal.missiles * up.arsenal
      : this.sys.swarm ? (sw.ammo || G.data.weapons.missile.ammo) + (sw.perUp || 0) * up.swarm : 0;
    this.missileVolley = ms.volleyUp ? Math.min(3, 1 + up.arsenal) : 1;      // Lanza: 1, 2 y 3 misiles guiados por disparo
    this.missileAoe = 1 + L.arsenal.aoe * up.arsenal;
    this.swarmAoe = 1 + L.swarm.aoe * up.swarm;
    this.swarmCount = this.sys.swarm ? G.data.weapons.waveMissile.count + L.swarm.count * up.swarm : 0;
    this.missileAmmo = this.missileAmmoMax;
    this.missileReloadT = 0;
    this.rayMult = 1 + L.ray.dmg * up.ray;
    this.hiveBonus = this.sys.hive ? L.hive.base + L.hive.step * up.hive : 0;   // vants de la Colmena
    // Torretas automáticas: las de base (1; Colmena 2), más las de Arsenal (Incinerador) o las de la línea Torretas.
    const tur = this.sys.turret;
    const nTur = tur ? (tur.base || 1) + (tur.perArsenal || 0) * up.arsenal + (tur.upgrade || 0) * up.turrets : 0;
    this.turrets = Array.from({ length: nTur }, () => ({ angle: this.angle, cd: 0 }));
    this.repairing = false;
    // Slot de vants: `loadout` = { type, count, dmg, spec } o null si aún no hay vants.
    this.drones = loadout
      ? new G.Drones(this, { type: loadout.type, max: loadout.count, levels: loadout, deployTime: G.data.abilities.drones.deployTime })
      : null;
    this.dronesGranted = false;

    // Estados alterados
    this.status = { slowT: 0, slowMult: 1, disabledT: 0, empT: 0, pullT: 0, pullX: 0, pullY: 0, pullSpeed: 0 };
    this.parasites = 0;          // parásitos adheridos (los calcula Game)
    this.parasiteMult = 1;       // multiplicador de velocidad por parásitos
    this.cargoMult = 1;          // multiplicador de velocidad por la carga (cubos de hielo, misión 10)
    this.dome = null;            // domo protector de Asil: { hp, t }
    this.lastTeleportTime = -Infinity;

    this.fireCd = 0;
    this.invuln = 0;             // invulnerabilidad breve tras un golpe por contacto
    this.sinceHit = 99;          // s desde el último daño recibido
    this.hitFlash = 0;
    this.shieldFlash = 0;
    this.accelX = 0; this.accelY = 0;
    this.alive = true;
  }

  // Vants prestados (simulador de la misión D1) a una nave que aún no los tiene.
  grantDrones(n) {
    if (this.drones) return;
    this.drones = new G.Drones(this, { type: 'avispa', max: n, deployTime: G.data.abilities.drones.deployTime });
    this.dronesGranted = true;
  }

  get disabled() { return this.status.disabledT > 0; }   // escudo, torreta y vants fuera de servicio
  get emp() { return this.status.empT > 0; }             // boost, teletransporte, escudo Q y misiles bloqueados
  get boosting() { return this.boostT > 0; }

  // type: 'slow' {duration, mult} · 'disable' {duration} · 'emp' {duration} · 'pull' {duration, x, y, speed}
  applyStatus(type, o = {}) {
    const s = this.status;
    switch (type) {
      case 'slow':
        if (this.boosting) return false; // el boost libera de ralentizaciones
        s.slowT = Math.max(s.slowT, o.duration);
        s.slowMult = o.mult;
        break;
      case 'disable':
        s.disabledT = Math.max(s.disabledT, o.duration);
        this.shieldQT = 0;
        break;
      case 'emp':
        s.empT = Math.max(s.empT, o.duration);
        break;
      case 'pull':
        s.pullT = o.duration; s.pullX = o.x; s.pullY = o.y; s.pullSpeed = o.speed;
        break;
    }
    return true;
  }

  tickTimers(dt) {
    for (const k in this.cd) if (this.cd[k] > 0) this.cd[k] = Math.max(0, this.cd[k] - dt);
    const s = this.status;
    if (s.slowT > 0) s.slowT = Math.max(0, s.slowT - dt);
    if (s.disabledT > 0) s.disabledT = Math.max(0, s.disabledT - dt);
    if (s.empT > 0) s.empT = Math.max(0, s.empT - dt);
    if (s.pullT > 0) s.pullT = Math.max(0, s.pullT - dt);
    if (this.boostT > 0) this.boostT = Math.max(0, this.boostT - dt);
    if (this.dashCharges < this.dashMax) {
      this.dashT += dt;
      if (this.dashT >= G.data.abilities.dash.recharge) { this.dashT = 0; this.dashCharges++; }
    } else this.dashT = 0;
    if (this.shieldQT > 0) this.shieldQT = Math.max(0, this.shieldQT - dt);
    if (this.teslaT > 0) this.teslaT = Math.max(0, this.teslaT - dt);
    if (this.ramT > 0) {
      this.ramT = Math.max(0, this.ramT - dt);
      if (this.ramT === 0) this.ramHull = this.ramShield = 0;   // al salir, las barras extra se vacían
    }
    if (this.immuneT > 0) this.immuneT -= dt;
    if (this.invuln > 0) this.invuln -= dt;
    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.shieldFlash > 0) this.shieldFlash -= dt;
    this.sinceHit += dt;
    if (this.dome) { this.dome.t -= dt; if (this.dome.t <= 0) this.dome = null; }
    this.speedMult = (s.slowT > 0 ? s.slowMult : 1) * this.parasiteMult * this.cargoMult;
  }

  update(dt, game) {
    const input = game.input, U = G.util;
    this.prevX = this.x; this.prevY = this.y;
    this.tickTimers(dt);

    G.Abilities.handleInput(this, game);

    // --- Movimiento ---
    const s = this.status;
    let dvx, dvy, lim;
    if (s.pullT > 0) {
      // Atraído: el control se pierde y la nave va hacia el punto de atracción.
      const dx = s.pullX - this.x, dy = s.pullY - this.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d < 30) { s.pullT = 0; dvx = dvy = 0; lim = 0; }
      else { dvx = (dx / d) * s.pullSpeed - this.vx; dvy = (dy / d) * s.pullSpeed - this.vy; lim = Infinity; }
    } else {
      // Inercia: la velocidad se acerca a la objetivo con aceleración limitada; al invertir
      // la dirección la nave primero frena y luego acelera en sentido contrario.
      const A = G.data.abilities.boost;
      let maxV = this.maxSpeed * this.speedMult, acc = this.accel * this.speedMult;
      if (this.boosting) { maxV *= A.speedMult; acc *= A.accelMult; }
      if (this.ramT > 0) { const R = G.data.abilities.ram; maxV *= R.speedMult; acc *= R.accelMult; }
      const ax = input.axis();
      const n = G.vec.norm(ax.x, ax.y);
      if (n.x !== 0 || n.y !== 0) {
        const mag = Math.min(1, Math.hypot(ax.x, ax.y));   // joystick táctil: inclinación parcial = velocidad parcial (teclado = 1)
        dvx = n.x * maxV * mag - this.vx; dvy = n.y * maxV * mag - this.vy; lim = acc * dt;
      } else {
        dvx = -this.vx; dvy = -this.vy; lim = acc * G.data.shipCommon.idleBrake * dt;
      }
    }
    const dl = Math.sqrt(dvx * dvx + dvy * dvy);
    if (dl > lim) { dvx *= lim / dl; dvy *= lim / dl; }
    this.vx += dvx; this.vy += dvy;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.emitThrusters(dvx, dvy, lim, game);

    // --- Orientación: gira hacia el ratón con velocidad limitada. No afecta al movimiento. ---
    const target = Math.atan2(input.mouse.worldY - this.y, input.mouse.worldX - this.x);
    this.angle = U.turnTowards(this.angle, target, this.turnRate * dt);

    // --- Armas ---
    const interval = this.sys.link ? G.data.weapons.link.interval * this.cdMult : 1 / G.data.weapons.laserCannon.rate;
    this.fireCd -= dt;
    if (input.mouseDown(0) && !this.weaponsLocked) {
      while (this.fireCd <= 0) {
        G.PlayerWeapons.fireCannons(this, game);
        this.fireCd += interval;
      }
    } else if (this.fireCd < 0) {
      this.fireCd = 0;
    }
    if (!this.weaponsLocked) {
      G.PlayerWeapons.updateMissiles(this, dt, game);
      G.PlayerWeapons.updateRay(this, game);
    }
    if (this.sys.turret && !this.disabled) G.PlayerWeapons.updateTurret(this, dt, game);

    // --- Escudo pasivo (no regenera inhabilitado) ---
    if (this.shieldDelay > 0) this.shieldDelay -= dt;
    else if (!this.disabled && this.shield < this.shieldMax) this.shield = Math.min(this.shieldMax, this.shield + this.shieldRegen * dt);

    G.Abilities.updateRepair(this, dt, game);
    G.Abilities.updateSpecial(this, dt, game);
    if (this.drones) this.drones.update(dt, game);
  }

  emitThrusters(dvx, dvy, lim, game) {
    const U = G.util;
    const accMag = Math.sqrt(dvx * dvx + dvy * dvy);
    if (!(accMag > 0.01 && accMag > lim * 0.5)) { this.accelX = this.accelY = 0; return; }
    this.accelX = dvx / accMag; this.accelY = dvy / accMag;
    const count = this.boosting ? 3 : 1;
    for (let i = 0; i < count; i++) {
      if (Math.random() > 0.8) continue;
      const px = this.x - this.accelX * 10 + U.rand(-3, 3);
      const py = this.y - this.accelY * 10 + U.rand(-3, 3);
      const sp = U.rand(80, 170) * (this.boosting ? 1.8 : 1);
      const col = this.boosting ? (Math.random() < 0.5 ? '#9fd8ff' : '#ffffff') : (Math.random() < 0.5 ? '#ffb45e' : '#7fc8ff');
      game.particles.emit(px, py, -this.accelX * sp + this.vx * 0.6, -this.accelY * sp + this.vy * 0.6,
        U.rand(0.15, 0.3), U.rand(2, 3.5), col, 'dot', 4);
    }
  }

  // contact = golpe por contacto (aplica invulnerabilidad breve).
  // dot = daño continuo (haces, parásitos): sin sacudidas fuertes en cada paso.
  // Devuelve true si el daño se aplicó.
  takeDamage(amount, game, contact, dot) {
    if (!this.alive || this.safe) return false;   // safe: misión terminada, la nave ya no recibe daño
    if (this.immuneT > 0 || this.shieldQT > 0) {
      if (this.shieldQT > 0) this.shieldFlash = 0.2;
      return false;
    }
    if (this.dome) {   // domo de Asil: absorbe el daño hasta agotarse
      this.dome.hp -= amount; this.shieldFlash = 0.2;
      if (this.dome.hp <= 0) this.dome = null;
      return false;
    }
    if (contact) {
      if (this.invuln > 0) return false;
      this.invuln = G.data.shipCommon.contactInvuln;
    }
    this.shieldDelay = G.data.shipCommon.shieldDelay;
    this.sinceHit = 0;

    if (this.ramT > 0) {   // modo bala: primero se gastan las barras extra
      const s = Math.min(this.ramShield, amount);
      this.ramShield -= s; amount -= s;
      const h = Math.min(this.ramHull, amount * (1 - this.resist));
      this.ramHull -= h; amount -= h / (1 - this.resist);
      if (amount <= 1e-6) { this.shieldFlash = 0.2; game.camera.shake(dot ? 0.01 : 0.12); return true; }
    }

    const absorbed = this.disabled ? 0 : Math.min(this.shield, amount);
    this.shield -= absorbed;
    const rest = amount - absorbed;
    if (absorbed > 0) this.shieldFlash = 0.25;
    if (rest > 0) {
      this.hull -= rest * (1 - this.resist);
      if (!dot) G.Audio.play('hit', 0.1);
      if (dot) {
        game.hurtFlash = Math.max(game.hurtFlash, 0.35);
      } else {
        this.hitFlash = 0.12;
        game.hurtFlash = Math.min(1, game.hurtFlash + 0.5);
      }
    }
    if (dot) game.camera.shake(0.01);
    else game.camera.shake(rest > 0 ? 0.3 : 0.12);

    if (this.hull <= 0) {
      this.hull = 0;
      this.die(game);
    }
    return true;
  }

  die(game) {
    this.alive = false;
    this.vx = this.vy = 0;
    game.particles.explosion(this.x, this.y, 2.4, this.color);
    game.particles.explosion(this.x, this.y, 1.4, '#ffb45e');
    game.camera.shake(1);
    game.onPlayerDeath();
  }

  draw(ctx, alpha) {
    if (!this.alive) return;
    if (this.drones) this.drones.draw(ctx, alpha);
    G.PlayerWeapons.drawEffects(ctx, this);
    const x = this.prevX + (this.x - this.prevX) * alpha;
    const y = this.prevY + (this.y - this.prevY) * alpha;

    ctx.save();
    ctx.translate(x, y);

    // Modo bala: envoltura incandescente, afilada en el sentido de la marcha.
    if (this.ramT > 0) {
      const a = Math.atan2(this.vy, this.vx), flick = Math.random() * 3;
      ctx.save(); ctx.rotate(Math.hypot(this.vx, this.vy) > 20 ? a : this.angle);
      ctx.fillStyle = 'rgba(255,150,60,0.35)'; ctx.strokeStyle = 'rgba(255,220,150,0.9)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(34 + flick, 0); ctx.quadraticCurveTo(8, -30, -34 - flick * 3, 0); ctx.quadraticCurveTo(8, 30, 34 + flick, 0);
      ctx.fill(); ctx.stroke(); ctx.restore();
    }
    // Escudo proyectado (Tesla): círculo grande con arcos eléctricos.
    if (this.teslaT > 0) {
      const R = G.data.abilities.tesla.radius;
      ctx.fillStyle = 'rgba(100,230,255,0.08)'; ctx.strokeStyle = 'rgba(160,245,255,0.85)'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.lineWidth = 1;
      for (let i = 0; i < 6; i++) {
        const a = Math.random() * Math.PI * 2;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * 20, Math.sin(a) * 20);
        for (let k = 1; k <= 4; k++) {
          const r = 20 + (R - 20) * k / 4, j = k < 4 ? G.util.rand(-0.2, 0.2) : 0;
          ctx.lineTo(Math.cos(a + j) * r, Math.sin(a + j) * r);
        }
        ctx.stroke();
      }
    }
    if (this.dome) {
      ctx.strokeStyle = `rgba(159,255,176,${0.35 + 0.4 * Math.min(1, this.dome.t)})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(159,255,176,0.08)'; ctx.fill();
    }
    // Escudo activable (Q)
    if (this.shieldQT > 0) {
      const pulse = 0.6 + 0.4 * Math.sin(this.shieldQT * 20);
      ctx.fillStyle = `rgba(150,230,255,${0.18 * pulse})`;
      ctx.strokeStyle = `rgba(190,245,255,${0.8 * pulse})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (this.shieldMax > 0 && this.shield > 0 && !this.disabled) {
      // Escudo pasivo
      const frac = this.shield / this.shieldMax;
      const a = 0.08 + 0.12 * frac + (this.shieldFlash > 0 ? this.shieldFlash * 2 : 0);
      ctx.strokeStyle = `rgba(120,220,255,${Math.min(0.9, a)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = `rgba(120,220,255,${Math.min(0.25, a * 0.25)})`;
      ctx.fill();
    }

    // Chispas eléctricas si está inhabilitada
    if (this.disabled) {
      ctx.strokeStyle = 'rgba(160,200,255,0.8)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 2; i++) {
        const a = Math.random() * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
        ctx.lineTo(Math.cos(a) * 18 + G.util.rand(-4, 4), Math.sin(a) * 18 + G.util.rand(-4, 4));
        ctx.stroke();
      }
    }
    // Anillo de atracción
    if (this.status.pullT > 0) {
      ctx.strokeStyle = 'rgba(255,80,120,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 20 + Math.random() * 3, 0, Math.PI * 2); ctx.stroke();
    }

    if ((this.invuln > 0 && Math.floor(this.invuln * 40) % 2 === 0) || this.immuneT > 0) ctx.globalAlpha = 0.5;
    ctx.rotate(this.angle);

    // Brillo del motor (parte trasera)
    ctx.fillStyle = this.boosting ? 'rgba(160,220,255,0.8)' : 'rgba(255,170,80,0.5)';
    ctx.beginPath(); ctx.arc(-10, 0, (this.boosting ? 6 : 4) + Math.random() * 1.5, 0, Math.PI * 2); ctx.fill();

    // Cañones
    const layout = G.data.cannonLayouts[this.cannons] || G.data.cannonLayouts[1];
    ctx.fillStyle = '#c8d4e8';
    for (const c of layout) ctx.fillRect(6, c.off - 1.2, 11, 2.4);

    // Casco
    ctx.fillStyle = this.hitFlash > 0 ? '#ffffff' : this.color;
    ctx.strokeStyle = '#eaf6ff';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    if (this.def.outline) {
      this.def.outline.forEach(([px, py], i) => (i ? ctx.lineTo(px, py) : ctx.moveTo(px, py)));
    } else {
      ctx.moveTo(17, 0);
      ctx.lineTo(4, -5);
      ctx.lineTo(-4, -15);
      ctx.lineTo(-11, -13);
      ctx.lineTo(-7, -5);
      ctx.lineTo(-12, 0);
      ctx.lineTo(-7, 5);
      ctx.lineTo(-11, 13);
      ctx.lineTo(-4, 15);
      ctx.lineTo(4, 5);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Lanzamisiles laterales
    if (this.sys.missiles || this.sys.swarm) {
      ctx.fillStyle = '#ffb45e';
      ctx.fillRect(-4, -10, 6, 2.5);
      ctx.fillRect(-4, 7.5, 6, 2.5);
    }

    // Cabina
    ctx.fillStyle = '#1b2a4a';
    ctx.beginPath(); ctx.ellipse(3, 0, 5, 2.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(160,220,255,0.7)';
    ctx.beginPath(); ctx.ellipse(4, -0.8, 2, 1, 0, 0, Math.PI * 2); ctx.fill();

    // Torretas (cada una gira por su cuenta)
    this.turrets.forEach((t, i) => {
      const o = G.PlayerWeapons.turretOffset(i, this.turrets.length);
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate(t.angle - this.angle);
      ctx.fillStyle = this.disabled ? '#5a5f6a' : '#ffe38f';
      ctx.fillRect(0, -1.5, 11, 3);
      ctx.beginPath(); ctx.arc(-3, 0, 4, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    });

    ctx.restore();
  }
};

;

// ---- js/player/asil.js ----
// Asil (DISENO.md 5): nave orgánica y luminosa, aliada del jugador desde el nivel 10.
// Se invoca con C, tiene un enfriamiento de 90 s y permanece 40 s en el mapa. Habilidades (están en G.MissionAlly, kind
// 'asil'): lanza de luz que perfora enemigos (35 de daño) y disparos de energía. Además, este control se encarga de:
//   · Domo protector: 5 s sobre el jugador (absorbe 150 de daño), una vez por invocación; se activa solo cuando el
//     casco baja del 50 %.
//   · Señuelo: el 30 % de los enemigos cercanos la toman como objetivo (Enemy.target, G.AI.targetOf).
//   · Si su vida llega a 0, se retira y se aplica el enfriamiento completo (no muere).
// Modos (los pone el guion con el paso `asil`): 'normal' (invocable), 'always' (siempre presente, sin enfriamiento ni
// tiempo límite; misión 12) y 'locked' (no se puede invocar; misión 16).
G.data = G.data || {};
G.data.asil = { cooldown: 90, duration: 40, decoyFrac: 0.3, domeHp: 150, domeTime: 5, domeAt: 0.5 };

G.AsilControl = class {
  constructor() {
    this.unlocked = false;   // la invocación se desbloquea con la misión D3 (flags.asil)
    this.mode = 'normal';
    this.cd = 0;
    this.t = 0;              // tiempo restante en el mapa
    this.ally = null;
    this.domeUsed = false;
    this.decoyT = 0;
  }

  get present() { return !!(this.ally && this.ally.alive); }
  get canSummon() { return this.unlocked && this.mode === 'normal' && !this.present && this.cd <= 0; }

  // force: lo usa el guion (siempre presente / tutorial) y se salta el enfriamiento.
  summon(game, force = false) {
    const p = game.player, A = G.data.asil;
    if (!p.alive || this.present) return false;
    if (!force && !this.canSummon) return false;
    const a = Math.random() * Math.PI * 2;
    const x = p.x + Math.cos(a) * 320, y = p.y + Math.sin(a) * 320;
    this.ally = game.addAlly({ id: 'asil', kind: 'asil', label: 'Asil', x, y, angle: a + Math.PI });
    this.t = A.duration; this.domeUsed = false;
    for (const e of game.enemies) e.decoy = 0;
    game.particles.emit(x, y, 0, 0, 0.8, 120, '#f0f4ff', 'ring', 0);
    game.particles.burst(x, y, 16, 60, 260, 0.6, 3, '#9fffb0', 'spark');
    G.Audio.play('chime');
    game.toast(this.mode === 'always' ? 'Asil está contigo' : 'Asil responde a tu llamada', '#d8ffe8');
    return true;
  }

  // Se va (fin del tiempo o herida). Aplica el enfriamiento completo salvo en modo siempre presente / guion.
  retire(game, msg, byDamage = false) {
    const a = this.ally;
    if (!a) return;
    a.leave(game, msg);
    this.ally = null;
    this.cd = this.mode === 'normal' ? G.data.asil.cooldown : 0;
    for (const e of game.enemies) if (e.target === a) e.target = null;
    for (const e of game.enemies) e.decoy = 0;
  }

  dismiss(game) { if (this.ally) { this.ally.leave(game, null); this.ally = null; } }

  update(dt, game) {
    const p = game.player, A = G.data.asil;
    if (this.cd > 0) this.cd -= dt;
    if (game.input.pressed(G.Keys.code('asil')) && game.state === 'playing') {
      if (this.canSummon) this.summon(game);
      else if (this.unlocked && this.mode === 'locked') game.toast('Asil no puede ayudarte aquí', '#ff8a6a');
      else if (this.unlocked && this.cd > 0 && !this.present) game.toast(`Asil se recupera: ${Math.ceil(this.cd)} s`, '#9fb3d9');
    }
    // Siempre presente: vuelve sola si hace falta.
    if (this.mode === 'always' && !this.present && p.alive) this.summon(game, true);

    const a = this.ally;
    if (!a) return;
    if (!a.alive) { this.ally = null; if (this.mode === 'normal') this.cd = A.cooldown; return; }   // lo retiró el guion u otro motivo
    if (this.mode === 'normal') {
      this.t -= dt;
      if (this.t <= 0) { this.retire(game, 'Asil se marcha'); return; }
    }
    // Domo protector (una vez por invocación)
    if (!this.domeUsed && p.alive && p.hull < p.hullMax * A.domeAt) {
      this.domeUsed = true;
      p.dome = { hp: A.domeHp, t: A.domeTime };
      game.toast('Asil protege tu nave con un domo', '#9fffb0');
      game.particles.emit(p.x, p.y, 0, 0, 0.6, 80, '#9fffb0', 'ring', 0);
    }
    // Señuelo: un 30 % de los enemigos cercanos la persigue a ella.
    this.decoyT -= dt;
    if (this.decoyT <= 0) {
      this.decoyT = 1.5;
      for (const e of game.enemies) {
        if (!e.alive || e.decoy !== 0 || e.ghost || e.parent || e.owner) continue;
        if (G.vec.dist(e.x, e.y, p.x, p.y) > 1600) continue;
        e.decoy = Math.random() < A.decoyFrac ? 2 : 1;
        if (e.decoy === 2 && !e.target) e.target = a;
      }
    }
  }
};

;

// ---- js/enemies/ai.js ----
// Comportamientos de movimiento. Cada uno ajusta vx, vy, angle (y dispara su arma básica si la tiene).
// La integración de la posición la hace G.Enemy.update; las habilidades especiales, G.EnemyAbilities.
G.AI = {
  // A quién persigue/dispara: el jugador, o un objetivo de misión (G.MissionAlly) si el enemigo lo tiene
  // asignado (e.target) y sigue vivo. Los objetivos tienen x, y, vx, vy, alive y hitRadius como el jugador.
  // Las habilidades especiales (esporas, haces, arpones...) siguen apuntando solo al jugador.
  targetOf(e, game) {
    const t = e.target;
    if (t && t.alive) return t;
    if (t) e.target = null;
    return game.player;
  },

  // Persigue al jugador con giro limitado (Parásito, Bulbo...). Velocidad siempre hacia donde "mira".
  // Los que tienen `osc` (Strains) usan el comportamiento oscilante (ver oscillator).
  chaser(e, dt, game) {
    if (e.osc) return G.AI.oscillator(e, dt, game);
    const d = e.def, p = G.AI.targetOf(e, game), U = G.util;
    let speed = d.speed * e.speedMult, turn = d.turnRate;
    // Bonificación del Marcador para los Strains cercanos al jugador marcado.
    if (d.markable && game.marked && G.vec.dist(e.x, e.y, p.x, p.y) < game.markStrainRadius) {
      speed *= 1 + game.markSpeedBonus;
      turn *= 1 + game.markTurnBonus;
    }
    if (p.alive) {
      const target = Math.atan2(p.y - e.y, p.x - e.x);
      e.heading = U.turnTowards(e.heading, target, turn * U.DEG * dt);
    }
    e.speed = Math.min(speed, e.speed + d.accel * dt);
    e.vx = Math.cos(e.heading) * e.speed;
    e.vy = Math.sin(e.heading) * e.speed;
    e.angle = e.heading;
  },

  // Strain: alterna al azar entre dos comportamientos.
  //  Perseguidor (mode 1): rumbo PERFECTO al jugador a chaseSpeed durante modeT s.
  //  Precipitador (mode 2): rushLeft (2-3) embestidas; cada una apunta al jugador con un error y mantiene rumbo `hold` s
  //  (si no te mueves de forma impredecible te alcanza; si te mueves, pasa de largo). Al acabar vuelve a perseguidor.
  oscillator(e, dt, game) {
    const d = e.def, O = e.osc, p = G.AI.targetOf(e, game), U = G.util;
    let chase = O.chaseSpeed, rush = O.rushSpeed;
    if (d.markable && game.marked && G.vec.dist(e.x, e.y, p.x, p.y) < game.markStrainRadius) {
      chase *= 1 + game.markSpeedBonus; rush *= 1 + game.markSpeedBonus;
    }
    if (e.mode === 0) {   // al azar y desfasados: una horda no se mueve al unísono
      e.mode = Math.random() < 0.5 ? 1 : 2;
      e.modeT = U.rand(O.chaseTime[0], O.chaseTime[1]) * (0.4 + 0.6 * Math.random());
      e.rushLeft = U.randInt(O.rushes[0], O.rushes[1]);
    }
    if (!p.alive) {   // sin objetivo: sigue recto
      e.vx = Math.cos(e.heading) * e.speed; e.vy = Math.sin(e.heading) * e.speed;
      return;
    }
    const bearing = Math.atan2(p.y - e.y, p.x - e.x), dist = G.vec.dist(e.x, e.y, p.x, p.y);
    const accel = d.accel;
    if (e.mode === 1) {
      e.heading = bearing;   // vector perfecto
      e.speed = e.speed > chase ? Math.max(chase, e.speed - O.decel * dt) : Math.min(chase, e.speed + accel * dt);
      e.modeT -= dt;
      if (e.modeT <= 0) { e.mode = 2; e.rushLeft = U.randInt(O.rushes[0], O.rushes[1]); e.rushCd = 0; e.rushT = 0; }
    } else if (e.rushT > 0) {
      e.rushT -= dt;
      e.speed = Math.min(rush, e.speed + accel * 3 * dt);
      if (e.rushT <= 0) {
        e.rushCd = O.cooldown; e.recoverT = O.recoverTime; e.rushLeft--;
        if (e.rushLeft <= 0) { e.mode = 1; e.modeT = U.rand(O.chaseTime[0], O.chaseTime[1]); }
      }
    } else {
      let turn = d.turnRate;
      if (e.recoverT > 0) { e.recoverT -= dt; turn *= O.recoverTurn; }
      e.heading = U.turnTowards(e.heading, bearing, turn * U.DEG * dt);
      e.speed = e.speed > chase ? Math.max(chase, e.speed - O.decel * dt) : Math.min(chase, e.speed + accel * dt);
      if (e.rushCd > 0) e.rushCd -= dt;
      else if (dist < O.range) {
        e.rushT = O.hold;
        e.heading = bearing + (Math.random() < 0.5 ? -1 : 1) * U.rand(O.aimMin, O.aimMax);   // apunta, pero no perfecto
      }
    }
    e.vx = Math.cos(e.heading) * e.speed;
    e.vy = Math.sin(e.heading) * e.speed;
    e.angle = e.heading;
  },

  // Se mantiene a distancia (keepDistance), rodea al jugador y le dispara si tiene arma.
  kiteShooter(e, dt, game) {
    const d = e.def, p = G.AI.targetOf(e, game), U = G.util;
    let dx = p.x - e.x, dy = p.y - e.y;
    const dist = Math.sqrt(dx * dx + dy * dy) || 1;
    dx /= dist; dy /= dist;

    e.orbitT -= dt;
    if (e.orbitT <= 0) {
      e.orbitT = U.rand(2, 4.5);
      if (Math.random() < 0.5) e.orbitDir *= -1;
    }

    let mx = 0, my = 0;
    if (p.alive) {
      const [near, far] = d.keepDistance;
      if (dist > far) { mx = dx; my = dy; }
      else if (dist < near) { mx = -dx; my = -dy; }
      else { mx = -dy * e.orbitDir; my = dx * e.orbitDir; }
    }
    // Persecución con ritmo: si el jugador se aleja (dist > far) acelera hasta C.boost veces; si se aleja demasiado, pierde el ritmo.
    const cm = d.chase && p.alive ? G.AI.chaseMult(d.chase, dist - d.keepDistance[1]) : 1;
    G.AI.steer(e, mx, my, d.speed * e.moveMult * cm, d.accel * Math.max(1, cm), dt);

    if (p.alive) e.angle = U.turnTowards(e.angle, Math.atan2(dy, dx), d.turnRate * U.DEG * dt);
    G.AI.fireWeapon(e, dt, game, dist, p);
  },

  // Multiplicador de velocidad según cuánto se ha alejado el jugador (`over` px más allá de la distancia máxima de combate):
  // 1 hasta over = 0; sube a `boost` en `ramp` px; se mantiene hasta `giveUp`; cae a `slack` en `fade` px (ya no puede alcanzarlo).
  chaseMult(C, over) {
    if (over <= 0) return 1;
    if (over <= C.giveUp) return 1 + (C.boost - 1) * Math.min(1, over / C.ramp);
    return Math.max(C.slack, C.boost - (C.boost - C.slack) * Math.min(1, (over - C.giveUp) / C.fade));
  },

  // Lento o estático (Matriz, dianas): deriva hacia el jugador si está despierto (e.awake) y gira hacia él.
  drifter(e, dt, game) {
    const d = e.def, p = G.AI.targetOf(e, game), U = G.util;
    let mx = 0, my = 0;
    if (e.awake && p.alive && d.speed > 0) {
      const dist = G.vec.dist(e.x, e.y, p.x, p.y) || 1;
      if (dist > 350) { mx = (p.x - e.x) / dist; my = (p.y - e.y) / dist; }
    }
    G.AI.steer(e, mx, my, d.speed * e.moveMult, d.accel, dt);
    if (e.awake && p.alive && d.turnRate > 0) {
      e.angle = U.turnTowards(e.angle, Math.atan2(p.y - e.y, p.x - e.x), d.turnRate * U.DEG * dt);
    }
  },

  // Diana móvil (nivel 3): deambula por puntos al azar dentro de `wander.radius` px de donde apareció, sin atacar.
  wanderer(e, dt, game) {
    const d = e.def, W = d.wander, U = G.util;
    if (!e.wn) e.wn = { hx: e.x, hy: e.y, tx: e.x, ty: e.y };
    const w = e.wn;
    if (G.vec.dist(e.x, e.y, w.tx, w.ty) < W.reach) {
      for (let k = 0; k < 8; k++) {
        const a = Math.random() * Math.PI * 2, r = U.rand(W.radius * 0.4, W.radius);
        w.tx = w.hx + Math.cos(a) * r; w.ty = w.hy + Math.sin(a) * r;
        if (!game.map || game.map.isFree(w.tx, w.ty, e.radius + 6)) break;
      }
    }
    const gd = G.vec.dist(e.x, e.y, w.tx, w.ty) || 1;
    G.AI.steer(e, (w.tx - e.x) / gd, (w.ty - e.y) / gd, d.speed * e.moveMult, d.accel, dt);
  },

  // Apoyo (Égida, Médula): se coloca detrás de un aliado respecto al jugador; huye si el jugador se acerca.
  support(e, dt, game) {
    const d = e.def, p = game.player, U = G.util;
    const toP = G.vec.dist(e.x, e.y, p.x, p.y) || 1;
    let mx = 0, my = 0;
    if (p.alive) {
      if (toP < d.keepDistance[0]) {
        mx = (e.x - p.x) / toP; my = (e.y - p.y) / toP;
      } else {
        // Aliado "protegible" más cercano (no de apoyo)
        let ally = null, best = 700;
        for (const o of game.enemies) {
          if (o === e || !o.alive || o.def.ai === 'support' || o.attached) continue;
          const dd = G.vec.dist(e.x, e.y, o.x, o.y);
          if (dd < best) { best = dd; ally = o; }
        }
        if (ally) {
          const ad = G.vec.dist(ally.x, ally.y, p.x, p.y) || 1;
          const gx = ally.x + ((ally.x - p.x) / ad) * 90, gy = ally.y + ((ally.y - p.y) / ad) * 90;
          const gd = G.vec.dist(e.x, e.y, gx, gy);
          if (gd > 20) { mx = (gx - e.x) / gd; my = (gy - e.y) / gd; }
        } else if (toP > d.keepDistance[1]) {
          mx = (p.x - e.x) / toP; my = (p.y - e.y) / toP;
        }
      }
      e.angle = U.turnTowards(e.angle, Math.atan2(p.y - e.y, p.x - e.x), d.turnRate * U.DEG * dt);
    }
    G.AI.steer(e, mx, my, d.speed * e.moveMult, d.accel, dt);
  },

  // Acechador: se acerca por la espalda, asesta 2 cuchilladas y se retira.
  stalker(e, dt, game) {
    const d = e.def, p = game.player, U = G.util, S = d.strike;
    if (!e.stalk) e.stalk = { state: 'approach', t: 0, hits: 0 };
    const st = e.stalk;
    let mx = 0, my = 0, speed = d.speed;

    if (!p.alive) { G.AI.steer(e, 0, 0, speed, d.accel, dt); return; }
    const toP = G.vec.dist(e.x, e.y, p.x, p.y) || 1;

    if (st.state === 'approach') {
      // Punto a la espalda del jugador (opuesto a hacia donde apunta)
      const gx = p.x - Math.cos(p.angle) * S.behind, gy = p.y - Math.sin(p.angle) * S.behind;
      const gd = G.vec.dist(e.x, e.y, gx, gy) || 1;
      mx = (gx - e.x) / gd; my = (gy - e.y) / gd;
      // Ya está a la espalda (o pegado): se lanza al ataque.
      if (gd < 25 || toP < e.radius + p.hitRadius + 14) { st.state = 'strike'; st.hits = S.hits; st.t = 0.12; }
    } else if (st.state === 'strike') {
      mx = (p.x - e.x) / toP; my = (p.y - e.y) / toP;
      speed = p.maxSpeed * 1.2; // se pega al jugador mientras ataca
      st.t -= dt;
      if (st.t <= 0 && st.hits > 0) {
        if (toP < e.radius + p.hitRadius + 45) {
          p.takeDamage(S.dmg * e.dmgScale, game, false);
          game.particles.burst(p.x, p.y, 8, 80, 260, 0.25, 2, d.color, 'spark');
        }
        e.revealT = 0.6;
        st.hits--; st.t = S.gap;
      }
      if (st.hits <= 0 && st.t <= 0) { st.state = 'retreat'; st.t = S.retreat; }
    } else {
      mx = (e.x - p.x) / toP; my = (e.y - p.y) / toP;
      st.t -= dt;
      if (st.t <= 0) st.state = 'approach';
    }
    G.AI.steer(e, mx, my, speed, d.accel, dt);
    const sp = Math.hypot(e.vx, e.vy);
    if (sp > 10) e.angle = U.turnTowards(e.angle, Math.atan2(e.vy, e.vx), d.turnRate * U.DEG * dt);
  },

  // Parte de un jefe sin comportamiento propio (placas, núcleos): el jefe la maneja (G.Boss).
  inert() {},

  // El cuerpo de un jefe: toda su lógica está en js/bosses/bossbase.js.
  boss(e, dt, game) { G.Boss.update(e, dt, game); },

  // Torreta fija (la mueve su padre, Enemy.parent): solo gira hacia el objetivo y dispara si tiene arma.
  turret(e, dt, game) {
    const d = e.def, p = G.AI.targetOf(e, game), U = G.util;
    if (!p.alive) return;
    e.angle = U.turnTowards(e.angle, Math.atan2(p.y - e.y, p.x - e.x), (d.turnRate || 200) * U.DEG * dt);
    G.AI.fireWeapon(e, dt, game, G.vec.dist(e.x, e.y, p.x, p.y), p);
  },

  // Vant de un legionario: orbita a su dueño (e.owner) y dispara al jugador si está a tiro. Muere con el dueño.
  wingman(e, dt, game) {
    const d = e.def, o = e.owner, p = game.player, U = G.util;
    if (!o || !o.alive) { e.die(game, false); return; }
    e.orbitA = (e.orbitA || 0) + dt * 1.6;
    // Los vants copiados de una nave (d.hunt) rodean al jugador cuando su dueño está cerca, como los del jugador.
    const hunt = d.hunt && p.alive && G.vec.dist(o.x, o.y, p.x, p.y) < 650, c = hunt ? p : o, r = hunt ? d.hunt : 70;
    const gx = c.x + Math.cos(e.orbitA + e.orbitOff) * r, gy = c.y + Math.sin(e.orbitA + e.orbitOff) * r;
    const gd = G.vec.dist(e.x, e.y, gx, gy) || 1;
    G.AI.steer(e, (gx - e.x) / gd, (gy - e.y) / gd, Math.min(d.speed, gd * 4), d.accel, dt);
    if (p.alive) {
      e.angle = U.turnTowards(e.angle, Math.atan2(p.y - e.y, p.x - e.x), d.turnRate * U.DEG * dt);
      G.AI.fireWeapon(e, dt, game, G.vec.dist(e.x, e.y, p.x, p.y), p);
    }
  },

  // Legionario (DISENO 3.4). El Vástago se mueve de lado (kiteShooter), esquiva y lanza Strains; los espejo
  // (e.mirror: Réplica y Heraldo) usan las armas y habilidades de la nave copiada (G.Mirror.update).
  legion(e, dt, game) {
    const d = e.def, L = e.legionCfg || d.legion, p = game.player, U = G.util;
    const lg = e.lg || (e.lg = { dodgeCd: U.rand(1, 2.5), tpCd: 2, boostCd: 3, boostT: 0, shieldCd: 0, shieldT: 0, immuneT: 0, hits: [] });
    for (const k of ['dodgeCd', 'tpCd', 'boostCd', 'boostT', 'shieldCd', 'shieldT', 'immuneT']) if (lg[k] > 0) lg[k] -= dt;
    if (e.mirror) return G.Mirror.update(e, dt, game, lg);

    const dist = p.alive ? G.vec.dist(e.x, e.y, p.x, p.y) : 9999;
    const dx = (p.x - e.x) / (dist || 1), dy = (p.y - e.y) / (dist || 1);
    G.AI.kiteShooter(e, dt, game);

    if (!p.alive) return;
    // Esquiva lateral: un impulso perpendicular a la línea de fuego de vez en cuando.
    if (L.dodge && lg.dodgeCd <= 0 && dist < 700) {
      const side = Math.random() < 0.5 ? -1 : 1;
      e.vx += -dy * side * 320; e.vy += dx * side * 320;
      const every = L.dodgeEvery || [2, 3.5];
      lg.dodgeCd = U.rand(every[0], every[1]);
      game.particles.burst(e.x, e.y, 6, 40, 160, 0.25, 2, d.color, 'spark');
    }
    // Strains como misiles.
    if (L.strains) {
      if (lg.strainCd === undefined) lg.strainCd = L.strains.first;
      lg.strainCd -= dt;
      if (lg.strainCd <= 0 && dist < L.strains.range) {
        lg.strainCd = L.strains.interval;
        G.AI.launchStrains(e, game, L.strains);
      }
    }
  },

  // Lanza Strains desde los costados en plena embestida (modo precipitador, con error de puntería).
  launchStrains(e, game, S) {
    const p = game.player, U = G.util;
    let alive = game.enemies.filter((k) => k.alive && k.owner === e && k.defId === 'strain').length;
    for (let i = 0; i < S.count && alive < S.max; i++, alive++) {
      const side = i % 2 ? 1 : -1, a = e.angle + side * Math.PI / 2;
      const k = game.spawnEnemy('strain', e.x + Math.cos(a) * (e.radius + 12), e.y + Math.sin(a) * (e.radius + 12));
      const O = k.osc;
      k.owner = e; k.credits = 0;
      k.mode = 2; k.rushLeft = O.rushes[1]; k.rushT = O.hold;
      k.speed = O.rushSpeed * 0.7;
      k.angle = k.heading = Math.atan2(p.y - k.y, p.x - k.x) + side * U.rand(O.aimMin, O.aimMax);
      game.particles.emit(k.x, k.y, 0, 0, 0.15, 10, k.def.color, 'flash', 0);
    }
  },

  // Entrada de daño de un legionario. Con escudo activable (copiado de la nave): más de 30 de daño en menos de 1 s lo
  // enciende (inmune mientras dura y empuja al jugador). Devuelve el daño que pasa.
  legionHit(e, amount, game) {
    const L = e.legionCfg || e.def.legion, lg = e.lg;
    if (!lg) return amount;
    if (lg.shieldT > 0 || lg.immuneT > 0) return 0;
    if (e.mirror && Math.random() < e.mirror.ship.deflectChance) return 0;   // copia la pasiva del Vórtice
    if (L.shield) {
      const now = game.time, A = G.data.abilities.activeShield;
      lg.hits.push({ t: now, a: amount });
      while (lg.hits.length && lg.hits[0].t < now - 1) lg.hits.shift();
      if (lg.shieldCd <= 0 && lg.hits.reduce((s, h) => s + h.a, 0) > 30) {
        lg.shieldT = A.duration; lg.shieldCd = A.cooldown * e.mirror.ship.cdMult; lg.hits.length = 0;
        const p = game.player, dist = G.vec.dist(e.x, e.y, p.x, p.y) || 1;
        if (dist < A.pushRadius) { p.vx += (p.x - e.x) / dist * 300; p.vy += (p.y - e.y) / dist * 300; }
        game.particles.emit(e.x, e.y, 0, 0, 0.4, e.radius * 3, '#a0e6ff', 'ring', 0);
      }
    }
    return amount;
  },

  // Acerca la velocidad a (dirX,dirY)*speed con aceleración limitada.
  steer(e, dirX, dirY, speed, accel, dt) {
    let dvx = dirX * speed - e.vx, dvy = dirY * speed - e.vy;
    const lim = accel * dt, dl = Math.sqrt(dvx * dvx + dvy * dvy);
    if (dl > lim) { dvx *= lim / dl; dvy *= lim / dl; }
    e.vx += dvx; e.vy += dvy;
  },

  // Arma básica (con ráfagas opcionales).
  fireWeapon(e, dt, game, dist, target) {
    const w = e.def.weapon, p = target || game.player, U = G.util;
    if (!w || !p.alive) return;
    if (e.burstLeft > 0) {
      e.burstT -= dt;
      if (e.burstT <= 0) { G.AI.shoot(e, game, w); e.burstLeft--; e.burstT = w.burstGap; }
      return;
    }
    e.fireCd -= dt;
    if (e.fireCd <= 0 && dist < w.range && e.moveMult > 0.5) {
      if (w.burst) { e.burstLeft = w.burst; e.burstT = 0; }
      else G.AI.shoot(e, game, w);
      e.fireCd = w.interval * U.rand(0.85, 1.15) * e.waitMult;
      e.waitMult = 1;
    }
  },

  // Dirección a la que apuntar para interceptar al objetivo con un proyectil de velocidad `speed` (fracción `lead` de la predicción).
  leadAngle(e, t, speed, lead) {
    const rx = t.x - e.x, ry = t.y - e.y, vx = (t.vx || 0) * lead, vy = (t.vy || 0) * lead;
    const A = vx * vx + vy * vy - speed * speed, B = 2 * (rx * vx + ry * vy), C = rx * rx + ry * ry;
    let T = 0;
    if (Math.abs(A) < 1e-6) T = B !== 0 ? -C / B : 0;
    else {
      const D = B * B - 4 * A * C;
      if (D >= 0) { const s = Math.sqrt(D), t1 = (-B - s) / (2 * A), t2 = (-B + s) / (2 * A); T = Math.min(t1 > 0 ? t1 : Infinity, t2 > 0 ? t2 : Infinity); }
    }
    if (!isFinite(T) || T < 0) T = 0;
    return Math.atan2(ry + vy * T, rx + vx * T);
  },

  shoot(e, game, w) {
    const U = G.util;
    G.Audio.at('enemyShot', e.x, e.y, 0.06);
    // Patrón de disparos (Cardo): velocidad, daño, puntería adelantada y espera hasta el siguiente.
    let speed = w.projSpeed, dmg = w.dmg, spread = w.spread, aim = e.angle;
    if (w.pattern) {
      const st = w.pattern[e.shotI % w.pattern.length]; e.shotI++;
      speed *= st.speedMult || 1; dmg *= st.dmgMult || 1; spread *= st.spreadMult === undefined ? 1 : st.spreadMult;
      e.waitMult = st.wait || 1;
      if (st.lead) aim = G.AI.leadAngle(e, G.AI.targetOf(e, game), speed, st.lead);
    }
    const a = aim + U.rand(-spread, spread) * U.DEG;
    const x = e.x + Math.cos(e.angle) * (e.radius + 4), y = e.y + Math.sin(e.angle) * (e.radius + 4);
    if (w.twin) {   // dos cañones paralelos (naves espejo)
      for (const side of [-1, 1]) {
        const ox = x - Math.sin(e.angle) * 6 * side, oy = y + Math.cos(e.angle) * 6 * side;
        game.projectiles.spawn(ox, oy, a, speed, dmg * e.dmgScale, w.range, w.radius, w.color, G.TEAM_ENEMY);
      }
    } else {
      game.projectiles.spawn(x, y, a, speed, dmg * e.dmgScale, w.range, w.radius, w.color, G.TEAM_ENEMY);
    }
    game.particles.emit(x, y, 0, 0, 0.1, 8, w.color, 'flash', 0);
  },
};

;

// ---- js/enemies/abilities.js ----
// Habilidades especiales de los enemigos. Cada una: update(e, dt, game) y opcionalmente draw(ctx, e, game).
// Se ejecutan después del movimiento (G.AI). El estado se guarda en el propio enemigo (e.ab).

// Ángulos para una salva de `count` disparos: el primero directo al jugador, el segundo con anticipación
// (hacia donde estará si sigue igual) y el resto repartidos entre ambos. Así la salva alcanza tanto
// al que se queda quieto como al que huye en línea recta.
G.salvoAngles = function (e, p, speed, count) {
  const direct = Math.atan2(p.y - e.y, p.x - e.x);
  const t = G.vec.dist(e.x, e.y, p.x, p.y) / speed;
  const lead = Math.atan2(p.y + p.vy * t - e.y, p.x + p.vx * t - e.x);
  const out = [];
  for (let i = 0; i < count; i++) {
    const k = count === 1 ? 0 : i / (count - 1);
    out.push(direct + G.util.angleDiff(direct, lead) * k);
  }
  return out;
};

G.EnemyAbilities = {
  // Cardo: cada 6 s, 2 esporas lentas que ralentizan un 40 % durante 3 s.
  sporeVolley: {
    update(e, dt, game) {
      const S = e.def.spore, p = game.player, U = G.util;
      if (e.ab.t === undefined) e.ab.t = S.interval * U.rand(0.4, 1);
      e.ab.t -= dt;
      if (e.ab.t > 0 || !p.alive || G.vec.dist(e.x, e.y, p.x, p.y) > e.def.weapon.range) return;
      e.ab.t = S.interval;
      for (const a of G.salvoAngles(e, p, S.speed, S.count)) {
        const b = game.projectiles.spawn(e.x, e.y, a, S.speed, S.dmg * e.dmgScale, 800, S.radius, S.color, G.TEAM_ENEMY);
        b.effect = { status: 'slow', mult: S.slowMult, duration: S.slowDuration };
        b.style = 'spore';
      }
    },
  },

  // Hidra: cada 9 s carga 0,6 s y lanza 2 pulsos disruptores (inhabilitan 5 s).
  disruptPulse: {
    update(e, dt, game) {
      const P = e.def.pulse, p = game.player, U = G.util;
      if (e.ab.t === undefined) { e.ab.t = P.interval * U.rand(0.4, 0.9); e.ab.charge = 0; }
      if (e.ab.charge > 0) {
        e.ab.charge -= dt;
        e.moveMult = 0.3;
        if (e.ab.charge <= 0) {
          e.moveMult = 1;
          if (!p.alive) return;
          for (const a of G.salvoAngles(e, p, P.speed, P.count)) {
            const b = game.projectiles.spawn(e.x, e.y, a, P.speed, 0, 900, P.radius, P.color, G.TEAM_ENEMY);
            b.effect = { status: 'disable', duration: P.duration };
            b.style = 'pulse';
          }
        }
        return;
      }
      e.ab.t -= dt;
      if (e.ab.t <= 0 && p.alive && G.vec.dist(e.x, e.y, p.x, p.y) < e.def.weapon.range) {
        e.ab.t = P.interval;
        e.ab.charge = P.charge;
      }
    },
    draw(ctx, e) {
      if (!(e.ab.charge > 0)) return;
      const k = 1 - e.ab.charge / e.def.pulse.charge;
      ctx.fillStyle = `rgba(154,184,255,${0.2 + 0.5 * k})`;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.radius * (0.6 + k), 0, Math.PI * 2); ctx.fill();
    },
  },

  // Vórtice: cada 14 s crea un área de 240 px (7 s) alrededor del jugador. Ver G.Hazards (vortex).
  vortex: {
    update(e, dt, game) {
      const V = e.def.vortex, p = game.player, U = G.util;
      if (e.ab.t === undefined) e.ab.t = V.firstDelay;
      e.ab.t -= dt;
      if (e.ab.t > 0 || !p.alive || G.vec.dist(e.x, e.y, p.x, p.y) > V.range) return;
      e.ab.t = V.interval;
      const a = Math.random() * Math.PI * 2, off = U.rand(0, 60);
      game.hazards.add({ type: 'vortex', x: p.x + Math.cos(a) * off, y: p.y + Math.sin(a) * off, r: V.radius,
        warn: V.warn, t: V.duration, owner: e });
    },
  },

  // Lumen: haz continuo con apuntado imperfecto.
  beam: {
    update(e, dt, game) {
      const B = e.def.beam, U = G.util;
      const p = G.AI.targetOf(e, game), isP = p === game.player;   // el haz sigue a su objetivo (el jugador o un acompañante)
      const ab = e.ab;
      if (!ab.state) { ab.state = 'off'; ab.t = U.rand(1, 3); }
      ab.t -= dt;
      e.moveMult = ab.state === 'off' ? 1 : 0.2;

      if (ab.state === 'off') {
        if (ab.t <= 0 && p.alive && G.vec.dist(e.x, e.y, p.x, p.y) < B.length * 0.9) {
          const old = isP ? game.playerPosAgo(B.delay) : p;
          ab.state = 'warm'; ab.t = B.warm;
          ab.angle = Math.atan2(old.y - e.y, old.x - e.x);
        }
        return;
      }
      // Gira hacia la posición del jugador de hace B.delay segundos, a velocidad limitada.
      const old = isP ? game.playerPosAgo(B.delay) : p;
      ab.angle = U.turnTowards(ab.angle, Math.atan2(old.y - e.y, old.x - e.x), B.turnRate * U.DEG * dt);
      const ex = e.x + Math.cos(ab.angle) * B.length, ey = e.y + Math.sin(ab.angle) * B.length;
      const f = game.map ? game.map.raycast(e.x, e.y, ex, ey) : 1;
      ab.endX = e.x + (ex - e.x) * f; ab.endY = e.y + (ey - e.y) * f;

      if (ab.state === 'warm') {
        if (ab.t <= 0) { ab.state = 'on'; ab.t = B.on; }
      } else {
        if (p.alive && U.segCircle(e.x, e.y, ab.endX, ab.endY, p.x, p.y, (p.hitRadius || p.radius) + B.width / 2)) {
          if (isP) p.takeDamage(B.dps * e.dmgScale * dt, game, false, true); else p.takeDamage(B.dps * e.dmgScale * dt, game);
          if (Math.random() < 0.4) game.particles.emit(p.x, p.y, U.rand(-80, 80), U.rand(-80, 80), 0.2, 2, B.color, 'dot', 2);
        }
        if (ab.t <= 0) { ab.state = 'off'; ab.t = B.off; }
      }
    },
    draw(ctx, e) {
      const ab = e.ab, B = e.def.beam;
      if (ab.state !== 'warm' && ab.state !== 'on') return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      if (ab.state === 'warm') {
        ctx.strokeStyle = 'rgba(255,63,208,0.35)';
        ctx.lineWidth = 1;
        ctx.setLineDash([8, 8]);
        ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(ab.endX, ab.endY); ctx.stroke();
      } else {
        ctx.strokeStyle = B.color;
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = B.width * 2.2;
        ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(ab.endX, ab.endY); ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#ffd6f4';
        ctx.lineWidth = B.width * 0.5;
        ctx.stroke();
      }
      ctx.restore();
    },
  },

  // Marcador: mientras marca al jugador, los Strains cercanos se vuelven más rápidos y precisos.
  marker: {
    update(e, dt, game) {
      const M = e.def.marker, p = game.player, U = G.util, ab = e.ab;
      if (ab.t === undefined) { ab.t = U.rand(0.5, 1.5); ab.cycleOn = false; }
      ab.t -= dt;
      if (ab.t <= 0) { ab.cycleOn = !ab.cycleOn; ab.t = ab.cycleOn ? M.on : M.off; }
      const inRange = p.alive && G.vec.dist(e.x, e.y, p.x, p.y) < M.range;
      const los = inRange && (!game.map || game.map.raycast(e.x, e.y, p.x, p.y) >= 1);
      e.markOn = ab.cycleOn && los;
    },
    draw(ctx, e, game) {
      if (!e.markOn) return;
      const p = game.player;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,64,64,0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      ctx.fillStyle = 'rgba(255,64,64,0.8)';
      ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    },
  },

  // Arpón: rayo guía 2,5 s (amarillo -> rojo) y disparo que daña y atrae.
  harpoon: {
    update(e, dt, game) {
      const H = e.def.harpoon, p = game.player, ab = e.ab;
      if (!ab.state) { ab.state = 'idle'; ab.t = H.firstDelay; }
      const dist = G.vec.dist(e.x, e.y, p.x, p.y);
      const los = p.alive && dist < H.range && (!game.map || game.map.raycast(e.x, e.y, p.x, p.y) >= 1);

      if (ab.state === 'idle') {
        ab.t -= dt;
        if (ab.t <= 0 && los) { ab.state = 'charge'; ab.t = H.charge; ab.start = game.time; }
        return;
      }
      // Cargando: cancelan perder la línea de visión o un teletransporte del jugador.
      e.moveMult = 0.15;
      if (!los || p.lastTeleportTime > ab.start) {
        ab.state = 'idle'; ab.t = 1.5; e.moveMult = 1;
        return;
      }
      ab.t -= dt;
      if (ab.t <= 0) {
        const a = Math.atan2(p.y - e.y, p.x - e.x);
        const b = game.projectiles.spawn(e.x, e.y, a, H.speed, H.dmg * e.dmgScale, H.range * 1.2, H.radius, H.color, G.TEAM_ENEMY, 30);
        b.effect = { status: 'pull', duration: H.pullDuration, speed: H.pullSpeed, owner: e };
        ab.state = 'idle'; ab.t = H.cooldown; e.moveMult = 1;
      }
    },
    draw(ctx, e, game) {
      const ab = e.ab;
      if (ab.state !== 'charge') return;
      const k = 1 - ab.t / e.def.harpoon.charge; // 0 -> 1
      // amarillo (255,230,60) -> naranja -> rojo (255,40,30)
      const g = Math.round(230 - 190 * k), b = Math.round(60 - 30 * k);
      const p = game.player;
      ctx.save();
      ctx.strokeStyle = `rgba(255,${g},${b},${0.35 + 0.55 * k})`;
      ctx.lineWidth = 1 + 2.5 * k;
      ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      ctx.restore();
    },
  },

  // Sembrador: deja una mina cada 3 s (máx. 12 activas por Sembrador).
  mines: {
    update(e, dt, game) {
      const M = e.def.mines, U = G.util;
      if (e.ab.t === undefined) e.ab.t = U.rand(1, M.interval);
      e.ab.t -= dt;
      if (e.ab.t > 0) return;
      e.ab.t = M.interval;
      if (game.mines.countOwned(e) >= M.max) return;
      game.mines.spawn(e.x - Math.cos(e.angle) * (e.radius + 6), e.y - Math.sin(e.angle) * (e.radius + 6), null, e);
    },
  },

  // Égida y Médula: los efectos de aura se calculan en Game.applyAuras(); aquí solo se dibujan los enlaces.
  shieldAura: {
    update() {},
    draw(ctx, e) {
      if (!e.links || !e.links.length) return;
      ctx.save();
      ctx.strokeStyle = 'rgba(111,183,255,0.45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      for (const o of e.links) { ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(o.x, o.y); ctx.stroke(); }
      ctx.restore();
    },
  },
  healAura: {
    update() {},
    draw(ctx, e) {
      if (!e.links || !e.links.length) return;
      ctx.save();
      ctx.strokeStyle = 'rgba(125,255,154,0.5)';
      ctx.lineWidth = 2;
      for (const o of e.links) { ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(o.x, o.y); ctx.stroke(); }
      ctx.restore();
    },
  },

  // Nodriza (DISENO 3.3): abre sus aberturas y suelta crías mientras tenga menos de `max` vivas. Con las aberturas
  // abiertas recibe ×openDmg de daño (Enemy.takeDamage). Forma simple: { type, count, interval, max, open, openDmg }.
  // Con varios tipos: { groups: [{ type (o lista de tipos), count, interval, max?, delay? }], max, open, openDmg },
  // donde `max` es el tope total de crías vivas y el de cada grupo es opcional.
  spawner: {
    update(e, dt, game) {
      const S = e.def.spawner, ab = e.ab, U = G.util, groups = S.groups || [S];
      // (Mientras duerme, Enemy.update no llega hasta aquí: despierta al acercarse el jugador o al recibir daño.)
      if (!ab.kids) {
        ab.kids = []; ab.n = 0; ab.openT = 0;
        ab.timers = groups.map((g) => 1.5 + (g.delay || 0));
        game.toast(`¡${e.def.name} despierta!`, e.def.color);
      }
      if (ab.openT > 0) ab.openT -= dt;
      ab.kids = ab.kids.filter((k) => k.alive);
      groups.forEach((g, i) => {
        ab.timers[i] -= dt;
        if (ab.timers[i] > 0) return;
        ab.timers[i] = g.interval;
        const inGroup = ab.kids.filter((k) => k.kidGroup === i).length;
        const n = Math.min(g.count, (S.max !== undefined ? S.max : 1e9) - ab.kids.length, (g.max !== undefined ? g.max : 1e9) - inGroup);
        if (n <= 0) return;
        ab.openT = S.open;
        const type = Array.isArray(g.type) ? g.type[Math.floor(Math.random() * g.type.length)] : g.type;
        for (let j = 0; j < n; j++) {
          const side = ab.n++ % 2 ? 1 : -1, a = e.angle + side * Math.PI / 2;
          const k = game.spawnEnemy(type, e.x + Math.cos(a) * (e.radius + 12) + U.rand(-6, 6), e.y + Math.sin(a) * (e.radius + 12) + U.rand(-6, 6));
          k.heading = k.angle = a;
          k.speed = 150;
          k.kidGroup = i;
          if (e.target) k.target = e.target;   // las crías atacan lo mismo que la nodriza (p. ej. la base)
          if (e.tag) k.tag = e.tag + 'Cria';
          ab.kids.push(k);
        }
        game.particles.emit(e.x, e.y, 0, 0, 0.4, e.radius * 1.6, e.def.color, 'ring', 0);
      });
    },
    draw(ctx, e) {
      if (!(e.ab.openT > 0)) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255,120,255,${0.35 * Math.min(1, e.ab.openT * 2)})`;
      for (const side of [-1, 1]) {
        const a = e.angle + side * Math.PI / 2;
        ctx.beginPath(); ctx.arc(e.x + Math.cos(a) * e.radius * 0.8, e.y + Math.sin(a) * e.radius * 0.8, 14, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    },
  },

  // Matriz Focal: haz que da una vuelta completa cada `period` s (continuo, con aviso de 1 s al despertar).
  // Se corta con los asteroides como el haz del Lumen.
  sweepBeam: {
    update(e, dt, game) {
      const B = e.def.sweep, p = game.player, ab = e.ab, U = G.util;
      if (ab.angle === undefined) { ab.angle = Math.random() * Math.PI * 2; ab.warm = 1; }
      if (ab.warm > 0) ab.warm -= dt;
      ab.angle += (Math.PI * 2 / B.period) * dt;
      const ex = e.x + Math.cos(ab.angle) * B.length, ey = e.y + Math.sin(ab.angle) * B.length;
      const f = game.map ? game.map.raycast(e.x, e.y, ex, ey) : 1;
      ab.endX = e.x + (ex - e.x) * f; ab.endY = e.y + (ey - e.y) * f;
      if (ab.warm > 0) return;
      if (p.alive && U.segCircle(e.x, e.y, ab.endX, ab.endY, p.x, p.y, (p.hitRadius || p.radius) + B.width / 2)) {
        p.takeDamage(B.dps * e.dmgScale * dt, game, false, true);
        if (Math.random() < 0.4) game.particles.emit(p.x, p.y, U.rand(-80, 80), U.rand(-80, 80), 0.2, 2, B.color, 'dot', 2);
      }
    },
    draw(ctx, e) {
      const ab = e.ab, B = e.def.sweep;
      if (ab.endX === undefined) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      if (ab.warm > 0) {
        ctx.strokeStyle = 'rgba(255,200,80,0.35)'; ctx.lineWidth = 1; ctx.setLineDash([8, 8]);
        ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(ab.endX, ab.endY); ctx.stroke();
      } else {
        ctx.strokeStyle = B.color; ctx.globalAlpha = 0.35; ctx.lineWidth = B.width * 2.2;
        ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(ab.endX, ab.endY); ctx.stroke();
        ctx.globalAlpha = 1; ctx.strokeStyle = '#fff1c4'; ctx.lineWidth = B.width * 0.5; ctx.stroke();
      }
      ctx.restore();
    },
  },

  // Bulbo: al llegar junto al jugador se detiene, parpadea 1 s y explota (ver también Enemy.die).
  fuse: {
    update(e, dt, game) {
      const F = e.def.fuse, p = game.player;
      if (p.alive && G.vec.dist(e.x, e.y, p.x, p.y) < F.trigger + e.radius) e.die(game, false);
    },
  },
};

;

// ---- js/enemies/shapes.js ----
// Formas vectoriales de los enemigos (provisionales hasta tener sprites). Dibujan mirando hacia +x.
// Firma: (ctx, enemy, color, time). `color` ya viene en blanco si el enemigo acaba de recibir daño.
G.EnemyShapes = {
  strain(ctx, e, col) {
    const r = e.radius;
    ctx.fillStyle = col;
    ctx.strokeStyle = '#ffd6f6';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(r * 1.4, 0); ctx.lineTo(-r * 0.7, -r * 0.8); ctx.lineTo(-r * 0.2, 0); ctx.lineTo(-r * 0.7, r * 0.8);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff0fb';
    ctx.beginPath(); ctx.arc(r * 0.35, 0, r * 0.22, 0, Math.PI * 2); ctx.fill();
  },

  espina(ctx, e, col) {
    const r = e.radius;
    G.EnemyShapes._star(ctx, 7, r * 1.35, r * 0.8, col);
    ctx.fillStyle = '#5a2a10';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.65, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = col === '#ffffff' ? '#ffffff' : '#ffe0a0';
    ctx.beginPath(); ctx.arc(r * 0.3, 0, r * 0.28, 0, Math.PI * 2); ctx.fill();
  },

  cardo(ctx, e, col, t) {
    const r = e.radius;
    ctx.save(); ctx.rotate(t * 0.8);
    G.EnemyShapes._star(ctx, 10, r * 1.3, r * 0.85, col);
    ctx.restore();
    ctx.fillStyle = '#21451a';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d4ff4a';
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.35, Math.sin(a) * r * 0.35, r * 0.15, 0, Math.PI * 2); ctx.fill();
    }
  },

  hidra(ctx, e, col) {
    const r = e.radius;
    ctx.fillStyle = col;
    ctx.strokeStyle = '#ffd0de';
    ctx.lineWidth = 1.5;
    // Cuerpo
    ctx.beginPath(); ctx.ellipse(-r * 0.2, 0, r * 0.9, r * 0.75, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Tres "cabezas"
    for (const a of [-0.6, 0, 0.6]) {
      ctx.save(); ctx.rotate(a);
      ctx.beginPath(); ctx.moveTo(r * 0.4, -r * 0.18); ctx.lineTo(r * 1.25, 0); ctx.lineTo(r * 0.4, r * 0.18);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff0f4';
      ctx.beginPath(); ctx.arc(r * 1.05, 0, r * 0.08, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = col;
      ctx.restore();
    }
    ctx.fillStyle = '#4a1022';
    ctx.beginPath(); ctx.arc(-r * 0.25, 0, r * 0.35, 0, Math.PI * 2); ctx.fill();
  },

  vortice(ctx, e, col, t) {
    const r = e.radius;
    ctx.save(); ctx.rotate(t * 2.5);
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) {
      ctx.rotate((Math.PI * 2) / 3);
      ctx.beginPath(); ctx.arc(r * 0.35, 0, r * 0.7, -1.2, 1.2); ctx.stroke();
    }
    ctx.restore();
    ctx.fillStyle = '#2a1648';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2); ctx.fill();
  },

  lumen(ctx, e, col) {
    const r = e.radius;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(r * 1.2, 0); ctx.lineTo(0, -r); ctx.lineTo(-r * 0.9, 0); ctx.lineTo(0, r);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3a0a30';
    ctx.beginPath(); ctx.ellipse(r * 0.2, 0, r * 0.6, r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = col === '#ffffff' ? '#ffffff' : '#ffd6f4';
    ctx.beginPath(); ctx.arc(r * 0.45, 0, r * 0.25, 0, Math.PI * 2); ctx.fill();
  },

  marcador(ctx, e, col) {
    const r = e.radius;
    ctx.fillStyle = col;
    ctx.strokeStyle = '#ffd0d0';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.rect(-r * 0.7, -r * 0.7, r * 1.4, r * 1.4); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#300808';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = e.markOn ? '#ff2020' : '#ff9090';
    ctx.beginPath(); ctx.arc(r * 0.2, 0, r * 0.25, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(r * 0.4, -1, r * 0.9, 2);
  },

  arpon(ctx, e, col) {
    const r = e.radius;
    ctx.fillStyle = col;
    ctx.strokeStyle = '#ffd8c8';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(r * 1.4, 0); ctx.lineTo(r * 0.5, -r * 0.35); ctx.lineTo(-r * 0.9, -r * 0.7);
    ctx.lineTo(-r * 0.6, 0); ctx.lineTo(-r * 0.9, r * 0.7); ctx.lineTo(r * 0.5, r * 0.35);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#401408';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2); ctx.fill();
    const charging = e.ab.state === 'charge';
    ctx.fillStyle = charging ? '#ff3020' : '#ffb090';
    ctx.beginPath(); ctx.arc(r * 0.9, 0, r * (charging ? 0.22 : 0.14), 0, Math.PI * 2); ctx.fill();
  },

  sembrador(ctx, e, col) {
    const r = e.radius;
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.1, r * 0.75, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a3010';
    for (const y of [-0.35, 0.35]) {
      ctx.beginPath(); ctx.arc(-r * 0.3, y * r, r * 0.25, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#fff4c0';
    ctx.beginPath(); ctx.arc(r * 0.55, 0, r * 0.18, 0, Math.PI * 2); ctx.fill();
  },

  parasito(ctx, e, col) {
    const r = e.radius;
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.1, r * 0.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = col;
    ctx.lineWidth = 1;
    for (const s of [-1, 1]) {
      for (const k of [-0.4, 0.2]) {
        ctx.beginPath(); ctx.moveTo(k * r, s * r * 0.6); ctx.lineTo(k * r - r * 0.3, s * r * 1.4); ctx.stroke();
      }
    }
    ctx.fillStyle = '#203000';
    ctx.beginPath(); ctx.arc(r * 0.6, 0, r * 0.3, 0, Math.PI * 2); ctx.fill();
  },

  egida(ctx, e, col) {
    const r = e.radius;
    ctx.fillStyle = col;
    ctx.strokeStyle = '#e0efff';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const px = Math.cos(a) * r, py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.55, -1, 1); ctx.stroke();
  },

  medula(ctx, e, col, t) {
    const r = e.radius;
    ctx.fillStyle = col;
    const k = 1 + 0.08 * Math.sin(t * 5);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.75 * k, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-r * 0.15, -r * 0.5, r * 0.3, r);
    ctx.fillRect(-r * 0.5, -r * 0.15, r, r * 0.3);
    ctx.strokeStyle = col;
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r * 0.7, Math.sin(a) * r * 0.7); ctx.lineTo(Math.cos(a) * r * 1.2, Math.sin(a) * r * 1.2); ctx.stroke();
    }
  },

  acechador(ctx, e, col) {
    const r = e.radius;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(r * 1.4, 0); ctx.lineTo(-r * 0.2, -r * 0.5); ctx.lineTo(-r, -r * 1.2); ctx.lineTo(-r * 0.6, 0);
    ctx.lineTo(-r, r * 1.2); ctx.lineTo(-r * 0.2, r * 0.5);
    ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-r * 0.2, -r * 0.5); ctx.lineTo(r * 0.9, -r * 0.9); ctx.moveTo(-r * 0.2, r * 0.5); ctx.lineTo(r * 0.9, r * 0.9); ctx.stroke();
  },

  bulbo(ctx, e, col, t) {
    const r = e.radius;
    const k = 1 + 0.06 * Math.sin(t * 4 + e.x);
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(0, 0, r * k, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(120,70,0,0.6)';
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, r * 0.2, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#fff2b0';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.25, 0, Math.PI * 2); ctx.fill();
  },

  // Nodriza: cuerpo ovalado con placas y 2 aberturas laterales (brillan al generar).
  matriz(ctx, e, col, t) {
    const r = e.radius, open = e.ab && e.ab.openT > 0;
    ctx.fillStyle = '#2a1036';
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.25, r, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = col;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      ctx.globalAlpha = 0.55;
      ctx.beginPath(); ctx.ellipse(Math.cos(a) * r * 0.75, Math.sin(a) * r * 0.6, r * 0.28, r * 0.16, a, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = open ? '#ffd0ff' : '#5a2070';
    for (const s of [-1, 1]) { ctx.beginPath(); ctx.ellipse(0, s * r * 0.8, r * 0.3, r * 0.14, 0, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = e.awake === false ? '#4a3050' : '#ff9cff';
    ctx.beginPath(); ctx.arc(r * 0.55, 0, r * (0.16 + 0.03 * Math.sin(t * 4)), 0, Math.PI * 2); ctx.fill();
  },

  // Torreta de una nodriza: base circular y cañón hacia delante.
  torreta(ctx, e, col) {
    const r = e.radius;
    ctx.fillStyle = '#2b1d12'; ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = col;
    ctx.fillRect(0, -r * 0.2, r * 1.5, r * 0.4);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.35, 0, Math.PI * 2); ctx.fill();
  },

  // Legionario: caza humano visto en un espejo oscuro (alas en flecha y dos cañones).
  legionario(ctx, e, col) {
    const r = e.radius;
    ctx.fillStyle = '#2a1520'; ctx.strokeStyle = col; ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(r * 1.5, 0); ctx.lineTo(-r * 0.2, -r * 0.55); ctx.lineTo(-r * 1.1, -r * 1.15); ctx.lineTo(-r * 0.7, 0);
    ctx.lineTo(-r * 1.1, r * 1.15); ctx.lineTo(-r * 0.2, r * 0.55); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = col;
    for (const s of [-1, 1]) ctx.fillRect(r * 0.2, s * r * 0.42 - 1.5, r * 1.1, 3);
    ctx.beginPath(); ctx.arc(-r * 0.1, 0, r * 0.22, 0, Math.PI * 2); ctx.fill();
  },

  // Vant hostil de un legionario.
  dron(ctx, e, col) {
    const r = e.radius;
    ctx.fillStyle = '#2a1520'; ctx.strokeStyle = col; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(r * 1.4, 0); ctx.lineTo(-r, -r * 0.9); ctx.lineTo(-r * 0.5, 0); ctx.lineTo(-r, r * 0.9); ctx.closePath();
    ctx.fill(); ctx.stroke();
  },

  // Diana del campo de tiro.
  diana(ctx, e, col) {
    const r = e.radius;
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    for (const k of [1, 0.62, 0.25]) { ctx.beginPath(); ctx.arc(0, 0, r * k, 0, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.12, 0, Math.PI * 2); ctx.fill();
  },

  blob(ctx, e, col) {
    ctx.fillStyle = col;
    ctx.beginPath(); ctx.arc(0, 0, e.radius, 0, Math.PI * 2); ctx.fill();
  },

  _star(ctx, n, ro, ri, col) {
    ctx.fillStyle = col;
    ctx.beginPath();
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * Math.PI * 2;
      const rr = i % 2 === 0 ? ro : ri;
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr); else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fill();
  },
};

;

// ---- js/enemies/base.js ----
// Enemigo genérico, definido por datos (G.data.enemies), una IA (G.AI) y una habilidad opcional (G.EnemyAbilities).
G.Enemy = class {
  constructor(defId, x, y, scale = 1, hpMult = 1) {
    this.setDef(defId);
    this.scale = scale;
    this.dmgScale = scale;
    this.maxHp = this.def.hp * scale * hpMult;
    this.hp = this.maxHp;
    this.credits = this.def.credits;

    this.x = this.prevX = x;
    this.y = this.prevY = y;
    this.vx = 0; this.vy = 0;
    this.angle = 0;
    this.heading = 0;   // dirección de movimiento (IA chaser)
    this.speed = 0;
    this.alive = true;
    this.flash = 0;
    this.transformed = false;
    this.scanT = 0;     // > 0: marcado por el escaneo (visible en minimapa)
    this.moveMult = 1;  // las habilidades lo bajan mientras cargan/disparan
    this.ab = {};       // estado de la habilidad especial
    this.ab2 = {};      // estado de la segunda habilidad (def.ability2: nodrizas con haz o minas además de las crías)
    this.parent = null; // enemigo al que va pegado (torretas y Égida de las nodrizas); muere con él
    this.shieldHp = 0;  // escudo pasivo (legionarios espejo); se regenera tras unos segundos sin daño
    this.shieldMax = 0; this.shieldDelay = 0;
    this.shieldRegen = 0; // escudo/s (0 = 12 % del máximo)
    this.resist = 0;    // resistencia del casco (legionarios espejo)
    this.mirror = null; // copia de la nave del jugador (G.Mirror)
    this.shells = null; // caparazón que rodea a un núcleo de jefe
    // Campos que otros módulos rellenan después: declararlos aquí mantiene todos los enemigos con la misma forma
    // (si no, el motor los trata como objetos distintos y el acceso a sus propiedades se vuelve lento).
    this.kidGroup = -1;     // grupo de la nodriza que lo generó
    this.decoy = 0;         // señuelo de Asil: 0 sin decidir, 1 ignora, 2 la persigue
    this.owner = null;      // legionario dueño del vant
    this.orbitOff = 0; this.orbitA = 0;
    this.lg = null;         // estado de las habilidades del legionario
    this.legionCfg = null;
    this.stalk = null;      // estado del Acechador
    this.wn = null;         // estado de la diana móvil (punto de origen y destino)
    this.shotI = 0;         // disparo en curso del patrón del arma (def.weapon.pattern)
    this.waitMult = 1;      // multiplicador del intervalo hasta el siguiente disparo (lo fija el patrón)
    this.markOn = false;    // Marcador activo
    this.holo = false;      // holograma del simulador
    this.wakeRadius = 0;    // distancia a la que despierta (0 = la de su definición)
    this.noSuicide = false; // aunque su tipo sea kamikaze, no muere al chocar (rebota): el primer Strain del nivel 1
    this.speedMult = 1;     // multiplicador de velocidad de esta unidad (el primer Strain del nivel 1 es lento)
    this.osc = this.def.osc || null;   // comportamiento oscilante perseguidor/precipitador (G.AI.oscillator); la misión puede sustituirlo
    this.mode = 0;          // 0 sin iniciar · 1 perseguidor · 2 precipitador
    this.modeT = 0;         // s que quedan de perseguidor
    this.rushLeft = 0;      // embestidas que le quedan en este turno de precipitador
    this.rushT = 0;         // s que quedan de la embestida en curso (rumbo fijo)
    this.rushCd = 0;        // s hasta poder embestir otra vez
    this.recoverT = 0;      // s con giro reducido tras una embestida
    this.hold = false;      // quieto, sin IA (lo mueve el guion: aparición del primer Strain)
    this.rock = null;       // asteroide en el que está escondido (Strain latente); null = a la vista
    // Jefes (js/bosses/bossbase.js): el cuerpo es un enemigo "fantasma" (def.noHit) y las partes van pegadas (parent).
    this.bs = null;         // estado del jefe (fases, ataques, partes)
    this.bsOpts = null;     // ajustes de la misión sobre el jefe ({ passive })
    this.immune = false;    // las partes protegidas (núcleos cerrados) ignoran el daño
    this.open = false;      // núcleo abierto (vulnerable)
    this.damageMult = 1;    // multiplicador de daño recibido (placas que protegen al núcleo)
    this.awake = !this.def.dormant; // los dormidos (Matriz del nivel 2) despiertan al recibir daño o al acercarse el jugador
    this.target = null; // objetivo de misión en lugar del jugador (ver G.AI.targetOf)
    this.tag = null;    // etiqueta de misión (pasos killAll / boss)

    // Auras (se recalculan cada paso en Game.applyAuras)
    this.protectedBy = null;
    this.links = null;

    // Parásito
    this.attached = false;
    this.detachCd = 0;
    this.offX = 0; this.offY = 0;

    // Acechador
    this.revealT = 0;

    const w = this.def.weapon;
    this.fireCd = w ? G.util.rand(0.6, w.interval) : 0;
    this.burstLeft = 0; this.burstT = 0;
    this.orbitDir = Math.random() < 0.5 ? -1 : 1;
    this.orbitT = G.util.rand(1, 3);
  }

  setDef(defId) {
    this.defId = defId;
    this.def = G.data.enemies[defId];
    this.radius = this.def.radius;
    this.ghost = !!this.def.noHit;   // cuerpo de jefe: no recibe disparos (copia plana: se consulta en los bucles calientes)
  }

  // ¿Se ve? (los camuflados solo de cerca, escaneados o justo después de atacar/recibir daño)
  isVisible(game) {
    if (this.rock) return this.scanT > 0;   // escondido en un asteroide: solo se ve escaneado
    if (!this.def.stealth) return true;
    if (this.scanT > 0 || this.revealT > 0) return true;
    const p = game.player;
    return G.vec.dist(this.x, this.y, p.x, p.y) < this.def.revealRadius;
  }

  // Sale de su asteroide (Strain latente): despierta y se lanza hacia el jugador.
  emerge(game) {
    this.awake = true;
    if (!this.rock) return;
    if (this.rock.host === this) this.rock.host = null;
    this.rock = null;
    game.particles.burst(this.x, this.y, 8, 40, 180, 0.3, 2, '#c8b8a0', 'spark');
    this.face(game.player.x, game.player.y);
  }

  face(x, y) {
    this.angle = this.heading = Math.atan2(y - this.y, x - this.x);
  }

  update(dt, game) {
    this.prevX = this.x; this.prevY = this.y;
    if (this.flash > 0) this.flash -= dt;
    if (this.scanT > 0) this.scanT -= dt;
    if (this.revealT > 0) this.revealT -= dt;
    if (this.detachCd > 0) this.detachCd -= dt;

    // Parásito adherido: va pegado al casco.
    if (this.attached) {
      const p = game.player;
      this.x = p.x + this.offX; this.y = p.y + this.offY;
      this.vx = p.vx; this.vy = p.vy;
      this.angle = Math.atan2(-this.offY, -this.offX);
      return;
    }

    // Acoplado a otro enemigo (torretas y Égida de las nodrizas): va en su casco y no se mueve solo.
    if (this.parent) {
      const P = this.parent;
      if (!P.alive) { this.die(game, false); return; }
      if (P.tag && !this.tag) this.tag = P.tag + 'Hijo';
      const c = Math.cos(P.angle), s = Math.sin(P.angle);
      this.x = P.x + this.offX * c - this.offY * s;
      this.y = P.y + this.offX * s + this.offY * c;
      this.vx = P.vx; this.vy = P.vy;
      if (!P.awake) return;
      G.AI[this.def.ai](this, dt, game);
      if (this.def.ability) this.runAbility(this.def.ability, 'ab', dt, game);
      return;
    }

    if (this.hold) { this.vx = this.vy = 0; this.speed = 0; return; }   // el guion lo mueve

    // Dormido (guardias de misión, nodrizas): quieto hasta que el jugador se acerca o lo dañan.
    if (!this.awake) {
      const p = game.player, wr = this.wakeRadius || (this.def.spawner && this.def.spawner.wakeRadius) || 700;
      if (p.alive && G.vec.dist(this.x, this.y, p.x, p.y) < wr) { this.awake = true; this.emerge(game); }
      else {
        this.vx *= 0.9; this.vy *= 0.9;
        this.x += this.vx * dt; this.y += this.vy * dt;
        return;
      }
    }

    G.AI[this.def.ai](this, dt, game);
    if (this.def.ability) G.EnemyAbilities[this.def.ability].update(this, dt, game);
    if (this.def.ability2 && this.alive) this.runAbility(this.def.ability2, 'ab2', dt, game);
    if (this.shieldMax > 0) {
      if (this.shieldDelay > 0) this.shieldDelay -= dt;
      else this.shieldHp = Math.min(this.shieldMax, this.shieldHp + (this.shieldRegen || this.shieldMax * 0.12) * dt);
    }
    if (!this.alive) return;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (this.def.trail && Math.random() < 0.5) {
      game.particles.emit(this.x - Math.cos(this.angle) * 8, this.y - Math.sin(this.angle) * 8,
        0, 0, 0.25, 2.5, this.def.color, 'dot', 0);
    }
  }

  // Ejecuta una habilidad guardando su estado en e[slot] (ab o ab2): las habilidades leen e.ab.
  runAbility(name, slot, dt, game) {
    const A = G.EnemyAbilities[name];
    if (!A) return;
    const keep = this.ab;
    this.ab = this[slot];
    A.update(this, dt, game);
    this[slot] = this.ab; this.ab = keep;
  }

  takeDamage(amount, game, shared) {
    if (!this.alive || this.ghost) return;
    if (this.immune) { this.flash = 0.04; return; }
    const K = this.link;   // enlazado por Tesla: parte del daño pasa a los demás (una sola vez)
    if (!shared && K && game.time < K.until) {
      for (const o of K.group) if (o !== this && o.alive) o.takeDamage(amount * K.share, game, true);
    }
    amount *= this.damageMult;
    if (this.def.legion) amount = G.AI.legionHit(this, amount, game);
    if (this.shieldHp > 0) {            // escudo pasivo: absorbe primero
      const abs = Math.min(this.shieldHp, amount);
      this.shieldHp -= abs; amount -= abs; this.shieldDelay = 3;
      if (amount <= 0) { this.flash = 0.05; return; }
    }
    if (this.resist) amount *= 1 - this.resist;
    if (this.protectedBy && this.protectedBy.alive) amount *= 1 - this.protectedBy.def.aura.reduction;
    if (this.ab.openT > 0 && this.def.spawner) amount *= this.def.spawner.openDmg; // nodriza con las aberturas abiertas
    this.awake = true;
    if (this.rock) this.emerge(game);
    if (this.osc && game.strains) game.strains.alert(this);   // los Strains latentes cercanos lo notan
    this.hp -= amount;
    this.flash = 0.08;
    this.revealT = Math.max(this.revealT, 0.4);
    if (this.hp <= 0) { this.die(game, true); return; }

    // Mutación por vida baja (Espina -> Strain frenético)
    const low = this.def.onLowHp;
    if (low && !this.transformed && this.hp / this.maxHp < low.threshold) this.transform(low.transformTo, game);
  }

  transform(defId, game) {
    this.transformed = true;
    const old = this.def, mult = old.onLowHp && old.onLowHp.hpMult;
    this.setDef(defId);
    if (mult) {   // el nuevo cuerpo llega con la vida completa de su tipo (x mult) y el comportamiento de los de su especie
      this.maxHp = this.def.hp * (this.maxHp / old.hp) * mult; this.hp = this.maxHp;
      this.osc = this.def.osc || null;
      if (this.osc) this.mode = 0;   // al azar: perseguidor o precipitador, como el resto
      this.credits = this.def.credits || this.credits;
    }
    const p = game.player;
    this.face(p.x, p.y);
    this.speed = this.def.speed * 0.4;
    game.particles.burst(this.x, this.y, 14, 60, 260, 0.4, 2, this.def.color, 'spark');
    game.particles.emit(this.x, this.y, 0, 0, 0.3, 26, this.def.color, 'ring', 0);
  }

  // byPlayer: true si lo mató el jugador (da créditos). Los kamikazes que impactan no dan créditos.
  die(game, byPlayer) {
    if (!this.alive) return;
    this.alive = false;
    this.attached = false;
    game.particles.explosion(this.x, this.y, this.radius / 10, this.def.color);
    if (byPlayer) {
      game.credits += this.credits;
      game.kills++;
      if (game.killsByType && !this.holo) game.killsByType[this.defId] = (game.killsByType[this.defId] || 0) + 1;
    }
    // Bulbo: deja una detonación retardada (también si lo mata el jugador demasiado cerca).
    const F = this.def.fuse;
    if (F) game.hazards.add({ type: 'blast', x: this.x, y: this.y, r: F.radius, dmg: F.dmg * this.dmgScale, t: F.delay, maxT: F.delay });
  }

  // Efectos de la habilidad (haces, rayos guía...) se dibujan aparte, por debajo de los enemigos.
  drawAbility(ctx, game) {
    const A = this.def.ability && G.EnemyAbilities[this.def.ability];
    if (A && A.draw) A.draw(ctx, this, game);
    const B = this.def.ability2 && G.EnemyAbilities[this.def.ability2];
    if (B && B.draw) { const keep = this.ab; this.ab = this.ab2; B.draw(ctx, this, game); this.ab = keep; }
  }

  draw(ctx, alpha, game) {
    if (this.rock && this.scanT <= 0) return;   // escondido en un asteroide
    const x = this.prevX + (this.x - this.prevX) * alpha;
    const y = this.prevY + (this.y - this.prevY) * alpha;
    const col = this.flash > 0 ? '#ffffff' : this.def.color;
    const hidden = !this.isVisible(game);

    ctx.save();
    ctx.translate(x, y);
    if (this.holo) ctx.globalAlpha = 0.55 + 0.15 * Math.sin(game.time * 20); // holograma del simulador
    if (hidden) {
      // Camuflado: solo un leve reflejo
      ctx.globalAlpha = 0.07 + 0.05 * Math.sin(game.time * 9 + this.x);
    } else {
      // Halo
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = this.def.color;
      ctx.beginPath(); ctx.arc(0, 0, this.radius * 1.9, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = this.holo ? 0.6 : 1;
      if (this.protectedBy && this.protectedBy.alive) {
        ctx.strokeStyle = 'rgba(111,183,255,0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, this.radius + 5, 0, Math.PI * 2); ctx.stroke();
      }
      // Marca de escaneo
      if (this.scanT > 0) {
        ctx.strokeStyle = `rgba(110,230,255,${Math.min(0.8, this.scanT * 0.5)})`;
        ctx.lineWidth = 1.5;
        const r = this.radius + 7;
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI / 2 + Math.PI / 4;
          ctx.beginPath(); ctx.arc(0, 0, r, a - 0.35, a + 0.35); ctx.stroke();
        }
      }
    }

    ctx.rotate(this.angle);
    (G.EnemyShapes[this.def.shape] || G.EnemyShapes.blob)(ctx, this, col, game.time);
    ctx.restore();

    // Nombre propio (legionarios) y escudo pasivo
    if (!hidden && this.def.title) {
      ctx.save();
      ctx.font = '11px Consolas, monospace'; ctx.textAlign = 'center';
      ctx.fillStyle = this.def.color;
      ctx.fillText(this.def.title, x, y - this.radius - 20);
      ctx.restore();
    }
    if (!hidden && this.shieldHp > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(120,200,255,${0.25 + 0.5 * this.shieldHp / this.shieldMax})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, this.radius + 7, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    if (!hidden && this.lg && this.lg.shieldT > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(160,230,255,0.9)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, this.radius + 10, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

    // Barra de vida si está dañado
    if (!hidden && this.hp < this.maxHp) {
      const w = this.radius * 2.2, frac = Math.max(0, this.hp / this.maxHp);
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(x - w / 2, y - this.radius - 9, w, 3);
      ctx.fillStyle = frac > 0.2 ? '#ffd36b' : '#ff4040';
      ctx.fillRect(x - w / 2, y - this.radius - 9, w * frac, 3);
    }
  }
};

;

// ---- js/enemies/mines.js ----
// Minas del Sembrador: explosiva, EMP, gravitatoria y de esporas (DISENO.md 3.1).
// Solo afectan al jugador y a sus aliados. Los disparos del jugador las detonan.
G.Mines = class {
  constructor() {
    this.list = [];
  }

  get count() { return this.list.length; }

  countOwned(owner) {
    let n = 0;
    for (const m of this.list) if (m.owner === owner) n++;
    return n;
  }

  // type null = al azar según los pesos.
  // permanent: no caduca (campos de minas de las misiones)
  spawn(x, y, type, owner, permanent = false) {
    const M = G.data.mines;
    if (!type) {
      const types = Object.entries(M.types);
      let r = Math.random() * types.reduce((s, [, t]) => s + t.weight, 0);
      type = types[0][0];
      for (const [id, t] of types) { r -= t.weight; if (r <= 0) { type = id; break; } }
    }
    const m = { x, y, type, owner, life: permanent ? Infinity : M.life, t: Math.random() * 6, scanT: 0, alive: true, radius: M.hitRadius };
    this.list.push(m);
    return m;
  }

  update(dt, game) {
    const M = G.data.mines, p = game.player;
    for (const m of this.list) {
      if (!m.alive) continue;
      m.t += dt;
      m.life -= dt;
      if (m.scanT > 0) m.scanT -= dt;
      if (m.life <= 0) { m.alive = false; continue; }
      if (p.alive && G.vec.dist(m.x, m.y, p.x, p.y) < M.trigger + p.hitRadius) this.detonate(m, game);
    }
    this.list = this.list.filter((m) => m.alive);
  }

  detonate(m, game) {
    if (!m.alive) return;
    m.alive = false;
    const M = G.data.mines, T = M.types[m.type], p = game.player;
    const inRange = p.alive && G.vec.dist(m.x, m.y, p.x, p.y) < M.radius + p.hitRadius;
    game.particles.emit(m.x, m.y, 0, 0, 0.35, M.radius, T.color, 'ring', 0);
    switch (m.type) {
      case 'explosive':
        game.particles.explosion(m.x, m.y, 1.3, T.color);
        if (inRange) p.takeDamage(T.dmg, game, false);
        game.damageDronesInRadius(m.x, m.y, M.radius, T.dmg);
        break;
      case 'emp':
        game.particles.burst(m.x, m.y, 20, 60, 300, 0.4, 2, T.color, 'spark');
        if (inRange) { p.applyStatus('emp', { duration: T.duration }); game.toast('¡EMP! Habilidades bloqueadas', T.color); }
        break;
      case 'gravity':
        game.hazards.add({ type: 'gravity', x: m.x, y: m.y, r: T.radius, t: T.duration, maxT: T.duration, slow: T.slow, pull: T.pull });
        break;
      case 'spore':
        game.particles.burst(m.x, m.y, 16, 40, 200, 0.5, 3, T.color, 'dot');
        for (let i = 0; i < T.spawn; i++) {
          const e = game.spawnEnemy('strain', m.x + G.util.rand(-20, 20), m.y + G.util.rand(-20, 20));
          if (p.alive) e.face(p.x, p.y);
        }
        break;
    }
  }

  // Se ven a menos de visibleRadius del jugador, escaneadas o al final de su vida (parpadean).
  draw(ctx, game) {
    const M = G.data.mines, p = game.player;
    for (const m of this.list) {
      const d = G.vec.dist(m.x, m.y, p.x, p.y);
      if (d > M.visibleRadius && m.scanT <= 0) continue;
      const T = M.types[m.type];
      const blink = Math.sin(m.t * 6) > 0;
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.globalAlpha = d > M.visibleRadius ? 0.6 : 1;
      ctx.strokeStyle = T.color;
      ctx.lineWidth = 1;
      ctx.globalAlpha *= 0.3;
      ctx.beginPath(); ctx.arc(0, 0, M.trigger, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = d > M.visibleRadius ? 0.6 : 1;
      ctx.fillStyle = '#2a2a33';
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = T.color;
      ctx.lineWidth = 2;
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + m.t * 0.5;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * 7, Math.sin(a) * 7); ctx.lineTo(Math.cos(a) * 11, Math.sin(a) * 11); ctx.stroke();
      }
      ctx.fillStyle = blink ? T.color : '#000';
      ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
};

;

// ---- js/enemies/mirror.js ----
// Legionarios espejo (II y III): copian la mejor nave del jugador con sus mejoras, armas, habilidades y vants.
// Las cifras salen de G.PlayerShip y de G.data.weapons / abilities; `def.legion.dmgFactor` reduce el daño de sus armas
// (con el daño íntegro de una nave mejorada matarían en un par de segundos).
G.Mirror = {
  setup(e, game) {
    const L = e.def.legion;
    const ship = new G.PlayerShip(G.data.ships[game.mirrorShip] ? game.mirrorShip : 'vigia', 0, 0, game.mirrorUpgrades, game.mirrorDrones || game.droneLoadout);
    const sys = ship.sys;
    // Definición propia de esta unidad (velocidad y giro de la nave copiada).
    e.def = Object.assign({}, e.def, { speed: ship.maxSpeed, accel: ship.accel, turnRate: ship.turnRate / G.util.DEG });
    e.maxHp = e.hp = ship.hullMax * e.scale;
    e.shieldMax = e.shieldHp = ship.shieldMax * e.scale;
    e.shieldRegen = ship.shieldRegen * e.scale;
    e.resist = ship.resist;
    e.legionCfg.teleport = !!sys.teleport;
    e.legionCfg.boost = !!sys.boost;
    e.legionCfg.shield = !!sys.activeShield;
    e.legionCfg.missiles = !!(sys.missiles || sys.swarm);
    e.mirror = {
      ship, dmg: ship.dmgMult * L.dmgFactor * game.enemyDmgMult,
      cycle: 0, fireCd: 0.6, ammo: ship.missileAmmoMax, reload: 0, missileCd: 2, missileSide: 1,
      turrets: ship.turrets.map(() => ({ angle: 0, cd: 0 })), specialCd: 4, teslaT: 0, ramT: 0, dashes: ship.dashMax, dashT: 0, droneT: 0,
      droneMax: ship.drones ? ship.drones.max : 0,
    };
    for (let i = 0; i < e.mirror.droneMax; i++) this.spawnDrone(e, game, i);
  },

  // Vant igual que los del jugador (casco, velocidad y arma).
  spawnDrone(e, game, i) {
    const A = G.data.abilities.drones, W = G.data.weapons.drone, m = e.mirror, T = m.ship.drones.kind;
    const d = game.spawnEnemy('dronLegion', e.x, e.y);
    d.def = Object.assign({}, d.def, { speed: A.speed, accel: A.accel, hunt: A.attackRadius,
      weapon: { dmg: T.dmg * m.dmg, interval: 1 / T.rate, projSpeed: W.projSpeed, range: W.range, spread: 3, radius: W.radius, color: e.def.color } });
    d.maxHp = d.hp = T.hp * e.scale;
    d.dmgScale = 1;
    d.owner = e; d.orbitOff = (i / Math.max(1, m.droneMax)) * Math.PI * 2;
    if (e.tag) d.tag = e.tag + 'Hijo';
  },

  // `lg`: temporizadores del legionario (ya descontados en G.AI.legion).
  update(e, dt, game, lg) {
    const m = e.mirror, S = m.ship, sys = S.sys, L = e.legionCfg, p = game.player, U = G.util;
    const A = G.data.abilities, W = G.data.weapons, d = e.def;

    e.moveMult = lg.boostT > 0 ? A.boost.speedMult : 1;
    G.AI.kiteShooter(e, dt, game);

    // Regeneración en combate (Heraldo) y bot de reparación de la nave copiada.
    if (L.regen) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * L.regen * dt);
    if (sys.repairBot) {
      const cap = e.maxHp * A.repairBot.combatCap;
      if (e.hp < cap) e.hp = Math.min(cap, e.hp + A.repairBot.combatRate * e.scale * dt);
    }
    this.replaceDrones(e, game, dt);

    if (m.dashes < S.dashMax) {
      m.dashT += dt;
      if (m.dashT >= A.dash.recharge) { m.dashT = 0; m.dashes++; }
    }
    if (m.ammo < S.missileAmmoMax) {
      m.reload += dt;
      if (m.reload >= W.missile.reload) { m.reload = 0; m.ammo++; }
    }
    if (!p.alive) return;

    const dist = G.vec.dist(e.x, e.y, p.x, p.y), dx = (p.x - e.x) / (dist || 1), dy = (p.y - e.y) / (dist || 1);
    this.cannons(e, dt, game, dist);
    if (L.missiles) this.missiles(e, dt, game, dist);
    if (sys.turret) this.turret(e, dt, game, dist);
    if (sys.ram || sys.nova || sys.tesla || sys.vortex) this.special(e, dt, game, dist);

    // Esquiva lateral; si la nave tiene mini-impulso, lo gasta como el jugador.
    if (lg.dodgeCd <= 0 && dist < 700) {
      const side = Math.random() < 0.5 ? -1 : 1, dash = m.dashes > 0;
      const v = dash ? S.maxSpeed * A.dash.speed : 320;
      if (dash) m.dashes--;
      e.vx += -dy * side * v; e.vy += dx * side * v;
      lg.dodgeCd = U.rand(1.6, 3);
      game.particles.burst(e.x, e.y, 6, 40, 160, 0.25, 2, d.color, 'spark');
    }
    // Teletransporte: escapa del cuerpo a cuerpo.
    if (L.teleport && lg.tpCd <= 0 && dist < 150) {
      for (let k = 0; k < 8; k++) {
        const a = Math.atan2(-dy, -dx) + U.rand(-1.2, 1.2);
        const tx = e.x + Math.cos(a) * A.teleport.distance, ty = e.y + Math.sin(a) * A.teleport.distance;
        if (!game.map || game.map.isFree(tx, ty, e.radius + 6)) {
          game.particles.emit(e.x, e.y, 0, 0, 0.3, e.radius * 2, d.color, 'ring', 0);
          e.x = tx; e.y = ty; e.vx = e.vy = 0;
          game.particles.emit(e.x, e.y, 0, 0, 0.3, e.radius * 2, d.color, 'ring', 0);
          lg.immuneT = A.teleport.immune;
          break;
        }
      }
      lg.tpCd = A.teleport.cooldown * S.cdMult;
    }
    if (L.boost && lg.boostCd <= 0 && dist > 650) { lg.boostT = S.boostDur; lg.boostCd = A.boost.cooldown * S.cdMult; }
  },

  // Cañones láser de la nave, en ráfagas (def.legion.fire = [disparando, pausa]).
  cannons(e, dt, game, dist) {
    const m = e.mirror, W = G.data.weapons.laserCannon, [on, off] = e.legionCfg.fire;
    if (m.ship.sys.link) {   // contra un solo jugador no hay nada que enlazar: copia el disparo lento y pesado
      const L = G.data.weapons.link;
      if (m.fireCd > 0) m.fireCd -= dt;
      if (m.fireCd > 0 || dist > L.range * 0.8) return;
      m.fireCd = L.interval * m.ship.cdMult;
      game.projectiles.spawn(e.x, e.y, e.angle, L.projSpeed, L.dmg * L.soloMult * m.dmg, L.range, L.radius, L.color, G.TEAM_ENEMY, L.length);
      return;
    }
    m.cycle = (m.cycle + dt) % (on + off);
    if (m.fireCd > 0) m.fireCd -= dt;
    if (m.fireCd > 0 || m.cycle > on || dist > W.range * 0.8) return;
    m.fireCd = 1 / W.rate;
    const ca = Math.cos(e.angle), sa = Math.sin(e.angle), nose = e.radius + 4;
    for (const c of G.data.cannonLayouts[m.ship.cannons] || G.data.cannonLayouts[1]) {
      game.projectiles.spawn(e.x + ca * nose - sa * c.off, e.y + sa * nose + ca * c.off, e.angle + c.ang * G.util.DEG,
        W.projSpeed, W.dmg * m.dmg, W.range, W.radius, e.def.color, G.TEAM_ENEMY, W.length);
    }
    G.Audio.at('enemyShot', e.x, e.y, 0.06);
  },

  missiles(e, dt, game, dist) {
    const m = e.mirror, sys = m.ship.sys, W = G.data.weapons.missile, V = G.data.weapons.waveMissile;
    if (m.missileCd > 0) m.missileCd -= dt;
    if (m.missileCd > 0 || m.ammo <= 0 || dist > e.legionCfg.missileRange) return;
    if (sys.missiles) {
      m.missileSide = -m.missileSide;
      game.missiles.spawn(e.x, e.y, e.angle + 0.25 * m.missileSide, null, W, G.TEAM_ENEMY, m.dmg);
    }
    if (sys.swarm) {
      const n = m.ship.swarmCount;
      for (let k = 0; k < n; k++) {
        const a = e.angle + (k - (n - 1) / 2) * V.spread;
        game.missiles.spawn(e.x, e.y, a, null, V, G.TEAM_ENEMY, m.dmg, { base: a, phase: k * 0.9, t: 0 });
      }
    }
    m.ammo--;
    m.missileCd = sys.missiles ? W.interval : V.interval;
  },

  turret(e, dt, game, dist) {
    const m = e.mirror, W = G.data.weapons.turret, p = game.player, U = G.util;
    const desired = Math.atan2(p.y - e.y, p.x - e.x);
    m.turrets.forEach((t, i) => {
      t.angle = U.turnTowards(t.angle, desired, W.turnRate * U.DEG * dt);
      if (t.cd > 0) t.cd -= dt;
      if (t.cd > 0 || dist > W.range || Math.abs(U.angleDiff(t.angle, desired)) > W.fireCone * U.DEG) return;
      const o = G.PlayerWeapons.turretOffset(i, m.turrets.length);
      game.projectiles.spawn(e.x + o.x, e.y + o.y, t.angle, W.projSpeed, W.dmg * m.dmg, W.range, W.radius, W.color, G.TEAM_ENEMY, W.length);
      t.cd = 1 / W.rate;
    });
  },

  // Especial de la segunda línea, copiado: modo bala (embiste con escudo extra), explosión o campo eléctrico.
  special(e, dt, game, dist) {
    const m = e.mirror, S = m.ship, sys = S.sys, A = G.data.abilities, p = game.player;
    const dx = (p.x - e.x) / (dist || 1), dy = (p.y - e.y) / (dist || 1);
    if (m.specialCd > 0) m.specialCd -= dt;
    if (m.ramT > 0) {
      m.ramT -= dt;
      e.vx = dx * S.maxSpeed * A.ram.speedMult * 0.7; e.vy = dy * S.maxSpeed * A.ram.speedMult * 0.7;
      if (m.ramT <= 0) { e.shieldHp = Math.min(e.shieldHp, m.ramShield); e.def.contactDmg = m.contactDmg; }
    }
    if (m.teslaT > 0) {
      m.teslaT -= dt;
      m.teslaHit -= dt;
      if (dist < A.tesla.radius && m.teslaHit <= 0) {   // descarga y empujón
        m.teslaHit = A.tesla.rehit;
        p.takeDamage(A.tesla.dmg * m.dmg, game, false);
        p.vx += dx * A.tesla.push; p.vy += dy * A.tesla.push;
      }
      if (Math.random() < dt * 8) game.particles.emit(e.x, e.y, 0, 0, 0.2, A.tesla.radius, '#66f0ff', 'ring', 0);
    }
    const v = m.vortex;
    if (v) {   // pozo del Vórtice: tira del jugador hacia donde se lanzó
      v.t -= dt; v.tick -= dt;
      const d = G.vec.dist(v.x, v.y, p.x, p.y);
      if (d < A.vortex.radius && d > 1) {
        const step = A.vortex.pull * A.vortex.heavyPull * 3 * dt;
        p.x += (v.x - p.x) / d * step; p.y += (v.y - p.y) / d * step;
        if (v.tick <= 0) p.takeDamage(A.vortex.dps * m.dmg, game, false, true);
      }
      if (v.tick <= 0) { v.tick = 1; game.particles.emit(v.x, v.y, 0, 0, 0.5, A.vortex.radius, '#b58cff', 'ring', 0); }
      if (v.t <= 0) m.vortex = null;
    }
    if (m.specialCd > 0) return;
    if (sys.nova && dist < A.nova.radius) {
      p.takeDamage(A.nova.dmg * m.dmg, game, false);
      game.particles.emit(e.x, e.y, 0, 0, 0.45, A.nova.radius, '#ff8a3c', 'ring', 0);
      m.specialCd = A.nova.cooldown * S.cdMult;
    } else if (sys.tesla && dist < A.tesla.radius * 1.5) {
      m.teslaT = A.tesla.duration;
      m.teslaHit = 0;
      m.specialCd = A.tesla.cooldown * S.cdMult;
    } else if (sys.vortex && dist < 500) {
      m.vortex = { x: p.x, y: p.y, t: A.vortex.duration, tick: 0 };
      m.specialCd = A.vortex.cooldown * S.cdMult;
    } else if (sys.ram && dist < 600) {
      m.ramT = A.ram.duration + A.ram.durationPerLevel * S.upgrades.systems;
      m.ramShield = e.shieldHp;
      e.shieldHp += S.shieldMax * A.ram.shield * e.scale;
      m.contactDmg = e.def.contactDmg;
      e.def.contactDmg = m.contactDmg * 3;
      game.particles.emit(e.x, e.y, 0, 0, 0.35, e.radius * 3, '#ffb45e', 'ring', 0);
      m.specialCd = A.ram.cooldown * S.cdMult;
    }
  },

  // Repone los vants caídos con el mismo ciclo que el jugador.
  replaceDrones(e, game, dt) {
    const m = e.mirror;
    if (!m.droneMax) return;
    const alive = game.enemies.filter((k) => k.alive && k.owner === e && k.defId === 'dronLegion').length;
    if (alive >= m.droneMax) { m.droneT = 0; return; }
    m.droneT += dt;
    if (m.droneT >= m.ship.drones.deployTime) { m.droneT = 0; this.spawnDrone(e, game, alive); }
  },
};

;

// ---- js/bosses/bossbase.js ----
// Jefes de la Clase Masiva (DISENO.md 3.5): Leviatán y Behemot.
//
// Un jefe es un enemigo "cuerpo" (G.Enemy con def.boss y ai 'boss') más varias PARTES que son enemigos normales
// pegados a él (Enemy.parent, igual que las torretas de las nodrizas):
//   · placa   (role 'plate')  : blindaje destruible; protege al núcleo.
//   · núcleo  (role 'core')   : el único punto vulnerable del cuerpo. La vida del jefe es la suma de sus núcleos.
//   · torreta (role 'turret') : enemigos menores (IA de torreta) pegados al casco.
//   · caparazón (role 'shell'): anillo de rocas destruibles alrededor de cada núcleo (def.boss.shell.count); no vuelven.
// El cuerpo (def.noHit) no recibe disparos: los proyectiles lo atraviesan y llegan a las partes.
//
// Reglas del núcleo (def.boss.coreRule):
//   'window' : solo está expuesto durante ventanas (window.open s cada window.closed + window.open s). Cada placa viva
//              reduce un 11 % el daño que recibe (mínimo ×0,35). Leviatán.
//   'plates' : está protegido mientras viva alguna de las placas que lo guardan (cfg.guard = índice del núcleo).
//              Las placas vuelven a crecer a los `regen` s si su núcleo sigue vivo. Behemot.
// Fases (def.boss.phases = [0.6, 0.25]) según la vida restante de los núcleos: 1, 2 (< 60 %) y 3 (< 25 %, enfurecido:
// ataca un 50 % más rápido). Los ataques están en update(): haz frontal, esporas, oleadas de Strains, Vórtices y pulso
// disruptor (Leviatán); minas gravitatorias, grito y carga (Behemot).
// Una misión puede cambiar el comportamiento con `bossOpts` en el paso spawn: { passive: true } (solo torretas y
// ventanas del núcleo).
G.Boss = {
  init(e, game) {
    e.bs = {
      phase: 1, rate: 1, t: 0, open: false, cycleT: 0, timers: {}, parts: [], kids: [], vortices: [],
      beam: { state: 'idle', t: 0, base: 0, cur: 0 }, charge: { state: 'idle', t: 0, dx: 1, dy: 0, hit: false },
      scream: { state: 'idle', t: 0 },
    };
    const B = e.def.boss;
    if (B.window) e.bs.cycleT = B.window.closed * 0.6;
    for (const cfg of B.parts) if (!cfg.phase) this.spawnPart(e, game, cfg, null);   // las partes con `phase` aparecen al llegar a esa fase
    if (B.shell) for (const r of e.bs.parts.filter((q) => q.cfg.role === 'core')) this.spawnShell(e, game, r, B.shell.count);
  },

  spawnPart(e, game, cfg, rec) {
    const k = game.spawnEnemy(cfg.type, e.x + cfg.dx, e.y + cfg.dy);
    k.parent = e; k.offX = cfg.dx; k.offY = cfg.dy;
    if (rec) { rec.unit = k; rec.deadAt = null; } else e.bs.parts.push({ cfg, unit: k, deadAt: null });
    return k;
  },

  // Anillo de caparazón: rocas casi tocándose entre sí y algo separadas del núcleo.
  spawnShell(e, game, core, count) {
    const d = core.unit.radius * 2 + 16, radius = d * Math.sin(Math.PI / count) - 2;
    core.unit.shells = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const k = this.spawnPart(e, game, { type: 'caparazon', role: 'shell', dx: core.cfg.dx + Math.cos(a) * d, dy: core.cfg.dy + Math.sin(a) * d }, null);
      k.radius = radius;
      core.unit.shells.push(k);
    }
  },

  // ¿El mismo tramo (o punto) que toca el núcleo toca antes su caparazón? Evita que un impacto se cuele a través.
  covered(core, x0, y0, x1, y1, r) {
    return !!core.shells && core.shells.some((k) => k.alive && G.util.segCircle(x0, y0, x1, y1, k.x, k.y, k.radius + r));
  },

  opts(e) { return e.bsOpts ? Object.assign({}, e.def.boss, e.bsOpts) : e.def.boss; },

  // Partes vivas de un tipo.
  live(e, role) { return e.bs.parts.filter((r) => r.cfg.role === role && r.unit.alive); },

  // Temporizador de ataque: true cuando toca (el enfurecimiento lo acelera).
  due(e, name, every, dt, first) {
    const T = e.bs.timers;
    if (T[name] === undefined) T[name] = first !== undefined ? first : every * 0.7;
    T[name] -= dt * e.bs.rate;
    if (T[name] > 0) return false;
    T[name] = every;
    return true;
  },

  front(e, k = 0.7) { return { x: e.x + Math.cos(e.angle) * e.radius * k, y: e.y + Math.sin(e.angle) * e.radius * k }; },

  update(e, dt, game) {
    const bs = e.bs, B = this.opts(e), p = game.player, U = G.util;
    if (!bs) return;
    bs.t += dt;

    // La vida del jefe es la suma de la de sus núcleos.
    const cores = bs.parts.filter((r) => r.cfg.role === 'core');
    let hp = 0, max = 0;
    for (const r of cores) { max += r.unit.maxHp; if (r.unit.alive) hp += Math.max(0, r.unit.hp); }
    e.maxHp = max; e.hp = hp;
    if (!this.live(e, 'core').length) {
      for (const k of bs.kids.concat(bs.vortices)) if (k.alive) k.die(game, false);
      game.camera.shake(1);
      game.toast(`¡${e.def.name} destruido!`, '#9fffb0');
      e.die(game, true);
      return;
    }

    // Fases
    const f = hp / max, ph = f > B.phases[0] ? 1 : f > B.phases[1] ? 2 : 3;
    if (ph > bs.phase) {
      bs.phase = ph;
      bs.rate = ph === 3 ? B.enrage : 1;
      for (const cfg of B.parts) if (cfg.phase === ph) this.spawnPart(e, game, cfg, null);
      game.toast(ph === 3 ? `¡${e.def.name} se enfurece!` : `¡${e.def.name}: fase ${ph}!`, '#ff6a8a'); G.Audio.play('alarm', 1);
      game.camera.shake(0.8);
      game.particles.emit(e.x, e.y, 0, 0, 0.8, e.radius * 2, e.def.color, 'ring', 0);
    }

    this.updateCores(e, dt, game, B);

    this.move(e, dt, game, B);
    if (B.passive || !p.alive) return;
    if (B.kind === 'behemot') this.attackBehemot(e, dt, game, B);
    else this.attackLeviatan(e, dt, game, B);   // leviatan y progenitoras: ataques según lo que defina su cfg
    this.attackExtras(e, dt, game, B);
  },

  // Protección del núcleo y regeneración de placas.
  updateCores(e, dt, game, B) {
    const bs = e.bs, cores = bs.parts.filter((r) => r.cfg.role === 'core');
    if (B.coreRule === 'window') {
      bs.cycleT -= dt;
      if (bs.cycleT <= 0) {
        bs.open = !bs.open;
        bs.cycleT = bs.open ? B.window.open : B.window.closed;
        if (bs.open) { G.Audio.play('chime', 1); game.toast('¡Núcleo expuesto!', '#ffe38f'); game.particles.emit(e.x, e.y, 0, 0, 0.5, e.radius, '#ffe38f', 'ring', 0); }
      }
      const mult = Math.max(0.35, 1 - 0.11 * this.live(e, 'plate').length);
      for (const r of cores) { r.unit.open = bs.open; r.unit.immune = !bs.open; r.unit.damageMult = mult; }
      return;
    }
    // 'plates'
    for (const r of cores) {
      if (!r.unit.alive) continue;
      const guards = bs.parts.filter((q) => q.cfg.role === 'plate' && q.cfg.guard === r.cfg.index && q.unit.alive);
      r.unit.immune = guards.length > 0;
      r.unit.open = !r.unit.immune;
    }
    for (const r of bs.parts) {
      if (r.cfg.role !== 'plate' || r.unit.alive) continue;
      if (r.deadAt === null) r.deadAt = game.time;
      const core = cores.find((c) => c.cfg.index === r.cfg.guard);
      const regen = r.cfg.regen !== undefined ? r.cfg.regen : B.regen;
      if (core && core.unit.alive && (!r.cfg.untilPhase || bs.phase <= r.cfg.untilPhase) && game.time - r.deadAt >= regen) {
        this.spawnPart(e, game, r.cfg, r);
        game.particles.emit(r.unit.x, r.unit.y, 0, 0, 0.4, 50, e.def.color, 'ring', 0);
      }
    }
  },

  // Se acerca despacio al jugador, apuntándole con el frente (salvo durante la carga).
  move(e, dt, game, B) {
    const bs = e.bs, p = game.player, U = G.util, d = e.def, ch = bs.charge;
    if (ch.state === 'go') {
      e.vx = ch.dx * B.charge.speed; e.vy = ch.dy * B.charge.speed;
    } else {
      let mx = 0, my = 0;
      const dist = G.vec.dist(e.x, e.y, p.x, p.y) || 1;
      if (p.alive) {
        const keep = B.keep || 650;
        if (dist > keep) { mx = (p.x - e.x) / dist; my = (p.y - e.y) / dist; }
        else if (dist < keep * 0.55) { mx = -(p.x - e.x) / dist; my = -(p.y - e.y) / dist; }
        e.angle = U.turnTowards(e.angle, Math.atan2(p.y - e.y, p.x - e.x), d.turnRate * (ch.state === 'warn' ? 0.2 : 1) * U.DEG * dt);
      }
      const mult = (bs.phase === 3 ? 1.3 : 1) * (ch.state === 'warn' || bs.scream.state === 'charge' ? 0.2 : 1);
      G.AI.steer(e, mx, my, d.speed * mult, d.accel, dt);
    }
    const m = game.map;
    if (m) { e.x = U.clamp(e.x, 250, m.w - 250); e.y = U.clamp(e.y, 250, m.h - 250); }
    e.heading = e.angle;
  },

  // ---------------------------------------------------------------- Leviatán
  attackLeviatan(e, dt, game, B) {
    const bs = e.bs, p = game.player, U = G.util;

    // Barrido de haz frontal de 120° (40 DPS), avisado con 1,5 s de antelación.
    const bm = bs.beam, Bm = B.beam;
    if (!Bm) { /* sin haz */ } else if (bm.state === 'idle') {
      if (this.due(e, 'beam', Bm.every, dt)) { G.Audio.play('alarm', 1); bm.state = 'warn'; bm.t = Bm.warn; bm.base = Math.atan2(p.y - e.y, p.x - e.x); bm.cur = bm.base - Bm.arc * U.DEG / 2; }
    } else {
      bm.t -= dt * bs.rate;
      if (bm.state === 'warn') {
        if (bm.t <= 0) { bm.state = 'sweep'; bm.t = Bm.sweep; }
      } else {
        bm.cur = bm.base + (1 - bm.t / Bm.sweep - 0.5) * Bm.arc * U.DEG;
        const o = this.front(e), ex = o.x + Math.cos(bm.cur) * Bm.length, ey = o.y + Math.sin(bm.cur) * Bm.length;
        if (U.segCircle(o.x, o.y, ex, ey, p.x, p.y, p.hitRadius + Bm.width / 2)) {
          p.takeDamage(Bm.dps * e.dmgScale * dt, game, false, true);
          if (Math.random() < 0.4) game.particles.emit(p.x, p.y, U.rand(-80, 80), U.rand(-80, 80), 0.2, 2, Bm.color, 'dot', 2);
        }
        if (bm.t <= 0) bm.state = 'idle';
      }
    }

    // Lluvia de esporas lentas (abanico hacia el jugador).
    const S = B.spores;
    if (S && this.due(e, 'spores', S.every, dt)) {
      const o = this.front(e), base = Math.atan2(p.y - o.y, p.x - o.x);
      for (let i = 0; i < S.count; i++) {
        const a = base + (i / (S.count - 1) - 0.5) * S.fan * U.DEG;
        const b = game.projectiles.spawn(o.x, o.y, a, S.speed * U.rand(0.8, 1.2), S.dmg * e.dmgScale, 1300, 8, S.color, G.TEAM_ENEMY);
        b.effect = { status: 'slow', mult: S.slowMult, duration: S.slowDuration };
        b.style = 'spore';
      }
    }

    // Oleadas de Strains por los costados.
    const W = B.strains;
    if (W && this.due(e, 'strains', W.every, dt)) {
      bs.kids = bs.kids.filter((k) => k.alive);
      const n = Math.min(W.count, W.max - bs.kids.length);
      for (let i = 0; i < n; i++) {
        const side = i % 2 ? 1 : -1, lx = U.rand(-80, 80), ly = side * e.radius * 0.85;
        const c = Math.cos(e.angle), s = Math.sin(e.angle);
        const k = game.spawnEnemy('strain', e.x + lx * c - ly * s, e.y + lx * s + ly * c);
        k.heading = k.angle = e.angle + side * Math.PI / 2;
        k.speed = 220;
        if (e.tag) k.tag = e.tag + 'Cria';
        bs.kids.push(k);
      }
    }

    // Fase 2: libera un Vórtice cada 20 s (máx. 2 vivos).
    const V = B.vortex;
    if (V && bs.phase >= 2 && this.due(e, 'vortex', V.every, dt, 3)) {
      bs.vortices = bs.vortices.filter((k) => k.alive);
      if (bs.vortices.length < V.max) {
        const a = e.angle + Math.PI + U.rand(-0.6, 0.6);
        const k = game.spawnEnemy('vortice', e.x + Math.cos(a) * e.radius, e.y + Math.sin(a) * e.radius);
        if (e.tag) k.tag = e.tag + 'Cria';
        bs.vortices.push(k);
        game.particles.emit(k.x, k.y, 0, 0, 0.5, 60, k.def.color, 'ring', 0);
      }
    }

    // Fase 3: pulso disruptor (inhabilita 5 s).
    const P = B.pulse;
    if (P && bs.phase >= 3 && this.due(e, 'pulse', P.every, dt, 2)) {
      const o = this.front(e);
      for (const a of G.salvoAngles({ x: o.x, y: o.y }, p, P.speed, P.count)) {
        const b = game.projectiles.spawn(o.x, o.y, a, P.speed, 0, 1100, 10, '#9ab8ff', G.TEAM_ENEMY);
        b.effect = { status: 'disable', duration: P.duration };
        b.style = 'pulse';
      }
    }
  },

  // Extras de las Progenitoras: eclosión de un Leviatán, Acechadores y absorción de criaturas para curarse.
  attackExtras(e, dt, game, B) {
    const bs = e.bs, U = G.util;
    // Progenitora Beta: pasado `hatch.at` s eclosiona un Leviatán adicional.
    if (B.hatch && !bs.hatched && bs.t >= B.hatch.at) {
      bs.hatched = true;
      game.spawnEnemy('leviatan', e.x - Math.cos(e.angle) * (e.radius + 500), e.y - Math.sin(e.angle) * (e.radius + 500));
      game.toast('¡Ha eclosionado un Leviatán!', '#ff6a8a');
      game.camera.shake(1);
    }
    // Reina (fase 2): Acechadores en la oscuridad.
    const S = B.stalkers;
    if (S && bs.phase >= S.phase && this.due(e, 'stalkers', S.every, dt, 2)) {
      bs.stalkers = (bs.stalkers || []).filter((k) => k.alive);
      for (let i = 0; i < 2 && bs.stalkers.length < S.max; i++) {
        const a = Math.random() * Math.PI * 2, k = game.spawnEnemy('acechador', e.x + Math.cos(a) * (e.radius + 100), e.y + Math.sin(a) * (e.radius + 100));
        if (e.tag) k.tag = e.tag + 'Cria';
        bs.stalkers.push(k);
      }
    }
    // Reina (fase 3): absorbe a sus criaturas cercanas para curar el núcleo.
    const Ab = B.absorb;
    if (Ab && bs.phase >= Ab.phase && this.due(e, 'absorb', Ab.every, dt, 3)) {
      const core = this.live(e, 'core')[0];
      let n = 0;
      for (const o of game.enemies) {
        if (!o.alive || o === e || o.parent || o.ghost || o.def.boss || G.vec.dist(o.x, o.y, e.x, e.y) > Ab.radius) continue;
        o.die(game, false); n++;
        game.particles.emit(o.x, o.y, (e.x - o.x) * 2, (e.y - o.y) * 2, 0.5, 6, '#c04aff', 'dot', 0);
      }
      if (n && core) {
        core.unit.hp = Math.min(core.unit.maxHp, core.unit.hp + n * Ab.heal);
        game.toast(`La Reina absorbe ${n} criaturas`, '#c04aff');
      }
    }
  },

  // ---------------------------------------------------------------- Behemot
  attackBehemot(e, dt, game, B) {
    const bs = e.bs, p = game.player, U = G.util, ch = bs.charge, sc = bs.scream;

    // Anillo de minas gravitatorias a su alrededor.
    const M = B.mines;
    if (M && this.due(e, 'mines', M.every, dt, 6)) {
      const R = e.radius + 190, a0 = Math.random() * Math.PI * 2;
      for (let i = 0; i < M.count; i++) {
        const a = a0 + (i / M.count) * Math.PI * 2;
        game.mines.spawn(e.x + Math.cos(a) * R, e.y + Math.sin(a) * R, 'gravity', e);
      }
      game.particles.emit(e.x, e.y, 0, 0, 0.5, R, '#b07dff', 'ring', 0);
    }

    // Grito: desactiva vants, escudo y sistemas 4 s si el jugador está a su alcance.
    const S = B.scream;
    if (S && bs.phase >= 2) {
      if (sc.state === 'idle') {
        if (ch.state === 'idle' && this.due(e, 'scream', S.every, dt, 8)) { sc.state = 'charge'; sc.t = S.charge; game.toast('¡El Behemot se prepara para gritar!', '#ff8a6a'); G.Audio.play('alarm', 1); }
      } else {
        sc.t -= dt * bs.rate;
        if (sc.t <= 0) {
          sc.state = 'idle';
          game.particles.emit(e.x, e.y, 0, 0, 0.6, S.range, '#ff8a6a', 'ring', 0);
          game.camera.shake(0.7);
          if (p.alive && G.vec.dist(e.x, e.y, p.x, p.y) < S.range) { p.applyStatus('disable', { duration: S.duration }); game.toast('¡GRITO! Vants y escudo desactivados', '#ff8a6a'); }
        }
      }
    }

    // Carga en línea recta a 600 px/s, telegrafiada con 1,5 s de antelación.
    const C = B.charge;
    if (ch.state === 'idle') {
      if (sc.state === 'idle' && this.due(e, 'charge', C.every, dt, 10)) {
        ch.state = 'warn'; ch.t = C.warn; ch.hit = false;
        const a = Math.atan2(p.y - e.y, p.x - e.x); ch.dx = Math.cos(a); ch.dy = Math.sin(a);
        game.toast('¡Carga! Sal de su línea', '#ff6a6a'); G.Audio.play('alarm', 1);
      }
    } else if (ch.state === 'warn') {
      ch.t -= dt * bs.rate;
      if (ch.t <= 0) { ch.state = 'go'; ch.t = C.time; e.angle = Math.atan2(ch.dy, ch.dx); }
    } else {
      ch.t -= dt;
      if (!ch.hit && p.alive && G.vec.dist(e.x, e.y, p.x, p.y) < e.radius * 0.8 + p.hitRadius) {
        ch.hit = true;
        p.takeDamage(C.dmg * e.dmgScale, game, true);
        p.vx += ch.dx * 500; p.vy += ch.dy * 500;
        game.camera.shake(0.8);
      }
      if (ch.t <= 0) { ch.state = 'idle'; e.vx *= 0.2; e.vy *= 0.2; }
    }
  },

  // ---------------------------------------------------------------- Dibujo de avisos
  draw(ctx, e, game) {
    const bs = e.bs, B = this.opts(e);
    if (!bs) return;
    ctx.save();
    // Haz del Leviatán: cono de aviso y barrido.
    const bm = bs.beam, Bm = B.beam;
    if (Bm && bm.state !== 'idle') {
      const o = this.front(e), half = Bm.arc * G.util.DEG / 2;
      if (bm.state === 'warn') {
        const k = 1 - bm.t / Bm.warn;
        ctx.fillStyle = `rgba(255,74,154,${0.05 + 0.12 * k})`;
        ctx.beginPath(); ctx.moveTo(o.x, o.y);
        ctx.arc(o.x, o.y, Bm.length, bm.base - half, bm.base + half); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = `rgba(255,74,154,${0.4 + 0.5 * k})`; ctx.lineWidth = 2; ctx.setLineDash([12, 10]);
        for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(o.x + Math.cos(bm.base + s * half) * Bm.length, o.y + Math.sin(bm.base + s * half) * Bm.length); ctx.stroke(); }
      } else {
        ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
        const ex = o.x + Math.cos(bm.cur) * Bm.length, ey = o.y + Math.sin(bm.cur) * Bm.length;
        ctx.strokeStyle = Bm.color; ctx.globalAlpha = 0.35; ctx.lineWidth = Bm.width * 2.4;
        ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.globalAlpha = 1; ctx.strokeStyle = '#ffd6ec'; ctx.lineWidth = Bm.width * 0.5; ctx.stroke();
      }
      ctx.setLineDash([]); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    }
    // Núcleo expuesto: anillo dorado que pulsa.
    for (const r of bs.parts) {
      if (r.cfg.role !== 'core' || !r.unit.alive || !r.unit.open) continue;
      const u = r.unit, k = 0.5 + 0.5 * Math.sin(game.time * 8);
      ctx.strokeStyle = `rgba(255,227,143,${0.5 + 0.4 * k})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(u.x, u.y, u.radius + 12 + 6 * k, 0, Math.PI * 2); ctx.stroke();
    }
    // Carga del Behemot: franja roja a lo largo de la trayectoria.
    const ch = bs.charge;
    if (ch.state === 'warn' || ch.state === 'go') {
      const len = (B.charge ? B.charge.speed * B.charge.time : 700) + 200, w = e.radius * 0.8;
      const k = ch.state === 'warn' ? 1 - ch.t / B.charge.warn : 1;
      ctx.translate(e.x, e.y); ctx.rotate(Math.atan2(ch.dy, ch.dx));
      ctx.fillStyle = `rgba(255,60,60,${0.06 + 0.16 * k})`;
      ctx.fillRect(0, -w, len, w * 2);
      ctx.strokeStyle = `rgba(255,90,90,${0.3 + 0.5 * k})`; ctx.lineWidth = 2; ctx.strokeRect(0, -w, len, w * 2);
      ctx.rotate(-Math.atan2(ch.dy, ch.dx)); ctx.translate(-e.x, -e.y);
    }
    // Grito: círculo que se cierra sobre el Behemot.
    if (bs.scream.state === 'charge' && B.scream) {
      const k = 1 - bs.scream.t / B.scream.charge;
      ctx.strokeStyle = `rgba(255,138,106,${0.3 + 0.5 * k})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(e.x, e.y, B.scream.range * (1 - 0.5 * k), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  },
};

// La habilidad "bossFx" del cuerpo del jefe solo dibuja los avisos (la lógica está en G.AI.boss -> G.Boss.update).
G.EnemyAbilities.bossFx = {
  update() {},
  draw(ctx, e, game) { G.Boss.draw(ctx, e, game); },
};

;

// ---- js/bosses/shapes.js ----
// Formas vectoriales de los jefes y sus partes (se añaden a G.EnemyShapes). Frente = +x.
Object.assign(G.EnemyShapes, {
  // Leviatán: algo entre una manta y un insecto (radio ~300).
  leviatan(ctx, e, col, t) {
    const r = e.radius;
    ctx.fillStyle = '#1c0f2a'; ctx.strokeStyle = col; ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(r * 0.95, 0);
    ctx.quadraticCurveTo(r * 0.5, -r * 0.45, r * 0.05, -r * 1.0);
    ctx.quadraticCurveTo(-r * 0.4, -r * 0.8, -r * 0.95, -r * 0.55);
    ctx.quadraticCurveTo(-r * 0.7, 0, -r * 0.95, r * 0.55);
    ctx.quadraticCurveTo(-r * 0.4, r * 0.8, r * 0.05, r * 1.0);
    ctx.quadraticCurveTo(r * 0.5, r * 0.45, r * 0.95, 0);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Costillas
    ctx.strokeStyle = 'rgba(192,74,255,0.35)'; ctx.lineWidth = 3;
    for (let i = -3; i <= 3; i++) {
      ctx.beginPath(); ctx.moveTo(r * 0.55, i * r * 0.05);
      ctx.quadraticCurveTo(0, i * r * 0.28, -r * 0.8, i * r * 0.17); ctx.stroke();
    }
    // Cola
    ctx.strokeStyle = col; ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(-r * 0.9, 0); ctx.quadraticCurveTo(-r * 1.15, Math.sin(t * 2) * r * 0.1, -r * 1.35, 0); ctx.stroke();
  },

  // Behemot: más corpulento, con tres lóbulos.
  behemot(ctx, e, col, t) {
    const r = e.radius;
    ctx.fillStyle = '#2a140e'; ctx.strokeStyle = col; ctx.lineWidth = 5;
    ctx.beginPath();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2, k = (i % 4 === 0 ? 1.0 : 0.82) * (i === 0 ? 1.05 : 1);
      const x = Math.cos(a) * r * k, y = Math.sin(a) * r * k * 0.95;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,122,58,0.35)'; ctx.lineWidth = 4;
    for (const [x, y] of [[r * 0.59, 0], [-r * 0.24, -r * 0.53], [-r * 0.24, r * 0.53]]) { ctx.beginPath(); ctx.arc(x, y, r * 0.3, 0, Math.PI * 2); ctx.stroke(); }
    ctx.strokeStyle = col; ctx.lineWidth = 8;
    ctx.beginPath(); ctx.moveTo(-r * 0.85, 0); ctx.lineTo(-r * 1.2 - Math.sin(t * 3) * 10, 0); ctx.stroke();
  },

  // Placa de blindaje (hexágono).
  placa(ctx, e, col) {
    const r = e.radius;
    ctx.fillStyle = '#241833'; ctx.strokeStyle = col; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.18)'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(-r * 0.6, 0); ctx.lineTo(r * 0.6, 0); ctx.moveTo(-r * 0.3, -r * 0.5); ctx.lineTo(r * 0.3, r * 0.5); ctx.stroke();
  },

  // Caparazón: roca irregular.
  caparazon(ctx, e, col) {
    const r = e.radius;
    ctx.fillStyle = '#2b2438'; ctx.strokeStyle = col; ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2, k = i % 3 ? 1 : 0.9; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r * k, Math.sin(a) * r * k); }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.14)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-r * 0.5, -r * 0.2); ctx.lineTo(0, r * 0.1); ctx.lineTo(r * 0.2, r * 0.55); ctx.moveTo(0, r * 0.1); ctx.lineTo(r * 0.55, -r * 0.35); ctx.stroke();
  },

  // Núcleo: orbe que late; se ilumina cuando está expuesto.
  nucleo(ctx, e, col, t) {
    const r = e.radius, open = e.open, k = 0.5 + 0.5 * Math.sin(t * (open ? 10 : 3));
    ctx.fillStyle = open ? '#fff0b8' : '#3a1020';
    ctx.strokeStyle = col; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(0, 0, r * (0.85 + 0.1 * k), 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = open ? '#ffb040' : col;
    ctx.beginPath(); ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2); ctx.fill();
    if (!open) {   // cerrado: cubierto por una malla de líneas
      ctx.strokeStyle = 'rgba(0,0,0,0.5)'; ctx.lineWidth = 3;
      for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(-r, i * r * 0.35); ctx.lineTo(r, i * r * 0.35); ctx.stroke(); }
    }
  },

  // Progenitora: masa orgánica enorme con venas y lóbulos (radio 560-700).
  progenitora(ctx, e, col, t) {
    const r = e.radius;
    ctx.fillStyle = '#1a0a1c'; ctx.strokeStyle = col; ctx.lineWidth = 6;
    ctx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI * 2, k = 0.88 + 0.12 * Math.sin(a * 5 + t * 0.6) + (i % 2 ? 0 : 0.04);
      const x = Math.cos(a) * r * k, y = Math.sin(a) * r * k;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.lineWidth = 3;
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2 + 0.3; ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(Math.cos(a + 0.5) * r * 0.5, Math.sin(a + 0.5) * r * 0.5, Math.cos(a) * r * 0.85, Math.sin(a) * r * 0.85); ctx.stroke(); }
    ctx.fillStyle = col; ctx.globalAlpha = 0.15 + 0.1 * Math.sin(t * 2);
    ctx.beginPath(); ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2); ctx.fill(); ctx.globalAlpha = 1;
  },
});

;

// ---- js/mission/waves.js ----
// Sistema de oleadas: composición, retardos y puntos de aparición fuera de pantalla.
// Una oleada: { groups: [{ type, count, delay }], timeout, clearAt, after }
//   delay   : s desde el inicio de la oleada hasta que aparece ese grupo
//   timeout : s máximos antes de pasar a la siguiente aunque queden enemigos (por defecto 45)
//   clearAt : se da por superada cuando quedan <= clearAt enemigos de la oleada (por defecto 0)
//   after   : pausa antes de la siguiente (por defecto 4 s)
// Un conjunto (G.data.waveSets) puede ser una lista fija ({ waves: [...] }) o infinito ({ generator: 'arena' }).
G.data = G.data || {};

// (Las misiones pueden añadir sus propios conjuntos en js/data/missions/, que se cargan antes que este archivo.)
G.data.waveSets = Object.assign(G.data.waveSets || {}, {
  // Modo arena: oleadas infinitas con presupuesto creciente; los tipos se desbloquean poco a poco.
  arena: { generator: 'arena', firstDelay: 20 },

  // Nivel 1 "Señal perdida": 6 oleadas de Strains, con Espinas desde la 3ª (DISENO.md 6).
  m01: {
    firstDelay: 3,
    waves: [
      { groups: [{ type: 'strain', count: 6 }, { type: 'strain', count: 6, delay: 4 }] },
      { groups: [{ type: 'strain', count: 8 }, { type: 'strain', count: 8, delay: 5 }] },
      { groups: [{ type: 'strain', count: 8 }, { type: 'espina', count: 2, delay: 2 }, { type: 'strain', count: 8, delay: 6 }] },
      { groups: [{ type: 'espina', count: 3 }, { type: 'strain', count: 10, delay: 3 }, { type: 'strain', count: 10, delay: 8 }] },
      { groups: [{ type: 'strain', count: 12 }, { type: 'espina', count: 4, delay: 4 }, { type: 'strain', count: 12, delay: 9 }] },
      { groups: [{ type: 'strain', count: 14 }, { type: 'espina', count: 4, delay: 3 }, { type: 'strain', count: 14, delay: 6 },
        { type: 'espina', count: 3, delay: 10 }], clearAt: 0, timeout: 60 },
    ],
  },
});

// Coste de cada tipo para el generador de arena y oleada a partir de la cual aparece.
G.data.arenaCosts = {
  strain: [1, 1], espina: [2, 1], cardo: [4, 2], parasito: [1, 3], lumen: [4, 3], sembrador: [5, 4],
  marcador: [4, 4], vortice: [6, 5], acechador: [4, 5], egida: [5, 6], medula: [5, 6], arpon: [7, 7],
  bulbo: [6, 7], hidra: [9, 8],
};

G.WaveDirector = class {
  // setId null o desconocido: director vacío y apagado (misiones antes de que su guion arranque oleadas).
  constructor(setId) {
    this.setId = G.data.waveSets[setId] ? setId : null;
    this.set = G.data.waveSets[setId] || { waves: [] };
    this.enabled = !!this.setId;
    this.allyTarget = null;      // aliado de misión al que va una parte de los enemigos (defensa/escolta)
    this.allyFrac = 0;
    this.index = 0;              // oleada actual (0 = primera)
    this.state = 'waiting';      // waiting | running | done
    this.t = this.set.firstDelay !== undefined ? this.set.firstDelay : 5;
    this.queue = [];
    this.elapsed = 0;
    this.members = [];           // enemigos de la oleada en curso
    this.wave = null;
  }

  get number() { return this.index + 1; }
  get total() { return this.set.waves ? this.set.waves.length : Infinity; }
  get remaining() { return this.members.filter((e) => e.alive).length + this.queue.reduce((s, g) => s + g.count, 0); }
  get done() { return this.state === 'done'; }

  getWave(i) {
    if (this.set.waves) return this.set.waves[i];
    return G.WaveDirector.generators[this.set.generator](i);
  }

  update(dt, game) {
    if (!this.enabled || !this.setId || this.state === 'done' || !game.player.alive) return;
    if (this.state === 'waiting') {
      this.t -= dt;
      if (this.t <= 0) this.startWave(game);
      return;
    }
    // running
    this.elapsed += dt;
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const g = this.queue[i];
      if (this.elapsed >= g.delay) { this.spawnGroup(game, g.type, g.count, this.members); this.queue.splice(i, 1); }
    }
    const w = this.wave;
    const alive = this.members.filter((e) => e.alive).length;
    if (this.queue.length === 0 && (alive <= (w.clearAt || 0) || this.elapsed > (w.timeout || 45))) {
      this.index++;
      if (this.set.waves && this.index >= this.set.waves.length) {
        this.state = 'done';
        game.toast('Oleadas superadas', '#9fffb0');
      } else {
        this.state = 'waiting';
        this.t = w.after !== undefined ? w.after : 4;
      }
    }
  }

  startWave(game) {
    this.wave = this.getWave(this.index);
    this.state = 'running';
    this.elapsed = 0;
    this.members = [];
    this.queue = this.wave.groups.map((g, i) => ({ type: g.type, count: g.count, delay: g.delay !== undefined ? g.delay : i * 1.5 }));
    game.toast(`OLEADA ${this.number}${this.set.waves ? '/' + this.total : ''}`, '#ff8a6a');
  }

  // Busca un punto justo fuera de la pantalla, dentro del mapa y libre de asteroides.
  // spread: dispersión del grupo (para que ningún miembro aparezca a la vista).
  spawnPoint(game, spread = 0) {
    const c = game.camera, p = game.player;
    const hw = c.viewW / 2 / c.zoom, hh = c.viewH / 2 / c.zoom;
    // + adelanto máximo de la cámara + margen
    const dist = Math.sqrt(hw * hw + hh * hh) + c.lookAhead + 60 + spread * 1.42;
    for (let t = 0; t < 16; t++) {
      const a = Math.random() * Math.PI * 2;
      const x = p.x + Math.cos(a) * dist, y = p.y + Math.sin(a) * dist;
      if (!game.map || game.map.isFree(x, y, 80)) return { x, y };
    }
    return null;
  }

  // Aparece un grupo (también lo usan las teclas de prueba). out: lista donde apuntar a los miembros.
  spawnGroup(game, type, count, out) {
    const spread = 40 + count * 6;
    const pt = this.spawnPoint(game, spread);
    if (!pt) return [];
    const p = game.player, U = G.util;
    const list = [];
    for (let i = 0; i < count; i++) {
      const e = game.spawnEnemy(type, pt.x + U.rand(-spread, spread), pt.y + U.rand(-spread, spread));
      e.face(p.x, p.y);
      const al = this.allyTarget;
      if (al && al.alive && Math.random() < this.allyFrac) { e.target = al; e.face(al.x, al.y); }
      list.push(e);
      if (out) out.push(e);
    }
    return list;
  }
};

G.WaveDirector.generators = {
  // Presupuesto 8 + 5·n; mezcla los tipos desbloqueados en grupos.
  arena(i) {
    const n = i + 1, budget = 8 + n * 5;
    const avail = Object.entries(G.data.arenaCosts).filter(([, [, from]]) => from <= n);
    const counts = {};
    let left = budget;
    while (left > 0) {
      const opts = avail.filter(([, [cost]]) => cost <= left);
      if (!opts.length) break;
      // Más peso a los tipos recién desbloqueados y a los Strains
      const [type, [cost]] = opts[Math.floor(Math.random() * opts.length)];
      counts[type] = (counts[type] || 0) + 1;
      left -= cost;
    }
    const groups = Object.entries(counts).map(([type, count], k) => ({ type, count, delay: k * 2 }));
    return { groups, timeout: 50 };
  },
};

;

// ---- js/mission/strains.js ----
// Director de Strains (nivel 1): los Strains son siempre el mismo alienígena (mismos stats); solo cambia cómo aparecen.
//   individual : 1 Strain suelto; a veces escondido en un asteroide (el escáner lo revela; si disparas al asteroide
//                revelado, lo destruyes antes de que te persiga; si pasas muy cerca o lo atacas sin escanear, despierta).
//   horda      : varios Strains juntos que se lanzan contra el jugador.
//   dispersos  : un anillo de Strains alrededor que embisten a la vez; se disparan al cruzar filas fijas del mapa.
// Todo aparece en el BORDE de los 11 × 11 cuadros cargados (lejos de la pantalla), nunca junto al jugador.
// Config por defecto en G.data.strainField; la misión la sobrescribe con el paso `strainField`.
G.data = G.data || {};
G.data.strainField = {
  individualEvery: [8, 16],    // s entre Strains individuales
  rockChance: 0.5,             // probabilidad de que el individual esté escondido en un asteroide
  wakeRadius: 350,             // un Strain escondido despierta si el jugador pasa a menos de esto
  alertRadius: 800,            // un Strain atacado despierta a los latentes que tenga cerca
  hordeEvery: [30, 50],        // s entre hordas
  hordeSize: [10, 15],
  disperseCount: 14,           // Strains por evento de dispersos
  disperseAtY: [],             // y de mundo (px) que al cruzarse (hacia abajo) disparan un evento de dispersos
  maxAlive: 60,                // tope de Strains vivos a la vez
};

G.StrainDirector = class {
  constructor(game) {
    this.game = game;
    this.enabled = false;
    this.cfg = null;
    this.tInd = 0; this.tHorde = 0;
    this.prevY = 0;
    this.fired = new Set();
    this.events = 0;           // eventos disparados (las pruebas lo consultan)
  }

  enable(cfg) {
    this.cfg = Object.assign({}, G.data.strainField, cfg || {});
    this.enabled = true;
    const U = G.util;
    this.tInd = U.rand(...this.cfg.individualEvery) * 0.4;
    this.tHorde = U.rand(...this.cfg.hordeEvery) * 0.6;
    this.fired.clear();
    this.prevY = this.game.player.y;
  }

  disable() { this.enabled = false; }

  alive() {
    let n = 0;
    for (const e of this.game.enemies) if (e.alive && e.osc) n++;
    return n + this.game.chunks.dormant.length;
  }

  // Punto en el borde de los cuadros cargados, en la dirección `a` (rad) desde el jugador.
  // null si cae fuera de la zona jugable o sobre un asteroide.
  edgePoint(a) {
    const g = this.game, ch = g.chunks, m = g.map, c = G.data.world.cell, R = G.data.world.activeRadius;
    const dx = Math.cos(a), dy = Math.sin(a), k = (R * c + c * 0.25) / Math.max(Math.abs(dx), Math.abs(dy));
    const x = (ch.pcx + 0.5) * c + dx * k, y = (ch.pcy + 0.5) * c + dy * k;
    if (x < m.minX + 400 || y < m.minY + 400 || x > m.maxX - 400 || y > m.maxY - 400) return null;
    return m.isFree(x, y, 40) ? { x, y } : null;
  }

  randomEdge() {
    for (let t = 0; t < 12; t++) { const p = this.edgePoint(Math.random() * Math.PI * 2); if (p) return p; }
    return null;
  }

  spawn(x, y, opts = {}) {
    const g = this.game, e = g.spawnEnemy('strain', x, y);
    if (opts.tag) e.tag = opts.tag;
    e.face(g.player.x, g.player.y);
    if (opts.rock) {
      e.awake = false; e.wakeRadius = (this.cfg || G.data.strainField).wakeRadius; e.rock = opts.rock; opts.rock.host = e;
    }
    return e;
  }

  // 1 Strain suelto: en el espacio o escondido en un asteroide del borde de la zona cargada.
  individual() {
    const g = this.game, p = g.player, ch = g.chunks;
    if (Math.random() < this.cfg.rockChance) {
      const cand = [];
      for (const a of g.map.asteroids) {
        if ((a.host && a.host.alive && a.host.rock === a) || a.ice || !ch.activeAt(a.x, a.y)) continue;   // ocupado por un Strain vivo
        const d = G.vec.dist(p.x, p.y, a.x, a.y);
        if (d > 1800 && d < 2900) cand.push(a);
      }
      if (cand.length) {
        const a = cand[Math.floor(Math.random() * cand.length)];
        this.spawn(a.x, a.y, { rock: a });
        this.events++;
        return true;
      }
    }
    const pt = this.randomEdge();
    if (!pt) return false;
    this.spawn(pt.x, pt.y);
    this.events++;
    return true;
  }

  // Strains escondidos en asteroides libres a entre min y max px del jugador (nivel 2: los muestra el escáner).
  hidden(count, min = 500, max = 1600) {
    const g = this.game, p = g.player, cand = [];
    for (const a of g.map.asteroids) {
      if ((a.host && a.host.alive && a.host.rock === a) || a.ice) continue;
      const d = G.vec.dist(p.x, p.y, a.x, a.y);
      if (d > min && d < max && g.map.inPlayable(a.x, a.y)) cand.push(a);
    }
    let n = 0;
    while (n < count && cand.length) { const a = cand.splice(Math.floor(Math.random() * cand.length), 1)[0]; this.spawn(a.x, a.y, { rock: a }); n++; }
    if (n) this.events++;
    return n;
  }

  horde() {
    const pt = this.randomEdge();
    if (!pt) return false;
    const [lo, hi] = this.cfg.hordeSize, n = G.util.randInt(lo, hi);
    for (let i = 0; i < n; i++) this.spawn(pt.x + G.util.rand(-90, 90), pt.y + G.util.rand(-90, 90));
    this.events++;
    return true;
  }

  // Emboscada: Strains PERSEGUIDORES cerca del jugador (entre min y max px), no en el borde. Persiguen unos segundos y luego oscilan.
  ambush(count, min = 900, max = 1500, tag = null, chaseFrac = 1, silent = false) {
    const g = this.game, p = g.player, m = g.map, U = G.util;
    let n = 0;
    for (let i = 0; i < count; i++) {
      for (let t = 0; t < 12; t++) {
        const a = Math.random() * Math.PI * 2, d = U.rand(min, max);
        const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
        if (!m.inPlayable(x, y) || !m.isFree(x, y, 40)) continue;
        const e = this.spawn(x, y, { tag });
        e.rushLeft = U.randInt(2, 3);
        // perseguidor un buen rato; con chaseFrac < 1 el resto arranca ya como precipitador (embestidas) y no muere antes de mostrarlo
        if (Math.random() < chaseFrac) { e.mode = 1; e.modeT = U.rand(6, 10); } else { e.mode = 2; e.rushCd = U.rand(0, 0.6); }
        n++;
        break;
      }
    }
    this.events++;
    if (n && !silent) g.toast('¡Contactos hostiles muy cerca!', '#ff6a6a');
    return n;
  }

  // Anillo de Strains en todas direcciones, todos directos a chocar con el jugador.
  dispersed(count = this.cfg.disperseCount) {
    const a0 = Math.random() * Math.PI * 2;
    let n = 0;
    for (let i = 0; i < count; i++) {
      const pt = this.edgePoint(a0 + (i / count) * Math.PI * 2 + G.util.rand(-0.12, 0.12));
      if (pt) { this.spawn(pt.x, pt.y); n++; }
    }
    this.events++;
    return n;
  }

  update(dt) {
    if (!this.enabled) return;
    const g = this.game, p = g.player, U = G.util, C = this.cfg;
    if (!p.alive) return;
    const full = this.alive() >= C.maxAlive;
    this.tInd -= dt; this.tHorde -= dt;
    if (this.tInd <= 0) { this.tInd = U.rand(...C.individualEvery); if (!full) this.individual(); }
    if (this.tHorde <= 0) { this.tHorde = U.rand(...C.hordeEvery); if (!full) this.horde(); }
    for (const y of C.disperseAtY) {
      if (this.fired.has(y)) continue;
      if (this.prevY < y && p.y >= y) {
        this.fired.add(y);
        if (this.dispersed()) g.toast('¡Contactos en todas direcciones!', '#ff6a6a');
      }
    }
    this.prevY = p.y;
  }

  // Un Strain recibe daño: los latentes cercanos lo notan y despiertan.
  alert(src) {
    const g = this.game, R = (this.cfg || G.data.strainField).alertRadius;
    for (const e of g.enemies) {
      if (e === src || !e.alive || !e.osc || e.awake) continue;
      if (G.vec.dist(e.x, e.y, src.x, src.y) < R) e.emerge(g);
    }
  }

  // El jugador dispara a un asteroide que esconde un Strain.
  hitHost(ast) {
    const g = this.game, e = ast.host;
    if (!e || !e.alive || !e.rock) { ast.host = null; return; }
    ast.host = null;
    this.alert(e);
    if (e.scanT > 0) e.die(g, true);   // revelado por el escáner: cae antes de despertar
    else e.emerge(g);                  // sin escanear: lo despiertas
  }
};

;

// ---- js/mission/dialogue.js ----
// Radio (DISENO.md 7): cuadro abajo al centro con retrato de texto y efecto de máquina de escribir.
// No pausa el juego, salvo las líneas de una escena (play(..., { scene: true })), que congelan la acción.
// Enter completa la línea o pasa a la siguiente.
G.data = G.data || {};

// Personajes de la radio. face: retrato de texto (5 líneas).
G.data.speakers = {
  ofelia:   { name: 'Cmdte. Blommor', color: '#ffd36b', face: [' ▄█▀▀█▄ ', '▐ ▀  ▀ ▌', '▐  ──  ▌', ' ▀▄▄▄▄▀ ', ' ▐█★██▌ '] },
  piloto:  { name: 'Cap. Lendin',   color: '#8fd3ff', face: [' ▄▀▀▀▀▄ ', '▐██████▌', '▐▒▒▒▒▒▒▌', ' ▀▄▄▄▄▀ ', ' ▐████▌ '] },
  okafor:  { name: 'Dra. Okafor',  color: '#9fffb0', face: [' ▄▀▀▀▀▄ ', '▐(o)(o)▌', '▐  ◡   ▌', ' ▀▄▄▄▄▀ ', ' ▐░░░░▌ '] },
  vidal:   { name: 'Dr. Vidal',    color: '#c99bff', face: [' ▄▀▀▀▄▖ ', '▐ ×  ° ▌', '▐  ~~  ▌', ' ▀▄▄▄▄▀ ', ' ▐▓▓▓▓▌ '] },
  icaro:   { name: 'Lanzadera Ícaro', color: '#6fb7ff', face: ['  ▄██▄  ', ' ▐▀▀▀▀▌ ', '▄██████▄', ' ▀▌  ▐▀ ', '  ▀  ▀  '] },
  vega:    { name: 'Piloto Vega', color: '#ffd36b', face: [' ▄▀▀▀▀▄ ', '▐ ◉  ◉ ▌', '▐  ▬▬  ▌', ' ▀▄▄▄▄▀ ', ' ▐▒▒▒▒▌ '] },
  halcon:  { name: 'Halcón-3',     color: '#9fffb0', face: ['  ▄██▄  ', ' ▐████▌ ', '▐██▀▀██▌', ' ▐████▌ ', '  ▀██▀  '] },
  asil:    { name: 'Asil', color: '#9fffb0', face: ['  ▄▀▀▄  ', ' ▐◉  ◉▌ ', ' ▐ ▾▾ ▌ ', '  ▀▄▄▀  ', '  ░░░░  '] },
  desconocido: { name: '??? (señal no humana)', color: '#c99bff', face: ['  ░░░░  ', ' ░ ◦◦ ░ ', ' ░  ▽ ░ ', '  ░░░░  ', '   ░░   '] },
  marco:   { name: 'Marco Rosso',   color: '#ffb36b', face: [' ▄▀▀▀▀▄ ', '▐ ■  ■ ▌', '▐  ──  ▌', ' ▀▄▄▄▄▀ ', ' ▐▓▓▓▓▌ '] },
  liza:    { name: 'Liza Coleman',  color: '#ff9fd0', face: [' ▄▀▀▀▀▄ ', '▐ ◦  ◦ ▌', '▐  ‿‿  ▌', ' ▀▄▄▄▄▀ ', ' ▐░░░░▌ '] },
  farlon:  { name: 'Ing. Farlon',  color: '#ffd9a0', face: [' ▄▀▀▀▀▄ ', '▐ ▀  ▀ ▌', '▐ ═══  ▌', ' ▀▄▄▄▄▀ ', ' ▐▒██▒▌ '] },
  giovanni: { name: 'Giovanni Rocha', color: '#ffc46b', face: [' ▄▀▀▀▀▄ ', '▐ ●  ● ▌', '▐  ▂▂  ▌', ' ▀▄▄▄▄▀ ', ' ▐▒▒▒▒▌ '] },
  obregon: { name: 'Obregon (transporte)', color: '#d0b070', face: ['▄▄████▄▄', '█▀▀▀▀▀▀█', '█ ▄  ▄ █', '█▄▄▄▄▄▄█', ' ▀▀  ▀▀ '] },
  sistema: { name: 'Sistema',      color: '#ff8a6a', face: ['┌──────┐', '│ ▓▓▓▓ │', '│ ░░░░ │', '│ ▓▓▓▓ │', '└──────┘'] },
};

// Tiempos de la radio (todos los diálogos). Una línea dura  texto/speed s escribiéndose + holdBase + texto·holdPerChar s en pantalla.
// Una línea concreta puede fijar su tiempo en pantalla con un tercer elemento: ['quién', 'texto', segundos_en_pantalla].
G.data.dialogueTiming = { speed: 45, holdBase: 1.4, holdPerChar: 0.028 };

G.Dialogue = class {
  // Duración total estimada de una línea (escribirse + permanecer), sin que el jugador la salte con Enter.
  static duration(text, hold) {
    const T = G.data.dialogueTiming;
    return text.length / T.speed + (typeof hold === 'number' ? hold : T.holdBase + text.length * T.holdPerChar);
  }

  constructor() {
    this.queue = [];
    this.cur = null;
    this.chars = 0;       // caracteres escritos de la línea actual
    this.hold = 0;        // s que lleva la línea completa en pantalla
    this.total = 0;       // líneas encoladas desde el principio
    this.finished = 0;    // líneas terminadas desde el principio
    this.speed = G.data.dialogueTiming.speed;   // caracteres/s
  }

  // lines: [[quién, texto], ...] o [{ who, text }]. Devuelve el número de línea con el que termina este bloque
  // (el bloque ha terminado cuando finished >= ese número).
  play(lines, opts = {}) {
    for (const l of lines) {
      const [who, raw, hold] = Array.isArray(l) ? l : [l.who, l.text, l.hold];
      const text = G.Touch ? G.Touch.text(raw) : raw;   // en móvil, sin nombres de teclas
      this.queue.push({ who, text, hold: typeof hold === 'number' ? hold : undefined, scene: !!opts.scene });
      this.total++;
    }
    return this.total;
  }

  get active() { return !!this.cur || this.queue.length > 0; }
  get scene() { return !!(this.cur ? this.cur.scene : this.queue.length && this.queue[0].scene); }

  holdTime(line) {
    const T = G.data.dialogueTiming;
    return line.hold !== undefined ? line.hold : T.holdBase + line.text.length * T.holdPerChar;
  }

  // Salta el resto del bloque: descarta la línea actual y las encoladas hasta que `finished` llegue a n.
  skipTo(n) {
    while (this.finished < n) {
      if (this.cur) { this.cur = null; this.finished++; }
      else if (this.queue.length) { this.queue.shift(); this.finished++; }
      else break;
    }
  }

  // Segundos estimados hasta que `finished` llegue a n (línea actual + encoladas), sin que el jugador salte líneas.
  timeUntil(n) {
    let t = 0, k = this.finished;
    if (this.cur && k < n) {
      const c = this.cur;
      t += Math.max(0, (c.text.length - this.chars) / this.speed) + Math.max(0, this.holdTime(c) - this.hold);
      k++;
    }
    for (const l of this.queue) { if (k >= n) break; t += l.text.length / this.speed + this.holdTime(l); k++; }
    return t;
  }

  update(dt, input) {
    if (!this.cur) {
      if (!this.queue.length) return;
      this.cur = this.queue.shift(); this.chars = 0; this.hold = 0;
    }
    const c = this.cur, len = c.text.length;
    if (input && input.pressed('Enter')) {
      if (this.chars < len) this.chars = len; else this.hold = Infinity;
    }
    if (this.chars < len) { this.chars = Math.min(len, this.chars + this.speed * dt); return; }
    this.hold += dt;
    if (this.hold >= this.holdTime(c)) { this.cur = null; this.finished++; }
  }

  // Termina todo lo pendiente (p. ej. al acabar la misión).
  clear() {
    this.finished = this.total;
    this.queue.length = 0;
    this.cur = null;
  }

  draw(ctx, cam, time) {
    const c = this.cur;
    if (!c) return;
    const sp = G.data.speakers[c.who] || { name: c.who, color: '#e8f0ff', face: [] };
    const touch = !!(G.Touch && G.Touch.active);
    ctx.font = '14px Consolas, monospace';
    let w, h = 104, x, y;
    if (touch) {
      // Entre los dos joysticks; si no hay sitio, arriba bajo el objetivo. Crece si el texto necesita más líneas.
      const k = G.HUD.k || 1, B = G.Touch.band(120 * k);
      w = Math.min(620, (B.x1 - B.x0) / k);
      const low = w >= 340;
      if (!low) w = Math.min(520, cam.viewW - 40);
      h = Math.max(92, 40 + G.UI.wrap(ctx, c.text, w - 124).length * 17);
      x = Math.round(low ? (B.x0 / k + (B.x1 - B.x0) / k / 2) - w / 2 : cam.viewW / 2 - w / 2);
      y = low ? cam.viewH - h - 8 : 84;
    } else {
      const reserved = G.Minimap.R * 2 + G.Minimap.margin * 2;
      w = Math.max(Math.min(320, cam.viewW - 16), Math.min(760, cam.viewW - reserved * 2));
      h = Math.max(h, 40 + G.UI.wrap(ctx, c.text, w - 124).length * 17);   // ventanas estrechas: más líneas
      // En pantallas bajas va pegado abajo para no tapar la nave, que está en el centro.
      x = Math.round(cam.viewW / 2 - w / 2); y = cam.viewH - h - (cam.viewH < 500 ? 8 : 64);
    }
    ctx.save();
    if (c.scene) {
      // Escena: bandas de cine arriba y abajo
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(0, 0, cam.viewW, 46);
      ctx.fillRect(0, cam.viewH - 46, cam.viewW, 46);
    }
    ctx.fillStyle = 'rgba(4,10,22,0.86)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = sp.color;
    ctx.globalAlpha = 0.6;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.globalAlpha = 1;

    // Retrato de texto
    ctx.fillStyle = 'rgba(255,255,255,0.04)';
    ctx.fillRect(x + 8, y + 8, 88, 88 - (h < 104 ? 12 : 0));
    ctx.font = '13px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = sp.color;
    const flick = Math.sin(time * 30) > 0.92 ? 0.6 : 1; // interferencia de radio
    ctx.globalAlpha = flick;
    sp.face.forEach((line, i) => ctx.fillText(line, x + 52, y + 14 + i * 15));
    ctx.globalAlpha = 1;

    // Nombre y texto
    ctx.textAlign = 'left';
    ctx.font = 'bold 13px Consolas, monospace';
    ctx.fillText(sp.name.toUpperCase(), x + 108, y + 12);
    ctx.font = '14px Consolas, monospace';
    ctx.fillStyle = '#e8f0ff';
    const shown = c.text.slice(0, Math.floor(this.chars));
    const lines = G.UI.wrap(ctx, shown, w - 124);
    lines.forEach((l, i) => ctx.fillText(l, x + 108, y + 32 + i * 17));
    if (this.chars >= c.text.length && Math.sin(time * 6) > 0) {
      ctx.fillStyle = '#9fb3d9';
      ctx.font = '10px Consolas, monospace';
      ctx.textAlign = 'right';
      ctx.fillText(touch ? 'Toca ▶' : 'Enter ▶', x + w - 8, y + h - 16);
    }
    ctx.restore();
  }
};

;

// ---- js/mission/allies.js ----
// Aliados de misión: cosas que hay que defender o escoltar (cápsulas de supervivientes, lanzaderas...).
// Los enemigos pueden tomarlos como objetivo (Enemy.target, ver G.AI.targetOf): los persiguen, les disparan y
// los embisten. El jugador no les hace daño. Viven en game.allies.
// Es la base de los `game.targets` que necesitarán las misiones de defensa y escolta de la Fase 7.
G.data = G.data || {};
G.data.allyKinds = {
  capsule: { radius: 22, hp: 300, color: '#9fffb0' },
  shuttle: { radius: 34, hp: 450, color: '#6fb7ff' },
  pod:     { radius: 16, hp: 220, color: '#ffd36b' },
  freighter: { radius: 38, hp: 700, color: '#d0b070' },
  // Asil guionizada (misión 9): lucha junto al jugador. La invocación completa con la tecla C llega en la Fase 9.
  asil:    { radius: 18, hp: 1500, color: '#f0f4ff', follow: { dist: 240, speed: 380 },
    guns: { range: 850, dmg: 9, interval: 0.2, speed: 900, color: '#d8e8ff' },
    lance: { range: 950, dmg: 35, interval: 1.6, speed: 1100, color: '#9fffb0' } },
  // Caza del escuadrón humano (misión 17): acompaña al jugador y dispara.
  wing:    { radius: 14, hp: 300, color: '#8fd3ff', follow: { dist: 420, speed: 330 },
    guns: { range: 800, dmg: 8, interval: 0.28, speed: 800, color: '#8fd3ff' } },
  // Caza de escolta (misión 3): orbita alrededor de otro aliado (`guard`, p. ej. el Obregon) y dispara a los hostiles. Puede morir.
  escort:  { radius: 15, hp: 300, color: '#8fd3ff', follow: { dist: 230, speed: 420 },
    guns: { range: 850, dmg: 7, interval: 0.3, speed: 800, color: '#8fd3ff' } },
  // Estación con torretas aliadas (Halcón-3): dispara al enemigo más cercano dentro de `range`.
  base:    { radius: 80, hp: 5000, color: '#9fffb0', guns: { range: 950, dmg: 11, interval: 0.16, speed: 800, color: '#9fffb0' } },
};

G.MissionAlly = class {
  // o: { id, kind, label, x, y, hp }
  constructor(o) {
    const K = G.data.allyKinds[o.kind] || G.data.allyKinds.capsule;
    this.id = o.id;
    this.kind = o.kind || 'capsule';
    this.label = o.label || 'Aliado';
    this.color = o.color || K.color;
    this.x = this.prevX = o.x; this.y = this.prevY = o.y;
    this.vx = 0; this.vy = 0;
    this.angle = o.angle || 0;
    this.radius = K.radius;
    this.hitRadius = K.radius;
    this.maxHp = this.hp = o.hp || K.hp;
    this.alive = true;
    this.docked = false;   // se fue sin daño (acoplada, a salvo)
    this.flash = 0;
    this.path = null; this.pathI = 0; this.speed = 0; this.leash = 650; this.waiting = false;
    this.warnT = 0;
    this.gunCd = 0;
    this.lanceCd = 0;
    this.guard = o.guard || null;   // id del aliado al que escolta (si no, orbita al jugador)
    this.orbit = o.orbit !== undefined ? o.orbit : K.follow ? Math.random() * Math.PI * 2 : 0;   // seguidor (Asil, escuadrón): ángulo de su órbita
  }

  takeDamage(amount, game) {
    if (!this.alive) return;
    if (this.immune) return;   // inmune (animación de salida)
    this.hp -= amount;
    this.flash = 0.08;
    if (this.kind === 'asil') {   // Asil no muere: se retira herida (y entra en enfriamiento) o se recupera si está siempre presente
      if (this.hp <= 0) {
        this.hp = this.maxHp * 0.3;
        if (game.asil && game.asil.ally === this) game.asil.retire(game, 'Asil se retira herida', true);
        else this.leave(game, 'Asil se retira');
      }
      return;
    }
    if (this.warnT <= 0 && this.hp < this.maxHp * 0.5) { game.toast(`¡${this.label} en peligro!`, '#ff8a6a'); this.warnT = 8; }
    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
      game.particles.explosion(this.x, this.y, 2.2, this.color);
      game.particles.explosion(this.x, this.y, 1.3, '#ffb45e');
      game.camera.shake(0.5);
      if (this.kind === 'escort') game.toast(`${this.label} ha caído`, '#ff6a6a');
    }
  }

  // Sale de escena a salvo (acoplada o saltando).
  leave(game, msg) {
    if (!this.alive) return;
    this.alive = false;
    this.docked = true;
    game.particles.emit(this.x, this.y, 0, 0, 0.5, 60, this.color, 'ring', 0);
    game.particles.burst(this.x, this.y, 16, 60, 220, 0.5, 2, this.color, 'spark');
    if (msg) game.toast(msg, '#9fffb0');
  }

  update(dt, game) {
    this.prevX = this.x; this.prevY = this.y;
    if (this.flash > 0) this.flash -= dt;
    if (this.warnT > 0) this.warnT -= dt;
    const K = G.data.allyKinds[this.kind] || {};
    if (K.follow) {
      // Orbita alrededor del jugador y dispara a los enemigos cercanos.
      const g0 = this.guard && game.ally(this.guard), p = g0 && g0.alive ? g0 : game.player;   // ancla: el aliado escoltado o el jugador
      this.orbit += dt * 0.7;
      const gx = p.x + Math.cos(this.orbit) * K.follow.dist, gy = p.y + Math.sin(this.orbit) * K.follow.dist;
      const dx = gx - this.x, dy = gy - this.y, d = Math.sqrt(dx * dx + dy * dy) || 1, sp = Math.min(K.follow.speed * (this.burst ? 4 : 1), d * 3);   // burst: motor de pulsos
      this.vx += ((dx / d) * sp - this.vx) * Math.min(1, dt * 3);
      this.vy += ((dy / d) * sp - this.vy) * Math.min(1, dt * 3);
      this.x += this.vx * dt; this.y += this.vy * dt;
      this.fireGuns(dt, game);
      this.angle = G.util.turnTowards(this.angle, this.gunAngle !== undefined && this.gunCd > 0 ? this.gunAngle : Math.atan2(this.vy, this.vx), 6 * dt);
      return;
    }
    if (!this.path || this.pathI >= this.path.length) { this.vx *= 0.95; this.vy *= 0.95; }
    else {
      // Escolta: avanza por la ruta si el jugador está cerca; si no, espera.
      const p = game.player, wp = this.path[this.pathI];
      this.waiting = !p.alive || G.vec.dist(p.x, p.y, this.x, this.y) > this.leash;
      const dx = wp.x - this.x, dy = wp.y - this.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      const sp = this.waiting ? 0 : this.speed;
      this.vx += ((dx / d) * sp - this.vx) * Math.min(1, dt * 2);
      this.vy += ((dy / d) * sp - this.vy) * Math.min(1, dt * 2);
      if (d < 60) this.pathI++;
      if (Math.hypot(this.vx, this.vy) > 10) this.angle = G.util.turnTowards(this.angle, Math.atan2(this.vy, this.vx), 1.5 * dt);
    }
    this.x += this.vx * dt; this.y += this.vy * dt;
    if (game.map && this.kind !== 'base') game.map.collideEnemy(this);
    this.fireGuns(dt, game);
  }

  // Lanza de luz de Asil: perfora a todos los enemigos de su línea (35 de daño a cada uno).
  fireLance(dt, game, L) {
    this.lanceCd -= dt;
    if (this.lanceCd > 0) return;
    let best = null, bd = L.range;
    for (const e of game.enemies) {
      if (!e.alive || e.holo || e.attached || e.ghost) continue;
      const d = G.vec.dist(this.x, this.y, e.x, e.y) - e.radius;
      if (d < bd) { bd = d; best = e; }
    }
    if (!best) { this.lanceCd = 0.2; return; }
    this.lanceCd = L.interval;
    const a = Math.atan2(best.y - this.y, best.x - this.x);
    const b = game.projectiles.spawn(this.x + Math.cos(a) * 24, this.y + Math.sin(a) * 24, a, L.speed, L.dmg, L.range * 1.2, 7, L.color, G.TEAM_PLAYER, 60);
    b.pierce = true;
    game.particles.emit(this.x + Math.cos(a) * 24, this.y + Math.sin(a) * 24, 0, 0, 0.15, 24, L.color, 'flash', 0);
  }

  // Torretas aliadas (kind con `guns`): disparan al enemigo vivo más cercano a su alcance.
  fireGuns(dt, game) {
    const K = G.data.allyKinds[this.kind], Gn = K && K.guns;
    if (K && K.lance && this.alive) this.fireLance(dt, game, K.lance);
    if (!Gn || !this.alive) return;
    this.gunCd -= dt;
    if (this.gunCd > 0) return;
    let best = null, bd = Gn.range;
    for (const e of game.enemies) {
      if (!e.alive || e.holo || e.attached) continue;
      const d = G.vec.dist(this.x, this.y, e.x, e.y) - e.radius;
      if (d < bd) { bd = d; best = e; }
    }
    if (!best) { this.gunCd = 0.15; return; }
    this.gunCd = Gn.interval;
    const t = Math.max(0, bd + best.radius) / Gn.speed;   // puntería con anticipación
    const a = Math.atan2(best.y + best.vy * t - this.y, best.x + best.vx * t - this.x) + G.util.rand(-0.03, 0.03);
    const mx = this.x + Math.cos(a) * (this.radius * 0.8), my = this.y + Math.sin(a) * (this.radius * 0.8);
    game.projectiles.spawn(mx, my, a, Gn.speed, Gn.dmg, Gn.range * 1.1, 3, Gn.color, G.TEAM_PLAYER, 14);
    this.gunAngle = a;
  }

  draw(ctx, alpha, time) {
    if (!this.alive) return;
    const x = this.prevX + (this.x - this.prevX) * alpha, y = this.prevY + (this.y - this.prevY) * alpha;
    const col = this.flash > 0 ? '#ffffff' : this.color, r = this.radius;
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = this.color;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.rotate(this.angle);
    ctx.fillStyle = '#2a3446';
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    if (this.kind === 'asil' || this.kind === 'wing' || this.kind === 'escort') {
      ctx.fillStyle = '#2a3446';
      ctx.beginPath(); ctx.moveTo(r * 1.5, 0); ctx.lineTo(-r * 0.4, -r * 0.55); ctx.lineTo(-r * 1.1, -r * 1.2); ctx.lineTo(-r * 0.7, 0);
      ctx.lineTo(-r * 1.1, r * 1.2); ctx.lineTo(-r * 0.4, r * 0.55); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(-r * 0.1, 0, r * 0.25, 0, Math.PI * 2); ctx.fill();
    } else if (this.kind === 'base') {
      ctx.rotate(-this.angle);
      ctx.fillStyle = '#1f2c3a';
      ctx.beginPath();
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.2; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = col;
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.2; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9, 6, 0, Math.PI * 2); ctx.fill(); }
      ctx.rotate(this.angle);
    } else if (this.kind === 'freighter') {
      ctx.fillRect(-r, -r * 0.5, r * 2, r);
      ctx.strokeRect(-r, -r * 0.5, r * 2, r);
      ctx.fillStyle = col;
      ctx.fillRect(-r * 0.6, -r * 0.3, r * 0.5, r * 0.6); ctx.fillRect(r * 0.1, -r * 0.3, r * 0.5, r * 0.6);
    } else if (this.kind === 'shuttle') {
      ctx.beginPath();
      ctx.moveTo(r * 1.2, 0); ctx.lineTo(r * 0.3, -r * 0.55); ctx.lineTo(-r, -r * 0.6); ctx.lineTo(-r * 0.8, 0);
      ctx.lineTo(-r, r * 0.6); ctx.lineTo(r * 0.3, r * 0.55); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,180,90,0.8)';
      ctx.beginPath(); ctx.arc(-r * 0.95, 0, 5 + Math.random() * 2, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.65, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(time * 4);
      ctx.beginPath(); ctx.arc(r * 0.4, 0, 4, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    // Barra de vida
    const w = r * 2.4, f = Math.max(0, this.hp / this.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x - w / 2, y - r - 14, w, 4);
    ctx.fillStyle = f > 0.35 ? '#5dff8a' : '#ff4a4a';
    ctx.fillRect(x - w / 2, y - r - 14, w * f, 4);
    ctx.font = '11px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = this.color;
    ctx.fillText(this.label, x, y - r - 22);
  }
};

;

// ---- js/mission/mission.js ----
// Motor de misiones (DISENO.md 8): recorre los `steps` de una definición (G.data.missionDefs[id]) en orden.
// Cada tipo de paso (G.MissionSteps) es un objeto con funciones opcionales:
//   start(s, m, g)        al empezar el paso (s = instancia del paso: { def, ... estado propio })
//   update(s, m, g, dt)   cada paso de lógica
//   done(s, m, g)         -> true cuando el paso se ha cumplido
//   failed(s, m, g)       -> texto con el motivo si la misión fracasa por este paso
//   objective(s, m, g)    -> { text, x, y, info, timer } para el HUD (undefined = se mantiene el anterior)
// Los pasos "instantáneos" (spawn, enableRadar, call...) hacen su trabajo en start y terminan en el mismo paso.
//
// Campos comunes de cualquier paso:
//   text        : texto del objetivo (sustituye al que genera el paso)
//   say         : id de diálogo que suena al empezar el paso, sin esperar a que termine
//   checkpoint  : (solo pasos principales) al morir o fracasar se reintenta desde aquí
//
// Definición de misión: { map, steps: [...], dialogues: { id: [[quién, texto], ...] },
//   secondary: [{ id, text, credits, step }], waveSet (opcional: oleadas desde el principio) }
G.Mission = class {
  // from: punto de control (snapshot) desde el que reanudar, o null para empezar de cero.
  constructor(game, def, from = null) {
    this.game = game;
    this.def = def;
    this.steps = def.steps || [];
    this.state = 'running';     // running | victory | defeat
    this.failReason = '';
    this.vars = {};
    this.index = -1;
    this.cur = null;
    this.checkpoint = null;
    this.lastObjective = null;
    this.secondary = (def.secondary || []).map((sd) => ({ def: sd, done: false, inst: null }));
    if (from) this.restore(from);
    for (const sec of this.secondary) {
      if (game.sortie.secondaryDone[sec.def.id]) sec.done = true;
      else { sec.inst = this.make(sec.def.step); this.startInst(sec.inst); }
    }
    this.goto(from ? from.index : 0, !!from);
    this.update(0);
  }

  // --- Instancias de pasos ---
  make(def) {
    const T = G.MissionSteps[def.type];
    if (!T) throw new Error('Tipo de paso de misión desconocido: ' + def.type);
    return { def, T, t: 0 };
  }

  startInst(s) {
    const d = s.def;
    if (d.say) this.say(d.say);
    if (s.T.start) s.T.start(s, this, this.game);
  }

  goto(i, resumed = false) {
    this.index = i;
    const d = this.steps[i];
    if (!d) { this.cur = null; this.win(); return; }
    if (d.checkpoint && !resumed) this.checkpoint = this.snapshot(i);
    if (d.checkpoint && !resumed && i > 0) this.game.toast('Punto de control', '#9fb3d9');
    this.cur = this.make(d);
    this.startInst(this.cur);
  }

  // --- Bucle ---
  update(dt) {
    if (this.state !== 'running') return;
    const g = this.game, P = G.MissionSteps;
    if (!g.player.alive) return;

    for (const sec of this.secondary) {
      if (sec.done || !sec.inst) continue;
      P.tick(sec.inst, this, g, dt);
      if (P.isFailed(sec.inst, this, g)) { sec.inst = null; sec.failed = true; continue; }
      if (P.isDone(sec.inst, this, g)) this.completeSecondary(sec);
    }

    // Los pasos instantáneos encadenan varios en el mismo paso de lógica.
    for (let guard = 0; this.cur && guard < 50; guard++) {
      const s = this.cur;
      P.tick(s, this, g, guard === 0 ? dt : 0);
      if (this.state !== 'running') return;
      const fail = P.isFailed(s, this, g);
      if (fail) { this.fail(fail); return; }
      if (!P.isDone(s, this, g)) break;
      this.goto(this.index + 1);
      if (this.state !== 'running') return;
    }
    if (this.cur) {
      const o = P.objectiveOf(this.cur, this, g);
      if (o !== undefined) this.lastObjective = o;
    }
    // Algunos secundarios añaden su línea al objetivo principal mientras siguen activos (p. ej. "Recogiendo caja negra").
    let obj = this.lastObjective;
    for (const sec of this.secondary) if (!sec.done && sec.inst && sec.inst.T.overlay) obj = sec.inst.T.overlay(sec.inst, this, g, obj);
    g.objective = obj;
  }

  completeSecondary(sec) {
    const g = this.game, d = sec.def;
    sec.done = true;
    sec.inst = null;
    g.sortie.secondaryDone[d.id] = true;
    g.credits += d.credits || 0;
    g.toast(`Objetivo secundario cumplido: ${d.text}${d.credits ? ` (+${d.credits} cr)` : ''}`, '#9fffb0');
  }

  win() {
    if (this.state !== 'running') return;
    this.state = 'victory';
    this.game.onMissionEnd('victory');
  }

  fail(reason) {
    if (this.state !== 'running') return;
    this.state = 'defeat';
    this.failReason = reason;
    this.game.onMissionEnd('defeat', reason);
  }

  // --- Utilidades para los pasos ---
  say(id, opts) {
    const lines = (this.def.dialogues || {})[id];
    if (!lines) { console.warn('Diálogo no encontrado: ' + id); return this.game.dialogue.finished; }
    return this.game.dialogue.play(lines, opts);
  }

  // Resuelve una posición: { x, y } · { poi: 'id', dx, dy } · { ally: 'id' } · 'player'
  pos(a) {
    const g = this.game;
    if (!a || a === 'player') return { x: g.player.x, y: g.player.y };
    let x = a.x, y = a.y;
    if (a.poi) { const p = g.map.poi(a.poi); x = p.x; y = p.y; }
    if (a.ally) { const al = g.ally(a.ally); x = al ? al.x : g.player.x; y = al ? al.y : g.player.y; }
    return { x: x + (a.dx || 0), y: y + (a.dy || 0) };
  }

  // Lo necesario para reanudar desde un paso tras morir o fracasar.
  snapshot(index) {
    const g = this.game, p = g.player;
    return {
      index,
      vars: JSON.parse(JSON.stringify(this.vars)),
      inventory: Object.assign({}, g.inventory),
      radar: g.radarEnabled,
      pois: g.map.pois.filter((q) => q.discovered).map((q) => q.id),
      poiKinds: g.map.pois.map((q) => [q.id, q.kind, q.label]),
      pickups: g.map.pickups.filter((k) => k.alive).map((k) => ({ kind: k.kind, x: k.x, y: k.y, value: k.value, item: k.item, hidden: k.hidden && !k.revealed, weak: k.weak })),
      player: { x: p.x, y: p.y },
      drones: p.dronesGranted ? p.drones.max : 0,
    };
  }

  restore(sn) {
    const g = this.game, p = g.player, map = g.map;
    this.vars = JSON.parse(JSON.stringify(sn.vars));
    delete this.vars.scanFrom;   // el escáner es nuevo (cuenta desde 0)
    g.inventory = Object.assign({}, sn.inventory);
    g.radarEnabled = sn.radar;
    for (const [id, kind, label] of sn.poiKinds) { const q = map.poi(id); if (q) { q.kind = kind; q.label = label; } }
    for (const q of map.pois) q.discovered = sn.pois.includes(q.id);
    map.pickups = [];
    for (const k of sn.pickups) map.addPickup(k.kind, k.x, k.y, k.value, k.item, k.hidden, k.weak);
    p.x = p.prevX = sn.player.x; p.y = p.prevY = sn.player.y;
    if (sn.drones) p.grantDrones(sn.drones);
    g.camera.snapTo(p.x, p.y);
    this.checkpoint = sn;
  }
};

// ------------------------------------------------------------------ Tipos de paso
G.MissionSteps = {
  // Envolturas que aceptan funciones ausentes.
  tick(s, m, g, dt) { s.t += dt; if (s.T.update) s.T.update(s, m, g, dt); },
  isDone(s, m, g) { return s.T.done ? !!s.T.done(s, m, g) : true; },
  isFailed(s, m, g) { return s.T.failed ? s.T.failed(s, m, g) || null : null; },
  objectiveOf(s, m, g) {
    const o = s.T.objective ? s.T.objective(s, m, g) : undefined;
    if (s.def.text && o !== undefined) return Object.assign({ x: null, y: null }, o, { text: s.def.text });
    if (s.def.text && o === undefined) return { text: s.def.text, x: null, y: null };
    return o;
  },

  // ---------- Diálogo ----------
  // { id, wait = true, scene = false }  scene: congela la acción mientras suena (escenas).
  dialogue: {
    // skipWhen: 'scan' -> si el jugador escanea (F) mientras suena, se salta el resto del diálogo (y ese F cuenta para scanPulse).
    start(s, m, g) {
      s.until = m.say(s.def.id, { scene: !!s.def.scene });
      if (s.def.skipWhen === 'scan') s.n0 = m.vars.scanFrom = g.scanner.count;
    },
    update(s, m, g) { if (s.def.skipWhen === 'scan' && g.scanner.count > s.n0) g.dialogue.skipTo(s.until); },
    done(s, m, g) { return s.def.wait === false || g.dialogue.finished >= s.until; },
  },

  // ---------- Movimiento ----------
  // { x, y | poi, r = 250, label, discover = true }
  reachArea: {
    start(s, m, g) {
      s.p = m.pos(s.def);
      if (s.def.poi && s.def.discover !== false) { const q = g.map.poi(s.def.poi); if (q) g.discoverPoi(q); }
    },
    done(s, m, g) { return G.vec.dist(g.player.x, g.player.y, s.p.x, s.p.y) < (s.def.r || 250); },
    objective(s, m, g) {
      const q = s.def.poi && g.map.poi(s.def.poi);
      return { text: 'Dirígete a: ' + (s.def.label || (q ? q.label : 'punto de encuentro')), x: s.p.x, y: s.p.y };
    },
  },

  // Encontrar un POI (acercándose o con el escaneo). { poi, hint, zone (radio del círculo amarillo alrededor de hint) }
  findPoi: {
    done(s, m, g) { const q = g.map.poi(s.def.poi); return q && q.discovered; },
    // hint: posición aproximada (flecha del HUD) donde conviene escanear.
    objective(s, m) { const h = s.def.hint ? m.pos(s.def.hint) : null; return { text: 'Escanea la zona (F)', x: h ? h.x : null, y: h ? h.y : null, zone: h ? s.def.zone : undefined }; },
  },

  // Quedarse dentro de una zona `time` s (la cuenta se detiene fuera). { x, y | poi, r = 250, time }
  channel: {
    start(s, m) { s.p = m.pos(s.def); s.progress = 0; },
    update(s, m, g, dt) {
      s.inside = g.player.alive && G.vec.dist(g.player.x, g.player.y, s.p.x, s.p.y) < (s.def.r || 250);
      if (s.inside) s.progress += dt;
    },
    done(s) { return s.progress >= s.def.time; },
    objective(s) {
      const pct = Math.floor(100 * Math.min(1, s.progress / s.def.time));
      return { text: 'Permanece en la zona', x: s.p.x, y: s.p.y, info: s.inside ? `${pct} %` : `${pct} % · ¡vuelve a la zona!`, zone: s.def.r || 250 };
    },
  },

  // ---------- Objetos ----------
  // { item, count = 1, spawn: [posiciones], hidden: true (solo se ven y recogen tras escanearlos), guide = true,
  //   weak: true (con hidden: señal débil, el escaneo lejano solo marca una zona aproximada) }
  collect: {
    start(s, m, g) {
      for (const a of s.def.spawn || []) { const p = m.pos(a); g.map.clearAsteroids(p.x, p.y, 45); g.map.addPickup('item', p.x, p.y, 1, s.def.item, !!s.def.hidden, !!s.def.weak); }
    },
    done(s, m, g) { return (g.inventory[s.def.item] || 0) >= (s.def.count || 1); },
    objective(s, m, g) {
      const n = s.def.count || 1, have = Math.min(n, g.inventory[s.def.item] || 0);
      const name = G.data.itemNames[s.def.item] || s.def.item;
      let best = null, bd = Infinity;
      if (s.def.guide !== false) {
        for (const k of g.map.pickups) {
          if (!k.alive || k.item !== s.def.item) continue;
          const hint = k.hidden && !k.revealed;
          if (hint && !(k.hint && k.hintT > 0)) continue;   // oculta y sin pista: no hay guía
          const d = g.distTo(hint ? k.hint : k);
          if (d < bd) { bd = d; best = hint ? k.hint : k; }
        }
      }
      return { text: 'Recoge: ' + name, x: best ? best.x : null, y: best ? best.y : null, info: n > 1 ? `${have}/${n}` : '' };
    },
  },

  // Falla la misión si no se tiene lo pedido. { item, count, failText }
  require: {
    failed(s, m, g) { return (g.inventory[s.def.item] || 0) < s.def.count ? s.def.failText || 'Objetivo no cumplido' : null; },
  },

  // Deja objetos en el mapa. { item | kind, value, at: posición o lista, hidden }
  pickup: {
    start(s, m, g) {
      const list = Array.isArray(s.def.at) ? s.def.at : [s.def.at];
      for (const a of list) { const p = m.pos(a); g.map.addPickup(s.def.kind || 'item', p.x, p.y, s.def.value || 1, s.def.item || null, !!s.def.hidden); }
    },
  },

  // ---------- Combate ----------
  // Hace aparecer enemigos. { enemy, count = 1, at = 'player', dist = 0, spread = 60, tag, dormant, wake,
  //   targetAlly: 'id', hpMult, dmgMult, credits, scanned, holo (holograma del simulador: sin créditos ni códice) }
  spawn: {
    start(s, m, g) {
      const d = s.def, U = G.util, anchor = m.pos(d.at || 'player');
      let cx = anchor.x, cy = anchor.y;
      if (d.dist) {
        for (let k = 0; k < 20; k++) {
          const a = Math.random() * Math.PI * 2;
          cx = anchor.x + Math.cos(a) * d.dist; cy = anchor.y + Math.sin(a) * d.dist;
          if (g.map.isFree(cx, cy, 120)) break;
        }
      }
      const n = d.count || 1, spread = d.spread !== undefined ? d.spread : (n > 1 ? 60 : 0);
      for (let i = 0; i < n; i++) {
        let x = cx, y = cy;
        if (d.ring) { const a = (i / n) * Math.PI * 2; x = cx + Math.cos(a) * d.ring; y = cy + Math.sin(a) * d.ring; }
        else if (spread) { x += U.rand(-spread, spread); y += U.rand(-spread, spread); }
        const e = g.spawnEnemy(d.enemy, x, y);
        if (d.hpMult) { e.maxHp *= d.hpMult; e.hp = e.maxHp; }
        if (d.dmgMult !== undefined) e.dmgScale *= d.dmgMult;
        if (d.credits !== undefined) e.credits = d.credits;
        if (d.holo) { e.holo = true; e.credits = 0; }
        if (d.bossOpts) e.bsOpts = d.bossOpts;   // ajustes del jefe: { passive }
        if (d.tag) e.tag = d.tag;
        if (d.dormant) { e.awake = false; e.wakeRadius = d.wake || 700; }
        if (d.targetAlly) e.target = g.ally(d.targetAlly);
        if (d.scanned) e.scanT = d.scanned;
        e.face(g.player.x, g.player.y);
      }
    },
  },

  // Esperar a que no quede ningún enemigo con esa etiqueta (o de ese tipo). { tag | enemy, guide }
  // No se cumple hasta haber visto al menos uno (sirve también como objetivo secundario que espera a que aparezcan).
  killAll: {
    update(s, m, g) {
      s.left = 0; s.near = null;
      let bd = Infinity;
      for (const e of g.enemies) {
        if (!e.alive || (s.def.tag ? e.tag !== s.def.tag : e.defId !== s.def.enemy)) continue;
        s.left++;
        const d = g.distTo(e);
        if (d < bd) { bd = d; s.near = e; }
      }
      if (s.left > 0) s.seen = true;
    },
    done(s) { return s.seen && s.left === 0; },
    objective(s) {
      const n = s.near, guide = s.def.guide !== false && n;
      return { text: 'Destruye a los enemigos', x: guide ? n.x : null, y: guide ? n.y : null, info: s.left > 1 ? `quedan ${s.left}` : '' };
    },
  },

  // Igual que killAll, con barra de jefe arriba (nombre y vida del enemigo con la etiqueta). { tag, name, text }
  // Con `time` es una contrarreloj: si el jefe sigue vivo al agotarse, la misión fracasa (`failText`).
  boss: {
    start(s, m, g) { g.bossBar = { tag: s.def.tag, name: s.def.name }; s.clock = s.def.time || 0; },
    update(s, m, g, dt) {
      G.MissionSteps.killAll.update(s, m, g, dt);
      if (s.def.time) s.clock -= dt;
      if (s.seen && s.left === 0) g.bossBar = null;
    },
    done(s) { return s.seen && s.left === 0; },
    failed(s) { return s.def.time && s.clock <= 0 && !(s.seen && s.left === 0) ? s.def.failText || 'Se acabó el tiempo' : null; },
    objective(s) {
      const n = s.near, B = n && n.bs && n.def.boss;
      const o = { text: s.def.text || 'Destruye a ' + (s.def.name || 'el objetivo'), x: n ? n.x : null, y: n ? n.y : null };
      if (B && B.hatch && !n.bs.hatched) o.timer = Math.max(0, B.hatch.at - n.bs.t);   // Progenitora Beta: cuenta atrás de la eclosión
      if (s.def.time) {
        o.timer = Math.max(0, s.clock);
        o.info = `energía ${Math.floor(100 * (1 - o.timer / s.def.time))} %` + (B && B.coreRule === 'window' ? ` · núcleo ${n.bs.open ? 'ABIERTO' : 'cerrado'}` : '');
      }
      return o;
    },
  },

  // Espera a que un jefe (enemigos con esa etiqueta) baje de cierta vida o entre en una fase. { tag, below: 0.5 | phase: 2, text }
  // Termina también si el jefe cae. Sirve para encadenar los guiones de los jefes (aparece el segundo Leviatán...).
  waitBoss: {
    update(s, m, g) {
      s.list = g.enemies.filter((e) => e.alive && e.tag === s.def.tag);
      if (s.list.length) s.seen = true;
    },
    done(s) {
      if (!s.seen) return false;
      if (!s.list.length) return true;
      if (s.def.phase) return s.list.some((e) => e.bs && e.bs.phase >= s.def.phase);
      let hp = 0, max = 0;
      for (const e of s.list) { hp += e.hp; max += e.maxHp; }
      return max > 0 && hp / max < (s.def.below || 0.5);
    },
    objective(s) {
      const b = s.list && s.list[0];
      return { text: s.def.text || 'Combate al jefe', x: b ? b.x : null, y: b ? b.y : null };
    },
  },

  // Aguantar un conjunto de oleadas (G.data.waveSets). { waveSet, targetAlly, allyFrac }
  // Con `guard: id` la misión fracasa si ese aliado (p. ej. la base) es destruido.
  surviveWaves: {
    start(s, m, g) {
      g.startWaves(s.def.waveSet, s.def.targetAlly ? { ally: g.ally(s.def.targetAlly), frac: s.def.allyFrac } : null);
      if (s.def.guard) s.guard = g.ally(s.def.guard);
    },
    done(s, m, g) { return g.spawner.done; },
    failed(s) {
      if (!s.def.guard) return null;
      if (!s.guard) return s.def.failText || 'Aliado destruido';   // ya había caído antes de empezar las oleadas
      return !s.guard.alive && !s.guard.docked ? s.def.failText || `${s.guard.label} destruida` : null;
    },
    objective(s, m, g) {
      const sp = g.spawner;
      return { text: 'Resiste las oleadas', x: null, y: null, info: `oleada ${Math.min(sp.number, sp.total)}/${sp.total}` };
    },
  },

  // Arranca u para oleadas en segundo plano (no espera). { waveSet | null }
  waves: {
    start(s, m, g) { if (s.def.waveSet) g.startWaves(s.def.waveSet); else g.stopWaves(); },
  },

  // ---------- Aliados (defensa y escolta) ----------
  // Defender un aliado (G.MissionAlly) en una zona durante `time` s. La cuenta solo avanza con el jugador en la zona.
  // { ally: { id, kind, label, hp, x, y | poi }, r = 550, time, waveSet, allyFrac = 0.5, keepWaves, failText }
  defend: {
    start(s, m, g) {
      const A = s.def.ally, p = m.pos(A);
      s.ally = g.ally(A.id) || g.addAlly(Object.assign({}, A, p));
      s.p = { x: s.ally.x, y: s.ally.y };
      s.left = s.def.time;
      if (s.def.waveSet) g.startWaves(s.def.waveSet, { ally: s.ally, frac: s.def.allyFrac !== undefined ? s.def.allyFrac : 0.5 });
    },
    update(s, m, g, dt) {
      s.inside = G.vec.dist(g.player.x, g.player.y, s.p.x, s.p.y) < (s.def.r || 550);
      if (s.inside && s.ally.alive) s.left -= dt;
      if (s.left <= 0 && !s.finished) {
        s.finished = true;
        s.ally.leave(g, s.def.doneText || `${s.ally.label}: acoplamiento completado`);
        if (!s.def.keepWaves) g.stopWaves();
      }
    },
    done(s) { return s.finished; },
    failed(s) { return !s.ally.alive && !s.finished ? s.def.failText || `${s.ally.label} destruida` : null; },
    objective(s) {
      const hp = Math.ceil(100 * s.ally.hp / s.ally.maxHp);
      return { text: 'Defiende: ' + s.ally.label, x: s.p.x, y: s.p.y, zone: s.def.r || 550,
        info: `${Math.ceil(Math.max(0, s.left))} s · casco ${hp} %${s.inside ? '' : ' · ¡vuelve a la zona!'}` };
    },
  },

  // Escoltar un aliado por una ruta. Solo avanza con el jugador a menos de `leash` px.
  // Al llegar al final sale de escena a salvo (doneText).
  // { ally: {...} (o el id de uno existente), path: [posiciones], speed = 120, leash = 650, waveSet, allyFrac, failText, doneText }
  escort: {
    start(s, m, g) {
      const A = s.def.ally;
      s.ally = typeof A === 'string' ? g.ally(A) : g.ally(A.id) || g.addAlly(Object.assign({}, A, m.pos(A)));
      s.ally.path = s.def.path.map((a) => m.pos(a));
      s.ally.pathI = 0;
      // Los aliados no esquivan asteroides: se despeja un corredor a lo largo de la ruta.
      let from = { x: s.ally.x, y: s.ally.y };
      for (const to of s.ally.path) {
        const len = G.vec.dist(from.x, from.y, to.x, to.y), n = Math.ceil(len / 80);
        for (let k = 0; k <= n; k++) g.map.clearAsteroids(from.x + (to.x - from.x) * k / n, from.y + (to.y - from.y) * k / n, s.ally.radius + 50);
        from = to;
      }
      s.ally.speed = s.def.speed || 120;
      s.ally.leash = s.def.leash || 650;
      if (s.def.waveSet) g.startWaves(s.def.waveSet, { ally: s.ally, frac: s.def.allyFrac !== undefined ? s.def.allyFrac : 0.4 });
    },
    update(s, m, g) {
      if (s.ally.alive && s.ally.pathI >= s.ally.path.length) s.ally.leave(g, s.def.doneText || `${s.ally.label} a salvo`);
    },
    done(s) { return s.ally.docked; },
    failed(s) { return !s.ally.alive && !s.ally.docked ? s.def.failText || `${s.ally.label} destruida` : null; },
    objective(s, m, g) {
      const hp = Math.ceil(100 * s.ally.hp / s.ally.maxHp), far = s.ally.waiting;
      return { text: 'Escolta: ' + s.ally.label, x: s.ally.x, y: s.ally.y, info: `casco ${hp} %${far ? ' · espera a que te acerques' : ''}` };
    },
  },

  // Objetivo secundario "el aliado termina con más de `min` de su vida" (se cumple al acabar las oleadas). { ally: id, min = 0.5 }
  allyHp: {
    update(s, m, g) {
      if (!s.a) s.a = g.ally(s.def.ally);
      if (s.a && !s.a.alive) s.lost = true;
    },
    done(s, m, g) { return !!s.a && !s.lost && s.a.hp / s.a.maxHp >= (s.def.min || 0.5) && g.spawner.done; },
    objective() { return undefined; },
  },

  // ---------- Pruebas de pilotaje y supervivencia ----------
  // Campo de minas permanentes (el Sembrador deja minas que caducan; estas no). { at, r, count, avoid: [pos], avoidR = 500 }
  mineField: {
    start(s, m, g) {
      const c = m.pos(s.def.at), U = G.util, avoid = (s.def.avoid || []).map((a) => m.pos(a));
      for (let n = 0, tries = 0; n < (s.def.count || 40) && tries < 2000; tries++) {
        const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * (s.def.r || 1500);
        const x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d;
        if (!g.map.isFree(x, y, 30) || avoid.some((q) => G.vec.dist(q.x, q.y, x, y) < (s.def.avoidR || 500))) continue;
        g.mines.spawn(x, y, null, null, true); n++;
      }
    },
  },

  // Circuito de anillos, sin armas (desafío de pilotaje). { points: [pos], r = 110, noWeapons = true }
  // Guarda el tiempo total en mission.vars.ringTime.
  rings: {
    start(s, m, g) {
      s.pts = s.def.points.map((a) => m.pos(a)); s.i = 0; s.t0 = g.time;
      for (const q of s.pts) g.map.clearAsteroids(q.x, q.y, (s.def.r || 110) + 30);
      if (s.def.noWeapons !== false) g.player.weaponsLocked = true;
    },
    update(s, m, g) {
      if (s.i >= s.pts.length) return;
      const q = s.pts[s.i];
      if (G.vec.dist(g.player.x, g.player.y, q.x, q.y) < (s.def.r || 110)) {
        s.i++;
        g.particles.emit(q.x, q.y, 0, 0, 0.5, (s.def.r || 110) * 1.5, '#9fffb0', 'ring', 0);
        if (s.i >= s.pts.length) { m.vars.ringTime = g.time - s.t0; g.player.weaponsLocked = false; }
      }
    },
    done(s) { return s.i >= s.pts.length; },
    objective(s, m, g) {
      const q = s.pts[Math.min(s.i, s.pts.length - 1)];
      return { text: 'Atraviesa los anillos (sin armas)', x: q.x, y: q.y, zone: s.def.r || 110, info: `${s.i}/${s.pts.length} · ${(g.time - s.t0).toFixed(1)} s` };
    },
  },

  // Aguantar `time` s con oleadas en marcha; paga `perMinute` créditos por cada minuto cumplido. { time, perMinute }
  surviveTime: {
    start(s) { s.left = s.def.time; s.paid = 0; },
    update(s, m, g, dt) {
      s.left -= dt;
      const mins = Math.floor((s.def.time - s.left) / 60);
      while (s.paid < mins) { s.paid++; g.credits += s.def.perMinute || 0; g.toast(`Minuto ${s.paid} superado (+${s.def.perMinute || 0} cr)`, '#9fffb0'); }
    },
    done(s) { return s.left <= 0; },
    objective(s) { return { text: 'Sobrevive', x: null, y: null, timer: Math.max(0, s.left), info: `+${s.def.perMinute || 0} cr por minuto` }; },
  },

  // ---------- Acto III-IV ----------
  // Terminal que se activa escaneando (F) a menos de `r` px. { poi | x, y, r = 350, text }
  scanTerminal: {
    start(s, m, g) {
      s.p = m.pos(s.def); s.on = false;
      const q = s.def.poi && g.map.poi(s.def.poi);
      if (q) g.discoverPoi(q);
    },
    update(s, m, g) {
      const sc = g.scanner;
      if (s.on || !sc.active || sc.pulseR > 400) return;
      if (G.vec.dist(sc.x, sc.y, s.p.x, s.p.y) < (s.def.r || 350)) {
        s.on = true;
        g.particles.emit(s.p.x, s.p.y, 0, 0, 0.8, 140, '#6fe6ff', 'ring', 0);
        g.toast('Terminal activado', '#6fe6ff');
      }
    },
    done(s) { return s.on; },
    objective(s) { return { text: 'Escanea (F) cerca del terminal', x: s.p.x, y: s.p.y, zone: s.def.r || 350 }; },
  },

  // Entregar objetos en un colector (misión 10). Los lleva del inventario a game.delivered. { item, count, poi | x, y, r = 240 }
  // Varios pasos pueden contar lo mismo (el principal y el secundario): lo entregado se cuenta una sola vez.
  deliver: {
    start(s, m) { s.p = m.pos(s.def); },
    update(s, m, g) {
      if (!g.player.alive || G.vec.dist(g.player.x, g.player.y, s.p.x, s.p.y) > (s.def.r || 240)) return;
      const n = g.inventory[s.def.item] || 0;
      if (n > 0) {
        g.inventory[s.def.item] = 0;
        g.delivered[s.def.item] = (g.delivered[s.def.item] || 0) + n;
        g.toast(`+${n} ${G.data.itemNames[s.def.item] || s.def.item} entregados`, '#9fffb0');
      }
    },
    done(s, m, g) { return (g.delivered[s.def.item] || 0) >= s.def.count; },
    objective(s, m, g) {
      const have = g.delivered[s.def.item] || 0, carry = g.inventory[s.def.item] || 0;
      return { text: s.def.text || 'Entrega ' + (G.data.itemNames[s.def.item] || s.def.item), x: s.p.x, y: s.p.y, zone: s.def.r || 240,
        info: `${Math.min(have, s.def.count)}/${s.def.count} · llevas ${carry}` };
    },
  },

  // Asil: { mode: 'normal' | 'always' | 'locked', unlock = false, summon = false, dismiss = false }
  asilMode: {
    start(s, m, g) {
      const A = g.asil;
      A.mode = s.def.mode || 'normal';
      if (s.def.unlock) A.unlocked = true;
      if (s.def.dismiss) A.dismiss(g);
      if (s.def.summon) A.summon(g, true);
    },
  },

  // Espera a que el jugador invoque a Asil con C (tutorial de D3).
  asilCall: {
    start(s, m, g) { g.asil.unlocked = true; },
    done(s, m, g) { return g.asil.present; },
    objective() { return { text: 'Pulsa ' + G.Keys.label(G.Keys.code('asil')) + ' para invocar a Asil', x: null, y: null }; },
  },

  // Garantiza que haya un jefe con esa etiqueta (si se reintenta desde un punto de control, no hay enemigos guardados).
  // { enemy, tag, at | poi, startHp = 1, fleet = 0 (escuadrón humano), dark, name }
  ensureBoss: {
    start(s, m, g) {
      const d = s.def;
      if (d.dark !== undefined) g.dark = d.dark;
      if (!g.enemies.some((e) => e.alive && e.tag === d.tag)) {
        const p = m.pos(d.at || { poi: d.poi });
        const e = g.spawnEnemy(d.enemy, p.x, p.y);
        e.tag = d.tag; e.face(g.player.x, g.player.y);
        if (d.startHp !== undefined && d.startHp < 1) for (const r of e.bs.parts) if (r.cfg.role === 'core') r.unit.hp = r.unit.maxHp * d.startHp;
      }
      if (d.fleet && !g.allies.some((a) => a.kind === 'wing')) {
        for (let i = 0; i < d.fleet; i++) g.addAlly({ id: 'ala' + i, kind: 'wing', label: 'Escuadrón ' + (i + 1), x: g.player.x - 250 - i * 60, y: g.player.y + 200 - i * 120, angle: 0 });
      }
      g.bossBar = { tag: d.tag, name: d.name || 'Jefe' };
    },
  },

  // ---------- Tiempo ----------
  // Cuenta atrás visible. { time, fail: false, failText }  Con fail: true la misión fracasa al llegar a 0.
  timer: {
    start(s) { s.left = s.def.time; },
    update(s, m, g, dt) { s.left -= dt; },
    done(s) { return !s.def.fail && s.left <= 0; },
    failed(s) { return s.def.fail && s.left <= 0 ? s.def.failText || 'Se acabó el tiempo' : null; },
    objective(s) { return { text: 'Tiempo', x: null, y: null, timer: Math.max(0, s.left) }; },
  },

  // Pausa sin cambiar el objetivo. { time }
  wait: {
    done(s) { return s.t >= s.def.time; },
  },

  // Sin final: solo muestra un texto (exploración libre del simulador).
  freeRoam: {
    done() { return false; },
    objective(s) { return { text: s.def.text || 'Exploración libre', x: null, y: null }; },
  },

  // ---------- Compuestos ----------
  // any: termina cuando termina cualquiera de `of`. all: cuando terminan todos. Fracasan si fracasa cualquiera.
  any: {
    start(s, m) { s.kids = s.def.of.map((d) => m.make(d)); for (const k of s.kids) m.startInst(k); },
    update(s, m, g, dt) { for (const k of s.kids) if (!k.over) { G.MissionSteps.tick(k, m, g, dt); if (G.MissionSteps.isDone(k, m, g)) k.over = true; } },
    done(s) { return s.kids.some((k) => k.over); },
    failed(s, m, g) { for (const k of s.kids) { const f = G.MissionSteps.isFailed(k, m, g); if (f) return f; } return null; },
    objective(s, m, g) { return G.MissionSteps.mergeObjectives(s, m, g, ' · o · '); },
  },
  all: {
    start(s, m) { G.MissionSteps.any.start(s, m); },
    update(s, m, g, dt) { G.MissionSteps.any.update(s, m, g, dt); },
    done(s) { return s.kids.every((k) => k.over); },
    failed(s, m, g) { return G.MissionSteps.any.failed(s, m, g); },
    objective(s, m, g) { return G.MissionSteps.mergeObjectives(s, m, g, ' · y · '); },
  },
  mergeObjectives(s, m, g, sep) {
    const os = s.kids.filter((k) => !k.over).map((k) => G.MissionSteps.objectiveOf(k, m, g)).filter(Boolean);
    const withPos = os.find((o) => o.x != null), timed = os.find((o) => o.timer != null);
    return {
      text: os.map((o) => o.text).join(sep),
      x: withPos ? withPos.x : null, y: withPos ? withPos.y : null, zone: withPos ? withPos.zone : null,
      info: os.map((o) => o.info).filter(Boolean).join(' · '),
      timer: timed ? timed.timer : null,
    };
  },

  // ---------- Acciones instantáneas ----------
  // Enciende o apaga el radar. { on = true }
  enableRadar: { start(s, m, g) { g.setRadar(s.def.on !== false); } },

  // Contactos de radar lejanos (solo puntos en el minimapa): la horda que se acerca. { count, min, max, speed }
  blips: { start(s, m, g) { g.addRadarBlips(s.def.count || 200, s.def.min || 1400, s.def.max || 5000, s.def.speed || 30); } },

  // Descubre un POI en el mapa. { poi }
  discover: { start(s, m, g) { const q = g.map.poi(s.def.poi); if (q) g.discoverPoi(q); } },

  // Aviso breve. { msg, color }
  toast: { start(s, m, g) { g.toast(s.def.msg, s.def.color); } },

  // Guion a medida. { fn(game, mission) }
  call: { start(s, m, g) { s.def.fn(g, m); } },

  // Termina la misión: { result: 'victory' } o { result: 'defeat', failText }
  end: { start(s, m) { if (s.def.result === 'defeat') m.fail(s.def.failText || 'Misión fallida'); else m.win(); } },
};

;

// ---- js/mission/steps_m01.js ----
// Pasos de misión añadidos para el nivel 1 (se registran en G.MissionSteps; ver el encabezado de mission.js).
Object.assign(G.MissionSteps, {
  // Bloquea o habilita los cañones. { on = true }
  lockWeapons: {
    start(s, m, g) {
      const on = s.def.on !== false;
      g.player.weaponsLocked = on;
      if (!on) g.toast('Cañones habilitados', '#ffe38f');
    },
  },

  // Llegar a una fila del mapa (y de mundo creciente hacia abajo). { y, label }
  reachY: {
    done(s, m, g) { return g.player.y >= s.def.y; },
    objective(s, m, g) { return { text: s.def.label || 'Llega a la meta', x: g.player.x, y: s.def.y }; },
  },

  // Esperar a que el jugador use el escáner (F) al menos una vez desde que empieza el paso.
  // hideBlackBox: al escanear deja de mostrarse la línea "Recogiendo caja negra" del objetivo.
  // at: nombre de una posición guardada en m.vars ({ x, y }); la marca con flecha y un círculo amarillo de radio `zone`.
  // Con `say` el diálogo suena SIN bloquear: escanear mientras suena ya cumple el paso.
  scanPulse: {
    start(s, m, g) { s.n0 = m.vars.scanFrom !== undefined ? m.vars.scanFrom : g.scanner.count; delete m.vars.scanFrom; },
    update(s, m, g) { if (s.def.hideBlackBox && g.scanner.count > s.n0) m.vars.bbHide = true; },
    done(s, m, g) { return g.scanner.count > s.n0; },
    objective(s, m) {
      const p = s.def.at && m.vars[s.def.at];
      return { text: 'Escanea toda el área (F)', x: p ? p.x : null, y: p ? p.y : null, zone: p ? s.def.zone || 200 : undefined };
    },
  },

  // Strains perseguidores que aparecen cerca del jugador (tras el escaneo del nivel 1). { count, min, max }
  ambush: { start(s, m, g) { g.strains.ambush(s.def.count || 8, s.def.min || 900, s.def.max || 1500); } },

  // Activa el director de Strains (individuales, hordas y dispersos). { cfg: {...} } (ver strains.js)
  strainField: { start(s, m, g) { g.strains.enable(s.def.cfg); } },

  // Motor experimental: la nave sale propulsada sin control (animación). { angle }
  propulsion: { start(s, m, g) { g.startPropulsion(s.def.angle); } },

  // Secundaria: permanecer en el círculo del POI `time` s en total (el progreso se conserva al salir y al volver).
  // El resto de la misión lee m.vars.bb. { poi, r, time, item }
  blackBox: {
    start(s, m) { s.bb = m.vars.bb = m.vars.bb || { p: 0, T: s.def.time }; },
    update(s, m, g, dt) {
      const poi = g.map.poi(s.def.poi);
      if (!m.vars.bbOn) return;   // el contador solo corre una vez empieza la extracción (tras el diálogo de los restos)
      s.inside = !!(poi && poi.discovered && g.player.alive && G.vec.dist(g.player.x, g.player.y, poi.x, poi.y) < s.def.r);
      if (s.inside && s.bb.p < s.bb.T) {
        s.bb.p = Math.min(s.bb.T, s.bb.p + dt);
        if (s.bb.p >= s.bb.T) g.inventory[s.def.item || 'cajaNegra'] = 1;
      }
    },
    done(s) { return s.bb.p >= s.bb.T; },
    // Mientras la caja no se haya recogido (ni se haya hecho el escaneo general), el objetivo principal incluye esta línea.
    overlay(s, m, g, o) {
      if (!m.vars.bbOn || m.vars.bbHide || s.bb.p >= s.bb.T || (o && o.bb)) return o;
      const poi = g.map.poi(s.def.poi), pct = Math.floor(100 * Math.min(1, s.bb.p / s.bb.T));
      const out = Object.assign({ x: null, y: null }, o || {});
      out.text = (o && o.text ? o.text + ' · ' : '') + 'Recogiendo caja negra';
      out.info = [o && o.info, `${pct} %` + (s.inside ? '' : ' · ¡vuelve a la zona!')].filter(Boolean).join(' · ');
      out.zones = (out.zones || []).concat([{ x: poi.x, y: poi.y, r: s.def.r }]);
      if (out.x == null) { out.x = poi.x; out.y = poi.y; }
      return out;
    },
  },

  // Deja `count` "restos del contacto" (esquirlas) donde murió el primer Strain: solo los muestra el escáner. { count, id }
  shardsAtDeath: {
    start(s, m, g) {
      const at = m.vars.eliteDeath || { x: g.player.x, y: g.player.y }, n = s.def.count || 2;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + 0.7;
        g.map.pois.push({ id: (s.def.id || 'resto') + (i + 1), kind: 'shard', label: 'Restos del contacto', x: at.x + Math.cos(a) * 70, y: at.y + Math.sin(a) * 70,
          hidden: true, scanOnly: true, glow: true, discovered: false, t: 0, glowT: 0 });
      }
    },
  },

  // Principal: en los restos de ALDE aguanta el contador de la caja negra (empieza al acabar el diálogo de los restos). A los `spawnAt` s
  // aparece QUIETO ("firma desconocida"); desde la línea `moveAtLine` del diálogo avanza y
  // llega a `showDist` px del jugador justo al terminar la línea `arriveAtLine`; los cañones se habilitan en `unlockAtLine`.
  // El diálogo se reproduce UNA vez (campo `contactSay`, no `say`). Termina al destruirlo.
  // { poi, r, spawnAt, after, contactSay, dist, showDist, moveAtLine, arriveAtLine, unlockAtLine, hpMult, osc }
  blackBoxEvent: {
    start(s, m, g) {
      const d = s.def;
      s.bb = m.vars.bb = m.vars.bb || { p: 0, T: 40 };
      s.poi = g.map.poi(d.poi);
      s.spawned = false; s.dead = false; s.tS = 0; s.e = null;
      g.player.weaponsLocked = true;   // los cañones se habilitan durante el contacto
      // Duración estimada del diálogo hasta que el Strain debe estar a la vista; el contador de aparición sale de ahí.
      // El contador empieza ahora y dura hasta DESPUÉS del impulso del perseguidor: aparición + diálogo hasta que llega + `after` s.
      const lines = (m.def.dialogues[d.contactSay] || []).slice(0, d.arriveAtLine);
      const est = lines.reduce((t, l) => t + G.Dialogue.duration(l[1], l[2]), 0);
      s.spawnAt = d.spawnAt;
      s.bb.T = d.spawnAt + est + d.after;
      m.vars.bbOn = true;
    },
    update(s, m, g, dt) {
      const p = g.player, poi = s.poi, d = s.def, dlg = g.dialogue;
      s.inside = !!(poi && p.alive && G.vec.dist(p.x, p.y, poi.x, poi.y) < d.r);
      if (!s.spawned && s.bb.p >= s.spawnAt) {
        let x = p.x, y = p.y;
        for (let k = 0; k < 24; k++) {
          const a = Math.random() * Math.PI * 2;
          x = p.x + Math.cos(a) * d.dist; y = p.y + Math.sin(a) * d.dist;
          if (g.map.inPlayable(x, y) && g.map.isFree(x, y, 80)) break;
        }
        const e = g.spawnEnemy('strain', x, y);
        e.tag = 'elite';
        e.maxHp *= d.hpMult; e.hp = e.maxHp;
        e.noSuicide = true;   // no se deshace al chocar: hay que destruirlo
        e.radius = 13;
        e.osc = Object.assign({}, e.osc, d.osc);
        e.mode = 1; e.modeT = 3; e.rushLeft = 2;   // empieza persiguiendo, despacio
        e.hold = true;        // totalmente quieto hasta que toque moverse
        e.face(p.x, p.y);
        g.bossBar = { tag: 'elite', name: 'Contacto desconocido' };
        s.until = m.say(d.contactSay);
        s.base = s.until - m.def.dialogues[d.contactSay].length;
        s.e = e;
        s.spawned = true;
      }
      if (!s.spawned) return;
      s.tS += dt;
      const e = s.e, fin = dlg.finished - s.base;   // líneas del bloque ya terminadas
      if (e && e.alive && e.hold) {
        e.scanT = Math.max(e.scanT, 1);             // aparece en el minimapa como firma desconocida
        // Contacto físico en mitad del diálogo: se corta, suena "¡El objeto me atacó!" y se salta hasta "Habilitando cañones".
        if (!s.hit && d.hitSay && G.vec.dist(e.x, e.y, p.x, p.y) < e.radius + (p.radius || 14) + 6) {
          s.hit = true;
          dlg.skipTo(s.until);
          s.until = m.say(d.hitSay);
          s.base = s.until - m.def.dialogues[d.hitSay].length;
          s.unlockAt = d.hitUnlockAtLine || 2;
          e.hold = false; e.speed = e.osc.chaseSpeed; e.face(p.x, p.y);
          g.toast('¡Impacto!', '#ff8a6a');
        } else if (fin >= d.arriveAtLine || s.tS > 60) { e.hold = false; e.speed = e.osc.chaseSpeed; e.face(p.x, p.y); }
        else if (fin >= d.moveAtLine - 1) {         // empieza a moverse al comenzar la línea moveAtLine
          const dist = G.vec.dist(e.x, e.y, p.x, p.y);
          // Se decide una vez, tras el aviso de colisión: si el jugador dejó la zona y se acercó, el objeto se arrastra hacia él muy
          // despacio (velocidad según la distancia de ese momento: tocaría al jugador quieto a ~60 % del resto del diálogo).
          if (!s.approach) s.approach = (!s.inside && dist < (d.approachDist || 1500)) ? 'slow' : 'rush';
          let v;
          if (s.approach === 'slow') {
            if (s.vSlow === undefined) s.vSlow = Math.min(d.slowMax || 240, dist / Math.max(1, dlg.timeUntil(s.until)) * 1.6);
            v = s.vSlow;
          } else {
            const tRem = Math.max(0.25, dlg.timeUntil(s.base + d.arriveAtLine));
            v = Math.min(1100, Math.max(0, (dist - d.showDist) / tRem));
          }
          const a = Math.atan2(p.y - e.y, p.x - e.x);
          e.prevX = e.x; e.prevY = e.y;
          e.x += Math.cos(a) * v * dt; e.y += Math.sin(a) * v * dt;
          e.heading = e.angle = a; e.speed = v;
        }
      }
      if (p.weaponsLocked && (fin >= (s.unlockAt || d.unlockAtLine) - 1 || s.tS > 45)) { p.weaponsLocked = false; g.toast('Cañones habilitados', '#ffe38f'); }
      s.near = null;
      for (const q of g.enemies) if (q.alive && q.tag === 'elite') s.near = q;
      if (!s.near && s.tS > 0.5) {
        s.dead = true; g.bossBar = null; p.weaponsLocked = false;
        if (s.e) m.vars.eliteDeath = { x: s.e.x, y: s.e.y };
      }
    },
    done(s) { return s.dead; },
    objective(s, m, g) {
      if (!s.spawned) {
        const pct = Math.floor(100 * Math.min(1, s.bb.p / s.bb.T));
        return { text: 'Recupera la caja negra: permanece en la zona', x: s.poi.x, y: s.poi.y, zone: s.def.r, bb: true, info: s.inside ? `${pct} %` : `${pct} % · ¡vuelve a la zona!` };
      }
      // La línea "Recogiendo caja negra" se añade sola (overlay de la secundaria) y sigue hasta recogerla o hasta el escaneo general.
      return { text: 'Esquiva y destruye el contacto', x: s.near ? s.near.x : null, y: s.near ? s.near.y : null };
    },
  },
});

;

// ---- js/mission/steps_m02.js ----
// Pasos de misión del nivel 2 (se registran en G.MissionSteps; ver el encabezado de mission.js). Se carga después de steps_m01.js.
(function () {
  // `n` enemigos de tipo `type` a entre min y max px del jugador (fuera del mapa jugable o sobre asteroides no valen).
  function ring(g, type, n, min, max, tag) {
    const p = g.player, U = G.util, out = [];
    for (let i = 0; i < n; i++) {
      for (let t = 0; t < 14; t++) {
        const a = Math.random() * Math.PI * 2, d = U.rand(min, max);
        const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
        if (!g.map.inPlayable(x, y) || !g.map.isFree(x, y, 40)) continue;
        const e = g.spawnEnemy(type, x, y);
        e.tag = tag; e.awake = true; e.face(p.x, p.y);
        out.push(e);
        break;
      }
    }
    return out;
  }
  const alive = (g, tag) => g.enemies.filter((e) => e.alive && e.tag === tag).length;

  Object.assign(G.MissionSteps, {
    // Principio del nivel 2: suena el diálogo `dialogue`; al empezar la línea `strainAt` (1 = primera) llegan `strains` Strains y,
    // al terminar la línea `espinaAt`, las primeras `espinas`. Termina al destruir al último hostil;
    // deja en m.vars.restos dónde cayó la última Espina (para marcar el escaneo). { dialogue, strainAt, strains, espinaAt, espinas, poi }
    introFight: {
      start(s, m, g) {
        s.until = m.say(s.def.dialogue);
        s.base = s.until - m.def.dialogues[s.def.dialogue].length;
        s.a = s.b = false;
      },
      update(s, m, g) {
        const fin = g.dialogue.finished - s.base, d = s.def;
        for (const e of s.esp || []) if (e.alive || !m.vars.restos) m.vars.restos = { x: e.x, y: e.y };
        if (!s.a && fin >= d.strainAt - 1) { s.a = true; g.strains.ambush(d.strains, 800, 1300, 'intro', 0.35); }
        if (!s.b && fin >= d.espinaAt) { s.b = true; s.esp = ring(g, 'espina', d.espinas, 900, 1300, 'intro'); g.toast('¡Hostiles extraños!', '#ff9a3c'); }
      },
      done(s, m, g) { return s.b && alive(g, 'intro') === 0; },
      objective(s, m, g) {
        const h = s.def.poi ? g.map.poi(s.def.poi) : null;
        return s.b ? { text: 'Destruye a los hostiles', x: null, y: null, info: `quedan ${alive(g, 'intro')}` }
          : { text: 'Dirígete al primer punto de búsqueda', x: h ? h.x : null, y: h ? h.y : null };
      },
    },

    // Envío de paquete: como `channel` (permanecer `time` s en la zona). Dentro del círculo el contador NUNCA se detiene, ni con hostiles
    // ni con diálogos. Termina al llegar a `time` y acabar todos los `events`. { poi, r, time, tag, events, flow }
    //  · events [{ at, say }]: diálogos EN ORDEN; cada uno suena al llegar a la fracción `at` (0–1) y acabar el anterior.
    //  · flow { talk, quiet }: hostiles que van llegando mientras corre el contador: `talk` con un diálogo en marcha (pocos), `quiet` sin él.
    //    Cada uno: { every: [s, s], strains: [min, max], espina: probabilidad, max: vivos a la vez }
    channelFight: {
      start(s, m, g) {
        G.MissionSteps.channel.start(s, m, g);
        s.tag = s.def.tag || 'envio'; s.ev = 0; s.until = 0; s.playing = false;
        s.mode = null; s.next = 0;
      },
      update(s, m, g, dt) {
        const d = s.def, evs = d.events || [];
        G.MissionSteps.channel.update(s, m, g, dt);
        s.progress = Math.min(d.time, s.progress);
        const full = s.progress >= d.time;
        if (s.playing && g.dialogue.finished >= s.until) { s.playing = false; s.ev++; }
        const ev = evs[s.ev];
        if (ev && !s.playing && (s.inside || full) && s.progress >= (ev.at || 0) * d.time) { s.until = m.say(ev.say); s.playing = true; }
        if (d.flow && s.inside && !full) G.MissionSteps.channelFight.flow(s, g, dt);
      },
      flow(s, g, dt) {
        const U = G.util, mode = g.dialogue.active ? 'talk' : 'quiet', F = s.def.flow[mode];
        if (mode !== s.mode) {
          s.mode = mode;
          s.next = mode === 'quiet' ? 1 : U.rand(...F.every) * 0.5;
          if (mode === 'quiet') g.toast('¡Hostiles aproximándose!', '#ff9a3c');
        }
        s.next -= dt;
        if (s.next > 0) return;
        s.next = U.rand(...F.every);
        const room = F.max - alive(g, s.tag);
        if (room <= 0) return;
        g.strains.ambush(Math.min(room, U.randInt(...F.strains)), 800, 1400, s.tag, 0.35, true);
        if (Math.random() < (F.espina || 0) && alive(g, s.tag) < F.max) ring(g, 'espina', 1, 900, 1400, s.tag);
      },
      done(s) { return s.ev >= (s.def.events || []).length && s.progress >= s.def.time; },
      objective(s, m, g) {
        if (s.progress >= s.def.time) return { text: 'Paquete de coordenadas enviado', x: null, y: null };
        const o = G.MissionSteps.channel.objective(s, m, g);
        o.text = 'Enviando paquete de coordenadas: permanece en la zona';
        return o;
      },
    },

    // Strains escondidos en asteroides cercanos (solo los muestra el escáner; despiertan si les disparas o te acercas). { count, min, max }
    hiddenStrains: { start(s, m, g) { g.strains.hidden(s.def.count || 4, s.def.min || 500, s.def.max || 1600); } },

    // Oleada cercana que hay que vencer. { strains, espinas, min, max, tag }
    wave: {
      start(s, m, g) {
        const d = s.def, tag = d.tag || 'ola';
        ring(g, 'espina', d.espinas || 0, d.min || 800, d.max || 1400, tag);
        g.strains.ambush(d.strains || 0, d.min || 800, d.max || 1400, tag, 0.35);   // 65 % arrancan como precipitadores
        s.seen = true;
      },
      done(s, m, g) { return s.seen && alive(g, s.def.tag || 'ola') === 0; },
      objective(s, m, g) {
        let best = null, bd = Infinity;
        for (const e of g.enemies) if (e.alive && e.tag === (s.def.tag || 'ola')) { const d = g.distTo(e); if (d < bd) { bd = d; best = e; } }
        return { text: 'Vence a la oleada', x: best ? best.x : null, y: best ? best.y : null, info: `quedan ${alive(g, s.def.tag || 'ola')}` };
      },
    },
  });
})();

;

// ---- js/mission/steps_legion.js ----
// Supervivencia contra legionarios (secundaria S6): oleadas sin fin hechas solo de legionarios espejo, cada uno con su
// propia nave. Datos en G.data.legionArena. Con `game.legionDev` (botón de desarrollador, solo con ?dev) salen las mejores
// naves, estén o no desbloqueadas, con todas las mejoras; si no, variaciones de la nave del jugador.
(function () {
  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  // Nave, mejoras y vants con los que sale un legionario.
  function loadout(g) {
    const D = G.data, U = G.util;
    if (g.legionDev) {
      const ship = pick(D.shipOrder.slice().sort((a, b) => D.ships[b].price - D.ships[a].price).slice(0, D.legionArena.devTop));
      const upgrades = {};
      for (const line of D.upgrades.order) upgrades[line] = D.upgradeAvailable(ship, line) ? D.upgradeMax(line) : 0;
      return { ship, upgrades, drones: { type: pick(D.droneOrder), count: D.droneMax, dmg: D.droneLineMax, spec: D.droneLineMax } };
    }
    // Jugador: su nave equipada; cada mejora entre 0 y la comprada, y uno de sus vants con una cantidad al azar.
    const upgrades = {};
    for (const [line, lvl] of Object.entries(g.upgrades || {})) upgrades[line] = U.randInt(0, lvl);
    const type = pick(Object.keys(g.ownedDrones || {}));
    return { ship: g.shipId, upgrades, drones: type ? { type, count: U.randInt(1, g.ownedDrones[type]) } : null };
  }

  function spawn(g, defId) {
    const p = g.player, U = G.util, A = G.data.legionArena, L = loadout(g);
    let x = p.x + A.min, y = p.y;
    for (let t = 0; t < 40; t++) {
      const a = Math.random() * Math.PI * 2, d = U.rand(A.min, A.max);
      const tx = p.x + Math.cos(a) * d, ty = p.y + Math.sin(a) * d;
      if (g.map.inPlayable(tx, ty) && g.map.isFree(tx, ty, 40)) { x = tx; y = ty; break; }
    }
    g.mirrorShip = L.ship; g.mirrorUpgrades = L.upgrades; g.mirrorDrones = L.drones;
    const e = g.spawnEnemy(defId, x, y);
    const ship = G.data.ships[L.ship];
    e.def.color = ship.color;          // se reconoce la nave copiada por su color
    e.shipName = ship.name;
    e.credits = A.credits;
    e.tag = 'legion'; e.awake = true; e.face(p.x, p.y);
    return e;
  }

  const alive = (g) => g.enemies.filter((e) => e.alive && e.tag === 'legion');

  Object.assign(G.MissionSteps, {
    legionArena: {
      start(s, m, g) { g.stopWaves(); g.legionWave = 0; s.wait = G.data.legionArena.first; },
      update(s, m, g, dt) {
        if (alive(g).length) return;
        s.wait -= dt;
        if (s.wait > 0) return;
        const A = G.data.legionArena, n = ++g.legionWave;
        const count = Math.min(A.maxCount, 1 + Math.floor((n - 1) / A.growEvery));
        const heraldo = n < A.heraldFrom ? 0 : Math.min(A.heraldMax, (n - A.heraldFrom + 1) * A.heraldStep);
        const names = [];
        for (let i = 0; i < count; i++) names.push(spawn(g, Math.random() < heraldo ? 'legionario3' : 'legionario2').shipName);
        g.toast(`Oleada ${n}: ${names.join(' · ')}`, '#ff7ab0');
        s.wait = A.rest;
      },
      done() { return false; },
      objective(s, m, g) {
        const left = alive(g);
        let best = null, bd = Infinity;
        for (const e of left) { const d = g.distTo(e); if (d < bd) { bd = d; best = e; } }
        if (!best) return { text: `Prepárate: oleada ${g.legionWave + 1}`, x: null, y: null };
        return { text: `Oleada ${g.legionWave} de legionarios`, x: best.x, y: best.y, info: `quedan ${left.length}` };
      },
    },
  });
})();

;

// ---- js/mission/steps_m03.js ----
// Pasos de misión del nivel 3 "Escolta del Obregon" (se registran en G.MissionSteps; ver el encabezado de mission.js).
(function () {
  Object.assign(G.MissionSteps, {
    // Escolta por etapas: el aliado recorre una ruta de paradas (estaciones). En cada etapa avanza solo con el jugador cerca (`leash`) y
    // atacan oleadas (`waveSet`). Al llegar a una parada las oleadas se detienen; cuando NO hay hostiles cerca y el jugador está junto al
    // aliado suena `say` (nadie lee en combate) y comienza el abordaje (`hold` s con el jugador cerca); después sigue la siguiente etapa.
    // La última etapa (`final: true`) termina con el aliado a salvo (sale de escena). Se puede partir una ruta en varios pasos (un punto de
    // control por tramo): el aliado sigue vivo entre pasos y, si se reintenta, se crea en el POI de `ally.poi` (la parada anterior).
    // { ally: { id, kind, label, hp, poi }, speed, leash, allyFrac, near = 900,
    //   legs: [{ to: poi, waveSet, say, hold, boardText, final }], failText }
    escortRoute: {
      start(s, m, g) {
        const A = s.def.ally;
        s.ally = g.ally(A.id) || g.addAlly(Object.assign({}, A, m.pos(A)));
        // Acompañantes (cazas de escolta): se reponen si faltan, junto al aliado. { id, kind, label, color, hp, orbit }
        for (const c of s.def.escorts || []) {
          if (g.ally(c.id) || (m.vars.fallen || {})[c.id]) continue;   // los caídos no regresan
          g.addAlly(Object.assign({ guard: A.id }, c, { x: s.ally.x + Math.cos(c.orbit || 0) * 200, y: s.ally.y + Math.sin(c.orbit || 0) * 200 }));
        }
        s.i = 0; s.ph = 'go'; s.left = 0; s.until = 0; s.waiting = false;
        // Los aliados no esquivan asteroides: se despeja un corredor a lo largo de TODA la ruta.
        let from = { x: s.ally.x, y: s.ally.y };
        for (const leg of s.def.legs) {
          if (leg.curve) continue;
          const to = m.pos({ poi: leg.to }), len = G.vec.dist(from.x, from.y, to.x, to.y), n = Math.ceil(len / 80);
          for (let k = 0; k <= n; k++) g.map.clearAsteroids(from.x + (to.x - from.x) * k / n, from.y + (to.y - from.y) * k / n, s.ally.radius + 50);
          from = to;
        }
        G.MissionSteps.escortRoute.begin(s, m, g);
      },
      begin(s, m, g) {
        const leg = s.def.legs[s.i];
        const T = G.MissionSteps.escortRoute;
        s.ally.path = leg.curve ? T.curvePath(s, g, leg.curve) : [m.pos({ poi: leg.to })]; s.ally.pathI = 0;
        s.pulseI = leg.curve ? s.pulseI : s.ally.path.length; s.pulse = false;
        s.ally.speed = s.def.speed || 110; s.ally.leash = s.def.leash || 800;
        s.ph = 'go';
        s.legLen = T.remain(s) || 1;
        if (leg.startSay) m.say(leg.startSay);
        s.evs = (leg.events || []).map((E) => ({ E, st: 0, foes: [] }));
        if (leg.waveSet) g.startWaves(leg.waveSet, { ally: s.ally, frac: s.def.allyFrac !== undefined ? s.def.allyFrac : 0.4 });
      },
      // Ruta en curva (`leg.curve`): desde el rumbo actual (el de la parada anterior `from` hasta el aliado) gira por el lado corto hasta
      // `heading` (grados; 90 = hacia abajo) con radio `radius`, sigue recto `slow` px y, al llegar ahí (s.pulseI), enciende el motor de pulsos
      // (`pulseSpeed` durante `pulseTime` s por un tramo recto `tail`) y sale de escena.
      curvePath(s, g, C) {
        const a = s.ally, from = g.map.poi(C.from), R = C.radius || 800;
        let h = Math.atan2(a.y - from.y, a.x - from.x);
        const target = (C.heading !== undefined ? C.heading : 90) * Math.PI / 180;
        const d = ((target - h + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;   // giro corto con signo
        const n = Math.max(2, Math.ceil(Math.abs(d) / (12 * Math.PI / 180))), dh = d / n, seg = R * Math.abs(dh);
        const pts = []; let x = a.x, y = a.y;
        const push = () => { y = Math.min(y, g.map.h - 150); pts.push({ x, y }); g.map.clearAsteroids(x, y, a.radius + 60); };
        for (let k = 0; k < n; k++) { h += dh; x += Math.cos(h) * seg; y += Math.sin(h) * seg; push(); }
        const ux = Math.cos(h), uy = Math.sin(h);
        for (let k = 0; k < Math.ceil((C.slow || 900) / 200); k++) { x += ux * 200; y += uy * 200; push(); }
        s.pulseI = pts.length;
        for (let k = 0; k < Math.ceil((C.tail || 4500) / 300); k++) { x += ux * 300; y += uy * 300; push(); }
        return pts;
      },
      // Secuencia de salida (`leg.launch = { ready, ack, engine, pilot }`): el aliado avisa y, en cadena, cada superviviente confirma y enciende
      // su motor; el jugador es el último. Desde el aviso los aliados son inmunes; el jugador lo es cuando enciende el suyo (animación
      // de propulsión, como en la misión 1). Luego todos se van a pulsos `pulseTime` s y la misión termina en éxito.
      launch(s, m, g, leg) {
        const a = s.ally, L = leg.launch, C = leg.curve, T = G.MissionSteps.escortRoute;
        s.ph = 'launch'; s.seq = [];
        for (const al of g.allies) if (al === a || al.kind === 'escort') al.immune = true;
        const add = (lines, fn) => { const u = g.dialogue.play(lines); s.seq.push({ at: u - 1, fn: fn || (() => {}) }); };   // fn al empezar la última línea
        add([['obregon', L.ready, 1.2]], () => T.ignite(g, a, C.preSpeed || 260, true));
        for (const c of s.def.escorts || []) {
          if (!g.ally(c.id)) continue;
          add([[c.id, L.ack, 0.9]]);
          add([[c.id, L.engine, 0.9]], () => { const al = g.ally(c.id); if (al) T.ignite(g, al, 0, false); });
        }
        add([['piloto', L.pilot, 1.4]], () => {
          for (const al of g.allies) if (al === a || al.kind === 'escort') { al.burst = true; al.ignited = true; }
          a.speed = C.pulseSpeed || 1100; a.leash = 1e9;
          if (g.player.alive) { g.startPropulsion(Math.PI / 2); g.player.safe = true; }
          g.particles.emit(a.x, a.y, 0, 0, 0.6, 110, '#ffffff', 'ring', 0); g.camera.shake(0.5);
          s.ph = 'pulse'; s.left = C.pulseTime || 4.5;
        });
      },
      ignite(g, al, speed, keepLeash) {
        al.ignited = true;
        if (speed) { al.speed = speed; al.leash = 1e9; }
        g.particles.emit(al.x, al.y, 0, 0, 0.6, 70, '#9fd8ff', 'ring', 0); g.camera.shake(0.2);
      },
      trail(g) {
        for (const al of g.allies) if (al.ignited && al.alive) {
          const ang = al.angle, sp = al.burst ? 360 : 160;
          g.particles.emit(al.x - Math.cos(ang) * al.radius, al.y - Math.sin(ang) * al.radius, -Math.cos(ang) * sp, -Math.sin(ang) * sp, 0.5, al.burst ? 7 : 4, '#9fd8ff', 'dot', 0);
        }
      },
      // Distancia que falta hasta el punto de pulsos (o hasta la parada en las rutas rectas).
      remain(s) {
        const a = s.ally, p = a.path;
        if (a.pathI >= s.pulseI) return 0;
        let r = G.vec.dist(a.x, a.y, p[a.pathI].x, p[a.pathI].y);
        for (let k = a.pathI; k < s.pulseI - 1; k++) r += G.vec.dist(p[k].x, p[k].y, p[k + 1].x, p[k + 1].y);
        return r;
      },
      // Sin hostiles (ni de las oleadas ni sueltos) a menos de 2200 px del jugador.
      calm(g) { return !g.enemies.some((e) => e.alive && !e.rock && !e.holo && g.distTo(e) < 2200); },
      // Ataques dirigidos de un tramo (`leg.events`): al pasar la fracción `at` del recorrido, grupos de hostiles se lanzan contra
      // acompañantes concretos (que pueden salvarse o morir según lo que haga el jugador). Cuando todos esos hostiles caen suena `endSay`.
      // events: [{ at, say, endSay, hits: [{ target, type, n }] }]
      event(s, m, g, leg) {
        const a = s.ally;
        const prog = 1 - G.MissionSteps.escortRoute.remain(s) / s.legLen;
        for (const ev of s.evs) {
          const E = ev.E;
          if (ev.st === 0) {
            if (prog < E.at || g.dialogue.finished < (s.evUntil || 0)) continue;
            for (const h of E.hits) {
              const tgt = g.ally(h.target);
              if (!tgt) continue;
              for (let i = 0; i < h.n; i++) {
                const ang = (i / h.n) * Math.PI * 2 + Math.random() * 0.4, e = g.spawnEnemy(h.type || 'strain', tgt.x + Math.cos(ang) * 950, tgt.y + Math.sin(ang) * 950);
                e.face(tgt.x, tgt.y); e.target = tgt; ev.foes.push(e);
              }
              g.toast(`¡${tgt.label} bajo ataque!`, '#ff8a6a');
            }
            ev.st = ev.foes.length ? 1 : 2;
            if (E.say && ev.foes.length) s.evUntil = m.say(E.say);
          } else if (ev.st === 1 && !ev.foes.some((e) => e.alive)) {
            ev.st = 2;
            if (E.endSay) s.evUntil = m.say(E.endSay);
          }
        }
      },
      update(s, m, g, dt) {
        const a = s.ally, d = s.def, leg = d.legs[s.i], T = G.MissionSteps.escortRoute;
        if (!a.alive || !leg) return;
        for (const c of d.escorts || []) if (!g.ally(c.id)) { m.vars.fallen = m.vars.fallen || {}; m.vars.fallen[c.id] = true; }
        const near = g.player.alive && G.vec.dist(g.player.x, g.player.y, a.x, a.y) < (d.near || 900);
        if (s.ph === 'go') {
          if (s.evs.length) T.event(s, m, g, leg);
          if (leg.curve && leg.launch && a.pathI >= s.pulseI) { T.launch(s, m, g, leg); return; }
          if (leg.curve && a.pathI >= s.pulseI) {   // motor de pulsos
            s.ph = 'pulse'; s.left = leg.curve.pulseTime || 4.5; a.speed = leg.curve.pulseSpeed || 620; a.leash = 1e9;
            if (leg.pulseSay) m.say(leg.pulseSay);
            g.particles.emit(a.x, a.y, 0, 0, 0.6, 90, '#9fd8ff', 'ring', 0); g.camera.shake(0.3);
            return;
          }
          if (a.pathI < a.path.length) return;
          g.stopWaves();   // llegó a la parada: las oleadas paran (los hostiles que queden hay que destruirlos)
          if (leg.final) { a.leave(g, leg.doneText || `${a.label} a salvo`); s.ph = 'done'; }
          else {
            s.ph = 'wait';
            a.hp = Math.min(a.maxHp, a.hp + a.maxHp * (d.stopHeal !== undefined ? d.stopHeal : 0.25));   // la estación repara al transporte
            g.toast(`${a.label}: casco reparado en la estación`, '#9fffb0');
          }
        }
        // Reparación rápida del jugador mientras está junto a la estación (el Obregon acoplado).
        if ((s.ph === 'wait' || s.ph === 'hold') && near && g.player.alive) {
          for (const al of g.allies) if (al.kind === 'escort' && al.alive && al.hp < al.maxHp) al.hp = Math.min(al.maxHp, al.hp + al.maxHp * (d.stopRepair !== undefined ? d.stopRepair : 0.08) * dt);
          const pl = g.player;
          if (pl.hull < pl.hullMax) pl.hull = Math.min(pl.hullMax, pl.hull + pl.hullMax * (d.stopRepair !== undefined ? d.stopRepair : 0.08) * dt);
        }
        if (s.ph === 'launch') {
          while (s.seq.length && g.dialogue.finished >= s.seq[0].at) { const { fn } = s.seq.shift(); if (fn) fn(); }
          T.trail(g);
        }
        if (s.ph === 'pulse') {
          s.left -= dt;
          T.trail(g);
          if (!leg.launch) g.particles.emit(a.x - Math.cos(a.angle) * a.radius, a.y - Math.sin(a.angle) * a.radius, -Math.cos(a.angle) * 200, -Math.sin(a.angle) * 200, 0.5, 5, '#9fd8ff', 'dot', 0);
          if (s.left <= 0) {
            g.stopWaves();
            for (const al of g.allies) if (al.kind === 'escort') al.leave(g);
            a.leave(g, leg.doneText || `${a.label} a salvo`); s.ph = 'done';
          }
        }
        if (s.ph === 'wait') {
          if (near && T.calm(g)) { if (leg.say) s.until = m.say(leg.say); s.left = leg.hold || 12; s.ph = 'hold'; }
        } else if (s.ph === 'hold') {
          if (near) s.left -= dt;
          if (s.left <= 0 && g.dialogue.finished >= s.until) { g.toast(leg.boardDone || `${a.label}: abordaje completado`, '#9fffb0'); s.i++; if (s.i < d.legs.length) T.begin(s, m, g); else s.ph = 'finished'; }
        }
      },
      done(s) { return s.ph === 'finished' || (s.ph === 'done' && s.ally.docked); },
      failed(s) { return !s.ally.alive && !s.ally.docked ? s.def.failText || `${s.ally.label} destruido` : null; },
      objective(s, m, g) {
        const a = s.ally, hp = Math.ceil(100 * a.hp / a.maxHp), leg = s.def.legs[Math.min(s.i, s.def.legs.length - 1)];
        if (s.ph === 'wait' && !G.MissionSteps.escortRoute.calm(g))
          return { text: 'Destruye a los hostiles cercanos antes del abordaje', x: null, y: null, info: `casco ${hp} %` };
        if (s.ph === 'wait' || s.ph === 'hold')
          return { text: leg.boardText || 'Cubre el abordaje: permanece junto al ' + a.label, x: a.x, y: a.y, zone: s.def.near || 900,
            info: s.ph === 'hold' ? `${Math.ceil(Math.max(0, s.left))} s · casco ${hp} %` : `casco ${hp} %` };
        if (s.ph === 'launch') return { text: leg.launchText || 'Preparando la salida: mantente junto al Obregon', x: a.x, y: a.y, info: `casco ${hp} %` };
        if (s.ph === 'pulse') return { text: leg.pulseText || 'Motor de pulsos en marcha', x: a.x, y: a.y, info: `casco ${hp} %` };
        return { text: leg.goText || 'Escolta: ' + a.label, x: a.x, y: a.y, info: `casco ${hp} %${a.waiting ? ' · espera a que te acerques' : ''}` };
      },
    },
  });
})();

;

// ---- js/ui/minimap.js ----
// Minimapa circular (abajo a la izquierda; en táctil arriba a la derecha, porque abajo están los joysticks) y mapa grande (M / Tab).
G.Minimap = {
  R: 90,          // radio en pantalla (180 px de diámetro)
  range: 2600,    // radio de mundo que cubre
  margin: 16,

  center(cam) {
    if (G.Touch && G.Touch.active) return { x: cam.viewW - this.margin - this.R, y: this.margin + this.R };
    return { x: this.margin + this.R, y: cam.viewH - this.margin - this.R };
  },

  draw(ctx, game, cam) {
    const R = this.R, { x: cx, y: cy } = this.center(cam);
    const p = game.player, s = R / this.range;
    const toMini = (wx, wy) => ({ x: cx + (wx - p.x) * s, y: cy + (wy - p.y) * s });

    ctx.save();
    // Fondo
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(4,12,26,0.78)';
    ctx.fill();
    ctx.save();
    ctx.clip();

    // Anillo del alcance del radar
    ctx.strokeStyle = 'rgba(110,230,255,0.15)';
    ctx.setLineDash([3, 4]);
    ctx.beginPath(); ctx.arc(cx, cy, game.radarRange * s, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);

    // Línea roja de la zona jugable (difusa)
    const mp = game.map, b0 = toMini(mp.minX, mp.minY);
    G.MapIcons.redLine(ctx, b0.x, b0.y, (mp.maxX - mp.minX) * s, (mp.maxY - mp.minY) * s);

    // Pulso de escaneo
    const sc = game.scanner;
    if (sc.active) {
      const o = toMini(sc.x, sc.y);
      ctx.strokeStyle = `rgba(110,230,255,${0.8 * (1 - sc.pulseR / sc.maxR)})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(o.x, o.y, sc.pulseR * s, 0, Math.PI * 2); ctx.stroke();
      ctx.lineWidth = 1;
    }

    // POIs descubiertos
    for (const poi of game.map.pois) {
      if (!poi.discovered) continue;
      const m = toMini(poi.x, poi.y);
      G.MapIcons.poi(ctx, poi.kind, m.x, m.y, 4);
    }

    // Objetos escaneados
    for (const pk of game.map.pickups) {
      if (pk.scanT <= 0) continue;
      const m = toMini(pk.x, pk.y);
      ctx.fillStyle = G.data.pickupStyle[pk.kind].color;
      ctx.fillRect(m.x - 1.5, m.y - 1.5, 3, 3);
    }

    // Minas escaneadas
    for (const mn of game.mines.list) {
      if (mn.scanT <= 0) continue;
      const m = toMini(mn.x, mn.y);
      ctx.fillStyle = G.data.mines.types[mn.type].color;
      ctx.fillRect(m.x - 1, m.y - 1, 2, 2);
    }

    // Enemigos (radar o escaneo; el radar no detecta a los camuflados)
    for (const e of game.enemies) {
      if (!e.alive || e.attached) continue;
      const d = G.vec.dist(p.x, p.y, e.x, e.y);
      const byRadar = game.radarEnabled && d < game.radarRange && e.isVisible(game);
      if (!byRadar && e.scanT <= 0) continue;
      const m = toMini(e.x, e.y);
      ctx.globalAlpha = byRadar ? 1 : Math.min(1, e.scanT);
      ctx.fillStyle = e.def.threat ? '#ffae4a' : '#ff4a5a';
      const sz = e.radius > 11 ? 3.5 : 2.5;
      ctx.fillRect(m.x - sz / 2, m.y - sz / 2, sz, sz);
    }
    ctx.globalAlpha = 1;

    // Contactos lejanos del radar (escena del nivel 1)
    if (game.radarEnabled && game.radarBlips.length) {
      ctx.fillStyle = '#ff3a4a';
      for (const b of game.radarBlips) {
        const m = toMini(b.x, b.y);
        ctx.globalAlpha = Math.min(1, b.life / 5) * (0.6 + 0.4 * Math.sin(game.time * 5 + b.x));
        ctx.fillRect(m.x - 1.2, m.y - 1.2, 2.4, 2.4);
      }
      ctx.globalAlpha = 1;
    }
    ctx.restore(); // fin del clip

    // Objetivo (pegado al borde si está fuera de alcance)
    const obj = game.objective;
    if (obj && obj.x != null) {
      let dx = (obj.x - p.x) * s, dy = (obj.y - p.y) * s;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > R - 6) { dx *= (R - 6) / d; dy *= (R - 6) / d; }
      G.MapIcons.objective(ctx, cx + dx, cy + dy, 5, game.time);
    }

    // Aliados de misión
    for (const a of game.allies) {
      if (!a.alive) continue;
      const m = toMini(a.x, a.y);
      if ((m.x - cx) ** 2 + (m.y - cy) ** 2 > (R - 4) ** 2) continue;
      ctx.fillStyle = a.color;
      ctx.beginPath(); ctx.arc(m.x, m.y, 3.5, 0, Math.PI * 2); ctx.fill();
    }

    // Jugador
    G.MapIcons.player(ctx, cx, cy, p.angle, p.color, 6);

    // Borde
    ctx.strokeStyle = 'rgba(140,190,255,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, Math.PI * 2); ctx.stroke();

    ctx.font = '10px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = game.radarEnabled ? 'rgba(110,230,255,0.7)' : 'rgba(255,90,90,0.9)';
    ctx.fillText(game.radarEnabled ? 'RADAR' : 'RADAR APAGADO', cx, cy - R + 8);
    ctx.restore();
  },
};

// Mapa grande (M / Tab): como el minimapa, centrado en el jugador (no es fijo). Abarca `bigMapCells` cuadros.
G.BigMap = {
  draw(ctx, game, cam) {
    const m = game.map, p = game.player, W = cam.viewW, H = cam.viewH;
    const cells = G.data.world.bigMapCells, c = m.exploreCell;
    const size = Math.min(W - 80, H - 110);                 // lado de la ventana cuadrada en pantalla
    const s = size / (cells * c);
    const cx = W / 2, cy = H / 2 + 14;
    const T = (wx, wy) => ({ x: cx + (wx - p.x) * s, y: cy + (wy - p.y) * s });
    const half = size / 2;

    ctx.save();
    ctx.fillStyle = 'rgba(0,4,14,0.88)';
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(4,12,26,0.9)';
    ctx.fillRect(cx - half, cy - half, size, size);
    ctx.beginPath(); ctx.rect(cx - half, cy - half, size, size); ctx.clip();

    // Cuadros explorados y rejilla
    const span = cells / 2 + 1, pcx = Math.floor((p.x - m.minX) / c), pcy = Math.floor((p.y - m.minY) / c);
    const q0 = T(m.minX + (pcx - Math.ceil(span)) * c, m.minY + (pcy - Math.ceil(span)) * c);
    ctx.fillStyle = 'rgba(50,90,150,0.28)';
    for (let y = pcy - Math.ceil(span); y <= pcy + Math.ceil(span); y++) {
      for (let x = pcx - Math.ceil(span); x <= pcx + Math.ceil(span); x++) {
        if (x < 0 || y < 0 || x >= m.ecols || y >= m.erows || !m.explored[y * m.ecols + x]) continue;
        const o = T(m.minX + x * c, m.minY + y * c);
        ctx.fillRect(o.x, o.y, c * s + 0.5, c * s + 0.5);
      }
    }
    ctx.strokeStyle = 'rgba(120,160,220,0.10)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = -Math.ceil(span); i <= Math.ceil(span); i++) {
      const gx = T(m.minX + (pcx + i) * c, 0).x, gy = T(0, m.minY + (pcy + i) * c).y;
      ctx.moveTo(gx, cy - half); ctx.lineTo(gx, cy + half);
      ctx.moveTo(cx - half, gy); ctx.lineTo(cx + half, gy);
    }
    ctx.stroke();

    // Zona cargada (11 × 11 cuadros alrededor del jugador)
    const R = G.data.world.activeRadius, a0 = T((game.chunks.pcx - R) * c, (game.chunks.pcy - R) * c);
    ctx.strokeStyle = 'rgba(110,230,255,0.25)';
    ctx.setLineDash([6, 6]);
    ctx.strokeRect(a0.x, a0.y, (2 * R + 1) * c * s, (2 * R + 1) * c * s);
    ctx.setLineDash([]);

    // Zona de misión y línea roja difusa
    const z = T(0, 0);
    ctx.strokeStyle = 'rgba(255,230,120,0.18)';
    ctx.strokeRect(z.x, z.y, m.w * s, m.h * s);
    const b0 = T(m.minX, m.minY);
    G.MapIcons.redLine(ctx, b0.x, b0.y, (m.maxX - m.minX) * s, (m.maxY - m.minY) * s);

    // POIs descubiertos
    ctx.font = '11px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    for (const poi of m.pois) {
      if (!poi.discovered) continue;
      const q = T(poi.x, poi.y);
      G.MapIcons.poi(ctx, poi.kind, q.x, q.y, 6);
      ctx.fillStyle = G.data.poiStyle[poi.kind].color;
      ctx.fillText(poi.label, q.x, q.y + 9);
    }

    // Objetos escaneados
    for (const pk of m.pickups) {
      if (pk.scanT <= 0) continue;
      const q = T(pk.x, pk.y);
      ctx.fillStyle = G.data.pickupStyle[pk.kind].color;
      ctx.fillRect(q.x - 2, q.y - 2, 4, 4);
    }

    // Enemigos escaneados
    for (const e of game.enemies) {
      if (!e.alive || e.scanT <= 0) continue;
      const q = T(e.x, e.y);
      ctx.globalAlpha = Math.min(1, e.scanT);
      ctx.fillStyle = '#ff4a5a';
      ctx.fillRect(q.x - 1.5, q.y - 1.5, 3, 3);
    }
    ctx.globalAlpha = 1;

    for (const a of game.allies) {
      if (!a.alive) continue;
      const q = T(a.x, a.y);
      ctx.fillStyle = a.color;
      ctx.beginPath(); ctx.arc(q.x, q.y, 4, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();

    // Objetivo (flecha amarilla pegada al borde de la ventana si queda fuera)
    ctx.save();
    const obj = game.objective;
    if (obj && obj.x != null) {
      let dx = (obj.x - p.x) * s, dy = (obj.y - p.y) * s;
      const k = Math.max(Math.abs(dx), Math.abs(dy)) / (half - 8);
      if (k > 1) { dx /= k; dy /= k; }
      G.MapIcons.objective(ctx, cx + dx, cy + dy, 7, game.time);
    }
    G.MapIcons.player(ctx, cx, cy, p.angle, p.color, 8);
    ctx.strokeStyle = 'rgba(140,190,255,0.5)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(cx - half, cy - half, size, size);

    // Título
    ctx.fillStyle = '#e8f0ff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 16px Consolas, monospace';
    ctx.textBaseline = 'top';
    ctx.fillText('MAPA DEL SECTOR', W / 2, 14);
    ctx.font = '11px Consolas, monospace';
    ctx.fillStyle = '#9fb3d9';
    ctx.fillText(G.Touch.active ? 'Toca CERRAR para volver' : 'M / Tab para cerrar', W / 2, 34);
    ctx.restore();
  },
};

// Iconos compartidos por minimapa y mapa grande.
G.MapIcons = {
  // Línea roja difusa (borde de la zona jugable): varias pasadas anchas y tenues.
  redLine(ctx, x, y, w, h) {
    ctx.save();
    for (const [lw, a] of [[9, 0.07], [5, 0.12], [2.5, 0.25]]) {
      ctx.strokeStyle = `rgba(255,80,90,${a})`;
      ctx.lineWidth = lw;
      ctx.strokeRect(x, y, w, h);
    }
    ctx.restore();
  },

  poi(ctx, kind, x, y, r) {
    const st = G.data.poiStyle[kind];
    ctx.strokeStyle = ctx.fillStyle = st.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    switch (st.icon) {
      case 'x': ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r); ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r); ctx.stroke(); break;
      case 'o': ctx.arc(x, y, r * 0.8, 0, Math.PI * 2); ctx.fill(); break;
      case 'ring': ctx.arc(x, y, r, 0, Math.PI * 2); ctx.stroke(); break;
      default: ctx.rect(x - r * 0.8, y - r * 0.8, r * 1.6, r * 1.6); ctx.stroke();
    }
  },

  objective(ctx, x, y, r, t) {
    const k = 1 + 0.25 * Math.sin(t * 6);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.PI / 4);
    ctx.strokeStyle = '#ffe24a';
    ctx.lineWidth = 2;
    ctx.strokeRect(-r * k, -r * k, r * 2 * k, r * 2 * k);
    ctx.restore();
  },

  player(ctx, x, y, angle, color, r) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(r, 0); ctx.lineTo(-r * 0.7, -r * 0.6); ctx.lineTo(-r * 0.3, 0); ctx.lineTo(-r * 0.7, r * 0.6);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  },
};

;

// ---- js/ui/hud.js ----
// HUD (DISENO.md 7): barras, habilidades, objetivo (con contador, cuenta atrás y secundarios), barra de jefe,
// avisos, flechas de borde, minimapa, radio, mapa grande, pausa, muerte y final de misión.
G.HUD = {
  k: 1,   // px CSS por unidad del HUD (lo fija main.js)
  draw(ctx, game, cam) {
    this._dronePanelVisible = !!game.player.drones;
    this.touch = !!(G.Touch && G.Touch.active);
    const small = Math.min(cam.viewW, cam.viewH * 16 / 9);   // ancho útil (en pantallas bajas manda la altura)
    this.barW = small < 900 ? 130 : 200;
    this.statsWidth = this.barW + 130;
    G.Minimap.R = Math.round(G.util.clamp(Math.min(cam.viewW, cam.viewH) * 0.125, this.touch ? 46 : 56, 90));
    G.Minimap.margin = this.touch ? 10 : 16;
    this.hurtVignette(ctx, game, cam);
    this.edgeIndicators(ctx, game, cam);
    this.stats(ctx, game, cam);
    let top = this.objective(ctx, game, cam);
    top = this.bossBar(ctx, game, cam, top);
    this.toasts(ctx, game, cam, top);
    const ch = game.chunks;
    if (ch.recalling) {
      this.centerText(ctx, cam, 'FUERA DE COBERTURA — PILOTO AUTOMÁTICO DE REGRESO', cam.viewH * 0.28, '#ff8a6a', 16, 0.6 + 0.4 * Math.sin(game.time * 8));
    } else if (ch.outside) {
      this.centerText(ctx, cam, `FUERA DE LAS ANTENAS — VUELVE AL SECTOR (${Math.ceil(ch.oobT)} s)`, cam.viewH * 0.28, '#ff5a6a', 16, 0.5 + 0.5 * Math.sin(game.time * 8));
    }
    G.Minimap.draw(ctx, game, cam);
    if (game.showHint && !game.dialogue.cur && !(G.Touch && G.Touch.active)) this.hint(ctx, cam, game);
    if (!this.touch || game.state === 'playing') game.dialogue.draw(ctx, cam, game.time);   // en táctil taparía los botones de pausa y fin

    if (game.bigMap) G.BigMap.draw(ctx, game, cam);
    const t = this.touch;   // en táctil los avisos y botones de G.Touch dicen qué tocar
    if (game.state === 'paused') this.overlay(ctx, cam, 'PAUSA', t ? '' : 'Esc para continuar');
    const cp = game.mission && game.mission.checkpoint ? ' desde el punto de control' : '';
    if (game.state === 'dead' && game.deadT > 1) {
      this.overlay(ctx, cam, 'NAVE DESTRUIDA',
        `Bajas: ${game.kills} · Créditos: +${game.credits} · Investigación: +${game.research}` + (t ? '' : `   —   Enter reintentar${cp} · Esc volver al hangar`));
    }
    if (game.state === 'failed' && game.deadT > 1) {
      this.overlay(ctx, cam, 'MISIÓN FALLIDA', game.endReason + (t ? '' : `   —   Enter reintentar${cp} · Esc volver al hangar`), '#ff8a6a');
    }
    if (game.state === 'won') {
      this.overlay(ctx, cam, 'MISIÓN CUMPLIDA', game.deadT > 1.2 && !t ? 'Enter para continuar' : '', '#5dff8a');
    }
  },

  hurtVignette(ctx, game, cam) {
    if (game.hurtFlash <= 0) return;
    const g = ctx.createRadialGradient(cam.viewW / 2, cam.viewH / 2, Math.min(cam.viewW, cam.viewH) * 0.35,
      cam.viewW / 2, cam.viewH / 2, Math.max(cam.viewW, cam.viewH) * 0.75);
    g.addColorStop(0, 'rgba(255,0,0,0)');
    g.addColorStop(1, `rgba(255,30,30,${0.45 * game.hurtFlash})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cam.viewW, cam.viewH);
  },

  // --- Arriba a la izquierda: nave, casco, escudo, créditos y habilidades ---
  stats(ctx, game, cam) {
    const p = game.player, x = 16, y = 16, bw = this.barW || 200;
    ctx.save();
    ctx.font = '12px Consolas, monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = p.color;
    ctx.fillText(p.name.toUpperCase(), x, y + 4);

    this.bar(ctx, x, y + 18, bw, 10, p.hull / p.hullMax, p.hull / p.hullMax > 0.3 ? '#5dff8a' : '#ff4a4a', 'CASCO',
      `${Math.ceil(p.hull)}/${p.hullMax}`);
    let yy = y + 36;
    if (p.shieldMax > 0) {
      this.bar(ctx, x, yy, bw, 8, p.shield / p.shieldMax, '#6fdcff', 'ESCUDO', `${Math.floor(p.shield)}/${p.shieldMax}`);
      yy += 18;
    }
    if (p.ramT > 0) {   // barras extra del modo bala
      this.bar(ctx, x, yy, bw, 6, p.ramHull / p.ramHullMax, '#ffb45e', 'CASCO+', `${Math.ceil(p.ramHull)} · ${p.ramT.toFixed(1)} s`);
      this.bar(ctx, x, yy + 12, bw, 6, p.ramShield / p.ramShieldMax, '#ffe38f', 'ESC.+', `${Math.ceil(p.ramShield)}`);
      yy += 30;
    }

    ctx.fillStyle = '#ffd36b';
    ctx.fillText(`CRÉDITOS +${game.credits}`, x, yy + 4);
    ctx.fillStyle = '#c99bff';
    ctx.fillText(`${bw < 200 ? 'INV.' : 'INVESTIGACIÓN'} +${game.research}`, x + 130, yy + 4);
    ctx.fillStyle = '#b0bcd8';
    const sp = game.spawner;
    let waves = 'OFF';
    if (sp.enabled) {
      if (sp.done) waves = 'FIN';
      else if (sp.state === 'waiting') waves = `${sp.number} en ${Math.ceil(sp.t)} s`;
      else waves = `${sp.number} (${sp.remaining})`;
    }
    ctx.fillText(`BAJAS ${game.kills}   ENEMIGOS ${game.enemies.length}${sp.setId ? `   OLEADA ${waves}` : ''}`, x, yy + 20);

    // Habilidades
    let ax = x;
    const abil = this.touch ? [] : this.abilityList(game), tagY = yy + (this.touch ? 40 : 86);   // en táctil van en los botones y joysticks
    for (const it of abil) {
      this.ability(ctx, ax, yy + 34, it);
      ax += 42;
    }

    // Estados alterados
    const st = p.status, tags = [];
    if (st.slowT > 0) tags.push([`RALENTIZADO ${st.slowT.toFixed(1)}`, '#ffae4a']);
    if (st.disabledT > 0) tags.push([`SISTEMAS INHABILITADOS ${st.disabledT.toFixed(1)}`, '#ff6a6a']);
    if (st.empT > 0) tags.push([`EMP ${st.empT.toFixed(1)}`, '#ff6a6a']);
    if (st.pullT > 0) tags.push(['ATRAÍDO', '#ff6a8a']);
    if (p.parasites > 0) tags.push([`PARÁSITOS ×${p.parasites}`, '#c6ff3a']);
    if (game.marked) tags.push(['MARCADO', '#ff4040']);
    if (p.repairing) tags.push(['REPARANDO', '#5dff8a']);
    tags.forEach(([t, c], i) => { ctx.fillStyle = c; ctx.fillText(t, x, tagY + i * 15); });
    this.statsBottom = tagY + tags.length * 15 + 10;
    ctx.restore();

    if (this.touch) return;   // en táctil su estado está en los botones VANT y ASIL
    this.dronePanel(ctx, game, cam);
    this.asilPanel(ctx, game, cam);
  },

  // Estado de Asil (abajo a la derecha, sobre los vants): lista, en el mapa (tiempo) o en enfriamiento.
  asilPanel(ctx, game, cam) {
    const A = game.asil;
    if (!A || !(A.unlocked || A.mode === 'always' || A.mode === 'locked')) return;
    const w = 170, h = 40, x = cam.viewW - w - 16, y = cam.viewH - h - 16 - (game.player.drones ? 62 : 0);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(159,255,176,0.4)'; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.font = '12px Consolas, monospace'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillStyle = '#9fffb0';
    const frac = A.mode === 'always' ? 1 : A.present ? A.t / G.data.asil.duration : A.cd > 0 ? 1 - A.cd / G.data.asil.cooldown : 1;
    const txt = A.mode === 'locked' ? 'ASIL · no disponible' : A.mode === 'always' ? 'ASIL · presente'
      : A.present ? `ASIL · ${Math.ceil(A.t)} s` : A.cd > 0 ? `ASIL · ${Math.ceil(A.cd)} s` : 'ASIL [' + G.Keys.label(G.Keys.code('asil')) + '] lista';
    ctx.fillText(txt, x + 10, y + 13);
    ctx.fillStyle = 'rgba(159,255,176,0.2)'; ctx.fillRect(x + 10, y + 26, w - 20, 5);
    ctx.fillStyle = A.mode === 'locked' ? '#5a6478' : '#9fffb0'; ctx.fillRect(x + 10, y + 26, (w - 20) * Math.max(0, Math.min(1, frac)), 5);
    ctx.restore();
  },

  // Lista de iconos de habilidad según los sistemas de la nave.
  abilityList(game) {
    const p = game.player, sys = p.sys, A = G.data.abilities, W = G.data.weapons;
    const cdItem = (key, label, cd, total, extra = {}) =>
      Object.assign({ key, label, frac: cd > 0 ? 1 - cd / total : 1, secs: cd > 0 ? Math.ceil(cd) : null }, extra);
    const sc = game.scanner;
    const KL = (a) => (this.touch ? '' : G.Keys.label(G.Keys.code(a)).toUpperCase());   // en táctil, sin teclas
    const list = [cdItem(KL('scan'), 'ESCANEO', sc.cd, sc.cooldown)];
    if (sys.ray) list.push(cdItem(KL('missile'), 'RAYO', p.cd.ray, W.ray.cooldown * p.cdMult, { blocked: p.emp }));
    if (sys.missiles || sys.swarm) {
      const frac = p.missileAmmo > 0 ? 1 : p.missileReloadT / W.missile.reload;
      list.push({ key: KL('missile'), label: `MISIL ${p.missileAmmo}`, frac, secs: null, blocked: p.emp });
    }
    if (sys.dash) {
      const D = A.dash, none = p.dashCharges <= 0;
      list.push({ key: KL('boost'), label: `IMPULSO ${p.dashCharges}`, frac: none ? p.dashT / D.recharge : 1, secs: null, blocked: p.emp });
    }
    if (sys.boost) list.push(cdItem(KL('boost'), 'BOOST', p.cd.boost, A.boost.cooldown * p.cdMult, { active: p.boosting, blocked: p.emp }));
    if (sys.teleport) list.push(cdItem(KL('teleport'), 'SALTO', p.cd.teleport, A.teleport.cooldown * p.cdMult, { blocked: p.emp }));
    if (sys.activeShield) {
      list.push(cdItem(KL('shield'), 'ESCUDO', p.cd.shield, A.activeShield.cooldown * p.cdMult,
        { active: p.shieldQT > 0, blocked: p.emp || p.disabled }));
    }
    if (sys.ram || sys.nova || sys.tesla || sys.vortex) {
      const key = sys.ram ? 'ram' : sys.nova ? 'nova' : sys.tesla ? 'tesla' : 'vortex';
      list.push(cdItem(KL('shield'), { ram: 'BALA', nova: 'NOVA', tesla: 'TESLA', vortex: 'VÓRTICE' }[key], p.cd.special, A[key].cooldown * p.cdMult,
        { active: p.ramT > 0 || p.teslaT > 0 || !!p.vortex, blocked: p.emp || (sys.tesla && p.disabled) }));
    }
    return list;
  },

  // Panel de vants (abajo a la derecha).
  dronePanel(ctx, game, cam) {
    const dr = game.player.drones;
    if (!dr) return;
    const w = Math.max(170, 110 + dr.max * 15), h = 54, x = cam.viewW - w - 16, y = cam.viewH - h - 16;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(143,255,224,0.4)';
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.font = '12px Consolas, monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8fffe0';
    ctx.fillText(`VANTS ${dr.count}/${dr.max}`, x + 10, y + 14);
    for (let i = 0; i < dr.max; i++) {
      ctx.fillStyle = i < dr.count ? (game.player.disabled ? '#5b7a74' : '#8fffe0') : 'rgba(143,255,224,0.15)';
      ctx.fillRect(x + 100 + i * 15, y + 9, 10, 10);
    }
    ctx.fillStyle = dr.auto ? '#5dff8a' : '#9fb3d9';
    ctx.fillText(`AUTO (${G.Keys.label(G.Keys.code('drones'))}): ${dr.auto ? 'ON' : 'OFF'}`, x + 10, y + 34);
    if (dr.count < dr.max) {
      ctx.fillStyle = 'rgba(143,255,224,0.6)';
      ctx.fillRect(x + 10, y + h - 7, (w - 20) * (dr.timer / dr.deployTime), 3);
    }
    ctx.restore();
  },

  bar(ctx, x, y, w, h, frac, color, label, value) {
    frac = G.util.clamp(frac, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x + 58, y - h / 2, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x + 58, y - h / 2, w * frac, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.strokeRect(x + 58 + 0.5, y - h / 2 + 0.5, w - 1, h - 1);
    ctx.fillStyle = '#d8e2f5';
    ctx.textAlign = 'left';
    ctx.fillText(label, x, y);
    ctx.fillText(value, x + 64 + w, y);
  },

  // Icono de habilidad con relleno de enfriamiento. it: { key, label, frac (1 = lista), secs, active, blocked }
  ability(ctx, x, y, it) {
    const s = 32, ready = it.frac >= 1 && !it.blocked;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x, y, s, s);
    ctx.fillStyle = it.active ? 'rgba(255,255,255,0.45)' : ready ? 'rgba(110,230,255,0.35)' : 'rgba(110,230,255,0.15)';
    const f = G.util.clamp(it.frac, 0, 1);
    ctx.fillRect(x, y + s * (1 - f), s, s * f);
    ctx.strokeStyle = it.blocked ? '#ff5a5a' : ready ? '#6fe6ff' : 'rgba(255,255,255,0.3)';
    ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
    ctx.fillStyle = '#e8f0ff';
    const txt = it.secs ? String(it.secs) : it.key;
    let fs = it.key.length > 2 && !it.secs ? 9 : 13;
    ctx.font = `bold ${fs}px Consolas, monospace`;
    while (fs > 6 && ctx.measureText(txt).width > s - 4) ctx.font = `bold ${--fs}px Consolas, monospace`;   // que quepa en el icono
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, x + s / 2, y + s / 2 + 1);
    if (it.blocked) {
      ctx.strokeStyle = 'rgba(255,90,90,0.8)';
      ctx.beginPath(); ctx.moveTo(x + 4, y + 4); ctx.lineTo(x + s - 4, y + s - 4); ctx.stroke();
    }
    ctx.font = '9px Consolas, monospace';
    ctx.fillStyle = '#9fb3d9';
    ctx.fillText(it.label, x + s / 2, y + s + 8);
    ctx.restore();
  },

  // --- Arriba al centro: objetivo actual, contador/cuenta atrás y objetivos secundarios ---
  // Devuelve la y libre por debajo (para la barra de jefe y los avisos).
  fmtTime(t) { t = Math.ceil(t); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; },

  objective(ctx, game, cam) {
    const o = game.objective;
    if (!o) return 52;
    let text = G.Touch.text(o.text);
    if (o.info) text += `  [${o.info}]`;
    if (o.timer != null) text += `  ⏱ ${this.fmtTime(o.timer)}`;
    if (o.x != null) text += `   ${Math.round(game.distTo(o) / 10) * 10} m`;
    const urgent = o.timer != null && o.timer < 30;
    ctx.save();
    const L = this.objectiveLayout(ctx, cam, text);
    const x = cam.viewW / 2, w = L.w, hh = L.lines.length * L.lh + 10, y = L.y;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - w / 2, y - 13, w, hh);
    ctx.strokeStyle = urgent ? `rgba(255,90,90,${0.5 + 0.5 * Math.sin(game.time * 8)})` : 'rgba(255,226,74,0.5)';
    ctx.strokeRect(x - w / 2 + 0.5, y - 12.5, w - 1, hh - 1);
    ctx.fillStyle = urgent ? '#ff8a6a' : '#ffe24a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    L.lines.forEach((l, i) => ctx.fillText(l, x, y + 1 + i * L.lh));

    // Secundarios
    let yy = y + hh;
    const secs = game.mission ? game.mission.secondary : [];
    ctx.font = `${L.size < 14 ? 11 : 12}px Consolas, monospace`;
    for (const s of secs) {
      ctx.fillStyle = s.done ? '#5dff8a' : s.failed ? '#7a6a6a' : '#b0bcd8';
      ctx.fillText(`${s.done ? '✓' : s.failed ? '✗' : '◇'} Secundario: ${s.def.text}`, x, yy);
      yy += 16;
    }
    ctx.restore();
    return yy + 4;
  },

  // Barra de jefe: nombre y vida total de los enemigos con la etiqueta del paso 'boss'.
  bossBar(ctx, game, cam, top) {
    const B = game.bossBar;
    if (!B) return top;
    let hp = 0, max = 0;
    for (const e of game.enemies) if (e.alive && e.tag === B.tag) { hp += Math.max(0, e.hp); max += e.maxHp; }
    if (max <= 0) return top;
    const w = Math.min(460, cam.viewW - 80), x = cam.viewW / 2 - w / 2, y = top + 8;
    ctx.save();
    ctx.font = 'bold 13px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ff6a8a';
    ctx.fillText((B.name || 'Jefe').toUpperCase(), cam.viewW / 2, y + 6);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x, y + 16, w, 10);
    ctx.fillStyle = '#ff3a6a';
    ctx.fillRect(x, y + 16, w * hp / max, 10);
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.strokeRect(x + 0.5, y + 16.5, w - 1, 9);
    ctx.restore();
    return y + 34;
  },

  // Arriba del todo, centrado, si cabe entre el bloque de stats (izq.) y su simétrico a la derecha (botones
  // táctiles, depurador). Si no cabe: letra menor y hasta dos líneas. Si aun así no hay sitio, bajo las stats.
  statsWidth: 330,
  objectiveLayout(ctx, cam, text) {
    const avail = cam.viewW - 2 * (this.statsWidth + 10);
    for (const size of [14, 13, 12]) {
      ctx.font = `bold ${size}px Consolas, monospace`;
      const one = ctx.measureText(text).width + 30;
      if (one <= Math.max(avail, 0)) return { size, lines: [text], lh: size + 6, w: one, y: 22 };
    }
    const size = 12, lh = 18;
    ctx.font = `bold ${size}px Consolas, monospace`;
    if (avail >= 240) {
      const lines = G.UI.wrap(ctx, text, avail - 30);
      if (lines.length <= 2) return { size, lines, lh, w: Math.max(...lines.map((l) => ctx.measureText(l).width)) + 30, y: 22 };
    }
    const maxW = Math.min(cam.viewW - 32, 560), lines = G.UI.wrap(ctx, text, maxW - 30);
    return { size, lines, lh, w: Math.max(...lines.map((l) => ctx.measureText(l).width)) + 30, y: this.statsBottom || 150 };
  },

  toasts(ctx, game, cam, top) {
    ctx.save();
    ctx.font = '13px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    game.toasts.forEach((t, i) => {
      ctx.globalAlpha = Math.min(1, t.t * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      const w = ctx.measureText(t.text).width + 20;
      ctx.fillRect(cam.viewW / 2 - w / 2, top + i * 24, w, 20);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, cam.viewW / 2, top + 10 + i * 24);
    });
    ctx.restore();
  },

  // --- Flechas en el borde: objetivo y enemigos peligrosos fuera de pantalla ---
  edgeIndicators(ctx, game, cam) {
    const p = game.player;
    if (!p.alive) return;
    let n = 0;
    for (const e of game.enemies) {
      if (n >= 12) break;
      if (!e.alive || !e.def.threat || !e.isVisible(game)) continue;
      if (game.dark && !(e.scanT > 0)) continue;   // en el Espacio Oscuro solo se señala lo escaneado
      if (G.vec.dist(p.x, p.y, e.x, e.y) > 1600) continue;
      if (this.edgeArrow(ctx, cam, e.x, e.y, '#ffae4a', 7)) n++;
    }
    const o = game.objective;
    if (o && o.x != null) this.edgeArrow(ctx, cam, o.x, o.y, '#ffe24a', 11, `${Math.round(game.distTo(o) / 10) * 10} m`);
  },

  // Dibuja una flecha en el borde si (wx,wy) está fuera de pantalla. Devuelve true si la dibujó.
  edgeArrow(ctx, cam, wx, wy, color, size, label) {
    const W = cam.viewW, H = cam.viewH, m = 30;
    const s = cam.worldToScreen(wx, wy);
    if (s.x >= m && s.x <= W - m && s.y >= m && s.y <= H - m) return false;
    const cx = W / 2, cy = H / 2, dx = s.x - cx, dy = s.y - cy;
    const mx = this.touch ? W * 0.24 : m, my = this.touch ? H * 0.2 : m;   // en táctil, por dentro de los controles
    const k = Math.min((W / 2 - mx) / Math.abs(dx || 1e-6), (H / 2 - my) / Math.abs(dy || 1e-6));
    const ex = cx + dx * k, ey = cy + dy * k, ang = Math.atan2(dy, dx);
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(ang);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(size, 0); ctx.lineTo(-size * 0.7, -size * 0.7); ctx.lineTo(-size * 0.3, 0); ctx.lineTo(-size * 0.7, size * 0.7);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    if (label) {
      ctx.save();
      ctx.font = '11px Consolas, monospace';
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, ex - Math.cos(ang) * 28, ey - Math.sin(ang) * 18);
      ctx.restore();
    }
    return true;
  },

  hint(ctx, cam, game) {
    const K = (a) => G.Keys.label(G.Keys.code(a));
    const lines = [
      `${[K('up'), K('left'), K('down'), K('right')].join('')} mover · Ratón apuntar · Clic izq. disparar · ${K('missile')} misiles/rayo · ${K('boost')} boost · ${K('teleport')} salto · ${K('shield')} escudo/especial`,
      `${K('drones')} vants auto · ${K('scan')} escanear · ${K('asil')} Asil · ${K('map')}/Tab mapa · Esc pausa · ${K('hint')} ocultar ayuda`,
    ];
    // Se centra en el espacio entre el minimapa y el panel de vants.
    const left = G.Minimap.margin * 2 + G.Minimap.R * 2;
    const avail = cam.viewW - left - 16 - (this._dronePanelVisible ? Math.max(190, 130 + game.player.drones.max * 15) : 0);
    ctx.save();
    ctx.font = '11px Consolas, monospace';
    const tw = Math.max(...lines.map((l) => ctx.measureText(l).width));
    const size = Math.max(7, Math.floor(11 * Math.min(1, avail / tw)));
    ctx.font = size + 'px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = 'rgba(180,200,255,0.5)';
    const n = lines.length;
    lines.forEach((l, i) => ctx.fillText(l, left + avail / 2, cam.viewH - 12 - (n - 1 - i) * (size + 3)));
    ctx.restore();
  },

  centerText(ctx, cam, text, y, color, size, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `bold ${size}px Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(text, cam.viewW / 2, y);
    ctx.restore();
  },

  overlay(ctx, cam, title, sub, color = '#e8f0ff') {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,10,0.55)';
    ctx.fillRect(0, 0, cam.viewW, cam.viewH);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.font = 'bold 34px Consolas, monospace';
    ctx.fillText(title, cam.viewW / 2, cam.viewH / 2 - 16);
    ctx.font = '14px Consolas, monospace';
    const tw = ctx.measureText(sub).width, max = cam.viewW - 24;
    if (tw > max) ctx.font = `${Math.max(9, Math.floor(14 * max / tw))}px Consolas, monospace`;   // que quepa en ventanas estrechas
    ctx.fillStyle = '#9fb3d9';
    ctx.fillText(sub, cam.viewW / 2, cam.viewH / 2 + 22);
    ctx.restore();
  },
};

;

// ---- js/ui/widgets.js ----
// Widgets de los menús, dibujados en el canvas.
// Cada pantalla (G.Screens) devuelve con layout() una lista de widgets; la misma lista sirve
// para atender los clics (en la lógica) y para dibujar (en el render), así nunca se desincronizan.
// Widget: { x, y, w, h, label, onClick, enabled, selected, color, textColor, align, size, draw(ctx, w, hover) }
//   Sin onClick es solo decorativo (paneles, textos). Con draw propio, se dibuja él mismo.
G.UI = {
  FONT: 'Consolas, monospace',

  // ---- Escala de la interfaz ----
  // Menús y HUD se diseñan para ~1280×720 px. En pantallas mayores todo se dibuja a escala (texto, paneles,
  // botones), sobre una "vista virtual" de viewW/scale × viewH/scale. En pantallas pequeñas la escala es 1
  // y cada pantalla usa su disposición compacta (G.UI.compact).
  BASE_W: 1280, BASE_H: 720, MAX_SCALE: 3,
  scale: 1,
  _view: null,
  // Vista virtual de la cámara para dibujar la interfaz. Actualiza G.UI.scale.
  view(cam) {
    const s = Math.round(G.util.clamp(Math.min(cam.viewW / this.BASE_W, cam.viewH / this.BASE_H), 1, this.MAX_SCALE) * 20) / 20;
    this.scale = s;
    let v = this._view;
    if (!v || v.cam !== cam) {
      v = this._view = Object.create(cam);
      v.cam = cam;
      v.worldToScreen = (x, y) => { const p = cam.worldToScreen(x, y); return { x: p.x / this.scale, y: p.y / this.scale }; };
    }
    v.viewW = cam.viewW / s;
    v.viewH = cam.viewH / s;
    return v;
  },
  // Pantalla baja o estrecha: menos márgenes y letra algo menor.
  compact(cam) { return cam.viewH < 560 || cam.viewW < 1000; },
  // Ratón en coordenadas de la interfaz.
  mx(input) { return input.mouse.x / this.scale; },
  my(input) { return input.mouse.y / this.scale; },
  // Recorta el dibujo a un rectángulo (llamar entre ctx.save() y ctx.restore()).
  clip(ctx, x, y, w, h) { ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); },

  font(size, bold) { return `${bold ? 'bold ' : ''}${size}px ${this.FONT}`; },

  inside(w, mx, my) { return mx >= w.x && mx <= w.x + w.w && my >= w.y && my <= w.y + w.h; },

  // Atiende un clic izquierdo. Devuelve true si algún widget lo recibió.
  click(widgets, input) {
    if (!input.mousePressed(0)) return false;
    const mx = this.mx(input), my = this.my(input);
    for (let i = widgets.length - 1; i >= 0; i--) {
      const w = widgets[i];
      if (w.onClick && w.enabled !== false && this.inside(w, mx, my)) { if (w.label) G.Audio.play('ui', 0.05); w.onClick(); return true; }
    }
    return false;
  },

  draw(ctx, widgets, input) {
    const mx = this.mx(input), my = this.my(input);
    for (const w of widgets) {
      const hover = !!w.onClick && w.enabled !== false && this.inside(w, mx, my);
      if (w.draw) w.draw(ctx, w, hover); else this.button(ctx, w, hover);
    }
  },

  button(ctx, w, hover) {
    const on = w.enabled !== false, col = w.color || '#6fe6ff';
    ctx.save();
    ctx.fillStyle = w.selected ? 'rgba(110,230,255,0.2)' : hover ? 'rgba(110,230,255,0.13)' : 'rgba(8,16,32,0.8)';
    ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.strokeStyle = !on ? 'rgba(255,255,255,0.1)' : w.selected || hover ? col : 'rgba(255,255,255,0.25)';
    ctx.lineWidth = w.selected ? 2 : 1;
    ctx.strokeRect(w.x + 0.5, w.y + 0.5, w.w - 1, w.h - 1);
    let size = w.size || 14;
    ctx.font = this.font(size, true);
    while (size > 9 && ctx.measureText(w.label).width > w.w - 14) ctx.font = this.font(--size, true);   // que quepa
    ctx.fillStyle = !on ? '#566078' : w.textColor || (w.selected ? col : '#e8f0ff');
    ctx.textBaseline = 'middle';
    if (w.align === 'left') {
      ctx.textAlign = 'left';
      ctx.fillText(w.label, w.x + 12, w.y + w.h / 2 + 1);
    } else {
      ctx.textAlign = 'center';
      ctx.fillText(w.label, w.x + w.w / 2, w.y + w.h / 2 + 1);
    }
    ctx.restore();
  },

  panel(ctx, x, y, w, h, border = 'rgba(110,230,255,0.3)') {
    ctx.fillStyle = 'rgba(4,10,22,0.82)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = border;
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
  },

  // Texto en una línea. o: { size, bold, color, align, baseline }
  text(ctx, s, x, y, o = {}) {
    ctx.font = this.font(o.size || 13, o.bold);
    ctx.fillStyle = o.color || '#d8e2f5';
    ctx.textAlign = o.align || 'left';
    ctx.textBaseline = o.baseline || 'top';
    ctx.fillText(s, x, y);
  },

  // Texto con saltos de línea automáticos. Devuelve la y siguiente.
  paragraph(ctx, s, x, y, maxW, o = {}) {
    const size = o.size || 13, lh = o.lineHeight || Math.round(size * 1.45);
    ctx.font = this.font(size, o.bold);
    for (const line of this.wrap(ctx, s, maxW)) {
      this.text(ctx, line, x, y, o);
      y += lh;
    }
    return y;
  },

  wrap(ctx, s, maxW) {
    const out = [];
    for (const para of String(s).split('\n')) {
      let line = '';
      for (const word of para.split(' ')) {
        const t = line ? line + ' ' + word : word;
        if (line && ctx.measureText(t).width > maxW) { out.push(line); line = word; } else line = t;
      }
      out.push(line);
    }
    return out;
  },

  // Indicador de nivel: n cuadrados llenos de max.
  pips(ctx, x, y, n, max, col = '#6fe6ff') {
    for (let i = 0; i < max; i++) {
      ctx.fillStyle = i < n ? col : 'rgba(255,255,255,0.12)';
      ctx.fillRect(x + i * 18, y, 14, 8);
    }
  },
};

;

// ---- js/ui/menus.js ----
// Pantallas de menú (DISENO.md 7): menú principal, hangar (misiones, naves, mejoras, códice, opciones),
// resultados de una salida y menú de pausa. Cada pantalla tiene layout(app, cam) -> widgets (ver G.UI)
// y opcionalmente update(app, dt) para el teclado.
G.Screens = {};

(function () {
  const UI = G.UI;
  // Widget solo decorativo (no recibe clics).
  const deco = (draw) => ({ x: 0, y: 0, w: 0, h: 0, draw: (ctx) => draw(ctx) });
  const fmtTime = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const stateColor = { done: '#5dff8a', available: '#e8f0ff', locked: '#5a6478', owned: '#5dff8a', buyable: '#ffd36b' };

  const touch = () => !!(G.Touch && G.Touch.active);
  const rowOf = (c, normal, compact) => (touch() ? Math.max(36, normal) : c ? compact : normal);   // filas que se aciertan con el dedo

  // ---------------------------------------------------------------- Menú principal
  G.Screens.menu = {
    layout(app, cam) {
      const W = [], cx = cam.viewW / 2, low = cam.viewH < 520, bw = Math.min(300, cam.viewW - 40), bh = low ? 40 : 46;
      const cy = low ? cam.viewH * 0.5 + 10 : cam.viewH / 2;   // en pantallas bajas el bloque sube
      const titleY = low ? Math.max(12, cy - 150) : cy - 170;
      W.push(deco((ctx) => {
        UI.text(ctx, 'ESCAPE FROM DARKSPACE', cx, titleY, { size: Math.min(46, cam.viewW / 18, cam.viewH / 9), bold: true, color: '#e8f0ff', align: 'center' });
        UI.paragraph(ctx, 'Los Incursores del Espacio Oscuro han llegado desde el cinturón de Kuiper.', cx, titleY + Math.min(62, cam.viewH / 7),
          cam.viewW - 40, { size: cam.viewW < 700 ? 13 : 15, color: '#9fb3d9', align: 'center' });
        UI.text(ctx, 'v0.6 · Fase 6 (motor de misiones y Acto I)', cx, cam.viewH - (low ? 18 : 30), { size: 11, color: '#566078', align: 'center' });
      }));
      if (app.confirm && app.confirm.id === 'newGame') {
        W.push(deco((ctx) => UI.text(ctx, 'Se borrará la partida guardada. ¿Empezar de cero?', cx, cy - 40,
          { size: 15, color: '#ffae4a', align: 'center' })));
        const hw = Math.min(bw, (cam.viewW - 60) / 2);
        W.push({ x: cx - hw - 10, y: cy, w: hw, h: bh, label: 'SÍ, PARTIDA NUEVA', color: '#ff6a6a',
          onClick: () => { app.confirm = null; app.newGame(); } });
        W.push({ x: cx + 10, y: cy, w: hw, h: bh, label: 'CANCELAR', onClick: () => { app.confirm = null; } });
        return W;
      }
      let y = cy - 30;
      if (app.hasSave) {
        W.push({ x: cx - bw / 2, y, w: bw, h: bh, label: 'CONTINUAR', onClick: () => app.continueGame() });
        y += bh + 14;
      }
      W.push({ x: cx - bw / 2, y, w: bw, h: bh, label: 'PARTIDA NUEVA',
        onClick: () => { if (app.hasSave) app.confirm = { id: 'newGame', t: 20 }; else app.newGame(); } });
      return W;
    },
    update(app) {
      if (app.input.pressed('Enter') && !app.confirm) { if (app.hasSave) app.continueGame(); else app.newGame(); }
    },
  };

  // ---------------------------------------------------------------- Hangar
  G.Screens.hangar = {
    tabs: [['missions', 'MISIONES'], ['ships', 'NAVES'], ['upgrades', 'MEJORAS'], ['drones', 'VANTS'], ['codex', 'CÓDICE'], ['controls', 'CONTROLES'], ['options', 'OPCIONES']],

    // Medidas de la cabecera: normal o compacta (pantallas bajas o estrechas, p. ej. móviles en horizontal).
    dims(cam) {
      const c = UI.compact(cam), m = cam.viewW < 700 ? 12 : c ? 16 : 24;
      return c ? { c, m, titleY: 10, title: 17, money: 15, subY: 32, tabY: 50, tabH: 30, top: 88, bottom: 26 }
        : { c, m, titleY: 22, title: 22, money: 20, subY: 46, tabY: 72, tabH: 36, top: 124, bottom: 44 };
    },
    area(cam) { const D = this.dims(cam); return { x: D.m, y: D.top, w: cam.viewW - 2 * D.m, h: cam.viewH - D.top - D.bottom, c: D.c }; },

    layout(app, cam) {
      const W = [], pr = app.progress, d = pr.data, Dm = this.dims(cam);
      W.push(deco((ctx) => {
        UI.text(ctx, cam.viewW < 900 ? 'HANGAR' : 'HANGAR · ESTACIÓN HALCÓN-3', Dm.m, Dm.titleY, { size: Dm.title, bold: true, color: '#e8f0ff' });
        UI.text(ctx, cam.viewW < 900 ? `${pr.creditsText()} CR · ${pr.researchText()} PI` : `CRÉDITOS ${pr.creditsText()}   ·   INVESTIGACIÓN ${pr.researchText()} PI`,
          cam.viewW - Dm.m, Dm.titleY - 4, { size: Dm.money, bold: true, color: '#ffd36b', align: 'right' });
        const stock = Object.keys(d.plans).filter((k) => d.plans[k] > 0).map((k) => `${G.data.planName(k)} ×${d.plans[k]}`);
        UI.text(ctx, `Nave: ${G.data.ships[d.currentShip].name}   ·   Planos: ${G.devUnlimited ? 'ilimitados (desarrollador)' : stock.length ? stock.slice(0, 4).join(' · ') + (stock.length > 4 ? ' …' : '') : 'ninguno'}`,
          cam.viewW - Dm.m, Dm.subY, { size: Dm.c ? 11 : 12, color: '#9fb3d9', align: 'right' });
        let help = touch() ? '' : 'Esc menú principal';   // en táctil: OPCIONES > MENÚ PRINCIPAL
        UI.text(ctx, help, Dm.m, cam.viewH - (Dm.c ? 18 : 26), { size: Dm.c ? 10 : 11, color: '#566078' });
      }));
      const n = this.tabs.length, gap = Dm.c ? 6 : 8, tw = Math.min(148, Math.floor((cam.viewW - 2 * Dm.m - gap * (n - 1)) / n));
      this.tabs.forEach(([id, name], i) => {
        W.push({ x: Dm.m + i * (tw + gap), y: Dm.tabY, w: tw, h: Dm.tabH, size: tw < 120 ? 12 : 14, label: name, selected: app.tab === id, onClick: () => app.setTab(id) });
      });
      this[app.tab](app, this.area(cam), W);
      return W;
    },

    update(app) {
      const i = app.input, pr = app.progress;
      if (i.pressed('Escape')) { app.setScreen('menu'); return; }
      if (i.wheel && app.scroll[app.tab] !== undefined) app.scroll[app.tab] += i.wheel * 2;
    },

    // Filas visibles de una lista con desplazamiento (rueda del ratón).
    listRows(app, key, n, h, rowH) {
      const visible = Math.max(1, Math.floor(h / rowH)), max = Math.max(0, n - visible);
      app.scroll[key] = G.util.clamp(Math.round(app.scroll[key] || 0), 0, max);
      const start = app.scroll[key];
      return { start, end: Math.min(n, start + visible), max };
    },

    row(ctx, w, hover, label, right, color) {
      ctx.save();
      ctx.fillStyle = w.selected ? 'rgba(110,230,255,0.2)' : hover ? 'rgba(110,230,255,0.1)' : 'rgba(8,16,32,0.8)';
      ctx.fillRect(w.x, w.y, w.w, w.h);
      if (w.selected) { ctx.strokeStyle = '#6fe6ff'; ctx.strokeRect(w.x + 0.5, w.y + 0.5, w.w - 1, w.h - 1); }
      ctx.font = UI.font(12);
      const room = w.w - 26 - (right ? ctx.measureText(right).width : 0);
      let size = 13;
      for (ctx.font = UI.font(size, w.selected); size > 8 && ctx.measureText(label).width > room;) ctx.font = UI.font(--size, w.selected);   // que no pise el texto de la derecha
      UI.text(ctx, label, w.x + 10, w.y + w.h / 2, { size, bold: w.selected, color, baseline: 'middle' });
      if (right) UI.text(ctx, right, w.x + w.w - 10, w.y + w.h / 2, { size: 12, color, align: 'right', baseline: 'middle' });
      ctx.restore();
    },

    scrollHint(W, x, y, w, rows) {
      if (rows.max === 0) return;
      W.push(deco((ctx) => UI.text(ctx, `▲▼ ${touch() ? 'desliza' : 'rueda del ratón'} (${rows.start + 1}–${rows.end})`, x + w, y, { size: 11, color: '#566078', align: 'right' })));
    },

    // --- Pestaña MISIONES ---
    missions(app, A, W) {
      const pr = app.progress, ids = ['sim', ...G.data.campaign.map((m) => m.id)];
      const listW = Math.min(440, Math.floor(A.w * 0.42)), rowH = rowOf(A.c, 30, 26);
      const rows = this.listRows(app, 'missions', ids.length, A.h - 18, rowH);
      for (let i = rows.start; i < rows.end; i++) {
        const id = ids[i], m = G.data.missionById(id), st = pr.missionState(id);
        const mark = st === 'done' ? '✓' : st === 'locked' ? '—' : id === 'sim' ? '∞' : '●';
        W.push({ x: A.x, y: A.y + (i - rows.start) * rowH, w: listW, h: rowH - 4, selected: app.sel.mission === id,
          onClick: () => { app.sel.mission = id; },
          draw: (ctx, w, hover) => this.row(ctx, w, hover, `${m.label.padStart(3)}  ${m.title}`, mark,
            id === 'sim' ? '#6fe6ff' : stateColor[st]) });
      }
      this.scrollHint(W, A.x, A.y + A.h - 14, listW, rows);

      const id = app.sel.mission, m = G.data.missionById(id), st = pr.missionState(id);
      const D = { x: A.x + listW + 20, y: A.y, w: A.w - listW - 20, h: A.h };
      const c = A.c, pad = c ? 14 : 20, bh = c ? 36 : 42, bw = Math.min(230, D.w - 2 * pad);
      const by = D.y + D.h - bh - (c ? 12 : 18);
      W.push(deco((ctx) => {
        UI.panel(ctx, D.x, D.y, D.w, D.h);
        const x = D.x + pad, mw = D.w - 2 * pad;
        ctx.save();
        UI.clip(ctx, D.x, D.y, D.w, by - D.y - 4);   // el texto nunca pisa el botón
        let y = D.y + (c ? 12 : 18);
        const head = id === 'sim' ? 'ENTRENAMIENTO' : G.data.actNames[m.act] + (m.kind === 'rest' ? ' · Misión de descanso' : '');
        UI.text(ctx, head, x, y, { size: c ? 11 : 12, color: '#9fb3d9' }); y += c ? 16 : 20;
        UI.text(ctx, id === 'sim' ? m.title : `${m.label}. ${m.title}`, x, y, { size: c ? 17 : 22, bold: true, color: '#e8f0ff' }); y += c ? 26 : 38;
        y = UI.paragraph(ctx, m.desc, x, y, mw, { size: c ? 12 : 14 }) + (c ? 6 : 12);
        UI.text(ctx, `Nivel de amenaza: ${id === 'sim' || m.level === 'progress' ? pr.simLevel() : m.level}`, x, y, { size: c ? 12 : 13, color: '#9fb3d9' }); y += c ? 18 : 22;
        if (id !== 'sim') {
          y = UI.paragraph(ctx, 'Recompensa: ' + this.rewardText(pr, m), x, y, mw, { size: c ? 12 : 13, color: '#ffd36b' }) + 4;
          const stText = st === 'done' ? 'Completada' : st === 'available' ? 'Disponible'
            : `Bloqueada: completa antes la misión ${G.data.missionById(m.requires[0]).label}`;
          UI.text(ctx, 'Estado: ' + stText, x, y, { size: c ? 12 : 13, color: stateColor[st] }); y += 22;
        }
        if (!app.canLaunch(id) && st !== 'locked') {
          UI.paragraph(ctx, 'Esta misión todavía no tiene contenido jugable.', x, Math.max(y, by - 30), mw, { size: 12, color: '#ffae4a' });
        }
        ctx.restore();
        if (D.w - 2 * pad - bw >= 240) {
          UI.text(ctx, `Nave: ${G.data.ships[pr.data.currentShip].name} (cámbiala en NAVES)`, x + bw + 30, by + bh / 2,
            { size: 12, color: '#9fb3d9', baseline: 'middle' });
        }
      }));
      W.push({ x: D.x + pad, y: by, w: bw, h: bh, label: 'LANZAR', enabled: app.canLaunch(id),
        onClick: () => app.startSortie(id) });
    },

    rewardText(pr, m) {
      const R = m.rewards || {}, parts = [];
      if (m.rewardNote) return m.rewardNote;
      if (pr.rewardCredits(m)) parts.push(`${pr.rewardCredits(m)} créditos`);
      if (pr.rewardResearch(m) && m.kind !== 'sim') parts.push(`${pr.rewardResearch(m)} PI de investigación`);
      if (R.freeUpgrade) parts.push(`mejora de ${G.data.upgrades.lines[R.freeUpgrade].name} nivel 1 gratis`);
      const ships = G.data.shipOrder.filter((s) => (G.data.ships[s].unlock || {}).mission === m.id).map((s) => G.data.ships[s].name);
      if (ships.length) parts.push('desbloquea ' + ships.join(' y '));
      if (R.flags && R.flags.asil) parts.push('invocación de Asil');
      if (!parts.length) parts.push('historia');
      return parts.join(', ') + (pr.isDone(m.id) && !m.repeatable ? ' (ya conseguida)' : '');
    },

    // --- Pestaña NAVES ---
    ships(app, A, W) {
      const pr = app.progress, ids = G.data.shipOrder;
      const listW = Math.min(380, Math.floor(A.w * 0.36)), rowH = A.c ? rowOf(true, 32, 32) : 44;
      const rows = this.listRows(app, 'ships', ids.length, A.h - 18, rowH);
      for (let i = rows.start; i < rows.end; i++) {
        const id = ids[i], s = G.data.ships[id], st = pr.shipState(id);
        const right = id === pr.data.currentShip ? 'EQUIPADA' : st === 'owned' ? 'EN PROPIEDAD' : st === 'buyable' ? G.data.costText(pr.shipCost(id)) : 'BLOQUEADA';
        W.push({ x: A.x, y: A.y + (i - rows.start) * rowH, w: listW, h: rowH - 6, selected: app.sel.ship === id,
          onClick: () => { app.sel.ship = id; },
          draw: (ctx, w, hover) => {
            this.row(ctx, w, hover, s.name, right, stateColor[st]);
            ctx.fillStyle = s.color; ctx.fillRect(w.x + 2, w.y + 4, 3, w.h - 8);
          } });
      }
      this.scrollHint(W, A.x, A.y + A.h - 14, listW, rows);

      const id = app.sel.ship, def = G.data.ships[id], st = pr.shipState(id);
      const ship = app.previewShip(id, pr.owns(id) ? pr.upgradesOf(id) : null), price = pr.shipCost(id);
      const D = { x: A.x + listW + 20, y: A.y, w: A.w - listW - 20, h: A.h };
      const c = A.c, pad = c ? 14 : 20, bh = c ? 36 : 42, by = D.y + D.h - bh - (c ? 12 : 18), bw = Math.min(c ? 260 : 230, D.w - 2 * pad);
      W.push(deco((ctx) => {
        UI.panel(ctx, D.x, D.y, D.w, D.h);
        const x = D.x + pad;
        if (c) {
          // Compacta: nave pequeña arriba a la derecha y estadísticas en columnas.
          UI.text(ctx, def.name.toUpperCase(), x, D.y + 12, { size: 18, bold: true, color: def.color });
          this.drawShip(ctx, ship, D.x + D.w - 50, D.y + 44, app.time, 1.9);
          ctx.save();
          UI.clip(ctx, D.x, D.y, D.w, by - D.y - 4);
          let y = UI.paragraph(ctx, def.desc, x, D.y + 38, D.w - 2 * pad - 90, { size: 12, color: '#b0bcd8' }) + 6;
          const stats = this.shipStats(def, ship), lh = 16;
          const planY = by - 54, rows = Math.max(1, Math.floor((planY - 20 - y) / lh));
          const cols = Math.ceil(stats.length / rows), colW = Math.floor((D.w - 2 * pad) / Math.max(1, cols));
          stats.forEach(([k, v], i) => {
            const cx = x + Math.floor(i / rows) * colW, cy = y + (i % rows) * lh;
            UI.text(ctx, k, cx, cy, { size: 12, color: '#9fb3d9' });
            UI.text(ctx, String(v), cx + Math.min(110, colW * 0.55), cy, { size: 12, bold: true, color: '#e8f0ff' });
          });
          y += Math.min(rows, stats.length) * lh + 2;
          const sys = Object.keys(def.systems).map((k) => G.data.systemNames[k]);
          UI.text(ctx, 'Sistemas: ' + (sys.length ? sys.join(', ') : 'ninguno'), x, y, { size: 12 });
          if (price.need && st !== 'owned') {
            UI.text(ctx, `Planos ${price.used}/${price.need} · ${price.required ? 'obligatorios' : 'opcionales'}`, x, planY, { size: 12, color: '#ff9ad5' });
          }
          ctx.restore();
          let note = '';
          if (st === 'locked') note = 'Bloqueada · ' + pr.shipLock(id);
          else if (st === 'buyable' && !pr.canAfford(price)) note = `Te faltan ${pr.missing(price)}`;
          if (note) {
            ctx.save(); UI.clip(ctx, x + bw + 12, by, D.x + D.w - pad - (x + bw + 12), bh);
            UI.paragraph(ctx, note, x + bw + 12, by + 2, D.x + D.w - pad - (x + bw + 12), { size: 11, color: '#ffae4a' });
            ctx.restore();
          }
          return;
        }
        UI.text(ctx, def.name.toUpperCase(), x, D.y + 18, { size: 24, bold: true, color: def.color });
        UI.paragraph(ctx, def.desc, x, D.y + 52, D.w - 220, { size: 13, color: '#b0bcd8' });
        this.drawShip(ctx, ship, D.x + D.w - 100, D.y + 90, app.time);

        const sys = Object.keys(def.systems).map((k) => G.data.systemNames[k]);
        const stats = this.shipStats(def, ship);
        const lh = D.h < 520 ? 17 : 21; // ventanas bajas: tabla más apretada para no tocar el botón
        let y = D.y + (D.h < 520 ? 140 : 160);
        for (const [k, v] of stats) {
          UI.text(ctx, k, x, y, { size: 13, color: '#9fb3d9' });
          UI.text(ctx, String(v), x + 140, y, { size: 13, bold: true, color: '#e8f0ff' });
          y += lh;
        }
        UI.paragraph(ctx, 'Sistemas: ' + (sys.length ? sys.join(', ') : 'ninguno'), x, y + 6, D.w - 40, { size: 13 });
        if (pr.owns(id) && Object.values(pr.upgradesOf(id)).some((n) => n > 0)) {
          UI.text(ctx, '(con tus mejoras)', x + 240, D.y + (D.h < 520 ? 140 : 160), { size: 11, color: '#566078' });
        }
        if (price.need && st !== 'owned') {
          UI.text(ctx, price.required ? `Planos ${price.used}/${price.need} · obligatorios` : `Planos ${price.used}/${price.need} · opcionales (sin ellos, hasta ×${1 + G.data.plans.shipPenalty})`,
            x, D.y + D.h - 82, { size: 13, color: '#ff9ad5' });
        }
        let note = '';
        if (st === 'locked') note = 'Bloqueada · ' + pr.shipLock(id);
        else if (st === 'buyable' && !pr.canAfford(price)) note = `Te faltan ${pr.missing(price)}`;
        if (note) UI.text(ctx, note, x + 260, D.y + D.h - 39, { size: 13, color: '#ffae4a', baseline: 'middle' });
      }));
      this.shipSlots(app, D, by, pad, c, W);
      const bx = D.x + pad;
      if (st === 'owned') {
        const cur = id === pr.data.currentShip;
        W.push({ x: bx, y: by, w: bw, h: bh, label: cur ? 'EQUIPADA' : 'EQUIPAR', enabled: !cur,
          onClick: () => { pr.equip(id); app.notify(`${def.name} equipada`, def.color); } });
      } else {
        W.push({ x: bx, y: by, w: bw, h: bh, label: st === 'locked' ? 'BLOQUEADA' : `COMPRAR · ${G.data.costText(price)}`,
          enabled: pr.canBuyShip(id), color: '#ffd36b',
          onClick: () => { if (pr.buyShip(id)) app.notify(`${def.name} comprada. Pulsa EQUIPAR para usarla.`, '#5dff8a', 4); } });
      }
    },

    // Slots de la pestaña NAVES: el primero es el de vants (clic: cambia entre los que tienes); el resto, vacíos.
    shipSlots(app, D, by, pad, c, W) {
      const pr = app.progress, n = G.data.shipSlots, gap = 8;
      // Normal: debajo del dibujo de la nave. Compacta: una fila encima del botón.
      const sw = c ? Math.floor((D.w - 2 * pad - gap * (n - 1)) / n) : Math.min(118, Math.floor((D.w - pad - 300 - gap * (n - 1)) / n));
      const x = c ? D.x + pad : D.x + D.w - pad - (n * sw + gap * (n - 1));
      const y = c ? by - 32 : D.y + 180, h = c ? 26 : 58;
      const unlocked = pr.dronesUnlocked(), owned = G.data.droneOrder.filter((t) => pr.droneOwned(t));
      const type = pr.data.drones.equipped, T = G.data.droneTypes[type];
      if (!c) {
        const hint = !unlocked ? `SLOTS · vants tras la misión ${G.data.missionById(G.data.droneUnlockMission).label}`
          : owned.length > 1 ? 'SLOTS · clic para cambiar de vant' : 'SLOTS';
        W.push(deco((ctx) => UI.text(ctx, hint, x, y - 18, { size: 12, color: '#9fb3d9' })));
      }
      for (let i = 0; i < n; i++) {
        const vant = i === 0;
        W.push({ x: x + i * (sw + gap), y, w: sw, h, enabled: vant && unlocked,
          onClick: () => {
            if (owned.length < 2) { app.setTab('drones'); return; }
            const next = owned[(owned.indexOf(type) + 1) % owned.length];
            pr.equipDrone(next); app.notify(`Vant ${G.data.droneTypes[next].name} equipado`, G.data.droneTypes[next].color);
          },
          draw: (ctx, w, hover) => {
            const full = vant && unlocked, cx = w.x + w.w / 2;
            ctx.save();
            ctx.fillStyle = full && hover ? 'rgba(110,230,255,0.2)' : 'rgba(8,16,32,0.8)';
            ctx.fillRect(w.x, w.y, w.w, w.h);
            ctx.strokeStyle = full ? '#6fe6ff' : 'rgba(255,255,255,0.18)';
            ctx.strokeRect(w.x + 0.5, w.y + 0.5, w.w - 1, w.h - 1);
            UI.clip(ctx, w.x, w.y, w.w, w.h);
            const title = !vant ? 'VACÍO' : !unlocked ? 'VANTS' : T.name.toUpperCase();
            const sub = !vant ? '' : !unlocked ? 'BLOQUEADO' : `×${pr.droneCount(type)}`;
            const color = full ? T.color : '#5a6478';
            if (c) UI.text(ctx, `${title} ${sub}`, cx, w.y + w.h / 2, { size: 11, bold: full, color, align: 'center', baseline: 'middle' });
            else {
              UI.text(ctx, title, cx, w.y + (sub ? 12 : 22), { size: 13, bold: full, color, align: 'center' });
              if (sub) UI.text(ctx, sub, cx, w.y + 36, { size: sw < 95 ? 9 : 11, color: full ? '#e8f0ff' : '#5a6478', align: 'center' });
            }
            ctx.restore();
          } });
      }
    },

    // Tabla de estadísticas de una nave (con sus mejoras).
    shipStats(def, ship) {
      const stats = [
        ['Casco', ship.hullMax], ['Escudo', ship.shieldMax ? `${ship.shieldMax} (+${Math.round(ship.shieldRegen * 10) / 10}/s)` : '—'],
        ['Resistencia', `${Math.round(ship.resist * 100)} %`], ['Velocidad', Math.round(ship.maxSpeed)],
        ['Aceleración', Math.round(ship.accel)], ['Giro', `${def.turnRate}°/s`], def.systems.link ? ['Enlace', `${G.data.weapons.link.count + ship.upgrades.weapons} enemigos`] : ['Cañones', def.cannons],
      ];
      if (ship.missileAmmoMax) stats.push(['Cargas de misil', ship.missileAmmoMax]);
      if (ship.swarmCount) stats.push(['Misiles por ráfaga', ship.swarmCount]);
      if (ship.sys.ray) stats.push(['Rayo', Math.round(G.data.weapons.ray.dmg * ship.dmgMult * ship.rayMult)]);
      if (ship.deflectChance) stats.push(['Repele disparos', `${Math.round(ship.deflectChance * 100)} %`]);
      if (ship.turrets.length) stats.push(['Torretas', ship.turrets.length]);
      if (ship.drones) stats.push(['Vants', ship.drones.max]);
      return stats;
    },

    // Silueta de la nave, girando un poco.
    drawShip(ctx, ship, x, y, t, sc = 3.2) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(sc, sc);
      ship.angle = -Math.PI / 2 + Math.sin(t * 0.8) * 0.25;
      const dr = ship.drones;
      ship.drones = null;
      ship.draw(ctx, 1);
      ship.drones = dr;
      ctx.restore();
    },

    // --- Pestaña MEJORAS ---
    upgrades(app, A, W) {
      const pr = app.progress, owned = pr.data.ships;
      if (!owned.includes(app.sel.upgradeShip)) app.sel.upgradeShip = pr.data.currentShip;
      const id = app.sel.upgradeShip;
      const step = Math.min(128, Math.floor(A.w / owned.length)), c = A.c;   // con muchas naves, botones más estrechos
      owned.forEach((s, i) => {
        W.push({ x: A.x + i * step, y: A.y, w: step - 8, h: c ? 26 : 30, size: step < 100 ? 10 : 12, label: G.data.ships[s].name, selected: s === id,
          color: G.data.ships[s].color, onClick: () => { app.sel.upgradeShip = s; } });
      });
      const ups = pr.upgradesOf(id), ship = app.previewShip(id, ups);
      const head = c ? 32 : 46, gap = c ? 4 : 8, top = A.y + head, lines = G.data.upgrades.order.filter((l) => G.data.upgradeAvailable(id, l)), n = lines.length, bh = Math.min(104, Math.floor((A.h - head) / n) - gap);
      const effect = {
        weapons: `Daño ×${ship.dmgMult.toFixed(2)}` + (ship.sys.link ? ` · enlaza ${G.data.weapons.link.count + ship.upgrades.weapons}` : ''),
        hull: `Casco ${ship.hullMax} · Resistencia ${Math.round(ship.resist * 100)} %`,
        engines: `Velocidad ${Math.round(ship.maxSpeed)} · Aceleración ${Math.round(ship.accel)}`,
        shield: ship.shieldMax ? `Escudo ${ship.shieldMax} (+${Math.round(ship.shieldRegen * 10) / 10}/s)` : 'sin escudo',
        arsenal: ship.sys.turret && ship.sys.turret.perArsenal ? `Torretas ${ship.turrets.length}`
          : `Cargas ${ship.missileAmmoMax} · Daño de área ×${ship.missileAoe.toFixed(2)}`,
        swarm: `${ship.swarmCount} por ráfaga · Daño de área ×${ship.swarmAoe.toFixed(2)}`,
        ray: `Daño ${Math.round(G.data.weapons.ray.dmg * ship.dmgMult * ship.rayMult)} (área ${Math.round(G.data.weapons.ray.areaDmg * ship.dmgMult * ship.rayMult)})`,
        turrets: `Torretas ${ship.turrets.length}`,
        hive: `Vants +${Math.round(ship.hiveBonus * 100)} % de vida y daño`,
        systems: `Enfriamiento ×${ship.cdMult.toFixed(2)}`,
      };
      lines.forEach((line, i) => {
        const T = G.data.upgradeText(id, line), max = G.data.upgradeMax(line);
        const y = top + i * (bh + gap), lvl = ups[line], cost = pr.upgradeCost(id, line);
        const compact = bh < 70;   // ventanas bajas: sin descripción
        const bw = Math.min(250, Math.floor(A.w * 0.34));
        let minus = 0;   // hueco del botón "−" (solo desarrollador)
        if (bh < 46) {   // muy bajas: todo en una línea
          W.push(deco((ctx) => {
            UI.panel(ctx, A.x, y, A.w, bh);
            UI.text(ctx, T.name.toUpperCase(), A.x + 10, y + bh / 2, { size: 12, bold: true, color: '#e8f0ff', baseline: 'middle' });
            UI.pips(ctx, A.x + 130, y + bh / 2 - 4, lvl, max);
            const tx = A.x + 140 + max * 18, tw = A.x + A.w - bw - 30 - minus - tx;
            if (tw > 60) {
              const plans = cost && cost.need ? ` · Planos ${cost.used}/${cost.need}` : '';
              ctx.save(); UI.clip(ctx, tx, y, tw, bh);
              UI.text(ctx, effect[line] + plans, tx, y + bh / 2, { size: 11, color: '#6fe6ff', baseline: 'middle' });
              ctx.restore();
            }
          }));
          W.push({ x: A.x + A.w - bw - 10, y: y + 3, w: bw, h: bh - 6, color: '#ffd36b', size: 12,
            label: cost ? `MEJORAR · ${G.data.costText(cost)}` : G.data.upgradeAvailable(id, line) ? 'NIVEL MÁXIMO' : 'NO DISPONIBLE',
            enabled: pr.canUpgrade(id, line),
            onClick: () => { if (pr.buyUpgrade(id, line)) app.notify(`${T.name} nivel ${lvl + 1}`, '#5dff8a'); } });
          return;
        }
        W.push(deco((ctx) => {
          UI.panel(ctx, A.x, y, A.w, bh);
          UI.text(ctx, T.name.toUpperCase(), A.x + 16, y + 8, { size: 15, bold: true, color: '#e8f0ff' });
          UI.pips(ctx, A.x + 160, y + 12, lvl, max);
          if (!compact) UI.paragraph(ctx, T.desc, A.x + 16, y + 29, A.w - 330 - minus, { size: 12, color: '#b0bcd8' });
          const plans = cost && cost.need ? `   ·   Planos ${cost.used}/${cost.need} (${cost.required ? 'obligatorios' : 'opcionales'})` : '';
          UI.text(ctx, 'Ahora: ' + effect[line] + plans, A.x + 16, y + bh - 19, { size: 12, color: '#6fe6ff' });
        }));
        const bth = Math.min(42, bh - 8);
        W.push({ x: A.x + A.w - 270, y: y + (bh - bth) / 2, w: 250, h: bth, color: '#ffd36b',
          label: cost ? `MEJORAR · ${G.data.costText(cost)}` : G.data.upgradeAvailable(id, line) ? 'NIVEL MÁXIMO' : 'NO DISPONIBLE',
          enabled: pr.canUpgrade(id, line),
          onClick: () => { if (pr.buyUpgrade(id, line)) app.notify(`${T.name} nivel ${lvl + 1}`, '#5dff8a'); } });
      });
    },

    // --- Pestaña VANTS: fabricar tipos, equipar uno y mejorarlos (número, daño y la mejora propia del tipo) ---
    drones(app, A, W) {
      const pr = app.progress, ids = G.data.droneOrder, gap = A.c ? 4 : 8;
      const bh = Math.min(120, Math.floor((A.h - 24) / ids.length) - gap), roomy = bh >= 56;
      const unlock = G.data.missionById(G.data.droneUnlockMission);
      W.push(deco((ctx) => UI.text(ctx, pr.dronesUnlocked() ? 'El vant equipado vuela con cualquier nave (slot de vants).'
        : `Los vants se consiguen al completar la misión ${unlock.label}: ${unlock.title}.`, A.x, A.y, { size: 12, color: '#9fb3d9' })));
      const bw = Math.min(230, Math.floor(A.w * 0.26)), bth = Math.min(36, Math.floor((bh - 12) / 2));
      const bx = A.x + A.w - 2 * bw - 16;
      ids.forEach((id, i) => {
        const T = G.data.droneTypes[id], y = A.y + 22 + i * (bh + gap), owned = pr.droneOwned(id), equipped = owned && pr.data.drones.equipped === id;
        const stats = G.data.droneStats(id, { dmg: pr.droneLevel(id, 'dmg'), spec: pr.droneLevel(id, 'spec') });
        const q = owned ? pr.droneUpgradeQuote(id) : pr.droneQuote(id);
        W.push(deco((ctx) => {
          UI.panel(ctx, A.x, y, A.w, bh);
          UI.text(ctx, T.name.toUpperCase(), A.x + 16, y + 10, { size: 16, bold: true, color: T.color });
          UI.pips(ctx, A.x + 140, y + 14, owned ? pr.droneCount(id) : 0, G.data.droneMax);
          ctx.save(); UI.clip(ctx, A.x, y, bx - A.x - 8, bh);
          if (roomy) UI.text(ctx, T.desc, A.x + 16, y + 30, { size: 12, color: '#b0bcd8' });
          const plans = q && q.need ? `   ·   Planos ${q.used}/${q.need} (${q.required ? 'obligatorios' : 'opcionales'})` : '';
          UI.text(ctx, `Casco ${stats.hp} · Daño ${stats.dmg} × ${stats.rate}/s · Alcance ×${stats.range}${plans}`, A.x + 16, y + bh - (roomy ? 18 : 16),
            { size: roomy ? 12 : 11, color: '#6fe6ff' });
          ctx.restore();
        }));
        // Cuadrícula de 2 × 2. En modo desarrollador, cada mejora lleva a su izquierda el botón "−".
        const cell = (col, row, btn, down) => {
          let x = bx + col * (bw + 8), w = bw;
          const cy = y + (bh - 2 * bth - 4) / 2 + row * (bth + 4);
          W.push(Object.assign({ x, y: cy, w, h: bth, color: '#ffd36b', size: 12 }, btn));
        };
        let downCount = null;
        const downLine = {};
        cell(0, 0, {
          label: !owned ? `FABRICAR · ${G.data.costText(q)}` : q ? `+1 VANT · ${G.data.costText(q)}` : 'NÚMERO MÁXIMO',
          enabled: pr.dronesUnlocked() && !!q && !q.blocked && pr.canAfford(q),
          onClick: () => { if (owned ? pr.upgradeDrone(id) : pr.buyDrone(id)) app.notify(`${T.name}: ${pr.droneCount(id)} en vuelo`, T.color); },
        }, downCount);
        cell(1, 0, { label: equipped ? 'EQUIPADO' : 'EQUIPAR', color: undefined, enabled: owned && !equipped,
          onClick: () => { pr.equipDrone(id); app.notify(`Vant ${T.name} equipado`, T.color); } });
        ['dmg', 'spec'].forEach((line, col) => {
          const L = G.data.droneLine(id, line), lvl = pr.droneLevel(id, line), cost = pr.droneLineQuote(id, line);
          const name = `${L.name.toUpperCase()} ${lvl}/${G.data.droneLineMax}`;
          cell(col, 1, {
            label: cost ? `${name} · ${G.data.costText(cost)}` : name,
            enabled: !!cost && !cost.blocked && pr.canAfford(cost),
            onClick: () => { if (pr.upgradeDroneLine(id, line)) app.notify(`${T.name}: ${L.name} nivel ${lvl + 1}`, T.color); },
          }, downLine[line]);
        });
      });
    },

    // --- Pestaña CÓDICE ---
    codex(app, A, W) {
      const pr = app.progress, ids = G.data.codexOrder || G.data.enemyOrder, rowH = rowOf(A.c, 30, 26);
      const listW = Math.min(320, Math.floor(A.w * 0.3));
      const known = (id) => (pr.data.codex[id] || 0) > 0;
      const nKnown = ids.filter(known).length;
      W.push(deco((ctx) => UI.text(ctx, `Entradas: ${nKnown}/${ids.length}`, A.x, A.y, { size: 12, color: '#9fb3d9' })));
      const rows = this.listRows(app, 'codex', ids.length, A.h - 40, rowH);
      for (let i = rows.start; i < rows.end; i++) {
        const id = ids[i], k = known(id);
        W.push({ x: A.x, y: A.y + 22 + (i - rows.start) * rowH, w: listW, h: rowH - 4, selected: app.sel.codex === id,
          onClick: () => { app.sel.codex = id; },
          draw: (ctx, w, hover) => this.row(ctx, w, hover, k ? G.data.enemies[id].name : '???', k ? '' : '—',
            k ? G.data.enemies[id].color : '#5a6478') });
      }
      this.scrollHint(W, A.x, A.y + A.h - 14, listW, rows);

      const id = app.sel.codex, def = G.data.enemies[id], k = known(id);
      const D = { x: A.x + listW + 20, y: A.y, w: A.w - listW - 20, h: A.h };
      W.push(deco((ctx) => {
        UI.panel(ctx, D.x, D.y, D.w, D.h);
        const x = D.x + 20;
        ctx.save();
        UI.clip(ctx, D.x, D.y, D.w, D.h);
        try { this.codexDetail(ctx, D, x, id, def, k, pr, app, A.c); } finally { ctx.restore(); }
      }));
    },

    codexDetail(ctx, D, x, id, def, k, pr, app, c) {
      {
        if (!k) {
          UI.text(ctx, '???', x, D.y + 18, { size: 24, bold: true, color: '#5a6478' });
          UI.paragraph(ctx, 'Sin datos. Destruye uno para completar la entrada.', x, D.y + 60, D.w - 40, { size: 14, color: '#9fb3d9' });
          return;
        }
        UI.text(ctx, def.name.toUpperCase(), x, D.y + (c ? 12 : 18), { size: c ? 18 : 24, bold: true, color: def.color });
        // Dibujo del enemigo con su forma vectorial
        ctx.save();
        ctx.translate(D.x + D.w - (c ? 60 : 90), D.y + (c ? 56 : 80));
        const sc = (c ? 26 : 36) / def.radius;
        ctx.scale(sc, sc);
        ctx.rotate(-Math.PI / 2);
        (G.EnemyShapes[def.shape] || G.EnemyShapes.blob)(ctx, { radius: def.radius, ab: {}, x: 0, markOn: false }, def.color, app.time);
        ctx.restore();
        const dmg = def.weapon ? `${def.weapon.dmg} por disparo` : def.contactDmg ? `${def.contactDmg} por contacto` : 'especial';
        const hull = def.boss ? def.boss.parts.filter((q) => q.role === 'core').reduce((n, q) => n + G.data.enemies[q.type].hp, 0) : def.hp;   // jefes: suma de núcleos
        const stats = [['Casco', hull], ['Velocidad', def.speed], ['Daño', dmg], ['Créditos', def.credits], ['Bajas', pr.data.codex[id]]];
        let y = D.y + (c ? 40 : 60);
        for (const [a, b] of stats) {
          UI.text(ctx, a, x, y, { size: c ? 12 : 13, color: '#9fb3d9' });
          UI.text(ctx, String(b), x + 120, y, { size: c ? 12 : 13, bold: true, color: '#e8f0ff' });
          y += c ? 16 : 21;
        }
        UI.paragraph(ctx, G.data.codex[id], x, y + (c ? 6 : 14), D.w - 40, { size: c ? 12 : 14 });
      }
    },

    // --- Pestaña CONTROLES: reasignar teclas (clic en una acción y pulsar la nueva tecla) ---
    controls(app, A, W) {
      if (touch()) {
        const L = [
          ['Joystick izquierdo', 'mover. Hasta el borde: mini-impulso o boost.'],
          ['Joystick derecho', 'apuntar y disparar. Hasta el borde: misiles o rayo.'],
          ['SCAN', 'pulso de escaneo.'],
          ['VANT', 'activa o para el ataque automático de los vants.'],
          ['Otros botones', 'los sistemas de la nave equipada (salto, escudo, especial) y Asil.'],
          ['Radar', 'tócalo para abrir el mapa grande.'],
          ['Tocar la pantalla', 'pasar al siguiente mensaje de radio.'],
        ];
        W.push(deco((ctx) => {
          UI.panel(ctx, A.x, A.y, A.w, A.h);
          const lh = Math.min(34, Math.floor((A.h - 20) / L.length));
          L.forEach(([a, b], i) => {
            UI.text(ctx, a, A.x + 16, A.y + 14 + i * lh, { size: 14, bold: true, color: '#6fe6ff' });
            UI.text(ctx, b, A.x + 190, A.y + 14 + i * lh, { size: 14 });
          });
        }));
        return;
      }
      const pr = app.progress, K = G.Keys, rowH = A.c ? 28 : 34, colW = Math.min(420, Math.floor((A.w - 20) / 2));
      const stop = () => { app.input.capture = null; app.rebind = null; };
      K.actions.forEach(([id, name], i) => {
        const col = i < 7 ? 0 : 1, row = col ? i - 7 : i, waiting = app.rebind === id;
        W.push({ x: A.x + col * (colW + 20), y: A.y + row * rowH, w: colW, h: rowH - 4, selected: waiting,
          onClick: () => {
            if (waiting) { stop(); return; }
            stop();
            app.rebind = id;
            app.input.capture = (code) => {
              app.rebind = null;
              if (K.reserved.has(code)) { app.notify(`${K.label(code)} está reservada: elige otra tecla`, '#ff8a6a'); return; }
              K.set(id, code); pr.setOption('keys', K.save());
              G.Audio.play('ui');
            };
          },
          draw: (ctx, w, hover) => this.row(ctx, w, hover, name, waiting ? 'pulsa una tecla…' : K.label(K.code(id)),
            waiting ? '#ffd36b' : K.map[id] ? '#6fe6ff' : '#e8f0ff') });
      });
      const by = A.y + 7 * rowH + (A.c ? 6 : rowH + 10), bh = A.c ? 32 : 40;
      W.push({ x: A.x, y: by, w: 300, h: bh, align: 'left', label: 'RESTABLECER TECLAS',
        onClick: () => { stop(); K.reset(); pr.setOption('keys', {}); app.notify('Teclas restablecidas', '#5dff8a'); } });
      W.push(deco((ctx) => {
        // En pantallas bajas la ayuda va a la derecha del botón.
        const tx = A.c ? A.x + 320 : A.x, ty = A.c ? by : by + 56, tw = A.x + A.w - tx;
        let y = UI.paragraph(ctx, 'Clic en una acción y pulsa la tecla nueva. Si ya la usaba otra acción, se intercambian (en azul: tecla cambiada).',
          tx, ty, tw, { size: A.c ? 11 : 12, color: '#9fb3d9', lineHeight: A.c ? 13 : undefined });
        if (!A.c) UI.text(ctx, 'Fijas: Esc (pausa/atrás) · Enter (confirmar) · Tab (mapa) · Ratón: clic izq. disparar.', A.x, y + 4, { size: 12, color: '#566078' });
      }));
    },

    // --- Pestaña OPCIONES ---
    options(app, A, W) {
      const pr = app.progress, o = pr.options, x = A.x, bw = 300;
      const k = Math.min(1, A.h / 280), Y = (v) => A.y + Math.round(v * k), bh = Math.round(40 * Math.max(0.8, k));
      W.push({ x, y: A.y, w: bw, h: bh, align: 'left', label: `AYUDA EN PANTALLA: ${o.showHint ? 'SÍ' : 'NO'}`,
        onClick: () => pr.setOption('showHint', !o.showHint) });
      W.push({ x: x + bw + 20, y: A.y, w: 260, h: bh, align: 'left', label: `VOLUMEN: ${Math.round(o.volume * 100)} %`,
        onClick: () => {   // 0 → 25 → 50 → 75 → 100 → 0
          const v = Math.round(o.volume * 4) / 4, next = v >= 1 ? 0 : v + 0.25;
          pr.setOption('volume', next); G.Audio.setVolume(next); G.Audio.play('ui');
        } });
      W.push(deco((ctx) => {
        UI.text(ctx, 'DIFICULTAD (daño de los enemigos)', x, Y(62), { size: 13, color: '#9fb3d9' });
        UI.text(ctx, app.persistent ? 'La partida se guarda sola en este navegador (localStorage).'
          : 'Este navegador no permite guardar: la partida se perderá al cerrar.', x + (k < 1 ? bw + 20 : 0), k < 1 ? Y(200) + bh / 2 - 6 : Y(260),
        { size: 12, color: app.persistent ? '#566078' : '#ff8a6a' });
      }));
      G.data.difficultyOrder.forEach((d, i) => {
        const D = G.data.difficulty[d];
        W.push({ x: x + i * 160, y: Y(84), w: 150, h: Math.min(38, bh), size: 13, label: `${D.name} ×${D.enemyDmg}`, selected: o.difficulty === d,
          onClick: () => pr.setOption('difficulty', d) });
      });
      const wiping = app.confirm && app.confirm.id === 'wipe';
      W.push({ x, y: Y(150), w: bw, h: bh, align: 'left', color: '#ff6a6a', textColor: wiping ? '#ff6a6a' : undefined,
        label: wiping ? '¿SEGURO? PULSA OTRA VEZ' : 'BORRAR PARTIDA',
        onClick: () => {
          if (!wiping) { app.confirm = { id: 'wipe', t: 4 }; return; }
          app.confirm = null;
          app.newGame();
          app.notify('Partida borrada: empiezas de cero', '#ff8a6a');
        } });
      W.push({ x, y: Y(200), w: bw, h: bh, align: 'left', label: 'MENÚ PRINCIPAL', onClick: () => app.setScreen('menu') });
    },
  };

  // ---------------------------------------------------------------- Resultados de una salida
  G.Screens.result = {
    layout(app, cam) {
      const r = app.result, pr = app.progress, W = [];
      const bad = r.reason === 'dead' || r.reason === 'defeat';
      const lines = [['Tiempo', fmtTime(r.time || 0)], ['Bajas', r.kills], ['Créditos obtenidos (bajas y objetos)', `+${r.credits}`], ['Investigación encontrada', `+${r.research} PI`]];
      if (r.reward) lines.push(['Recompensa de la misión', r.reward.first || r.reward.credits ? `+${r.reward.credits} cr · +${r.reward.research} PI` : 'ya cobrada']);
      if (r.secondary && r.secondary.length) lines.push(['Objetivos secundarios', `${r.secondary.filter((s) => s.done).length}/${r.secondary.length}`]);
      lines.push(['En total', `${pr.creditsText()} cr · ${pr.researchText()} PI`]);
      for (const p of r.plans) lines.push(['Plano', `${G.data.planName(p.key)} ${p.of ? `${p.have}/${p.of}` : `×${p.have}`}`]);
      const notes = [];
      if (r.record) notes.push([`${r.record.best ? '¡Nuevo récord! ' : ''}Aguantaste ${fmtTime(r.record.time)} (${r.record.wave} oleadas). Mejor: ${fmtTime(pr.data.records[r.record.key].time)}`, r.record.best ? '#5dff8a' : '#9fb3d9']);
      if (r.failText) notes.push([r.failText, '#ff8a6a']);
      if (r.reward && r.reward.unlocked.length) {
        notes.push(['Nuevas naves en la tienda: ' + r.reward.unlocked.map((s) => G.data.ships[s].name).join(', '), '#5dff8a']);
      }
      const m = G.data.missionById(r.missionId), R = m && m.rewards;
      if (r.reward && r.reward.first && R && R.freeUpgrade) notes.push([`Mejora de ${G.data.upgrades.lines[R.freeUpgrade].name} nivel 1 gratis`, '#5dff8a']);
      if (r.newCodex.length) notes.push(['Nuevas entradas del códice: ' + r.newCodex.map((id) => G.data.enemies[id].name).join(', '), '#6fe6ff']);
      const c = cam.viewH < 560, lh = c ? 18 : 26, pad = c ? 24 : 40, bh = c ? 34 : 42;
      const w = Math.min(560, cam.viewW - 24), h = Math.min(cam.viewH - 16, (c ? 110 : 170) + lines.length * lh + notes.length * (c ? 30 : 40));
      const x = cam.viewW / 2 - w / 2, y = cam.viewH / 2 - h / 2;
      W.push(deco((ctx) => {
        UI.panel(ctx, x, y, w, h, bad ? 'rgba(255,90,90,0.5)' : 'rgba(110,230,255,0.4)');
        const title = r.reason === 'dead' ? 'NAVE DESTRUIDA' : r.reason === 'victory' ? 'MISIÓN CUMPLIDA'
          : r.reason === 'defeat' ? 'MISIÓN FALLIDA' : 'REGRESO AL HANGAR';
        ctx.save();
        UI.clip(ctx, x, y, w, h - bh - (c ? 14 : 24));
        UI.text(ctx, title, x + w / 2, y + (c ? 12 : 24), { size: c ? 20 : 28, bold: true, align: 'center',
          color: bad ? '#ff6a6a' : r.reason === 'victory' ? '#5dff8a' : '#e8f0ff' });
        UI.text(ctx, m ? m.title : '', x + w / 2, y + (c ? 38 : 62), { size: c ? 12 : 14, align: 'center', color: '#9fb3d9' });
        let yy = y + (c ? 60 : 96);
        for (const [a, b] of lines) {
          UI.text(ctx, a, x + pad, yy, { size: c ? 12 : 14, color: '#9fb3d9' });
          UI.text(ctx, String(b), x + w - pad, yy, { size: c ? 12 : 14, bold: true, align: 'right', color: '#e8f0ff' });
          yy += lh;
        }
        yy += 6;
        for (const [t, col] of notes) yy = UI.paragraph(ctx, t, x + pad, yy, w - 2 * pad, { size: c ? 12 : 13, color: col }) + 4;
        ctx.restore();
      }));
      W.push({ x: x + w / 2 - 120, y: y + h - bh - (c ? 10 : 20), w: 240, h: bh, label: 'CONTINUAR', onClick: () => app.leaveResult() });
      return W;
    },
    update(app) {
      if (app.input.pressed('Enter') || app.input.pressed('Escape')) app.leaveResult();
    },
  };

  // ---------------------------------------------------------------- Créditos finales (tras la misión 17)
  G.Screens.credits = {
    lines: [
      ['ESCAPE FROM DARKSPACE', 34, '#6fe6ff'], ['', 20], ['FIN', 22, '#ffd36b'], ['', 30],
      ['La puerta del Espacio Oscuro se ha cerrado.', 16], ['Los Incursores, y quienes fueron antes de serlo, descansan.', 16], ['', 24],
      ['Piloto', 14, '#9fb3d9'], ['Tú', 20], ['', 18],
      ['Comandante Ofelia', 14, '#9fb3d9'], ['Dra. Okafor · Dr. Vidal', 18], ['', 18],
      ['Asil, emisario de la luz', 14, '#9fb3d9'], ['Hijos de la luz, hasta pronto', 18], ['', 18],
      ['Hecho con HTML5 Canvas y JavaScript puro', 14, '#9fb3d9'], ['', 40],
      ['Gracias por jugar', 24, '#ffd36b'],
    ],
    layout(app, cam) {
      const W = [];
      W.push(deco((ctx) => {
        let y = cam.viewH - (app.creditsT || 0) * 40;
        for (const [t, size, color] of this.lines) {
          if (t) UI.text(ctx, t, cam.viewW / 2, y, { size, bold: size > 20, color: color || '#e8f0ff', align: 'center' });
          y += size * 1.7;
        }
      }));
      W.push({ x: cam.viewW - 260, y: cam.viewH - 70, w: 230, h: 42, label: 'VOLVER AL HANGAR', onClick: () => app.setScreen('hangar') });
      return W;
    },
    update(app, dt) { app.creditsT = (app.creditsT || 0) + dt; },
  };

  // ---------------------------------------------------------------- Menú de pausa (sobre la partida)
  G.Screens.pause = {
    layout(app, cam) {
      const cx = cam.viewW / 2, y = cam.viewH / 2 + (cam.viewH < 500 ? 36 : 56), bw = 260;
      return [
        { x: cx - bw / 2, y, w: bw, h: 40, label: 'CONTINUAR', onClick: () => { app.game.state = 'playing'; } },
        { x: cx - bw / 2, y: y + 52, w: bw, h: 40, label: 'VOLVER AL HANGAR', onClick: () => app.endSortie('abandon') },
      ];
    },
  };
})();

;

// ---- js/meta/progress.js ----
// Progreso del jugador entre misiones (DISENO.md 2.4 y 2.7): créditos, naves, mejoras, misiones
// completadas, fragmentos de plano, códice y opciones. Toda operación que cambia algo se guarda al momento.
// No dibuja nada: lo usan el hangar (G.Screens) y la aplicación (G.App).
G.Progress = class {
  constructor(storage) {
    this.storage = storage || G.Save.memoryStorage();
    this.data = G.Save.load(this.storage);
    this.migrate();
  }

  // Guardados anteriores a los planos (tenían `fragments`): pasan a `plans` y conservan sus vants.
  migrate() {
    const d = this.data;
    if (!d.fragments) return;
    for (const [id, n] of Object.entries(d.fragments)) if (n > 0 && !d.ships.includes(id)) d.plans['ship:' + id] = n;
    if (d.ships.includes('colmena')) d.drones.owned.avispa = 3;
    else if (d.ships.includes('aurora')) d.drones.owned.avispa = 2;
    delete d.fragments;
  }

  // ---------- Planos ----------
  // Con G.devUnlimited (modo desarrollador) hay planos ilimitados y no se gastan; el guardado no cambia.
  plans(key) { return G.devUnlimited ? Infinity : this.ownPlans(key); }
  ownPlans(key) { return this.data.plans[key] || 0; }   // los que de verdad hay en el guardado
  usePlans(key, n) { if (n > 0 && !G.devUnlimited) this.data.plans[key] = this.ownPlans(key) - n; }

  // Planos que todavía sirven y sus pesos en el nivel dado: lo que puede aparecer en el mapa.
  planPool(level) {
    const out = [];
    for (const key in G.data.plans.pool) {
      const [kind, id] = key.split(':'), have = this.ownPlans(key);
      if (kind === 'ship' ? this.owns(id) || have >= G.data.plans.ships[id].need : have >= G.data.plans.maxStock) continue;
      const weight = G.data.planWeight(key, level, have);
      if (weight > 0) out.push({ key, weight });
    }
    return out;
  }

  // ---------- Vants ----------
  dronesUnlocked() { return G.devUnlimited || this.isDone(G.data.droneUnlockMission); }
  droneOwned(type) { return this.dronesUnlocked() && this.data.drones.owned[type] !== undefined; }
  droneCount(type) { return 1 + (this.data.drones.owned[type] || 0); }
  droneLevel(type, line) { return ((this.data.drones.levels || {})[type] || {})[line] || 0; }
  setDroneLevel(type, line, n) {
    const all = this.data.drones.levels || (this.data.drones.levels = {});
    (all[type] || (all[type] = {}))[line] = n;
  }
  // Lo que lleva el slot de vants de cualquier nave; null si aún no hay vants.
  droneLoadout() {
    if (!this.dronesUnlocked()) return null;
    const type = this.data.drones.equipped;
    return { type, count: this.droneCount(type), dmg: this.droneLevel(type, 'dmg'), spec: this.droneLevel(type, 'spec') };
  }

  // Precio de fabricar un tipo de vant (con sus planos).
  droneQuote(type) {
    const T = G.data.droneTypes[type];
    return G.data.quote(T.buy, T.plans, this.plans('drone:' + type), 'penalty');
  }

  // Precio de añadir un vant más de ese tipo, o null si no lo tienes o ya está al máximo.
  droneUpgradeQuote(type) {
    if (!this.droneOwned(type) || this.droneCount(type) >= G.data.droneMax) return null;
    const T = G.data.droneTypes[type], m = G.data.droneCostMult[this.droneCount(type) - 1];
    return G.data.quote({ credits: T.upgrade.credits * m, research: T.upgrade.research * m }, T.upgradePlans, this.plans('drone:' + type), 'discount');
  }

  buyDrone(type) {
    const q = this.droneQuote(type);
    if (!this.dronesUnlocked() || this.droneOwned(type) || q.blocked || !this.canAfford(q)) return false;
    this.pay(q);
    this.usePlans('drone:' + type, q.used);
    this.data.drones.owned[type] = 0;
    this.save();
    return true;
  }

  upgradeDrone(type) {
    const q = this.droneUpgradeQuote(type);
    if (!q || q.blocked || !this.canAfford(q)) return false;
    this.pay(q);
    this.usePlans('drone:' + type, q.used);
    this.data.drones.owned[type]++;
    this.save();
    return true;
  }

  // Precio del siguiente nivel de daño ('dmg') o de la mejora propia ('spec'), o null.
  droneLineQuote(type, line) {
    const lvl = this.droneLevel(type, line);
    if (!this.droneOwned(type) || lvl >= G.data.droneLineMax) return null;
    const T = G.data.droneTypes[type], m = G.data.upgrades.costMult[lvl];
    return G.data.quote({ credits: T.upgrade.credits * m, research: T.upgrade.research * m }, T.upgradePlans, this.plans('drone:' + type), 'discount');
  }

  upgradeDroneLine(type, line) {
    const q = this.droneLineQuote(type, line);
    if (!q || q.blocked || !this.canAfford(q)) return false;
    this.pay(q);
    this.usePlans('drone:' + type, q.used);
    this.setDroneLevel(type, line, this.droneLevel(type, line) + 1);
    this.save();
    return true;
  }

  equipDrone(type) {
    if (!this.droneOwned(type)) return false;
    this.data.drones.equipped = type;
    this.save();
    return true;
  }

  save() { return G.Save.write(this.storage, this.data); }

  newGame() {
    this.data = G.data.newSave();
    this.save();
  }

  get credits() { return G.devUnlimited ? Infinity : this.data.credits; }   // ilimitados en modo desarrollador
  creditsText() { return G.devUnlimited ? '∞' : String(this.data.credits); }
  get research() { return G.devUnlimited ? Infinity : this.ownResearch; }   // ilimitados en modo desarrollador
  get ownResearch() { return this.data.research || 0; }
  researchText() { return G.devUnlimited ? '∞' : String(this.research); }

  // Las dos monedas: c = { credits, research }.
  canAfford(c) { return this.credits >= c.credits && this.research >= c.research; }
  pay(c) {
    if (G.devUnlimited) return;
    this.data.credits -= c.credits;
    this.data.research = this.ownResearch - c.research;
  }
  missing(c) { return G.data.costText({ credits: Math.max(0, c.credits - this.credits), research: Math.max(0, c.research - this.research) }); }
  shipCost(id) {
    const s = G.data.ships[id];
    return G.data.quote({ credits: s.price, research: s.research }, G.data.plans.ships[id], this.plans('ship:' + id), 'penalty');
  }

  // ---------- Naves ----------
  owns(id) { return this.data.ships.includes(id); }

  // null si la nave está desbloqueada; si no, el motivo en texto.
  tokenCount() { return (this.data.tokens || []).length; }

  shipLock(id) {
    if (G.devUnlimited) return null;   // desarrollador: toda nave se puede adquirir
    const u = G.data.ships[id].unlock;
    // Nave de las fichas coleccionables (G.data.world.tokenReward): se abre al tener todas.
    if (G.data.world.tokenReward === id && this.tokenCount() < G.data.tokenTotal()) return `Fichas coleccionables: ${this.tokenCount()}/${G.data.tokenTotal()}`;
    if (u && u.mission && !this.isDone(u.mission)) {
      const m = G.data.missionById(u.mission);
      return `Completa la misión ${m.label}: ${m.title}`;
    }
    const q = this.shipCost(id);
    return q.blocked ? `Planos obligatorios: ${q.used}/${q.need}` : null;
  }

  // owned · buyable (desbloqueada, sin comprar) · locked
  shipState(id) {
    if (this.owns(id)) return 'owned';
    return this.shipLock(id) ? 'locked' : 'buyable';
  }

  canBuyShip(id) {
    return this.shipState(id) === 'buyable' && this.canAfford(this.shipCost(id));
  }

  buyShip(id) {
    if (!this.canBuyShip(id)) return false;
    const q = this.shipCost(id);
    this.pay(q);
    this.usePlans('ship:' + id, q.used);
    this.data.ships.push(id);
    this.save();
    return true;
  }

  equip(id) {
    if (!this.owns(id)) return false;
    this.data.currentShip = id;
    this.save();
    return true;
  }

  // ---------- Mejoras ----------
  upgradesOf(id) {
    const raw = this.data.upgrades[id];
    const u = Object.assign({ weapons: 0, hull: 0, shield: 0, engines: 0, arsenal: 0, swarm: 0, ray: 0, turrets: 0, hive: 0, systems: 0 }, raw);
    // Guardados anteriores: en las naves que solo llevan misiles en grupo (Céfiro) su mejora era Arsenal.
    if (raw && raw.swarm === undefined && G.data.upgradeAvailable(id, 'swarm') && !G.data.upgradeAvailable(id, 'arsenal')) u.swarm = raw.arsenal || 0;
    // Guardados antiguos: los misiles y vants extra iban dentro de Sistemas.
    if (raw && raw.arsenal === undefined && G.data.upgradeAvailable(id, 'arsenal')) u.arsenal = raw.systems || 0;
    return u;
  }

  // Precio del siguiente nivel (G.data.quote), o null si está al máximo o la nave no admite la línea.
  upgradeCost(id, line) {
    const lvl = this.upgradesOf(id)[line];
    if (lvl >= G.data.upgradeMax(line) || !G.data.upgradeAvailable(id, line)) return null;
    const rules = G.data.plans.upgrades[line];
    return G.data.quote(G.data.upgradeCost(id, line, lvl + 1), rules && rules[lvl], this.plans('upg:' + line), 'discount');
  }

  canUpgrade(id, line) {
    const c = this.upgradeCost(id, line);
    return this.owns(id) && c !== null && !c.blocked && this.canAfford(c);
  }

  buyUpgrade(id, line) {
    if (!this.canUpgrade(id, line)) return false;
    const q = this.upgradeCost(id, line);
    this.pay(q);
    this.usePlans('upg:' + line, q.used);
    const u = this.upgradesOf(id);
    u[line]++;
    this.data.upgrades[id] = u;
    this.save();
    return true;
  }


  // ---------- Misiones ----------
  isDone(id) { return this.data.completed.includes(id); }

  // done · available · locked
  missionState(id) {
    if (id === 'sim') return 'available';
    if (this.isDone(id)) return 'done';
    const m = G.data.missionById(id);
    if (!m) return 'locked';
    return m.requires.every((r) => this.isDone(r)) ? 'available' : 'locked';
  }

  // Créditos que da una misión: la recompensa base más, en las secundarias, un extra por nivel de progreso
  // (DISENO 6.S: crecen con el avance y no pasan de ~40 % de una misión principal).
  rewardCredits(m) {
    const R = m.rewards || {};
    if (m.kind !== 'side') return R.credits || 0;
    return (R.credits || 0) + (R.perLevel || 0) * Math.max(0, this.simLevel() - 3);
  }

  rewardResearch(m) {
    const R = m.rewards || {}, D = G.data.research;
    if (R.research !== undefined) return R.research;
    return m.kind === 'side' ? D.side : D.mainBase + D.perLevel * (typeof m.level === 'number' ? m.level : this.simLevel());
  }

  // La llamará el motor de misiones (Fase 6) al ganar una misión.
  // Las recompensas se dan la primera vez; las misiones `repeatable` (secundarias, Fase 7) las dan siempre.
  // Devuelve { credits, first, unlocked: [ids de naves que pasan a poder comprarse] } o null si no se puede.
  completeMission(id) {
    const m = G.data.missionById(id);
    if (!m || m.kind === 'sim' || this.missionState(id) === 'locked') return null;
    const R = m.rewards || {}, first = !this.isDone(id);
    const lockedBefore = G.data.shipOrder.filter((s) => this.shipState(s) === 'locked');
    const credits = first || m.repeatable ? this.rewardCredits(m) : 0;
    const research = first || m.repeatable ? this.rewardResearch(m) : 0;
    this.data.credits += credits;
    this.data.research = this.ownResearch + research;
    if (first) {
      this.data.completed.push(id);
      if (R.freeUpgrade) {
        const ship = this.data.currentShip, u = this.upgradesOf(ship);
        if (u[R.freeUpgrade] < 1) { u[R.freeUpgrade] = 1; this.data.upgrades[ship] = u; }
      }
      if (R.flags) Object.assign(this.data.flags, R.flags);
    }
    const unlocked = lockedBefore.filter((s) => this.shipState(s) !== 'locked');
    this.save();
    return { credits, research, first, unlocked };
  }

  // Nivel del simulador: el de la misión principal más avanzada completada.
  simLevel() {
    let lvl = 1;
    for (const id of this.data.completed) {
      const m = G.data.missionById(id);
      if (m && m.kind === 'main') lvl = Math.max(lvl, m.level);
    }
    return lvl;
  }

  // ---------- Salidas ----------
  // Pasa al guardado lo conseguido en una salida: { credits, kills, inventory, killsByType }.
  // Devuelve un resumen para la pantalla de resultados.
  bankSortie(s) {
    const out = { credits: Math.max(0, Math.floor(s.credits || 0)), kills: s.kills || 0, plans: [], newCodex: [] };
    this.data.credits += out.credits;
    out.research = Math.max(0, Math.floor(s.research || 0));
    this.data.research = this.ownResearch + out.research;

    // Fichas coleccionables (anillo exterior): ids únicos; con todas se desbloqueará la nave `G.data.world.tokenReward`.
    out.tokens = 0;
    this.data.tokens = this.data.tokens || [];
    for (const id of s.tokenIds || []) if (!this.data.tokens.includes(id)) { this.data.tokens.push(id); out.tokens++; }

    // Bitácoras de lore que desbloquea un objeto opcional (p. ej. la caja negra de ALDE).
    out.logs = [];
    this.data.logs = this.data.logs || {};
    for (const [item, n] of Object.entries(s.inventory || {})) {
      const log = G.data.logItems[item];
      if (log && n > 0 && !this.data.logs[log]) { this.data.logs[log] = true; out.logs.push(log); }
    }

    // Planos: los sueltos del mapa (s.plans) y los de misión (objetos de G.data.fragmentItems).
    const found = Object.assign({}, s.plans);
    for (const [item, n] of Object.entries(s.inventory || {})) {
      const ship = G.data.fragmentItems[item];
      if (ship && n > 0) found['ship:' + ship] = (found['ship:' + ship] || 0) + n;
    }
    for (const [key, n] of Object.entries(found)) {
      const [kind, id] = key.split(':');
      const max = kind === 'ship' ? (this.owns(id) ? 0 : G.data.plans.ships[id].need) : G.data.plans.maxStock;
      const before = this.ownPlans(key), have = Math.max(before, Math.min(max, before + n));
      if (have === before) continue;
      this.data.plans[key] = have;
      out.plans.push({ key, have, of: kind === 'ship' ? max : 0 });
    }

    for (const [defId, n] of Object.entries(s.killsByType || {})) {
      const id = G.data.codexAlias[defId] || defId;
      if (!G.data.codex[id] || !(n > 0)) continue;
      if (!this.data.codex[id]) out.newCodex.push(id);
      this.data.codex[id] = (this.data.codex[id] || 0) + n;
    }

    this.data.stats.kills += out.kills;
    this.data.stats.sorties++;
    this.save();
    return out;
  }

  // Récord local del modo Supervivencia: gana el que más tiempo aguante. Devuelve true si es un récord nuevo.
  recordSurvival(time, wave, key = 'survival') {
    const r = this.data.records[key] || (this.data.records[key] = { time: 0, wave: 0 });
    const best = time > r.time;
    if (best) { r.time = Math.floor(time); r.wave = wave; }
    else if (wave > r.wave) r.wave = wave;
    this.save();
    return best;
  }

  // ---------- Opciones ----------
  get options() { return this.data.options; }

  setOption(key, value) {
    this.data.options[key] = value;
    this.save();
  }
};

;

// ---- js/game.js ----
// Estado de una partida: mapa, jugador, enemigos, aliados, proyectiles, peligros, minas, oleadas, misión
// (G.Mission) con su radio (G.Dialogue) y reglas de colisión.
G.Game = class {
  constructor(input, camera) {
    this.input = input;
    this.camera = camera;
    this.level = 1;            // afecta al escalado de enemigos
    this.shipId = 'vigia';
    this.mapId = 'sandbox';
    this.waveSetId = 'arena';  // oleadas desde el principio (las misiones las arrancan desde su guion)
    this.missionDef = G.data.simulator; // guion de la salida (G.data.missionDefs[id] o el simulador)
    this.retryFrom = null;     // punto de control desde el que reanudar en el próximo reset()
    this.sortie = { secondaryDone: {} }; // lo que se conserva entre reintentos de la misma salida (lo crea G.App)
    this.upgrades = null;      // niveles de mejora de la nave (los pone G.App al lanzar una salida)
    this.droneLoadout = null;  // { type, count } de vants equipados
    this.planPool = null;      // planos que pueden aparecer en esta salida [{ key, weight }]
    this.enemyDmgMult = 1;     // dificultad: multiplica el daño de los enemigos
    this.asilUnlocked = false; // invocación de Asil desbloqueada (flags.asil; la pone G.App)
    this.ownedTokens = [];       // fichas ya guardadas (G.App las pone)
    this.progressLevel = 1;    // nivel de progreso del jugador (G.App lo pone): escala las secundarias
    this.mirrorShip = 'vigia'; // mejor nave que tiene el jugador: la copian los legionarios espejo (G.App la pone)
    this.mirrorUpgrades = null; // mejoras compradas de esa nave
    this.showHint = true;
    this.spawnSel = 0;         // tipo elegido en el selector de pruebas (Z/X + G)
    this._near = [];
    this.reset();
  }

  reset() {
    this.map = new G.WorldMap(G.data.maps[this.mapId]);
    if (!this.sortie) this.sortie = { secondaryDone: {} };
    if (this.map.def.layout) this.map.def.layout(this.map, this.sortie);   // un mapa puede recolocar sus POI (nivel 1: restos aleatorios)
    const st = this.map.def.start;
    this.player = new G.PlayerShip(this.shipId, st.x, st.y, this.upgrades, this.droneLoadout);
    this.enemies = [];
    this.projectiles = new G.Projectiles();
    this.missiles = new G.Missiles();
    this.particles = new G.Particles();
    this.hazards = new G.Hazards();
    this.mines = new G.Mines();
    this.grid = new G.SpatialGrid(256);
    this.spawner = new G.WaveDirector(this.waveSetId);
    this.allies = [];          // aliados de misión (G.MissionAlly)
    this.radarBlips = [];      // contactos lejanos que solo se ven en el radar (escena del nivel 1)
    this.dialogue = new G.Dialogue();
    this.bossBar = null;       // { tag, name }: barra de jefe arriba al centro
    this.endReason = '';       // motivo del fracaso de la misión
    this.scanner = new G.Scanner();
    // Asil (tecla C): el guion de la misión puede fijar `asil: 'always' | 'locked'` y `dark: true` (Espacio Oscuro).
    const md = this.missionDef || {};
    this.asil = new G.AsilControl();
    this.asil.mode = md.asil || 'normal';
    this.asil.unlocked = this.asilUnlocked || md.asil === 'always';
    this.dark = !!(this.map.def.dark || md.dark);   // visión limitada (G.Dark)
    this.darkRadius = 700;
    this.delivered = {};       // objetos entregados en un colector (misión 10)
    this.iceBroken = 0;
    this.radarEnabled = this.map.def.radar !== false;
    this.radarRange = 1200;
    this.objective = null;     // { text, x, y } (x null = sin posición)
    this.toasts = [];
    this.inventory = {};
    this.bigMap = false;
    this.credits = 0;          // créditos conseguidos en esta salida (G.App los pasa al guardado al terminar)
    this.research = 0;         // puntos de investigación de esta salida
    this.plans = {};           // planos sueltos recogidos en esta salida { clave: unidades }
    this.kills = 0;
    this.killsByType = {};     // { enemyId: bajas } para el códice
    this.time = 0;
    this.state = 'playing';    // playing | paused | dead | won | failed
    this.deadT = 0;
    this.hurtFlash = 0;
    // Historial de posiciones del jugador (1,5 s) para el apuntado retrasado del Lumen.
    this.posHist = [];
    // Marcador
    this.marked = false;
    this.markStrainRadius = 0; this.markSpeedBonus = 0; this.markTurnBonus = 0;
    this.camera.snapTo(st.x, st.y);
    this.map.placeTokens(this.mapId, this.ownedTokens);
    this.map.placeResearch();
    this.map.placePlans(this.planPool);
    this.tokenIds = [];        // fichas conseguidas en este intento
    this.cinematic = null;     // animación sin control (propulsión del motor experimental)
    this.strains = new G.StrainDirector(this);   // apariciones de Strains (nivel 1)
    this.chunks = new G.Chunks(this);   // carga por cuadros (11 × 11), línea roja y anillo exterior
    this.mission = this.missionDef ? new G.Mission(this, this.missionDef, this.retryFrom) : null;
    this.retryFrom = null;
  }

  // Reintento tras morir o fracasar: desde el último punto de control de la misión (o desde el principio).
  retry() {
    this.retryFrom = this.mission ? this.mission.checkpoint : null;
    this.reset();
  }

  get entityCount() {
    return this.enemies.length + this.projectiles.count + this.missiles.count + this.particles.count +
      this.hazards.count + this.mines.count +
      (this.player.alive ? 1 : 0) + (this.player.drones ? this.player.drones.count : 0) +
      this.map.asteroids.length + this.map.pickups.length + this.allies.length;
  }

  // --- API usada por otros sistemas ---
  spawnEnemy(defId, x, y) {
    const e = new G.Enemy(defId, x, y, G.data.levelScale(this.level), G.data.hardenedMult(this.level));
    e.dmgScale *= this.enemyDmgMult;
    this.enemies.push(e);
    if (e.def.legion) this.setupLegion(e);
    if (e.def.boss) G.Boss.init(e, this);
    // Nodrizas: torretas y Égida pegadas al casco.
    for (const c of e.def.children || []) {
      const k = this.spawnEnemy(c.type, e.x + c.dx, e.y + c.dy);
      k.parent = e; k.offX = c.dx; k.offY = c.dy;
    }
    return e;
  }

  // Legionarios (DISENO 3.4): los "espejo" copian la mejor nave del jugador (ver G.Mirror).
  setupLegion(e) {
    e.legionCfg = Object.assign({}, e.def.legion);
    if (e.def.legion.mirror) G.Mirror.setup(e, this);
  }

  // ¿Puede recoger este objeto? (el hielo se limita a 10 cubos a la vez)
  canCollect(pk) { return !(pk.item === 'hielo' && (this.inventory.hielo || 0) >= 10); }

  enemyNear(x, y, r) {
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const dx = e.x - x, dy = e.y - y;
      if (dx * dx + dy * dy < r * r) return true;
    }
    return false;
  }

  // ¿Algo impide teletransportarse de (x0,y0) a (x1,y1)? (muros del Vórtice)
  blocksTeleport(x0, y0, x1, y1) {
    return this.hazards.blocksTeleport(x1, y1, this.player.hitRadius);
  }

  // Posición del jugador hace `ago` segundos.
  playerPosAgo(ago) {
    const h = this.posHist, p = this.player;
    const idx = h.length - 1 - Math.round(ago * 60);
    if (idx < 0) return h.length ? h[0] : { x: p.x, y: p.y };
    return h[idx];
  }

  damageDronesInRadius(x, y, r, dmg) {
    const dr = this.player.drones;
    if (!dr) return;
    for (const d of dr.list) if (d.alive && G.vec.dist(x, y, d.x, d.y) < r) dr.damage(d, dmg, this);
  }

  // Suelta a todos los parásitos adheridos (boost, teletransporte, escudo activo).
  detachParasites() {
    const p = this.player;
    for (const e of this.enemies) {
      if (!e.attached) continue;
      e.attached = false;
      e.detachCd = e.def.attach.detachCooldown;
      const d = Math.hypot(e.offX, e.offY) || 1;
      e.heading = Math.atan2(e.offY, e.offX);
      e.x = p.x + (e.offX / d) * 40; e.y = p.y + (e.offY / d) * 40;
      e.speed = 300;
      this.particles.burst(e.x, e.y, 6, 60, 200, 0.3, 2, e.def.color, 'spark');
    }
  }

  // --- Misión ---
  ally(id) { return this.allies.find((a) => a.id === id) || null; }

  addAlly(o) {
    const a = new G.MissionAlly(o);
    this.allies = this.allies.filter((x) => x.id !== a.id);
    this.allies.push(a);
    return a;
  }

  // Arranca un conjunto de oleadas. target: { ally, frac } -> esa fracción de los enemigos va a por el aliado.
  startWaves(setId, target = null) {
    this.spawner = new G.WaveDirector(setId);
    if (target && target.ally) { this.spawner.allyTarget = target.ally; this.spawner.allyFrac = target.frac !== undefined ? target.frac : 0.5; }
  }

  stopWaves() { this.spawner = new G.WaveDirector(null); }

  // Contactos de radar lejanos que se acercan despacio (solo son puntos en el minimapa).
  addRadarBlips(count, minR, maxR, speed) {
    const p = this.player, U = G.util;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, d = U.rand(minR, maxR);
      this.radarBlips.push({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, speed: speed * U.rand(0.6, 1.4), life: U.rand(60, 120) });
    }
  }

  updateRadarBlips(dt) {
    if (!this.radarBlips.length) return;
    const p = this.player;
    for (const b of this.radarBlips) {
      const dx = p.x - b.x, dy = p.y - b.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      b.x += (dx / d) * b.speed * dt; b.y += (dy / d) * b.speed * dt;
      b.life -= dt;
      if (d < 1100) b.life = 0; // a esta distancia ya son las oleadas de verdad
    }
    this.radarBlips = this.radarBlips.filter((b) => b.life > 0);
  }

  onMissionEnd(result, reason = '') {
    G.Audio.play(result === 'victory' ? 'win' : 'lose');
    this.state = result === 'victory' ? 'won' : 'failed';
    this.deadT = 0;
    this.endReason = reason;
    this.bossBar = null;
    if (result !== 'victory') this.dialogue.clear();
    this.strains.disable();
    this.stopWaves();
    this.player.safe = true;     // tras terminar, nada puede dañar a la nave
  }

  // Motor experimental: la nave se propulsa sin que el jugador pueda ni girarla (animación hasta que se sale del nivel).
  startPropulsion(angle = Math.PI / 2) {
    this.cinematic = { t: 0, angle };
    this.strains.disable();
    this.player.weaponsLocked = true;
    this.bigMap = false;
    this.camera.shake(0.5);
    G.Audio.play('boost');
  }

  cinematicStep(dt) {
    const c = this.cinematic, p = this.player, U = G.util;
    c.t += dt;
    p.prevX = p.x; p.prevY = p.y;
    p.angle = U.turnTowards(p.angle, c.angle, 6 * dt);
    const target = 2800 * Math.min(1, c.t / 3.5);
    const k = Math.min(1, 2.5 * dt);
    p.vx += (Math.cos(c.angle) * target - p.vx) * k;
    p.vy += (Math.sin(c.angle) * target - p.vy) * k;
    p.x += p.vx * dt; p.y += p.vy * dt;
    for (let i = 0; i < 4; i++) {
      const sp = U.rand(150, 420);
      this.particles.emit(p.x - Math.cos(p.angle) * 12, p.y - Math.sin(p.angle) * 12,
        -Math.cos(p.angle) * sp + p.vx * 0.5 + U.rand(-40, 40), -Math.sin(p.angle) * sp + p.vy * 0.5 + U.rand(-40, 40),
        U.rand(0.25, 0.5), U.rand(3, 6), Math.random() < 0.5 ? '#9fd8ff' : '#ffffff', 'dot', 0);
    }
  }

  setRadar(on) {
    this.radarEnabled = !!on;
    this.toast(on ? 'Radar activado' : 'Radar desactivado', on ? '#6fe6ff' : '#ff6a6a');
  }

  discoverPoi(poi) {
    if (poi.discovered) return;
    poi.discovered = true;
    this.toast('Nuevo contacto: ' + poi.label, G.data.poiStyle[poi.kind].color);
  }

  collectPickup(pk) {
    const p = this.player;
    G.Audio.play('pickup', 0.05);
    switch (pk.kind) {
      case 'repair':
        p.hull = Math.min(p.hullMax, p.hull + pk.value);
        this.toast(`+${pk.value} casco`, '#5dff8a');
        break;
      case 'credits':
        this.credits += pk.value;
        this.toast(`+${pk.value} créditos`, '#ffd36b');
        break;
      case 'research':
        this.research += pk.value;
        this.toast(`Baliza de investigación: +${pk.value} PI`, '#c99bff');
        break;
      case 'plan':
        this.plans[pk.item] = (this.plans[pk.item] || 0) + 1;
        this.toast(`¡Plano encontrado! ${G.data.planName(pk.item)}`, '#ff9ad5');
        break;
      case 'item':
        this.inventory[pk.item] = (this.inventory[pk.item] || 0) + (pk.value || 1);
        if (pk.tokenId) {
          this.tokenIds.push(pk.tokenId);
          const have = (this.ownedTokens || []).length + this.tokenIds.length;
          this.toast(`¡Ficha coleccionable! ${have}/${G.data.tokenTotal()}`, '#ffe24a');
        } else this.toast(`${G.data.itemNames[pk.item] || pk.item} recogido`, '#6fe6ff');
        break;
    }
    this.particles.burst(pk.x, pk.y, 10, 40, 160, 0.35, 2, G.data.pickupStyle[pk.kind].color, 'spark');
  }

  toast(text, color = '#e8f0ff') {
    this.toasts.push({ text, color, t: 3 });
    if (this.toasts.length > 4) this.toasts.shift();
  }

  distTo(o) { return G.vec.dist(this.player.x, this.player.y, o.x, o.y); }

  onPlayerDeath() {
    G.Audio.play('bigBoom');
    this.state = 'dead';
    this.deadT = 0;
  }

  // --- Bucle ---
  update(dt) {
    const input = this.input;

    if (input.pressed(G.Keys.code('map')) || input.pressed('Tab')) this.bigMap = !this.bigMap;
    if (input.pressed(G.Keys.code('hint'))) this.showHint = !this.showHint;

    const over = this.state === 'dead' || this.state === 'won' || this.state === 'failed';
    if (input.pressed('Escape') && !over) {
      this.state = this.state === 'paused' ? 'playing' : 'paused';
    }
    if (this.state === 'paused') return;

    if (over) {
      this.deadT += dt;
      if (this.state !== 'won' && this.deadT > 1 && input.pressed('Enter')) { this.retry(); return; }
    }
    // Misión terminada: la pantalla se oscurece (el resumen lo muestra el HUD) pero el juego NO se congela:
    // el jugador sigue pudiendo moverse (la nave es inmune) o, si hay animación (propulsión), la sigue viendo.

    // Radio. Durante una escena la acción se congela.
    this.dialogue.update(dt, this.state === 'playing' ? input : null);
    if (this.dialogue.scene && this.player.alive) {
      if (this.mission) this.mission.update(0);
      this.updateCosmetics(dt);
      return;
    }

    if (input.pressed(G.Keys.code('scan'))) this.scanner.trigger(this);

    this.time += dt;
    input.updateWorldMouse(this.camera, this.player);

    const p = this.player;
    this.updateParasites(dt);
    if (p.alive) {
      if (this.cinematic) this.cinematicStep(dt);
      else if (this.chunks.recalling) this.chunks.recallStep(dt);
      else p.update(dt, this);
      if (!this.cinematic) this.map.collidePlayer(p, this);   // en la propulsión no hay muros ni asteroides
    } else { p.prevX = p.x; p.prevY = p.y; }

    this.posHist.push({ x: p.x, y: p.y });
    if (this.posHist.length > 90) this.posHist.shift();

    this.chunks.update(dt);
    this.strains.update(dt);
    this.spawner.update(dt, this);
    this.applyMarker();
    this.applyAuras(dt);

    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (!this.chunks.isActive(e)) continue;   // fuera de los 11 × 11 cuadros: congelado
      e.update(dt, this);
      if (!e.attached && !e.parent && !e.def.boss) this.map.collideEnemy(e);
    }

    // Rejilla espacial con los enemigos vivos
    this.grid.clear();
    for (const e of this.enemies) if (e.alive) this.grid.insert(e);

    this.separateEnemies();
    this.projectiles.update(dt, this);
    this.missiles.update(dt, this);
    this.playerContacts();
    this.droneContacts();
    this.hazards.update(dt, this);
    this.mines.update(dt, this);
    this.scanner.update(dt, this);
    this.map.update(dt, this);
    for (const a of this.allies) a.update(dt, this);
    this.asil.update(dt, this);
    p.cargoMult = 1 - 0.03 * Math.min(10, this.inventory.hielo || 0);   // cada cubo de hielo ralentiza un 3 % (máx. 10)
    this.allyContacts();
    this.updateRadarBlips(dt);
    if (this.mission) this.mission.update(dt);
    this.allies = this.allies.filter((a) => a.alive);

    // Limpieza: muertos. Los lejanos los guarda G.Chunks (memoria de enemigos simples) o los congela (de misión).
    this.enemies = this.enemies.filter((e) => e.alive);
    this.updateCosmetics(dt);
  }

  // Partículas, avisos, destello de daño y cámara (también con la acción congelada).
  updateCosmetics(dt) {
    const p = this.player, input = this.input;
    this.particles.update(dt);
    if (this.hurtFlash > 0) this.hurtFlash = Math.max(0, this.hurtFlash - dt * 2.5);
    for (const t of this.toasts) t.t -= dt;
    this.toasts = this.toasts.filter((t) => t.t > 0);
    if (p.alive && this.state === 'playing') this.camera.update(dt, p.x, p.y, input.mouse.worldX, input.mouse.worldY);
    else this.camera.update(dt, p.x, p.y);
  }

  // Parásitos adheridos: daño continuo y ralentización (−15 % por parásito).
  updateParasites(dt) {
    const p = this.player;
    let n = 0, dps = 0, slow = 0, minMult = 1;
    for (const e of this.enemies) {
      if (!e.alive || !e.attached) continue;
      const A = e.def.attach;
      n++; dps += A.dps * e.dmgScale; slow += A.slow; minMult = Math.min(minMult, A.minMult);
    }
    p.parasites = n;
    p.parasiteMult = n ? Math.max(minMult, 1 - slow) : 1;
    if (n && p.alive) p.takeDamage(dps * dt, this, false, true);
  }

  // Marcador activo -> los Strains cercanos al jugador ganan velocidad y giro.
  applyMarker() {
    this.marked = false;
    for (const e of this.enemies) {
      if (!e.alive || !e.markOn) continue;
      const M = e.def.marker;
      this.marked = true;
      this.markStrainRadius = M.strainRadius; this.markSpeedBonus = M.speedBonus; this.markTurnBonus = M.turnBonus;
      break;
    }
  }

  // Égida (escudo a aliados cercanos) y Médula (curación).
  applyAuras(dt) {
    for (const e of this.enemies) { e.protectedBy = null; e.links = null; }
    for (const s of this.enemies) {
      if (!s.alive) continue;
      const ab = s.def.ability;
      if (ab !== 'shieldAura' && ab !== 'healAura') continue;
      const A = s.def.aura;
      s.links = [];
      for (const o of this.enemies) {
        if (o === s || !o.alive || G.vec.dist(s.x, s.y, o.x, o.y) > A.radius) continue;
        if (ab === 'shieldAura') {
          if (!o.protectedBy) { o.protectedBy = s; s.links.push(o); }
        } else if (o.hp < o.maxHp) {
          o.hp = Math.min(o.maxHp, o.hp + A.hps * dt);
          s.links.push(o);
        }
      }
    }
  }


  // Evita que los enemigos se amontonen unos encima de otros.
  separateEnemies() {
    const near = this._near, list = this.enemies;
    this._sepPhase = ((this._sepPhase || 0) + 1) & 1;   // cada paso se procesa la mitad de los enemigos (con el doble de empuje)
    for (let i = this._sepPhase; i < list.length; i += 2) {
      const e = list[i];
      if (!e.alive || e.attached || e.parent || e.ghost) continue;
      this.grid.query(e.x, e.y, e.radius * 2 + 40, near);
      for (const n of near) {
        if (n === e || !n.alive || n.attached || n.parent || n.ghost || n.owner === e || e.owner === n) continue;
        const dx = e.x - n.x, dy = e.y - n.y;
        const min = e.radius + n.radius + 2;
        const d2 = dx * dx + dy * dy;
        if (d2 < min * min && d2 > 0.0001) {
          const d = Math.sqrt(d2), push = (min - d) * 0.5;
          e.x += (dx / d) * push;
          e.y += (dy / d) * push;
        }
      }
    }
  }

  // Choques de enemigos con el jugador.
  playerContacts() {
    const p = this.player, near = this._near;
    if (!p.alive) return;
    if (p.ramT > 0) return G.Abilities.ramContacts(p, this);   // modo bala: arrolla en vez de chocar
    this.grid.query(p.x, p.y, p.radius + 40, near);
    for (const e of near) {
      if (!e.alive || !p.alive || e.attached || e.def.noContact) continue;
      const dx = e.x - p.x, dy = e.y - p.y;
      const min = e.radius + p.hitRadius;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 1, nx = dx / d, ny = dy / d;

      // Parásito: se adhiere al casco
      if (e.def.attach) {
        if (e.detachCd <= 0 && p.shieldQT <= 0) {
          e.attached = true;
          e.offX = nx * (p.hitRadius + 3); e.offY = ny * (p.hitRadius + 3);
          this.toast(`¡Parásito adherido! (boost, salto o escudo [${G.Keys.label(G.Keys.code('shield'))}] para soltarlo)`, e.def.color);
        }
        continue;
      }

      const dmg = e.def.contactDmg * e.dmgScale;
      p.takeDamage(dmg, this, true);
      if (e.def.dieOnContact && !e.noSuicide) {
        e.die(this, false);
        p.vx -= nx * 120; p.vy -= ny * 120;
      } else {
        e.x = p.x + nx * min; e.y = p.y + ny * min;
        e.vx += nx * 220; e.vy += ny * 220;
        p.vx -= nx * 180; p.vy -= ny * 180;
      }
    }
  }

  // Enemigos que embisten a un aliado de misión: los kamikazes explotan contra él; el resto rebota.
  allyContacts() {
    const near = this._near;
    for (const a of this.allies) {
      if (!a.alive) continue;
      this.grid.query(a.x, a.y, a.radius + 40, near);
      for (const e of near) {
        if (!e.alive || e.attached || e.def.noContact || !e.def.contactDmg) continue;
        const dx = e.x - a.x, dy = e.y - a.y, min = e.radius + a.radius, d2 = dx * dx + dy * dy;
        if (d2 >= min * min) continue;
        a.takeDamage(e.def.contactDmg * e.dmgScale, this);
        if (e.def.dieOnContact) e.die(this, false);
        else {
          const d = Math.sqrt(d2) || 1;
          e.x = a.x + (dx / d) * min; e.y = a.y + (dy / d) * min;
          e.vx += (dx / d) * 220; e.vy += (dy / d) * 220;
        }
        if (!a.alive) break;
      }
    }
  }

  // Kamikazes que chocan con un vant: explotan contra él (el vant hace de escudo).
  droneContacts() {
    const dr = this.player.drones, near = this._near;
    if (!dr || !this.player.alive) return;
    for (const d of dr.list) {
      if (!d.alive) continue;
      this.grid.query(d.x, d.y, d.radius + 40, near);
      for (const e of near) {
        if (!e.alive || !e.def.dieOnContact || e.attached) continue;
        if (G.vec.dist(d.x, d.y, e.x, e.y) < d.radius + e.radius) {
          dr.damage(d, e.def.contactDmg * e.dmgScale, this);
          e.die(this, true);
          if (!d.alive) break;
        }
      }
    }
  }

  drawWorld(ctx, alpha) {
    this.map.draw(ctx, this.camera, this.time);
    this.hazards.draw(ctx, this);
    this.mines.draw(ctx, this);
    this.scanner.draw(ctx);
    this.drawObjectiveMarker(ctx);
    for (const a of this.allies) a.draw(ctx, alpha, this.time);
    for (const e of this.enemies) if (e.alive) e.drawAbility(ctx, this);
    for (const e of this.enemies) e.draw(ctx, alpha, this);
    this.player.draw(ctx, alpha);
    this.missiles.draw(ctx, alpha);
    this.projectiles.draw(ctx, alpha);
    this.particles.draw(ctx);
  }

  // Anillo pulsante sobre la posición del objetivo.
  drawObjectiveMarker(ctx) {
    const o = this.objective;
    if (!o) return;
    if (o.zones) {   // zonas adicionales (p. ej. el círculo de la caja negra mientras el objetivo principal es otro)
      ctx.save();
      ctx.strokeStyle = 'rgba(255,226,74,0.35)'; ctx.lineWidth = 2; ctx.setLineDash([18, 14]); ctx.lineDashOffset = -this.time * 20;
      for (const z of o.zones) { ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2); ctx.stroke(); }
      ctx.restore();
    }
    if (o.x == null) return;
    const k = (this.time * 0.8) % 1;
    ctx.save();
    if (o.zone) {
      // Zona de la misión (defensa, permanecer en un área)
      ctx.strokeStyle = 'rgba(255,226,74,0.35)';
      ctx.lineWidth = 2;
      ctx.setLineDash([18, 14]);
      ctx.lineDashOffset = -this.time * 20;
      ctx.beginPath(); ctx.arc(o.x, o.y, o.zone, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.strokeStyle = `rgba(255,226,74,${0.6 * (1 - k)})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(o.x, o.y, 40 + k * 60, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
};

;

// ---- js/app.js ----
// Aplicación: máquina de estados de pantallas  menu -> hangar -> mission -> result -> hangar.
// Guarda el progreso (G.Progress) y una única partida (G.Game) que se reinicia en cada salida.
G.App = class {
  // storage: localStorage (o null si no se puede guardar). canvas: opcional, para cambiar el cursor.
  constructor(input, camera, storage, canvas = null) {
    this.input = input;
    this.camera = camera;
    this.canvas = canvas;
    this.persistent = !!storage;
    const st = storage || G.Save.memoryStorage();
    this.hasSave = G.Save.exists(st);
    this.progress = new G.Progress(st);
    this.game = new G.Game(input, camera);

    this.tab = 'missions';
    G.Audio.setVolume(this.progress.options.volume);   // volumen guardado
    G.Keys.load(this.progress.options.keys);           // controles guardados
    this.sel = { mission: 'sim', ship: this.progress.data.currentShip, upgradeShip: null, codex: G.data.enemyOrder[0] };
    this.scroll = { missions: 0, ships: 0, codex: 0 };
    this.confirm = null;       // confirmación de dos pasos { id, t }
    this.rebind = null;        // acción cuya tecla se está reasignando (pestaña CONTROLES)
    this.notice = null;        // aviso breve en los menús { text, color, t }
    this.result = null;        // resumen de la última salida
    this.carry = null;         // lo conseguido en intentos anteriores de la salida actual (reintentos)
    this.missionId = null;
    this.previews = new Map(); // naves de muestra para el hangar
    this.time = 0;
    this.setScreen('menu');
    if (!this.persistent) this.notify('Este navegador no permite guardar: la partida se perderá al cerrar.', '#ff8a6a', 6);
  }

  setScreen(s) {
    this.screen = s;
    this.confirm = null;
    if (this.canvas) this.canvas.style.cursor = s === 'mission' ? 'crosshair' : 'default';
    if (s !== 'mission') { const c = this.camera; c.trauma = 0; c.shakeX = c.shakeY = 0; }
  }

  setTab(id) { this.tab = id; this.confirm = null; this.input.capture = null; this.rebind = null; }

  notify(text, color = '#e8f0ff', t = 3) { this.notice = { text, color, t }; }

  newGame() {
    this.progress.newGame();
    this.hasSave = true;
    this.sel.mission = 'sim';
    this.sel.ship = this.progress.data.currentShip;
    this.sel.upgradeShip = null;
    this.tab = 'missions';
    this.setScreen('hangar');
  }

  continueGame() { this.setScreen('hangar'); }

  // Nave de muestra (stats con mejoras y dibujo) para el hangar.
  previewShip(id, upgrades) {
    const load = this.progress.droneLoadout();
    const key = id + JSON.stringify(upgrades || {}) + JSON.stringify(load);
    let s = this.previews.get(key);
    if (!s) { s = new G.PlayerShip(id, 0, 0, upgrades, load); this.previews.set(key, s); }
    return s;
  }

  // ---------- Salidas ----------
  // El simulador siempre; una misión de la campaña cuando tenga definición jugable y no esté bloqueada.
  canLaunch(id) {
    if (id === 'sim') return true;
    return !!G.data.missionDefs[id] && this.progress.missionState(id) !== 'locked';
  }

  startSortie(id, opts = {}) {
    const dev = !!(opts.dev && G.dev && (G.data.missionDefs[id] || {}).devLaunch);   // desarrollador: aunque esté bloqueada
    if (!dev && !this.canLaunch(id)) return false;
    const pr = this.progress, g = this.game, opt = pr.options;
    const m = G.data.missionById(id), def = id === 'sim' ? G.data.simulator : G.data.missionDefs[id];
    g.shipId = pr.data.currentShip;
    // Mejor nave de la flota del jugador (la copian los legionarios espejo): la más avanzada según el orden de la tienda.
    g.mirrorShip = pr.data.ships.reduce((best, id) => (G.data.ships[id].price > G.data.ships[best].price ? id : best), 'vigia');
    g.mirrorUpgrades = pr.upgradesOf(g.mirrorShip);
    g.upgrades = pr.upgradesOf(g.shipId);
    g.droneLoadout = pr.droneLoadout();
    g.mirrorDrones = null;
    g.legionDev = dev;
    g.legionWave = 0;
    g.ownedDrones = {};   // tipo -> cantidad (para las variaciones de los legionarios)
    for (const t of G.data.droneOrder) if (pr.droneOwned(t)) g.ownedDrones[t] = pr.droneCount(t);
    g.ownedTokens = (pr.data.tokens || []).slice();   // fichas ya conseguidas (no vuelven a aparecer)
    g.level = id === 'sim' || m.level === 'progress' ? pr.simLevel() : m.level;   // las secundarias escalan con el progreso
    g.progressLevel = pr.simLevel();
    g.planPool = pr.planPool(g.level);
    g.asilUnlocked = !!pr.data.flags.asil;   // la invocación (C) se desbloquea con la misión D3
    g.mapId = def.map || 'sandbox';
    g.waveSetId = def.waveSet || null;   // las misiones arrancan sus oleadas desde el guion
    g.missionDef = def;
    g.retryFrom = null;
    g.sortie = { secondaryDone: {}, firstTime: !pr.isDone(id) };   // firstTime: botín que solo sale la primera vez (nivel 3)
    g.enemyDmgMult = (G.data.difficulty[opt.difficulty] || G.data.difficulty.normal).enemyDmg;
    g.showHint = opt.showHint;
    g.reset();
    this.missionId = id;
    this.carry = null;
    this.setScreen('mission');
    return true;
  }

  // Lo conseguido en el intento actual.
  collect() {
    const g = this.game;
    return { credits: g.credits, research: g.research, plans: Object.assign({}, g.plans), kills: g.kills, time: g.time,
      inventory: Object.assign({}, g.inventory), killsByType: Object.assign({}, g.killsByType), tokenIds: g.tokenIds.slice() };
  }

  static mergeSortie(a, b) {
    if (!a) return b;
    const sum = (x, y) => { const o = Object.assign({}, x); for (const k in y) o[k] = (o[k] || 0) + y[k]; return o; };
    return { credits: a.credits + b.credits, research: (a.research || 0) + (b.research || 0), kills: a.kills + b.kills, time: a.time + b.time,
      plans: sum(a.plans || {}, b.plans || {}), inventory: sum(a.inventory, b.inventory), killsByType: sum(a.killsByType, b.killsByType),
      tokenIds: (a.tokenIds || []).concat(b.tokenIds || []) };
  }

  // Termina la salida: pasa lo conseguido al guardado y muestra los resultados.
  // reason: victory | defeat (misión fallida) | dead (nave destruida) | abandon (desde la pausa)
  // Las bajas y los objetos recogidos se cobran siempre, también al fallar o abandonar; la recompensa
  // de la misión, solo al ganarla (la pasa finishVictory en `reward`).
  endSortie(reason, reward = null) {
    const g = this.game, s = G.App.mergeSortie(this.carry, this.collect());
    this.carry = null;
    this.progress.data.options.showHint = g.showHint; // H durante la partida
    // La prueba de desarrollador no cambia el guardado.
    const banked = g.legionDev ? { credits: 0, research: 0, kills: s.kills, plans: [], newCodex: [] } : this.progress.bankSortie(s);
    const secDefs = (g.missionDef && g.missionDef.secondary) || [];
    this.result = Object.assign({
      reason, missionId: this.missionId, time: s.time, reward,
      failText: reason === 'defeat' ? g.endReason : '',
      secondary: secDefs.map((d) => ({ text: d.text, done: !!g.sortie.secondaryDone[d.id] })),
    }, banked);
    if (this.missionId === 'sv') {   // Supervivencia: récord local de tiempo aguantado
      const wave = Math.max(0, g.spawner.number - 1);
      this.result.record = { key: 'survival', time: s.time, wave, best: this.progress.recordSurvival(s.time, wave) };
    }
    if (this.missionId === 's6' && !g.legionDev) {
      const wave = Math.max(0, g.legionWave - 1);
      this.result.record = { key: 'legion', time: s.time, wave, best: this.progress.recordSurvival(s.time, wave, 'legion') };
    }
    this.hasSave = true;
    this.setScreen('result');
  }

  // Sale de la pantalla de resultados: tras el final del juego (misión 17), los créditos.
  leaveResult() {
    const r = this.result;
    if (r && r.reason === 'victory' && r.missionId === 'm17') { this.creditsT = 0; this.setScreen('credits'); }
    else this.setScreen('hangar');
  }

  // Misión ganada: recompensas (la primera vez) y desbloqueos.
  finishVictory() {
    const r = this.missionId === 'sim' ? null : this.progress.completeMission(this.missionId);
    this.endSortie('victory', r);
  }

  // ---------- Bucle ----------
  update(dt) {
    this.time += dt;
    if (this.notice && (this.notice.t -= dt) <= 0) this.notice = null;
    if (this.confirm && (this.confirm.t -= dt) <= 0) this.confirm = null;
    if (this.screen === 'mission') { this.updateMission(dt); return; }

    this.camera.snapTo(this.time * 30, this.time * 9); // el fondo estrellado se desplaza despacio
    const scr = G.Screens[this.screen];
    if (scr.update) scr.update(this, dt);
    if (G.Screens[this.screen] === scr) G.UI.click(scr.layout(this, this.ui()), this.input);
  }

  updateMission(dt) {
    const g = this.game, input = this.input;
    if (g.state === 'won' && g.deadT > 1.2 && (input.pressed('Enter') || input.pressed('Escape') || g.deadT > 8)) {
      this.finishVictory();
      return;
    }
    if ((g.state === 'dead' || g.state === 'failed') && g.deadT > 1) {
      if (input.pressed('Escape')) { this.endSortie(g.state === 'dead' ? 'dead' : 'defeat'); return; }
      // Enter: Game.update reintenta desde el último punto de control; antes se guarda lo conseguido en este intento.
      if (input.pressed('Enter')) this.carry = G.App.mergeSortie(this.carry, this.collect());
    }
    if (g.state === 'paused' && G.UI.click(G.Screens.pause.layout(this, this.ui()), input)) return;
    g.update(dt);
  }

  // Vista de la interfaz (G.UI.view): misma cámara, en coordenadas escaladas para pantallas grandes.
  ui() { return G.UI.view(this.camera); }

  // Encima del mundo y del HUD durante la partida (ctx ya escalado con G.UI.scale).
  drawMissionOverlay(ctx) {
    if (this.game.state === 'paused') G.UI.draw(ctx, G.Screens.pause.layout(this, this.ui()), this.input);
  }

  // Pantallas de menú (el fondo estrellado ya está dibujado; ctx ya escalado con G.UI.scale).
  drawMenu(ctx) {
    const cam = this.ui();
    G.UI.draw(ctx, G.Screens[this.screen].layout(this, cam), this.input);
    const n = this.notice;
    if (!n) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, n.t * 2);
    ctx.font = G.UI.font(14, true);
    const w = ctx.measureText(n.text).width + 30, y = cam.viewH - 78;
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(cam.viewW / 2 - w / 2, y, w, 30);
    G.UI.text(ctx, n.text, cam.viewW / 2, y + 15, { size: 14, bold: true, color: n.color, align: 'center', baseline: 'middle' });
    ctx.restore();
  }
};

;

// ---- js/main.js ----
// Punto de entrada: crea el canvas, la entrada, la cámara y la aplicación (menús + partida), y arranca el bucle.
(function () {
  const canvas = document.getElementById('game');
  canvas.tabIndex = 0;
  const ctx = canvas.getContext('2d');

  const input = new G.Input(canvas);
  for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => G.Audio.resume());   // WebAudio exige un gesto previo
  const camera = new G.Camera();
  const starfield = new G.Starfield();

  // --- Redimensionado con soporte de pantallas HiDPI ---
  let dpr = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth, h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    camera.resize(w, h);
  }
  window.addEventListener('resize', resize);
  resize();

  const app = new G.App(input, camera, G.Save.browserStorage(), canvas);
  G.app = app;
  G.Touch.init(input, canvas, app);
  G.game = app.game;

  // Móvil en vertical: el juego es apaisado. Se pide girar el dispositivo y la partida se pausa. Solo en móviles: en un PC una ventana
  // estrecha no se puede "girar".
  const portrait = () => G.Touch.mobile && camera.viewH > camera.viewW && camera.viewW < 700;

  function update(dt) {
    if (portrait() && app.screen === 'mission' && app.game.state === 'playing') app.game.state = 'paused';
    G.Touch.update(dt, app);
    app.update(dt);
  }

  function render(alpha) {
    const game = app.game;
    camera.interpolate(alpha);

    // Todo se dibuja en px CSS; el dpr se aplica aquí una vez.
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    starfield.draw(ctx, camera, loop.time + alpha * loop.step);

    const ui = app.ui(), s = G.UI.scale;   // interfaz escalada en pantallas grandes
    if (app.screen !== 'mission') {
      ctx.setTransform(dpr * s, 0, 0, dpr * s, 0, 0);
      app.drawMenu(ctx);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawRotate();
      return;
    }

    // Mundo
    ctx.save();
    camera.apply(ctx);
    game.drawWorld(ctx, game.state === 'paused' ? 1 : alpha);
    ctx.restore();
    G.Dark.draw(ctx, game, camera);   // visión limitada del Espacio Oscuro (solo si game.dark)

    // Pantalla
    // HUD más pequeño en pantallas bajas; en táctil se reduce menos (el HUD táctil tiene menos cosas y el texto debe leerse).
    const hk = s > 1 ? 1 : G.Touch.active ? Math.max(0.75, Math.min(1, camera.viewH / 440)) : Math.max(0.55, Math.min(1, camera.viewH / 600));
    G.HUD.k = s * hk;   // px CSS por unidad del HUD (lo usa G.Touch para colocar lo suyo)
    let hud = ui;
    if (hk < 1) {
      hud = Object.create(camera);
      hud.viewW = camera.viewW / hk; hud.viewH = camera.viewH / hk;
      hud.worldToScreen = (x, y) => { const p = camera.worldToScreen(x, y); return { x: p.x / hk, y: p.y / hk }; };
    }
    ctx.setTransform(dpr * s * hk, 0, 0, dpr * s * hk, 0, 0);
    G.HUD.draw(ctx, game, hud);
    ctx.setTransform(dpr * s, 0, 0, dpr * s, 0, 0);
    app.drawMissionOverlay(ctx);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    G.Touch.draw(ctx, app, camera);
    drawRotate();
  }

  function drawRotate() {
    if (!portrait()) return;
    const W = camera.viewW, H = camera.viewH;
    ctx.fillStyle = 'rgba(2,6,14,0.92)';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(W / 2, H / 2 - 40);
    ctx.rotate(Math.sin(loop.time * 2) * 0.5 - 0.5);   // teléfono que gira
    ctx.strokeStyle = '#6fe6ff'; ctx.lineWidth = 3;
    ctx.strokeRect(-22, -38, 44, 76);
    ctx.fillStyle = '#6fe6ff'; ctx.fillRect(-6, 30, 12, 3);
    ctx.restore();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e8f0ff'; ctx.font = 'bold 18px Consolas, monospace';
    ctx.fillText('Gira el dispositivo', W / 2, H / 2 + 50);
    ctx.fillStyle = '#9fb3d9'; ctx.font = '13px Consolas, monospace';
    ctx.fillText('Escape from Darkspace se juega en horizontal', W / 2, H / 2 + 76);
  }

  const loop = new G.Loop(update, render, () => input.endStep());
  G.loop = loop;
  loop.start();
})();

;
