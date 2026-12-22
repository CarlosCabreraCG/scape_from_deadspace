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
      const cm = ship.def.cannon || {};
      const b = game.projectiles.spawn(x, y, ang, w.projSpeed, w.dmg * (cm.dmg || 1) * ship.dmgMult, w.range * (cm.range || 1), w.radius, w.color, G.TEAM_PLAYER, w.length);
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

    if (ship.missileWave) { this.fireWaveMissiles(ship, game); return; }
    // Objetivo: el enemigo más cercano al cursor (dentro del alcance desde la nave).
    const mx = game.input.mouse.worldX, my = game.input.mouse.worldY;
    let target = null, best = Infinity;
    for (const e of game.enemies) {
      if (!e.alive || e.attached || e.def.noHit || G.vec.dist(ship.x, ship.y, e.x, e.y) > W.range) continue;
      const d = G.vec.dist(mx, my, e.x, e.y);
      if (d < best) { best = d; target = e; }
    }
    // Lanza alternando lado izquierdo / derecho; con la mejora de Sistemas lanza 2 o 3 a la vez (cada uno gasta una carga).
    const n = Math.min(ship.missileVolley, ship.missileAmmo);
    const ca = Math.cos(ship.angle), sa = Math.sin(ship.angle);
    for (let k = 0; k < n; k++) {
      ship.missileSide = -(ship.missileSide || 1);
      const off = 9 * ship.missileSide;
      const x = ship.x + ca * 4 - sa * off, y = ship.y + sa * 4 + ca * off;
      game.missiles.spawn(x, y, ship.angle + (0.25 + 0.12 * k) * ship.missileSide, target, W, G.TEAM_PLAYER, ship.dmgMult);
    }
    ship.missileAmmo -= n;
    ship.cd.missile = W.interval;
  },

  // Céfiro: ráfaga de misiles pequeños sin guiado que serpentean en onda (una carga por ráfaga).
  fireWaveMissiles(ship, game) {
    const W = G.data.weapons.waveMissile, n = W.count;
    const ca = Math.cos(ship.angle), sa = Math.sin(ship.angle);
    for (let k = 0; k < n; k++) {
      const side = k % 2 ? 1 : -1, off = 8 * side;
      const x = ship.x + ca * 6 - sa * off, y = ship.y + sa * 6 + ca * off;
      const a = ship.angle + (k - (n - 1) / 2) * W.spread;
      game.missiles.spawn(x, y, a, null, W, G.TEAM_PLAYER, ship.dmgMult, { base: a, phase: k * 0.9, t: 0 });
    }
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
