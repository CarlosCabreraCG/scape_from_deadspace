// Minas del Sembrador: explosiva, EMP, gravitatoria y de esporas (DISENO.md 3.1).
// Solo afectan al jugador y a sus aliados. Los disparos del jugador las detonan.
G.Mines = class {
  constructor() {
    this.list = [];
  }

  get count() { return this.list.length; }

  countOwned(owner) {
    let n = 0;
    for (const m of this.list) if (m.owner === owner) n++;
    return n;
  }

  // type null = al azar según los pesos.
  // permanent: no caduca (campos de minas de las misiones)
  spawn(x, y, type, owner, permanent = false) {
    const M = G.data.mines;
    if (!type) {
      const types = Object.entries(M.types);
      let r = Math.random() * types.reduce((s, [, t]) => s + t.weight, 0);
      type = types[0][0];
      for (const [id, t] of types) { r -= t.weight; if (r <= 0) { type = id; break; } }
    }
    const m = { x, y, type, owner, life: permanent ? Infinity : M.life, t: Math.random() * 6, scanT: 0, alive: true, radius: M.hitRadius };
    this.list.push(m);
    return m;
  }

  update(dt, game) {
    const M = G.data.mines, p = game.player;
    for (const m of this.list) {
      if (!m.alive) continue;
      m.t += dt;
      m.life -= dt;
      if (m.scanT > 0) m.scanT -= dt;
      if (m.life <= 0) { m.alive = false; continue; }
      if (p.alive && G.vec.dist(m.x, m.y, p.x, p.y) < M.trigger + p.hitRadius) this.detonate(m, game);
    }
    this.list = this.list.filter((m) => m.alive);
  }

  detonate(m, game) {
    if (!m.alive) return;
    m.alive = false;
    const M = G.data.mines, T = M.types[m.type], p = game.player;
    const inRange = p.alive && G.vec.dist(m.x, m.y, p.x, p.y) < M.radius + p.hitRadius;
    game.particles.emit(m.x, m.y, 0, 0, 0.35, M.radius, T.color, 'ring', 0);
    switch (m.type) {
      case 'explosive':
        game.particles.explosion(m.x, m.y, 1.3, T.color);
        if (inRange) p.takeDamage(T.dmg, game, false);
        game.damageDronesInRadius(m.x, m.y, M.radius, T.dmg);
        break;
      case 'emp':
        game.particles.burst(m.x, m.y, 20, 60, 300, 0.4, 2, T.color, 'spark');
        if (inRange) { p.applyStatus('emp', { duration: T.duration }); game.toast('¡EMP! Habilidades bloqueadas', T.color); }
        break;
      case 'gravity':
        game.hazards.add({ type: 'gravity', x: m.x, y: m.y, r: T.radius, t: T.duration, maxT: T.duration, slow: T.slow, pull: T.pull });
        break;
      case 'spore':
        game.particles.burst(m.x, m.y, 16, 40, 200, 0.5, 3, T.color, 'dot');
        for (let i = 0; i < T.spawn; i++) {
          const e = game.spawnEnemy('strain', m.x + G.util.rand(-20, 20), m.y + G.util.rand(-20, 20));
          if (p.alive) e.face(p.x, p.y);
        }
        break;
    }
  }

  // Se ven a menos de visibleRadius del jugador, escaneadas o al final de su vida (parpadean).
  draw(ctx, game) {
    const M = G.data.mines, p = game.player;
    for (const m of this.list) {
      const d = G.vec.dist(m.x, m.y, p.x, p.y);
      if (d > M.visibleRadius && m.scanT <= 0) continue;
      const T = M.types[m.type];
      const blink = Math.sin(m.t * 6) > 0;
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.globalAlpha = d > M.visibleRadius ? 0.6 : 1;
      ctx.strokeStyle = T.color;
      ctx.lineWidth = 1;
      ctx.globalAlpha *= 0.3;
      ctx.beginPath(); ctx.arc(0, 0, M.trigger, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = d > M.visibleRadius ? 0.6 : 1;
      ctx.fillStyle = '#2a2a33';
      ctx.beginPath(); ctx.arc(0, 0, 7, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = T.color;
      ctx.lineWidth = 2;
      ctx.stroke();
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + m.t * 0.5;
        ctx.beginPath(); ctx.moveTo(Math.cos(a) * 7, Math.sin(a) * 7); ctx.lineTo(Math.cos(a) * 11, Math.sin(a) * 11); ctx.stroke();
      }
      ctx.fillStyle = blink ? T.color : '#000';
      ctx.beginPath(); ctx.arc(0, 0, 2.5, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }
};
