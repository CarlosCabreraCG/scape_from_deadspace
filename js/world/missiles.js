// Misiles autoguiados con daño de área. team 0 = jugador (daña enemigos), 1 = enemigo (daña al jugador).
G.Missiles = class {
  constructor() {
    this.list = [];
    this._near = [];
  }

  get count() { return this.list.length; }

  spawn(x, y, angle, target, W, team, dmgMult = 1, extra = null) {
    G.Audio.at('missile', x, y, 0.08);
    const m = {
      x, y, prevX: x, prevY: y, angle, speed: W.speed, target, W, team,
      dmg: W.dmg * dmgMult, aoeDmg: W.aoeDmg * dmgMult,
      life: W.range / ((W.speed + W.maxSpeed) / 2), alive: true,
    };
    if (extra) Object.assign(m, extra);   // wave: { base, phase, t } para los misiles en onda
    this.list.push(m);
  }

  update(dt, game) {
    const U = G.util, near = this._near;
    for (const m of this.list) {
      if (!m.alive) continue;
      const W = m.W;
      m.prevX = m.x; m.prevY = m.y;
      m.life -= dt;

      // Re-adquirir objetivo si el suyo murió
      if (m.team === G.TEAM_PLAYER && W.homing !== false && (!m.target || !m.target.alive)) {
        m.target = null;
        let best = W.retargetRadius;
        for (const e of game.enemies) {
          if (!e.alive || e.attached || e.rock || e.def.noHit || e.def.missileThrough) continue;
          const d = G.vec.dist(m.x, m.y, e.x, e.y);
          if (d < best) { best = d; m.target = e; }
        }
      }
      const t = m.team === G.TEAM_PLAYER ? m.target : (game.player.alive ? game.player : null);
      if (W.homing === false) {   // sin guiado: onda alrededor del rumbo inicial
        m.t += dt;
        m.angle = m.base + W.waveAmp * Math.sin(W.waveFreq * m.t + m.phase);
      } else if (t) m.angle = U.turnTowards(m.angle, Math.atan2(t.y - m.y, t.x - m.x), W.turnRate * U.DEG * dt);
      m.speed = Math.min(W.maxSpeed, m.speed + W.accel * dt);
      m.x += Math.cos(m.angle) * m.speed * dt;
      m.y += Math.sin(m.angle) * m.speed * dt;

      // Estela
      game.particles.emit(m.x - Math.cos(m.angle) * 6, m.y - Math.sin(m.angle) * 6,
        U.rand(-20, 20), U.rand(-20, 20), 0.35, 3, Math.random() < 0.5 ? '#ffb45e' : '#8c8c9c', 'dot', 2);

      // Colisiones
      if (game.map && game.map.segmentHitsAsteroid(m.prevX, m.prevY, m.x, m.y, W.radius)) { this.explode(m, game, null); continue; }
      if (m.team === G.TEAM_PLAYER) {
        game.grid.query(m.x, m.y, W.radius + 60, near);
        let hit = null;   // ni el cuerpo de los jefes (ghost) ni su caparazón (missileThrough) detienen los misiles: pasan hasta el núcleo
        for (const e of near) {
          if (e.alive && !e.ghost && !e.attached && !e.def.missileThrough && U.segCircle(m.prevX, m.prevY, m.x, m.y, e.x, e.y, e.radius + W.radius)) { hit = e; break; }
        }
        if (hit) { this.explode(m, game, hit); continue; }
      } else {
        const p = game.player;
        if (p.alive && U.segCircle(m.prevX, m.prevY, m.x, m.y, p.x, p.y, p.hitRadius + W.radius)) {
          p.takeDamage(m.dmg, game, false);
          this.explode(m, game, null);
          continue;
        }
      }
      if (m.life <= 0) this.explode(m, game, null);
    }
    this.list = this.list.filter((m) => m.alive);
  }

  // Impacto: daño directo al objetivo alcanzado + daño de área al resto dentro del radio.
  explode(m, game, hitEnemy) {
    m.alive = false;
    const W = m.W;
    if (m.team === G.TEAM_PLAYER) {
      if (hitEnemy) hitEnemy.takeDamage(m.dmg, game);
      game.grid.query(m.x, m.y, W.aoeR + 40, this._near);
      for (const e of this._near) {
        if (!e.alive || e === hitEnemy || e.attached) continue;
        if (G.vec.dist(m.x, m.y, e.x, e.y) < W.aoeR + e.radius) e.takeDamage(m.aoeDmg, game);
      }
    }
    game.particles.explosion(m.x, m.y, 1.3, W.color);
    game.particles.emit(m.x, m.y, 0, 0, 0.3, W.aoeR, '#ffd9a0', 'ring', 0);
    game.camera.shake(0.08);
  }

  draw(ctx, alpha) {
    for (const m of this.list) {
      const x = m.prevX + (m.x - m.prevX) * alpha, y = m.prevY + (m.y - m.prevY) * alpha;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(m.angle);
      ctx.fillStyle = 'rgba(255,180,94,0.6)';
      ctx.beginPath(); ctx.arc(-7, 0, 3 + Math.random() * 2, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e6e9f0';
      ctx.fillRect(-6, -2, 11, 4);
      ctx.fillStyle = m.W.color;
      ctx.beginPath(); ctx.moveTo(5, -2); ctx.lineTo(9, 0); ctx.lineTo(5, 2); ctx.closePath(); ctx.fill();
      ctx.restore();
    }
  }
};
