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
