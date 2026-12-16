// Comportamientos de movimiento. Cada uno ajusta vx, vy, angle (y dispara su arma básica si la tiene).
// La integración de la posición la hace G.Enemy.update; las habilidades especiales, G.EnemyAbilities.
G.AI = {
  // Persigue al jugador con giro limitado (Strains, Parásito, Bulbo). Velocidad siempre hacia donde "mira".
  chaser(e, dt, game) {
    const d = e.def, p = game.player, U = G.util;
    let speed = d.speed, turn = d.turnRate;
    // Bonificación del Marcador para los Strains cercanos al jugador marcado.
    if (d.markable && game.marked && G.vec.dist(e.x, e.y, p.x, p.y) < game.markStrainRadius) {
      speed *= 1 + game.markSpeedBonus;
      turn *= 1 + game.markTurnBonus;
    }
    if (p.alive) {
      const target = Math.atan2(p.y - e.y, p.x - e.x);
      e.heading = U.turnTowards(e.heading, target, turn * U.DEG * dt);
    }
    e.speed = Math.min(speed, e.speed + d.accel * dt);
    e.vx = Math.cos(e.heading) * e.speed;
    e.vy = Math.sin(e.heading) * e.speed;
    e.angle = e.heading;
  },

  // Se mantiene a distancia (keepDistance), rodea al jugador y le dispara si tiene arma.
  kiteShooter(e, dt, game) {
    const d = e.def, p = game.player, U = G.util;
    let dx = p.x - e.x, dy = p.y - e.y;
    const dist = Math.sqrt(dx * dx + dy * dy) || 1;
    dx /= dist; dy /= dist;

    e.orbitT -= dt;
    if (e.orbitT <= 0) {
      e.orbitT = U.rand(2, 4.5);
      if (Math.random() < 0.5) e.orbitDir *= -1;
    }

    let mx = 0, my = 0;
    if (p.alive) {
      const [near, far] = d.keepDistance;
      if (dist > far) { mx = dx; my = dy; }
      else if (dist < near) { mx = -dx; my = -dy; }
      else { mx = -dy * e.orbitDir; my = dx * e.orbitDir; }
    }
    G.AI.steer(e, mx, my, d.speed * e.moveMult, d.accel, dt);

    if (p.alive) e.angle = U.turnTowards(e.angle, Math.atan2(dy, dx), d.turnRate * U.DEG * dt);
    G.AI.fireWeapon(e, dt, game, dist);
  },

  // Apoyo (Égida, Médula): se coloca detrás de un aliado respecto al jugador; huye si el jugador se acerca.
  support(e, dt, game) {
    const d = e.def, p = game.player, U = G.util;
    const toP = G.vec.dist(e.x, e.y, p.x, p.y) || 1;
    let mx = 0, my = 0;
    if (p.alive) {
      if (toP < d.keepDistance[0]) {
        mx = (e.x - p.x) / toP; my = (e.y - p.y) / toP;
      } else {
        // Aliado "protegible" más cercano (no de apoyo)
        let ally = null, best = 700;
        for (const o of game.enemies) {
          if (o === e || !o.alive || o.def.ai === 'support' || o.attached) continue;
          const dd = G.vec.dist(e.x, e.y, o.x, o.y);
          if (dd < best) { best = dd; ally = o; }
        }
        if (ally) {
          const ad = G.vec.dist(ally.x, ally.y, p.x, p.y) || 1;
          const gx = ally.x + ((ally.x - p.x) / ad) * 90, gy = ally.y + ((ally.y - p.y) / ad) * 90;
          const gd = G.vec.dist(e.x, e.y, gx, gy);
          if (gd > 20) { mx = (gx - e.x) / gd; my = (gy - e.y) / gd; }
        } else if (toP > d.keepDistance[1]) {
          mx = (p.x - e.x) / toP; my = (p.y - e.y) / toP;
        }
      }
      e.angle = U.turnTowards(e.angle, Math.atan2(p.y - e.y, p.x - e.x), d.turnRate * U.DEG * dt);
    }
    G.AI.steer(e, mx, my, d.speed * e.moveMult, d.accel, dt);
  },

  // Acechador: se acerca por la espalda, asesta 2 cuchilladas y se retira.
  stalker(e, dt, game) {
    const d = e.def, p = game.player, U = G.util, S = d.strike;
    if (!e.stalk) e.stalk = { state: 'approach', t: 0, hits: 0 };
    const st = e.stalk;
    let mx = 0, my = 0, speed = d.speed;

    if (!p.alive) { G.AI.steer(e, 0, 0, speed, d.accel, dt); return; }
    const toP = G.vec.dist(e.x, e.y, p.x, p.y) || 1;

    if (st.state === 'approach') {
      // Punto a la espalda del jugador (opuesto a hacia donde apunta)
      const gx = p.x - Math.cos(p.angle) * S.behind, gy = p.y - Math.sin(p.angle) * S.behind;
      const gd = G.vec.dist(e.x, e.y, gx, gy) || 1;
      mx = (gx - e.x) / gd; my = (gy - e.y) / gd;
      // Ya está a la espalda (o pegado): se lanza al ataque.
      if (gd < 25 || toP < e.radius + p.hitRadius + 14) { st.state = 'strike'; st.hits = S.hits; st.t = 0.12; }
    } else if (st.state === 'strike') {
      mx = (p.x - e.x) / toP; my = (p.y - e.y) / toP;
      speed = p.maxSpeed * 1.2; // se pega al jugador mientras ataca
      st.t -= dt;
      if (st.t <= 0 && st.hits > 0) {
        if (toP < e.radius + p.hitRadius + 45) {
          p.takeDamage(S.dmg * e.dmgScale, game, false);
          game.particles.burst(p.x, p.y, 8, 80, 260, 0.25, 2, d.color, 'spark');
        }
        e.revealT = 0.6;
        st.hits--; st.t = S.gap;
      }
      if (st.hits <= 0 && st.t <= 0) { st.state = 'retreat'; st.t = S.retreat; }
    } else {
      mx = (e.x - p.x) / toP; my = (e.y - p.y) / toP;
      st.t -= dt;
      if (st.t <= 0) st.state = 'approach';
    }
    G.AI.steer(e, mx, my, speed, d.accel, dt);
    const sp = Math.hypot(e.vx, e.vy);
    if (sp > 10) e.angle = U.turnTowards(e.angle, Math.atan2(e.vy, e.vx), d.turnRate * U.DEG * dt);
  },

  // Acerca la velocidad a (dirX,dirY)*speed con aceleración limitada.
  steer(e, dirX, dirY, speed, accel, dt) {
    let dvx = dirX * speed - e.vx, dvy = dirY * speed - e.vy;
    const lim = accel * dt, dl = Math.sqrt(dvx * dvx + dvy * dvy);
    if (dl > lim) { dvx *= lim / dl; dvy *= lim / dl; }
    e.vx += dvx; e.vy += dvy;
  },

  // Arma básica (con ráfagas opcionales).
  fireWeapon(e, dt, game, dist) {
    const w = e.def.weapon, p = game.player, U = G.util;
    if (!w || !p.alive) return;
    if (e.burstLeft > 0) {
      e.burstT -= dt;
      if (e.burstT <= 0) { G.AI.shoot(e, game, w); e.burstLeft--; e.burstT = w.burstGap; }
      return;
    }
    e.fireCd -= dt;
    if (e.fireCd <= 0 && dist < w.range && e.moveMult > 0.5) {
      if (w.burst) { e.burstLeft = w.burst; e.burstT = 0; }
      else G.AI.shoot(e, game, w);
      e.fireCd = w.interval * U.rand(0.85, 1.15);
    }
  },

  shoot(e, game, w) {
    const U = G.util;
    const a = e.angle + U.rand(-w.spread, w.spread) * U.DEG;
    const x = e.x + Math.cos(e.angle) * (e.radius + 4), y = e.y + Math.sin(e.angle) * (e.radius + 4);
    game.projectiles.spawn(x, y, a, w.projSpeed, w.dmg * e.dmgScale, w.range, w.radius, w.color, G.TEAM_ENEMY);
    game.particles.emit(x, y, 0, 0, 0.1, 8, w.color, 'flash', 0);
  },
};
