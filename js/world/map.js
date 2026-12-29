// Mapa del nivel: límites, asteroides, puntos de interés (POI), objetos recogibles y zonas exploradas.
G.WorldMap = class {
  constructor(def) {
    this.def = def;
    this.w = def.w;          // ZONA DE MISIÓN: (0,0)..(w,h). Los guiones de misión usan estas coordenadas.
    this.h = def.h;
    // Zona jugable = zona de misión + anillo explorable. La línea roja (difusa) es su borde.
    const W = G.data.world;
    this.cell = W.cell;
    this.margin = W.margin * W.cell;
    this.minX = -this.margin; this.minY = -this.margin;
    this.maxX = this.w + this.margin; this.maxY = this.h + this.margin;
    this.hardPad = W.hardPad;   // tope duro por fuera de la línea roja
    this.grid = new G.SpatialGrid(256);   // solo asteroides (estáticos: se rellena una vez)
    this.asteroids = [];
    // POI: hidden = no se dibuja hasta descubrirlo; scanOnly = solo lo descubre el escáner (no al acercarse); glow = brilla unos s tras cada pulso
    this.pois = (def.pois || []).map((p) => Object.assign({}, p, { discovered: !!p.discovered, t: Math.random() * 10, glowT: 0 }));
    this.pickups = [];
    for (const pk of def.pickups || []) this.addPickup(pk.kind, pk.x, pk.y, pk.value, pk.item, pk.hidden);
    this.generateAsteroids();
    this.generateOuterAsteroids();

    // Exploración (para el mapa grande): cuadros de 500 px sobre toda la zona jugable (origen en minX, minY).
    this.exploreCell = W.cell;
    this.ecols = Math.ceil((this.maxX - this.minX) / this.exploreCell);
    this.erows = Math.ceil((this.maxY - this.minY) / this.exploreCell);
    this.explored = new Uint8Array(this.ecols * this.erows);
    this._exploreT = 0;
    this._near = [];
    this.edgeWarning = false;
  }

  poi(id) { return this.pois.find((p) => p.id === id); }

  // hidden: no se ve ni se puede recoger hasta que lo revela el escaneo (muestras del nivel 2).
  // weak (con hidden): señal débil. El escaneo lejano solo marca una zona aproximada (pk.hint, durante pk.hintT s);
  // hay que escanear de cerca (< 450 px) para que aparezca de verdad (piezas Axion del nivel 4).
  addPickup(kind, x, y, value = 0, item = null, hidden = false, weak = false) {
    const pk = { kind, x, y, value, item, hidden: !!hidden, weak: !!weak, hint: null, hintT: 0, revealed: false, alive: true, bob: Math.random() * 6, scanT: 0 };
    this.pickups.push(pk);
    return pk;
  }

  // Quita los asteroides que tapan un punto (objetos de misión y anillos tienen que poder alcanzarse).
  clearAsteroids(x, y, r) {
    const keep = this.asteroids.filter((a) => G.vec.dist(a.x, a.y, x, y) > a.r + r);
    if (keep.length === this.asteroids.length) return;
    this.asteroids = keep;
    this.grid = new G.SpatialGrid(256);   // la rejilla de colisiones es estática: se rehace sin los retirados
    for (const ast of keep) this.grid.insert(ast);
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
      const rot = rng() * Math.PI * 2, spin = (rng() - 0.5) * 0.25;
      // Asteroides de hielo (misión 10): destructibles (HP 60) y sueltan cubos. Solo consumen rng() si el mapa los pide.
      const ice = A.iceFrac ? rng() < A.iceFrac : false;
      const ast = {
        x, y, r, radius: r * 0.92, verts, craters, rot, spin, ice, hp: ice ? 60 : Infinity,
        fill: ice ? `rgb(${shade + 10},${shade + 60},${shade + 90})` : `rgb(${shade},${shade - 8},${shade - 18})`,
        edge: ice ? 'rgb(200,240,255)' : `rgb(${shade + 40},${shade + 32},${shade + 20})`,
      };
      this.asteroids.push(ast);
      this.grid.insert(ast);
    }
  }

  // Asteroides del anillo exterior (fuera de la zona de misión). Usa su propia semilla para no alterar
  // la disposición de la zona de misión. Densidad y tope en G.data.world.
  generateOuterAsteroids() {
    const def = this.def, A = def.asteroids, W = G.data.world;
    if (!A || !A.count) return;
    const missionArea = this.w * this.h;
    const ringArea = (this.maxX - this.minX) * (this.maxY - this.minY) - missionArea;
    const total = Math.min(W.outerAsteroidMax, Math.round(A.count / missionArea * ringArea * W.outerAsteroidDensity));
    const rng = G.util.rng((def.seed || 1) + 7919);
    const near = [];
    let made = 0, tries = 0;
    while (made < total && tries < total * 20) {
      tries++;
      const x = this.minX + rng() * (this.maxX - this.minX), y = this.minY + rng() * (this.maxY - this.minY);
      if (x >= 0 && x <= this.w && y >= 0 && y <= this.h) continue;   // dentro de la zona de misión: ya generada
      const r = A.minR + (A.maxR - A.minR) * rng() * rng();
      if (x < this.minX + r + 50 || y < this.minY + r + 50 || x > this.maxX - r - 50 || y > this.maxY - r - 50) continue;
      this.grid.query(x, y, r + 100, near);
      let bad = false;
      for (const n of near) if (G.vec.dist(x, y, n.x, n.y) < n.r + r + 12) { bad = true; break; }
      if (bad) continue;
      const nv = 9 + Math.floor(rng() * 5), verts = [];
      for (let i = 0; i < nv; i++) { const a = (i / nv) * Math.PI * 2, rr = r * (0.82 + rng() * 0.28); verts.push(Math.cos(a) * rr, Math.sin(a) * rr); }
      const shade = 70 + Math.floor(rng() * 40);
      const rot = rng() * Math.PI * 2, spin = (rng() - 0.5) * 0.25;
      const ast = { x, y, r, radius: r * 0.92, verts, craters: [], rot, spin, ice: false, hp: Infinity,
        fill: `rgb(${shade},${shade - 8},${shade - 18})`, edge: `rgb(${shade + 40},${shade + 32},${shade + 20})` };
      this.asteroids.push(ast);
      this.grid.insert(ast);
      made++;
    }
  }

  // ¿Está dentro de la zona jugable (dentro de la línea roja)?
  inPlayable(x, y) { return x >= this.minX && x <= this.maxX && y >= this.minY && y <= this.maxY; }

  // Fichas coleccionables: posiciones deterministas en el anillo exterior. owned: ids ya conseguidos (no aparecen).
  placeTokens(mapId, owned) {
    const def = this.def, n = def.tokens === undefined ? G.data.world.tokensDefault : def.tokens;
    const rng = G.util.rng((def.seed || 1) + 31337);
    for (let i = 0; i < n; i++) {
      let x = 0, y = 0;
      for (let t = 0; t < 200; t++) {
        x = this.minX + 800 + rng() * (this.maxX - this.minX - 1600);
        y = this.minY + 800 + rng() * (this.maxY - this.minY - 1600);
        if (!(x >= -1000 && x <= this.w + 1000 && y >= -1000 && y <= this.h + 1000) && this.isFree(x, y, 60)) break;
      }
      const id = mapId + '#' + i;
      if (owned && owned.includes(id)) continue;
      const pk = this.addPickup('item', x, y, 1, 'ficha');
      pk.tokenId = id;
    }
  }

  // Depósitos de investigación ocultos en la zona de misión (posiciones deterministas; los revela el escaneo).
  placeResearch() {
    const def = this.def, D = G.data.research, n = def.research === undefined ? D.perMap : def.research;
    const rng = G.util.rng((def.seed || 1) + 4243);
    for (let i = 0; i < n; i++) {
      for (let t = 0; t < 100; t++) {
        const x = 200 + rng() * (this.w - 400), y = 200 + rng() * (this.h - 400);
        if (!this.isFree(x, y, 60)) continue;
        this.addPickup('research', x, y, D.value, null, true);
        break;
      }
    }
  }

  // Planos sueltos (visibles, al azar en cada salida). pool: [{ key, weight }] o null (sin planos).
  // Un mapa puede fijar sus huecos y probabilidad con `planSlots: { count, chance }`.
  placePlans(pool) {
    if (!pool || !pool.length) return;
    const P = G.data.plans, S = this.def.planSlots || { count: P.perMap, chance: P.mapChance };
    for (let i = 0; i < S.count; i++) {
      if (Math.random() >= S.chance) continue;
      for (let t = 0; t < 100; t++) {
        const x = 200 + Math.random() * (this.w - 400), y = 200 + Math.random() * (this.h - 400);
        if (!this.isFree(x, y, 60)) continue;
        this.addPickup('plan', x, y, 1, G.data.pickPlan(pool, Math.random()));
        break;
      }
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
      if (pk.hintT > 0) pk.hintT -= dt;
      if (!p.alive || (pk.hidden && !pk.revealed)) continue;
      const dx = p.x - pk.x, dy = p.y - pk.y, d = Math.sqrt(dx * dx + dy * dy);
      if (!game.canCollect(pk)) continue;   // p. ej. ya lleva 10 cubos de hielo
      if (d < 26) { pk.alive = false; game.collectPickup(pk); }
      else if (d < 150) { const s = 420 * dt / d; pk.x += dx * s; pk.y += dy * s; }
    }
    this.pickups = this.pickups.filter((pk) => pk.alive);

    // POIs: se descubren al acercarse
    for (const poi of this.pois) {
      poi.t += dt;
      if (poi.glowT > 0) poi.glowT -= dt;
      if (!poi.discovered && !poi.scanOnly && p.alive && G.vec.dist(p.x, p.y, poi.x, poi.y) < 700) game.discoverPoi(poi);
    }

    // Exploración
    this._exploreT -= dt;
    if (this._exploreT <= 0 && p.alive) {
      this._exploreT = 0.25;
      const c = this.exploreCell, R = 1000;
      const px = p.x - this.minX, py = p.y - this.minY;
      const x0 = Math.max(0, Math.floor((px - R) / c)), x1 = Math.min(this.ecols - 1, Math.floor((px + R) / c));
      const y0 = Math.max(0, Math.floor((py - R) / c)), y1 = Math.min(this.erows - 1, Math.floor((py + R) / c));
      for (let cy = y0; cy <= y1; cy++) {
        for (let cx = x0; cx <= x1; cx++) {
          if (G.vec.dist(px, py, (cx + 0.5) * c, (cy + 0.5) * c) < R + c * 0.5) this.explored[cy * this.ecols + cx] = 1;
        }
      }
    }

    this.edgeWarning = p.alive && !this.inPlayable(p.x, p.y);   // fuera de la línea roja
  }

  // --- Colisiones ---
  // Mantiene un objeto dentro de los límites. bounce: fracción de velocidad que rebota.
  clampToBounds(o, bounce = 0.3) {
    const r = o.radius || 0, pad = this.hardPad;
    const x0 = this.minX - pad + r, y0 = this.minY - pad + r, x1 = this.maxX + pad - r, y1 = this.maxY + pad - r;
    if (o.x < x0) { o.x = x0; if (o.vx < 0) o.vx = -o.vx * bounce; }
    if (o.y < y0) { o.y = y0; if (o.vy < 0) o.vy = -o.vy * bounce; }
    if (o.x > x1) { o.x = x1; if (o.vx > 0) o.vx = -o.vx * bounce; }
    if (o.y > y1) { o.y = y1; if (o.vy > 0) o.vy = -o.vy * bounce; }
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
      if (p.ramT > 0) {   // modo bala: el asteroide se rompe (el hielo suelta sus cubos)
        game.particles.explosion(a.x, a.y, a.radius / 30, '#c8b8a0');
        game.camera.shake(0.2);
        if (a.ice) this.damageAsteroid(a, Infinity, game); else this.removeAsteroid(a);
        continue;
      }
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

  // Primer asteroide que toca un proyectil (segmento), o null.
  hitAsteroid(x0, y0, x1, y1, r) {
    const mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
    const half = Math.abs(x1 - x0) + Math.abs(y1 - y0);
    const near = this.grid.query(mx, my, half + r + 100, this._near);
    for (const a of near) if (G.util.segCircle(x0, y0, x1, y1, a.x, a.y, a.radius + r)) return a;
    return null;
  }

  // Asteroide de hielo dañado por un disparo del jugador: al romperse suelta de 1 a 3 cubos.
  removeAsteroid(a) {
    this.asteroids = this.asteroids.filter((q) => q !== a);
    this.grid = new G.SpatialGrid(256);
    for (const q of this.asteroids) this.grid.insert(q);
  }

  damageAsteroid(a, dmg, game) {
    if (!a.ice) return;
    a.hp -= dmg;
    if (a.hp > 0) return;
    this.removeAsteroid(a);
    const n = 1 + Math.floor(Math.random() * 3);
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2, d = G.util.rand(0, a.r * 0.6);
      this.addPickup('item', a.x + Math.cos(ang) * d, a.y + Math.sin(ang) * d, 1, 'hielo');
    }
    game.particles.burst(a.x, a.y, 14, 40, 220, 0.5, 3, '#bfe8ff', 'spark');
    game.iceBroken = (game.iceBroken || 0) + 1;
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
    if (x < this.minX + r || y < this.minY + r || x > this.maxX - r || y > this.maxY - r) return false;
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
      if (poi.hidden && !poi.discovered) continue;
      if (poi.glow && !(poi.glowT > 0)) continue;
      G.PoiShapes[poi.kind](ctx, poi, time);
    }
    for (const a of this.asteroids) {
      if (a.x + a.r < v.x0 || a.x - a.r > v.x1 || a.y + a.r < v.y0 || a.y - a.r > v.y1) continue;
      this.drawAsteroid(ctx, a);
    }
    for (const pk of this.pickups) {
      const hx = pk.hint && pk.hintT > 0 ? pk.hint.x : pk.x, hy = pk.hint && pk.hintT > 0 ? pk.hint.y : pk.y;
      if (hx < v.x0 - 260 || hx > v.x1 + 260 || hy < v.y0 - 260 || hy > v.y1 + 260) continue;
      if (pk.hidden && !pk.revealed) {
        if (pk.hint && pk.hintT > 0) {   // señal débil: zona aproximada
          ctx.save();
          ctx.strokeStyle = `rgba(111,230,255,${Math.min(0.7, pk.hintT * 0.15)})`;
          ctx.lineWidth = 2; ctx.setLineDash([10, 10]);
          ctx.beginPath(); ctx.arc(pk.hint.x, pk.hint.y, 260, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
        continue;
      }
      this.drawPickup(ctx, pk);
    }
  }

  // Línea roja difusa en el borde de la zona jugable; por fuera, el espacio sin cobertura se oscurece.
  drawBounds(ctx, cam, v) {
    const x0 = this.minX, y0 = this.minY, x1 = this.maxX, y1 = this.maxY;
    ctx.fillStyle = 'rgba(60,0,10,0.35)';
    if (v.x0 < x0) ctx.fillRect(v.x0, v.y0, x0 - v.x0, v.y1 - v.y0);
    if (v.x1 > x1) ctx.fillRect(x1, v.y0, v.x1 - x1, v.y1 - v.y0);
    if (v.y0 < y0) ctx.fillRect(Math.max(x0, v.x0), v.y0, Math.min(x1, v.x1) - Math.max(x0, v.x0), y0 - v.y0);
    if (v.y1 > y1) ctx.fillRect(Math.max(x0, v.x0), y1, Math.min(x1, v.x1) - Math.max(x0, v.x0), v.y1 - y1);
    if (v.x0 > x0 + 400 && v.x1 < x1 - 400 && v.y0 > y0 + 400 && v.y1 < y1 - 400) return;   // lejos del borde
    // Borde difuso: varias pasadas anchas y tenues
    ctx.save();
    ctx.setLineDash([]);
    for (const [lw, a] of [[90, 0.05], [50, 0.08], [24, 0.12], [8, 0.18]]) {
      ctx.strokeStyle = `rgba(255,80,90,${a})`;
      ctx.lineWidth = lw;
      ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
    }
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
  // Esquirlas de metal: puntos que brillan unos segundos tras un pulso de escáner (poi.glowT).
  shard(ctx, poi, t) {
    const k = Math.min(1, poi.glowT / 1.5), rng = G.util.rng(G.util.hash2(poi.x, poi.y, 11));
    ctx.save();
    ctx.translate(poi.x, poi.y);
    for (let i = 0; i < 16; i++) {
      const a = rng() * Math.PI * 2, d = rng() * 170, s = 2 + rng() * 3;
      const tw = 0.55 + 0.45 * Math.sin(t * 6 + i * 1.7);
      const x = Math.cos(a) * d, y = Math.sin(a) * d;
      ctx.globalAlpha = k * 0.25 * tw;
      ctx.fillStyle = '#ffe38f';
      ctx.beginPath(); ctx.arc(x, y, s * 4, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = k * (0.6 + 0.4 * tw);
      ctx.fillStyle = '#fff6cf';
      ctx.beginPath(); ctx.arc(x, y, s, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
  },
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

  // Restos biológicos de Incursores (nivel 2): masa orgánica con venas luminosas.
  bio(ctx, poi, t) {
    const rng = G.util.rng(G.util.hash2(poi.x, poi.y, 11));
    ctx.save();
    ctx.translate(poi.x, poi.y);
    for (let i = 0; i < 9; i++) {
      const a = rng() * Math.PI * 2, d = rng() * 110, s = 14 + rng() * 26;
      ctx.fillStyle = i % 2 ? '#3a1a44' : '#4a2050';
      ctx.strokeStyle = '#b05ad0';
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(Math.cos(a) * d, Math.sin(a) * d, s, s * 0.6, a, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.globalAlpha = 0.4 + 0.3 * Math.sin(t * 2);
    ctx.fillStyle = '#e080ff';
    ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  },

  // Estación en ruinas (tras el colapso de Halley-9).
  ruin(ctx, poi, t) {
    const rng = G.util.rng(G.util.hash2(poi.x, poi.y, 3));
    ctx.save();
    ctx.translate(poi.x, poi.y);
    ctx.strokeStyle = '#ff9a6a';
    ctx.lineWidth = 2;
    for (let i = 0; i < 10; i++) {
      const a = rng() * Math.PI * 2, d = 40 + rng() * 260;
      ctx.save();
      ctx.translate(Math.cos(a) * d, Math.sin(a) * d);
      ctx.rotate(rng() * 6 + t * (rng() - 0.5) * 0.15);
      ctx.fillStyle = '#3c4656';
      ctx.fillRect(-30 - rng() * 30, -10, 60 + rng() * 40, 20);
      ctx.strokeRect(-30, -10, 60, 20);
      ctx.restore();
    }
    if (Math.sin(t * 7) > 0.5) {
      ctx.fillStyle = 'rgba(255,120,60,0.35)';
      ctx.beginPath(); ctx.arc(0, 0, 50, 0, Math.PI * 2); ctx.fill();
    }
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
