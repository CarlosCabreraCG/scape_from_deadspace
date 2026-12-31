// Aliados de misión: cosas que hay que defender o escoltar (cápsulas de supervivientes, lanzaderas...).
// Los enemigos pueden tomarlos como objetivo (Enemy.target, ver G.AI.targetOf): los persiguen, les disparan y
// los embisten. El jugador no les hace daño. Viven en game.allies.
// Es la base de los `game.targets` que necesitarán las misiones de defensa y escolta de la Fase 7.
G.data = G.data || {};
G.data.allyKinds = {
  capsule: { radius: 22, hp: 300, color: '#9fffb0' },
  shuttle: { radius: 34, hp: 450, color: '#6fb7ff' },
  pod:     { radius: 16, hp: 220, color: '#ffd36b' },
  freighter: { radius: 38, hp: 700, color: '#d0b070' },
  // Asil (misión 9 e invocación con C): se queda pocos segundos, pero es devastadora.
  //   nova: onda que crece a `speed` hasta `radius` y daña una vez a todo lo que alcanza (rocas y placas incluidas).
  //   rays: hasta `count` rayos continuos, cada uno a un enemigo distinto (`dps` por rayo); como los misiles, atraviesan las rocas.
  asil:    { radius: 18, hp: 4000, color: '#f0f4ff', follow: { dist: 240, speed: 380 },
    nova: { interval: 0.9, radius: 750, speed: 1100, dmg: 130, color: '#d8e8ff' },
    rays: { count: 8, range: 1100, dps: 380, retarget: 0.2, color: '#9fffb0' } },
  // Caza del escuadrón humano (misión 17): acompaña al jugador y dispara.
  wing:    { radius: 14, hp: 300, color: '#8fd3ff', follow: { dist: 420, speed: 330 },
    guns: { range: 800, dmg: 8, interval: 0.28, speed: 800, color: '#8fd3ff' } },
  // Caza de escolta (misión 3): orbita alrededor de otro aliado (`guard`, p. ej. el Obregon) y dispara a los hostiles. Puede morir.
  escort:  { radius: 15, hp: 300, color: '#8fd3ff', follow: { dist: 230, speed: 420 },
    guns: { range: 850, dmg: 7, interval: 0.3, speed: 800, color: '#8fd3ff' } },
  // Estación con torretas aliadas (Módulo Kinsa): dispara al enemigo más cercano dentro de `range`.
  base:    { radius: 80, hp: 5000, color: '#9fffb0', guns: { range: 950, dmg: 11, interval: 0.16, speed: 800, color: '#9fffb0' } },
};

