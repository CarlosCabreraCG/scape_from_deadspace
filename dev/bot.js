// SOLO DESARROLLO (no se publica; index.html no lo carga). Bot que sustituye al humano en una misión de escolta.
// Modos:  ruta   vuela en línea recta, limpia los enemigos a los 2 s y deja el Obregon intacto: mide vuelos y diálogos.
//         activo  acompaña al Obregon disparando (cañones y misiles).
//         pasivo  se queda cerca haciendo maniobras, sin disparar nada.
// El bot es inmortal y nunca salta diálogos.
G.Bot = class {
  constructor(mode) {
    this.mode = mode;
    this.keys = new Set();
    this.taps = new Set();   // pulsaciones de un solo paso
    this.fire = false;
    this.ax = { x: 0, y: 0 };
    this.t = 0; this.orbit = 0; this.stuckT = 0; this.dodgeT = 0;
    this.log = { mode, events: [], waves: [], dialogues: [], legs: [], minHp: 1, fallen: {}, result: null };
    const bot = this;
    this.input = {
      mouse: { x: 0, y: 0, worldX: 0, worldY: 0, inside: true }, wheel: 0, capture: null, touchMove: null, touchAim: null,
      buttons: [false, false, false], keys: new Set(),
      down: (c) => bot.keys.has(c), pressed: (c) => bot.taps.has(c), released: () => false,
      mouseDown: (b) => b === 0 && bot.fire, mousePressed: () => false, mouseReleased: () => false,
      axis: () => bot.ax, updateWorldMouse() {}, endStep() {}, releaseAll() {},
    };
  }

  // Lanza la misión con el progreso que tendría un jugador que llega a ella.
  start(app, ship, mission = 'm03') {
    app.newGame();
    this.mission = mission;
    for (const id of mission === 'm05' ? ['m01', 'm02', 'd1', 'm03', 'm04'] : ['m01', 'm02', 'd1']) app.progress.completeMission(id);
    if (!app.progress.data.ships.includes(ship)) app.progress.data.ships.push(ship);
    app.progress.data.currentShip = ship;
    app.input = app.game.input = this.input;
    this.log.ship = ship;
    const def = G.data.missionDefs[mission], play = G.Dialogue.prototype.play, bot = this;
    G.Dialogue.prototype.play = function (lines, opts) {
      const end = play.call(this, lines, opts);
      const id = Object.keys(def.dialogues).find((k) => def.dialogues[k] === lines) || lines[0][0];
      bot.log.dialogues.push({ id, first: end - lines.length, last: end, queued: bot.t, start: null, end: null });
      return end;
    };
    const die = G.Enemy.prototype.die;
    bot.log.kills = 0;
    G.Enemy.prototype.die = function (game, byPlayer, ...rest) { if (this.alive && byPlayer) bot.log.kills++; return die.call(this, game, byPlayer, ...rest); };
    app.startSortie(mission);
    const g = app.game;
    if (this.mode === 'pasivo') { g.player.sys = Object.assign({}, g.player.sys, { turret: false }); g.player.drones = null; }
    else if (mission === 'm05') { g.player.drones = null; g.player.grantDrones(1); }   // un solo vant
    this.log.vants = g.player.drones ? g.player.drones.max : 0;
  }

  // Un paso: decidir, avanzar el juego (`update`) y anotar.
  tick(app, dt, update) {
    const g = app.game;
    if (app.screen === 'mission' && g.state === 'playing') this.control(g, dt);
    update(dt);
    this.taps.clear();
    if (app.screen === 'mission' && !this.log.result) this.observe(g, dt);
  }

  control(g, dt) {
    const p = g.player, ob = g.ally('obregon'), route = this.route(g);
    p.hullMax = p.hull = 1e9;   // inmortal (el daño se sigue aplicando: los enemigos se comportan como con un humano)
    if (this.mode === 'ruta') {
      for (const e of g.enemies) { e.botAge = (e.botAge || 0) + dt; if (e.botAge > 2) e.alive = false; }
      if (ob) ob.hp = ob.maxHp;
      for (const a of g.allies) if (a.kind === 'escort') a.hp = a.maxHp;
    }
    // Parásitos pegados: los disparos no les dan; se sueltan con el impulso o el boost, como haría un jugador.
    if (p.parasites > 0 && (this.tapT = (this.tapT || 0) - dt) <= 0) { this.taps.add(G.Keys.code('boost')); this.tapT = 0.4; this.log.detach = (this.log.detach || 0) + 1; }
    const obj = g.objective;
    let tx = p.x, ty = p.y, target = null;
    if (route && ob && ob.alive) {
      this.orbit += dt * (this.mode === 'ruta' ? 0 : 0.9);
      const r = this.mode === 'ruta' ? 150 : 230;
      let a = this.orbit;
      if (this.mode === 'activo') {
        target = this.pickTarget(g, ob);
        if (target) a = Math.atan2(target.y - ob.y, target.x - ob.x) + Math.sin(this.t * 1.7) * 0.6;   // se interpone por el lado de la amenaza
      }
      tx = ob.x + Math.cos(a) * r; ty = ob.y + Math.sin(a) * r;
      if (route.ph === 'wait' && !target) {
        const rest = g.enemies.filter((e) => e.alive && !e.rock && !e.holo && !e.attached && g.distTo(e) < 2200).sort((x, y) => g.distTo(x) - g.distTo(y))[0];
        if (rest && this.mode === 'activo') { target = rest; tx = rest.x; ty = rest.y; }
        // El pasivo no puede limpiarlos: a los 30 s se retiran (y se anota) para poder medir los tramos siguientes.
        if (rest && this.mode === 'pasivo' && (this.waitT = (this.waitT || 0) + dt) > 30) {
          this.waitT = 0;
          let n = 0;
          for (const e of g.enemies) if (e.alive && !e.attached && g.distTo(e) < 2200) { e.alive = false; n++; }
          this.log.stuck = (this.log.stuck || []).concat({ leg: this.legOf(route), n });
        }
      } else this.waitT = 0;
    } else {
      if (this.mode === 'activo' && this.mission === 'm05') target = this.pickTarget(g, p);
      if (obj && obj.x !== null && obj.x !== undefined) { tx = obj.x; ty = obj.y; }
      else if (target) { tx = target.x; ty = target.y; }
    }

    // Movimiento: recto al destino; si un asteroide lo frena, se aparta de lado un momento.
    const dx = tx - p.x, dy = ty - p.y, d = Math.hypot(dx, dy) || 1, k = Math.min(1, d / 120);
    let nx = dx / d, ny = dy / d;
    this.stuckT = d > 200 && Math.hypot(p.vx, p.vy) < 60 ? this.stuckT + dt : 0;
    if (this.stuckT > 0.6) { this.dodgeT = 0.8; this.stuckT = 0; }
    if (this.dodgeT > 0) { this.dodgeT -= dt; [nx, ny] = [-ny, nx]; }
    this.ax = { x: nx * k, y: ny * k };

    // Puntería (solo el modo activo dispara).
    const m = this.input.mouse;
    this.fire = false; this.keys.clear();
    if (target && Math.hypot(target.x - p.x, target.y - p.y) < 800) {
      const t = Math.hypot(target.x - p.x, target.y - p.y) / G.data.weapons.laserCannon.speed;
      m.worldX = target.x + target.vx * t * 0.5; m.worldY = target.y + target.vy * t * 0.5;   // media anticipación: los Strains zigzaguean
      this.fire = true;
      this.keys.add(G.Keys.code('missile'));
    } else { m.worldX = p.x + nx * 300; m.worldY = p.y + ny * 300; }
  }

  // El blanco más fácil y peligroso: cercano a la nave y al Obregon; los Lumen (haz) y quien persigue a un aliado, antes.
  pickTarget(g, ob) {
    let best = null, bs = Infinity;
    for (const e of g.enemies) {
      if (!e.alive || e.holo || e.ghost || e.attached) continue;
      const d = Math.hypot(e.x - g.player.x, e.y - g.player.y);
      if (d > 800) continue;
      const s = d + 0.5 * Math.hypot(e.x - ob.x, e.y - ob.y) - (e.target ? 200 : 0) - (e.type === 'lumen' ? 500 : 0);
      if (s < bs) { bs = s; best = e; }
    }
    return best;
  }

  route(g) {
    const s = g.mission && g.mission.cur;
    return s && (s.def.type === 'escortRoute' || s.def.type === 'recoverPod') ? s : null;
  }

  // Número de tramo (1–4) según las oleadas del paso.
  legOf(s) {
    if (s.def.type === 'recoverPod') return 'recogida';
    const id = s.def.legs[Math.min(s.i, s.def.legs.length - 1)].waveSet;
    return id === 'm05ob' ? 'escolta' : ['m03a', 'm03b', 'm03c', 'm03d'].indexOf(id) + 1;
  }

  event(text) { this.log.events.push({ t: this.t, text }); }

  observe(g, dt) {
    this.t += dt;
    const L = this.log, ob = g.ally('obregon'), route = this.route(g), D = g.dialogue;
    for (const d of L.dialogues) {
      if (d.start === null && D.finished >= d.first && (D.finished > d.first || D.cur)) d.start = this.t;
      if (d.end === null && D.finished >= d.last) d.end = this.t;
    }
    const hp = ob ? ob.hp / ob.maxHp : 0;
    if (ob) { L.minHp = Math.min(L.minHp, hp); this.lastOb = ob; }
    // Qué se está haciendo ahora, para anotar cada cambio con los diálogos que aún estén sonando.
    const phase = route ? `tramo ${this.legOf(route)} ${route.ph}` : g.mission && g.mission.cur ? `paso ${g.mission.cur.def.type} ${g.mission.cur.def.poi || g.mission.cur.def.id || ''}` : '';
    if (phase && phase !== this.phase) {
      this.phase = phase;
      const pending = D.active ? D.timeUntil(D.total) : 0;
      L.events.push({ t: this.t, text: phase, pending, hp: ob ? hp : null });
    }
    const sp = g.spawner;
    if (route && sp.setId && sp.state === 'running') {
      const key = sp.setId + ':' + sp.index;
      if (key !== this.waveKey) { this.waveKey = key; L.waves.push({ t: this.t, leg: this.legOf(route), n: sp.number, hp }); }
    }
    if (route && (route.ph === 'wait' || route.ph === 'launch') && this.arrived !== this.legOf(route)) {
      this.arrived = this.legOf(route);
      L.legs.push({ leg: this.arrived, t: this.t, hpArrive: this.prevHp, hpAfter: hp });   // llegada: antes y después de reparar en la estación
    }
    this.prevHp = hp;
    // Rastro Axion II: cómo llega a la cápsula y si sale vivo de la recogida.
    if (route && route.def.type === 'recoverPod' && ob && ob.alive) {
      if (!L.arrive) L.arrive = { t: this.t, hp };
      if (route.ph !== 'load' && !L.capsule) L.capsule = { t: this.t, hp, kills: L.kills };
    }
    for (const id of ['giovanni', 'liza']) {
      const w = L.waves[L.waves.length - 1];
      if (w && !L.fallen[id] && !g.ally(id) && g.state === 'playing' && route && route.ph !== 'pulse') L.fallen[id] = { t: this.t, leg: w.leg, n: w.n };
    }
    if (g.state === 'won' || g.state === 'failed' || g.state === 'dead') this.finish(g.state === 'won' ? 'ganada' : g.endReason || g.state);
    else if (this.mode === 'pasivo' && L.capsule) this.finish('el Obregon sale con la cápsula');
    else if (this.t > 1500) this.finish('atascado');
  }

  finish(result) {
    const L = this.log, ob = this.lastOb, w = L.waves[L.waves.length - 1];
    L.result = { result, t: this.t, hp: ob ? Math.max(0, ob.hp / ob.maxHp) : 0, wave: w ? { leg: w.leg, n: w.n } : null, phase: this.phase };
  }
};
