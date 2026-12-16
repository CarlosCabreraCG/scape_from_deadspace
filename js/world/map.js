// Mapa del nivel: límites, asteroides, puntos de interés (POI), objetos recogibles y zonas exploradas.
G.WorldMap = class {
  constructor(def) {
    this.def = def;
    this.w = def.w;
    this.h = def.h;
    this.grid = new G.SpatialGrid(256);   // solo asteroides (estáticos: se rellena una vez)
    this.asteroids = [];
    this.pois = (def.pois || []).map((p) => Object.assign({}, p, { discovered: !!p.discovered, t: Math.random() * 10 }));
    this.pickups = [];
    for (const pk of def.pickups || []) this.addPickup(pk.kind, pk.x, pk.y, pk.value, pk.item);
    this.generateAsteroids();

    // Exploración (para el mapa grande): celdas de 500 px.
    this.exploreCell = 500;
    this.ecols = Math.ceil(this.w / this.exploreCell);
    this.erows = Math.ceil(this.h / this.exploreCell);
    this.explored = new Uint8Array(this.ecols * this.erows);
    this._exploreT = 0;
    this._near = [];
    this.edgeWarning = false;
  }

  poi(id) { return this.pois.find((p) => p.id === id); }

  addPickup(kind, x, y, value = 0, item = null) {
    const pk = { kind, x, y, value, item, alive: true, bob: Math.random() * 6, scanT: 0 };
    this.pickups.push(pk);
    return pk;
  }

  // --- Generación determinista de asteroides (en cúmulos + dispersos) ---
  generateAsteroids() {
    const def = this.def, A = def.asteroids;
    if (!A || !A.count) return;
    const rng = G.util.rng(def.seed || 1);
    const gauss = () => (rng() + rng() + rng() - 1.5) / 1.5;
    const centers = [];
    for (let i = 0; i < A.clusters; i++) centers.push({ x: rng() * this.w, y: rng() * this.h, s: 300 + rng() * 500 });
    const start = def.start || { x: this.w / 2, y: this.h / 2 };
    const near = [];

    let tries = 0;
    outer: while (this.asteroids.length < A.count && tries < A.count * 30) {
      tries++;
      let x, y;
      if (centers.length && rng() < 0.6) {
        const c = centers[Math.floor(rng() * centers.length)];
        x = c.x + gauss() * c.s;
        y = c.y + gauss() * c.s;
      } else {
        x = rng() * this.w;
        y = rng() * this.h;
      }
      const r = A.minR + (A.maxR - A.minR) * rng() * rng(); // más pequeños que grandes
      if (x < r + 50 || y < r + 50 || x > this.w - r - 50 || y > this.h - r - 50) continue;
      if (G.vec.dist(x, y, start.x, start.y) < 700) continue;
      for (const p of this.pois) if (G.vec.dist(x, y, p.x, p.y) < 380 + r) continue outer;
      this.grid.query(x, y, r + 100, near);
      for (const n of near) if (G.vec.dist(x, y, n.x, n.y) < n.r + r + 12) continue outer;

      // Polígono irregular
      const nv = 9 + Math.floor(rng() * 5), verts = [];
      for (let i = 0; i < nv; i++) {
        const a = (i / nv) * Math.PI * 2;
        const rr = r * (0.82 + rng() * 0.28);
        verts.push(Math.cos(a) * rr, Math.sin(a) * rr);
      }
      const craters = [];
      const nc = Math.floor(rng() * 3);
      for (let i = 0; i < nc; i++) craters.push((rng() - 0.5) * r, (rng() - 0.5) * r, r * (0.12 + rng() * 0.15));
      const shade = 70 + Math.floor(rng() * 40);
      const ast = {
        x, y, r, radius: r * 0.92, verts, craters,
        rot: rng() * Math.PI * 2, spin: (rng() - 0.5) * 0.25,
        fill: `rgb(${shade},${shade - 8},${shade - 18})`,
        edge: `rgb(${shade + 40},${shade + 32},${shade + 20})`,
      };
      this.asteroids.push(ast);
      this.grid.insert(ast);
    }
  }

  // --- Actualización ---
  update(dt, game) {
    for (const a of this.asteroids) a.rot += a.spin * dt;
    const p = game.player;

    // Objetos recogibles: imán y recogida
    for (const pk of this.pickups) {
      if (!pk.alive) continue;
      pk.bob += dt;
      if (pk.scanT > 0) pk.scanT -= dt;
      if (!p.alive) continue;
      const dx = p.x - pk.x, dy = p.y - pk.y, d = Math.sqrt(dx * dx + dy * dy);
      if (d < 26) { pk.alive = false; game.collectPickup(pk); }
      else if (d < 150) { const s = 420 * dt / d; pk.x += dx * s; pk.y += dy * s; }
    }
    this.pickups = this.pickups.filter((pk) => pk.alive);

    // POIs: se descubren al acercarse
    for (const poi of this.pois) {
      poi.t += dt;
      if (!poi.discovered && p.alive && G.vec.dist(p.x, p.y, poi.x, poi.y) < 700) game.discoverPoi(poi);
    }

    // Exploración
    this._exploreT -= dt;
    if (this._exploreT <= 0 && p.alive) {
      this._exploreT = 0.25;
      const c = this.exploreCell, R = 1000;
      const x0 = Math.max(0, Math.floor((p.x - R) / c)), x1 = Math.min(this.ecols - 1, Math.floor((p.x + R) / c));
      const y0 = Math.max(0, Math.floor((p.y - R) / c)), y1 = Math.min(this.erows - 1, Math.floor((p.y + R) / c));
      for (let cy = y0; cy <= y1; cy++) {
        for (let cx = x0; cx <= x1; cx++) {
          if (G.vec.dist(p.x, p.y, (cx + 0.5) * c, (cy + 0.5) * c) < R + c * 0.5) this.explored[cy * this.ecols + cx] = 1;
        }
      }
    }

    this.edgeWarning = p.alive && (p.x < 400 || p.y < 400 || p.x > this.w - 400 || p.y > this.h - 400);
  }

  // --- Colisiones ---
  // Mantiene un objeto dentro de los límites. bounce: fracción de velocidad que rebota.
  clampToBounds(o, bounce = 0.3) {
    const r = o.radius || 0;
    if (o.x < r) { o.x = r; if (o.vx < 0) o.vx = -o.vx * bounce; }
    if (o.y < r) { o.y = r; if (o.vy < 0) o.vy = -o.vy * bounce; }
    if (o.x > this.w - r) { o.x = this.w - r; if (o.vx > 0) o.vx = -o.vx * bounce; }
    if (o.y > this.h - r) { o.y = this.h - r; if (o.vy > 0) o.vy = -o.vy * bounce; }
  }

  // Jugador contra asteroides: lo saca, rebota y aplica daño si el choque es fuerte.
  collidePlayer(p, game) {
    this.clampToBounds(p);
    const near = this.grid.query(p.x, p.y, p.hitRadius + 100, this._near);
    for (const a of near) {
      const dx = p.x - a.x, dy = p.y - a.y;
      const min = a.radius + p.hitRadius;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 1, nx = dx / d, ny = dy / d;
      p.x = a.x + nx * min; p.y = a.y + ny * min;
      const vn = p.vx * nx + p.vy * ny;
      if (vn < 0) {
        p.vx -= 1.4 * vn * nx; p.vy -= 1.4 * vn * ny;
        const impact = -vn;
        game.particles.burst(a.x + nx * a.radius, a.y + ny * a.radius, 6, 40, 160, 0.3, 2, '#c8b8a0', 'spark');
        if (impact > 220) p.takeDamage((impact - 220) * 0.08, game, true);
      }
    }
  }

  // Enemigos contra asteroides y límites (solo se les empuja fuera).
  collideEnemy(e) {
    this.clampToBounds(e, 0.5);
    const near = this.grid.query(e.x, e.y, e.radius + 100, this._near);
    for (const a of near) {
      const dx = e.x - a.x, dy = e.y - a.y;
      const min = a.radius + e.radius;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 1;
      e.x = a.x + (dx / d) * min;
      e.y = a.y + (dy / d) * min;
    }
  }

  // ¿Un proyectil (segmento) choca con un asteroide?
  segmentHitsAsteroid(x0, y0, x1, y1, r) {
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const half = Math.abs(x1 - x0) + Math.abs(y1 - y0);
    const near = this.grid.query(mx, my, half + r + 100, this._near);
    for (const a of near) if (G.util.segCircle(x0, y0, x1, y1, a.x, a.y, a.radius + r)) return true;
    return false;
  }

  // Fracción [0,1] del segmento (x0,y0)-(x1,y1) recorrida antes de chocar con un asteroide (1 = sin choque).
  // La usan los haces (Lumen) y las comprobaciones de línea de visión.
  raycast(x0, y0, x1, y1) {
    const dx = x1 - x0, dy = y1 - y0, len2 = dx * dx + dy * dy;
    if (len2 < 1e-6) return 1;
    const half = Math.sqrt(len2) / 2;
    const near = this.grid.query((x0 + x1) / 2, (y0 + y1) / 2, half + 100, this._near);
    let best = 1;
    for (const a of near) {
      // Intersección rayo-círculo: |o + t·d - c|² = r²
      const fx = x0 - a.x, fy = y0 - a.y;
      const b = fx * dx + fy * dy, c = fx * fx + fy * fy - a.radius * a.radius;
      if (c <= 0) return 0; // el origen está dentro
      const disc = b * b - len2 * c;
      if (disc < 0) continue;
      const t = (-b - Math.sqrt(disc)) / len2;
      if (t >= 0 && t < best) best = t;
    }
    return best;
  }

  // ¿Un punto está libre de asteroides?
  isFree(x, y, r) {
    if (x < r || y < r || x > this.w - r || y > this.h - r) return false;
    const near = this.grid.query(x, y, r + 100, this._near);
    for (const a of near) if (G.vec.dist(x, y, a.x, a.y) < a.radius + r) return false;
    return true;
  }

  // --- Dibujo ---
  draw(ctx, cam, time) {
    const v = cam.visibleRect(150);
    this.drawBounds(ctx, cam, v);
    for (const poi of this.pois) {
      if (poi.x < v.x0 - 300 || poi.x > v.x1 + 300 || poi.y < v.y0 - 300 || poi.y > v.y1 + 300) continue;
      G.PoiShapes[poi.kind](ctx, poi, time);
    }
    for (const a of this.asteroids) {
      if (a.x + a.r < v.x0 || a.x - a.r > v.x1 || a.y + a.r < v.y0 || a.y - a.r > v.y1) continue;
      this.drawAsteroid(ctx, a);
    }
    for (const pk of this.pickups) {
      if (pk.x < v.x0 || pk.x > v.x1 || pk.y < v.y0 || pk.y > v.y1) continue;
      this.drawPickup(ctx, pk);
    }
  }

  drawBounds(ctx, cam, v) {
    // Zona exterior oscurecida
    ctx.fillStyle = 'rgba(60,0,10,0.35)';
    if (v.x0 < 0) ctx.fillRect(v.x0, v.y0, -v.x0, v.y1 - v.y0);
    if (v.x1 > this.w) ctx.fillRect(this.w, v.y0, v.x1 - this.w, v.y1 - v.y0);
    if (v.y0 < 0) ctx.fillRect(Math.max(0, v.x0), v.y0, Math.min(this.w, v.x1) - Math.max(0, v.x0), -v.y0);
    if (v.y1 > this.h) ctx.fillRect(Math.max(0, v.x0), this.h, Math.min(this.w, v.x1) - Math.max(0, v.x0), v.y1 - this.h);
    // Borde
    ctx.save();
    ctx.strokeStyle = 'rgba(255,80,90,0.55)';
    ctx.lineWidth = 3;
    ctx.setLineDash([24, 16]);
    ctx.strokeRect(0, 0, this.w, this.h);
    ctx.restore();
  }

  drawAsteroid(ctx, a) {
    ctx.save();
    ctx.translate(a.x, a.y);
    ctx.rotate(a.rot);
    ctx.fillStyle = a.fill;
    ctx.strokeStyle = a.edge;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    const v = a.verts;
    ctx.moveTo(v[0], v[1]);
    for (let i = 2; i < v.length; i += 2) ctx.lineTo(v[i], v[i + 1]);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Sombra lateral para dar volumen
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.arc(a.r * 0.25, a.r * 0.25, a.r * 0.7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    const c = a.craters;
    for (let i = 0; i < c.length; i += 3) { ctx.beginPath(); ctx.arc(c[i], c[i + 1], c[i + 2], 0, Math.PI * 2); ctx.fill(); }
    ctx.restore();
  }

  drawPickup(ctx, pk) {
    const st = G.data.pickupStyle[pk.kind];
    const y = pk.y + Math.sin(pk.bob * 3) * 3;
    ctx.save();
    ctx.translate(pk.x, y);
    ctx.globalAlpha = 0.25;
    ctx.fillStyle = st.color;
    ctx.beginPath(); ctx.arc(0, 0, 16, 0, Math.PI * 2); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.rotate(pk.bob * 1.5);
    ctx.strokeStyle = st.color;
    ctx.lineWidth = 2;
    ctx.strokeRect(-7, -7, 14, 14);
    ctx.rotate(-pk.bob * 1.5);
    ctx.fillStyle = st.color;
    ctx.font = 'bold 12px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(st.label, 0, 1);
    ctx.restore();
  }
};

// Dibujo de los puntos de interés en el mundo.
G.PoiShapes = {
  wreck(ctx, poi, t) {
    const rng = G.util.rng(G.util.hash2(poi.x, poi.y, 7));
    ctx.save();
    ctx.translate(poi.x, poi.y);
    for (let i = 0; i < 14; i++) {
      const a = rng() * Math.PI * 2, d = rng() * 140, s = 6 + rng() * 22;
      ctx.save();
      ctx.translate(Math.cos(a) * d, Math.sin(a) * d);
      ctx.rotate(rng() * Math.PI * 2 + t * (rng() - 0.5) * 0.2);
      ctx.fillStyle = i % 3 ? '#5b6474' : '#7a8496';
      ctx.strokeStyle = '#9aa6bb';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-s, -s * 0.3); ctx.lineTo(s * 0.6, -s * 0.5); ctx.lineTo(s, s * 0.2); ctx.lineTo(-s * 0.4, s * 0.45);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.restore();
    }
    // Luz de emergencia parpadeante
    if (Math.sin(t * 5) > 0.3) {
      ctx.fillStyle = 'rgba(255,60,60,0.9)';
      ctx.beginPath(); ctx.arc(10, -6, 3, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = 'rgba(255,60,60,0.2)';
      ctx.beginPath(); ctx.arc(10, -6, 14, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  },

  beacon(ctx, poi, t) {
    ctx.save();
    ctx.translate(poi.x, poi.y);
    ctx.strokeStyle = '#ffd36b';
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.5 * (1 - ((t * 0.6) % 1));
    ctx.beginPath(); ctx.arc(0, 0, 20 + ((t * 0.6) % 1) * 90, 0, Math.PI * 2); ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#4a4f5c';
    ctx.fillRect(-10, -10, 20, 20);
    ctx.strokeStyle = '#ffd36b';
    ctx.strokeRect(-10, -10, 20, 20);
    ctx.fillStyle = '#ffd36b';
    ctx.beginPath(); ctx.arc(0, 0, 4, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },

  jump(ctx, poi, t) {
    ctx.save();
    ctx.translate(poi.x, poi.y);
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      ctx.strokeStyle = `rgba(110,180,255,${0.25 + i * 0.15})`;
      ctx.lineWidth = 3 + i;
      ctx.beginPath();
      ctx.arc(0, 0, 90 + i * 18, t * (0.6 + i * 0.3), t * (0.6 + i * 0.3) + Math.PI * 1.4);
      ctx.stroke();
    }
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 80);
    g.addColorStop(0, 'rgba(140,200,255,0.35)');
    g.addColorStop(1, 'rgba(140,200,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, 80, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },

  station(ctx, poi, t) {
    ctx.save();
    ctx.translate(poi.x, poi.y);
    ctx.rotate(t * 0.05);
    ctx.fillStyle = '#3c4656';
    ctx.strokeStyle = '#9fffb0';
    ctx.lineWidth = 2;
    ctx.fillRect(-120, -14, 240, 28); ctx.strokeRect(-120, -14, 240, 28);
    ctx.fillRect(-14, -120, 28, 240); ctx.strokeRect(-14, -120, 28, 240);
    ctx.beginPath(); ctx.arc(0, 0, 45, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#6fe6ff';
    for (const [x, y] of [[-110, 0], [110, 0], [0, -110], [0, 110]]) {
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 3 + x + y);
      ctx.fillRect(x - 6, y - 6, 12, 12);
    }
    ctx.restore();
  },
};