G.MissionAlly = class {
  // o: { id, kind, label, x, y, hp }
  constructor(o) {
    const K = G.data.allyKinds[o.kind] || G.data.allyKinds.capsule;
    this.id = o.id;
    this.kind = o.kind || 'capsule';
    this.label = o.label || 'Aliado';
    this.color = o.color || K.color;
    this.x = this.prevX = o.x; this.y = this.prevY = o.y;
    this.vx = 0; this.vy = 0;
    this.angle = o.angle || 0;
    this.radius = K.radius;
    this.hitRadius = K.radius;
    this.maxHp = this.hp = o.hp || K.hp;
    this.alive = true;
    this.docked = false;   // se fue sin daño (acoplada, a salvo)
    this.flash = 0;
    this.path = null; this.pathI = 0; this.speed = 0; this.leash = 650; this.waiting = false;
    this.warnT = 0;
    this.gunCd = 0;
    this.turrets = o.turrets || null;
    this.turretCd = this.turrets ? Array.from({ length: this.turrets.count }, (_, i) => i * 0.15) : null;
    this.spin = 0;   // rad/s: gira sobre su eje (recogida de la cápsula)
    this.novas = []; this.novaCd = 0.3;                 // ondas de Asil en curso: { x, y, r, dmg, hit }
    this.rayTargets = []; this.rayCd = 0;               // enemigos a los que alcanzan ahora sus rayos
    this.stay = o.stay || 0;                            // > 0: s que permanece antes de marcharse sola (con `stayMsg`)
    this.stayMsg = o.stayMsg || null;
    this.guard = o.guard || null;   // id del aliado al que escolta (si no, orbita al jugador)
    this.orbit = o.orbit !== undefined ? o.orbit : K.follow ? Math.random() * Math.PI * 2 : 0;   // seguidor (Asil, escuadrón): ángulo de su órbita
  }

  takeDamage(amount, game) {
    if (!this.alive) return;
    if (this.immune) return;   // inmune (animación de salida)
    this.hp -= amount;
    this.flash = 0.08;
    if (this.kind === 'asil') {   // Asil no muere: se retira herida (y entra en enfriamiento) o se recupera si está siempre presente
      if (this.hp <= 0) {
        this.hp = this.maxHp * 0.3;
        if (game.asil && game.asil.ally === this) game.asil.retire(game, 'Asil se retira herida', true);
        else this.leave(game, 'Asil se retira');
      }
      return;
    }
    if (this.warnT <= 0 && this.hp < this.maxHp * 0.5) { game.toast(`¡${this.label} en peligro!`, '#ff8a6a'); this.warnT = 8; }
    if (this.hp <= 0) {
      this.hp = 0;
      this.alive = false;
      game.particles.explosion(this.x, this.y, 2.2, this.color);
      game.particles.explosion(this.x, this.y, 1.3, '#ffb45e');
      game.camera.shake(0.5);
      if (this.kind === 'escort') game.toast(`${this.label} ha caído`, '#ff6a6a');
    }
  }

  // Sale de escena a salvo (acoplada o saltando).
  leave(game, msg) {
    if (!this.alive) return;
    this.alive = false;
    this.docked = true;
    game.particles.emit(this.x, this.y, 0, 0, 0.5, 60, this.color, 'ring', 0);
    game.particles.burst(this.x, this.y, 16, 60, 220, 0.5, 2, this.color, 'spark');
    if (msg) game.toast(msg, '#9fffb0');
  }

  update(dt, game) {
    this.prevX = this.x; this.prevY = this.y;
    if (this.flash > 0) this.flash -= dt;
    if (this.warnT > 0) this.warnT -= dt;
    const K = G.data.allyKinds[this.kind] || {};
    if (this.stay > 0 && (this.stay -= dt) <= 0) { this.leave(game, this.stayMsg); return; }
    if (K.follow) {
      // Orbita alrededor del jugador y dispara a los enemigos cercanos.
      const g0 = this.guard && game.ally(this.guard), p = g0 && g0.alive ? g0 : game.player;   // ancla: el aliado escoltado o el jugador
      this.orbit += dt * 0.7;
      const gx = p.x + Math.cos(this.orbit) * K.follow.dist, gy = p.y + Math.sin(this.orbit) * K.follow.dist;
      const dx = gx - this.x, dy = gy - this.y, d = Math.sqrt(dx * dx + dy * dy) || 1, sp = Math.min(K.follow.speed * (this.burst ? 4 : 1), d * 3);   // burst: motor de pulsos
      this.vx += ((dx / d) * sp - this.vx) * Math.min(1, dt * 3);
      this.vy += ((dy / d) * sp - this.vy) * Math.min(1, dt * 3);
      this.x += this.vx * dt; this.y += this.vy * dt;
      this.fireGuns(dt, game);
      this.angle = G.util.turnTowards(this.angle, this.gunAngle !== undefined && this.gunCd > 0 ? this.gunAngle : Math.atan2(this.vy, this.vx), 6 * dt);
      return;
    }
    if (!this.path || this.pathI >= this.path.length) { this.vx *= 0.95; this.vy *= 0.95; }
    else {
      // Escolta: avanza por la ruta si el jugador está cerca; si no, espera.
      const p = game.player, wp = this.path[this.pathI];
      this.waiting = !p.alive || G.vec.dist(p.x, p.y, this.x, this.y) > this.leash;
      const dx = wp.x - this.x, dy = wp.y - this.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      const sp = this.waiting ? 0 : this.speed;
      this.vx += ((dx / d) * sp - this.vx) * Math.min(1, dt * 2);
      this.vy += ((dy / d) * sp - this.vy) * Math.min(1, dt * 2);
      if (d < 60) this.pathI++;
      if (Math.hypot(this.vx, this.vy) > 10) this.angle = G.util.turnTowards(this.angle, Math.atan2(this.vy, this.vx), 1.5 * dt);
    }
    this.x += this.vx * dt; this.y += this.vy * dt;
    if (this.spin) this.angle += this.spin * dt;
    if (game.map && this.kind !== 'base') game.map.collideEnemy(this);
    this.fireGuns(dt, game);
    if (this.turrets) this.fireTurrets(dt, game);
  }

  // Posición de la torreta i (repartidas a lo largo del casco, giran con él).
  turretPos(i) {
    const off = (i - (this.turrets.count - 1) / 2) * this.radius * 1.3;
    return { x: this.x + Math.cos(this.angle) * off, y: this.y + Math.sin(this.angle) * off };
  }

  // Cada torreta dispara por su cuenta; si hay varios hostiles, no repiten objetivo.
  fireTurrets(dt, game) {
    const T = this.turrets, taken = [];
    if (!this.alive) return;
    for (let i = 0; i < T.count; i++) {
      this.turretCd[i] -= dt;
      if (this.turretCd[i] > 0) continue;
      const o = this.turretPos(i);
      let best = null, bd = T.range;
      for (const e of game.enemies) {
        if (!e.alive || e.holo || e.attached || e.rock || e.ghost || taken.includes(e)) continue;
        const d = G.vec.dist(o.x, o.y, e.x, e.y) - e.radius;
        if (d < bd) { bd = d; best = e; }
      }
      if (!best) { this.turretCd[i] = 0.15; continue; }
      taken.push(best);
      this.turretCd[i] = T.interval;
      const t = Math.max(0, bd + best.radius) / T.speed;
      const a = Math.atan2(best.y + best.vy * t - o.y, best.x + best.vx * t - o.x) + G.util.rand(-0.03, 0.03);
      game.projectiles.spawn(o.x, o.y, a, T.speed, T.dmg, T.range * 1.1, 3, T.color, G.TEAM_PLAYER, 14);
    }
  }

  // Armas de Asil: ondas destructivas en área y rayos continuos.
  fireAsil(dt, game, K) {
    const N = K.nova, R = K.rays, A = game.asil;
    const power = A && A.ally === this && A.mode === 'always' ? G.data.asil.alwaysPower : 1;
    const valid = (e) => e.alive && !e.holo && !e.attached && !e.ghost && !e.rock;

    // Ondas: solo se emiten si hay alguien a quien alcanzar.
    this.novaCd -= dt;
    if (this.novaCd <= 0) {
      if (game.enemies.some((e) => valid(e) && G.vec.dist(this.x, this.y, e.x, e.y) - e.radius < N.radius)) {
        this.novaCd = N.interval;
        this.novas.push({ x: this.x, y: this.y, r: this.radius, dmg: N.dmg * power, hit: new Set() });
        game.particles.emit(this.x, this.y, 0, 0, 0.2, 60, N.color, 'flash', 0);
        G.Audio.play('boom', 0.3, 0.6);
      } else this.novaCd = 0.15;
    }
    for (const w of this.novas) {
      w.r += N.speed * dt;
      for (const e of game.enemies) {
        if (!valid(e) || w.hit.has(e) || G.vec.dist(w.x, w.y, e.x, e.y) - e.radius > w.r) continue;
        w.hit.add(e);
        if (e.shells && G.Boss.covered(e, w.x, w.y, e.x, e.y, 1)) continue;   // el caparazón protege al núcleo
        e.takeDamage(w.dmg, game);
      }
    }
    this.novas = this.novas.filter((w) => w.r < N.radius);

    // Rayos: los enemigos más cercanos, uno por rayo.
    this.rayCd -= dt;
    if (this.rayCd <= 0) {
      this.rayCd = R.retarget;
      const list = [];
      for (const e of game.enemies) {
        if (!valid(e) || e.immune || e.def.missileThrough || e.isDomed(game)) continue;
        const d = G.vec.dist(this.x, this.y, e.x, e.y) - e.radius;
        if (d < R.range) list.push({ e, d });
      }
      list.sort((a, b) => a.d - b.d);
      this.rayTargets = list.slice(0, R.count).map((q) => q.e);
    }
    for (const e of this.rayTargets) {
      if (!e.alive) continue;
      e.takeDamage(R.dps * power * dt, game);
      if (Math.random() < 0.25) game.particles.emit(e.x, e.y, G.util.rand(-120, 120), G.util.rand(-120, 120), 0.25, 2.5, R.color, 'spark', 0);
    }
    this.rayTargets = this.rayTargets.filter((e) => e.alive);
    const first = this.rayTargets[0];
    this.gunCd = first ? 1 : 0;   // con objetivo, el casco mira hacia él
    if (first) this.gunAngle = Math.atan2(first.y - this.y, first.x - this.x);
  }

  drawAsil(ctx, x, y, time) {
    const K = G.data.allyKinds.asil, N = K.nova, R = K.rays;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (const w of this.novas) {
      const f = Math.max(0, 1 - w.r / N.radius);
      ctx.strokeStyle = N.color;
      ctx.globalAlpha = 0.25 * f + 0.05; ctx.lineWidth = 46;
      ctx.beginPath(); ctx.arc(w.x, w.y, Math.max(1, w.r - 20), 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = 0.5 + 0.5 * f; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, Math.PI * 2); ctx.stroke();
    }
    this.rayTargets.forEach((e, i) => {
      const k = 0.7 + 0.3 * Math.sin(time * 40 + i * 2);
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(e.x, e.y);
      ctx.strokeStyle = R.color;
      ctx.globalAlpha = 0.3; ctx.lineWidth = 14 * k; ctx.stroke();
      ctx.globalAlpha = 0.8; ctx.lineWidth = 5 * k; ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.globalAlpha = 1; ctx.lineWidth = 1.8; ctx.stroke();
    });
    ctx.restore();
  }

  // Torretas aliadas (kind con `guns`): disparan al enemigo vivo más cercano a su alcance.
  fireGuns(dt, game) {
    const K = G.data.allyKinds[this.kind], Gn = K && K.guns;
    if (K && K.nova && this.alive) this.fireAsil(dt, game, K);
    if (!Gn || !this.alive) return;
    this.gunCd -= dt;
    if (this.gunCd > 0) return;
    let best = null, bd = Gn.range;
    for (const e of game.enemies) {
      if (!e.alive || e.holo || e.attached || e.rock || e.ghost) continue;   // ghost: cuerpo de jefe (se apunta a sus partes)
      const d = G.vec.dist(this.x, this.y, e.x, e.y) - e.radius;
      if (d < bd) { bd = d; best = e; }
    }
    if (!best) { this.gunCd = 0.15; return; }
    this.gunCd = Gn.interval;
    const t = Math.max(0, bd + best.radius) / Gn.speed;   // puntería con anticipación
    const a = Math.atan2(best.y + best.vy * t - this.y, best.x + best.vx * t - this.x) + G.util.rand(-0.03, 0.03);
    const mx = this.x + Math.cos(a) * (this.radius * 0.8), my = this.y + Math.sin(a) * (this.radius * 0.8);
    game.projectiles.spawn(mx, my, a, Gn.speed, Gn.dmg, Gn.range * 1.1, 3, Gn.color, G.TEAM_PLAYER, 14);
    this.gunAngle = a;
  }

  draw(ctx, alpha, time) {
    if (!this.alive) return;
    const x = this.prevX + (this.x - this.prevX) * alpha, y = this.prevY + (this.y - this.prevY) * alpha;
    const col = this.flash > 0 ? '#ffffff' : this.color, r = this.radius;
    if (this.kind === 'asil') this.drawAsil(ctx, x, y, time);
    ctx.save();
    ctx.translate(x, y);
    ctx.globalAlpha = 0.12;
    ctx.fillStyle = this.color;
    ctx.beginPath(); ctx.arc(0, 0, r * 1.8, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.rotate(this.angle);
    ctx.fillStyle = '#2a3446';
    ctx.strokeStyle = col;
    ctx.lineWidth = 2;
    if (this.kind === 'asil' || this.kind === 'wing' || this.kind === 'escort') {
      ctx.fillStyle = '#2a3446';
      ctx.beginPath(); ctx.moveTo(r * 1.5, 0); ctx.lineTo(-r * 0.4, -r * 0.55); ctx.lineTo(-r * 1.1, -r * 1.2); ctx.lineTo(-r * 0.7, 0);
      ctx.lineTo(-r * 1.1, r * 1.2); ctx.lineTo(-r * 0.4, r * 0.55); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(-r * 0.1, 0, r * 0.25, 0, Math.PI * 2); ctx.fill();
    } else if (this.kind === 'base') {
      ctx.rotate(-this.angle);
      ctx.fillStyle = '#1f2c3a';
      ctx.beginPath();
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.2; ctx[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, r * 0.45, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = col;
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3 + 0.2; ctx.beginPath(); ctx.arc(Math.cos(a) * r * 0.9, Math.sin(a) * r * 0.9, 6, 0, Math.PI * 2); ctx.fill(); }
      ctx.rotate(this.angle);
    } else if (this.kind === 'freighter') {
      ctx.fillRect(-r, -r * 0.5, r * 2, r);
      ctx.strokeRect(-r, -r * 0.5, r * 2, r);
      ctx.fillStyle = col;
      ctx.fillRect(-r * 0.6, -r * 0.3, r * 0.5, r * 0.6); ctx.fillRect(r * 0.1, -r * 0.3, r * 0.5, r * 0.6);
    } else if (this.kind === 'shuttle') {
      ctx.beginPath();
      ctx.moveTo(r * 1.2, 0); ctx.lineTo(r * 0.3, -r * 0.55); ctx.lineTo(-r, -r * 0.6); ctx.lineTo(-r * 0.8, 0);
      ctx.lineTo(-r, r * 0.6); ctx.lineTo(r * 0.3, r * 0.55); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,180,90,0.8)';
      ctx.beginPath(); ctx.arc(-r * 0.95, 0, 5 + Math.random() * 2, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.65, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = col;
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(time * 4);
      ctx.beginPath(); ctx.arc(r * 0.4, 0, 4, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
    if (this.turrets) {
      ctx.fillStyle = this.turrets.color;
      for (let i = 0; i < this.turrets.count; i++) {
        const o = this.turretPos(i);
        ctx.beginPath(); ctx.arc(o.x, o.y, 7, 0, Math.PI * 2); ctx.fill();
      }
    }
    // Barra de vida
    const w = r * 2.4, f = Math.max(0, this.hp / this.maxHp);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x - w / 2, y - r - 14, w, 4);
    ctx.fillStyle = f > 0.35 ? '#5dff8a' : '#ff4a4a';
    ctx.fillRect(x - w / 2, y - r - 14, w * f, 4);
    ctx.font = '11px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = this.color;
    ctx.fillText(this.label, x, y - r - 22);
  }
};
