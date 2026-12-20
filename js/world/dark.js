// Espacio Oscuro (DISENO.md 6, Acto IV): visión limitada a ~700 px alrededor del jugador con viñeta oscura.
// El escaneo (lo escaneado se ve unos segundos) y la luz de los disparos y de Asil abren huecos en la oscuridad.
// Se dibuja en pantalla, después del mundo y antes del HUD. Solo se activa con game.dark.
G.Dark = {
  canvas: null,

  draw(ctx, game, cam) {
    if (!game.dark || typeof document === 'undefined') return;
    const w = Math.ceil(cam.viewW), h = Math.ceil(cam.viewH);
    if (!this.canvas) this.canvas = document.createElement('canvas');
    const c = this.canvas;
    if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    const d = c.getContext('2d');
    d.globalCompositeOperation = 'source-over';
    d.clearRect(0, 0, w, h);
    d.fillStyle = 'rgba(3,0,10,0.97)';
    d.fillRect(0, 0, w, h);
    d.globalCompositeOperation = 'destination-out';
    const hole = (wx, wy, r, a) => {
      const s = cam.worldToScreen(wx, wy), rr = r * cam.zoom;
      if (s.x < -rr || s.x > w + rr || s.y < -rr || s.y > h + rr) return;
      const g = d.createRadialGradient(s.x, s.y, rr * 0.3, s.x, s.y, rr);
      g.addColorStop(0, `rgba(0,0,0,${a})`); g.addColorStop(1, 'rgba(0,0,0,0)');
      d.fillStyle = g; d.fillRect(s.x - rr, s.y - rr, rr * 2, rr * 2);
    };
    const p = game.player;
    hole(p.x, p.y, game.darkRadius, 1);
    for (const b of game.projectiles.pool.active) hole(b.x, b.y, b.team === G.TEAM_PLAYER ? 120 : 90, 0.85);
    for (const e of game.enemies) if (e.alive && e.scanT > 0) hole(e.x, e.y, e.radius + 70, Math.min(1, e.scanT));
    for (const a of game.allies) if (a.alive && a.kind === 'asil') hole(a.x, a.y, 260, 0.95);
    ctx.drawImage(c, 0, 0, w, h);
  },
};
