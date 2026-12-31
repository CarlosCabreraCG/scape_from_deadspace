// Carga por cuadros: solo los 11 × 11 cuadros (500 px) alrededor del jugador (y de sus aliados) se procesan.
//  - Enemigos PERENNES (de misión: con etiqueta, jefes, partes de jefe, legionarios) fuera de los cuadros cargados
//    quedan congelados en su sitio (siguen en game.enemies para que la misión los cuente) y se reactivan al volver.
//  - Enemigos SIMPLES (generados por el sistema) fuera de los cuadros pasan a la memoria `dormant`.
//    Si la memoria supera G.data.world.maxDormant se borran primero los más lejanos del jugador.
//  - Cuadros nuevos del anillo exterior se "pueblan" una vez (créditos, reparación, enemigos), de forma determinista.
//  - Línea roja: al cruzarla hay `graceSec` segundos para volver; después un piloto automático devuelve la nave.
G.Chunks = class {
  constructor(game) {
    this.game = game;
    this.cfg = G.data.world;
    this.dormant = [];            // enemigos simples guardados
    this.populated = new Set();   // cuadros del anillo ya poblados
    this.anchors = [];            // cuadros activos: jugador y aliados de misión
    this.pcx = 0; this.pcy = 0;
    this.outside = false;         // fuera de la línea roja
    this.oobT = 0;                // segundos que quedan de gracia
    this.recalling = false;       // piloto automático devolviendo la nave
    this._t = 0;
    this.refreshAnchors();
    this.populate(true);
  }

  cellOf(v) { return Math.floor(v / this.cfg.cell); }

  refreshAnchors() {
    const g = this.game, p = g.player, R = this.cfg.activeRadius;
    this.pcx = this.cellOf(p.x); this.pcy = this.cellOf(p.y);
    this.anchors.length = 0;
    this.anchors.push(this.pcx, this.pcy);
    for (const a of g.allies) if (a.alive) this.anchors.push(this.cellOf(a.x), this.cellOf(a.y));
    this.R = R;
  }

  // ¿Está el punto (con su radio) dentro de los cuadros cargados (11 × 11 alrededor del jugador o de un aliado)?
  // El radio cuenta: un jefe enorme que toca la zona cargada sigue activo.
  activeAt(x, y, r = 0) {
    const c = this.cfg.cell, ext = (this.R + 0.5) * c + r, a = this.anchors;
    for (let i = 0; i < a.length; i += 2) {
      if (Math.abs(x - (a[i] + 0.5) * c) <= ext && Math.abs(y - (a[i + 1] + 0.5) * c) <= ext) return true;
    }
    return false;
  }

  isActive(e) {
    if (e.attached || G.Chunks.relentless(e)) return true;
    const r = e.parent || e;
    return this.activeAt(r.x, r.y, r.radius || 0);
  }

  static relentless(e) { return !!(e.osc && e.osc.catchUp && e.awake && !e.rock); }

  static perennial(e) {
    return !!(G.Chunks.relentless(e) || e.tag || (e.ambient && e.rock) || e.parent || e.def.boss || e.def.children || e.def.legion);
  }

  update(dt) {
    this.refreshAnchors();
    this.boundary(dt);
    this._t -= dt;
    if (this._t > 0) return;
    this._t = 0.25;
    this.store();
    this.restore();
    this.populate(false);
  }

  // Enemigos simples fuera de los cuadros -> memoria.
  store() {
    const g = this.game, p = g.player;
    let moved = false;
    for (const e of g.enemies) {
      if (!e.alive || this.isActive(e) || G.Chunks.perennial(e)) continue;
      this.dormant.push(e);
      e._dormant = true;
      moved = true;
    }
    if (moved) g.enemies = g.enemies.filter((e) => !e._dormant);
    // Memoria llena: se borran los simples más lejanos del jugador.
    const max = this.cfg.maxDormant;
    while (this.dormant.length > max) {
      let worst = 0, wd = -1;
      for (let i = 0; i < this.dormant.length; i++) {
        const d = G.vec.dist(p.x, p.y, this.dormant[i].x, this.dormant[i].y);
        if (d > wd) { wd = d; worst = i; }
      }
      this.dormant.splice(worst, 1);
    }
  }

  // Memoria -> juego, al volver a entrar en los cuadros cargados.
  restore() {
    if (!this.dormant.length) return;
    const g = this.game, keep = [];
    for (const e of this.dormant) {
      if (!e.alive) continue;
      if (this.activeAt(e.x, e.y, e.radius || 0)) { e._dormant = false; g.enemies.push(e); } else keep.push(e);
    }
    this.dormant = keep;
  }

  // Puebla los cuadros del anillo que acaban de entrar en la zona cargada.
  populate(initial) {
    const g = this.game, m = g.map, R = this.cfg.activeRadius;
    for (let cy = this.pcy - R; cy <= this.pcy + R; cy++) {
      for (let cx = this.pcx - R; cx <= this.pcx + R; cx++) {
        const key = cx + ',' + cy;
        if (this.populated.has(key)) continue;
        this.populated.add(key);
        const c = this.cfg.cell, x0 = cx * c, y0 = cy * c;
        if (x0 + c <= m.minX || y0 + c <= m.minY || x0 >= m.maxX || y0 >= m.maxY) continue;   // fuera de la zona jugable
        if (x0 + c > 0 && x0 < m.w && y0 + c > 0 && y0 < m.h) continue;                        // zona de misión: la guía el guion
        this.fillCell(cx, cy, x0, y0);
      }
    }
  }

  fillCell(cx, cy, x0, y0) {
    const g = this.game, m = g.map, c = this.cfg.cell, W = this.cfg.wild;
    const rng = G.util.rng(G.util.hash2(cx, cy, m.def.seed || 1));
    const pos = () => {
      for (let t = 0; t < 8; t++) {
        const x = x0 + 40 + rng() * (c - 80), y = y0 + 40 + rng() * (c - 80);
        if (m.isFree(x, y, 60)) return { x, y };
      }
      return null;
    };
    const D = G.data.research, rr = G.util.rng(G.util.hash2(cx, cy, (m.def.seed || 1) + 99));   // semilla aparte: no altera el resto
    if (rr() < D.wildChance) m.addPickup('research', x0 + 60 + rr() * (c - 120), y0 + 60 + rr() * (c - 120), D.wildValue, null, true);
    if (g.planPool && g.planPool.length && Math.random() < G.data.plans.wildChance) {
      m.addPickup('plan', x0 + c / 2, y0 + c / 2, 1, G.data.pickPlan(g.planPool, Math.random()));
    }
    if (rng() < W.credits) {
      const q = pos(), v = this.cfg.wildCredits;
      if (q) m.addPickup('credits', q.x, q.y, v[Math.floor(rng() * v.length)]);
    }
    if (rng() < W.repair) {
      const q = pos();
      if (q) m.addPickup('repair', q.x, q.y, 25);
    }
    if (rng() < W.enemies && m.def.wildEnemies !== false) {   // un nivel puede apagarlos (los gestiona su guion)
      // No aparecen enemigos junto al jugador (p. ej. al empezar cerca del anillo).
      if (Math.max(Math.abs(cx - this.pcx), Math.abs(cy - this.pcy)) <= W.safeCells) return;
      const pool = this.cfg.wildEnemies.filter((e) => e.minLevel <= g.level);
      if (!pool.length) return;
      let tot = 0; for (const e of pool) tot += e.weight;
      let r = rng() * tot, pick = pool[0];
      for (const e of pool) { r -= e.weight; if (r <= 0) { pick = e; break; } }
      const n = Math.min(pick.max || 3, 1 + Math.floor(rng() * 3));
      const q = pos();
      if (!q) return;
      for (let i = 0; i < n; i++) g.spawnEnemy(pick.id, q.x + (rng() - 0.5) * 120, q.y + (rng() - 0.5) * 120);
    }
  }

  // --- Línea roja ---
  boundary(dt) {
    const g = this.game, m = g.map, p = g.player;
    if (!p.alive || g.cinematic) { this.outside = false; this.recalling = false; return; }
    const out = !m.inPlayable(p.x, p.y);
    if (this.recalling) {
      const k = this.cfg.recallDone;
      if (p.x > m.minX + k && p.x < m.maxX - k && p.y > m.minY + k && p.y < m.maxY - k) {
        this.recalling = false; this.outside = false; this.oobT = this.cfg.graceSec;
        g.toast('Control recuperado', '#6fe6ff');
      }
      return;
    }
    if (!out) { this.outside = false; this.oobT = this.cfg.graceSec; return; }
    if (!this.outside) { this.outside = true; this.oobT = this.cfg.graceSec; }
    this.oobT -= dt;
    if (this.oobT <= 0) {
      this.recalling = true;
      this.oobT = 0;
      g.toast('Fuera de cobertura: piloto automático de regreso', '#ff8a6a');
    }
  }

  // Piloto automático: sin mando del jugador, la nave vuela en línea recta hacia el interior de la zona jugable.
  recallStep(dt) {
    const g = this.game, m = g.map, p = g.player, U = G.util, i = this.cfg.recallInset;
    const tx = U.clamp(p.x, m.minX + i, m.maxX - i), ty = U.clamp(p.y, m.minY + i, m.maxY - i);
    const dx = tx - p.x, dy = ty - p.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
    p.prevX = p.x; p.prevY = p.y;
    const sp = Math.max(p.maxSpeed, 300) * 1.4;
    const k = Math.min(1, 3 * dt);
    p.vx += ((dx / d) * sp - p.vx) * k;
    p.vy += ((dy / d) * sp - p.vy) * k;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.angle = U.turnTowards(p.angle, Math.atan2(dy, dx), p.turnRate * 2 * dt);
  }
};
