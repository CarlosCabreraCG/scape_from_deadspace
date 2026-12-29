// Armas del jugador: cañones, misiles y torreta automática.
G.PlayerWeapons = {
  // Dispara todos los cañones de la nave en la dirección `ship.angle`.
  fireCannons(ship, game) {
    G.Audio.play('laser', 0.05);
    if (ship.sys.link) return this.fireLink(ship, game);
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

  // Misiles: recarga continua y disparo con Espacio (mantener). Con los dos tipos, cada disparo lanza ambos y gasta
  // las cargas como si fuera solo el guiado.
  updateMissiles(ship, dt, game) {
    const sys = ship.sys;
    if (!sys.missiles && !sys.swarm) return;
    const W = G.data.weapons.missile;
    if (ship.missileAmmo < ship.missileAmmoMax) {
      ship.missileReloadT += dt;
      if (ship.missileReloadT >= W.reload) { ship.missileReloadT = 0; ship.missileAmmo++; }
    } else {
      ship.missileReloadT = 0;
    }
    if (!game.input.down(G.Keys.code('missile')) || ship.cd.missile > 0 || ship.missileAmmo <= 0 || ship.emp) return;

    let used = 1;
    if (sys.missiles) used = this.fireHomingMissiles(ship, game);
    if (sys.swarm) this.fireSwarmMissiles(ship, game);
    ship.missileAmmo -= used;
    ship.cd.missile = sys.missiles ? W.interval : G.data.weapons.waveMissile.interval;
  },

  // Enemigo alcanzable más cercano al cursor (dentro de `range` desde la nave), o null.
  // missile: ignora lo que los misiles atraviesan (caparazón de los jefes).
  aimedEnemy(ship, game, range, missile = false) {
    const mx = game.input.mouse.worldX, my = game.input.mouse.worldY;
    let target = null, best = Infinity;
    for (const e of game.enemies) {
      if (!e.alive || e.attached || e.rock || e.def.noHit || (missile && e.def.missileThrough) || G.vec.dist(ship.x, ship.y, e.x, e.y) > range) continue;
      const d = G.vec.dist(mx, my, e.x, e.y);
      if (d < best) { best = d; target = e; }
    }
    return target;
  },

  // Guiados: alternan lado; la Lanza mejorada lanza 2 o 3 a la vez (cada uno gasta una carga). Devuelve las cargas gastadas.
  fireHomingMissiles(ship, game) {
    const W = G.data.weapons.missile, target = this.aimedEnemy(ship, game, W.range, true);
    const n = Math.min(ship.missileVolley, ship.missileAmmo);
    const ca = Math.cos(ship.angle), sa = Math.sin(ship.angle);
    for (let k = 0; k < n; k++) {
      ship.missileSide = -(ship.missileSide || 1);
      const off = 9 * ship.missileSide;
      const x = ship.x + ca * 4 - sa * off, y = ship.y + sa * 4 + ca * off;
      game.missiles.spawn(x, y, ship.angle + (0.25 + 0.12 * k) * ship.missileSide, target, W, G.TEAM_PLAYER, ship.dmgMult,
        { aoeDmg: W.aoeDmg * ship.dmgMult * ship.missileAoe });
    }
    return n;
  },

  // En grupo: ráfaga de misiles pequeños sin guiado que serpentean en onda.
  fireSwarmMissiles(ship, game) {
    const W = G.data.weapons.waveMissile, n = ship.swarmCount;
    const ca = Math.cos(ship.angle), sa = Math.sin(ship.angle);
    for (let k = 0; k < n; k++) {
      const side = k % 2 ? 1 : -1, off = 8 * side;
      const x = ship.x + ca * 6 - sa * off, y = ship.y + sa * 6 + ca * off;
      const a = ship.angle + (k - (n - 1) / 2) * W.spread;
      game.missiles.spawn(x, y, a, null, W, G.TEAM_PLAYER, ship.dmgMult,
        { base: a, phase: k * 0.9, t: 0, aoeDmg: W.aoeDmg * ship.dmgMult * ship.swarmAoe });
    }
  },

  // Rayo (Umbral): con Espacio, golpea al instante al enemigo más cercano al cursor y a todo lo que cruce el rectángulo
  // que va de la nave hasta él.
  updateRay(ship, game) {
    if (!ship.sys.ray || ship.cd.ray > 0 || ship.emp || !game.input.down(G.Keys.code('missile'))) return;
    const W = G.data.weapons.ray, target = this.aimedEnemy(ship, game, W.range);
    if (!target) return;
    const x0 = ship.x, y0 = ship.y, x1 = target.x, y1 = target.y;
    const len = G.vec.dist(x0, y0, x1, y1) || 1, ux = (x1 - x0) / len, uy = (y1 - y0) / len;
    const hit = game.enemies.filter((e) => {
      if (!e.alive || e.attached || e.rock || e.def.noHit) return false;
      if (e !== target) {
        const dx = e.x - x0, dy = e.y - y0, along = dx * ux + dy * uy, side = Math.abs(dx * uy - dy * ux);
        if (along < -e.radius || along > len + e.radius || side > W.hitHalfWidth + e.radius) return false;
      }
      return !(e.shells && G.Boss.covered(e, x0, y0, e.x, e.y, W.hitHalfWidth));
    });
    const mult = ship.dmgMult * ship.rayMult;
    for (const e of hit) e.takeDamage((e === target ? W.dmg : W.areaDmg) * mult, game);
    ship.ray = { x0, y0, x1, y1, until: game.time + W.show, game };
    ship.cd.ray = W.cooldown * ship.cdMult;
    G.Audio.play('laser', 0.05);
    game.camera.shake(0.08);
  },

  // Disparo de enlace: un proyectil lento de cadencia que, al impactar, encadena (ver chain).
  fireLink(ship, game) {
    const L = G.data.weapons.link;
    const x = ship.x + Math.cos(ship.angle) * 16, y = ship.y + Math.sin(ship.angle) * 16;
    const b = game.projectiles.spawn(x, y, ship.angle, L.projSpeed, L.dmg * ship.dmgMult, L.range, L.radius, L.color, G.TEAM_PLAYER, L.length);
    b.ignoreAttached = true;
    b.link = ship;
  },

  // Desde el primer alcanzado salta siempre al enemigo sin enlazar más cercano (el último puede quedar lejos del primero).
  // Todos reciben el disparo y quedan enlazados: el daño que reciba uno pasa en parte a los demás.
  chain(first, b, game) {
    const L = G.data.weapons.link, ship = b.link;
    const max = L.count + L.countPerLevel * ship.upgrades.weapons;
    const group = [first];
    for (let from = first; group.length < max;) {
      let next = null, best = L.jump;
      for (const e of game.enemies) {
        if (!e.alive || e.ghost || e.attached || e.rock || e.def.noHit || group.includes(e)) continue;
        const d = G.vec.dist(from.x, from.y, e.x, e.y) - e.radius;
        if (d < best && !(e.shells && G.Boss.covered(e, from.x, from.y, e.x, e.y, 1))) { best = d; next = e; }
      }
      if (!next) break;
      group.push(next);
      from = next;
    }
    const link = { group, until: game.time + L.duration, share: L.share };
    const dmg = group.length === 1 ? b.dmg * L.soloMult : b.dmg;   // sin saltos, toda la energía a uno
    for (const e of group) { e.takeDamage(dmg, game, true); e.link = link; }
    ship.links = { group, until: link.until, game };
  },

  // Efectos en coordenadas del mundo: líneas del enlace y pozo de gravedad.
  drawEffects(ctx, ship) {
    const ray = ship.ray;
    if (ray && ray.game.time < ray.until) {
      const W = G.data.weapons.ray;
      ctx.save();
      ctx.lineCap = 'round';
      for (const [color, width] of [[W.color, W.width], ['#ffffff', W.width / 3]]) {
        ctx.strokeStyle = color; ctx.lineWidth = width;
        ctx.beginPath(); ctx.moveTo(ray.x0, ray.y0); ctx.lineTo(ray.x1, ray.y1); ctx.stroke();
      }
      ctx.restore();
    }
    const K = ship.links;
    if (K && K.game.time < K.until) {
      const alive = K.group.filter((e) => e.alive);
      ctx.strokeStyle = 'rgba(102,240,255,0.65)'; ctx.lineWidth = 1.5;
      ctx.beginPath();
      alive.forEach((e, i) => {
        if (!i) return ctx.moveTo(e.x, e.y);
        const a = alive[i - 1];
        ctx.lineTo((a.x + e.x) / 2 + G.util.rand(-9, 9), (a.y + e.y) / 2 + G.util.rand(-9, 9));
        ctx.lineTo(e.x, e.y);
      });
      ctx.stroke();
    }
    const v = ship.vortex;
    if (!v) return;
    const R = G.data.abilities.vortex.radius;
    ctx.save();
    ctx.translate(v.x, v.y);
    ctx.fillStyle = 'rgba(120,70,220,0.10)';
    ctx.beginPath(); ctx.arc(0, 0, R, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(190,150,255,0.75)'; ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a = v.t * 7 + i * Math.PI / 2;
      ctx.beginPath(); ctx.arc(0, 0, 18 + i * 14, a, a + 2.2); ctx.stroke();
    }
    ctx.fillStyle = '#12061f';
    ctx.beginPath(); ctx.arc(0, 0, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();
  },

  // Posición de la torreta i de n respecto al centro, en el marco de la nave.
  turretOffset(i, n) {
    if (n <= 1) return { x: 0, y: 0 };
    const O = [[0, -9], [0, 9], [-8, 0], [7, 0], [-7, -11], [-7, 11]][i] || [0, 0];
    return { x: O[0], y: O[1] };
  },

  // Torretas automáticas: cada una gira hacia el enemigo a su alcance más cercano al punto de apuntado y dispara si
  // está alineada. Con varias, se reparten objetivos distintos mientras los haya.
  updateTurret(ship, dt, game) {
    const W = G.data.weapons.turret, U = G.util, m = game.input.mouse;
    const near = game.enemies
      .filter((e) => e.alive && !e.def.noHit && G.vec.dist(ship.x, ship.y, e.x, e.y) - e.radius < W.range)
      .sort((a, b) => G.vec.dist(m.worldX, m.worldY, a.x, a.y) - G.vec.dist(m.worldX, m.worldY, b.x, b.y));
    const ca = Math.cos(ship.angle), sa = Math.sin(ship.angle);
    ship.turrets.forEach((t, i) => {
      t.cd = Math.max(0, t.cd - dt);
      const target = near.length ? near[i % near.length] : null;
      const o = this.turretOffset(i, ship.turrets.length);
      const tx = ship.x + ca * o.x - sa * o.y, ty = ship.y + sa * o.x + ca * o.y;
      const desired = target ? Math.atan2(target.y - ty, target.x - tx) : ship.angle;
      t.angle = U.turnTowards(t.angle, desired, W.turnRate * U.DEG * dt);
      if (target && t.cd <= 0 && Math.abs(U.angleDiff(t.angle, desired)) < W.fireCone * U.DEG) {
        game.projectiles.spawn(tx + Math.cos(t.angle) * 9, ty + Math.sin(t.angle) * 9, t.angle, W.projSpeed, W.dmg * ship.dmgMult, W.range, W.radius, W.color, G.TEAM_PLAYER, W.length);
        t.cd = 1 / W.rate;
      }
    });
  },
};
