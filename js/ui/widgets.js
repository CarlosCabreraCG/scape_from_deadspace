// Widgets de los menús, dibujados en el canvas.
// Cada pantalla (G.Screens) devuelve con layout() una lista de widgets; la misma lista sirve
// para atender los clics (en la lógica) y para dibujar (en el render), así nunca se desincronizan.
// Widget: { x, y, w, h, label, onClick, enabled, selected, color, textColor, align, size, draw(ctx, w, hover) }
//   icon: id de G.Icons a la izquierda del texto · primary: acción principal de la pantalla (relleno de su color)
//   text + cost: lo que se ve en vez de `label` (p. ej. 'MEJORAR' y su precio con iconos); `label` sigue identificando el botón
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

  // ---- Colores y formas ----
  C: { text: '#e8f0ff', soft: '#d8e2f5', dim: '#9fb3d9', off: '#566078', cyan: '#6fe6ff', gold: '#ffd36b', violet: '#c99bff', green: '#5dff8a', orange: '#ffae4a', red: '#ff6a6a', pink: '#ff9ad5' },
  _rgba: new Map(),
  // '#rrggbb' + opacidad -> 'rgba(...)', en caché (se pide en cada fotograma).
  alpha(hex, a) {
    const key = hex + a;
    let v = this._rgba.get(key);
    if (!v) {
      const n = parseInt(hex.slice(1), 16);
      v = `rgba(${n >> 16 & 255},${n >> 8 & 255},${n & 255},${a})`;
      this._rgba.set(key, v);
    }
    return v;
  },
  // Trazado de un rectángulo con dos esquinas cortadas (arriba-izquierda y abajo-derecha): la forma de botones y paneles.
  cut(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y); ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + h - r); ctx.lineTo(x + w - r, y + h);
    ctx.lineTo(x, y + h); ctx.lineTo(x, y + r); ctx.closePath();
  },
  box(ctx, x, y, w, h, r, fill, stroke, lw = 1) {
    this.cut(ctx, x + 0.5, y + 0.5, w - 1, h - 1, r);
    ctx.fillStyle = fill; ctx.fill();
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); }
  },

  // Estados: reposo (oscuro, borde tenue) · encima (borde y tinte de su color) · seleccionado (más relleno y subrayado) · desactivado (apagado).
  button(ctx, w, hover) {
    const on = w.enabled !== false, col = w.color || '#6fe6ff', r = Math.min(9, w.h * 0.24), C = this.C;
    ctx.save();
    const fill = !on ? 'rgba(8,16,32,0.55)' : w.selected ? this.alpha(col, 0.24) : w.primary ? this.alpha(col, hover ? 0.42 : 0.24) : hover ? this.alpha(col, 0.16) : 'rgba(8,16,32,0.86)';
    this.box(ctx, w.x, w.y, w.w, w.h, r, fill, !on ? 'rgba(255,255,255,0.09)' : w.selected || hover || w.primary ? col : this.alpha(col, 0.34), on && (w.selected || (hover && w.primary)) ? 2 : 1);
    if (on && !w.selected) {   // marca lateral: distingue un botón de un panel
      ctx.fillStyle = hover || w.primary ? col : this.alpha(col, 0.55);
      ctx.fillRect(w.x + 1, w.y + r + 2, hover ? 4 : 2, w.h - r - 5);
    }
    if (w.selected) { ctx.fillStyle = col; ctx.fillRect(w.x + 1, w.y + w.h - 3, w.w - r - 2, 2); }

    const text = w.text || w.label, tc = !on ? C.off : w.textColor || (w.selected ? col : C.text), cy = w.y + w.h / 2;
    const left = w.align === 'left', cost = w.cost;
    let ic = w.icon ? Math.min(20, Math.round(w.h * 0.5)) : 0, cs = Math.min(13, w.size || 14);
    if (cost && ic && this.costWidth(ctx, cost, cs) > w.w - 28 - ic) ic = 0;   // botón estrecho: antes el precio que el icono
    while (cost && cs > 8 && this.costWidth(ctx, cost, cs) > w.w - 20) cs--;
    const gap = ic ? 8 : 0, room = w.w - 20 - ic - gap;
    let size = w.size || 14;
    const measure = () => { ctx.font = this.font(size, true); return ctx.measureText(text).width; };
    let tw = measure(), cw = cost ? this.costWidth(ctx, cost, cs) : 0;
    const stacked = cost && tw + 14 + cw > room && w.h >= 32;   // precio debajo del texto si no caben en línea
    const avail = cost && !stacked ? room - cw - 14 : room;
    if (stacked) size = Math.min(size, 12);
    tw = measure();
    while (size > 8 && tw > avail) { size--; tw = measure(); }   // que quepa
    const total = ic + gap + (cost ? (stacked ? Math.max(tw, cw) : tw + 14 + cw) : tw);
    let x = left ? w.x + 13 : w.x + w.w / 2 - total / 2;
    if (ic) {
      if (!on) ctx.globalAlpha = 0.6;
      G.Icons.draw(ctx, w.icon, x + ic / 2, cy, ic, !on ? C.off : w.textColor || col);
      ctx.globalAlpha = 1;
      x += ic + gap;
    }
    const ty = stacked ? cy - 8 : cy;
    this.text(ctx, text, stacked && !left ? x + (Math.max(tw, cw) - tw) / 2 : x, ty + 1, { size, bold: true, color: tc, baseline: 'middle' });
    if (cost) this.cost(ctx, cost, stacked ? (left ? x : x + (Math.max(tw, cw) - cw) / 2) : x + tw + 14, stacked ? cy + 9 : cy, cs, !on);
    ctx.restore();
  },

  // Precio con iconos: créditos y/o PI. (x, y) = extremo izquierdo, centrado en vertical. Devuelve su ancho.
  costParts(c) {
    const out = [];
    if (c.credits) out.push(['credits', String(c.credits), this.C.gold]);
    if (c.research) out.push(['research', String(c.research), this.C.violet]);
    if (!out.length) out.push(['state:done', 'gratis', this.C.green]);
    return out;
  },
  costWidth(ctx, c, size) {
    ctx.font = this.font(size, true);
    let w = -8;
    for (const p of this.costParts(c)) w += size + 11 + ctx.measureText(p[1]).width;
    return w;
  },
  cost(ctx, c, x, y, size, off) {
    const x0 = x;
    for (const [icon, t, col] of this.costParts(c)) {
      const k = off ? this.C.off : col;
      G.Icons.draw(ctx, icon, x + size / 2, y, size + 1, k);
      x += size + 3;
      this.text(ctx, t, x, y + 1, { size, bold: true, color: k, baseline: 'middle' });
      x += ctx.measureText(t).width + 8;
    }
    return x - 8 - x0;
  },

  // Panel: fondo oscuro, esquinas cortadas y refuerzos en dos esquinas. o: { title, icon, color } = cabecera pequeña.
  panel(ctx, x, y, w, h, border = 'rgba(110,230,255,0.3)', o) {
    const r = Math.min(12, h * 0.2);
    this.box(ctx, x, y, w, h, r, 'rgba(4,10,22,0.86)', border);
    const k = Math.min(18, h * 0.3);
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x + w - k, y + 1); ctx.lineTo(x + w - 1, y + 1); ctx.lineTo(x + w - 1, y + k);
    ctx.moveTo(x + 1, y + h - k); ctx.lineTo(x + 1, y + h - 1); ctx.lineTo(x + k, y + h - 1);
    ctx.stroke();
    if (o && o.title) this.heading(ctx, o.title, x + 14, y + 17, w - 28, o);
  },
  // Rótulo de sección: icono, texto y una línea hasta el final. y = centro.
  heading(ctx, t, x, y, w, o = {}) {
    const col = o.color || this.C.dim, size = o.size || 11;
    if (o.icon) { G.Icons.draw(ctx, o.icon, x + 7, y, 14, col); x += 20; w -= 20; }
    this.text(ctx, t, x, y + 1, { size, bold: true, color: col, baseline: 'middle' });
    const tw = ctx.measureText(t).width + 10;
    ctx.fillStyle = 'rgba(110,230,255,0.16)';
    if (w > tw) ctx.fillRect(x + tw, y, w - tw, 1);
  },

  // Etiqueta con icono: devuelve su ancho. o: { size, color, bg, h, textColor }
  chip(ctx, x, y, icon, t, o = {}) {
    const size = o.size || 12, h = o.h || size + 10, col = o.color || this.C.cyan, i = icon ? size + 3 : 0;
    ctx.font = this.font(size, o.bold);
    const w = Math.ceil(ctx.measureText(t).width) + 16 + (i ? i + 5 : 0);
    if (!o.dry) {
      this.box(ctx, x, y, w, h, 5, this.alpha(col, 0.1), this.alpha(col, 0.35));
      if (i) G.Icons.draw(ctx, icon, x + 8 + i / 2, y + h / 2, i, col);
      this.text(ctx, t, x + 8 + (i ? i + 5 : 0), y + h / 2 + 1, { size, bold: o.bold, color: o.textColor || this.C.soft, baseline: 'middle' });
    }
    return w;
  },
  // Fila de etiquetas [icono, texto, color] que salta de línea al llegar a maxW. Devuelve la y siguiente.
  chips(ctx, list, x, y, maxW, o = {}) {
    const h = o.h || (o.size || 12) + 10, gap = o.gap || 6;
    let cx = x;
    for (const [icon, t, color] of list) {
      const w = this.chip(ctx, 0, 0, icon, t, Object.assign({}, o, { h, dry: true }));
      if (cx > x && cx + w > x + maxW) { cx = x; y += h + gap; }
      this.chip(ctx, cx, y, icon, t, Object.assign({}, o, { h, color: color || o.color }));
      cx += w + gap;
    }
    return list.length ? y + h + gap : y;
  },

  // Estadística con barra. S: { icon, label, value, frac, ref (0..1, marca de la nave equipada), delta, color }. (x, y) = arriba a la izquierda.
  statBar(ctx, x, y, w, S, o = {}) {
    const h = o.h || 22, cy = y + h / 2, size = o.size || 12, lw = o.labelW || 108, vw = o.valueW || 96, col = S.color || this.C.cyan;
    G.Icons.draw(ctx, S.icon, x + 8, cy, 16, col);
    this.text(ctx, S.label, x + 23, cy + 1, { size, color: this.C.dim, baseline: 'middle', maxW: lw - 25 });
    const bx = x + lw, bw = Math.max(20, w - lw - vw), bh = 7, f = G.util.clamp(S.frac, 0, 1);
    ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(bx, cy - bh / 2, bw, bh);
    ctx.fillStyle = this.alpha(col, 0.85); ctx.fillRect(bx, cy - bh / 2, bw * f, bh);
    if (S.ref !== undefined) {   // tramo ganado o perdido respecto a la referencia, y su marca
      const r = G.util.clamp(S.ref, 0, 1);
      if (r !== f) { ctx.fillStyle = f > r ? this.C.green : 'rgba(255,106,106,0.45)'; ctx.fillRect(bx + bw * Math.min(r, f), cy - bh / 2, bw * Math.abs(f - r), bh); }
      ctx.fillStyle = '#ffffff'; ctx.fillRect(bx + bw * r - 1, cy - bh / 2 - 2, 2, bh + 4);
    }
    this.text(ctx, String(S.value), bx + bw + 8, cy + 1, { size, bold: true, color: this.C.text, baseline: 'middle', maxW: vw - 8 - (S.delta ? 34 : 0) });
    if (S.delta) this.text(ctx, S.delta, x + w, cy + 1, { size: size - 1, bold: true, color: S.delta[0] === '+' ? this.C.green : this.C.orange, align: 'right', baseline: 'middle' });
  },

  // Texto en una línea. o: { size, bold, color, align, baseline, maxW (encoge hasta `min` y, si aún no cabe, recorta con …) }
  text(ctx, s, x, y, o = {}) {
    let size = o.size || 13;
    ctx.font = this.font(size, o.bold);
    if (o.maxW) {
      const min = o.min || 9;
      let w = ctx.measureText(s).width;
      while (w > o.maxW && size > min) { ctx.font = this.font(--size, o.bold); w = ctx.measureText(s).width; }
      if (w > o.maxW) s = s.slice(0, Math.max(1, Math.floor(s.length * o.maxW / w) - 1)) + '…';
    }
    ctx.fillStyle = o.color || '#d8e2f5';
    ctx.textAlign = o.align || 'left';
    ctx.textBaseline = o.baseline || 'top';
    ctx.fillText(s, x, y);
  },

  // Texto con saltos de línea automáticos. Devuelve la y siguiente. o.maxH: encoge la letra hasta caber en ese alto (mínimo o.min, 9).
  paragraph(ctx, s, x, y, maxW, o = {}) {
    let size = o.size || 13, lh = o.lineHeight || Math.round(size * 1.45), lines;
    for (;;) {
      ctx.font = this.font(size, o.bold);
      lines = this.wrap(ctx, s, maxW);
      if (!o.maxH || lines.length * lh <= o.maxH || size <= (o.min || 9)) break;
      size--; lh = Math.round(size * 1.35);
    }
    if (size !== o.size) o = Object.assign({}, o, { size });
    for (const line of lines) {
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

  // Nivel: `max` tramos inclinados, n llenos; `next` marca el siguiente (el que se compraría). w = ancho de cada tramo.
  pips(ctx, x, y, n, max, col = '#6fe6ff', o = {}) {
    const w = o.w || 14, h = o.h || 8, step = w + 4;
    for (let i = 0; i < max; i++) {
      const px = x + i * step;
      ctx.beginPath(); ctx.moveTo(px + 3, y); ctx.lineTo(px + w + 3, y); ctx.lineTo(px + w, y + h); ctx.lineTo(px, y + h); ctx.closePath();
      ctx.fillStyle = i < n ? col : 'rgba(255,255,255,0.12)'; ctx.fill();
      if (o.next && i === n) { ctx.strokeStyle = col; ctx.lineWidth = 1; ctx.stroke(); }
    }
    return max * step;
  },

  // Barra de desplazamiento de una lista: rows = { start, end, max }, total = nº de filas.
  scrollbar(ctx, x, y, h, rows, total) {
    if (rows.max <= 0) return;
    const k = Math.max(24, h * (rows.end - rows.start) / total);
    ctx.fillStyle = 'rgba(255,255,255,0.07)'; ctx.fillRect(x, y, 4, h);
    ctx.fillStyle = 'rgba(110,230,255,0.6)'; ctx.fillRect(x, y + (h - k) * rows.start / rows.max, 4, k);
  },

  // Aviso breve centrado en cx. y = arriba.
  toast(ctx, t, color, cx, y, maxW) {
    ctx.font = this.font(14, true);
    const w = Math.min(maxW, ctx.measureText(t).width + 36);
    this.box(ctx, cx - w / 2, y, w, 32, 7, 'rgba(4,10,22,0.95)', color);
    this.text(ctx, t, cx, y + 17, { size: 14, bold: true, color, align: 'center', baseline: 'middle', maxW: w - 24 });
  },
};
