// Vants (drones de apoyo), DISENO.md 2.5.
// - Orbitan alrededor de la nave e interceptan disparos enemigos.
// - R: interruptor de ataque automático (al enemigo visible más cercano al jugador).
// - Clic derecho: manda un vant contra el enemigo con MÁS vida a menos de 180 px del clic.
G.Drones = class {
  constructor(ship, cfg) {
    this.ship = ship;
    this.max = cfg.max;
    this.deployTime = cfg.deployTime;
    this.timer = 0;
    this.auto = false;
    this.phase = 0;
    this.list = [];
    this._near = [];
    // Se empieza la misión con todos desplegados; los destruidos se reponen con el ciclo.
    for (let i = 0; i < this.max; i++) this.list.push(this.make(ship.x, ship.y));
  }

  get count() { return this.list.length; }

  make(x, y) {
    const A = G.data.abilities.drones;
    return {
      x, y, prevX: x, prevY: y, vx: 0, vy: 0,
      hp: A.hp, maxHp: A.hp, radius: A.radius,
      state: 'orbit', target: null, manual: false, attackSince: 0,
      fireCd: Math.random() * 0.3, angle: 0, circleA: Math.random() * Math.PI * 2,
      flash: 0, alive: true, frozen: null,
    };
  }

  toggleAuto(game) {
    this.auto = !this.auto;
    game.toast('Vants: ataque automático ' + (this.auto ? 'ON' : 'OFF'), '#8fffe0');
    if (!this.auto) for (const d of this.list) if (d.state === 'attack' && !d.manual) this.release(d);
  }

  release(d) {
    d.state = 'orbit';
    d.target = null;
    d.manual = false;
  }

  attack(d, target, manual, time) {
    d.state = 'attack';
    d.target = target;
    d.manual = manual;
    d.attackSince = time;
  }

  // Orden manual (clic derecho). Devuelve el enemigo elegido o null.
  command(game, wx, wy) {
    const A = G.data.abilities.drones;
    if (this.ship.disabled || !this.list.length) return null;

    // 1-2) Enemigo con más vida a menos de clickRadius del clic; empate -> el más cercano al clic.
    let target = null, tDist = Infinity;
    for (const e of game.enemies) {
      if (!e.alive || e.def.noHit) continue;
      const d = G.vec.dist(e.x, e.y, wx, wy);
      if (d > A.clickRadius) continue;
      if (!target || e.hp > target.hp + 1e-6 || (Math.abs(e.hp - target.hp) <= 1e-6 && d < tDist)) { target = e; tDist = d; }
    }
    if (!target) return null;

    // 3) Vant libre más cercano al objetivo; si no hay, el que lleva más tiempo atacando.
    let drone = null, best = Infinity;
    for (const d of this.list) {
      if (d.state !== 'orbit') continue;
      const dd = G.vec.dist(d.x, d.y, target.x, target.y);
      if (dd < best) { best = dd; drone = d; }
    }
    if (!drone) {
      let oldest = Infinity;
      for (const d of this.list) if (d.state === 'attack' && d.attackSince < oldest) { oldest = d.attackSince; drone = d; }
    }
    if (!drone) return null;

    this.attack(drone, target, true, game.time);
    game.particles.emit(target.x, target.y, 0, 0, 0.35, target.radius + 18, '#8fffe0', 'ring', 0);
    return target;
  }

  // Enemigo visible (en pantalla y no camuflado) más cercano a la nave.
  nearestVisible(game) {
    const v = game.camera.visibleRect(0), s = this.ship;
    let best = null, bd = Infinity;
    for (const e of game.enemies) {
      if (!e.alive || e.def.noHit) continue;
      if (e.x < v.x0 || e.x > v.x1 || e.y < v.y0 || e.y > v.y1) continue;
      if (e.def.stealth && !(e.scanT > 0)) continue;
      const d = G.vec.dist(s.x, s.y, e.x, e.y);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  update(dt, game) {
    const A = G.data.abilities.drones, ship = this.ship, U = G.util;

    // Despliegue de reposición
    if (this.list.length < this.max) {
      this.timer += dt;
      if (this.timer >= this.deployTime) {
        this.timer = 0;
        this.list.push(this.make(ship.x, ship.y));
        game.particles.emit(ship.x, ship.y, 0, 0, 0.3, 24, '#8fffe0', 'ring', 0);
      }
    } else {
      this.timer = 0;
    }

    this.phase += A.orbitSpeed * U.DEG * dt;
    const disabled = ship.disabled;
    const autoTarget = !disabled && this.auto ? this.nearestVisible(game) : null;
    const n = this.list.length;

    for (let i = 0; i < n; i++) {
      const d = this.list[i];
      d.prevX = d.x; d.prevY = d.y;
      if (d.flash > 0) d.flash -= dt;
      d.fireCd -= dt;

      // Inhabilitados: quedan quietos junto a la nave (mantienen su posición relativa) y no disparan.
      if (disabled) {
        if (!d.frozen) d.frozen = { x: d.x - ship.x, y: d.y - ship.y };
        d.x = ship.x + d.frozen.x; d.y = ship.y + d.frozen.y;
        d.vx = ship.vx; d.vy = ship.vy;
        continue;
      }
      d.frozen = null;

      if (d.state === 'attack' && (!d.target || !d.target.alive)) this.release(d);
      if (d.state === 'orbit' && autoTarget) this.attack(d, autoTarget, false, game.time);

      if (d.state === 'attack') {
        const t = d.target;
        d.circleA += 1.4 * dt;
        this.steer(d, t.x + Math.cos(d.circleA) * A.attackRadius, t.y + Math.sin(d.circleA) * A.attackRadius, A.speed, A.accel, dt);
        d.angle = Math.atan2(t.y - d.y, t.x - d.x);
        if (G.vec.dist(d.x, d.y, t.x, t.y) < G.data.weapons.drone.range) this.fire(d, t, game);
      } else {
        // Órbita: seguimiento firme de su hueco alrededor de la nave.
        const a = this.phase + (i * Math.PI * 2) / n;
        const gx = ship.x + Math.cos(a) * A.orbitRadius, gy = ship.y + Math.sin(a) * A.orbitRadius;
        let vx = (gx - d.x) * 10, vy = (gy - d.y) * 10;
        const sp = Math.sqrt(vx * vx + vy * vy), maxSp = 900;
        if (sp > maxSp) { vx *= maxSp / sp; vy *= maxSp / sp; }
        d.vx = vx; d.vy = vy;
        d.angle = a + Math.PI / 2;
        // Defensa cercana: dispara a lo que pase a menos de closeRange.
        const e = this.nearestEnemy(game, d.x, d.y, A.closeRange);
        if (e) { d.angle = Math.atan2(e.y - d.y, e.x - d.x); this.fire(d, e, game); }
      }

      d.x += d.vx * dt;
      d.y += d.vy * dt;
    }
    this.list = this.list.filter((d) => d.alive);
  }

  steer(d, gx, gy, maxV, acc, dt) {
    const dx = gx - d.x, dy = gy - d.y, dist = Math.sqrt(dx * dx + dy * dy) || 1;
    const desired = Math.min(maxV, dist * 4);
    let dvx = (dx / dist) * desired - d.vx, dvy = (dy / dist) * desired - d.vy;
    const lim = acc * dt, dl = Math.sqrt(dvx * dvx + dvy * dvy);
    if (dl > lim) { dvx *= lim / dl; dvy *= lim / dl; }
    d.vx += dvx; d.vy += dvy;
  }

  nearestEnemy(game, x, y, range) {
    const near = game.grid.query(x, y, range + 40, this._near);
    let best = null, bd = range;
    for (const e of near) {
      if (!e.alive) continue;
      const d = G.vec.dist(x, y, e.x, e.y) - e.radius;
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  fire(d, t, game) {
    if (d.fireCd > 0) return;
    const W = G.data.weapons.drone;
    const a = Math.atan2(t.y - d.y, t.x - d.x);
    game.projectiles.spawn(d.x, d.y, a, W.projSpeed, W.dmg * this.ship.dmgMult, W.range, W.radius, W.color, G.TEAM_PLAYER, W.length);
    d.fireCd = 1 / W.rate;
  }

  damage(d, amount, game) {
    if (!d.alive) return;
    d.hp -= amount;
    d.flash = 0.1;
    if (d.hp <= 0) {
      d.alive = false;
      game.particles.explosion(d.x, d.y, 0.6, '#8fffe0');
    }
  }

  draw(ctx, alpha) {
    const disabled = this.ship.disabled;
    for (const d of this.list) {
      if (!d.alive) continue;
      const x = d.prevX + (d.x - d.prevX) * alpha, y = d.prevY + (d.y - d.prevY) * alpha;
      ctx.save();
      ctx.translate(x, y);
      // Línea hacia el objetivo cuando ataca por orden manual
      if (d.state === 'attack' && d.manual && d.target) {
        ctx.strokeStyle = 'rgba(143,255,224,0.18)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(d.target.x - x, d.target.y - y); ctx.stroke();
      }
      ctx.rotate(d.angle);
      ctx.fillStyle = d.flash > 0 ? '#ffffff' : disabled ? '#5b7a74' : '#8fffe0';
      ctx.strokeStyle = '#e8fff9';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(7, 0); ctx.lineTo(-4, -5); ctx.lineTo(-2, 0); ctx.lineTo(-4, 5);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
      if (disabled && Math.random() < 0.3) {
        ctx.strokeStyle = 'rgba(160,200,255,0.8)';
        ctx.beginPath(); ctx.moveTo(x - 5, y); ctx.lineTo(x + G.util.rand(-6, 6), y + G.util.rand(-6, 6)); ctx.stroke();
      }
      if (d.hp < d.maxHp) {
        ctx.fillStyle = 'rgba(0,0,0,0.6)';
        ctx.fillRect(x - 7, y - 11, 14, 2);
        ctx.fillStyle = '#8fffe0';
        ctx.fillRect(x - 7, y - 11, 14 * Math.max(0, d.hp / d.maxHp), 2);
      }
    }
  }
};
