// Nave del jugador: movimiento con inercia (DISENO.md 2.1), apuntado con ratón, casco/escudo (2.2),
// sistemas (2.3) y estados alterados (ralentizado, inhabilitado, EMP, atraído).
G.PlayerShip = class {
  // upgrades: niveles comprados { weapons, hull, engines, systems } (DISENO.md 2.4). Opcional.
  // vant: { type, countLvl, powerLvl } del vant equipado en esta nave (o null).
  constructor(shipId, x = 0, y = 0, upgrades = null, vant = null) {
    const def = G.data.ships[shipId], C = G.data.shipCommon, L = G.data.upgrades.lines;
    const up = Object.assign({ weapons: 0, hull: 0, engines: 0, systems: 0 }, upgrades);
    this.upgrades = up;
    this.id = shipId;
    this.def = def;
    this.name = def.name;
    this.color = def.color;
    this.sys = def.systems || {};

    this.x = this.prevX = x;
    this.y = this.prevY = y;
    this.vx = 0; this.vy = 0;
    this.angle = -Math.PI / 2;   // mirando hacia arriba
    this.radius = C.radius;
    this.hitRadius = C.hitRadius;

    // Stats
    this.maxSpeed = def.maxSpeed * (1 + L.engines.speed * up.engines);
    this.accel = def.accel * (1 + L.engines.accel * up.engines);
    this.turnRate = def.turnRate * G.util.DEG;
    this.cannons = def.cannons;
    this.resist = Math.min(0.75, def.resist + L.hull.resist * up.hull);
    this.dmgMult = 1 + L.weapons.dmg * up.weapons;       // mejora de Armamento
    this.cdMult = 1 - L.systems.cooldown * up.systems;   // mejora de Sistemas
    this.speedMult = 1;          // calculado a partir de los estados

    this.hullMax = Math.round(def.hull * (1 + L.hull.hp * up.hull));
    this.hull = this.hullMax;
    this.shieldMax = def.shield;
    this.shield = def.shield;
    this.shieldRegen = def.shieldRegen;
    this.shieldDelay = 0;

    // Vant equipado: bonos pasivos fijos de casco y escudo (los de daño y velocidad dependen de cuántos siguen vivos: ver G.Drones).
    this.vant = null;
    if (vant && G.data.vants.types[vant.type]) {
      const T = G.data.vants.types[vant.type], pw = 1 + G.data.vants.power * (vant.powerLvl || 0), n = T.count + (vant.countLvl || 0);
      this.vant = { type: vant.type, T, pw, n };
      if (T.hullPct) { this.hullMax = Math.round(this.hullMax * (1 + T.hullPct * n * pw)); this.hull = this.hullMax; }
      if (T.shieldPct) { this.shieldMax = Math.round(this.shieldMax + Math.max(this.shieldMax, 30) * T.shieldPct * n * pw); this.shield = this.shieldMax; }
    }

    // Sistemas
    this.cd = { boost: 0, teleport: 0, shield: 0, missile: 0 };
    this.boostT = 0;
    this.dashMax = this.sys.dash ? (this.sys.dash.charges || G.data.abilities.dash.charges) : 0;   // mini-impulso (Vigía 5, Lanza 6)
    this.dashCharges = this.dashMax;
    this.dashT = 0;              // s hacia la siguiente carga
    this.boostDur = this.sys.boost ? this.sys.boost.duration : 0;
    this.shieldQT = 0;           // escudo activable en curso
    this.immuneT = 0;            // inmunidad total (teletransporte)
    this.safe = false;           // fin de misión: inmune sin efecto visual
    const ms = typeof this.sys.missiles === 'object' ? this.sys.missiles : {};
    this.missileAmmoMax = this.sys.missiles ? (ms.ammo || G.data.weapons.missile.ammo) + (ms.perUp || L.systems.missiles) * up.systems : 0;
    this.missileWave = !!ms.wave;                                            // Céfiro: ráfaga de misiles en onda
    this.missileVolley = ms.volleyUp ? Math.min(3, 1 + up.systems) : 1;      // Lanza: 1, 2 y 3 misiles guiados por disparo
    this.missileAmmo = this.missileAmmoMax;
    this.missileReloadT = 0;
    this.turretAngle = this.angle;
    this.turretCd = 0;
    this.repairing = false;
    this.drones = this.vant ? new G.Drones(this, { max: this.vant.n, deployTime: this.vant.T.respawn, type: this.vant.type })
      : this.sys.drones
      ? new G.Drones(this, { max: this.sys.drones.max + L.systems.drones * up.systems, deployTime: this.sys.drones.deployTime })
      : null;

    // Estados alterados
    this.status = { slowT: 0, slowMult: 1, disabledT: 0, empT: 0, pullT: 0, pullX: 0, pullY: 0, pullSpeed: 0 };
    this.parasites = 0;          // parásitos adheridos (los calcula Game)
    this.parasiteMult = 1;       // multiplicador de velocidad por parásitos
    this.cargoMult = 1;          // multiplicador de velocidad por la carga (cubos de hielo, misión 10)
    this.dome = null;            // domo protector de Asil: { hp, t }
    this.lastTeleportTime = -Infinity;

    this.fireCd = 0;
    this.invuln = 0;             // invulnerabilidad breve tras un golpe por contacto
    this.sinceHit = 99;          // s desde el último daño recibido
    this.hitFlash = 0;
    this.shieldFlash = 0;
    this.accelX = 0; this.accelY = 0;
    this.alive = true;
  }

  // Vants prestados (simulador de la misión D1) para una nave que no los tiene.
  grantDrones(n) {
    if (this.drones) return;
    this.drones = new G.Drones(this, { max: n, deployTime: 6 });
  }

  get disabled() { return this.status.disabledT > 0; }   // escudo, torreta y vants fuera de servicio
  get emp() { return this.status.empT > 0; }             // boost, teletransporte, escudo Q y misiles bloqueados
  get boosting() { return this.boostT > 0; }

  // type: 'slow' {duration, mult} · 'disable' {duration} · 'emp' {duration} · 'pull' {duration, x, y, speed}
  applyStatus(type, o = {}) {
    const s = this.status;
    switch (type) {
      case 'slow':
        if (this.boosting) return false; // el boost libera de ralentizaciones
        s.slowT = Math.max(s.slowT, o.duration);
        s.slowMult = o.mult;
        break;
      case 'disable':
        s.disabledT = Math.max(s.disabledT, o.duration);
        this.shieldQT = 0;
        break;
      case 'emp':
        s.empT = Math.max(s.empT, o.duration);
        break;
      case 'pull':
        s.pullT = o.duration; s.pullX = o.x; s.pullY = o.y; s.pullSpeed = o.speed;
        break;
    }
    return true;
  }

  tickTimers(dt) {
    for (const k in this.cd) if (this.cd[k] > 0) this.cd[k] = Math.max(0, this.cd[k] - dt);
    const s = this.status;
    if (s.slowT > 0) s.slowT = Math.max(0, s.slowT - dt);
    if (s.disabledT > 0) s.disabledT = Math.max(0, s.disabledT - dt);
    if (s.empT > 0) s.empT = Math.max(0, s.empT - dt);
    if (s.pullT > 0) s.pullT = Math.max(0, s.pullT - dt);
    if (this.boostT > 0) this.boostT = Math.max(0, this.boostT - dt);
    if (this.dashCharges < this.dashMax) {
      this.dashT += dt;
      if (this.dashT >= G.data.abilities.dash.recharge) { this.dashT = 0; this.dashCharges++; }
    } else this.dashT = 0;
    if (this.shieldQT > 0) this.shieldQT = Math.max(0, this.shieldQT - dt);
    if (this.immuneT > 0) this.immuneT -= dt;
    if (this.invuln > 0) this.invuln -= dt;
    if (this.hitFlash > 0) this.hitFlash -= dt;
    if (this.shieldFlash > 0) this.shieldFlash -= dt;
    this.sinceHit += dt;
    if (this.dome) { this.dome.t -= dt; if (this.dome.t <= 0) this.dome = null; }
    this.speedMult = (s.slowT > 0 ? s.slowMult : 1) * this.parasiteMult * this.cargoMult * (this.vantSpeed || 1);
  }

  update(dt, game) {
    const input = game.input, U = G.util;
    this.prevX = this.x; this.prevY = this.y;
    this.tickTimers(dt);

    G.Abilities.handleInput(this, game);

    // --- Movimiento ---
    const s = this.status;
    let dvx, dvy, lim;
    if (s.pullT > 0) {
      // Atraído: el control se pierde y la nave va hacia el punto de atracción.
      const dx = s.pullX - this.x, dy = s.pullY - this.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d < 30) { s.pullT = 0; dvx = dvy = 0; lim = 0; }
      else { dvx = (dx / d) * s.pullSpeed - this.vx; dvy = (dy / d) * s.pullSpeed - this.vy; lim = Infinity; }
    } else {
      // Inercia: la velocidad se acerca a la objetivo con aceleración limitada; al invertir
      // la dirección la nave primero frena y luego acelera en sentido contrario.
      const A = G.data.abilities.boost;
      let maxV = this.maxSpeed * this.speedMult, acc = this.accel * this.speedMult;
      if (this.boosting) { maxV *= A.speedMult; acc *= A.accelMult; }
      const ax = input.axis();
      const n = G.vec.norm(ax.x, ax.y);
      if (n.x !== 0 || n.y !== 0) {
        const mag = Math.min(1, Math.hypot(ax.x, ax.y));   // joystick táctil: inclinación parcial = velocidad parcial (teclado = 1)
        dvx = n.x * maxV * mag - this.vx; dvy = n.y * maxV * mag - this.vy; lim = acc * dt;
      } else {
        dvx = -this.vx; dvy = -this.vy; lim = acc * G.data.shipCommon.idleBrake * dt;
      }
    }
    const dl = Math.sqrt(dvx * dvx + dvy * dvy);
    if (dl > lim) { dvx *= lim / dl; dvy *= lim / dl; }
    this.vx += dvx; this.vy += dvy;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.emitThrusters(dvx, dvy, lim, game);

    // --- Orientación: gira hacia el ratón con velocidad limitada. No afecta al movimiento. ---
    const target = Math.atan2(input.mouse.worldY - this.y, input.mouse.worldX - this.x);
    this.angle = U.turnTowards(this.angle, target, this.turnRate * dt);

    // --- Armas ---
    const interval = 1 / G.data.weapons.laserCannon.rate;
    this.fireCd -= dt;
    if (input.mouseDown(0) && !this.weaponsLocked) {
      while (this.fireCd <= 0) {
        G.PlayerWeapons.fireCannons(this, game);
        this.fireCd += interval;
      }
    } else if (this.fireCd < 0) {
      this.fireCd = 0;
    }
    if (!this.weaponsLocked) G.PlayerWeapons.updateMissiles(this, dt, game);
    if (this.sys.turret && !this.disabled) G.PlayerWeapons.updateTurret(this, dt, game);

    // --- Escudo pasivo (no regenera inhabilitado) ---
    if (this.shieldDelay > 0) this.shieldDelay -= dt;
    else if (!this.disabled && this.shield < this.shieldMax) this.shield = Math.min(this.shieldMax, this.shield + this.shieldRegen * dt);

    G.Abilities.updateRepair(this, dt, game);
    if (this.drones) this.drones.update(dt, game);
  }

  emitThrusters(dvx, dvy, lim, game) {
    const U = G.util;
    const accMag = Math.sqrt(dvx * dvx + dvy * dvy);
    if (!(accMag > 0.01 && accMag > lim * 0.5)) { this.accelX = this.accelY = 0; return; }
    this.accelX = dvx / accMag; this.accelY = dvy / accMag;
    const count = this.boosting ? 3 : 1;
    for (let i = 0; i < count; i++) {
      if (Math.random() > 0.8) continue;
      const px = this.x - this.accelX * 10 + U.rand(-3, 3);
      const py = this.y - this.accelY * 10 + U.rand(-3, 3);
      const sp = U.rand(80, 170) * (this.boosting ? 1.8 : 1);
      const col = this.boosting ? (Math.random() < 0.5 ? '#9fd8ff' : '#ffffff') : (Math.random() < 0.5 ? '#ffb45e' : '#7fc8ff');
      game.particles.emit(px, py, -this.accelX * sp + this.vx * 0.6, -this.accelY * sp + this.vy * 0.6,
        U.rand(0.15, 0.3), U.rand(2, 3.5), col, 'dot', 4);
    }
  }

  // contact = golpe por contacto (aplica invulnerabilidad breve).
  // dot = daño continuo (haces, parásitos): sin sacudidas fuertes en cada paso.
  // Devuelve true si el daño se aplicó.
  takeDamage(amount, game, contact, dot) {
    if (!this.alive || this.safe) return false;   // safe: misión terminada, la nave ya no recibe daño
    if (this.immuneT > 0 || this.shieldQT > 0) {
      if (this.shieldQT > 0) this.shieldFlash = 0.2;
      return false;
    }
    if (this.dome) {   // domo de Asil: absorbe el daño hasta agotarse
      this.dome.hp -= amount; this.shieldFlash = 0.2;
      if (this.dome.hp <= 0) this.dome = null;
      return false;
    }
    if (contact) {
      if (this.invuln > 0) return false;
      this.invuln = G.data.shipCommon.contactInvuln;
    }
    this.shieldDelay = G.data.shipCommon.shieldDelay;
    this.sinceHit = 0;

    const absorbed = this.disabled ? 0 : Math.min(this.shield, amount);
    this.shield -= absorbed;
    const rest = amount - absorbed;
    if (absorbed > 0) this.shieldFlash = 0.25;
    if (rest > 0) {
      this.hull -= rest * (1 - this.resist);
      if (!dot) G.Audio.play('hit', 0.1);
      if (dot) {
        game.hurtFlash = Math.max(game.hurtFlash, 0.35);
      } else {
        this.hitFlash = 0.12;
        game.hurtFlash = Math.min(1, game.hurtFlash + 0.5);
      }
    }
    if (dot) game.camera.shake(0.01);
    else game.camera.shake(rest > 0 ? 0.3 : 0.12);

    if (this.hull <= 0) {
      this.hull = 0;
      this.die(game);
    }
    return true;
  }

  die(game) {
    this.alive = false;
    this.vx = this.vy = 0;
    game.particles.explosion(this.x, this.y, 2.4, this.color);
    game.particles.explosion(this.x, this.y, 1.4, '#ffb45e');
    game.camera.shake(1);
    game.onPlayerDeath();
  }

  draw(ctx, alpha) {
    if (!this.alive) return;
    if (this.drones) this.drones.draw(ctx, alpha);
    const x = this.prevX + (this.x - this.prevX) * alpha;
    const y = this.prevY + (this.y - this.prevY) * alpha;

    ctx.save();
    ctx.translate(x, y);

    if (this.dome) {
      ctx.strokeStyle = `rgba(159,255,176,${0.35 + 0.4 * Math.min(1, this.dome.t)})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(0, 0, 34, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = 'rgba(159,255,176,0.08)'; ctx.fill();
    }
    // Escudo activable (Q)
    if (this.shieldQT > 0) {
      const pulse = 0.6 + 0.4 * Math.sin(this.shieldQT * 20);
      ctx.fillStyle = `rgba(150,230,255,${0.18 * pulse})`;
      ctx.strokeStyle = `rgba(190,245,255,${0.8 * pulse})`;
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, 30, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (this.shieldMax > 0 && this.shield > 0 && !this.disabled) {
      // Escudo pasivo
      const frac = this.shield / this.shieldMax;
      const a = 0.08 + 0.12 * frac + (this.shieldFlash > 0 ? this.shieldFlash * 2 : 0);
      ctx.strokeStyle = `rgba(120,220,255,${Math.min(0.9, a)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(0, 0, 24, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = `rgba(120,220,255,${Math.min(0.25, a * 0.25)})`;
      ctx.fill();
    }

    // Chispas eléctricas si está inhabilitada
    if (this.disabled) {
      ctx.strokeStyle = 'rgba(160,200,255,0.8)';
      ctx.lineWidth = 1;
      for (let i = 0; i < 2; i++) {
        const a = Math.random() * Math.PI * 2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 8, Math.sin(a) * 8);
        ctx.lineTo(Math.cos(a) * 18 + G.util.rand(-4, 4), Math.sin(a) * 18 + G.util.rand(-4, 4));
        ctx.stroke();
      }
    }
    // Anillo de atracción
    if (this.status.pullT > 0) {
      ctx.strokeStyle = 'rgba(255,80,120,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 20 + Math.random() * 3, 0, Math.PI * 2); ctx.stroke();
    }

    if ((this.invuln > 0 && Math.floor(this.invuln * 40) % 2 === 0) || this.immuneT > 0) ctx.globalAlpha = 0.5;
    ctx.rotate(this.angle);

    // Brillo del motor (parte trasera)
    ctx.fillStyle = this.boosting ? 'rgba(160,220,255,0.8)' : 'rgba(255,170,80,0.5)';
    ctx.beginPath(); ctx.arc(-10, 0, (this.boosting ? 6 : 4) + Math.random() * 1.5, 0, Math.PI * 2); ctx.fill();

    // Cañones
    const layout = G.data.cannonLayouts[this.cannons] || G.data.cannonLayouts[1];
    ctx.fillStyle = '#c8d4e8';
    for (const c of layout) ctx.fillRect(6, c.off - 1.2, 11, 2.4);

    // Casco
    ctx.fillStyle = this.hitFlash > 0 ? '#ffffff' : this.color;
    ctx.strokeStyle = '#eaf6ff';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(17, 0);
    ctx.lineTo(4, -5);
    ctx.lineTo(-4, -15);
    ctx.lineTo(-11, -13);
    ctx.lineTo(-7, -5);
    ctx.lineTo(-12, 0);
    ctx.lineTo(-7, 5);
    ctx.lineTo(-11, 13);
    ctx.lineTo(-4, 15);
    ctx.lineTo(4, 5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Lanzamisiles laterales
    if (this.sys.missiles) {
      ctx.fillStyle = '#ffb45e';
      ctx.fillRect(-4, -10, 6, 2.5);
      ctx.fillRect(-4, 7.5, 6, 2.5);
    }

    // Cabina
    ctx.fillStyle = '#1b2a4a';
    ctx.beginPath(); ctx.ellipse(3, 0, 5, 2.8, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(160,220,255,0.7)';
    ctx.beginPath(); ctx.ellipse(4, -0.8, 2, 1, 0, 0, Math.PI * 2); ctx.fill();

    // Torreta (gira por su cuenta)
    if (this.sys.turret) {
      ctx.rotate(this.turretAngle - this.angle);
      ctx.fillStyle = this.disabled ? '#5a5f6a' : '#ffe38f';
      ctx.fillRect(0, -1.5, 11, 3);
      ctx.beginPath(); ctx.arc(-3, 0, 4, 0, Math.PI * 2); ctx.fill();
    }

    ctx.restore();
  }
};
