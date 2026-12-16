// Minimapa circular (abajo a la izquierda) y mapa grande (M / Tab).
G.Minimap = {
  R: 90,          // radio en pantalla (180 px de diámetro)
  range: 2600,    // radio de mundo que cubre
  margin: 16,

  center(cam) {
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

    // Límites del mapa
    const b0 = toMini(0, 0);
    ctx.strokeStyle = 'rgba(255,80,90,0.6)';
    ctx.strokeRect(b0.x, b0.y, game.map.w * s, game.map.h * s);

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
    ctx.restore(); // fin del clip

    // Objetivo (pegado al borde si está fuera de alcance)
    const obj = game.objective;
    if (obj && obj.x != null) {
      let dx = (obj.x - p.x) * s, dy = (obj.y - p.y) * s;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > R - 6) { dx *= (R - 6) / d; dy *= (R - 6) / d; }
      G.MapIcons.objective(ctx, cx + dx, cy + dy, 5, game.time);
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

G.BigMap = {
  draw(ctx, game, cam) {
    const m = game.map, W = cam.viewW, H = cam.viewH, pad = 40;
    const s = Math.min((W - pad * 2) / m.w, (H - pad * 2 - 40) / m.h);
    const ox = (W - m.w * s) / 2, oy = (H - m.h * s) / 2 + 14;
    const T = (wx, wy) => ({ x: ox + wx * s, y: oy + wy * s });

    ctx.save();
    ctx.fillStyle = 'rgba(0,4,14,0.88)';
    ctx.fillRect(0, 0, W, H);

    // Zonas exploradas
    const c = m.exploreCell * s;
    ctx.fillStyle = 'rgba(50,90,150,0.28)';
    for (let y = 0; y < m.erows; y++) {
      for (let x = 0; x < m.ecols; x++) {
        if (m.explored[y * m.ecols + x]) ctx.fillRect(ox + x * c, oy + y * c, c + 0.5, c + 0.5);
      }
    }
    ctx.strokeStyle = 'rgba(255,80,90,0.7)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(ox, oy, m.w * s, m.h * s);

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

    // Enemigos escaneados
    for (const e of game.enemies) {
      if (!e.alive || e.scanT <= 0) continue;
      const q = T(e.x, e.y);
      ctx.globalAlpha = Math.min(1, e.scanT);
      ctx.fillStyle = '#ff4a5a';
      ctx.fillRect(q.x - 1.5, q.y - 1.5, 3, 3);
    }
    ctx.globalAlpha = 1;

    // Objetivo y jugador
    const obj = game.objective;
    if (obj && obj.x != null) { const q = T(obj.x, obj.y); G.MapIcons.objective(ctx, q.x, q.y, 7, game.time); }
    const pq = T(game.player.x, game.player.y);
    G.MapIcons.player(ctx, pq.x, pq.y, game.player.angle, game.player.color, 8);

    // Título
    ctx.fillStyle = '#e8f0ff';
    ctx.font = 'bold 16px Consolas, monospace';
    ctx.textBaseline = 'top';
    ctx.fillText('MAPA DEL SECTOR', W / 2, 14);
    ctx.font = '11px Consolas, monospace';
    ctx.fillStyle = '#9fb3d9';
    ctx.fillText('M / Tab para cerrar', W / 2, 34);
    ctx.restore();
  },
};

// Iconos compartidos por minimapa y mapa grande.
G.MapIcons = {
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
