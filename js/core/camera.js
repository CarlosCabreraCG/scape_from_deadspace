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
