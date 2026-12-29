// Director de Strains (nivel 1): los Strains son siempre el mismo alienígena (mismos stats); solo cambia cómo aparecen.
//   individual : 1 Strain suelto; a veces escondido en un asteroide (el escáner lo revela; si disparas al asteroide
//                revelado, lo destruyes antes de que te persiga; si pasas muy cerca o lo atacas sin escanear, despierta).
//   horda      : varios Strains juntos que se lanzan contra el jugador.
//   dispersos  : un anillo de Strains alrededor que embisten a la vez; se disparan al cruzar filas fijas del mapa.
// Todo aparece en el BORDE de los 11 × 11 cuadros cargados (lejos de la pantalla), nunca junto al jugador.
// Config por defecto en G.data.strainField; la misión la sobrescribe con el paso `strainField`.
G.data = G.data || {};
G.data.strainField = {
  individualEvery: [8, 16],    // s entre Strains individuales
  rockChance: 0.5,             // probabilidad de que el individual esté escondido en un asteroide
  wakeRadius: 350,             // un Strain escondido despierta si el jugador pasa a menos de esto
  alertRadius: 800,            // un Strain atacado despierta a los latentes que tenga cerca
  hordeEvery: [30, 50],        // s entre hordas
  hordeSize: [10, 15],
  disperseCount: 14,           // Strains por evento de dispersos
  disperseAtY: [],             // y de mundo (px) que al cruzarse (hacia abajo) disparan un evento de dispersos
  maxAlive: 60,                // tope de Strains vivos a la vez
};

