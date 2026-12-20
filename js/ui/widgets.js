// Widgets de los menús, dibujados en el canvas.
// Cada pantalla (G.Screens) devuelve con layout() una lista de widgets; la misma lista sirve
// para atender los clics (en la lógica) y para dibujar (en el render), así nunca se desincronizan.
// Widget: { x, y, w, h, label, onClick, enabled, selected, color, textColor, align, size, draw(ctx, w, hover) }
//   Sin onClick es solo decorativo (paneles, textos). Con draw propio, se dibuja él mismo.
G.UI = {
  FONT: 'Consolas, monospace',

  font(size, bold) { return `${bold ? 'bold ' : ''}${size}px ${this.FONT}`; },

  inside(w, mx, my) { return mx >= w.x && mx <= w.x + w.w && my >= w.y && my <= w.y + w.h; },

  // Atiende un clic izquierdo. Devuelve true si algún widget lo recibió.
  click(widgets, input) {
    if (!input.mousePressed(0)) return false;
    const mx = input.mouse.x, my = input.mouse.y;
    for (let i = widgets.length - 1; i >= 0; i--) {
      const w = widgets[i];
      if (w.onClick && w.enabled !== false && this.inside(w, mx, my)) { if (w.label) G.Audio.play('ui', 0.05); w.onClick(); return true; }
    }
    return false;
  },

  draw(ctx, widgets, input) {
    const mx = input.mouse.x, my = input.mouse.y;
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
    ctx.font = this.font(w.size || 14, true);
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
