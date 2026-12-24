// Habilidades activas del jugador (boost, teletransporte, escudo Q) y bot de reparación.
G.Abilities = {
  handleInput(ship, game) {
    const i = game.input, sys = ship.sys;
    if (sys.boost && (i.pressed(G.Keys.code('boost')) || (G.Keys.code('boost') === 'ShiftLeft' && i.pressed('ShiftRight')))) this.boost(ship, game);
    if (sys.dash && (i.pressed(G.Keys.code('boost')) || (G.Keys.code('boost') === 'ShiftLeft' && i.pressed('ShiftRight')))) this.dash(ship, game);
    if (sys.teleport && i.pressed(G.Keys.code('teleport'))) this.teleport(ship, game);
    if (sys.activeShield && i.pressed(G.Keys.code('shield'))) this.activeShield(ship, game);
    if ((sys.ram || sys.nova || sys.tesla || sys.vortex) && i.pressed(G.Keys.code('shield'))) this.special(ship, game);
    if (ship.drones) {
      if (i.pressed(G.Keys.code('drones'))) ship.drones.toggleAuto(game);   // los vants son solo automáticos (sin órdenes manuales)
    }
  },

  // Boost: más velocidad y aceleración durante unos segundos. Quita las ralentizaciones.
  boost(ship, game) {
    const A = G.data.abilities.boost;
    if (ship.cd.boost > 0 || ship.emp) return false;
    ship.boostT = ship.boostDur;
    G.Audio.play('boost');
    ship.cd.boost = A.cooldown * ship.cdMult;
    ship.status.slowT = 0;
    game.detachParasites();
    game.particles.emit(ship.x, ship.y, 0, 0, 0.3, 40, '#7fc8ff', 'ring', 0);
    return true;
  },

  // Mini-impulso: arranque corto en la dirección pulsada (o la de la velocidad / la de apuntado) para esquivar.
  dash(ship, game) {
    const A = G.data.abilities.dash;
    if (ship.dashCharges <= 0 || ship.emp || !ship.alive) return false;
    const ax = game.input.axis();
    let n = G.vec.norm(ax.x, ax.y);
    if (n.x === 0 && n.y === 0) {
      const sp = Math.sqrt(ship.vx * ship.vx + ship.vy * ship.vy);
      n = sp > 20 ? { x: ship.vx / sp, y: ship.vy / sp } : { x: Math.cos(ship.angle), y: Math.sin(ship.angle) };
    }
    const v = ship.maxSpeed * A.speed;
    ship.vx = ship.vx * A.keep + n.x * v;
    ship.vy = ship.vy * A.keep + n.y * v;
    ship.dashCharges--;
    if (ship.sys.dash && ship.sys.dash.boost) ship.boostT = Math.max(ship.boostT, ship.sys.dash.boost);   // Céfiro: golpe de velocidad
    G.Audio.play('boost', 0.05);
    ship.status.slowT = 0;
    game.detachParasites();
    for (let k = 0; k < 8; k++) game.particles.emit(ship.x, ship.y, -n.x * G.util.rand(120, 300) + G.util.rand(-60, 60), -n.y * G.util.rand(120, 300) + G.util.rand(-60, 60), 0.3, 3, '#9fd8ff', 'dot', 0);
    game.particles.emit(ship.x, ship.y, 0, 0, 0.25, 30, '#7fc8ff', 'ring', 0);
    return true;
  },

  // Teletransporte: salto fijo en la dirección a la que apunta la nave.
  teleport(ship, game) {
    const A = G.data.abilities.teleport;
    if (ship.cd.teleport > 0 || ship.emp) return false;
    const dx = Math.cos(ship.angle), dy = Math.sin(ship.angle);
    const r = ship.hitRadius + 4;
    // Busca el punto más lejano posible (sin asteroides, dentro del mapa, sin muros que lo bloqueen).
    let dist = A.distance, tx = 0, ty = 0, ok = false;
    while (dist >= 40) {
      tx = ship.x + dx * dist; ty = ship.y + dy * dist;
      if ((!game.map || game.map.isFree(tx, ty, r)) && !game.blocksTeleport(ship.x, ship.y, tx, ty)) { ok = true; break; }
      dist -= 20;
    }
    if (!ok) return false;

    game.detachParasites();
    G.Audio.play('teleport');
    const P = game.particles;
    P.burst(ship.x, ship.y, 16, 40, 220, 0.35, 2.5, '#c99bff', 'spark');
    P.emit(ship.x, ship.y, 0, 0, 0.3, 36, '#c99bff', 'ring', 0);
    ship.x = ship.prevX = tx;
    ship.y = ship.prevY = ty;
    P.emit(tx, ty, 0, 0, 0.25, 30, '#ffffff', 'flash', 0);
    P.burst(tx, ty, 16, 40, 220, 0.35, 2.5, '#e6d4ff', 'spark');

    ship.immuneT = Math.max(ship.immuneT, A.immune);
    ship.status.pullT = 0;  // romper una atracción
    ship.lastTeleportTime = game.time; // cancela la carga de los Arpones
    ship.cd.teleport = A.cooldown * ship.cdMult;
    return true;
  },

  // Escudo activable: invulnerabilidad breve y empuja a los enemigos cercanos.
  activeShield(ship, game) {
    const A = G.data.abilities.activeShield;
    if (ship.cd.shield > 0 || ship.emp || ship.disabled) return false;
    ship.shieldQT = A.duration;
    G.Audio.play('shield');
    ship.cd.shield = A.cooldown * ship.cdMult;
    game.detachParasites();
    for (const e of game.enemies) {
      if (!e.alive) continue;
      const dx = e.x - ship.x, dy = e.y - ship.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (d > A.pushRadius + e.radius) continue;
      const nx = dx / d, ny = dy / d;
      e.x = ship.x + nx * (A.pushRadius + e.radius);
      e.y = ship.y + ny * (A.pushRadius + e.radius);
      e.vx += nx * 300; e.vy += ny * 300;
      if (e.def.ai === 'chaser') e.heading = Math.atan2(ny, nx); // los perseguidores salen despedidos
    }
    game.particles.emit(ship.x, ship.y, 0, 0, 0.4, A.pushRadius, '#9fe8ff', 'ring', 0);
    game.camera.shake(0.15);
    return true;
  },

  // Especial de la segunda línea (una por nave): modo bala, explosión o escudo proyectado.
  special(ship, game) {
    const sys = ship.sys, A = G.data.abilities;
    if (ship.cd.special > 0 || ship.emp || !ship.alive) return false;
    if (sys.ram) {
      const R = A.ram;
      ship.ramT = R.duration + R.durationPerLevel * ship.upgrades.systems;
      ship.ramHull = ship.ramHullMax = Math.round(ship.hullMax * R.hull);
      ship.ramShield = ship.ramShieldMax = Math.round(ship.shieldMax * R.shield);
      ship.ramHits = new Map();
      ship.status.slowT = 0;
      game.detachParasites();
      G.Audio.play('boost');
      ship.cd.special = R.cooldown * ship.cdMult;
      game.particles.emit(ship.x, ship.y, 0, 0, 0.35, 50, '#ffb45e', 'ring', 0);
    } else if (sys.nova) {
      const N = A.nova;
      game.detachParasites();
      for (const e of this.inRadius(ship, game, N.radius)) e.takeDamage(N.dmg * ship.dmgMult, game);
      G.Audio.play('bigBoom');
      ship.cd.special = N.cooldown * ship.cdMult;
      game.particles.emit(ship.x, ship.y, 0, 0, 0.45, N.radius, '#ff8a3c', 'ring', 0);
      game.particles.emit(ship.x, ship.y, 0, 0, 0.25, N.radius * 0.6, '#ffe38f', 'flash', 0);
      game.particles.burst(ship.x, ship.y, 40, 120, 520, 0.4, 3, '#ffb45e', 'spark');
      game.camera.shake(0.35);
    } else if (sys.tesla) {
      if (ship.disabled) return false;
      ship.teslaT = A.tesla.duration;
      ship.teslaHits = new Map();
      game.detachParasites();
      G.Audio.play('shield');
      ship.cd.special = A.tesla.cooldown * ship.cdMult;
      game.particles.emit(ship.x, ship.y, 0, 0, 0.35, A.tesla.radius, '#66f0ff', 'ring', 0);
    } else if (sys.vortex) {
      const V = A.vortex, dx = Math.cos(ship.angle), dy = Math.sin(ship.angle);
      const t = V.duration + V.durationPerLevel * ship.upgrades.systems;
      ship.vortex = { x: ship.x + dx * 24, y: ship.y + dy * 24, vx: dx * V.speed, vy: dy * V.speed, t, tick: 0 };
      G.Audio.play('teleport');
      ship.cd.special = V.cooldown * ship.cdMult;
    } else return false;
    return true;
  },

  // Vórtice: avanza frenando, arrastra hacia su centro y hace daño por segundo.
  updateVortex(ship, dt, game) {
    const v = ship.vortex, V = G.data.abilities.vortex;
    if (!v) return;
    v.t -= dt;
    if (v.t <= 0) { ship.vortex = null; game.particles.emit(v.x, v.y, 0, 0, 0.3, 60, '#b58cff', 'ring', 0); return; }
    const damp = Math.exp(-V.drag * dt);
    v.x += v.vx * dt; v.y += v.vy * dt; v.vx *= damp; v.vy *= damp;
    v.tick -= dt;
    const hurt = v.tick <= 0;
    if (hurt) v.tick += V.tick;
    for (const e of this.inRadius(v, game, V.radius)) {
      if (e.attached) continue;
      if (hurt) e.takeDamage(V.dps * V.tick * ship.dmgMult, game);
      if (!e.alive || e.def.boss || e.parent) continue;
      const dx = v.x - e.x, dy = v.y - e.y, d = Math.hypot(dx, dy);
      if (d < 1) continue;
      const heavy = e.radius > V.heavyRadius, step = Math.min(d, V.pull * (heavy ? V.heavyPull : 1) * dt);
      e.x += dx / d * step; e.y += dy / d * step;
      if (heavy) continue;
      e.vx *= 0.9; e.vy *= 0.9;
      if (e.def.ai === 'chaser') e.heading = Math.atan2(dy, dx);
    }
    if (Math.random() < dt * 30) {
      const a = Math.random() * Math.PI * 2, r = V.radius * 0.8;
      game.particles.emit(v.x + Math.cos(a) * r, v.y + Math.sin(a) * r, -Math.cos(a) * r * 2, -Math.sin(a) * r * 2, 0.4, 2, '#d5bfff', 'dot', 0);
    }
  },

  // Enemigos alcanzados por un área centrada en la nave (el caparazón de un jefe sigue protegiendo su núcleo).
  inRadius(ship, game, r) {
    return game.enemies.filter((e) => e.alive && !e.ghost && !e.def.noHit &&
      G.vec.dist(ship.x, ship.y, e.x, e.y) <= r + e.radius &&
      !(e.shells && G.Boss.covered(e, ship.x, ship.y, e.x, e.y, 1)));
  },

  // Efectos continuos de los especiales.
  updateSpecial(ship, dt, game) {
    this.updateVortex(ship, dt, game);
    if (ship.teslaT > 0 && ship.disabled) ship.teslaT = 0;
    if (ship.teslaT <= 0) return;
    const T = G.data.abilities.tesla;
    for (const e of this.inRadius(ship, game, T.radius)) {
      if ((ship.teslaHits.get(e) || -Infinity) <= game.time - T.rehit) {
        ship.teslaHits.set(e, game.time);
        e.takeDamage(T.dmg * ship.dmgMult, game);
        game.particles.burst(e.x, e.y, 8, 60, 240, 0.25, 2, '#bff8ff', 'spark');
      }
      if (!e.alive || e.def.boss || e.parent) continue;   // los jefes y sus partes no se mueven
      const dx = e.x - ship.x, dy = e.y - ship.y, d = Math.hypot(dx, dy) || 1, nx = dx / d, ny = dy / d;
      e.x += nx * T.push * dt; e.y += ny * T.push * dt;
      e.vx = nx * T.push * 0.6; e.vy = ny * T.push * 0.6;
      if (e.def.ai === 'chaser') e.heading = Math.atan2(ny, nx);
    }
  },

  // Modo bala: daña todo lo que toca (lo llama Game en vez de los choques normales).
  ramContacts(ship, game) {
    const R = G.data.abilities.ram;
    for (const e of this.inRadius(ship, game, ship.hitRadius + R.reach)) {
      if ((ship.ramHits.get(e) || -Infinity) > game.time - R.rehit) continue;
      ship.ramHits.set(e, game.time);
      const dx = e.x - ship.x, dy = e.y - ship.y, d = Math.hypot(dx, dy) || 1;
      e.takeDamage(R.dmg * ship.dmgMult, game);
      game.particles.burst(e.x, e.y, 8, 80, 300, 0.25, 2.5, '#ffb45e', 'spark');
      game.camera.shake(0.12);
      if (e.alive && !e.def.boss && !e.parent) { e.vx += dx / d * 420; e.vy += dy / d * 420; }
    }
  },

  // Bot de reparación. "En combate" = daño recibido hace menos de 2 s o enemigos a menos de 800 px.
  updateRepair(ship, dt, game) {
    ship.repairing = false;
    if (!ship.sys.repairBot) return;
    const R = G.data.abilities.repairBot;
    const combat = ship.sinceHit < R.safeDelay || game.enemyNear(ship.x, ship.y, R.combatRadius);
    const rate = combat ? R.combatRate : R.rate;
    const cap = (combat ? R.combatCap : 1) * ship.hullMax;
    if (ship.hull < cap) {
      ship.hull = Math.min(cap, ship.hull + rate * dt);
      ship.repairing = true;
      if (Math.random() < dt * 6) {
        game.particles.emit(ship.x + G.util.rand(-12, 12), ship.y + G.util.rand(-12, 12), 0, -30, 0.5, 2.5, '#5dff8a', 'dot', 1);
      }
    }
  },
};
