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
