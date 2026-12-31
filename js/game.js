// Estado de una partida: mapa, jugador, enemigos, aliados, proyectiles, peligros, minas, oleadas, misión
// (G.Mission) con su radio (G.Dialogue) y reglas de colisión.
G.Game = class {
  constructor(input, camera) {
    this.input = input;
    this.camera = camera;
    this.level = 1;            // afecta al escalado de enemigos
    this.shipId = 'vigia';
    this.mapId = 'sandbox';
    this.waveSetId = 'arena';  // oleadas desde el principio (las misiones las arrancan desde su guion)
    this.missionDef = G.data.simulator; // guion de la salida (G.data.missionDefs[id] o el simulador)
    this.retryFrom = null;     // punto de control desde el que reanudar en el próximo reset()
    this.sortie = { secondaryDone: {} }; // lo que se conserva entre reintentos de la misma salida (lo crea G.App)
    this.upgrades = null;      // niveles de mejora de la nave (los pone G.App al lanzar una salida)
    this.droneLoadout = null;  // { type, count } de vants equipados
    this.planPool = null;      // planos que pueden aparecer en esta salida [{ key, weight }]
    this.enemyDmgMult = 1;     // dificultad: multiplica el daño de los enemigos
    this.asilUnlocked = false; // invocación de Asil desbloqueada (flags.asil; la pone G.App)
    this.ownedTokens = [];       // fichas ya guardadas (G.App las pone)
    this.progressLevel = 1;    // nivel de progreso del jugador (G.App lo pone): escala las secundarias
    this.mirrorShip = 'vigia'; // mejor nave que tiene el jugador: la copian los legionarios espejo (G.App la pone)
    this.mirrorUpgrades = null; // mejoras compradas de esa nave
    this.showHint = true;
    this.spawnSel = 0;         // tipo elegido en el selector de pruebas (Z/X + G)
    this._near = [];
    this.reset();
  }

  reset() {
    this.map = new G.WorldMap(G.data.maps[this.mapId]);
    if (!this.sortie) this.sortie = { secondaryDone: {} };
    if (this.map.def.layout) this.map.def.layout(this.map, this.sortie);   // un mapa puede recolocar sus POI (nivel 1: restos aleatorios)
    const st = this.map.def.start;
    this.player = new G.PlayerShip(this.shipId, st.x, st.y, this.upgrades, this.droneLoadout);
    this.enemies = [];
    this.projectiles = new G.Projectiles();
    this.missiles = new G.Missiles();
    this.particles = new G.Particles();
    this.hazards = new G.Hazards();
    this.mines = new G.Mines();
    this.grid = new G.SpatialGrid(256);
    this.spawner = new G.WaveDirector(this.waveSetId);
    this.allies = [];          // aliados de misión (G.MissionAlly)
    this.radarBlips = [];      // contactos lejanos que solo se ven en el radar (escena del nivel 1)
    this.dialogue = new G.Dialogue();
    this.bossBar = null;       // { tag, name }: barra de jefe arriba al centro
    this.endReason = '';       // motivo del fracaso de la misión
    this.scanner = new G.Scanner();
    // Asil (tecla C): el guion de la misión puede fijar `asil: 'always' | 'locked'` y `dark: true` (Espacio Oscuro).
    const md = this.missionDef || {};
    this.asil = new G.AsilControl();
    this.asil.mode = md.asil || 'normal';
    this.asil.unlocked = this.asilUnlocked || md.asil === 'always';
    this.dark = !!(this.map.def.dark || md.dark);   // visión limitada (G.Dark)
    this.darkRadius = 700;
    this.delivered = {};       // objetos entregados en un colector (misión 10)
    this.iceBroken = 0;
    this.radarEnabled = this.map.def.radar !== false;
    this.radarRange = 1200;
    this.objective = null;     // { text, x, y } (x null = sin posición)
    this.toasts = [];
    this.inventory = {};
    this.bigMap = false;
    this.credits = 0;          // créditos conseguidos en esta salida (G.App los pasa al guardado al terminar)
    this.research = 0;         // puntos de investigación de esta salida
    this.plans = {};           // planos sueltos recogidos en esta salida { clave: unidades }
    this.kills = 0;
    this.killsByType = {};     // { enemyId: bajas } para el códice
    this.time = 0;
    this.state = 'playing';    // playing | paused | dead | won | failed
    this.deadT = 0;
    this.hurtFlash = 0;
    // Historial de posiciones del jugador (1,5 s) para el apuntado retrasado del Lumen.
    this.posHist = [];
    // Marcador
    this.marked = false;
    this.markStrainRadius = 0; this.markSpeedBonus = 0; this.markTurnBonus = 0;
    this.camera.snapTo(st.x, st.y);
    this.map.placeTokens(this.mapId, this.ownedTokens);
    this.map.placeResearch();
    this.map.placePlans(this.planPool);
    this.tokenIds = [];        // fichas conseguidas en este intento
    this.cinematic = null;     // animación sin control (propulsión del motor experimental)
    this.megaChance = (this.missionDef && this.missionDef.megaStrain) || 0;   // fracción de Strains que salen como Mega-strain
    this.strains = new G.StrainDirector(this);   // apariciones de Strains (nivel 1)
    this.chunks = new G.Chunks(this);   // carga por cuadros (11 × 11), línea roja y anillo exterior
    this.savedAllyHp = null;
    this.mission = this.missionDef ? new G.Mission(this, this.missionDef, this.retryFrom) : null;
    this.retryFrom = null;
    const rocks = G.data.rockStrains[this.mapId];
    if (rocks && this.missionDef) this.strains.scatter(rocks);
  }

  // Reintento tras morir o fracasar: desde el último punto de control de la misión (o desde el principio).
  retry() {
    this.retryFrom = this.mission ? this.mission.checkpoint : null;
    this.reset();
  }

  get entityCount() {
    return this.enemies.length + this.projectiles.count + this.missiles.count + this.particles.count +
      this.hazards.count + this.mines.count +
      (this.player.alive ? 1 : 0) + (this.player.drones ? this.player.drones.count : 0) +
      this.map.asteroids.length + this.map.pickups.length + this.allies.length;
  }

  // --- API usada por otros sistemas ---
  spawnEnemy(defId, x, y) {
    if (defId === 'strain' && this.megaChance && Math.random() < this.megaChance) defId = 'strainMega';
    const e = new G.Enemy(defId, x, y, G.data.levelScale(this.level), G.data.hardenedMult(this.level));
    e.dmgScale *= this.enemyDmgMult;
    this.enemies.push(e);
    if (e.def.legion) this.setupLegion(e);
    if (e.def.boss) G.Boss.init(e, this);
    // Nodrizas: torretas y Égida pegadas al casco.
    for (const c of e.def.children || []) {
      const k = this.spawnEnemy(c.type, e.x + c.dx, e.y + c.dy);
      k.parent = e; k.offX = c.dx; k.offY = c.dy;
    }
    return e;
  }

  // Legionarios (DISENO 3.4): los "espejo" copian la mejor nave del jugador (ver G.Mirror).
  setupLegion(e) {
    e.legionCfg = Object.assign({}, e.def.legion);
    if (e.def.legion.mirror) G.Mirror.setup(e, this);
  }

  // ¿Puede recoger este objeto? (el hielo se limita a 10 cubos a la vez)
  canCollect(pk) { return !pk.locked && !(pk.item === 'hielo' && (this.inventory.hielo || 0) >= 10); }

  enemyNear(x, y, r) {
    for (const e of this.enemies) {
      if (!e.alive || e.rock) continue;
      const dx = e.x - x, dy = e.y - y;
      if (dx * dx + dy * dy < r * r) return true;
    }
    return false;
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

  // Suelta a los parásitos adheridos (impulso, boost, teletransporte, escudo activo). Los Megaparásitos (attach.shakes)
  // necesitan varios, separados al menos `shakeGap` s. force: suelta a todos.
  detachParasites(force = false) {
    const p = this.player;
    for (const e of this.enemies) {
      if (!e.attached) continue;
      const A = e.def.attach;
      if (A.shakes && !force) {
        if (e.shakeT > 0) continue;   // demasiado pronto: no cuenta
        e.shakes++; e.shakeT = A.shakeGap;
        this.particles.burst(e.x, e.y, 5, 60, 180, 0.3, 2, e.def.color, 'spark');
        if (e.shakes < A.shakes) continue;
        this.toast('¡Megaparásito arrancado!', '#9fffb0');
      }
      e.attached = false;
      e.detachCd = e.def.attach.detachCooldown;
      const d = Math.hypot(e.offX, e.offY) || 1;
      e.heading = Math.atan2(e.offY, e.offX);
      e.x = p.x + (e.offX / d) * 40; e.y = p.y + (e.offY / d) * 40;
      e.speed = 300;
      this.particles.burst(e.x, e.y, 6, 60, 200, 0.3, 2, e.def.color, 'spark');
    }
  }

  // --- Misión ---
  ally(id) { return this.allies.find((a) => a.id === id) || null; }

  addAlly(o) {
    const a = new G.MissionAlly(o);
    const saved = this.savedAllyHp && this.savedAllyHp.get(a.id);   // reintento: vida que tenía en el punto de control
    if (saved !== undefined && saved !== null) { a.hp = a.maxHp * saved; this.savedAllyHp.delete(a.id); }
    this.allies = this.allies.filter((x) => x.id !== a.id);
    this.allies.push(a);
    return a;
  }

  // Arranca un conjunto de oleadas. target: { ally, frac } -> esa fracción de los enemigos va a por el aliado.
  startWaves(setId, target = null) {
    this.spawner = new G.WaveDirector(setId);
    if (target && target.ally) { this.spawner.allyTarget = target.ally; this.spawner.allyFrac = target.frac !== undefined ? target.frac : 0.5; }
  }

  stopWaves() { this.spawner = new G.WaveDirector(null); }

  // Contactos de radar lejanos que se acercan despacio (solo son puntos en el minimapa).
  addRadarBlips(count, minR, maxR, speed) {
    const p = this.player, U = G.util;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2, d = U.rand(minR, maxR);
      this.radarBlips.push({ x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d, speed: speed * U.rand(0.6, 1.4), life: U.rand(60, 120) });
    }
  }

  updateRadarBlips(dt) {
    if (!this.radarBlips.length) return;
    const p = this.player;
    for (const b of this.radarBlips) {
      const dx = p.x - b.x, dy = p.y - b.y, d = Math.sqrt(dx * dx + dy * dy) || 1;
      b.x += (dx / d) * b.speed * dt; b.y += (dy / d) * b.speed * dt;
      b.life -= dt;
      if (d < 1100) b.life = 0; // a esta distancia ya son las oleadas de verdad
    }
    this.radarBlips = this.radarBlips.filter((b) => b.life > 0);
  }

  onMissionEnd(result, reason = '') {
    G.Audio.play(result === 'victory' ? 'win' : 'lose');
    this.state = result === 'victory' ? 'won' : 'failed';
    this.deadT = 0;
    this.endReason = reason;
    this.bossBar = null;
    if (result !== 'victory') this.dialogue.clear();
    this.strains.disable();
    this.stopWaves();
    this.player.safe = true;     // tras terminar, nada puede dañar a la nave
  }

  // Motor experimental: la nave se propulsa sin que el jugador pueda ni girarla (animación hasta que se sale del nivel).
  startPropulsion(angle = Math.PI / 2) {
    this.cinematic = { t: 0, angle };
    this.strains.disable();
    this.player.weaponsLocked = true;
    this.bigMap = false;
    this.camera.shake(0.5);
    G.Audio.play('boost');
  }

  cinematicStep(dt) {
    const c = this.cinematic, p = this.player, U = G.util;
    c.t += dt;
    p.prevX = p.x; p.prevY = p.y;
    p.angle = U.turnTowards(p.angle, c.angle, 6 * dt);
    const target = 2800 * Math.min(1, c.t / 3.5);
    const k = Math.min(1, 2.5 * dt);
    p.vx += (Math.cos(c.angle) * target - p.vx) * k;
    p.vy += (Math.sin(c.angle) * target - p.vy) * k;
    p.x += p.vx * dt; p.y += p.vy * dt;
    for (let i = 0; i < 4; i++) {
      const sp = U.rand(150, 420);
      this.particles.emit(p.x - Math.cos(p.angle) * 12, p.y - Math.sin(p.angle) * 12,
        -Math.cos(p.angle) * sp + p.vx * 0.5 + U.rand(-40, 40), -Math.sin(p.angle) * sp + p.vy * 0.5 + U.rand(-40, 40),
        U.rand(0.25, 0.5), U.rand(3, 6), Math.random() < 0.5 ? '#9fd8ff' : '#ffffff', 'dot', 0);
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
    G.Audio.play('pickup', 0.05);
    switch (pk.kind) {
      case 'repair':
        p.hull = Math.min(p.hullMax, p.hull + pk.value);
        this.toast(`+${pk.value} casco`, '#5dff8a');
        break;
      case 'credits':
        this.credits += pk.value;
        this.toast(`+${pk.value} créditos`, '#ffd36b');
        break;
      case 'research':
        this.research += pk.value;
        this.toast(`Baliza de investigación: +${pk.value} PI`, '#c99bff');
        break;
      case 'plan':
        this.plans[pk.item] = (this.plans[pk.item] || 0) + 1;
        this.toast(`¡Plano encontrado! ${G.data.planName(pk.item)}`, '#ff9ad5');
        break;
      case 'item':
        this.inventory[pk.item] = (this.inventory[pk.item] || 0) + (pk.value || 1);
        if (pk.tokenId) {
          this.tokenIds.push(pk.tokenId);
          const have = (this.ownedTokens || []).length + this.tokenIds.length;
          this.toast(`¡Ficha coleccionable! ${have}/${G.data.tokenTotal()}`, '#ffe24a');
        } else this.toast(`${G.data.itemNames[pk.item] || pk.item} recogido`, '#6fe6ff');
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
    G.Audio.play('bigBoom');
    this.state = 'dead';
    this.deadT = 0;
  }

  // --- Bucle ---
  update(dt) {
    const input = this.input;

    if (input.pressed(G.Keys.code('map')) || input.pressed('Tab')) this.bigMap = !this.bigMap;
    if (input.pressed(G.Keys.code('hint'))) this.showHint = !this.showHint;

    const over = this.state === 'dead' || this.state === 'won' || this.state === 'failed';
    if (input.pressed('Escape') && !over) {
      this.state = this.state === 'paused' ? 'playing' : 'paused';
    }
    if (this.state === 'paused') return;

    if (over) {
      this.deadT += dt;
      if (this.state !== 'won' && this.deadT > 1 && input.pressed('Enter')) { this.retry(); return; }
    }
    // Misión terminada: la pantalla se oscurece (el resumen lo muestra el HUD) pero el juego NO se congela:
    // el jugador sigue pudiendo moverse (la nave es inmune) o, si hay animación (propulsión), la sigue viendo.

    // Radio. Durante una escena la acción se congela.
    this.dialogue.update(dt, this.state === 'playing' ? input : null);
    if (this.dialogue.scene && this.player.alive) {
      if (this.mission) this.mission.update(0);
      this.updateCosmetics(dt);
      return;
    }

    // #dev
    if (G.dev) this.debugKeys();
    // #/dev
    if (input.pressed(G.Keys.code('scan'))) this.scanner.trigger(this);

    this.time += dt;
    input.updateWorldMouse(this.camera, this.player);

    const p = this.player;
    this.updateParasites(dt);
    if (p.alive) {
      if (this.cinematic) this.cinematicStep(dt);
      else if (this.chunks.recalling) this.chunks.recallStep(dt);
      else p.update(dt, this);
      if (!this.cinematic) this.map.collidePlayer(p, this);   // en la propulsión no hay muros ni asteroides
    } else { p.prevX = p.x; p.prevY = p.y; }

    this.posHist.push({ x: p.x, y: p.y });
    if (this.posHist.length > 90) this.posHist.shift();

    this.chunks.update(dt);
    this.strains.update(dt);
    this.spawner.update(dt, this);
    this.applyMarker();
    this.applyAuras(dt);

    for (const e of this.enemies) {
      if (!e.alive) continue;
      if (!this.chunks.isActive(e)) continue;   // fuera de los 11 × 11 cuadros: congelado
      e.update(dt, this);
      if (!e.attached && !e.parent && !e.def.boss && !e.rock) this.map.collideEnemy(e);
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
    for (const a of this.allies) a.update(dt, this);
    this.asil.update(dt, this);
    p.cargoMult = 1 - 0.03 * Math.min(10, this.inventory.hielo || 0);   // cada cubo de hielo ralentiza un 3 % (máx. 10)
    this.allyContacts();
    this.updateRadarBlips(dt);
    if (this.mission) this.mission.update(dt);
    this.allies = this.allies.filter((a) => a.alive);

    // Limpieza: muertos. Los lejanos los guarda G.Chunks (memoria de enemigos simples) o los congela (de misión).
    this.enemies = this.enemies.filter((e) => e.alive);
    this.updateCosmetics(dt);
  }

  // Partículas, avisos, destello de daño y cámara (también con la acción congelada).
  updateCosmetics(dt) {
    const p = this.player, input = this.input;
    this.particles.update(dt);
    if (this.hurtFlash > 0) this.hurtFlash = Math.max(0, this.hurtFlash - dt * 2.5);
    for (const t of this.toasts) t.t -= dt;
    this.toasts = this.toasts.filter((t) => t.t > 0);
    if (p.alive && this.state === 'playing') this.camera.update(dt, p.x, p.y, input.mouse.worldX, input.mouse.worldY);
    else this.camera.update(dt, p.x, p.y);
  }

  // Parásitos adheridos: daño continuo y ralentización (−15 % por parásito).
  updateParasites(dt) {
    const p = this.player;
    let n = 0, dps = 0, slow = 0, minMult = 1, mega = null;
    for (const e of this.enemies) {
      if (!e.alive || !e.attached) continue;
      const A = e.def.attach;
      n++; dps += A.dps * e.dmgScale; slow += A.slow; minMult = Math.min(minMult, A.minMult);
      if (A.shakes) {
        if (e.shakeT > 0) e.shakeT -= dt;
        if (!mega || e.shakes < mega.shakes) mega = e;   // el que más falta por arrancar (lo muestra el HUD)
      }
    }
    p.mega = mega;
    if (p.jamCd > 0) p.jamCd -= dt;
    if (mega && p.alive && !p.safe && p.jamCd <= 0) {
      const J = mega.def.attach.jam;
      p.jamCd = J.every;
      p.applyStatus('jam', { duration: J.duration });
      this.particles.emit(p.x, p.y, 0, 0, 0.3, 45, mega.def.color, 'ring', 0);
      G.Audio.play('hit', 0.2);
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

  // Égida (cúpula; la acoplada, escudo a los cercanos) y Médula (curación).
  applyAuras(dt) {
    for (const e of this.enemies) {
      e.protectedBy = null; e.links = null; e.domedBy = null;
      if (e.guardT > 0) { e.guardT -= dt; if (e.guardT <= 0) e.guardHp = 0; }
    }
    for (const s of this.enemies) {
      if (!s.alive) continue;
      const ab = s.def.ability;
      if (ab === 'aegis' && s.ab.domeT > 0) {
        for (const o of this.enemies) {   // los jefes y sus partes quedan fuera
          if (o.alive && !o.ghost && !(o.parent && o.parent.def.boss) && G.EnemyAbilities.aegis.inside(s, o.x, o.y)) o.domedBy = s;
        }
      }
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

  // #dev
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
      this.detachParasites(true);
      this.upgrades = null; // nave de prueba: sin mejoras
      this.player = new G.PlayerShip(this.shipId, old.x, old.y);
      this.player.vx = old.vx; this.player.vy = old.vy; this.player.angle = old.angle;
      const sys = Object.keys(this.player.sys).map((k) => G.data.systemNames[k]).join(', ');
      this.toast(`Nave: ${this.player.name}${sys ? ' — ' + sys : ''}`, this.player.color);
    }
  }
  // #/dev

  // Evita que los enemigos se amontonen unos encima de otros.
  separateEnemies() {
    const near = this._near, list = this.enemies;
    this._sepPhase = ((this._sepPhase || 0) + 1) & 1;   // cada paso se procesa la mitad de los enemigos (con el doble de empuje)
    for (let i = this._sepPhase; i < list.length; i += 2) {
      const e = list[i];
      if (!e.alive || e.attached || e.parent || e.ghost || e.rock) continue;
      this.grid.query(e.x, e.y, e.radius * 2 + 40, near);
      for (const n of near) {
        if (n === e || !n.alive || n.attached || n.parent || n.ghost || n.owner === e || e.owner === n) continue;
        const dx = e.x - n.x, dy = e.y - n.y;
        const min = e.radius + n.radius + 2;
        const d2 = dx * dx + dy * dy;
        if (d2 < min * min && d2 > 0.0001) {
          const d = Math.sqrt(d2), push = (min - d) * 0.5;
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
    if (p.ramT > 0) return G.Abilities.ramContacts(p, this);   // modo bala: arrolla en vez de chocar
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
          e.attached = true; e.shakes = 0; e.shakeT = 0;
          e.offX = nx * (p.hitRadius + 3); e.offY = ny * (p.hitRadius + 3);
          if (e.def.attach.shakes) this.toast(`¡Megaparásito adherido! ${e.def.attach.shakes} impulsos [${G.Keys.label(G.Keys.code('boost'))}], con ${e.def.attach.shakeGap} s entre cada uno, para arrancarlo`, e.def.color);
          else this.toast(`¡Parásito adherido! (boost, salto o escudo [${G.Keys.label(G.Keys.code('shield'))}] para soltarlo)`, e.def.color);
        }
        continue;
      }

      const dmg = e.def.contactDmg * e.dmgScale;
      p.takeDamage(dmg, this, true);
      if (e.def.contactSlow && !p.safe) p.applyStatus('slow', e.def.contactSlow);
      if (e.def.dieOnContact && !e.noSuicide) {
        e.die(this, false);
        p.vx -= nx * 120; p.vy -= ny * 120;
      } else {
        e.x = p.x + nx * min; e.y = p.y + ny * min;
        e.vx += nx * 220; e.vy += ny * 220;
        p.vx -= nx * 180; p.vy -= ny * 180;
      }
    }
  }

  // Enemigos que embisten a un aliado de misión: los kamikazes explotan contra él; el resto rebota.
  allyContacts() {
    const near = this._near;
    for (const a of this.allies) {
      if (!a.alive) continue;
      this.grid.query(a.x, a.y, a.radius + 40, near);
      for (const e of near) {
        if (!e.alive || e.attached || e.def.noContact || !e.def.contactDmg) continue;
        const dx = e.x - a.x, dy = e.y - a.y, min = e.radius + a.radius, d2 = dx * dx + dy * dy;
        if (d2 >= min * min) continue;
        a.takeDamage(e.def.contactDmg * e.dmgScale, this);
        if (e.def.dieOnContact) e.die(this, false);
        else {
          const d = Math.sqrt(d2) || 1;
          e.x = a.x + (dx / d) * min; e.y = a.y + (dy / d) * min;
          e.vx += (dx / d) * 220; e.vy += (dy / d) * 220;
        }
        if (!a.alive) break;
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
    for (const a of this.allies) a.draw(ctx, alpha, this.time);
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
    if (!o) return;
    if (o.zones) {   // zonas adicionales (p. ej. el círculo de la caja negra mientras el objetivo principal es otro)
      ctx.save();
      ctx.strokeStyle = 'rgba(255,226,74,0.35)'; ctx.lineWidth = 2; ctx.setLineDash([18, 14]); ctx.lineDashOffset = -this.time * 20;
      for (const z of o.zones) { ctx.beginPath(); ctx.arc(z.x, z.y, z.r, 0, Math.PI * 2); ctx.stroke(); }
      ctx.restore();
    }
    if (o.x == null) return;
    if (o.progress > 0) {   // arco de recuperación de una pieza
      ctx.save();
      ctx.strokeStyle = '#9fffb0'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(o.x, o.y, 34, -Math.PI / 2, -Math.PI / 2 + o.progress * Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    const k = (this.time * 0.8) % 1;
    ctx.save();
    if (o.zone) {
      // Zona de la misión (defensa, permanecer en un área)
      ctx.strokeStyle = 'rgba(255,226,74,0.35)';
      ctx.lineWidth = 2;
      ctx.setLineDash([18, 14]);
      ctx.lineDashOffset = -this.time * 20;
      ctx.beginPath(); ctx.arc(o.x, o.y, o.zone, 0, Math.PI * 2); ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.strokeStyle = `rgba(255,226,74,${0.6 * (1 - k)})`;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(o.x, o.y, 40 + k * 60, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }
};
