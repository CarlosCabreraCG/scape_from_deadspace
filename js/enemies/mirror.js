// Legionarios espejo (II y III): copian la mejor nave del jugador con sus mejoras, armas, habilidades y vants.
// Las cifras salen de G.PlayerShip y de G.data.weapons / abilities; `def.legion.dmgFactor` reduce el daño de sus armas
// (con el daño íntegro de una nave mejorada matarían en un par de segundos).
G.Mirror = {
  setup(e, game) {
    const L = e.def.legion;
    const ship = new G.PlayerShip(G.data.ships[game.mirrorShip] ? game.mirrorShip : 'vigia', 0, 0, game.mirrorUpgrades, game.mirrorDrones || game.droneLoadout);
    const sys = ship.sys;
    // Definición propia de esta unidad (velocidad y giro de la nave copiada).
    e.def = Object.assign({}, e.def, { speed: ship.maxSpeed, accel: ship.accel, turnRate: ship.turnRate / G.util.DEG });
    const tough = !game.mirrorPlain && L.tough;   // la arena S6 los quiere tal cual la nave copiada (salen hasta 4)
    e.maxHp = e.hp = Math.max(tough ? e.maxHp : 0, ship.hullMax * e.scale);
    e.shieldMax = e.shieldHp = ship.shieldMax * e.scale;
    e.shieldRegen = ship.shieldRegen * e.scale;
    e.resist = ship.resist;
    e.legionCfg.teleport = !!sys.teleport;
    e.legionCfg.boost = !!sys.boost;
    e.legionCfg.shield = !!sys.activeShield;
    e.legionCfg.missiles = !!(sys.missiles || sys.swarm);
    e.mirror = {
      ship, dmg: ship.dmgMult * L.dmgFactor * game.enemyDmgMult, gun: 1,   // gun: multiplicador extra de los cañones (tough)
      aim: 0, retreatT: 0, retreatCd: 0,   // tácticas (L.smart)
      cycle: 0, fireCd: 0.6, ammo: ship.missileAmmoMax, reload: 0, missileCd: 2, missileSide: 1,
      turrets: ship.turrets.map(() => ({ angle: 0, cd: 0 })), specialCd: 4, teslaT: 0, ramT: 0, dashes: ship.dashMax, dashT: 0, droneT: 0,
      droneMax: ship.drones ? ship.drones.max : 0,
    };
    if (tough) e.mirror.gun = Math.max(1, tough.minDps * e.dmgScale / this.gunDps(e.mirror, L));   // dmgScale ya lleva la dificultad
    for (let i = 0; i < e.mirror.droneMax; i++) this.spawnDrone(e, game, i);
  },

  // Daño por segundo de sus cañones si acierta todo (contando las pausas entre ráfagas).
  gunDps(m, L) {
    const W = G.data.weapons.laserCannon, K = G.data.weapons.link;
    if (m.ship.sys.link) return K.dmg * K.soloMult * m.dmg / (K.interval * m.ship.cdMult);
    const n = (G.data.cannonLayouts[m.ship.cannons] || G.data.cannonLayouts[1]).length;
    return W.dmg * W.rate * n * m.dmg * L.fire[0] / (L.fire[0] + L.fire[1]);
  },

  // Distancia de combate según la situación: se retira a recuperar el escudo y presiona a un jugador débil.
  tactics(e, dt, game, T) {
    const m = e.mirror, p = game.player;
    if (m.retreatCd > 0) m.retreatCd -= dt;
    if (m.retreatT > 0) {
      m.retreatT -= dt;
      if (e.shieldHp > e.shieldMax * T.okShield) m.retreatT = 0;
    }
    const weak = p.shield <= 0 && p.hull < p.hullMax * 0.4;
    if (m.retreatT <= 0 && m.retreatCd <= 0 && !weak && e.shieldMax > 0 && e.shieldHp < e.shieldMax * T.lowShield) {
      m.retreatT = T.retreat; m.retreatCd = T.retreatCd;
    }
    e.def.keepDistance = m.retreatT > 0 ? T.far : weak ? T.near : T.mid;
  },

  // ¿Algún disparo del jugador le va a dar en menos de `react` s? Devuelve el lado (±1) de la bala en el que está; 0 si no hay peligro.
  incoming(e, game, react) {
    for (const b of game.projectiles.pool.active) {
      if (b.team !== G.TEAM_PLAYER || b.deflected) continue;
      const rx = e.x - b.x, ry = e.y - b.y, along = rx * b.dirX + ry * b.dirY;
      if (along <= 0 || along > Math.hypot(b.vx, b.vy) * react) continue;
      const cross = b.dirX * ry - b.dirY * rx;
      if (Math.abs(cross) < e.radius + b.radius + 6) return cross < 0 ? -1 : 1;
    }
    return 0;
  },

  // Vant igual que los del jugador (casco, velocidad y arma).
  spawnDrone(e, game, i) {
    const A = G.data.abilities.drones, W = G.data.weapons.drone, m = e.mirror, T = m.ship.drones.kind;
    const d = game.spawnEnemy('dronLegion', e.x, e.y);
    d.def = Object.assign({}, d.def, { speed: A.speed, accel: A.accel, hunt: A.attackRadius,
      weapon: { dmg: T.dmg * m.dmg, interval: 1 / T.rate, projSpeed: W.projSpeed, range: W.range, spread: 3, radius: W.radius, color: e.def.color } });
    d.maxHp = d.hp = T.hp * e.scale;
    d.dmgScale = 1;
    d.owner = e; d.orbitOff = (i / Math.max(1, m.droneMax)) * Math.PI * 2;
    if (e.tag) d.tag = e.tag + 'Hijo';
  },

  // `lg`: temporizadores del legionario (ya descontados en G.AI.legion).
  update(e, dt, game, lg) {
    const m = e.mirror, S = m.ship, sys = S.sys, L = e.legionCfg, p = game.player, U = G.util;
    const A = G.data.abilities, W = G.data.weapons, d = e.def;

    e.moveMult = lg.boostT > 0 ? A.boost.speedMult : 1;
    if (L.smart) this.tactics(e, dt, game, L.smart);
    G.AI.kiteShooter(e, dt, game);

    // Regeneración en combate (Heraldo) y bot de reparación de la nave copiada.
    if (L.regen) e.hp = Math.min(e.maxHp, e.hp + e.maxHp * L.regen * dt);
    if (sys.repairBot) {
      const cap = e.maxHp * A.repairBot.combatCap;
      if (e.hp < cap) e.hp = Math.min(cap, e.hp + A.repairBot.combatRate * e.scale * dt);
    }
    this.replaceDrones(e, game, dt);

    if (m.dashes < S.dashMax) {
      m.dashT += dt;
      if (m.dashT >= A.dash.recharge) { m.dashT = 0; m.dashes++; }
    }
    if (m.ammo < S.missileAmmoMax) {
      m.reload += dt;
      if (m.reload >= W.missile.reload) { m.reload = 0; m.ammo++; }
    }
    if (!p.alive) return;

    const dist = G.vec.dist(e.x, e.y, p.x, p.y), dx = (p.x - e.x) / (dist || 1), dy = (p.y - e.y) / (dist || 1);
    // Puntería: con `smart` dispara a donde va a estar el jugador (si ya lo tiene más o menos de frente).
    m.aim = e.angle;
    if (L.smart) {
      const lead = G.AI.leadAngle(e, p, (sys.link ? W.link : W.laserCannon).projSpeed, 1);
      if (Math.abs(U.angleDiff(e.angle, lead)) < 0.7) m.aim = lead;
    }
    this.cannons(e, dt, game, dist);
    if (L.missiles) this.missiles(e, dt, game, dist);
    if (sys.turret) this.turret(e, dt, game, dist);
    if (sys.ram || sys.nova || sys.tesla || sys.vortex) this.special(e, dt, game, dist);

    // Esquiva lateral; si la nave tiene mini-impulso, lo gasta como el jugador. Con `smart`, solo cuando una bala le va a dar y
    // hacia el lado que le aparta de ella (la bala viene del jugador: su dirección es -dx, -dy, de ahí el signo).
    const threat = L.smart && lg.dodgeCd <= 0 ? this.incoming(e, game, L.smart.react) : 0;
    if (lg.dodgeCd <= 0 && (L.smart ? threat : dist < 700)) {
      const side = threat ? -threat : Math.random() < 0.5 ? -1 : 1, dash = m.dashes > 0;
      const v = dash ? S.maxSpeed * A.dash.speed : 320;
      if (dash) m.dashes--;
      e.vx += -dy * side * v; e.vy += dx * side * v;
      const every = L.smart ? L.smart.dodgeEvery : [1.6, 3];
      lg.dodgeCd = U.rand(every[0], every[1]);
      game.particles.burst(e.x, e.y, 6, 40, 160, 0.25, 2, d.color, 'spark');
    }
    // Teletransporte: escapa del cuerpo a cuerpo.
    if (L.teleport && lg.tpCd <= 0 && dist < 150) {
      for (let k = 0; k < 8; k++) {
        const a = Math.atan2(-dy, -dx) + U.rand(-1.2, 1.2);
        const tx = e.x + Math.cos(a) * A.teleport.distance, ty = e.y + Math.sin(a) * A.teleport.distance;
        if (!game.map || game.map.isFree(tx, ty, e.radius + 6)) {
          game.particles.emit(e.x, e.y, 0, 0, 0.3, e.radius * 2, d.color, 'ring', 0);
          e.x = tx; e.y = ty; e.vx = e.vy = 0;
          game.particles.emit(e.x, e.y, 0, 0, 0.3, e.radius * 2, d.color, 'ring', 0);
          lg.immuneT = A.teleport.immune;
          break;
        }
      }
      lg.tpCd = A.teleport.cooldown * S.cdMult;
    }
    if (L.boost && lg.boostCd <= 0 && dist > 650) { lg.boostT = S.boostDur; lg.boostCd = A.boost.cooldown * S.cdMult; }
  },

  // Cañones láser de la nave, en ráfagas (def.legion.fire = [disparando, pausa]).
  cannons(e, dt, game, dist) {
    const m = e.mirror, W = G.data.weapons.laserCannon, [on, off] = e.legionCfg.fire;
    if (m.ship.sys.link) {   // contra un solo jugador no hay nada que enlazar: copia el disparo lento y pesado
      const L = G.data.weapons.link;
      if (m.fireCd > 0) m.fireCd -= dt;
      if (m.fireCd > 0 || dist > L.range * 0.8) return;
      m.fireCd = L.interval * m.ship.cdMult;
      game.projectiles.spawn(e.x, e.y, m.aim, L.projSpeed, L.dmg * L.soloMult * m.dmg * m.gun, L.range, L.radius, L.color, G.TEAM_ENEMY, L.length);
      return;
    }
    m.cycle = (m.cycle + dt) % (on + off);
    if (m.fireCd > 0) m.fireCd -= dt;
    if (m.fireCd > 0 || m.cycle > on || dist > W.range * 0.8) return;
    m.fireCd = 1 / W.rate;
    const ca = Math.cos(e.angle), sa = Math.sin(e.angle), nose = e.radius + 4;
    for (const c of G.data.cannonLayouts[m.ship.cannons] || G.data.cannonLayouts[1]) {
      game.projectiles.spawn(e.x + ca * nose - sa * c.off, e.y + sa * nose + ca * c.off, m.aim + c.ang * G.util.DEG,
        W.projSpeed, W.dmg * m.dmg * m.gun, W.range, W.radius, e.def.color, G.TEAM_ENEMY, W.length);
    }
    G.Audio.at('enemyShot', e.x, e.y, 0.06);
  },

  missiles(e, dt, game, dist) {
    const m = e.mirror, sys = m.ship.sys, W = G.data.weapons.missile, V = G.data.weapons.waveMissile;
    if (m.missileCd > 0) m.missileCd -= dt;
    if (m.missileCd > 0 || m.ammo <= 0 || dist > e.legionCfg.missileRange) return;
    if (sys.missiles) {
      m.missileSide = -m.missileSide;
      game.missiles.spawn(e.x, e.y, e.angle + 0.25 * m.missileSide, null, W, G.TEAM_ENEMY, m.dmg);
    }
    if (sys.swarm) {
      const n = m.ship.swarmCount;
      for (let k = 0; k < n; k++) {
        const a = m.aim + (k - (n - 1) / 2) * V.spread;
        game.missiles.spawn(e.x, e.y, a, null, V, G.TEAM_ENEMY, m.dmg, { base: a, phase: k * 0.9, t: 0 });
      }
    }
    m.ammo--;
    m.missileCd = sys.missiles ? W.interval : V.interval;
  },

  turret(e, dt, game, dist) {
    const m = e.mirror, W = G.data.weapons.turret, p = game.player, U = G.util;
    const desired = Math.atan2(p.y - e.y, p.x - e.x);
    m.turrets.forEach((t, i) => {
      t.angle = U.turnTowards(t.angle, desired, W.turnRate * U.DEG * dt);
      if (t.cd > 0) t.cd -= dt;
      if (t.cd > 0 || dist > W.range || Math.abs(U.angleDiff(t.angle, desired)) > W.fireCone * U.DEG) return;
      const o = G.PlayerWeapons.turretOffset(i, m.turrets.length);
      game.projectiles.spawn(e.x + o.x, e.y + o.y, t.angle, W.projSpeed, W.dmg * m.dmg, W.range, W.radius, W.color, G.TEAM_ENEMY, W.length);
      t.cd = 1 / W.rate;
    });
  },

  // Especial de la segunda línea, copiado: modo bala (embiste con escudo extra), explosión o campo eléctrico.
  special(e, dt, game, dist) {
    const m = e.mirror, S = m.ship, sys = S.sys, A = G.data.abilities, p = game.player;
    const dx = (p.x - e.x) / (dist || 1), dy = (p.y - e.y) / (dist || 1);
    if (m.specialCd > 0) m.specialCd -= dt;
    if (m.ramT > 0) {
      m.ramT -= dt;
      e.vx = dx * S.maxSpeed * A.ram.speedMult * 0.7; e.vy = dy * S.maxSpeed * A.ram.speedMult * 0.7;
      if (m.ramT <= 0) { e.shieldHp = Math.min(e.shieldHp, m.ramShield); e.def.contactDmg = m.contactDmg; }
    }
    if (m.teslaT > 0) {
      m.teslaT -= dt;
      m.teslaHit -= dt;
      if (dist < A.tesla.radius && m.teslaHit <= 0) {   // descarga y empujón
        m.teslaHit = A.tesla.rehit;
        p.takeDamage(A.tesla.dmg * m.dmg, game, false);
        p.vx += dx * A.tesla.push; p.vy += dy * A.tesla.push;
      }
      if (Math.random() < dt * 8) game.particles.emit(e.x, e.y, 0, 0, 0.2, A.tesla.radius, '#66f0ff', 'ring', 0);
    }
    const v = m.vortex;
    if (v) {   // pozo del Vórtice: tira del jugador hacia donde se lanzó
      v.t -= dt; v.tick -= dt;
      const d = G.vec.dist(v.x, v.y, p.x, p.y);
      if (d < A.vortex.radius && d > 1) {
        const step = A.vortex.pull * A.vortex.heavyPull * 3 * dt;
        p.x += (v.x - p.x) / d * step; p.y += (v.y - p.y) / d * step;
        if (v.tick <= 0) p.takeDamage(A.vortex.dps * m.dmg, game, false, true);
      }
      if (v.tick <= 0) { v.tick = 1; game.particles.emit(v.x, v.y, 0, 0, 0.5, A.vortex.radius, '#b58cff', 'ring', 0); }
      if (v.t <= 0) m.vortex = null;
    }
    if (m.specialCd > 0) return;
    if (sys.nova && dist < A.nova.radius) {
      p.takeDamage(A.nova.dmg * m.dmg, game, false);
      game.particles.emit(e.x, e.y, 0, 0, 0.45, A.nova.radius, '#ff8a3c', 'ring', 0);
      m.specialCd = A.nova.cooldown * S.cdMult;
    } else if (sys.tesla && dist < A.tesla.radius * 1.5) {
      m.teslaT = A.tesla.duration;
      m.teslaHit = 0;
      m.specialCd = A.tesla.cooldown * S.cdMult;
    } else if (sys.vortex && dist < 500) {
      m.vortex = { x: p.x, y: p.y, t: A.vortex.duration, tick: 0 };
      m.specialCd = A.vortex.cooldown * S.cdMult;
    } else if (sys.ram && dist < 600) {
      m.ramT = A.ram.duration + A.ram.durationPerLevel * S.upgrades.systems;
      m.ramShield = e.shieldHp;
      e.shieldHp += S.shieldMax * A.ram.shield * e.scale;
      m.contactDmg = e.def.contactDmg;
      e.def.contactDmg = m.contactDmg * 3;
      game.particles.emit(e.x, e.y, 0, 0, 0.35, e.radius * 3, '#ffb45e', 'ring', 0);
      m.specialCd = A.ram.cooldown * S.cdMult;
    }
  },

  // Repone los vants caídos con el mismo ciclo que el jugador.
  replaceDrones(e, game, dt) {
    const m = e.mirror;
    if (!m.droneMax) return;
    const alive = game.enemies.filter((k) => k.alive && k.owner === e && k.defId === 'dronLegion').length;
    if (alive >= m.droneMax) { m.droneT = 0; return; }
    m.droneT += dt;
    if (m.droneT >= m.ship.drones.deployTime) { m.droneT = 0; this.spawnDrone(e, game, alive); }
  },
};
