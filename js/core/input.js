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
