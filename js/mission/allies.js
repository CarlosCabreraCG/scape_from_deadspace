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
  // Torpedo de Túnel (misión 6, Fase 8): vuela recto y despacio; las torretas del jefe pueden derribarlo.
  // Si llega al núcleo cuando está abierto, lo destruye; contra una placa o un núcleo cerrado se pierde.
  torpedo: { radius: 9, hp: 35, color: '#ffd36b', torpedo: { speed: 300, life: 4, dmg: 150 } },
  // Asil guionizada (misión 9): lucha junto al jugador. La invocación completa con la tecla C llega en la Fase 9.
  asil:    { radius: 18, hp: 1500, color: '#f0f4ff', follow: { dist: 240, speed: 380 },
    guns: { range: 850, dmg: 9, interval: 0.2, speed: 900, color: '#d8e8ff' },
    lance: { range: 950, dmg: 35, interval: 1.6, speed: 1100, color: '#9fffb0' } },
  // Caza del escuadrón humano (misión 17): acompaña al jugador y dispara.
  wing:    { radius: 14, hp: 300, color: '#8fd3ff', follow: { dist: 420, speed: 330 },
    guns: { range: 800, dmg: 8, interval: 0.28, speed: 800, color: '#8fd3ff' } },
  // Caza de escolta (misión 3): orbita alrededor de otro aliado (`guard`, p. ej. el Obregon) y dispara a los hostiles. Puede morir.
  escort:  { radius: 15, hp: 300, color: '#8fd3ff', follow: { dist: 230, speed: 420 },
    guns: { range: 850, dmg: 7, interval: 0.3, speed: 800, color: '#8fd3ff' } },
  // Estación con torretas aliadas (Halcón-3): dispara al enemigo más cercano dentro de `range`.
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
    this.lanceCd = 0;
    this.life = K.torpedo ? K.torpedo.life : 0;   // torpedo: segundos de vuelo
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
    if (K.torpedo) { this.updateTorpedo(dt, game, K.torpedo); return; }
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
    if (game.map && this.kind !== 'base') game.map.collideEnemy(this);
    this.fireGuns(dt, game);
  }

  // Lanza de luz de Asil: perfora a todos los enemigos de su línea (35 de daño a cada uno).
  fireLance(dt, game, L) {
    this.lanceCd -= dt;
    if (this.lanceCd > 0) return;
    let best = null, bd = L.range;
    for (const e of game.enemies) {
      if (!e.alive || e.holo || e.attached || e.ghost) continue;
      const d = G.vec.dist(this.x, this.y, e.x, e.y) - e.radius;
      if (d < bd) { bd = d; best = e; }
    }
    if (!best) { this.lanceCd = 0.2; return; }
    this.lanceCd = L.interval;
    const a = Math.atan2(best.y - this.y, best.x - this.x);
    const b = game.projectiles.spawn(this.x + Math.cos(a) * 24, this.y + Math.sin(a) * 24, a, L.speed, L.dmg, L.range * 1.2, 7, L.color, G.TEAM_PLAYER, 60);
    b.pierce = true;
    game.particles.emit(this.x + Math.cos(a) * 24, this.y + Math.sin(a) * 24, 0, 0, 0.15, 24, L.color, 'flash', 0);
  }

  // Vuelo del torpedo: recto, con estela; choca con asteroides, núcleos y cualquier parte del jefe.
  updateTorpedo(dt, game, T) {
    this.life -= dt;
    this.vx = Math.cos(this.angle) * T.speed; this.vy = Math.sin(this.angle) * T.speed;
    const x0 = this.x, y0 = this.y;
    this.x += this.vx * dt; this.y += this.vy * dt;
    game.particles.emit(this.x - Math.cos(this.angle) * 10, this.y - Math.sin(this.angle) * 10, 0, 0, 0.3, 5, '#ffb040', 'dot', 0);
    if (game.map && game.map.segmentHitsAsteroid(x0, y0, this.x, this.y, this.radius)) { this.detonate(game); return; }
    for (const e of game.enemies) {
      if (!e.alive || e.def.noHit || e.attached) continue;
      if (G.vec.dist(this.x, this.y, e.x, e.y) >= e.radius + this.radius) continue;
      if (e.def.role === 'core') {
        if (e.open) { game.toast('¡Impacto en el núcleo!', '#ffe38f'); e.die(game, true); }
        else game.toast('Núcleo cerrado: torpedo perdido', '#ff8a6a');
      } else {
        e.takeDamage(T.dmg, game);
      }
      this.detonate(game);
      return;
    }
    if (this.life <= 0) this.detonate(game);
  }

  detonate(game) {
    if (!this.alive) return;
    this.alive = false;
    game.particles.explosion(this.x, this.y, 2.2, '#ffb040');
    game.camera.shake(0.4);
  }

  // Torretas aliadas (kind con `guns`): disparan al enemigo vivo más cercano a su alcance.
  fireGuns(dt, game) {
    const K = G.data.allyKinds[this.kind], Gn = K && K.guns;
    if (K && K.lance && this.alive) this.fireLance(dt, game, K.lance);
    if (!Gn || !this.alive) return;
    this.gunCd -= dt;
    if (this.gunCd > 0) return;
    let best = null, bd = Gn.range;
    for (const e of game.enemies) {
      if (!e.alive || e.holo || e.attached) continue;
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
    if (this.kind === 'torpedo') {
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.moveTo(r * 1.6, 0); ctx.lineTo(-r, -r * 0.7); ctx.lineTo(-r * 0.5, 0); ctx.lineTo(-r, r * 0.7); ctx.closePath(); ctx.fill();
    } else if (this.kind === 'asil' || this.kind === 'wing' || this.kind === 'escort') {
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
