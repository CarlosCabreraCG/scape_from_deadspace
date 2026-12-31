// Jefes de la Clase Masiva (DISENO.md 3.5): Leviatán y Behemot.
//
// Un jefe es un enemigo "cuerpo" (G.Enemy con def.boss y ai 'boss') más varias PARTES que son enemigos normales
// pegados a él (Enemy.parent, igual que las torretas de las nodrizas):
//   · placa   (role 'plate')  : blindaje destruible; protege al núcleo.
//   · núcleo  (role 'core')   : el único punto vulnerable del cuerpo. La vida del jefe es la suma de sus núcleos.
//   · torreta (role 'turret') : enemigos menores (IA de torreta) pegados al casco.
//   · caparazón (role 'shell'): anillo de rocas destruibles alrededor de cada núcleo (def.boss.shell.count); no vuelven.
//     Detiene balas y rayo; los misiles lo atraviesan (def.missileThrough).
//   · anillos (role 'orbit')  : capas de rocas que giran alrededor de todo el cuerpo (def.boss.orbit, Leviatán) y vuelven
//     a formarse a los `regen` s de romperse.
// El cuerpo (def.noHit) no recibe disparos: los proyectiles lo atraviesan y llegan a las partes.
//
// Reglas del núcleo (def.boss.coreRule):
//   'window' : solo está expuesto durante ventanas (window.open s cada window.closed + window.open s). Cada placa viva
//              reduce un 11 % el daño que recibe (mínimo ×0,35). Leviatán.
//   'plates' : está protegido mientras viva alguna de las placas que lo guardan (cfg.guard = índice del núcleo).
//              Las placas vuelven a crecer a los `regen` s si su núcleo sigue vivo. Behemot.
// Fases (def.boss.phases = [0.6, 0.25]) según la vida restante de los núcleos: 1, 2 (< 60 %) y 3 (< 25 %, enfurecido:
// ataca un 50 % más rápido). Los ataques están en update(): haz frontal, esporas, oleadas de Strains, Vórtices y pulso
// disruptor (Leviatán); minas gravitatorias, grito y carga (Behemot).
// Una misión puede cambiar el comportamiento con `bossOpts` en el paso spawn: { passive: true } (solo torretas y
// ventanas del núcleo).
G.Boss = {
  init(e, game) {
    e.bs = {
      phase: 1, rate: 1, t: 0, open: false, cycleT: 0, timers: {}, parts: [], kids: [], army: [], vortices: [],
      beam: { state: 'idle', t: 0, base: 0, cur: 0 }, charge: { state: 'idle', t: 0, dx: 1, dy: 0, hit: false },
      scream: { state: 'idle', t: 0 },
    };
    const B = e.def.boss;
    if (B.window) e.bs.cycleT = B.window.closed * 0.6;
    for (const cfg of B.parts) if (!cfg.phase) this.spawnPart(e, game, cfg, null);   // las partes con `phase` aparecen al llegar a esa fase
    if (B.shell) for (const r of e.bs.parts.filter((q) => q.cfg.role === 'core')) this.spawnShell(e, game, r, B.shell.count);
  },

  spawnPart(e, game, cfg, rec) {
    const k = game.spawnEnemy(cfg.type, e.x + cfg.dx, e.y + cfg.dy);
    k.parent = e; k.offX = cfg.dx; k.offY = cfg.dy;
    if (rec) { rec.unit = k; rec.deadAt = null; } else e.bs.parts.push({ cfg, unit: k, deadAt: null });
    return k;
  },

  // Anillo de caparazón: rocas casi tocándose entre sí y algo separadas del núcleo.
  spawnShell(e, game, core, count) {
    const d = core.unit.radius * 2 + 16, radius = d * Math.sin(Math.PI / count) - 2;
    core.unit.shells = [];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const k = this.spawnPart(e, game, { type: 'caparazon', role: 'shell', dx: core.cfg.dx + Math.cos(a) * d, dy: core.cfg.dy + Math.sin(a) * d }, null);
      k.radius = radius;
      core.unit.shells.push(k);
    }
  },

  // Anillos de rocas que giran alrededor del cuerpo. Se crean en el primer paso, cuando la misión ya ha puesto sus `bossOpts`.
  updateOrbit(e, game, O) {
    const bs = e.bs;
    if (!bs.orbit) {
      bs.orbit = [];
      for (const L of O.layers) {
        for (let i = 0; i < L.count; i++) {
          const rec = { cfg: { type: O.type, role: 'orbit', dx: 0, dy: 0 }, L, a: (i / L.count) * Math.PI * 2, unit: null, deadAt: null };
          bs.orbit.push(rec); bs.parts.push(rec);
          this.spawnRock(e, game, rec);
        }
      }
    }
    for (const r of bs.orbit) {
      if (r.unit.alive) { this.placeRock(e, r); continue; }
      if (r.deadAt === null) r.deadAt = game.time;
      if (game.time - r.deadAt < O.regen) continue;
      this.spawnRock(e, game, r);
      game.particles.emit(r.unit.x, r.unit.y, 0, 0, 0.4, r.unit.radius, e.def.color, 'ring', 0);
    }
  },

  spawnRock(e, game, r) {
    const k = this.spawnPart(e, game, r.cfg, r);
    k.radius = r.L.dist * Math.sin(Math.PI / r.L.count) - 2;   // casi tocándose
    this.placeRock(e, r);
    const c = Math.cos(e.angle), s = Math.sin(e.angle);
    k.x = k.prevX = e.x + k.offX * c - k.offY * s; k.y = k.prevY = e.y + k.offX * s + k.offY * c;
  },

  // El ángulo es del mundo: el anillo no gira con el cuerpo.
  placeRock(e, r) {
    const a = r.a + r.L.spin * G.util.DEG * e.bs.t - e.angle;
    r.unit.offX = Math.cos(a) * r.L.dist; r.unit.offY = Math.sin(a) * r.L.dist;
    r.unit.angle = r.a * 3 + e.bs.t * 0.3;
  },

  // ¿El mismo tramo (o punto) que toca el núcleo toca antes su caparazón? Evita que un impacto se cuele a través.
  covered(core, x0, y0, x1, y1, r) {
    return !!core.shells && core.shells.some((k) => k.alive && G.util.segCircle(x0, y0, x1, y1, k.x, k.y, k.radius + r));
  },

  opts(e) { return e.bsOpts ? Object.assign({}, e.def.boss, e.bsOpts) : e.def.boss; },

  // Partes vivas de un tipo.
  live(e, role) { return e.bs.parts.filter((r) => r.cfg.role === role && r.unit.alive); },

  // Temporizador de ataque: true cuando toca (el enfurecimiento lo acelera).
  due(e, name, every, dt, first) {
    const T = e.bs.timers;
    if (T[name] === undefined) T[name] = first !== undefined ? first : every * 0.7;
    T[name] -= dt * e.bs.rate;
    if (T[name] > 0) return false;
    T[name] = every;
    return true;
  },

  front(e, k = 0.7) { return { x: e.x + Math.cos(e.angle) * e.radius * k, y: e.y + Math.sin(e.angle) * e.radius * k }; },

  update(e, dt, game) {
    const bs = e.bs, B = this.opts(e), p = game.player, U = G.util;
    if (!bs) return;
    bs.t += dt;

    // La vida del jefe es la suma de la de sus núcleos.
    const cores = bs.parts.filter((r) => r.cfg.role === 'core');
    let hp = 0, max = 0;
    for (const r of cores) { max += r.unit.maxHp; if (r.unit.alive) hp += Math.max(0, r.unit.hp); }
    e.maxHp = max; e.hp = hp;
    if (!this.live(e, 'core').length) {
      for (const k of bs.kids.concat(bs.army, bs.vortices)) if (k.alive) k.die(game, false);
      game.camera.shake(1);
      game.toast(`¡${e.def.name} destruido!`, '#9fffb0');
      e.die(game, true);
      return;
    }

    // Fases
    const f = hp / max, ph = f > B.phases[0] ? 1 : f > B.phases[1] ? 2 : 3;
    if (ph > bs.phase) {
      bs.phase = ph;
      bs.rate = ph === 3 ? B.enrage : 1;
      for (const cfg of B.parts) if (cfg.phase === ph) this.spawnPart(e, game, cfg, null);
      game.toast(ph === 3 ? `¡${e.def.name} se enfurece!` : `¡${e.def.name}: fase ${ph}!`, '#ff6a8a'); G.Audio.play('alarm', 1);
      game.camera.shake(0.8);
      game.particles.emit(e.x, e.y, 0, 0, 0.8, e.radius * 2, e.def.color, 'ring', 0);
    }

    this.updateCores(e, dt, game, B);
    if (B.orbit) this.updateOrbit(e, game, B.orbit);

    this.move(e, dt, game, B);
    if (B.passive || !p.alive) return;
    if (B.kind === 'behemot') this.attackBehemot(e, dt, game, B);
    else this.attackLeviatan(e, dt, game, B);   // leviatan y progenitoras: ataques según lo que defina su cfg
    this.attackExtras(e, dt, game, B);
  },

  // Protección del núcleo y regeneración de placas.
  updateCores(e, dt, game, B) {
    const bs = e.bs, cores = bs.parts.filter((r) => r.cfg.role === 'core');
    if (B.coreRule === 'window') {
      bs.cycleT -= dt;
      if (bs.cycleT <= 0) {
        bs.open = !bs.open;
        bs.cycleT = bs.open ? B.window.open : B.window.closed;
        if (bs.open) { G.Audio.play('chime', 1); game.toast('¡Núcleo expuesto!', '#ffe38f'); game.particles.emit(e.x, e.y, 0, 0, 0.5, e.radius, '#ffe38f', 'ring', 0); }
      }
      const mult = Math.max(0.35, 1 - 0.11 * this.live(e, 'plate').length);
      for (const r of cores) { r.unit.open = bs.open; r.unit.immune = !bs.open; r.unit.damageMult = mult; }
      return;
    }
    // 'plates'
    for (const r of cores) {
      if (!r.unit.alive) continue;
      const guards = bs.parts.filter((q) => q.cfg.role === 'plate' && q.cfg.guard === r.cfg.index && q.unit.alive);
      r.unit.immune = guards.length > 0;
      r.unit.open = !r.unit.immune;
    }
    for (const r of bs.parts) {
      if (r.cfg.role !== 'plate' || r.unit.alive) continue;
      if (r.deadAt === null) r.deadAt = game.time;
      const core = cores.find((c) => c.cfg.index === r.cfg.guard);
      const regen = r.cfg.regen !== undefined ? r.cfg.regen : B.regen;
      if (core && core.unit.alive && (!r.cfg.untilPhase || bs.phase <= r.cfg.untilPhase) && game.time - r.deadAt >= regen) {
        this.spawnPart(e, game, r.cfg, r);
        game.particles.emit(r.unit.x, r.unit.y, 0, 0, 0.4, 50, e.def.color, 'ring', 0);
      }
    }
  },

  // Se acerca despacio al jugador, apuntándole con el frente (salvo durante la carga).
  move(e, dt, game, B) {
    const bs = e.bs, p = game.player, U = G.util, d = e.def, ch = bs.charge;
    if (ch.state === 'go') {
      e.vx = ch.dx * B.charge.speed; e.vy = ch.dy * B.charge.speed;
    } else {
      let mx = 0, my = 0;
      const dist = G.vec.dist(e.x, e.y, p.x, p.y) || 1;
      if (p.alive) {
        const keep = B.keep || 650;
        if (dist > keep) { mx = (p.x - e.x) / dist; my = (p.y - e.y) / dist; }
        else if (dist < keep * 0.55) { mx = -(p.x - e.x) / dist; my = -(p.y - e.y) / dist; }
        e.angle = U.turnTowards(e.angle, Math.atan2(p.y - e.y, p.x - e.x), d.turnRate * (ch.state === 'warn' ? 0.2 : 1) * U.DEG * dt);
      }
      const mult = (bs.phase === 3 ? 1.3 : 1) * (ch.state === 'warn' || bs.scream.state === 'charge' ? 0.2 : 1);
      G.AI.steer(e, mx, my, d.speed * mult, d.accel, dt);
    }
    const m = game.map;
    if (m) { e.x = U.clamp(e.x, 250, m.w - 250); e.y = U.clamp(e.y, 250, m.h - 250); }
    e.heading = e.angle;
  },

  // ---------------------------------------------------------------- Leviatán
  attackLeviatan(e, dt, game, B) {
    const bs = e.bs, p = game.player, U = G.util;

    // Barrido de haz frontal de 120° (40 DPS), avisado con 1,5 s de antelación.
    const bm = bs.beam, Bm = B.beam;
    if (!Bm) { /* sin haz */ } else if (bm.state === 'idle') {
      if (this.due(e, 'beam', Bm.every, dt)) { G.Audio.play('alarm', 1); bm.state = 'warn'; bm.t = Bm.warn; bm.base = Math.atan2(p.y - e.y, p.x - e.x); bm.cur = bm.base - Bm.arc * U.DEG / 2; }
    } else {
      bm.t -= dt * bs.rate;
      if (bm.state === 'warn') {
        if (bm.t <= 0) { bm.state = 'sweep'; bm.t = Bm.sweep; }
      } else {
        bm.cur = bm.base + (1 - bm.t / Bm.sweep - 0.5) * Bm.arc * U.DEG;
        const o = this.front(e), ex = o.x + Math.cos(bm.cur) * Bm.length, ey = o.y + Math.sin(bm.cur) * Bm.length;
        if (U.segCircle(o.x, o.y, ex, ey, p.x, p.y, p.hitRadius + Bm.width / 2)) {
          p.takeDamage(Bm.dps * e.dmgScale * dt, game, false, true);
          if (Math.random() < 0.4) game.particles.emit(p.x, p.y, U.rand(-80, 80), U.rand(-80, 80), 0.2, 2, Bm.color, 'dot', 2);
        }
        if (bm.t <= 0) bm.state = 'idle';
      }
    }

    // Lluvia de esporas lentas (abanico hacia el jugador).
    const S = B.spores;
    if (S && this.due(e, 'spores', S.every, dt)) {
      const o = this.front(e), base = Math.atan2(p.y - o.y, p.x - o.x);
      for (let i = 0; i < S.count; i++) {
        const a = base + (i / (S.count - 1) - 0.5) * S.fan * U.DEG;
        const b = game.projectiles.spawn(o.x, o.y, a, S.speed * U.rand(0.8, 1.2), S.dmg * e.dmgScale, 1300, 8, S.color, G.TEAM_ENEMY);
        b.effect = { status: 'slow', mult: S.slowMult, duration: S.slowDuration };
        b.style = 'spore';
      }
    }

    // Oleadas de Strains por los costados.
    const W = B.strains;
    if (W && this.due(e, 'strains', W.every, dt)) {
      bs.kids = bs.kids.filter((k) => k.alive);
      const n = Math.min(W.count, W.max - bs.kids.length);
      for (let i = 0; i < n; i++) {
        const side = i % 2 ? 1 : -1, lx = U.rand(-80, 80), ly = side * e.radius * 0.85;
        const c = Math.cos(e.angle), s = Math.sin(e.angle);
        const k = game.spawnEnemy('strain', e.x + lx * c - ly * s, e.y + lx * s + ly * c);
        k.heading = k.angle = e.angle + side * Math.PI / 2;
        k.speed = 220;
        if (e.tag) k.tag = e.tag + 'Cria';
        bs.kids.push(k);
      }
    }

    // Ejército: columnas de Strains y Strains de élite que salen en formación por los dos costados.
    const Ar = B.army;
    if (Ar && this.due(e, 'army', Ar.every, dt, Ar.first)) {
      bs.army = bs.army.filter((k) => k.alive);
      const c = Math.cos(e.angle), s = Math.sin(e.angle), room = Ar.max - bs.army.length;
      let i = 0;
      for (const u of Ar.units) {
        for (let j = 0; j < u.count && i < room; j++, i++) {
          const side = i % 2 ? 1 : -1, slot = i >> 1, lx = (slot % 5 - 2) * 48, ly = side * (e.radius * 0.8 + Math.floor(slot / 5) * 48);
          const k = game.spawnEnemy(u.type, e.x + lx * c - ly * s, e.y + lx * s + ly * c);
          k.heading = k.angle = e.angle + side * Math.PI / 4;
          k.speed = 220; k.credits = 0; k.research = 0;
          if (e.tag) k.tag = e.tag + 'Cria';
          bs.army.push(k);
        }
      }
      if (i) {
        game.toast(`¡${e.def.name} despliega su ejército!`, '#ff4fd8'); G.Audio.play('alarm', 1);
        game.particles.emit(e.x, e.y, 0, 0, 0.6, e.radius * 1.5, '#ff4fd8', 'ring', 0);
      }
    }

    // Fase 2: libera un Vórtice cada 20 s (máx. 2 vivos).
    const V = B.vortex;
    if (V && bs.phase >= 2 && this.due(e, 'vortex', V.every, dt, 3)) {
      bs.vortices = bs.vortices.filter((k) => k.alive);
      if (bs.vortices.length < V.max) {
        const a = e.angle + Math.PI + U.rand(-0.6, 0.6);
        const k = game.spawnEnemy('vortice', e.x + Math.cos(a) * e.radius, e.y + Math.sin(a) * e.radius);
        if (e.tag) k.tag = e.tag + 'Cria';
        k.research = 0;
        bs.vortices.push(k);
        game.particles.emit(k.x, k.y, 0, 0, 0.5, 60, k.def.color, 'ring', 0);
      }
    }

    // Fase 3: pulso disruptor (inhabilita 5 s).
    const P = B.pulse;
    if (P && bs.phase >= 3 && this.due(e, 'pulse', P.every, dt, 2)) {
      const o = this.front(e);
      for (const a of G.salvoAngles({ x: o.x, y: o.y }, p, P.speed, P.count)) {
        const b = game.projectiles.spawn(o.x, o.y, a, P.speed, 0, 1100, 10, '#9ab8ff', G.TEAM_ENEMY);
        b.effect = { status: 'disable', duration: P.duration };
        b.style = 'pulse';
      }
    }
  },

  // Extras de las Progenitoras: eclosión de un Leviatán, Acechadores y absorción de criaturas para curarse.
  attackExtras(e, dt, game, B) {
    const bs = e.bs, U = G.util;
    // Progenitora Beta: pasado `hatch.at` s eclosiona un Leviatán adicional.
    if (B.hatch && !bs.hatched && bs.t >= B.hatch.at) {
      bs.hatched = true;
      game.spawnEnemy('leviatan', e.x - Math.cos(e.angle) * (e.radius + 500), e.y - Math.sin(e.angle) * (e.radius + 500));
      game.toast('¡Ha eclosionado un Leviatán!', '#ff6a8a');
      game.camera.shake(1);
    }
    // Reina (fase 2): Acechadores en la oscuridad.
    const S = B.stalkers;
    if (S && bs.phase >= S.phase && this.due(e, 'stalkers', S.every, dt, 2)) {
      bs.stalkers = (bs.stalkers || []).filter((k) => k.alive);
      for (let i = 0; i < 2 && bs.stalkers.length < S.max; i++) {
        const a = Math.random() * Math.PI * 2, k = game.spawnEnemy('acechador', e.x + Math.cos(a) * (e.radius + 100), e.y + Math.sin(a) * (e.radius + 100));
        if (e.tag) k.tag = e.tag + 'Cria';
        bs.stalkers.push(k);
      }
    }
    // Reina (fase 3): absorbe a sus criaturas cercanas para curar el núcleo.
    const Ab = B.absorb;
    if (Ab && bs.phase >= Ab.phase && this.due(e, 'absorb', Ab.every, dt, 3)) {
      const core = this.live(e, 'core')[0];
      let n = 0;
      for (const o of game.enemies) {
        if (!o.alive || o === e || o.parent || o.ghost || o.def.boss || G.vec.dist(o.x, o.y, e.x, e.y) > Ab.radius) continue;
        o.die(game, false); n++;
        game.particles.emit(o.x, o.y, (e.x - o.x) * 2, (e.y - o.y) * 2, 0.5, 6, '#c04aff', 'dot', 0);
      }
      if (n && core) {
        core.unit.hp = Math.min(core.unit.maxHp, core.unit.hp + n * Ab.heal);
        game.toast(`La Reina absorbe ${n} criaturas`, '#c04aff');
      }
    }
  },

  // ---------------------------------------------------------------- Behemot
  attackBehemot(e, dt, game, B) {
    const bs = e.bs, p = game.player, U = G.util, ch = bs.charge, sc = bs.scream;

    // Anillo de minas gravitatorias a su alrededor.
    const M = B.mines;
    if (M && this.due(e, 'mines', M.every, dt, 6)) {
      const R = e.radius + 190, a0 = Math.random() * Math.PI * 2;
      for (let i = 0; i < M.count; i++) {
        const a = a0 + (i / M.count) * Math.PI * 2;
        game.mines.spawn(e.x + Math.cos(a) * R, e.y + Math.sin(a) * R, 'gravity', e);
      }
      game.particles.emit(e.x, e.y, 0, 0, 0.5, R, '#b07dff', 'ring', 0);
    }

    // Grito: desactiva vants, escudo y sistemas 4 s si el jugador está a su alcance.
    const S = B.scream;
    if (S && bs.phase >= 2) {
      if (sc.state === 'idle') {
        if (ch.state === 'idle' && this.due(e, 'scream', S.every, dt, 8)) { sc.state = 'charge'; sc.t = S.charge; game.toast('¡El Behemot se prepara para gritar!', '#ff8a6a'); G.Audio.play('alarm', 1); }
      } else {
        sc.t -= dt * bs.rate;
        if (sc.t <= 0) {
          sc.state = 'idle';
          game.particles.emit(e.x, e.y, 0, 0, 0.6, S.range, '#ff8a6a', 'ring', 0);
          game.camera.shake(0.7);
          if (p.alive && G.vec.dist(e.x, e.y, p.x, p.y) < S.range) { p.applyStatus('disable', { duration: S.duration }); game.toast('¡GRITO! Vants y escudo desactivados', '#ff8a6a'); }
        }
      }
    }

    // Carga en línea recta a 600 px/s, telegrafiada con 1,5 s de antelación.
    const C = B.charge;
    if (ch.state === 'idle') {
      if (sc.state === 'idle' && this.due(e, 'charge', C.every, dt, 10)) {
        ch.state = 'warn'; ch.t = C.warn; ch.hit = false;
        const a = Math.atan2(p.y - e.y, p.x - e.x); ch.dx = Math.cos(a); ch.dy = Math.sin(a);
        game.toast('¡Carga! Sal de su línea', '#ff6a6a'); G.Audio.play('alarm', 1);
      }
    } else if (ch.state === 'warn') {
      ch.t -= dt * bs.rate;
      if (ch.t <= 0) { ch.state = 'go'; ch.t = C.time; e.angle = Math.atan2(ch.dy, ch.dx); }
    } else {
      ch.t -= dt;
      if (!ch.hit && p.alive && G.vec.dist(e.x, e.y, p.x, p.y) < e.radius * 0.8 + p.hitRadius) {
        ch.hit = true;
        p.takeDamage(C.dmg * e.dmgScale, game, true);
        p.vx += ch.dx * 500; p.vy += ch.dy * 500;
        game.camera.shake(0.8);
      }
      if (ch.t <= 0) { ch.state = 'idle'; e.vx *= 0.2; e.vy *= 0.2; }
    }
  },

  // ---------------------------------------------------------------- Dibujo de avisos
  draw(ctx, e, game) {
    const bs = e.bs, B = this.opts(e);
    if (!bs) return;
    ctx.save();
    // Haz del Leviatán: cono de aviso y barrido.
    const bm = bs.beam, Bm = B.beam;
    if (Bm && bm.state !== 'idle') {
      const o = this.front(e), half = Bm.arc * G.util.DEG / 2;
      if (bm.state === 'warn') {
        const k = 1 - bm.t / Bm.warn;
        ctx.fillStyle = `rgba(255,74,154,${0.05 + 0.12 * k})`;
        ctx.beginPath(); ctx.moveTo(o.x, o.y);
        ctx.arc(o.x, o.y, Bm.length, bm.base - half, bm.base + half); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = `rgba(255,74,154,${0.4 + 0.5 * k})`; ctx.lineWidth = 2; ctx.setLineDash([12, 10]);
        for (const s of [-1, 1]) { ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(o.x + Math.cos(bm.base + s * half) * Bm.length, o.y + Math.sin(bm.base + s * half) * Bm.length); ctx.stroke(); }
      } else {
        ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
        const ex = o.x + Math.cos(bm.cur) * Bm.length, ey = o.y + Math.sin(bm.cur) * Bm.length;
        ctx.strokeStyle = Bm.color; ctx.globalAlpha = 0.35; ctx.lineWidth = Bm.width * 2.4;
        ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(ex, ey); ctx.stroke();
        ctx.globalAlpha = 1; ctx.strokeStyle = '#ffd6ec'; ctx.lineWidth = Bm.width * 0.5; ctx.stroke();
      }
      ctx.setLineDash([]); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
    }
    // Núcleo expuesto: anillo dorado que pulsa.
    for (const r of bs.parts) {
      if (r.cfg.role !== 'core' || !r.unit.alive || !r.unit.open) continue;
      const u = r.unit, k = 0.5 + 0.5 * Math.sin(game.time * 8);
      ctx.strokeStyle = `rgba(255,227,143,${0.5 + 0.4 * k})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(u.x, u.y, u.radius + 12 + 6 * k, 0, Math.PI * 2); ctx.stroke();
    }
    // Carga del Behemot: franja roja a lo largo de la trayectoria.
    const ch = bs.charge;
    if (ch.state === 'warn' || ch.state === 'go') {
      const len = (B.charge ? B.charge.speed * B.charge.time : 700) + 200, w = e.radius * 0.8;
      const k = ch.state === 'warn' ? 1 - ch.t / B.charge.warn : 1;
      ctx.translate(e.x, e.y); ctx.rotate(Math.atan2(ch.dy, ch.dx));
      ctx.fillStyle = `rgba(255,60,60,${0.06 + 0.16 * k})`;
      ctx.fillRect(0, -w, len, w * 2);
      ctx.strokeStyle = `rgba(255,90,90,${0.3 + 0.5 * k})`; ctx.lineWidth = 2; ctx.strokeRect(0, -w, len, w * 2);
      ctx.rotate(-Math.atan2(ch.dy, ch.dx)); ctx.translate(-e.x, -e.y);
    }
    // Grito: círculo que se cierra sobre el Behemot.
    if (bs.scream.state === 'charge' && B.scream) {
      const k = 1 - bs.scream.t / B.scream.charge;
      ctx.strokeStyle = `rgba(255,138,106,${0.3 + 0.5 * k})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(e.x, e.y, B.scream.range * (1 - 0.5 * k), 0, Math.PI * 2); ctx.stroke();
    }
    ctx.restore();
  },
};

// La habilidad "bossFx" del cuerpo del jefe solo dibuja los avisos (la lógica está en G.AI.boss -> G.Boss.update).
G.EnemyAbilities.bossFx = {
  update() {},
  draw(ctx, e, game) { G.Boss.draw(ctx, e, game); },
};
