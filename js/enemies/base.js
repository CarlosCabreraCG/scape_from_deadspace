// Enemigo genérico, definido por datos (G.data.enemies), una IA (G.AI) y una habilidad opcional (G.EnemyAbilities).
G.Enemy = class {
  constructor(defId, x, y, scale = 1, hpMult = 1) {
    this.setDef(defId);
    this.scale = scale;
    this.dmgScale = scale;
    this.maxHp = this.def.hp * scale * hpMult;
    this.hp = this.maxHp;
    this.credits = this.def.credits;
    this.research = this.def.research || 0;   // PI por baja (0 en las crías de nodrizas y jefes: no se pueden farmear)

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
    this.ab2 = {};      // estado de la segunda habilidad (def.ability2: nodrizas con haz o minas además de las crías)
    this.parent = null; // enemigo al que va pegado (torretas y Égida de las nodrizas); muere con él
    this.shieldHp = 0;  // escudo pasivo (legionarios espejo); se regenera tras unos segundos sin daño
    this.shieldMax = 0; this.shieldDelay = 0;
    this.shieldRegen = 0; // escudo/s (0 = 12 % del máximo)
    this.resist = 0;    // resistencia del casco (legionarios espejo)
    this.mirror = null; // copia de la nave del jugador (G.Mirror)
    this.shells = null; // caparazón que rodea a un núcleo de jefe
    // Campos que otros módulos rellenan después: declararlos aquí mantiene todos los enemigos con la misma forma
    // (si no, el motor los trata como objetos distintos y el acceso a sus propiedades se vuelve lento).
    this.kidGroup = -1;     // grupo de la nodriza que lo generó
    this.decoy = 0;         // señuelo de Asil: 0 sin decidir, 1 ignora, 2 la persigue
    this.owner = null;      // legionario dueño del vant
    this.orbitOff = 0; this.orbitA = 0;
    this.lg = null;         // estado de las habilidades del legionario
    this.legionCfg = null;
    this.stalk = null;      // estado del Acechador
    this.cir = null;        // estado del Cirial: { gen, state, t, k (tamaño), hp0 } (G.AI.cirial)
    this.wn = null;         // estado de la diana móvil (punto de origen y destino)
    this.shotI = 0;         // disparo en curso del patrón del arma (def.weapon.pattern)
    this.waitMult = 1;      // multiplicador del intervalo hasta el siguiente disparo (lo fija el patrón)
    this.markOn = false;    // Marcador activo
    this.holo = false;      // holograma del simulador
    this.wakeRadius = 0;    // distancia a la que despierta (0 = la de su definición)
    this.noSuicide = false; // aunque su tipo sea kamikaze, no muere al chocar (rebota): el primer Strain del nivel 1
    this.speedMult = 1;     // multiplicador de velocidad de esta unidad (el primer Strain del nivel 1 es lento)
    this.osc = this.def.osc || null;   // comportamiento oscilante perseguidor/precipitador (G.AI.oscillator); la misión puede sustituirlo
    this.mode = 0;          // 0 sin iniciar · 1 perseguidor · 2 precipitador
    this.catching = false;  // Mega-strain recuperando la distancia (def.osc.catchUp)
    this.modeT = 0;         // s que quedan de perseguidor
    this.rushLeft = 0;      // embestidas que le quedan en este turno de precipitador
    this.rushT = 0;         // s que quedan de la embestida en curso (rumbo fijo)
    this.rushCd = 0;        // s hasta poder embestir otra vez
    this.recoverT = 0;      // s con giro reducido tras una embestida
    this.hold = false;      // quieto, sin IA (lo mueve el guion: aparición del primer Strain)
    this.rock = null;       // asteroide en el que está escondido (Strain latente); null = a la vista
    this.ambient = false;   // sembrado al empezar en un asteroide (G.data.rockStrains)
    // Jefes (js/bosses/bossbase.js): el cuerpo es un enemigo "fantasma" (def.noHit) y las partes van pegadas (parent).
    this.bs = null;         // estado del jefe (fases, ataques, partes)
    this.bsOpts = null;     // ajustes de la misión sobre el jefe ({ passive })
    this.immune = false;    // las partes protegidas (núcleos cerrados) ignoran el daño
    this.open = false;      // núcleo abierto (vulnerable)
    this.damageMult = 1;    // multiplicador de daño recibido (placas que protegen al núcleo)
    this.awake = !this.def.dormant; // los dormidos (Matriz del nivel 2) despiertan al recibir daño o al acercarse el jugador
    this.target = null; // objetivo de misión en lugar del jugador (ver G.AI.targetOf)
    this.tag = null;    // etiqueta de misión (pasos killAll / boss)

    // Auras (se recalculan cada paso en Game.applyAuras)
    this.protectedBy = null;
    this.links = null;
    this.domedBy = null;                 // Égida cuya cúpula lo cubre en este paso
    this.guardHp = 0; this.guardT = 0;   // escudo de luz de una Égida: puntos y s que le quedan

    // Parásito
    this.attached = false;
    this.detachCd = 0;
    this.shakes = 0; this.shakeT = 0;   // Megaparásito: impulsos que ya lo han aflojado y s hasta que cuente el siguiente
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
    this.ghost = !!this.def.noHit;   // cuerpo de jefe: no recibe disparos (copia plana: se consulta en los bucles calientes)
  }

  // ¿Se ve? (los camuflados solo de cerca, escaneados o justo después de atacar/recibir daño)
  isVisible(game) {
    if (this.rock) return this.scanT > 0;   // escondido en un asteroide: solo se ve escaneado
    if (!this.def.stealth) return true;
    if (this.scanT > 0 || this.revealT > 0) return true;
    const p = game.player;
    return G.vec.dist(this.x, this.y, p.x, p.y) < this.def.revealRadius;
  }

  // Sale de su asteroide (Strain latente): despierta y se lanza hacia el jugador.
  emerge(game) {
    this.awake = true;
    if (!this.rock) return;
    if (this.rock.host === this) this.rock.host = null;
    this.rock = null;
    game.particles.burst(this.x, this.y, 8, 40, 180, 0.3, 2, '#c8b8a0', 'spark');
    this.face(game.player.x, game.player.y);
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

    // Acoplado a otro enemigo (torretas y Égida de las nodrizas): va en su casco y no se mueve solo.
    if (this.parent) {
      const P = this.parent;
      if (!P.alive) { this.die(game, false); return; }
      if (P.tag && !this.tag) this.tag = P.tag + 'Hijo';
      const c = Math.cos(P.angle), s = Math.sin(P.angle);
      this.x = P.x + this.offX * c - this.offY * s;
      this.y = P.y + this.offX * s + this.offY * c;
      this.vx = P.vx; this.vy = P.vy;
      if (!P.awake) return;
      G.AI[this.def.ai](this, dt, game);
      if (this.def.ability) this.runAbility(this.def.ability, 'ab', dt, game);
      return;
    }

    if (this.hold) { this.vx = this.vy = 0; this.speed = 0; return; }   // el guion lo mueve

    // Dormido (guardias de misión, nodrizas): quieto hasta que el jugador se acerca o lo dañan.
    if (!this.awake) {
      const p = game.player, wr = this.wakeRadius || (this.def.spawner && this.def.spawner.wakeRadius) || 700;
      if (p.alive && G.vec.dist(this.x, this.y, p.x, p.y) < wr) { this.awake = true; this.emerge(game); }
      else {
        this.vx *= 0.9; this.vy *= 0.9;
        this.x += this.vx * dt; this.y += this.vy * dt;
        return;
      }
    }

    G.AI[this.def.ai](this, dt, game);
    if (this.def.ability) G.EnemyAbilities[this.def.ability].update(this, dt, game);
    if (this.def.ability2 && this.alive) this.runAbility(this.def.ability2, 'ab2', dt, game);
    if (this.shieldMax > 0) {
      if (this.shieldDelay > 0) this.shieldDelay -= dt;
      else this.shieldHp = Math.min(this.shieldMax, this.shieldHp + (this.shieldRegen || this.shieldMax * 0.12) * dt);
    }
    if (!this.alive) return;
    this.x += this.vx * dt;
    this.y += this.vy * dt;

    if (this.def.trail && Math.random() < 0.5) {
      game.particles.emit(this.x - Math.cos(this.angle) * 8, this.y - Math.sin(this.angle) * 8,
        0, 0, 0.25, 2.5, this.def.color, 'dot', 0);
    }
  }

  // Ejecuta una habilidad guardando su estado en e[slot] (ab o ab2): las habilidades leen e.ab.
  runAbility(name, slot, dt, game) {
    const A = G.EnemyAbilities[name];
    if (!A) return;
    const keep = this.ab;
    this.ab = this[slot];
    A.update(this, dt, game);
    this[slot] = this.ab; this.ab = keep;
  }

  // ¿Lo hace inmune la cúpula de una Égida? No, si el jugador está dentro de la misma cúpula.
  isDomed(game) {
    const s = this.domedBy;
    return !!(s && s.alive && s.ab.domeT > 0 && !G.EnemyAbilities.aegis.inside(s, game.player.x, game.player.y));
  }

  takeDamage(amount, game, shared) {
    if (!this.alive || this.ghost) return;
    if (this.immune || this.isDomed(game)) { this.flash = 0.04; return; }
    if (this.def.aegis && !this.ab.helping) amount /= this.def.aegis.armor;   // Égida sin ayudar a nadie: coraza
    if (this.guardHp > 0) {             // escudo de luz de la Égida
      const abs = Math.min(this.guardHp, amount);
      this.guardHp -= abs; amount -= abs;
      if (amount <= 0) { this.flash = 0.05; this.awake = true; if (this.rock) this.emerge(game); return; }
    }
    const K = this.link;   // enlazado por Tesla: parte del daño pasa a los demás (una sola vez)
    if (!shared && K && game.time < K.until) {
      for (const o of K.group) if (o !== this && o.alive) o.takeDamage(amount * K.share, game, true);
    }
    amount *= this.damageMult;
    if (this.def.legion) amount = G.AI.legionHit(this, amount, game);
    if (this.shieldHp > 0) {            // escudo pasivo: absorbe primero
      const abs = Math.min(this.shieldHp, amount);
      this.shieldHp -= abs; amount -= abs; this.shieldDelay = 3;
      if (amount <= 0) { this.flash = 0.05; return; }
    }
    if (this.resist) amount *= 1 - this.resist;
    if (this.protectedBy && this.protectedBy.alive) amount *= 1 - this.protectedBy.def.aura.reduction;
    if (this.ab.openT > 0 && this.def.spawner) amount *= this.def.spawner.openDmg; // nodriza con las aberturas abiertas
    this.awake = true;
    if (this.rock) this.emerge(game);
    if (this.osc && game.strains) game.strains.alert(this);   // los Strains latentes cercanos lo notan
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
    const old = this.def, mult = old.onLowHp && old.onLowHp.hpMult;
    this.setDef(defId);
    if (mult) {   // el nuevo cuerpo llega con la vida completa de su tipo (x mult) y el comportamiento de los de su especie
      this.maxHp = this.def.hp * (this.maxHp / old.hp) * mult; this.hp = this.maxHp;
      this.osc = this.def.osc || null;
      if (this.osc) this.mode = 0;   // al azar: perseguidor o precipitador, como el resto
      this.credits = this.def.credits || this.credits;
    }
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
    if (this.def.aegis) G.EnemyAbilities.aegis.drop(this);
    game.particles.explosion(this.x, this.y, this.radius / 10, this.def.color);
    if (byPlayer) {
      game.credits += this.credits;
      game.kills++;
      const pi = this.holo ? 0 : Math.round(this.research * G.data.research.killMult);
      if (pi > 0) { game.research += pi; game.toast(`${this.def.name} destruido: +${pi} PI`, '#c99bff'); }
      if (game.killsByType && !this.holo) game.killsByType[this.defId] = (game.killsByType[this.defId] || 0) + 1;
    }
    // Cirial: deja una detonación retardada según su tamaño (también si lo mata el jugador demasiado cerca).
    const F = this.def.fuse, k = this.radius / this.def.radius;
    if (F) game.hazards.add({ type: 'blast', x: this.x, y: this.y, r: F.radius * k, dmg: F.dmg * k * this.dmgScale, t: F.delay, maxT: F.delay });
  }

  // Efectos de la habilidad (haces, rayos guía...) se dibujan aparte, por debajo de los enemigos.
  drawAbility(ctx, game) {
    const A = this.def.ability && G.EnemyAbilities[this.def.ability];
    if (A && A.draw) A.draw(ctx, this, game);
    const B = this.def.ability2 && G.EnemyAbilities[this.def.ability2];
    if (B && B.draw) { const keep = this.ab; this.ab = this.ab2; B.draw(ctx, this, game); this.ab = keep; }
  }

  draw(ctx, alpha, game) {
    if (this.rock && this.scanT <= 0) return;   // escondido en un asteroide
    const x = this.prevX + (this.x - this.prevX) * alpha;
    const y = this.prevY + (this.y - this.prevY) * alpha;
    const col = this.flash > 0 ? '#ffffff' : this.def.color;
    const hidden = !this.isVisible(game);

    ctx.save();
    ctx.translate(x, y);
    if (this.holo) ctx.globalAlpha = 0.55 + 0.15 * Math.sin(game.time * 20); // holograma del simulador
    if (hidden) {
      // Camuflado: solo un leve reflejo
      ctx.globalAlpha = 0.07 + 0.05 * Math.sin(game.time * 9 + this.x);
    } else {
      // Halo
      ctx.globalAlpha = 0.14;
      ctx.fillStyle = this.def.color;
      ctx.beginPath(); ctx.arc(0, 0, this.radius * 1.9, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = this.holo ? 0.6 : 1;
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

    // Nombre propio (legionarios) y escudo pasivo
    if (!hidden && this.def.title) {
      ctx.save();
      ctx.font = '11px Consolas, monospace'; ctx.textAlign = 'center';
      ctx.fillStyle = this.def.color;
      ctx.fillText(this.def.title, x, y - this.radius - 20);
      ctx.restore();
    }
    if (!hidden && this.guardHp > 0) {   // escudo de luz de la Égida: hexágono
      ctx.save();
      ctx.strokeStyle = '#bfe2ff'; ctx.fillStyle = 'rgba(111,183,255,0.18)'; ctx.lineWidth = 2.5;
      G.EnemyAbilities.aegis.hex(ctx, x, y, this.radius + 12); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    if (!hidden && this.shieldHp > 0) {
      ctx.save();
      ctx.strokeStyle = `rgba(120,200,255,${0.25 + 0.5 * this.shieldHp / this.shieldMax})`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(x, y, this.radius + 7, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    if (!hidden && this.lg && this.lg.shieldT > 0) {
      ctx.save();
      ctx.strokeStyle = 'rgba(160,230,255,0.9)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(x, y, this.radius + 10, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }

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
