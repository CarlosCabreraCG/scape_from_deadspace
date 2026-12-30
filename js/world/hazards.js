// Peligros de área:
//  vortex  : pozo del Vórtice. Aviso de 1 s y después atrae al centro al jugador y a los aliados que estén dentro, con una
//            fuerza que cae cada segundo (G.data.vortexPull). Sin barrera. Desaparece si muere el Vórtice.
//  gravity : pozo de la mina gravitatoria. Ralentiza un 50 % y atrae al centro.
//  blast   : detonación retardada (Cirial). Parpadea y explota dañando al jugador y a los vants.
G.Hazards = class {
  constructor() {
    this.list = [];
  }

  get count() { return this.list.length; }

  add(h) {
    h.alive = true;
    h.age = 0;
    if (h.type === 'vortex') { h.state = 'warn'; h.on = 0; h.k = 1; }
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
            if (h.warn <= 0) h.state = 'active';
          } else {
            h.t -= dt;
            if (h.t <= 0) { h.alive = false; break; }
            const V = G.data.vortexPull;
            h.on += dt;
            h.k = Math.pow(V.decay, Math.floor(h.on));
            if (p.alive && d < h.r && d > 1) { p.vx += ((h.x - p.x) / d) * V.pull * h.k * dt; p.vy += ((h.y - p.y) / d) * V.pull * h.k * dt; }
            for (const al of game.allies) {
              if (!al.alive || al.immune || al.kind === 'base') continue;
              const da = G.vec.dist(h.x, h.y, al.x, al.y);
              if (da >= h.r || da <= 1) continue;
              const step = Math.min(da, V.ally * h.k * dt);
              al.x += ((h.x - al.x) / da) * step; al.y += ((h.y - al.y) / da) * step;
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
            // Anillos que caen hacia el centro; más intensos cuanto mayor es la atracción.
            ctx.fillStyle = `rgba(120,60,200,${0.04 + 0.12 * h.k})`;
            ctx.beginPath(); ctx.arc(h.x, h.y, h.r, 0, Math.PI * 2); ctx.fill();
            ctx.strokeStyle = `rgba(200,150,255,${0.2 + 0.7 * h.k})`;
            ctx.lineWidth = 2;
            for (let i = 0; i < 4; i++) {
              const rr = h.r * (1 - ((t * (0.5 + h.k) + i / 4) % 1));
              ctx.beginPath(); ctx.arc(h.x, h.y, rr, 0, Math.PI * 2); ctx.stroke();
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
