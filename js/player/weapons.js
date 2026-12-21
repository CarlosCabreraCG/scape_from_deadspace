// Armas del jugador: cañones, misiles y torreta automática.
G.PlayerWeapons = {
  // Dispara todos los cañones de la nave en la dirección `ship.angle`.
  fireCannons(ship, game) {
    G.Audio.play('laser', 0.05);
    const w = G.data.weapons.laserCannon;
    const layout = G.data.cannonLayouts[ship.cannons] || G.data.cannonLayouts[1];
    const ca = Math.cos(ship.angle), sa = Math.sin(ship.angle);
    const nose = 16;
    for (const c of layout) {
      // Punta del cañón: adelante `nose`, lateral `off` (perpendicular a la orientación).
      const x = ship.x + ca * nose - sa * c.off;
      const y = ship.y + sa * nose + ca * c.off;
      const ang = ship.angle + c.ang * G.util.DEG;
      const b = game.projectiles.spawn(x, y, ang, w.projSpeed, w.dmg * ship.dmgMult, w.range, w.radius, w.color, G.TEAM_PLAYER, w.length);
      b.ignoreAttached = true; // el cañón principal no puede apuntar a la propia nave
      game.particles.emit(x, y, ca * 60 + ship.vx, sa * 60 + ship.vy, 0.06, 7, '#bff6ff', 'flash', 0);
    }
  },

  // Misiles: recarga continua y disparo con Espacio (mantener).
  updateMissiles(ship, dt, game) {
    if (!ship.sys.missiles) return;
    const W = G.data.weapons.missile;
    if (ship.missileAmmo < ship.missileAmmoMax) {
      ship.missileReloadT += dt;
      if (ship.missileReloadT >= W.reload) { ship.missileReloadT = 0; ship.missileAmmo++; }
    } else {
      ship.missileReloadT = 0;
    }
    if (!game.input.down(G.Keys.code('missile')) || ship.missilesLocked || ship.cd.missile > 0 || ship.missileAmmo <= 0 || ship.emp) return;

    // Objetivo: el enemigo más cercano al cursor (dentro del alcance desde la nave).
    const mx = game.input.mouse.worldX, my = game.input.mouse.worldY;
    let target = null, best = Infinity;
    for (const e of game.enemies) {
      if (!e.alive || e.attached || e.def.noHit || G.vec.dist(ship.x, ship.y, e.x, e.y) > W.range) continue;
      const d = G.vec.dist(mx, my, e.x, e.y);
      if (d < best) { best = d; target = e; }
    }
    // Lanza alternando lado izquierdo / derecho.
    ship.missileSide = -(ship.missileSide || 1);
    const ca = Math.cos(ship.angle), sa = Math.sin(ship.angle), off = 9 * ship.missileSide;
    const x = ship.x + ca * 4 - sa * off, y = ship.y + sa * 4 + ca * off;
    game.missiles.spawn(x, y, ship.angle + 0.25 * ship.missileSide, target, W, G.TEAM_PLAYER, ship.dmgMult);
    ship.missileAmmo--;
    ship.cd.missile = W.interval;
  },

  // Torreta automática: gira hacia el enemigo a su alcance más cercano al punto de apuntado y dispara si está alineada.
  updateTurret(ship, dt, game) {
    const W = G.data.weapons.turret, U = G.util;
    ship.turretCd = Math.max(0, ship.turretCd - dt);
    const m = game.input.mouse;
    let target = null, best = Infinity;
    for (const e of game.enemies) {
      if (!e.alive || e.def.noHit) continue;
      if (G.vec.dist(ship.x, ship.y, e.x, e.y) - e.radius >= W.range) continue;
      const d = G.vec.dist(m.worldX, m.worldY, e.x, e.y);
      if (d < best) { best = d; target = e; }
    }
    const desired = target ? Math.atan2(target.y - ship.y, target.x - ship.x) : ship.angle;
    ship.turretAngle = U.turnTowards(ship.turretAngle, desired, W.turnRate * U.DEG * dt);
    if (target && ship.turretCd <= 0 && Math.abs(U.angleDiff(ship.turretAngle, desired)) < W.fireCone * U.DEG) {
      const x = ship.x + Math.cos(ship.turretAngle) * 9, y = ship.y + Math.sin(ship.turretAngle) * 9;
      game.projectiles.spawn(x, y, ship.turretAngle, W.projSpeed, W.dmg * ship.dmgMult, W.range, W.radius, W.color, G.TEAM_PLAYER, W.length);
      ship.turretCd = 1 / W.rate;
    }
  },
};
