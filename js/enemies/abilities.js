// Habilidades especiales de los enemigos. Cada una: update(e, dt, game) y opcionalmente draw(ctx, e, game).
// Se ejecutan después del movimiento (G.AI). El estado se guarda en el propio enemigo (e.ab).

// Ángulos para una salva de `count` disparos: el primero directo al jugador, el segundo con anticipación
// (hacia donde estará si sigue igual) y el resto repartidos entre ambos. Así la salva alcanza tanto
// al que se queda quieto como al que huye en línea recta.
G.salvoAngles = function (e, p, speed, count) {
  const direct = Math.atan2(p.y - e.y, p.x - e.x);
  const t = G.vec.dist(e.x, e.y, p.x, p.y) / speed;
  const lead = Math.atan2(p.y + p.vy * t - e.y, p.x + p.vx * t - e.x);
  const out = [];
  for (let i = 0; i < count; i++) {
    const k = count === 1 ? 0 : i / (count - 1);
    out.push(direct + G.util.angleDiff(direct, lead) * k);
  }
  return out;
};

G.EnemyAbilities = {
  // Cardo: cada 6 s, 2 esporas lentas que ralentizan un 40 % durante 3 s.
  sporeVolley: {
    update(e, dt, game) {
      const S = e.def.spore, p = game.player, U = G.util;
      if (e.ab.t === undefined) e.ab.t = S.interval * U.rand(0.4, 1);
      e.ab.t -= dt;
      if (e.ab.t > 0 || !p.alive || G.vec.dist(e.x, e.y, p.x, p.y) > e.def.weapon.range) return;
      e.ab.t = S.interval;
      for (const a of G.salvoAngles(e, p, S.speed, S.count)) {
        const b = game.projectiles.spawn(e.x, e.y, a, S.speed, S.dmg * e.dmgScale, 800, S.radius, S.color, G.TEAM_ENEMY);
        b.effect = { status: 'slow', mult: S.slowMult, duration: S.slowDuration };
        b.style = 'spore';
      }
    },
  },

  // Hidra: cada 9 s carga 0,6 s y lanza 2 pulsos disruptores (inhabilitan 5 s).
  disruptPulse: {
    update(e, dt, game) {
      const P = e.def.pulse, p = game.player, U = G.util;
      if (e.ab.t === undefined) { e.ab.t = P.interval * U.rand(0.4, 0.9); e.ab.charge = 0; }
      if (e.ab.charge > 0) {
        e.ab.charge -= dt;
        e.moveMult = 0.3;
        if (e.ab.charge <= 0) {
          e.moveMult = 1;
          if (!p.alive) return;
          for (const a of G.salvoAngles(e, p, P.speed, P.count)) {
            const b = game.projectiles.spawn(e.x, e.y, a, P.speed, 0, 900, P.radius, P.color, G.TEAM_ENEMY);
            b.effect = { status: 'disable', duration: P.duration };
            b.style = 'pulse';
          }
        }
        return;
      }
      e.ab.t -= dt;
      if (e.ab.t <= 0 && p.alive && G.vec.dist(e.x, e.y, p.x, p.y) < e.def.weapon.range) {
        e.ab.t = P.interval;
        e.ab.charge = P.charge;
      }
    },
    draw(ctx, e) {
      if (!(e.ab.charge > 0)) return;
      const k = 1 - e.ab.charge / e.def.pulse.charge;
      ctx.fillStyle = `rgba(154,184,255,${0.2 + 0.5 * k})`;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.radius * (0.6 + k), 0, Math.PI * 2); ctx.fill();
    },
  },

  // Hidra y Superhidra: melena de cilios (def.cilia). En reposo son pelo (lo dibuja la forma 'hidra'); cada `interval` s
  // algunos se iluminan (warn) y se estiran como tentáculos hasta `reach` px hacia el jugador o hacia donde va.
  // Solo dañan los estirados y una vez por ataque: al tocar al jugador se recogen todos y no puede encadenarse.
  // Estado: ab.phase ('' | warn | extend | hold | retract), ab.t, ab.k (0-1 estirado) y ab.lash [{ i, lead, aim, len }].
  cilia: {
    N: 16,   // tramos de cada tentáculo

    update(e, dt, game) {
      const C = e.def.cilia, p = game.player, S = e.ab;
      if (S.t === undefined) { S.t = C.firstDelay * G.util.rand(0.7, 1.4); S.phase = ''; S.k = 0; S.lash = []; }
      S.t -= dt;
      if (!S.phase) {
        if (S.t > 0) return;
        if (!p.alive || G.vec.dist(e.x, e.y, p.x, p.y) > C.reach + e.radius) { S.t = 0.3; return; }
        S.phase = 'warn'; S.t = C.warn; S.k = 0;
        this.choose(e, C, p);
      }
      if (S.phase === 'warn') {
        this.aim(e, C, p);   // sigue al jugador hasta el final del aviso; después la dirección queda fija
        if (S.t <= 0) { S.phase = 'extend'; S.t = C.extend; }
        return;
      }
      if (S.phase === 'extend') {
        S.k = 1 - Math.max(0, S.t) / C.extend;
        if (S.t <= 0) { S.phase = 'hold'; S.t = C.hold; }
      } else if (S.phase === 'hold') {
        if (S.t <= 0) { S.phase = 'retract'; S.t = C.retract; }
      } else {
        S.k = Math.min(S.k, Math.max(0, S.t) / C.retract);
        if (S.t <= 0) { S.phase = ''; S.t = C.interval; S.lash = []; }
        return;   // recogiéndose ya no hacen nada
      }
      if (p.alive && this.touches(e, C, p, game.time)) {
        S.phase = 'retract'; S.t = C.retract;
        if (p.takeDamage(C.dmg * e.dmgScale, game, false)) {   // con inmunidad o escudo activo no hay efecto
          p.applyStatus('emp', { duration: C.emp });
          game.toast('¡Cilios! Habilidades bloqueadas', C.color);
          game.particles.burst(p.x, p.y, 10, 60, 220, 0.3, 2, C.color, 'spark');
        }
      }
    },

    // Los `lashes` cilios que mejor miran al jugador; el primero va a donde está y el último a donde estará.
    choose(e, C, p) {
      const to = Math.atan2(p.y - e.y, p.x - e.x), idx = [];
      for (let i = 0; i < C.count; i++) idx.push(i);
      const off = (i) => Math.abs(G.util.angleDiff(e.angle + i / C.count * Math.PI * 2, to));
      idx.sort((a, b) => off(a) - off(b));
      e.ab.lash = idx.slice(0, C.lashes).map((i, j) => ({ i, lead: C.lashes > 1 ? j / (C.lashes - 1) * C.lead : 0, aim: to, len: C.rest }));
    },

    aim(e, C, p) {
      for (const c of e.ab.lash) {
        const o = this.root(e, c.i, C), x = p.x + p.vx * c.lead, y = p.y + p.vy * c.lead;
        c.aim = Math.atan2(y - o.y, x - o.x);
        c.len = Math.min(C.reach, G.vec.dist(o.x, o.y, x, y) + 90);
      }
    },

    root(e, i, C) {
      const a = e.angle + i / C.count * Math.PI * 2, r = e.radius * 0.7;
      return { x: e.x + Math.cos(a) * r, y: e.y + Math.sin(a) * r, a };
    },

    // Punto u (0-1) del tentáculo: sale hacia fuera del cuerpo, se curva hacia su objetivo y ondula.
    point(e, c, C, u, time, o) {
      const len = C.rest + (c.len - C.rest) * e.ab.k, v = 1 - u, q = len * 0.35;
      const cx = Math.cos(c.aim), cy = Math.sin(c.aim);
      const w = Math.min(26, len * 0.08) * Math.sin(u * 9 - time * 8 + c.i) * Math.sin(Math.PI * u);
      return {
        x: o.x + 2 * v * u * Math.cos(o.a) * q + u * u * cx * len - cy * w,
        y: o.y + 2 * v * u * Math.sin(o.a) * q + u * u * cy * len + cx * w,
      };
    },

    touches(e, C, p, time) {
      for (const c of e.ab.lash) {
        const o = this.root(e, c.i, C);
        let a = o;
        for (let n = 1; n <= this.N; n++) {
          const b = this.point(e, c, C, n / this.N, time, o);
          if (G.util.segCircle(a.x, a.y, b.x, b.y, p.x, p.y, p.hitRadius + C.width / 2)) return true;
          a = b;
        }
      }
      return false;
    },

    draw(ctx, e, game) {
      const S = e.ab, C = e.def.cilia;
      if (!S.phase) return;
      const warn = S.phase === 'warn', glow = warn ? 1 - Math.max(0, S.t) / C.warn : 1;
      ctx.save();
      ctx.lineCap = 'round';
      for (const c of S.lash) {
        const o = this.root(e, c.i, C);
        if (warn) {   // aviso: línea tenue hasta donde llegará
          ctx.strokeStyle = C.color; ctx.globalAlpha = 0.1 + 0.3 * glow; ctx.lineWidth = 1.5; ctx.setLineDash([8, 10]);
          ctx.beginPath(); ctx.moveTo(o.x, o.y); ctx.lineTo(o.x + Math.cos(c.aim) * c.len, o.y + Math.sin(c.aim) * c.len); ctx.stroke();
          ctx.setLineDash([]);
        }
        ctx.globalAlpha = 1;
        const pts = [o];
        for (let n = 1; n <= this.N; n++) pts.push(this.point(e, c, C, n / this.N, game.time, o));
        for (const [color, mult] of [[e.def.color, 1.5], [warn ? '#ffffff' : C.color, 0.7]]) {   // borde y centro, más finos hacia la punta
          ctx.strokeStyle = color;
          for (let n = 1; n <= this.N; n++) {
            ctx.lineWidth = Math.max(1, C.width * mult * (1 - 0.75 * n / this.N));
            ctx.beginPath(); ctx.moveTo(pts[n - 1].x, pts[n - 1].y); ctx.lineTo(pts[n].x, pts[n].y); ctx.stroke();
          }
        }
        const tip = pts[this.N];
        ctx.fillStyle = '#ffffff'; ctx.globalAlpha = 0.4 + 0.6 * glow;
        ctx.beginPath(); ctx.arc(tip.x, tip.y, C.width * 0.6, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    },
  },

  // Vórtice: cada 14 s crea un área de 240 px (7 s) alrededor del jugador. Ver G.Hazards (vortex).
  vortex: {
    update(e, dt, game) {
      const V = e.def.vortex, p = game.player, U = G.util;
      if (e.ab.t === undefined) e.ab.t = V.firstDelay;
      e.ab.t -= dt;
      if (e.ab.t > 0 || !p.alive || G.vec.dist(e.x, e.y, p.x, p.y) > V.range) return;
      e.ab.t = V.interval;
      const a = Math.random() * Math.PI * 2, off = U.rand(0, 60);
      game.hazards.add({ type: 'vortex', x: p.x + Math.cos(a) * off, y: p.y + Math.sin(a) * off, r: V.radius,
        warn: V.warn, t: V.duration, owner: e });
    },
  },

  // Marcador (segunda habilidad): suelta Strains en ciclo continuo -> oleada mayor -> pausa. Ver def.brood.
  brood: {
    update(e, dt, game) {
      const B = e.def.brood, p = game.player, U = G.util, ab = e.ab;
      if (!p.alive || G.vec.dist(e.x, e.y, p.x, p.y) > B.range) return;   // fuera de alcance el ciclo se detiene
      if (ab.phase === undefined) { ab.phase = 'stream'; ab.t = B.stream; ab.next = 1; }
      ab.t -= dt;
      if (ab.phase === 'stream') {
        ab.next -= dt;
        if (ab.next <= 0) { ab.next += B.every; this.release(e, game, 1); }
        if (ab.t <= 0) {
          this.release(e, game, B.waves[U.randInt(0, B.waves.length - 1)]);
          game.particles.emit(e.x, e.y, 0, 0, 0.4, e.radius * 3, e.def.color, 'ring', 0);
          ab.phase = 'pause'; ab.t = B.pause;
        }
      } else if (ab.t <= 0) { ab.phase = 'stream'; ab.t = B.stream; ab.next = 0; }
    },
    // Hasta `count` Strains alrededor del Marcador, encarados al jugador (sin pasar de def.brood.max vivos).
    release(e, game, count) {
      const p = game.player, U = G.util;
      let alive = 0;
      for (const k of game.enemies) if (k.alive && k.owner === e) alive++;
      const n = Math.min(count, e.def.brood.max - alive);
      for (let i = 0; i < n; i++) {
        const a = e.angle + Math.PI / 2 + (i / Math.max(1, n)) * Math.PI * 2 + U.rand(-0.2, 0.2);
        const k = game.spawnEnemy('strain', e.x + Math.cos(a) * (e.radius + 14), e.y + Math.sin(a) * (e.radius + 14));
        k.owner = e; k.credits = 0;
        k.face(p.x, p.y);
        game.particles.emit(k.x, k.y, 0, 0, 0.15, 10, k.def.color, 'flash', 0);
      }
    },
  },

  // Lumen: haz continuo con apuntado imperfecto.
  beam: {
    update(e, dt, game) {
      const B = e.def.beam, U = G.util;
      const p = G.AI.targetOf(e, game), isP = p === game.player;   // el haz sigue a su objetivo (el jugador o un acompañante)
      const ab = e.ab;
      if (!ab.state) { ab.state = 'off'; ab.t = U.rand(1, 3); }
      ab.t -= dt;
      e.moveMult = ab.state === 'off' ? 1 : 0.2;

      if (ab.state === 'off') {
        if (ab.t <= 0 && p.alive && G.vec.dist(e.x, e.y, p.x, p.y) < B.length * 0.9) {
          const old = isP ? game.playerPosAgo(B.delay) : p;
          ab.state = 'warm'; ab.t = B.warm;
          ab.angle = Math.atan2(old.y - e.y, old.x - e.x);
        }
        return;
      }
      // Gira hacia la posición del jugador de hace B.delay segundos, a velocidad limitada.
      const old = isP ? game.playerPosAgo(B.delay) : p;
      ab.angle = U.turnTowards(ab.angle, Math.atan2(old.y - e.y, old.x - e.x), B.turnRate * U.DEG * dt);
      const ex = e.x + Math.cos(ab.angle) * B.length, ey = e.y + Math.sin(ab.angle) * B.length;
      const f = game.map ? game.map.raycast(e.x, e.y, ex, ey) : 1;
      ab.endX = e.x + (ex - e.x) * f; ab.endY = e.y + (ey - e.y) * f;

      if (ab.state === 'warm') {
        if (ab.t <= 0) { ab.state = 'on'; ab.t = B.on; }
      } else {
        if (p.alive && U.segCircle(e.x, e.y, ab.endX, ab.endY, p.x, p.y, (p.hitRadius || p.radius) + B.width / 2)) {
          if (isP) p.takeDamage(B.dps * e.dmgScale * dt, game, false, true); else p.takeDamage(B.dps * e.dmgScale * dt, game);
          if (Math.random() < 0.4) game.particles.emit(p.x, p.y, U.rand(-80, 80), U.rand(-80, 80), 0.2, 2, B.color, 'dot', 2);
        }
        if (ab.t <= 0) { ab.state = 'off'; ab.t = B.off; }
      }
    },
    draw(ctx, e) {
      const ab = e.ab, B = e.def.beam;
      if (ab.state !== 'warm' && ab.state !== 'on') return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      if (ab.state === 'warm') {
        ctx.strokeStyle = 'rgba(255,63,208,0.35)';
        ctx.lineWidth = 1;
        ctx.setLineDash([8, 8]);
        ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(ab.endX, ab.endY); ctx.stroke();
      } else {
        ctx.strokeStyle = B.color;
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = B.width * 2.2;
        ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(ab.endX, ab.endY); ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.strokeStyle = '#ffd6f4';
        ctx.lineWidth = B.width * 0.5;
        ctx.stroke();
      }
      ctx.restore();
    },
  },

  // Marcador: mientras marca al jugador, los Strains cercanos se vuelven más rápidos y precisos.
  marker: {
    update(e, dt, game) {
      const M = e.def.marker, p = game.player, U = G.util, ab = e.ab;
      if (ab.t === undefined) { ab.t = U.rand(0.5, 1.5); ab.cycleOn = false; }
      ab.t -= dt;
      if (ab.t <= 0) { ab.cycleOn = !ab.cycleOn; ab.t = ab.cycleOn ? M.on : M.off; }
      const inRange = p.alive && G.vec.dist(e.x, e.y, p.x, p.y) < M.range;
      const los = inRange && (!game.map || game.map.raycast(e.x, e.y, p.x, p.y) >= 1);
      e.markOn = ab.cycleOn && los;
    },
    draw(ctx, e, game) {
      if (!e.markOn) return;
      const p = game.player;
      ctx.save();
      ctx.strokeStyle = 'rgba(255,64,64,0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      ctx.fillStyle = 'rgba(255,64,64,0.8)';
      ctx.beginPath(); ctx.arc(p.x, p.y, 3, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    },
  },

  // Arpón: rayo guía de `charge` s (amarillo -> rojo) y disparo que daña y atrae.
  harpoon: {
    update(e, dt, game) {
      const H = e.def.harpoon, p = game.player, ab = e.ab;
      if (!ab.state) { ab.state = 'idle'; ab.t = H.firstDelay; }
      const dist = G.vec.dist(e.x, e.y, p.x, p.y);
      const los = p.alive && dist < H.range && (!game.map || game.map.raycast(e.x, e.y, p.x, p.y) >= 1);

      if (ab.state === 'idle') {
        ab.t -= dt;
        if (ab.t <= 0 && los) { ab.state = 'charge'; ab.t = H.charge; ab.start = game.time; }
        return;
      }
      // Cargando: cancelan perder la línea de visión o un teletransporte del jugador.
      e.moveMult = H.chargeMove || 0.15;
      if (!los || p.lastTeleportTime > ab.start) {
        ab.state = 'idle'; ab.t = H.retry || 1.5; e.moveMult = 1;
        return;
      }
      ab.t -= dt;
      if (ab.t <= 0) {
        const a = Math.atan2(p.y - e.y, p.x - e.x);
        const b = game.projectiles.spawn(e.x, e.y, a, H.speed, H.dmg * e.dmgScale, H.range * 1.2, H.radius, H.color, G.TEAM_ENEMY, 30);
        b.effect = { status: 'pull', duration: H.pullDuration, speed: H.pullSpeed, owner: e };
        ab.state = 'idle'; ab.t = H.cooldown; e.moveMult = 1;
      }
    },
    draw(ctx, e, game) {
      const ab = e.ab;
      if (ab.state !== 'charge') return;
      const k = 1 - ab.t / e.def.harpoon.charge; // 0 -> 1
      // amarillo (255,230,60) -> naranja -> rojo (255,40,30)
      const g = Math.round(230 - 190 * k), b = Math.round(60 - 30 * k);
      const p = game.player;
      ctx.save();
      ctx.strokeStyle = `rgba(255,${g},${b},${0.35 + 0.55 * k})`;
      ctx.lineWidth = 1 + 2.5 * k;
      ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(p.x, p.y); ctx.stroke();
      ctx.restore();
    },
  },

  // Sembrador: deja una mina cada 3 s (máx. 12 activas por Sembrador).
  mines: {
    update(e, dt, game) {
      const M = e.def.mines, U = G.util;
      if (e.ab.t === undefined) e.ab.t = U.rand(1, M.interval);
      e.ab.t -= dt;
      if (e.ab.t > 0) return;
      if (M.minSpeed && Math.hypot(e.vx, e.vy) < M.minSpeed) return;   // solo al pasar: parada no las amontona
      e.ab.t = M.interval;
      if (game.mines.countOwned(e) >= M.max) return;
      const F = e.def.fringe;
      if (F) {   // cae de la punta de un cilio de la parte trasera, según hacia dónde se mueve
        const a = Math.atan2(-e.vy, -e.vx) + U.rand(-0.9, 0.9), r = e.radius * 1.25 + F.rest;
        game.mines.spawn(e.x + Math.cos(a) * r, e.y + Math.sin(a) * r, null, e);
        return;
      }
      game.mines.spawn(e.x - Math.cos(e.angle) * (e.radius + 6), e.y - Math.sin(e.angle) * (e.radius + 6), null, e);
    },
  },

  // Égida y Médula: los efectos de aura se calculan en Game.applyAuras(); aquí solo se dibujan los enlaces.
  // Égida: alterna escudos de luz a sus aliados (guard) y una cúpula hexagonal (dome). Mientras hace una de las dos cosas
  // está `helping` (sin coraza, ver Enemy.takeDamage). Game.applyAuras marca a quien cubre la cúpula (domedBy).
  aegis: {
    // Hexágono con vértices en 0°, 60°... y radio R (centro a vértice).
    hex(ctx, x, y, R) {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * R, y + Math.sin(a) * R); }
      ctx.closePath();
    },
    inside(s, x, y) {
      const dx = Math.abs(x - s.x), dy = Math.abs(y - s.y), h = s.def.aegis.dome.radius * Math.sqrt(3) / 2;
      return dy <= h && dx * Math.sqrt(3) / 2 + dy / 2 <= h;
    },
    // Aliados a los que puede dar escudo: ni partes de otros, ni cuerpos de jefe, ni otras Égidas.
    eligible(e, o) { return o !== e && o.alive && !o.ghost && !o.parent && !o.attached && !o.rock && !o.holo && !o.def.aegis; },

    update(e, dt, game) {
      const A = e.def.aegis, ab = e.ab, U = G.util;
      if (ab.guardCd === undefined) { ab.guardCd = A.guard.first * U.rand(0.7, 1.3); ab.domeCd = A.dome.first * U.rand(0.7, 1.3); ab.guardT = ab.domeT = 0; ab.links = []; }
      ab.guardCd -= dt; ab.domeCd -= dt;
      if (ab.guardT > 0) {
        ab.guardT -= dt;
        ab.links = ab.links.filter((o) => o.alive && o.guardHp > 0);
        if (!ab.links.length) ab.guardT = 0;   // ya no protege a nadie
        if (ab.guardT <= 0) { ab.links = []; ab.guardCd = A.guard.every; }
      }
      if (ab.domeT > 0) { ab.domeT -= dt; if (ab.domeT <= 0) ab.domeCd = A.dome.every; }

      if (ab.guardT <= 0 && ab.domeT <= 0) {
        if (ab.domeCd <= 0 && game.player.alive && G.vec.dist(e.x, e.y, game.player.x, game.player.y) < 1200) {
          ab.domeT = A.dome.duration;
          game.particles.emit(e.x, e.y, 0, 0, 0.5, A.dome.radius, '#bfe2ff', 'ring', 0);
          G.Audio.play('shield', 0.5);
          game.toast('¡Cúpula de la Égida! Entra en ella para dañarlos', e.def.color);
        } else if (ab.guardCd <= 0) {
          const near = [];
          for (const o of game.enemies) {
            if (!this.eligible(e, o) || o.guardHp > 0) continue;
            const d = G.vec.dist(e.x, e.y, o.x, o.y);
            if (d < A.guard.range) near.push({ o, d });
          }
          near.sort((a, b) => a.d - b.d);
          ab.links = near.slice(0, A.guard.targets).map((q) => q.o);
          if (ab.links.length) {
            ab.guardT = A.guard.duration;
            for (const o of ab.links) { o.guardHp = A.guard.hp; o.guardT = A.guard.duration; game.particles.emit(o.x, o.y, 0, 0, 0.35, o.radius + 25, '#bfe2ff', 'ring', 0); }
          } else ab.guardCd = 0.5;
        }
      }
      ab.helping = ab.guardT > 0 || ab.domeT > 0;
      e.moveMult = ab.domeT > 0 ? A.dome.moveMult : 1;
    },
    // Al caer, se apagan los escudos que estaba dando (Enemy.die).
    drop(e) { for (const o of e.ab.links || []) { o.guardHp = 0; o.guardT = 0; } },

    draw(ctx, e, game) {
      const ab = e.ab, A = e.def.aegis;
      ctx.save();
      if (ab.guardT > 0) {
        ctx.strokeStyle = 'rgba(191,226,255,0.75)'; ctx.lineWidth = 2.5;
        for (const o of ab.links) { ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(o.x, o.y); ctx.stroke(); }
      }
      if (ab.domeT > 0) {
        const open = this.inside(e, game.player.x, game.player.y), k = 0.5 + 0.5 * Math.sin(game.time * 5);
        ctx.fillStyle = open ? 'rgba(255,214,107,0.08)' : 'rgba(111,183,255,0.16)';
        ctx.strokeStyle = open ? '#ffd66b' : '#bfe2ff'; ctx.lineWidth = 3 + 2 * k;
        if (ab.domeT < 1.5) ctx.globalAlpha = 0.4 + 0.6 * k;   // avisa de que se apaga
        this.hex(ctx, e.x, e.y, A.dome.radius); ctx.fill(); ctx.stroke();
      }
      if (!ab.helping) {   // coraza: doble hexágono
        ctx.strokeStyle = '#e8f4ff'; ctx.lineWidth = 4; this.hex(ctx, e.x, e.y, e.radius + 9); ctx.stroke();
        ctx.strokeStyle = 'rgba(111,183,255,0.6)'; ctx.lineWidth = 2; this.hex(ctx, e.x, e.y, e.radius + 16); ctx.stroke();
      }
      ctx.restore();
    },
  },
  shieldAura: {
    update() {},
    draw(ctx, e) {
      if (!e.links || !e.links.length) return;
      ctx.save();
      ctx.strokeStyle = 'rgba(111,183,255,0.45)';
      ctx.lineWidth = 1.5;
      ctx.setLineDash([4, 4]);
      for (const o of e.links) { ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(o.x, o.y); ctx.stroke(); }
      ctx.restore();
    },
  },
  healAura: {
    update() {},
    draw(ctx, e) {
      if (!e.links || !e.links.length) return;
      ctx.save();
      ctx.strokeStyle = 'rgba(125,255,154,0.5)';
      ctx.lineWidth = 2;
      for (const o of e.links) { ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(o.x, o.y); ctx.stroke(); }
      ctx.restore();
    },
  },

  // Nodriza (DISENO 3.3): abre sus aberturas y suelta crías mientras tenga menos de `max` vivas. Con las aberturas
  // abiertas recibe ×openDmg de daño (Enemy.takeDamage). Forma simple: { type, count, interval, max, open, openDmg }.
  // Con varios tipos: { groups: [{ type (o lista de tipos), count, interval, max?, delay? }], max, open, openDmg },
  // donde `max` es el tope total de crías vivas y el de cada grupo es opcional.
  spawner: {
    update(e, dt, game) {
      const S = e.def.spawner, ab = e.ab, U = G.util, groups = S.groups || [S];
      // (Mientras duerme, Enemy.update no llega hasta aquí: despierta al acercarse el jugador o al recibir daño.)
      if (!ab.kids) {
        ab.kids = []; ab.n = 0; ab.openT = 0;
        ab.timers = groups.map((g) => 1.5 + (g.delay || 0));
        game.toast(`¡${e.def.name} despierta!`, e.def.color);
      }
      if (ab.openT > 0) ab.openT -= dt;
      ab.kids = ab.kids.filter((k) => k.alive);
      groups.forEach((g, i) => {
        ab.timers[i] -= dt;
        if (ab.timers[i] > 0) return;
        ab.timers[i] = g.interval;
        const inGroup = ab.kids.filter((k) => k.kidGroup === i).length;
        const n = Math.min(g.count, (S.max !== undefined ? S.max : 1e9) - ab.kids.length, (g.max !== undefined ? g.max : 1e9) - inGroup);
        if (n <= 0) return;
        ab.openT = S.open;
        const type = Array.isArray(g.type) ? g.type[Math.floor(Math.random() * g.type.length)] : g.type;
        for (let j = 0; j < n; j++) {
          const side = ab.n++ % 2 ? 1 : -1, a = e.angle + side * Math.PI / 2;
          const k = game.spawnEnemy(type, e.x + Math.cos(a) * (e.radius + 12) + U.rand(-6, 6), e.y + Math.sin(a) * (e.radius + 12) + U.rand(-6, 6));
          k.heading = k.angle = a;
          k.speed = 150;
          k.kidGroup = i;
          k.research = 0;
          if (e.target) k.target = e.target;   // las crías atacan lo mismo que la nodriza (p. ej. la base)
          if (e.tag) k.tag = e.tag + 'Cria';
          ab.kids.push(k);
        }
        game.particles.emit(e.x, e.y, 0, 0, 0.4, e.radius * 1.6, e.def.color, 'ring', 0);
      });
    },
    draw(ctx, e) {
      if (!(e.ab.openT > 0)) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = `rgba(255,120,255,${0.35 * Math.min(1, e.ab.openT * 2)})`;
      for (const side of [-1, 1]) {
        const a = e.angle + side * Math.PI / 2;
        ctx.beginPath(); ctx.arc(e.x + Math.cos(a) * e.radius * 0.8, e.y + Math.sin(a) * e.radius * 0.8, 14, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
    },
  },

  // Matriz Focal: haz que da una vuelta completa cada `period` s (continuo, con aviso de 1 s al despertar).
  // Se corta con los asteroides como el haz del Lumen.
  sweepBeam: {
    update(e, dt, game) {
      const B = e.def.sweep, p = game.player, ab = e.ab, U = G.util;
      if (ab.angle === undefined) { ab.angle = Math.random() * Math.PI * 2; ab.warm = 1; }
      if (ab.warm > 0) ab.warm -= dt;
      ab.angle += (Math.PI * 2 / B.period) * dt;
      const ex = e.x + Math.cos(ab.angle) * B.length, ey = e.y + Math.sin(ab.angle) * B.length;
      const f = game.map ? game.map.raycast(e.x, e.y, ex, ey) : 1;
      ab.endX = e.x + (ex - e.x) * f; ab.endY = e.y + (ey - e.y) * f;
      if (ab.warm > 0) return;
      if (p.alive && U.segCircle(e.x, e.y, ab.endX, ab.endY, p.x, p.y, (p.hitRadius || p.radius) + B.width / 2)) {
        p.takeDamage(B.dps * e.dmgScale * dt, game, false, true);
        if (Math.random() < 0.4) game.particles.emit(p.x, p.y, U.rand(-80, 80), U.rand(-80, 80), 0.2, 2, B.color, 'dot', 2);
      }
    },
    draw(ctx, e) {
      const ab = e.ab, B = e.def.sweep;
      if (ab.endX === undefined) return;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      if (ab.warm > 0) {
        ctx.strokeStyle = 'rgba(255,200,80,0.35)'; ctx.lineWidth = 1; ctx.setLineDash([8, 8]);
        ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(ab.endX, ab.endY); ctx.stroke();
      } else {
        ctx.strokeStyle = B.color; ctx.globalAlpha = 0.35; ctx.lineWidth = B.width * 2.2;
        ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(ab.endX, ab.endY); ctx.stroke();
        ctx.globalAlpha = 1; ctx.strokeStyle = '#fff1c4'; ctx.lineWidth = B.width * 0.5; ctx.stroke();
      }
      ctx.restore();
    },
  },

  // Cirial: al llegar junto al jugador se detiene, parpadea 1 s y explota (ver también Enemy.die). La espora en vuelo, no.
  fuse: {
    update(e, dt, game) {
      const F = e.def.fuse, p = game.player;
      if (e.cir && e.cir.state === 'spore') return;
      if (p.alive && G.vec.dist(e.x, e.y, p.x, p.y) < F.trigger * e.radius / e.def.radius + e.radius) e.die(game, false);
    },
    draw(ctx, e) {   // aviso de siembra: un anillo se cierra sobre el Cirial hasta que expulsa la camada
      const c = e.cir;
      if (!c || c.state !== 'sow') return;
      const k = Math.max(0, c.t / e.def.sow.charge);
      ctx.save();
      ctx.strokeStyle = `rgba(212,255,74,${0.8 - 0.5 * k})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(e.x, e.y, e.radius * (1.2 + 1.8 * k), 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    },
  },
};
