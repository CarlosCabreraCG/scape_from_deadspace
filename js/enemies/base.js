// Enemigo genérico, definido por datos (G.data.enemies), una IA (G.AI) y una habilidad opcional (G.EnemyAbilities).
G.Enemy = class {
  constructor(defId, x, y, scale = 1, hpMult = 1) {
    this.setDef(defId);
    this.scale = scale;
    this.dmgScale = scale;
    this.maxHp = this.def.hp * scale * hpMult;
    this.hp = this.maxHp;
    this.credits = this.def.credits;

    this.x = this.prevX = x;
    this.y = this.prevY = y;
    this.vx = 0; this.vy = 0;
    this.angle = 0;
    this.heading = 0;   // dirección de movimiento (IA chaser)
    this.speed = 0;
    this.alive = true;
    this.flash = 0;
    this.transformed = false;
    this.scanT = 0;     // > 0: marcado por el escaneo (visible en minimapa)
    this.moveMult = 1;  // las habilidades lo bajan mientras cargan/disparan
    this.ab = {};       // estado de la habilidad especial

    // Auras (se recalculan cada paso en Game.applyAuras)
    this.protectedBy = null;
    this.links = null;

    // Parásito
    this.attached = false;
    this.detachCd = 0;
    this.offX = 0; this.offY = 0;

    // Acechador
    this.revealT = 0;

    const w = this.def.weapon;
    this.fireCd = w ? G.util.rand(0.6, w.interval) : 0;
    this.burstLeft = 0; this.burstT = 0;
    this.orbitDir = Math.random() < 0.5 ? -1 : 1;
    this.orbitT = G.util.rand(1, 3);
  }

  setDef(defId) {
    this.defId = defId;
    this.def = G.data.enemies[defId];
    this.radius = this.def.radius;
  }

  // ¿Se ve? (los camuflados solo de cerca, escaneados o justo después de atacar/recibir daño)
  isVisible(game) {
    if (!this.def.stealth) return true;
    if (this.scanT > 0 || this.revealT > 0) return true;
    const p = game.player;
    return G.vec.dist(this.x, this.y, p.x, p.y) < this.def.revealRadius;
  }

  face(x, y) {
    this.angle = this.heading = Math.atan2(y - this.y, x - this.x);
  }

  update(dt, game) {
    this.prevX = this.x; this.prevY = this.y;
    if (this.flash > 0) this.flash -= dt;
    if (this.scanT > 0) this.scanT -= dt;
    if (this.revealT > 0) this.revealT -= dt;
    if (this.detachCd > 0) this.detachCd -= dt;

    // Parásito adherido: va pegado al casco.
    if (this.attached) {
      const p = game.player;
      this.x = p.x + this.offX; this.y = p.y + this.offY;
      this.vx = p.vx; this.vy = p.vy;
      this.angle = Math.atan2(-this.offY, -this.offX);
      return;
    }

    G.AI[this.def.ai](this, dt, game);
    if (this.def.ability) G.EnemyAbilities[this.def.ability].update(this, dt, game);
    if (!this.alive) return;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (this.def.trail && Math.random() < 0.5) {
      game.particles.emit(this.x - Math.cos(this.angle) * 8, this.y - Math.sin(this.angle) * 8,
        0, 0, 0.25, 2.5, this.def.color, 'dot', 0);
    }
  }

  takeDamage(amount, game) {
    if (!this.alive) return;
    if (this.protectedBy && this.protectedBy.alive) amount *= 1 - this.protectedBy.def.aura.reduction;
    this.hp -= amount;
    this.flash = 0.08;
    this.revealT = Math.max(this.revealT, 0.4);
    if (this.hp <= 0) { this.die(game, true); return; }

    // Mutación por vida baja (Espina -> Strain frenético)
    const low = this.def.onLowHp;
    if (low && !this.transformed && this.hp / this.maxHp < low.threshold) this.transform(low.transformTo, game);
  }

  transform(defId, game) {
    this.transformed = true;
    this.setDef(defId);
    const p = game.player;
    this.face(p.x, p.y);
    this.speed = this.def.speed * 0.4;
    game.particles.burst(this.x, this.y, 14, 60, 260, 0.4, 2, this.def.color, 'spark');
    game.particles.emit(this.x, this.y, 0, 0, 0.3, 26, this.def.color, 'ring', 0);
  }

  // byPlayer: true si lo mató el jugador (da créditos). Los kamikazes que impactan no dan créditos.
  die(game, byPlayer) {
    if (!this.alive) return;
    this.alive = false;
    this.attached = false;
    game.particles.explosion(this.x, this.y, this.radius / 10, this.def.color);
    if (byPlayer) {
      game.credits += this.credits;
      game.kills++;
    }
    // Bulbo: deja una detonación retardada (también si lo mata el jugador demasiado cerca).
    const F = this.def.fuse;
    if (F) game.hazards.add({ type: 'blast', x: this.x, y: this.y, r: F.radius, dmg: F.dmg * this.dmgScale, t: F.delay, maxT: F.delay });
  }

  // Efectos de la habilidad (haces, rayos guía...) se dibujan aparte, por debajo de los enemigos.
  drawAbility(ctx, game) {
    const A = this.def.ability && G.EnemyAbilities[this.def.ability];
    if (A && A.draw) A.draw(ctx, this, game);
  }

  draw(ctx, alpha, game) {
    const x = this.prevX + (this.x - this.prevX) * alpha;
    const y = this.prevY + (this.y - this.prevY) * alpha;
    const col = this.flash > 0 ? '#ffffff' : this.def.color;
    const hidden = !this.isVisible(game);

    ctx.save();
    ctx.translate(x, y);
    if (hidden) {
      // Camuflado: solo un leve reflejo
      ctx.globalAlpha = 0.07 + 0.05 * Math.sin(game.time * 9 + this.x);
    } else {
      // Halo
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = this.def.color;
      ctx.beginPath(); ctx.arc(0, 0, this.radius * 1.9, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      if (this.protectedBy && this.protectedBy.alive) {
        ctx.strokeStyle = 'rgba(111,183,255,0.6)';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(0, 0, this.radius + 5, 0, Math.PI * 2); ctx.stroke();
      }
      // Marca de escaneo
      if (this.scanT > 0) {
        ctx.strokeStyle = `rgba(110,230,255,${Math.min(0.8, this.scanT * 0.5)})`;
        ctx.lineWidth = 1.5;
        const r = this.radius + 7;
        for (let i = 0; i < 4; i++) {
          const a = i * Math.PI / 2 + Math.PI / 4;
          ctx.beginPath(); ctx.arc(0, 0, r, a - 0.35, a + 0.35); ctx.stroke();
        }
      }
    }

    ctx.rotate(this.angle);
    (G.EnemyShapes[this.def.shape] || G.EnemyShapes.blob)(ctx, this, col, game.time);
    ctx.restore();

    // Barra de vida si está dañado
    if (!hidden && this.hp < this.maxHp) {
      const w = this.radius * 2.2, frac = Math.max(0, this.hp / this.maxHp);
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(x - w / 2, y - this.radius - 9, w, 3);
      ctx.fillStyle = frac > 0.2 ? '#ffd36b' : '#ff4040';
      ctx.fillRect(x - w / 2, y - this.radius - 9, w * frac, 3);
    }
  }
};