G.StrainDirector = class {
  constructor(game) {
    this.game = game;
    this.enabled = false;
    this.cfg = null;
    this.tInd = 0; this.tHorde = 0;
    this.prevY = 0;
    this.fired = new Set();
    this.events = 0;           // eventos disparados (las pruebas lo consultan)
  }

  enable(cfg) {
    this.cfg = Object.assign({}, G.data.strainField, cfg || {});
    this.enabled = true;
    const U = G.util;
    this.tInd = U.rand(...this.cfg.individualEvery) * 0.4;
    this.tHorde = U.rand(...this.cfg.hordeEvery) * 0.6;
    this.fired.clear();
    this.prevY = this.game.player.y;
  }

  disable() { this.enabled = false; }

  alive() {
    let n = 0;
    for (const e of this.game.enemies) if (e.alive && e.osc && !(e.ambient && e.rock)) n++;
    return n + this.game.chunks.dormant.length;
  }

  // Punto en el borde de los cuadros cargados, en la dirección `a` (rad) desde el jugador.
  // null si cae fuera de la zona jugable o sobre un asteroide.
  edgePoint(a) {
    const g = this.game, ch = g.chunks, m = g.map, c = G.data.world.cell, R = G.data.world.activeRadius;
    const dx = Math.cos(a), dy = Math.sin(a), k = (R * c + c * 0.25) / Math.max(Math.abs(dx), Math.abs(dy));
    const x = (ch.pcx + 0.5) * c + dx * k, y = (ch.pcy + 0.5) * c + dy * k;
    if (x < m.minX + 400 || y < m.minY + 400 || x > m.maxX - 400 || y > m.maxY - 400) return null;
    return m.isFree(x, y, 40) ? { x, y } : null;
  }

  randomEdge() {
    for (let t = 0; t < 12; t++) { const p = this.edgePoint(Math.random() * Math.PI * 2); if (p) return p; }
    return null;
  }

  spawn(x, y, opts = {}) {
    const g = this.game, e = g.spawnEnemy('strain', x, y);
    if (opts.tag) e.tag = opts.tag;
    e.face(g.player.x, g.player.y);
    if (opts.rock) {
      e.awake = false; e.wakeRadius = (this.cfg || G.data.strainField).wakeRadius; e.rock = opts.rock; opts.rock.host = e;
    }
    return e;
  }

  // 1 Strain suelto: en el espacio o escondido en un asteroide del borde de la zona cargada.
  individual() {
    const g = this.game, p = g.player, ch = g.chunks;
    if (Math.random() < this.cfg.rockChance) {
      const cand = [];
      for (const a of g.map.asteroids) {
        if ((a.host && a.host.alive && a.host.rock === a) || a.ice || !ch.activeAt(a.x, a.y)) continue;   // ocupado por un Strain vivo
        const d = G.vec.dist(p.x, p.y, a.x, a.y);
        if (d > 1800 && d < 2900) cand.push(a);
      }
      if (cand.length) {
        const a = cand[Math.floor(Math.random() * cand.length)];
        this.spawn(a.x, a.y, { rock: a });
        this.events++;
        return true;
      }
    }
    const pt = this.randomEdge();
    if (!pt) return false;
    this.spawn(pt.x, pt.y);
    this.events++;
    return true;
  }

  // Strains escondidos en asteroides libres a entre min y max px del jugador (nivel 2: los muestra el escáner).
  hidden(count, min = 500, max = 1600) {
    const g = this.game, p = g.player, cand = [];
    for (const a of g.map.asteroids) {
      if ((a.host && a.host.alive && a.host.rock === a) || a.ice) continue;
      const d = G.vec.dist(p.x, p.y, a.x, a.y);
      if (d > min && d < max && g.map.inPlayable(a.x, a.y)) cand.push(a);
    }
    let n = 0;
    while (n < count && cand.length) { const a = cand.splice(Math.floor(Math.random() * cand.length), 1)[0]; this.spawn(a.x, a.y, { rock: a }); n++; }
    if (n) this.events++;
    return n;
  }

  // Siembra los asteroides del mapa al empezar la partida (G.data.rockStrains): sueltos y grupos en un mismo asteroide.
  // La mayoría cae cerca de los puntos de interés, que es por donde pasa el jugador.
  scatter(cfg) {
    const g = this.game, p = g.player, m = g.map, U = G.util;
    const free = m.asteroids.filter((a) => !a.ice && a.x > 0 && a.y > 0 && a.x < m.w && a.y < m.h && G.vec.dist(p.x, p.y, a.x, a.y) > 1200);
    const near = free.filter((a) => m.pois.some((q) => G.vec.dist(q.x, q.y, a.x, a.y) < 1800));
    const take = (minR) => {
      const from = near.length && Math.random() < 0.7 ? near : free;
      const cand = from.filter((a) => !a.host && a.r >= minR);
      return cand[Math.floor(Math.random() * cand.length)] || free.find((a) => !a.host) || null;
    };
    const hide = (a, n) => {
      for (let i = 0; i < n; i++) {
        const k = n > 1 ? a.r * 0.45 : 0, ang = (i / n) * Math.PI * 2;
        this.spawn(a.x + Math.cos(ang) * k, a.y + Math.sin(ang) * k, { rock: a }).ambient = true;
      }
    };
    for (let i = 0; i < (cfg.groups || 0); i++) { const a = take(34); if (a) hide(a, U.randInt(cfg.size[0], cfg.size[1])); }
    for (let i = 0; i < (cfg.singles || 0); i++) { const a = take(0); if (a) hide(a, 1); }
  }

  horde() {
    const pt = this.randomEdge();
    if (!pt) return false;
    const [lo, hi] = this.cfg.hordeSize, n = G.util.randInt(lo, hi);
    for (let i = 0; i < n; i++) this.spawn(pt.x + G.util.rand(-90, 90), pt.y + G.util.rand(-90, 90));
    this.events++;
    return true;
  }

  // Emboscada: Strains PERSEGUIDORES cerca del jugador (entre min y max px), no en el borde. Persiguen unos segundos y luego oscilan.
  ambush(count, min = 900, max = 1500, tag = null, chaseFrac = 1, silent = false) {
    const g = this.game, p = g.player, m = g.map, U = G.util;
    let n = 0;
    for (let i = 0; i < count; i++) {
      for (let t = 0; t < 12; t++) {
        const a = Math.random() * Math.PI * 2, d = U.rand(min, max);
        const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
        if (!m.inPlayable(x, y) || !m.isFree(x, y, 40)) continue;
        const e = this.spawn(x, y, { tag });
        e.rushLeft = U.randInt(2, 3);
        // perseguidor un buen rato; con chaseFrac < 1 el resto arranca ya como precipitador (embestidas) y no muere antes de mostrarlo
        if (Math.random() < chaseFrac) { e.mode = 1; e.modeT = U.rand(6, 10); } else { e.mode = 2; e.rushCd = U.rand(0, 0.6); }
        n++;
        break;
      }
    }
    this.events++;
    if (n && !silent) g.toast('¡Contactos hostiles muy cerca!', '#ff6a6a');
    return n;
  }

  // Anillo de Strains en todas direcciones, todos directos a chocar con el jugador.
  dispersed(count = this.cfg.disperseCount) {
    const a0 = Math.random() * Math.PI * 2;
    let n = 0;
    for (let i = 0; i < count; i++) {
      const pt = this.edgePoint(a0 + (i / count) * Math.PI * 2 + G.util.rand(-0.12, 0.12));
      if (pt) { this.spawn(pt.x, pt.y); n++; }
    }
    this.events++;
    return n;
  }

  update(dt) {
    if (!this.enabled) return;
    const g = this.game, p = g.player, U = G.util, C = this.cfg;
    if (!p.alive) return;
    const full = this.alive() >= C.maxAlive;
    this.tInd -= dt; this.tHorde -= dt;
    if (this.tInd <= 0) { this.tInd = U.rand(...C.individualEvery); if (!full) this.individual(); }
    if (this.tHorde <= 0) { this.tHorde = U.rand(...C.hordeEvery); if (!full) this.horde(); }
    for (const y of C.disperseAtY) {
      if (this.fired.has(y)) continue;
      if (this.prevY < y && p.y >= y) {
        this.fired.add(y);
        if (this.dispersed()) g.toast('¡Contactos en todas direcciones!', '#ff6a6a');
      }
    }
    this.prevY = p.y;
  }

  // Un Strain recibe daño: los latentes cercanos lo notan y despiertan.
  alert(src) {
    const g = this.game, R = (this.cfg || G.data.strainField).alertRadius;
    for (const e of g.enemies) {
      if (e === src || !e.alive || !e.osc || e.awake) continue;
      if (G.vec.dist(e.x, e.y, src.x, src.y) < R) e.emerge(g);
    }
  }

  // El jugador dispara a un asteroide que esconde un Strain.
  hitHost(ast) {
    const g = this.game, e = ast.host;
    if (!e || !e.alive || !e.rock) { ast.host = null; return; }
    ast.host = null;
    this.alert(e);
    if (e.scanT > 0) e.die(g, true);   // revelado por el escáner: cae antes de despertar
    else e.emerge(g);                  // sin escanear: lo despiertas
  }
};
