// Proyectiles con pool y colisión por segmento (no atraviesan objetivos aunque vayan rápido).
// team 0 = jugador (daña enemigos), team 1 = enemigos (daña al jugador). Sin fuego amigo entre enemigos.
G.TEAM_PLAYER = 0;
G.TEAM_ENEMY = 1;

G.Projectiles = class {
  constructor() {
    this.pool = new G.Pool(() => ({}));
    this._near = [];
  }

  get count() { return this.pool.active.length; }

  spawn(x, y, angle, speed, dmg, range, radius, color, team, length = 0) {
    const b = this.pool.obtain();
    b.x = b.prevX = x; b.y = b.prevY = y;
    b.dirX = Math.cos(angle); b.dirY = Math.sin(angle);
    b.vx = b.dirX * speed; b.vy = b.dirY * speed;
    b.life = range / speed;
    b.dmg = dmg; b.radius = radius; b.color = color; b.team = team; b.length = length;
    // Opcionales (se reinician porque los objetos del pool se reutilizan):
    b.effect = null;          // estado que aplica al jugador: { status, ...params }
    b.style = null;           // 'spore' | 'pulse' (dibujo)
    b.ignoreAttached = false; // los cañones y misiles del jugador no dañan a los parásitos adheridos
    b.pierce = false;         // lanza de luz de Asil: atraviesa a los enemigos (los daña una sola vez cada uno)
    b.hits = null;
    b.link = null;            // disparo de enlace: la nave que lo lanzó
    b.deflected = false;      // repelido por el Vórtice: ya no hace daño
    return b;
  }

  // Aplica el efecto de un proyectil enemigo al jugador.
  applyEffect(b, p, game) {
    const f = b.effect;
    if (!f) return;
    switch (f.status) {
      case 'slow':
        if (p.applyStatus('slow', { duration: f.duration, mult: f.mult })) game.toast('¡Ralentizado!', '#d4ff4a');
        break;
      case 'disable':
        p.applyStatus('disable', { duration: f.duration });
        game.toast('¡Sistemas inhabilitados!', '#9ab8ff');
        break;
      case 'pull':
        if (f.owner && f.owner.alive) p.applyStatus('pull', { duration: f.duration, x: f.owner.x, y: f.owner.y, speed: f.speed });
        break;
    }
  }

  update(dt, game) {
    const a = this.pool.active, near = this._near, U = G.util;
    for (let i = a.length - 1; i >= 0; i--) {
      const b = a[i];
      b.prevX = b.x; b.prevY = b.y;
      b.x += b.vx * dt; b.y += b.vy * dt;
      b.life -= dt;
      let dead = b.life <= 0;

      // Los asteroides detienen todos los proyectiles.
      if (!dead && game.map) {
        const ast = game.map.hitAsteroid(b.prevX, b.prevY, b.x, b.y, b.radius);
        if (ast) {
          if (ast.ice && b.team === G.TEAM_PLAYER && b.dmg > 0) game.map.damageAsteroid(ast, b.dmg, game);   // hielo: se rompe
          if (ast.host && b.team === G.TEAM_PLAYER && game.strains) game.strains.hitHost(ast);               // Strain escondido
          game.particles.burst(b.x, b.y, 4, 40, 160, 0.2, 2, ast.ice ? '#bfe8ff' : '#c8b8a0', 'spark');
          dead = true;
        }
      }

      if (!dead && b.team === G.TEAM_PLAYER) {
        const mx = (b.prevX + b.x) / 2, my = (b.prevY + b.y) / 2;
        const half = Math.abs(b.vx * dt) + Math.abs(b.vy * dt);
        game.grid.query(mx, my, half + b.radius + 40, near);
        for (let j = 0; j < near.length; j++) {
          const e = near[j];
          if (!e.alive || e.ghost || (e.attached && b.ignoreAttached)) continue;
          if (U.segCircle(b.prevX, b.prevY, b.x, b.y, e.x, e.y, e.radius + b.radius)) {
            if (e.shells && G.Boss.covered(e, b.prevX, b.prevY, b.x, b.y, b.radius)) continue;
            if (b.pierce) {   // perfora: daña una vez a cada enemigo y sigue
              if (!b.hits) b.hits = [];
              if (b.hits.includes(e)) continue;
              b.hits.push(e);
              e.takeDamage(b.dmg, game);
              game.particles.burst(b.x, b.y, 5, 60, 240, 0.22, 2, b.color, 'spark');
              continue;
            }
            if (b.link) G.PlayerWeapons.chain(e, b, game);
            else e.takeDamage(b.dmg, game);
            game.particles.burst(b.x, b.y, 5, 60, 240, 0.22, 2, b.color, 'spark');
            dead = true;
            break;
          }
        }
        // Los disparos del jugador detonan las minas.
        if (!dead) {
          for (const m of game.mines.list) {
            if (m.alive && Math.abs(m.x - b.x) < 60 && Math.abs(m.y - b.y) < 60 &&
                U.segCircle(b.prevX, b.prevY, b.x, b.y, m.x, m.y, m.radius + b.radius)) {
              game.mines.detonate(m, game);
              dead = true;
              break;
            }
          }
        }
      } else if (!dead && b.team === G.TEAM_ENEMY) {
        const p = game.player;
        // Los vants interceptan los disparos enemigos.
        const dr = p.drones;
        if (dr && p.alive) {
          for (const d of dr.list) {
            if (d.alive && U.segCircle(b.prevX, b.prevY, b.x, b.y, d.x, d.y, d.radius + b.radius)) {
              dr.damage(d, b.dmg, game);
              game.particles.burst(b.x, b.y, 5, 60, 200, 0.2, 2, '#8fffe0', 'spark');
              dead = true;
              break;
            }
          }
        }
        // Aliados de misión (cápsulas, lanzaderas): solo les afecta el daño, no los efectos.
        if (!dead && b.dmg > 0 && game.allies) {
          for (const al of game.allies) {
            if (al.alive && U.segCircle(b.prevX, b.prevY, b.x, b.y, al.x, al.y, al.hitRadius + b.radius)) {
              al.takeDamage(b.dmg, game);
              game.particles.burst(b.x, b.y, 5, 60, 200, 0.2, 2, b.color, 'spark');
              dead = true;
              break;
            }
          }
        }
        if (!dead && !b.deflected && p.alive && U.segCircle(b.prevX, b.prevY, b.x, b.y, p.x, p.y, p.hitRadius + b.radius)) {
          if (p.deflectChance && Math.random() < p.deflectChance) {   // Vórtice: el disparo rebota hacia fuera
            const speed = Math.hypot(b.vx, b.vy), a = Math.atan2(b.prevY - p.y, b.prevX - p.x);
            b.dirX = Math.cos(a); b.dirY = Math.sin(a);
            b.vx = b.dirX * speed; b.vy = b.dirY * speed;
            b.dmg = 0; b.effect = null; b.deflected = true;
            game.particles.burst(b.x, b.y, 5, 60, 200, 0.2, 2, p.color, 'spark');
            continue;
          }
          const hit = b.dmg > 0 ? p.takeDamage(b.dmg, game, false) : !(p.immuneT > 0 || p.shieldQT > 0);
          if (hit) this.applyEffect(b, p, game);
          game.particles.burst(b.x, b.y, 6, 60, 200, 0.25, 2, b.color, 'spark');
          dead = true;
        }
      }

      if (dead) this.pool.releaseAt(i);
    }
  }

  draw(ctx, alpha) {
    const a = this.pool.active;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (let i = 0; i < a.length; i++) {
      const b = a[i];
      const x = b.prevX + (b.x - b.prevX) * alpha;
      const y = b.prevY + (b.y - b.prevY) * alpha;
      if (b.length > 0) {
        // Rayo alargado (láser del jugador)
        const tx = x - b.dirX * b.length, ty = y - b.dirY * b.length;
        ctx.strokeStyle = b.color;
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = b.radius * 2.6;
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = b.radius * 0.9;
        ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(x, y); ctx.stroke();
      } else if (b.style === 'pulse') {
        // Pulso disruptor (Hidra): anillo eléctrico
        ctx.strokeStyle = b.color;
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.9;
        ctx.beginPath(); ctx.arc(x, y, b.radius * (0.8 + 0.3 * Math.random()), 0, Math.PI * 2); ctx.stroke();
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = b.color;
        ctx.beginPath(); ctx.arc(x, y, b.radius * 1.8, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(x, y, 2, 0, Math.PI * 2); ctx.fill();
      } else {
        // Orbe (disparo enemigo; las esporas son más grandes y "blandas")
        ctx.globalAlpha = b.style === 'spore' ? 0.5 : 0.35;
        ctx.fillStyle = b.color;
        ctx.beginPath(); ctx.arc(x, y, b.radius * 2, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.beginPath(); ctx.arc(x, y, b.radius, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff6e0';
        ctx.beginPath(); ctx.arc(x, y, b.radius * 0.45, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }
};
