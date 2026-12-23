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
