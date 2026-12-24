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
