// Radio (DISENO.md 7): cuadro abajo al centro con retrato de texto y efecto de máquina de escribir.
// Nunca pausa el juego. Las líneas de una escena (play(..., { scene: true })) solo añaden bandas de cine.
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
  halcon:  { name: 'Módulo Kinsa',     color: '#9fffb0', face: ['  ▄██▄  ', ' ▐████▌ ', '▐██▀▀██▌', ' ▐████▌ ', '  ▀██▀  '] },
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
