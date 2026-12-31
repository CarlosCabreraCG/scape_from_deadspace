// Comportamientos de movimiento. Cada uno ajusta vx, vy, angle (y dispara su arma básica si la tiene).
// La integración de la posición la hace G.Enemy.update; las habilidades especiales, G.EnemyAbilities.
G.AI = {
  // A quién persigue/dispara: el jugador, o un objetivo de misión (G.MissionAlly) si el enemigo lo tiene
  // asignado (e.target) y sigue vivo. Los objetivos tienen x, y, vx, vy, alive y hitRadius como el jugador.
  // Las habilidades especiales (esporas, haces, arpones...) siguen apuntando solo al jugador.
  targetOf(e, game) {
    const t = e.target;
    if (t && t.alive) return t;
    if (t) e.target = null;
    return game.player;
  },

  // Persigue al jugador con giro limitado (Parásito, Cirial...). Velocidad siempre hacia donde "mira".
  // Los que tienen `osc` (Strains) usan el comportamiento oscilante (ver oscillator).
  chaser(e, dt, game) {
    if (e.osc) return G.AI.oscillator(e, dt, game);
    const d = e.def, p = G.AI.targetOf(e, game), U = G.util;
    let speed = d.speed * e.speedMult, turn = d.turnRate;
    // Bonificación del Marcador para los Strains cercanos al jugador marcado.
    if (d.markable && game.marked && G.vec.dist(e.x, e.y, p.x, p.y) < game.markStrainRadius) {
      speed *= 1 + game.markSpeedBonus;
      turn *= 1 + game.markTurnBonus;
    }
    if (p.alive) {
      const target = Math.atan2(p.y - e.y, p.x - e.x);
      e.heading = U.turnTowards(e.heading, target, turn * U.DEG * dt);
    }
    e.speed = Math.min(speed, e.speed + d.accel * dt);
    e.vx = Math.cos(e.heading) * e.speed;
    e.vy = Math.sin(e.heading) * e.speed;
    e.angle = e.heading;
  },

  // Cirial: 'spore' (lanzada, frena sola) -> 'grow' (quieta, incuba y crece hasta madurar) -> 'chase' (persigue y explota) y, si
  // no es de la última generación, cada `interval` s 'sow' (se detiene y expulsa la camada). Datos en def.sow.
  cirial(e, dt, game) {
    const C = e.def.sow, c = e.cir || G.AI.cirialInit(e, 1, 'chase'), size = C.sizes[c.gen - 1];
    if (c.state === 'spore' || c.state === 'grow') {
      const f = Math.max(0, 1 - 3 * dt);
      e.vx *= f; e.vy *= f; e.speed = 0;
      if (c.state === 'spore') { c.t -= dt; if (c.t <= 0) c.state = 'grow'; return; }
      G.AI.cirialResize(e, Math.min(size, c.k + size * (1 - C.born) / C.grow * dt));
      if (c.k >= size) { c.state = 'chase'; c.t = C.firstDelay; e.face(game.player.x, game.player.y); }
      return;
    }
    c.t -= dt;
    if (c.state === 'sow') {
      G.AI.steer(e, 0, 0, 0, e.def.accel * 2, dt); e.speed = 0;
      if (c.t <= 0) { G.AI.cirialSow(e, game); c.state = 'chase'; c.t = C.interval; }
      return;
    }
    if (c.gen < C.sizes.length && c.t <= 0) {
      if (G.AI.cirialRoom(game, C) >= C.count[0]) { c.state = 'sow'; c.t = C.charge; return; }
      c.t = 1.5;   // sin sitio para una camada: sigue persiguiendo y lo intenta luego
    }
    e.speedMult = 1 + C.agile * (1 - c.k);
    G.AI.chaser(e, dt, game);
  },

  cirialInit(e, gen, state) {
    e.cir = { gen, state, t: state === 'spore' ? e.def.sow.flight : e.def.sow.firstDelay, k: 1, hp0: e.maxHp };
    return e.cir;
  },

  // Cambia el tamaño (1 = adulto de la primera generación): el casco va con el cuadrado y conserva el daño ya recibido.
  cirialResize(e, k) {
    const c = e.cir, max = c.hp0 * k * k;
    e.hp = Math.max(1, e.hp + max - e.maxHp); e.maxHp = max;
    c.k = k; e.radius = e.def.radius * k;
  },

  // Cuántos Cirials caben aún.
  cirialRoom(game, C) {
    let n = 0;
    for (const o of game.enemies) if (o.alive && o.def.sow) n++;
    return C.max - n;
  },

  // Expulsa una camada en todas direcciones. Cuenta para el mismo objetivo de misión que la madre.
  cirialSow(e, game) {
    const C = e.def.sow, U = G.util, gen = e.cir.gen + 1, room = G.AI.cirialRoom(game, C);
    if (room < C.count[0]) return;
    const n = Math.min(room, U.randInt(C.count[0], C.count[1])), a0 = Math.random() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * Math.PI * 2 + U.rand(-0.25, 0.25), v = C.throwSpeed * U.rand(0.75, 1.15);
      const k = game.spawnEnemy(e.defId, e.x + Math.cos(a) * e.radius, e.y + Math.sin(a) * e.radius);
      k.maxHp = k.hp = e.cir.hp0;   // la misma base que la madre (la misión pudo cambiarle el casco o el daño)
      k.dmgScale = e.dmgScale;
      G.AI.cirialInit(k, gen, 'spore');
      G.AI.cirialResize(k, C.sizes[gen - 1] * C.born);
      k.angle = k.heading = a; k.vx = Math.cos(a) * v; k.vy = Math.sin(a) * v;
      k.credits = 0; k.research = 0;
      k.tag = e.tag; k.target = e.target; k.holo = e.holo;
    }
    game.particles.burst(e.x, e.y, 14, 60, 260, 0.5, 3, '#d4ff4a', 'spark');
    game.particles.emit(e.x, e.y, 0, 0, 0.4, e.radius * 2.4, '#d4ff4a', 'ring', 0);
  },

  // Strain: alterna al azar entre dos comportamientos.
  //  Perseguidor (mode 1): rumbo PERFECTO al jugador a chaseSpeed durante modeT s.
  //  Precipitador (mode 2): rushLeft (2-3) embestidas; cada una apunta al jugador con un error y mantiene rumbo `hold` s
  //  (si no te mueves de forma impredecible te alcanza; si te mueves, pasa de largo). Al acabar vuelve a perseguidor.
  oscillator(e, dt, game) {
    const d = e.def, O = e.osc, p = G.AI.targetOf(e, game), U = G.util;
    let chase = O.chaseSpeed, rush = O.rushSpeed;
    if (d.markable && game.marked && G.vec.dist(e.x, e.y, p.x, p.y) < game.markStrainRadius) {
      chase *= 1 + game.markSpeedBonus; rush *= 1 + game.markSpeedBonus;
    }
    if (e.mode === 0) {   // al azar y desfasados: una horda no se mueve al unísono
      e.mode = Math.random() < 0.5 ? 1 : 2;
      e.modeT = U.rand(O.chaseTime[0], O.chaseTime[1]) * (0.4 + 0.6 * Math.random());
      e.rushLeft = U.randInt(O.rushes[0], O.rushes[1]);
    }
    if (!p.alive) {   // sin objetivo: sigue recto
      e.vx = Math.cos(e.heading) * e.speed; e.vy = Math.sin(e.heading) * e.speed;
      return;
    }
    const bearing = Math.atan2(p.y - e.y, p.x - e.x), dist = G.vec.dist(e.x, e.y, p.x, p.y);
    const accel = d.accel;
    // Alcance (Mega-strain): si el jugador se aleja demasiado, rumbo directo y a toda velocidad hasta volver a estar cerca.
    const C = O.catchUp;
    if (C) {
      if (dist > C.start) e.catching = true;
      else if (dist < C.stop) e.catching = false;
      if (e.catching) {
        e.mode = 1; e.modeT = Math.max(e.modeT, O.chaseTime[0]); e.rushT = 0;
        e.heading = e.angle = bearing;
        e.speed = Math.min(C.speed, e.speed + accel * dt);
        e.vx = Math.cos(e.heading) * e.speed; e.vy = Math.sin(e.heading) * e.speed;
        return;
      }
    }
    if (e.mode === 1) {
      e.heading = bearing;   // vector perfecto
      e.speed = e.speed > chase ? Math.max(chase, e.speed - O.decel * dt) : Math.min(chase, e.speed + accel * dt);
      e.modeT -= dt;
      if (e.modeT <= 0) { e.mode = 2; e.rushLeft = U.randInt(O.rushes[0], O.rushes[1]); e.rushCd = 0; e.rushT = 0; }
    } else if (e.rushT > 0) {
      e.rushT -= dt;
      e.speed = Math.min(rush, e.speed + accel * 3 * dt);
      if (e.rushT <= 0) {
        e.rushCd = O.cooldown; e.recoverT = O.recoverTime; e.rushLeft--;
        if (e.rushLeft <= 0) { e.mode = 1; e.modeT = U.rand(O.chaseTime[0], O.chaseTime[1]); }
      }
    } else {
      let turn = d.turnRate;
      if (e.recoverT > 0) { e.recoverT -= dt; turn *= O.recoverTurn; }
      e.heading = U.turnTowards(e.heading, bearing, turn * U.DEG * dt);
      e.speed = e.speed > chase ? Math.max(chase, e.speed - O.decel * dt) : Math.min(chase, e.speed + accel * dt);
      if (e.rushCd > 0) e.rushCd -= dt;
      else if (dist < O.range) {
        e.rushT = O.hold;
        e.heading = bearing + (Math.random() < 0.5 ? -1 : 1) * U.rand(O.aimMin, O.aimMax);   // apunta, pero no perfecto
      }
    }
    e.vx = Math.cos(e.heading) * e.speed;
    e.vy = Math.sin(e.heading) * e.speed;
    e.angle = e.heading;
  },

  // Se mantiene a distancia (keepDistance), rodea al jugador y le dispara si tiene arma.
  kiteShooter(e, dt, game) {
    const d = e.def, p = G.AI.targetOf(e, game), U = G.util;
    let dx = p.x - e.x, dy = p.y - e.y;
    const dist = Math.sqrt(dx * dx + dy * dy) || 1;
    dx /= dist; dy /= dist;

    e.orbitT -= dt;
    if (e.orbitT <= 0) {
      e.orbitT = U.rand(2, 4.5);
      if (Math.random() < 0.5) e.orbitDir *= -1;
    }

    let mx = 0, my = 0;
    if (p.alive) {
      const [near, far] = d.keepDistance;
      if (dist > far) { mx = dx; my = dy; }
      else if (dist < near) { mx = -dx; my = -dy; }
      else { mx = -dy * e.orbitDir; my = dx * e.orbitDir; }
    }
    // Persecución con ritmo: si el jugador se aleja (dist > far) acelera hasta C.boost veces; si se aleja demasiado, pierde el ritmo.
    const cm = d.chase && p.alive ? G.AI.chaseMult(d.chase, dist - d.keepDistance[1]) : 1;
    // matchSpeed: true = la velocidad del jugador; 'min' = la propia, pero nunca menos que la del jugador.
    const pl = game.player, speed = d.matchSpeed ? Math.max(pl.topSpeed, d.matchSpeed === 'min' ? d.speed : 0) : d.speed, accel = d.matchSpeed ? Math.max(d.accel, pl.topAccel) : d.accel;
    G.AI.steer(e, mx, my, speed * e.moveMult * cm, accel * Math.max(1, cm), dt);

    if (p.alive) e.angle = U.turnTowards(e.angle, Math.atan2(dy, dx), d.turnRate * U.DEG * dt);
    G.AI.fireWeapon(e, dt, game, dist, p);
  },

  // Multiplicador de velocidad según cuánto se ha alejado el jugador (`over` px más allá de la distancia máxima de combate):
  // 1 hasta over = 0; sube a `boost` en `ramp` px; se mantiene hasta `giveUp`; cae a `slack` en `fade` px (ya no puede alcanzarlo).
  chaseMult(C, over) {
    if (over <= 0) return 1;
    if (over <= C.giveUp) return 1 + (C.boost - 1) * Math.min(1, over / C.ramp);
    return Math.max(C.slack, C.boost - (C.boost - C.slack) * Math.min(1, (over - C.giveUp) / C.fade));
  },

  // Lento o estático (Matriz, dianas): deriva hacia el jugador si está despierto (e.awake) y gira hacia él.
  // Con `keepDistance: [mín, máx]` se acerca hasta esa franja, la rodea despacio y retrocede si el objetivo se le echa encima.
  drifter(e, dt, game) {
    const d = e.def, p = G.AI.targetOf(e, game), U = G.util;
    let mx = 0, my = 0;
    if (e.awake && p.alive && d.speed > 0) {
      const dist = G.vec.dist(e.x, e.y, p.x, p.y) || 1;
      const K = d.keepDistance, ux = (p.x - e.x) / dist, uy = (p.y - e.y) / dist;
      if (dist > (K ? K[1] : 350)) { mx = ux; my = uy; }
      else if (K && dist < K[0]) { mx = -ux; my = -uy; }
      else if (K) { mx = -uy * e.orbitDir; my = ux * e.orbitDir; }
    }
    G.AI.steer(e, mx, my, d.speed * e.moveMult, d.accel, dt);
    if (e.awake && p.alive && d.turnRate > 0) {
      e.angle = U.turnTowards(e.angle, Math.atan2(p.y - e.y, p.x - e.x), d.turnRate * U.DEG * dt);
    }
  },

  // Diana móvil (nivel 3): deambula por puntos al azar dentro de `wander.radius` px de donde apareció, sin atacar.
  wanderer(e, dt, game) {
    const d = e.def, W = d.wander, U = G.util;
    if (!e.wn) e.wn = { hx: e.x, hy: e.y, tx: e.x, ty: e.y };
    const w = e.wn;
    if (G.vec.dist(e.x, e.y, w.tx, w.ty) < W.reach) {
      for (let k = 0; k < 8; k++) {
        const a = Math.random() * Math.PI * 2, r = U.rand(W.radius * 0.4, W.radius);
        w.tx = w.hx + Math.cos(a) * r; w.ty = w.hy + Math.sin(a) * r;
        if (!game.map || game.map.isFree(w.tx, w.ty, e.radius + 6)) break;
      }
    }
    const gd = G.vec.dist(e.x, e.y, w.tx, w.ty) || 1;
    G.AI.steer(e, (w.tx - e.x) / gd, (w.ty - e.y) / gd, d.speed * e.moveMult, d.accel, dt);
  },

  // Apoyo (Égida, Médula): se coloca detrás de un aliado respecto al jugador; huye si el jugador se acerca.
  support(e, dt, game) {
    const d = e.def, p = game.player, U = G.util;
    const toP = G.vec.dist(e.x, e.y, p.x, p.y) || 1;
    let mx = 0, my = 0;
    if (p.alive) {
      if (toP < d.keepDistance[0]) {
        mx = (e.x - p.x) / toP; my = (e.y - p.y) / toP;
      } else {
        // Aliado "protegible" más cercano (no de apoyo)
        let ally = null, best = 700;
        for (const o of game.enemies) {
          if (o === e || !o.alive || o.def.ai === 'support' || o.attached || o.parent || o.ghost) continue;
          const dd = G.vec.dist(e.x, e.y, o.x, o.y);
          if (dd < best) { best = dd; ally = o; }
        }
        if (ally) {
          const ad = G.vec.dist(ally.x, ally.y, p.x, p.y) || 1;
          const gx = ally.x + ((ally.x - p.x) / ad) * 90, gy = ally.y + ((ally.y - p.y) / ad) * 90;
          const gd = G.vec.dist(e.x, e.y, gx, gy);
          if (gd > 20) { mx = (gx - e.x) / gd; my = (gy - e.y) / gd; }
        } else if (toP > d.keepDistance[1]) {
          mx = (p.x - e.x) / toP; my = (p.y - e.y) / toP;
        }
      }
      e.angle = U.turnTowards(e.angle, Math.atan2(p.y - e.y, p.x - e.x), d.turnRate * U.DEG * dt);
    }
    G.AI.steer(e, mx, my, d.speed * e.moveMult, d.accel, dt);
  },

  // Acechador: se acerca por la espalda, asesta 2 cuchilladas y se retira.
  stalker(e, dt, game) {
    const d = e.def, p = game.player, U = G.util, S = d.strike;
    if (!e.stalk) e.stalk = { state: 'approach', t: 0, hits: 0 };
    const st = e.stalk;
    let mx = 0, my = 0, speed = d.speed;

    if (!p.alive) { G.AI.steer(e, 0, 0, speed, d.accel, dt); return; }
    const toP = G.vec.dist(e.x, e.y, p.x, p.y) || 1;

    if (st.state === 'approach') {
      // Punto a la espalda del jugador (opuesto a hacia donde apunta)
      const gx = p.x - Math.cos(p.angle) * S.behind, gy = p.y - Math.sin(p.angle) * S.behind;
      const gd = G.vec.dist(e.x, e.y, gx, gy) || 1;
      mx = (gx - e.x) / gd; my = (gy - e.y) / gd;
      // Ya está a la espalda (o pegado): se lanza al ataque.
      if (gd < 25 || toP < e.radius + p.hitRadius + 14) { st.state = 'strike'; st.hits = S.hits; st.t = 0.12; }
    } else if (st.state === 'strike') {
      mx = (p.x - e.x) / toP; my = (p.y - e.y) / toP;
      speed = p.maxSpeed * 1.2; // se pega al jugador mientras ataca
      st.t -= dt;
      if (st.t <= 0 && st.hits > 0) {
        if (toP < e.radius + p.hitRadius + 45) {
          p.takeDamage(S.dmg * e.dmgScale, game, false);
          game.particles.burst(p.x, p.y, 8, 80, 260, 0.25, 2, d.color, 'spark');
        }
        e.revealT = 0.6;
        st.hits--; st.t = S.gap;
      }
      if (st.hits <= 0 && st.t <= 0) { st.state = 'retreat'; st.t = S.retreat; }
    } else {
      mx = (e.x - p.x) / toP; my = (e.y - p.y) / toP;
      st.t -= dt;
      if (st.t <= 0) st.state = 'approach';
    }
    G.AI.steer(e, mx, my, speed, d.accel, dt);
    const sp = Math.hypot(e.vx, e.vy);
    if (sp > 10) e.angle = U.turnTowards(e.angle, Math.atan2(e.vy, e.vx), d.turnRate * U.DEG * dt);
  },

  // Macro-acechador: da la vuelta hasta la espalda del jugador, se descubre, suelta un abanico de Acechadores y se retira.
  macroStalker(e, dt, game) {
    const d = e.def, p = game.player, U = G.util, S = d.ambush;
    if (!e.stalk) e.stalk = { state: 'approach', t: S.patience, hits: 0, kids: [] };
    const st = e.stalk;
    if (!p.alive) { G.AI.steer(e, 0, 0, d.speed, d.accel, dt); return; }
    let mx = 0, my = 0, speed = d.speed;
    const toP = G.vec.dist(e.x, e.y, p.x, p.y) || 1;
    st.t -= dt;

    if (st.state === 'approach') {
      const gx = p.x - Math.cos(p.angle) * S.behind, gy = p.y - Math.sin(p.angle) * S.behind;
      const gd = G.vec.dist(e.x, e.y, gx, gy) || 1;
      mx = (gx - e.x) / gd; my = (gy - e.y) / gd;
      speed = Math.max(speed, p.topSpeed * 1.2);   // siempre acaba alcanzando la espalda
      // En posición (o, si el jugador no deja de girar, harto de esperar pero cerca): se descubre.
      if (gd < 70 || (st.t <= 0 && toP < S.behind * 1.8)) {
        st.state = 'charge'; st.t = S.charge;
        game.particles.emit(e.x, e.y, 0, 0, S.charge, 90, d.color, 'ring', 0);
        G.Audio.play('alarm', 1);
      }
    } else if (st.state === 'charge') {
      e.revealT = 0.4;
      if (st.t <= 0) {
        st.kids = st.kids.filter((k) => k.alive);
        const n = Math.min(S.count, S.max - st.kids.length), a0 = Math.atan2(p.y - e.y, p.x - e.x);
        for (let i = 0; i < n; i++) {
          const a = a0 + (n > 1 ? i / (n - 1) - 0.5 : 0) * 150 * U.DEG;
          const k = game.spawnEnemy(S.kid, e.x + Math.cos(a) * 60, e.y + Math.sin(a) * 60);
          k.vx = Math.cos(a) * 420; k.vy = Math.sin(a) * 420; k.angle = k.heading = a;
          k.credits = 0; k.research = 0; k.revealT = 0.6;
          st.kids.push(k);
        }
        if (n > 0) game.toast('¡Macro-acechador a tu espalda!', d.color);
        game.particles.burst(e.x, e.y, 24, 80, 340, 0.45, 3, d.color, 'spark');
        st.state = 'linger'; st.t = S.linger;
      }
    } else if (st.state === 'linger') {
      e.revealT = 0.4; speed *= 0.3;   // visible y lento: el momento de dispararle
      mx = (e.x - p.x) / toP; my = (e.y - p.y) / toP;
      if (st.t <= 0) { st.state = 'retreat'; st.t = S.retreat; }
    } else {
      if (toP < 900) { mx = (e.x - p.x) / toP; my = (e.y - p.y) / toP; }
      if (st.t <= 0) { st.state = 'approach'; st.t = S.patience; }
    }
    G.AI.steer(e, mx, my, speed, d.accel, dt);
    e.angle = U.turnTowards(e.angle, st.state === 'charge' || st.state === 'linger' || Math.hypot(e.vx, e.vy) < 10
      ? Math.atan2(p.y - e.y, p.x - e.x) : Math.atan2(e.vy, e.vx), d.turnRate * U.DEG * dt);
  },

  // Parte de un jefe sin comportamiento propio (placas, núcleos): el jefe la maneja (G.Boss).
  inert() {},

  // El cuerpo de un jefe: toda su lógica está en js/bosses/bossbase.js.
  boss(e, dt, game) { G.Boss.update(e, dt, game); },

  // Torreta fija (la mueve su padre, Enemy.parent): solo gira hacia el objetivo y dispara si tiene arma.
  turret(e, dt, game) {
    const d = e.def, p = G.AI.targetOf(e, game), U = G.util;
    if (!p.alive) return;
    e.angle = U.turnTowards(e.angle, Math.atan2(p.y - e.y, p.x - e.x), (d.turnRate || 200) * U.DEG * dt);
    G.AI.fireWeapon(e, dt, game, G.vec.dist(e.x, e.y, p.x, p.y), p);
  },

  // Vant de un legionario: orbita a su dueño (e.owner) y dispara al jugador si está a tiro. Muere con el dueño.
  wingman(e, dt, game) {
    const d = e.def, o = e.owner, p = game.player, U = G.util;
    if (!o || !o.alive) { e.die(game, false); return; }
    e.orbitA = (e.orbitA || 0) + dt * 1.6;
    // Los vants copiados de una nave (d.hunt) rodean al jugador cuando su dueño está cerca, como los del jugador.
    const hunt = d.hunt && p.alive && G.vec.dist(o.x, o.y, p.x, p.y) < 650, c = hunt ? p : o, r = hunt ? d.hunt : 70;
    const gx = c.x + Math.cos(e.orbitA + e.orbitOff) * r, gy = c.y + Math.sin(e.orbitA + e.orbitOff) * r;
    const gd = G.vec.dist(e.x, e.y, gx, gy) || 1;
    G.AI.steer(e, (gx - e.x) / gd, (gy - e.y) / gd, Math.min(d.speed, gd * 4), d.accel, dt);
    if (p.alive) {
      e.angle = U.turnTowards(e.angle, Math.atan2(p.y - e.y, p.x - e.x), d.turnRate * U.DEG * dt);
      G.AI.fireWeapon(e, dt, game, G.vec.dist(e.x, e.y, p.x, p.y), p);
    }
  },

  // Legionario (DISENO 3.4). El Vástago se mueve de lado (kiteShooter), esquiva y lanza Strains; los espejo
  // (e.mirror: Réplica y Heraldo) usan las armas y habilidades de la nave copiada (G.Mirror.update).
  legion(e, dt, game) {
    const d = e.def, L = e.legionCfg || d.legion, p = game.player, U = G.util;
    const lg = e.lg || (e.lg = { dodgeCd: U.rand(1, 2.5), tpCd: 2, boostCd: 3, boostT: 0, shieldCd: 0, shieldT: 0, immuneT: 0, hits: [] });
    for (const k of ['dodgeCd', 'tpCd', 'boostCd', 'boostT', 'shieldCd', 'shieldT', 'immuneT']) if (lg[k] > 0) lg[k] -= dt;
    if (e.mirror) return G.Mirror.update(e, dt, game, lg);

    const dist = p.alive ? G.vec.dist(e.x, e.y, p.x, p.y) : 9999;
    const dx = (p.x - e.x) / (dist || 1), dy = (p.y - e.y) / (dist || 1);
    G.AI.kiteShooter(e, dt, game);

    if (!p.alive) return;
    // Esquiva lateral: un impulso perpendicular a la línea de fuego de vez en cuando.
    if (L.dodge && lg.dodgeCd <= 0 && dist < 700) {
      const side = Math.random() < 0.5 ? -1 : 1;
      e.vx += -dy * side * 320; e.vy += dx * side * 320;
      const every = L.dodgeEvery || [2, 3.5];
      lg.dodgeCd = U.rand(every[0], every[1]);
      game.particles.burst(e.x, e.y, 6, 40, 160, 0.25, 2, d.color, 'spark');
    }
    // Strains como misiles.
    if (L.strains) {
      if (lg.strainCd === undefined) lg.strainCd = L.strains.first;
      lg.strainCd -= dt;
      if (lg.strainCd <= 0 && dist < L.strains.range) {
        lg.strainCd = L.strains.interval;
        G.AI.launchStrains(e, game, L.strains);
      }
    }
  },

  // Lanza Strains desde los costados en plena embestida (modo precipitador, con error de puntería).
  launchStrains(e, game, S) {
    const p = game.player, U = G.util;
    let alive = game.enemies.filter((k) => k.alive && k.owner === e && k.osc).length;
    for (let i = 0; i < S.count && alive < S.max; i++, alive++) {
      const side = i % 2 ? 1 : -1, a = e.angle + side * Math.PI / 2;
      const k = game.spawnEnemy('strain', e.x + Math.cos(a) * (e.radius + 12), e.y + Math.sin(a) * (e.radius + 12));
      const O = k.osc;
      k.owner = e; k.credits = 0;
      k.mode = 2; k.rushLeft = O.rushes[1]; k.rushT = O.hold;
      k.speed = O.rushSpeed * 0.7;
      k.angle = k.heading = Math.atan2(p.y - k.y, p.x - k.x) + side * U.rand(O.aimMin, O.aimMax);
      game.particles.emit(k.x, k.y, 0, 0, 0.15, 10, k.def.color, 'flash', 0);
    }
  },

  // Entrada de daño de un legionario. Con escudo activable (copiado de la nave): más de 30 de daño en menos de 1 s lo
  // enciende (inmune mientras dura y empuja al jugador). Devuelve el daño que pasa.
  legionHit(e, amount, game) {
    const L = e.legionCfg || e.def.legion, lg = e.lg;
    if (!lg) return amount;
    if (lg.shieldT > 0 || lg.immuneT > 0) return 0;
    if (e.mirror && Math.random() < e.mirror.ship.deflectChance) return 0;   // copia la pasiva del Vórtice
    if (L.shield) {
      const now = game.time, A = G.data.abilities.activeShield;
      lg.hits.push({ t: now, a: amount });
      while (lg.hits.length && lg.hits[0].t < now - 1) lg.hits.shift();
      if (lg.shieldCd <= 0 && lg.hits.reduce((s, h) => s + h.a, 0) > 30) {
        lg.shieldT = A.duration; lg.shieldCd = A.cooldown * e.mirror.ship.cdMult; lg.hits.length = 0;
        const p = game.player, dist = G.vec.dist(e.x, e.y, p.x, p.y) || 1;
        if (dist < A.pushRadius) { p.vx += (p.x - e.x) / dist * 300; p.vy += (p.y - e.y) / dist * 300; }
        game.particles.emit(e.x, e.y, 0, 0, 0.4, e.radius * 3, '#a0e6ff', 'ring', 0);
      }
    }
    return amount;
  },

  // Acerca la velocidad a (dirX,dirY)*speed con aceleración limitada.
  steer(e, dirX, dirY, speed, accel, dt) {
    let dvx = dirX * speed - e.vx, dvy = dirY * speed - e.vy;
    const lim = accel * dt, dl = Math.sqrt(dvx * dvx + dvy * dvy);
    if (dl > lim) { dvx *= lim / dl; dvy *= lim / dl; }
    e.vx += dvx; e.vy += dvy;
  },

  // Arma básica (con ráfagas opcionales).
  fireWeapon(e, dt, game, dist, target) {
    const w = e.def.weapon, p = target || game.player, U = G.util;
    if (!w || !p.alive) return;
    if (e.burstLeft > 0) {
      e.burstT -= dt;
      if (e.burstT <= 0) { G.AI.shoot(e, game, w); e.burstLeft--; e.burstT = w.burstGap; }
      return;
    }
    e.fireCd -= dt;
    if (e.fireCd <= 0 && dist < w.range && e.moveMult > 0.5) {
      if (w.burst) { e.burstLeft = w.burst; e.burstT = 0; }
      else G.AI.shoot(e, game, w);
      e.fireCd = w.interval * U.rand(0.85, 1.15) * e.waitMult;
      e.waitMult = 1;
    }
  },

  // Dirección a la que apuntar para interceptar al objetivo con un proyectil de velocidad `speed` (fracción `lead` de la predicción).
  leadAngle(e, t, speed, lead) {
    const rx = t.x - e.x, ry = t.y - e.y, vx = (t.vx || 0) * lead, vy = (t.vy || 0) * lead;
    const A = vx * vx + vy * vy - speed * speed, B = 2 * (rx * vx + ry * vy), C = rx * rx + ry * ry;
    let T = 0;
    if (Math.abs(A) < 1e-6) T = B !== 0 ? -C / B : 0;
    else {
      const D = B * B - 4 * A * C;
      if (D >= 0) { const s = Math.sqrt(D), t1 = (-B - s) / (2 * A), t2 = (-B + s) / (2 * A); T = Math.min(t1 > 0 ? t1 : Infinity, t2 > 0 ? t2 : Infinity); }
    }
    if (!isFinite(T) || T < 0) T = 0;
    return Math.atan2(ry + vy * T, rx + vx * T);
  },

  shoot(e, game, w) {
    const U = G.util;
    G.Audio.at('enemyShot', e.x, e.y, 0.06);
    // Patrón de disparos (Cardo): velocidad, daño, puntería adelantada y espera hasta el siguiente.
    let speed = w.projSpeed, dmg = w.dmg, spread = w.spread, aim = e.angle;
    if (w.pattern) {
      const st = w.pattern[e.shotI % w.pattern.length]; e.shotI++;
      speed *= st.speedMult || 1; dmg *= st.dmgMult || 1; spread *= st.spreadMult === undefined ? 1 : st.spreadMult;
      e.waitMult = st.wait || 1;
      if (st.lead) aim = G.AI.leadAngle(e, G.AI.targetOf(e, game), speed, st.lead);
    }
    const a = aim + U.rand(-spread, spread) * U.DEG;
    const x = e.x + Math.cos(e.angle) * (e.radius + 4), y = e.y + Math.sin(e.angle) * (e.radius + 4);
    if (w.twin) {   // dos cañones paralelos (naves espejo)
      for (const side of [-1, 1]) {
        const gap = w.gap || 6;
        const ox = x - Math.sin(e.angle) * gap * side, oy = y + Math.cos(e.angle) * gap * side;
        game.projectiles.spawn(ox, oy, a, speed, dmg * e.dmgScale, w.range, w.radius, w.color, G.TEAM_ENEMY);
      }
    } else {
      game.projectiles.spawn(x, y, a, speed, dmg * e.dmgScale, w.range, w.radius, w.color, G.TEAM_ENEMY);
    }
    game.particles.emit(x, y, 0, 0, 0.1, 8, w.color, 'flash', 0);
  },
};
