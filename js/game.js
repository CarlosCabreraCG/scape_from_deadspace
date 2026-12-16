// Estado de una partida: mapa, jugador, enemigos, proyectiles, peligros, minas, oleadas y reglas de colisión.
G.Game = class {
  constructor(input, camera) {
    this.input = input;
    this.camera = camera;
    this.level = 1;            // afecta al escalado de enemigos
    this.shipId = 'vigia';
    this.mapId = 'sandbox';
    this.waveSetId = 'arena';
    this.showHint = true;
    this.spawnSel = 0;         // tipo elegido en el selector de pruebas (Z/X + G)
    this._near = [];
    this.reset();
  }

  reset() {
    this.map = new G.WorldMap(G.data.maps[this.mapId]);
    const st = this.map.def.start;
    this.player = new G.PlayerShip(this.shipId, st.x, st.y);
    this.enemies = [];
    this.projectiles = new G.Projectiles();
    this.missiles = new G.Missiles();
    this.particles = new G.Particles();
    this.hazards = new G.Hazards();
    this.mines = new G.Mines();
    this.grid = new G.SpatialGrid(256);
    this.spawner = new G.WaveDirector(this.waveSetId);
    this.scanner = new G.Scanner();
    this.radarEnabled = this.map.def.radar !== false;
    this.radarRange = 1200;
    this.objective = null;     // { text, x, y } (x null = sin posición)
    this.toasts = [];
    this.inventory = {};
    this.bigMap = false;
    this.credits = 0;
    this.kills = 0;
    this.time = 0;
    this.state = 'playing';    // playing | paused | dead
    this.deadT = 0;
    this.hurtFlash = 0;
    // Historial de posiciones del jugador (1,5 s) para el apuntado retrasado del Lumen.
    this.posHist = [];
    // Marcador
    this.marked = false;
    this.markStrainRadius = 0; this.markSpeedBonus = 0; this.markTurnBonus = 0;
    this.camera.snapTo(st.x, st.y);
    this.sandbox = new G.Sandbox(this);
  }

  get entityCount() {
    return this.enemies.length + this.projectiles.count + this.missiles.count + this.particles.count +
      this.hazards.count + this.mines.count +
      (this.player.alive ? 1 : 0) + (this.player.drones ? this.player.drones.count : 0) +
      this.map.asteroids.length + this.map.pickups.length;
  }

  // --- API usada por otros sistemas ---
  spawnEnemy(defId, x, y) {
    const e = new G.Enemy(defId, x, y, G.data.levelScale(this.level), G.data.hardenedMult(this.level));
    this.enemies.push(e);
    return e;
  }

  enemyNear(x, y, r) {
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const dx = e.x - x, dy = e.y - y;
      if (dx * dx + dy * dy < r * r) return true;
    }
    return false;
  }

  // ¿Algo impide teletransportarse de (x0,y0) a (x1,y1)? (muros del Vórtice)
  blocksTeleport(x0, y0, x1, y1) {
    return this.hazards.blocksTeleport(x1, y1, this.player.hitRadius);
  }

  // Posición del jugador hace `ago` segundos.
  playerPosAgo(ago) {
    const h = this.posHist, p = this.player;
    const idx = h.length - 1 - Math.round(ago * 60);
    if (idx < 0) return h.length ? h[0] : { x: p.x, y: p.y };
    return h[idx];
  }

  damageDronesInRadius(x, y, r, dmg) {
    const dr = this.player.drones;
    if (!dr) return;
    for (const d of dr.list) if (d.alive && G.vec.dist(x, y, d.x, d.y) < r) dr.damage(d, dmg, this);
  }

  // Suelta a todos los parásitos adheridos (boost, teletransporte, escudo Q).
  detachParasites() {
    const p = this.player;
    for (const e of this.enemies) {
      if (!e.attached) continue;
      e.attached = false;
      e.detachCd = e.def.attach.detachCooldown;
      const d = Math.hypot(e.offX, e.offY) || 1;
      e.heading = Math.atan2(e.offY, e.offX);
      e.x = p.x + (e.offX / d) * 40; e.y = p.y + (e.offY / d) * 40;
      e.speed = 300;
      this.particles.burst(e.x, e.y, 6, 60, 200, 0.3, 2, e.def.color, 'spark');
    }
  }

  setRadar(on) {
    this.radarEnabled = !!on;
    this.toast(on ? 'Radar activado' : 'Radar desactivado', on ? '#6fe6ff' : '#ff6a6a');
  }

  discoverPoi(poi) {
    if (poi.discovered) return;
    poi.discovered = true;
    this.toast('Nuevo contacto: ' + poi.label, G.data.poiStyle[poi.kind].color);
  }

  collectPickup(pk) {
    const p = this.player;
    switch (pk.kind) {
      case 'repair':
        p.hull = Math.min(p.hullMax, p.hull + pk.value);
        this.toast(`+${pk.value} casco`, '#5dff8a');
        break;
      case 'credits':
        this.credits += pk.value;
        this.toast(`+${pk.value} créditos`, '#ffd36b');
        break;
      case 'item':
        this.inventory[pk.item] = (this.inventory[pk.item] || 0) + (pk.value || 1);
        this.toast(`${G.data.itemNames[pk.item] || pk.item} recogido`, '#6fe6ff');
        break;
    }
    this.particles.burst(pk.x, pk.y, 10, 40, 160, 0.35, 2, G.data.pickupStyle[pk.kind].color, 'spark');
  }

  toast(text, color = '#e8f0ff') {
    this.toasts.push({ text, color, t: 3 });
    if (this.toasts.length > 4) this.toasts.shift();
  }

  distTo(o) { return G.vec.dist(this.player.x, this.player.y, o.x, o.y); }

  onPlayerDeath() {
    this.state = 'dead';
    this.deadT = 0;
  }

  // --- Bucle ---
  update(dt) {
    const input = this.input;

    if (input.pressed('KeyM') || input.pressed('Tab')) this.bigMap = !this.bigMap;
    if (input.pressed('KeyH')) this.showHint = !this.showHint;

    if (input.pressed('Escape') && this.state !== 'dead') {
      this.state = this.state === 'paused' ? 'playing' : 'paused';
    }
    if (this.state === 'paused') return;

    if (this.state === 'dead') {
      this.deadT += dt;
      if (this.deadT > 1 && input.pressed('Enter')) { this.reset(); return; }
    }

    this.debugKeys();
    if (input.pressed('KeyF')) this.scanner.trigger(this);

    this.time += dt;
    input.updateWorldMouse(this.camera);

    const p = this.player;
    this.updateParasites(dt);
    if (p.alive) {
      p.update(dt, this);
      this.map.collidePlayer(p, this);
    } else { p.prevX = p.x; p.prevY = p.y; }

    this.posHist.push({ x: p.x, y: p.y });
    if (this.posHist.length > 90) this.posHist.shift();

    this.spawner.update(dt, this);
    this.applyMarker();
    this.applyAuras(dt);

    for (const e of this.enemies) {
      if (!e.alive) continue;
      e.update(dt, this);
      if (!e.attached) this.map.collideEnemy(e);
    }

    // Rejilla espacial con los enemigos vivos
    this.grid.clear();
    for (const e of this.enemies) if (e.alive) this.grid.insert(e);

    this.separateEnemies();
    this.projectiles.update(dt, this);
    this.missiles.update(dt, this);
    this.playerContacts();
    this.droneContacts();
    this.hazards.update(dt, this);
    this.mines.update(dt, this);
    this.scanner.update(dt, this);
    this.map.update(dt, this);
    this.sandbox.update();
    this.particles.update(dt);

    // Limpieza: muertos y enemigos que se han quedado demasiado lejos
    this.enemies = this.enemies.filter((e) => e.alive && Math.abs(e.x - p.x) + Math.abs(e.y - p.y) < 5000);

    if (this.hurtFlash > 0) this.hurtFlash = Math.max(0, this.hurtFlash - dt * 2.5);
    for (const t of this.toasts) t.t -= dt;
    this.toasts = this.toasts.filter((t) => t.t > 0);

    if (p.alive) this.camera.update(dt, p.x, p.y, input.mouse.worldX, input.mouse.worldY);
    else this.camera.update(dt, p.x, p.y);
  }

  // Parásitos adheridos: daño continuo y ralentización (−15 % por parásito).
  updateParasites(dt) {
    const p = this.player;
    let n = 0, dps = 0, slow = 0, minMult = 1;
    for (const e of this.enemies) {
      if (!e.alive || !e.attached) continue;
      const A = e.def.attach;
      n++; dps += A.dps * e.dmgScale; slow += A.slow; minMult = Math.min(minMult, A.minMult);
    }
    p.parasites = n;
    p.parasiteMult = n ? Math.max(minMult, 1 - slow) : 1;
    if (n && p.alive) p.takeDamage(dps * dt, this, false, true);
  }

  // Marcador activo -> los Strains cercanos al jugador ganan velocidad y giro.
  applyMarker() {
    this.marked = false;
    for (const e of this.enemies) {
      if (!e.alive || !e.markOn) continue;
      const M = e.def.marker;
      this.marked = true;
      this.markStrainRadius = M.strainRadius; this.markSpeedBonus = M.speedBonus; this.markTurnBonus = M.turnBonus;
      break;
    }
  }

  // Égida (escudo a aliados cercanos) y Médula (curación).
  applyAuras(dt) {
    for (const e of this.enemies) { e.protectedBy = null; e.links = null; }
    for (const s of this.enemies) {
      if (!s.alive) continue;
      const ab = s.def.ability;
      if (ab !== 'shieldAura' && ab !== 'healAura') continue;
      const A = s.def.aura;
      s.links = [];
      for (const o of this.enemies) {
        if (o === s || !o.alive || G.vec.dist(s.x, s.y, o.x, o.y) > A.radius) continue;
        if (ab === 'shieldAura') {
          if (!o.protectedBy) { o.protectedBy = s; s.links.push(o); }
        } else if (o.hp < o.maxHp) {
          o.hp = Math.min(o.maxHp, o.hp + A.hps * dt);
          s.links.push(o);
        }
      }
    }
  }

  // Teclas de prueba (provisionales).
  debugKeys() {
    const input = this.input;
    if (!this.player.alive) return;
    const order = G.data.enemyOrder;
    if (input.pressed('Digit1')) this.spawner.spawnGroup(this, 'strain', G.util.randInt(3, 5));
    if (input.pressed('Digit2')) this.spawner.spawnGroup(this, 'espina', G.util.randInt(1, 2));
    if (input.pressed('Digit3')) {
      this.spawner.enabled = !this.spawner.enabled;
      this.toast('Oleadas ' + (this.spawner.enabled ? 'activadas' : 'desactivadas'));
    }
    if (input.pressed('Digit4')) this.setRadar(!this.radarEnabled);
    // Selector de enemigo: Z/X cambia de tipo, G lo genera en el cursor, K elimina a todos.
    if (input.pressed('KeyZ')) { this.spawnSel = (this.spawnSel + order.length - 1) % order.length; this.toast('Generar: ' + G.data.enemies[order[this.spawnSel]].name); }
    if (input.pressed('KeyX')) { this.spawnSel = (this.spawnSel + 1) % order.length; this.toast('Generar: ' + G.data.enemies[order[this.spawnSel]].name); }
    if (input.pressed('KeyG')) {
      const e = this.spawnEnemy(order[this.spawnSel], input.mouse.worldX, input.mouse.worldY);
      e.face(this.player.x, this.player.y);
      this.particles.emit(e.x, e.y, 0, 0, 0.3, 30, e.def.color, 'ring', 0);
    }
    if (input.pressed('KeyK')) { for (const e of this.enemies) e.alive = false; this.mines.list.length = 0; this.hazards.list.length = 0; this.toast('Enemigos eliminados'); }
    // Estados alterados de prueba
    const p = this.player;
    if (input.pressed('Digit5') && p.applyStatus('slow', { duration: 3, mult: 0.6 })) this.toast('Prueba: ralentizado 3 s', '#ffae4a');
    if (input.pressed('Digit6') && p.applyStatus('disable', { duration: 5 })) this.toast('Prueba: sistemas inhabilitados 5 s', '#ff6a6a');
    if (input.pressed('Digit7') && p.applyStatus('emp', { duration: 3 })) this.toast('Prueba: EMP 3 s', '#ff6a6a');
    if (input.pressed('Digit8')) {
      p.applyStatus('pull', { duration: 1, x: input.mouse.worldX, y: input.mouse.worldY, speed: 450 });
      this.toast('Prueba: atraído hacia el cursor', '#ff6a8a');
    }
    if (input.pressed('F4')) {
      const ships = G.data.shipOrder;
      this.shipId = ships[(ships.indexOf(this.shipId) + 1) % ships.length];
      const old = this.player;
      this.detachParasites();
      this.player = new G.PlayerShip(this.shipId, old.x, old.y);
      this.player.vx = old.vx; this.player.vy = old.vy; this.player.angle = old.angle;
      const sys = Object.keys(this.player.sys).map((k) => G.data.systemNames[k]).join(', ');
      this.toast(`Nave: ${this.player.name}${sys ? ' — ' + sys : ''}`, this.player.color);
    }
  }

  // Evita que los enemigos se amontonen unos encima de otros.
  separateEnemies() {
    const near = this._near;
    for (const e of this.enemies) {
      if (!e.alive || e.attached) continue;
      this.grid.query(e.x, e.y, e.radius * 2 + 40, near);
      for (const n of near) {
        if (n === e || !n.alive || n.attached) continue;
        const dx = e.x - n.x, dy = e.y - n.y;
        const min = e.radius + n.radius + 2;
        const d2 = dx * dx + dy * dy;
        if (d2 < min * min && d2 > 0.0001) {
          const d = Math.sqrt(d2), push = (min - d) * 0.25;
          e.x += (dx / d) * push;
          e.y += (dy / d) * push;
        }
      }
    }
  }

  // Choques de enemigos con el jugador.
  playerContacts() {
    const p = this.player, near = this._near;
    if (!p.alive) return;
    this.grid.query(p.x, p.y, p.radius + 40, near);
    for (const e of near) {
      if (!e.alive || !p.alive || e.attached || e.def.noContact) continue;
      const dx = e.x - p.x, dy = e.y - p.y;
      const min = e.radius + p.hitRadius;
      const d2 = dx * dx + dy * dy;
      if (d2 >= min * min) continue;
      const d = Math.sqrt(d2) || 1, nx = dx / d, ny = dy / d;

      // Parásito: se adhiere al casco
      if (e.def.attach) {
        if (e.detachCd <= 0 && p.shieldQT <= 0) {
          e.attached = true;
          e.offX = nx * (p.hitRadius + 3); e.offY = ny * (p.hitRadius + 3);
          this.toast('¡Parásito adherido! (boost, salto o escudo Q para soltarlo)', e.def.color);
        }
        continue;
      }

      const dmg = e.def.contactDmg * e.dmgScale;
      p.takeDamage(dmg, this, true);
      if (e.def.dieOnContact) {
        e.die(this, false);
        p.vx -= nx * 120; p.vy -= ny * 120;
      } else {
        e.x = p.x + nx * min; e.y = p.y + ny * min;
        e.vx += nx * 220; e.vy += ny * 220;
        p.vx -= nx * 180; p.vy -= ny * 180;
      }
    }
  }

  // Kamikazes que chocan con un vant: explotan contra él (el vant hace de escudo).
  droneContacts() {
    const dr = this.player.drones, near = this._near;
    if (!dr || !this.player.alive) return;
    for (const d of dr.list) {
      if (!d.alive) continue;
      this.grid.query(d.x, d.y, d.radius + 40, near);
      for (const e of near) {
        if (!e.alive || !e.def.dieOnContact || e.attached) continue;
        if (G.vec.dist(d.x, d.y, e.x, e.y) < d.radius + e.radius) {
          dr.damage(d, e.def.contactDmg * e.dmgScale, this);
          e.die(this, true);
          if (!d.alive) break;
        }
      }
    }
  }

  drawWorld(ctx, alpha) {
    this.map.draw(ctx, this.camera, this.time);
    this.hazards.draw(ctx, this);
    this.mines.draw(ctx, this);
    this.scanner.draw(ctx);
    this.drawObjectiveMarker(ctx);
    for (const e of this.enemies) if (e.alive) e.drawAbility(ctx, this);
    for (const e of this.enemies) e.draw(ctx, alpha, this);
    this.player.draw(ctx, alpha);
    this.missiles.draw(ctx, alpha);
    this.projectiles.draw(ctx, alpha);
    this.particles.draw(ctx);
  }

  // Anillo pulsante sobre la posición del objetivo.
  drawObjectiveMarker(ctx) {
    const o = this.objective;
    if (!o || o.x == null) return;
    const k = (this.time * 0.8) % 1;
    ctx.save();
    ctx.strokeStyle = `rgba(255,226,74,${0.6 * (1 - k)})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(o.x, o.y, 40 + k * 60, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
};
