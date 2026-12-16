// Peligros de área:
//  vortex  : zona del Vórtice. Aviso de 1 s y después, mientras dura, el borde es un muro para el
//            jugador que esté dentro (no puede salir ni teletransportarse fuera). Desaparece si muere el Vórtice.
//  gravity : pozo de la mina gravitatoria. Ralentiza un 50 % y atrae al centro.
//  blast   : detonación retardada (Bulbo). Parpadea y explota dañando al jugador y a los vants.
G.Hazards = class {
  constructor() {
    this.list = [];
  }

  get count() { return this.list.length; }

  add(h) {
    h.alive = true;
    h.age = 0;
    if (h.type === 'vortex') { h.state = 'warn'; h.inside = false; }
    this.list.push(h);
    return h;
  }

  update(dt, game) {
    const p = game.player;
    for (const h of this.list) {
      if (!h.alive) continue;
      h.age += dt;
      const d = G.vec.dist(h.x, h.y, p.x, p.y);
      switch (h.type) {
        case 'vortex':
          if (!h.owner.alive) { h.alive = false; break; }
          if (h.state === 'warn') {
            h.warn -= dt;
            if (h.warn <= 0) { h.state = 'active'; h.inside = p.alive && d < h.r; }
          } else {
            h.t -= dt;
            if (h.t <= 0) { h.alive = false; break; }
            if (!p.alive) break;
            if (h.inside) {
              // Muro: el jugador no puede salir.
              const lim = h.r - p.hitRadius;
              if (d > lim) {
                const nx = (p.x - h.x) / d, ny = (p.y - h.y) / d;
                p.x = h.x + nx * lim; p.y = h.y + ny * lim;
                const vn = p.vx * nx + p.vy * ny;
                if (vn > 0) { p.vx -= 1.3 * vn * nx; p.vy -= 1.3 * vn * ny; }
              }
            } else if (d < h.r - p.hitRadius) {
              h.inside = true; // quien entra, queda atrapado
            }
          }
          break;
        case 'gravity':
          h.t -= dt;
          if (h.t <= 0) { h.alive = false; break; }
          if (p.alive && d < h.r && d > 1) {
            p.applyStatus('slow', { duration: 0.2, mult: h.slow });
            p.vx += ((h.x - p.x) / d) * h.pull * dt;
            p.vy += ((h.y - p.y) / d) * h.pull * dt;
          }
          break;
        case 'blast':
          h.t -= dt;
          if (h.t <= 0) {
            h.alive = false;
            game.particles.explosion(h.x, h.y, 2.2, '#ffd24a');
            game.particles.emit(h.x, h.y, 0, 0, 0.4, h.r, '#ffe9a0', 'ring', 0);
            game.camera.shake(0.35);
            if (p.alive && d < h.r + p.hitRadius) p.takeDamage(h.dmg, game, false);
            game.damageDronesInRadius(h.x, h.y, h.r, h.dmg);
          }
          break;
      }
    }
    this.list = this.list.filter((h) => h.alive);
  }

  // ¿Algún Vórtice activo impide teletransportarse a (x1,y1)?
  blocksTeleport(x1, y1, r) {
    for (const h of this.list) {
      if (h.type === 'vortex' && h.state === 'active' && h.inside && G.vec.dist(h.x, h.y, x1, y1) > h.r - r) return true;
    }
    return false;
  }

  draw(ctx, game) {
    const t = game.time;
    for (const h of this.list) {
      ctx.save();
      switch (h.type) {
        case 'vortex': {
          if (h.state === 'warn') {
            ctx.strokeStyle = `rgba(176,125,255,${0.4 + 0.4 * Math.sin(t * 20)})`;
            ctx.lineWidth = 2;
            ctx.setLineDash([12, 10]);
            ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2); ctx.stroke();
          } else {
            ctx.fillStyle = 'rgba(120,60,200,0.08)';
            ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = h.inside ? 'rgba(200,150,255,0.9)' : 'rgba(176,125,255,0.6)';
            ctx.lineWidth = 4;
            ctx.stroke();
            ctx.lineWidth = 1.5;
            ctx.strokeStyle = 'rgba(220,190,255,0.5)';
            for (let i = 0; i < 6; i++) {
              const a = t * 1.5 + (i / 6) * Math.PI * 2;
              ctx.beginPath(); ctx.arc(h.x, h.y, h.r - 10, a, a + 0.5); ctx.stroke();
            }
          }
          break;
        }
        case 'gravity': {
          const k = h.t / h.maxT;
          ctx.fillStyle = `rgba(110,60,180,${0.12 * k + 0.05})`;
          ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = `rgba(176,125,255,${0.6 * k})`;
          ctx.lineWidth = 1.5;
          for (let i = 0; i < 3; i++) {
            const rr = h.r * (1 - ((t * 0.8 + i / 3) % 1));
            ctx.beginPath(); ctx.arc(h.x, h.y, rr, 0, Math.PI * 2); ctx.stroke();
          }
          break;
        }
        case 'blast': {
          const blink = Math.sin(h.age * (12 + 30 * h.age)) > 0;
          ctx.strokeStyle = blink ? 'rgba(255,210,74,0.9)' : 'rgba(255,90,40,0.6)';
          ctx.lineWidth = 2;
          ctx.setLineDash([10, 8]);
          ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
          ctx.fillStyle = blink ? 'rgba(255,230,120,0.9)' : 'rgba(255,120,40,0.9)';
          ctx.beginPath(); ctx.arc(h.x, h.y, 12, 0, Math.PI * 2); ctx.fill();
          break;
        }
      }
      ctx.restore();
    }
  }
};
