// Vants (drones de apoyo), DISENO.md 2.5.
// - Orbitan alrededor de la nave e interceptan disparos enemigos.
// - R (en móvil, un botón): interruptor de ataque automático. Son 100 % automáticos: no hay órdenes manuales.
//   Atacan al enemigo visible más cercano al PUNTO DE APUNTADO (cursor, o la dirección del joystick derecho en móvil).
G.Drones = class {
  constructor(ship, cfg) {
    this.ship = ship;
    this.max = cfg.max;
    this.deployTime = cfg.deployTime;
    this.type = cfg.type || null;                       // escudo | combate | resistencia (null = vants genéricos de la nave)
    this.T = this.type ? G.data.vants.types[this.type] : null;
    this.pw = ship.vant ? ship.vant.pw : 1;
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

  // Enemigo visible (en pantalla y no camuflado) más cercano al punto de apuntado (input.mouse.worldX/Y).
  nearestVisible(game) {
    const v = game.camera.visibleRect(0), m = game.input.mouse;
    let best = null, bd = Infinity;
    for (const e of game.enemies) {
      if (!e.alive || e.def.noHit) continue;
      if (e.x < v.x0 || e.x > v.x1 || e.y < v.y0 || e.y > v.y1) continue;
      if (e.def.stealth && !(e.scanT > 0)) continue;
      const d = G.vec.dist(m.worldX, m.worldY, e.x, e.y);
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
    this.passives(dt, game);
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
      if (this.type === 'resistencia') this.healLogic(d, game);
      else if (d.state === 'orbit' && autoTarget) this.attack(d, autoTarget, false, game.time);

      if (d.state === 'heal') {          // se une a la nave para curarla
        this.steer(d, ship.x, ship.y, A.speed * 1.4, A.accel * 1.5, dt);
        d.angle = Math.atan2(ship.y - d.y, ship.x - d.x);
        if (G.vec.dist(d.x, d.y, ship.x, ship.y) < 16) this.sacrificeHeal(d, game);
      } else if (d.state === 'attack' && this.type === 'escudo') {   // kamikaze con explosión en área
        const t = d.target;
        const dx = t.x - d.x, dy = t.y - d.y, dl = Math.sqrt(dx * dx + dy * dy) || 1;
        this.steer(d, t.x + (dx / dl) * 300, t.y + (dy / dl) * 300, A.speed * 1.5, A.accel * 1.5, dt);   // apunta más allá: no frena al llegar
        d.angle = Math.atan2(dy, dx);
        if (dl < t.radius + 16) this.kamikaze(d, game);
      } else if (d.state === 'attack') {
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
        const e = !this.type || this.type === 'combate' ? this.nearestEnemy(game, d.x, d.y, A.closeRange) : null;
        if (e) { d.angle = Math.atan2(e.y - d.y, e.x - d.x); this.fire(d, e, game); }
      }

      d.x += d.vx * dt;
      d.y += d.vy * dt;
    }
    this.list = this.list.filter((d) => d.alive);
  }

  // Bonos pasivos según los vants vivos del tipo equipado.
  passives(dt, game) {
    const ship = this.ship, T = this.T, n = this.list.length, k = n * this.pw;
    if (!T) return;
    if (ship._dm0 === undefined) ship._dm0 = ship.dmgMult;
    ship.dmgMult = ship._dm0 * (1 + (T.dmg || 0) * k);
    ship.vantSpeed = 1 + (T.speed || 0) * k;
    if (T.regen && ship.alive && ship.hull < ship.hullMax) ship.hull = Math.min(ship.hullMax, ship.hull + T.regen * k * dt);
  }

  // Resistencia: con R activo y el casco bajo, un vant (uno a la vez) vuela a la nave para curarla.
  healLogic(d, game) {
    const ship = this.ship, T = this.T;
    if (!this.auto || !ship.alive || d.state === 'heal' || ship.hull >= ship.hullMax * T.healBelow) return;
    if (this.list.some((o) => o.alive && o.state === 'heal')) return;
    d.state = 'heal';
  }
  sacrificeHeal(d, game) {
    const ship = this.ship, T = this.T;
    ship.hull = Math.min(ship.hullMax, ship.hull + ship.hullMax * T.heal * this.pw);
    d.alive = false;
    game.particles.emit(ship.x, ship.y, 0, 0, 0.4, 40, '#5dff8a', 'ring', 0);
    game.particles.burst(ship.x, ship.y, 12, 30, 140, 0.5, 2.5, '#5dff8a', 'spark');
    game.toast('Vant sacrificado: casco reparado', '#5dff8a');
  }

  // Escudo: el vant estalla contra el enemigo con daño en área.
  kamikaze(d, game) {
    const T = this.T, R = T.boomRadius, dmg = T.boomDmg * this.pw * this.ship.dmgMult;
    d.alive = false;
    game.grid.query(d.x, d.y, R + 40, this._near);
    for (const e of this._near) {
      if (!e.alive || e.attached) continue;
      if (G.vec.dist(d.x, d.y, e.x, e.y) < R + e.radius) e.takeDamage(dmg, game);
    }
    game.particles.explosion(d.x, d.y, 1.1, '#6fe6ff');
    game.particles.emit(d.x, d.y, 0, 0, 0.35, R, '#6fe6ff', 'ring', 0);
    game.camera.shake(0.12);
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
      ctx.fillStyle = d.flash > 0 ? '#ffffff' : disabled ? '#5b7a74' : (this.T ? this.T.color : '#8fffe0');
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
