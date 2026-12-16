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
