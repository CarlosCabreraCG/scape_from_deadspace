// Habilidades activas del jugador (boost, teletransporte, escudo Q) y bot de reparación.
G.Abilities = {
  handleInput(ship, game) {
    const i = game.input, sys = ship.sys;
    if (sys.boost && (i.pressed(G.Keys.code('boost')) || (G.Keys.code('boost') === 'ShiftLeft' && i.pressed('ShiftRight')))) this.boost(ship, game);
    if (sys.dash && (i.pressed(G.Keys.code('boost')) || (G.Keys.code('boost') === 'ShiftLeft' && i.pressed('ShiftRight')))) this.dash(ship, game);
    if (sys.teleport && i.pressed(G.Keys.code('teleport'))) this.teleport(ship, game);
    if (sys.activeShield && i.pressed(G.Keys.code('shield'))) this.activeShield(ship, game);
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
