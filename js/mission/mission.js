// Motor de misiones (DISENO.md 8): recorre los `steps` de una definición (G.data.missionDefs[id]) en orden.
// Cada tipo de paso (G.MissionSteps) es un objeto con funciones opcionales:
//   start(s, m, g)        al empezar el paso (s = instancia del paso: { def, ... estado propio })
//   update(s, m, g, dt)   cada paso de lógica
//   done(s, m, g)         -> true cuando el paso se ha cumplido
//   failed(s, m, g)       -> texto con el motivo si la misión fracasa por este paso
//   objective(s, m, g)    -> { text, x, y, info, timer } para el HUD (undefined = se mantiene el anterior)
// Los pasos "instantáneos" (spawn, enableRadar, call...) hacen su trabajo en start y terminan en el mismo paso.
//
// Campos comunes de cualquier paso:
//   text        : texto del objetivo (sustituye al que genera el paso)
//   say         : id de diálogo que suena al empezar el paso, sin esperar a que termine
//   checkpoint  : (solo pasos principales) al morir o fracasar se reintenta desde aquí
//
// Definición de misión: { map, steps: [...], dialogues: { id: [[quién, texto], ...] },
//   secondary: [{ id, text, credits, step }], waveSet (opcional: oleadas desde el principio) }
G.Mission = class {
  // from: punto de control (snapshot) desde el que reanudar, o null para empezar de cero.
  constructor(game, def, from = null) {
    this.game = game;
    this.def = def;
    this.steps = def.steps || [];
    this.state = 'running';     // running | victory | defeat
    this.failReason = '';
    this.vars = {};
    this.index = -1;
    this.cur = null;
    this.checkpoint = null;
    this.lastObjective = null;
    this.secondary = (def.secondary || []).map((sd) => ({ def: sd, done: false, inst: null }));
    if (from) this.restore(from);
    for (const sec of this.secondary) {
      if (game.sortie.secondaryDone[sec.def.id]) sec.done = true;
      else { sec.inst = this.make(sec.def.step); this.startInst(sec.inst); }
    }
    this.goto(from ? from.index : 0, !!from);
    this.update(0);
  }

  // --- Instancias de pasos ---
  make(def) {
    const T = G.MissionSteps[def.type];
    if (!T) throw new Error('Tipo de paso de misión desconocido: ' + def.type);
    return { def, T, t: 0 };
  }

  startInst(s) {
    const d = s.def;
    if (d.say) this.say(d.say);
    if (s.T.start) s.T.start(s, this, this.game);
  }

  goto(i, resumed = false) {
    this.index = i;
    const d = this.steps[i];
    if (!d) { this.cur = null; this.win(); return; }
    if (d.checkpoint && !resumed) this.checkpoint = this.snapshot(i);
    if (d.checkpoint && !resumed && i > 0) this.game.toast('Punto de control', '#9fb3d9');
    this.cur = this.make(d);
    this.startInst(this.cur);
  }

  // --- Bucle ---
  update(dt) {
    if (this.state !== 'running') return;
    const g = this.game, P = G.MissionSteps;
    if (!g.player.alive) return;

    for (const sec of this.secondary) {
      if (sec.done || !sec.inst) continue;
      P.tick(sec.inst, this, g, dt);
      if (P.isFailed(sec.inst, this, g)) { sec.inst = null; sec.failed = true; continue; }
      if (P.isDone(sec.inst, this, g)) this.completeSecondary(sec);
    }

    // Los pasos instantáneos encadenan varios en el mismo paso de lógica.
    for (let guard = 0; this.cur && guard < 50; guard++) {
      const s = this.cur;
      P.tick(s, this, g, guard === 0 ? dt : 0);
      if (this.state !== 'running') return;
      const fail = P.isFailed(s, this, g);
      if (fail) { this.fail(fail); return; }
      if (!P.isDone(s, this, g)) break;
      this.goto(this.index + 1);
      if (this.state !== 'running') return;
    }
    if (this.cur) {
      const o = P.objectiveOf(this.cur, this, g);
      if (o !== undefined) this.lastObjective = o;
    }
    // Algunos secundarios añaden su línea al objetivo principal mientras siguen activos (p. ej. "Recogiendo caja negra").
    let obj = this.lastObjective;
    for (const sec of this.secondary) if (!sec.done && sec.inst && sec.inst.T.overlay) obj = sec.inst.T.overlay(sec.inst, this, g, obj);
    g.objective = obj;
  }

  completeSecondary(sec) {
    const g = this.game, d = sec.def;
    sec.done = true;
    sec.inst = null;
    g.sortie.secondaryDone[d.id] = true;
    g.credits += d.credits || 0;
    g.toast(`Objetivo secundario cumplido: ${d.text}${d.credits ? ` (+${d.credits} cr)` : ''}`, '#9fffb0');
  }

  win() {
    if (this.state !== 'running') return;
    this.state = 'victory';
    this.game.onMissionEnd('victory');
  }

  fail(reason) {
    if (this.state !== 'running') return;
    this.state = 'defeat';
    this.failReason = reason;
    this.game.onMissionEnd('defeat', reason);
  }

  // --- Utilidades para los pasos ---
  say(id, opts) {
    const lines = (this.def.dialogues || {})[id];
    if (!lines) { console.warn('Diálogo no encontrado: ' + id); return this.game.dialogue.finished; }
    return this.game.dialogue.play(lines, opts);
  }

  // Resuelve una posición: { x, y } · { poi: 'id', dx, dy } · { ally: 'id' } · 'player'
  pos(a) {
    const g = this.game;
    if (!a || a === 'player') return { x: g.player.x, y: g.player.y };
    let x = a.x, y = a.y;
    if (a.poi) { const p = g.map.poi(a.poi); x = p.x; y = p.y; }
    if (a.ally) { const al = g.ally(a.ally); x = al ? al.x : g.player.x; y = al ? al.y : g.player.y; }
    return { x: x + (a.dx || 0), y: y + (a.dy || 0) };
  }

  // Lo necesario para reanudar desde un paso tras morir o fracasar.
  snapshot(index) {
    const g = this.game, p = g.player;
    return {
      index,
      vars: JSON.parse(JSON.stringify(this.vars)),
      inventory: Object.assign({}, g.inventory),
      delivered: Object.assign({}, g.delivered),
      radar: g.radarEnabled,
      pois: g.map.pois.filter((q) => q.discovered).map((q) => q.id),
      poiKinds: g.map.pois.map((q) => [q.id, q.kind, q.label]),
      pickups: g.map.pickups.filter((k) => k.alive).map((k) => ({ kind: k.kind, x: k.x, y: k.y, value: k.value, item: k.item, hidden: k.hidden && !k.revealed, weak: k.weak, locked: !!k.locked })),
      player: { x: p.x, y: p.y, hull: p.hull / p.hullMax, shield: p.shieldMax ? p.shield / p.shieldMax : 0 },
      allyHp: g.allies.filter((a) => a.alive).map((a) => [a.id, a.hp / a.maxHp]),
      drones: p.dronesGranted ? p.drones.max : 0,
    };
  }

  restore(sn) {
    const g = this.game, p = g.player, map = g.map;
    this.vars = JSON.parse(JSON.stringify(sn.vars));
    delete this.vars.scanFrom;   // el escáner es nuevo (cuenta desde 0)
    g.inventory = Object.assign({}, sn.inventory);
    g.delivered = Object.assign({}, sn.delivered);
    g.radarEnabled = sn.radar;
    for (const [id, kind, label] of sn.poiKinds) { const q = map.poi(id); if (q) { q.kind = kind; q.label = label; } }
    for (const q of map.pois) q.discovered = sn.pois.includes(q.id);
    map.pickups = [];
    for (const k of sn.pickups) map.addPickup(k.kind, k.x, k.y, k.value, k.item, k.hidden, k.weak).locked = k.locked;
    p.x = p.prevX = sn.player.x; p.y = p.prevY = sn.player.y;
    p.hull = Math.max(1, p.hullMax * sn.player.hull);
    p.shield = p.shieldMax * sn.player.shield;
    g.savedAllyHp = new Map(sn.allyHp);   // se aplica cuando cada paso vuelve a crear a su aliado (Game.addAlly)
    if (sn.drones) p.grantDrones(sn.drones);
    g.camera.snapTo(p.x, p.y);
    this.checkpoint = sn;
  }
};

// ------------------------------------------------------------------ Tipos de paso
G.MissionSteps = {
  // Envolturas que aceptan funciones ausentes.
  tick(s, m, g, dt) { s.t += dt; if (s.T.update) s.T.update(s, m, g, dt); },
  isDone(s, m, g) { return s.T.done ? !!s.T.done(s, m, g) : true; },
  isFailed(s, m, g) { return s.T.failed ? s.T.failed(s, m, g) || null : null; },
  objectiveOf(s, m, g) {
    const o = s.T.objective ? s.T.objective(s, m, g) : undefined;
    if (s.def.text && o !== undefined) return Object.assign({ x: null, y: null }, o, { text: s.def.text });
    if (s.def.text && o === undefined) return { text: s.def.text, x: null, y: null };
    return o;
  },

  // ---------- Diálogo ----------
  // { id, wait = true, scene = false, final = false }  scene: bandas de cine arriba y abajo (nada se congela: el jugador siempre puede moverse).
  // final: diálogo de cierre del nivel. No congela nada: la nave sigue controlable y sin daño, y al acabar se completa la misión.
  dialogue: {
    // skipWhen: 'scan' -> si el jugador escanea (F) mientras suena, se salta el resto del diálogo (y ese F cuenta para scanPulse).
    start(s, m, g) {
      if (s.def.final) { g.player.safe = true; g.spawner.enabled = false; g.strains.disable(); g.bossBar = null; }
      s.until = m.say(s.def.id, { scene: !!s.def.scene });
      if (s.def.skipWhen === 'scan') s.n0 = m.vars.scanFrom = g.scanner.count;
    },
    update(s, m, g) { if (s.def.skipWhen === 'scan' && g.scanner.count > s.n0) g.dialogue.skipTo(s.until); },
    done(s, m, g) { return s.def.wait === false || g.dialogue.finished >= s.until; },
  },

  // ---------- Movimiento ----------
  // { x, y | poi, r = 250, label, discover = true }
  reachArea: {
    start(s, m, g) {
      s.p = m.pos(s.def);
      if (s.def.poi && s.def.discover !== false) { const q = g.map.poi(s.def.poi); if (q) g.discoverPoi(q); }
    },
    done(s, m, g) { return G.vec.dist(g.player.x, g.player.y, s.p.x, s.p.y) < (s.def.r || 250); },
    objective(s, m, g) {
      const q = s.def.poi && g.map.poi(s.def.poi);
      return { text: 'Dirígete a: ' + (s.def.label || (q ? q.label : 'punto de encuentro')), x: s.p.x, y: s.p.y };
    },
  },

  // Encontrar un POI (acercándose o con el escaneo). { poi, hint, zone (radio del círculo amarillo alrededor de hint) }
  findPoi: {
    done(s, m, g) { const q = g.map.poi(s.def.poi); return q && q.discovered; },
    // hint: posición aproximada (flecha del HUD) donde conviene escanear.
    objective(s, m) { const h = s.def.hint ? m.pos(s.def.hint) : null; return { text: 'Escanea la zona (F)', x: h ? h.x : null, y: h ? h.y : null, zone: h ? s.def.zone : undefined }; },
  },

  // Quedarse dentro de una zona `time` s (la cuenta se detiene fuera). { x, y | poi, r = 250, time }
  channel: {
    start(s, m) { s.p = m.pos(s.def); s.progress = 0; },
    update(s, m, g, dt) {
      s.inside = g.player.alive && G.vec.dist(g.player.x, g.player.y, s.p.x, s.p.y) < (s.def.r || 250);
      if (s.inside) s.progress += dt;
    },
    done(s) { return s.progress >= s.def.time; },
    objective(s) {
      const pct = Math.floor(100 * Math.min(1, s.progress / s.def.time));
      return { text: 'Permanece en la zona', x: s.p.x, y: s.p.y, info: s.inside ? `${pct} %` : `${pct} % · ¡vuelve a la zona!`, zone: s.def.r || 250 };
    },
  },

  // ---------- Objetos ----------
  // { item, count = 1, spawn: [posiciones], hidden: true (solo se ven y recogen tras escanearlos), guide = true,
  //   weak: true (con hidden: señal débil, el escaneo lejano solo marca una zona aproximada) }
  collect: {
    start(s, m, g) {
      for (const a of s.def.spawn || []) { const p = m.pos(a); g.map.clearAsteroids(p.x, p.y, 45); g.map.addPickup('item', p.x, p.y, 1, s.def.item, !!s.def.hidden, !!s.def.weak); }
    },
    // hold: { time, r, speed, trigger, waves: [[[tipo, n], ...], ...] }: al acercarse a la pieza salta una oleada (cada vez la
    // siguiente de `waves`); solo cuando no queda ninguno se recupera, quieto (< speed px/s) a menos de r px durante time s.
    update(s, m, g, dt) {
      const H = s.def.hold;
      if (!H) return;
      const p = g.player;
      let pk = null, bd = Infinity;
      for (const k of g.map.pickups) {
        if (!k.alive || k.item !== s.def.item) continue;
        k.locked = true;   // ni imán ni recogida al tocarla
        if (k.hidden && !k.revealed) continue;
        const d = g.distTo(k);
        if (d < bd) { bd = d; pk = k; }
      }
      if (pk && !pk.ambush && bd < H.trigger) this.ambush(s, m, g, pk);
      if (pk !== s.piece) s.still = 0;
      s.piece = pk; s.dist = bd; s.foes = 0; s.foe = null;
      if (pk && pk.ambush) {
        let fd = Infinity;
        for (const e of g.enemies) {
          if (!e.alive || e.tag !== pk.ambush) continue;
          s.foes++;
          const d = g.distTo(e);
          if (d < fd) { fd = d; s.foe = e; }
        }
        const quiet = !s.foes && bd < H.r && Math.hypot(p.vx, p.vy) < H.speed;
        s.still = quiet ? s.still + dt : 0;
        if (s.still >= H.time) { pk.alive = false; s.still = 0; g.collectPickup(pk); }
      }
      g.spawner.paused = !!(pk && pk.alive && pk.ambush && bd < 1500);   // las oleadas generales esperan
    },
    ambush(s, m, g, pk) {
      const i = m.vars.ambushes || 0, H = s.def.hold, U = G.util;
      m.vars.ambushes = i + 1;
      pk.ambush = 'pieza' + i;
      for (const [type, n] of H.waves[Math.min(i, H.waves.length - 1)]) {
        const a0 = Math.random() * Math.PI * 2;
        for (let j = 0; j < n; j++) {
          let x = 0, y = 0;
          for (let t = 0; t < 12; t++) {
            const a = a0 + U.rand(-0.5, 0.5) + t * 0.7, d = U.rand(650, 900);
            x = pk.x + Math.cos(a) * d; y = pk.y + Math.sin(a) * d;
            if (g.map.isFree(x, y, 60)) break;
          }
          const e = g.spawnEnemy(type, x, y);
          e.tag = pk.ambush; e.face(g.player.x, g.player.y);
        }
      }
      g.toast('¡Emboscada! Acaba con todos y quédate quieto sobre la pieza', '#ff6a6a');
    },
    done(s, m, g) {
      const ok = (g.inventory[s.def.item] || 0) >= (s.def.count || 1);
      if (ok && s.def.hold) g.spawner.paused = false;
      return ok;
    },
    objective(s, m, g) {
      const pk = s.piece, count = s.def.count || 1;
      if (s.def.hold && pk && pk.alive && pk.ambush && s.dist < 1500) {
        const info = `${Math.min(count, g.inventory[s.def.item] || 0)}/${count}`;
        if (s.foes) return { text: 'Acaba con la oleada para recuperar la pieza', x: s.foe.x, y: s.foe.y, info: `${info} · quedan ${s.foes}` };
        const k = Math.min(1, s.still / s.def.hold.time);
        return { text: 'Quédate quieto sobre la pieza', x: pk.x, y: pk.y, zone: s.def.hold.r, progress: k, info: `${info} · ${Math.floor(k * 100)} %` };
      }
      const n = s.def.count || 1, have = Math.min(n, g.inventory[s.def.item] || 0);
      const name = G.data.itemNames[s.def.item] || s.def.item;
      let best = null, bd = Infinity;
      if (s.def.guide !== false) {
        for (const k of g.map.pickups) {
          if (!k.alive || k.item !== s.def.item) continue;
          const hint = k.hidden && !k.revealed;
          if (hint && !(k.hint && k.hintT > 0)) continue;   // oculta y sin pista: no hay guía
          const d = g.distTo(hint ? k.hint : k);
          if (d < bd) { bd = d; best = hint ? k.hint : k; }
        }
      }
      return { text: 'Recoge: ' + name, x: best ? best.x : null, y: best ? best.y : null, info: n > 1 ? `${have}/${n}` : '' };
    },
  },

  // Falla la misión si no se tiene lo pedido. { item, count, failText }
  require: {
    failed(s, m, g) { return (g.inventory[s.def.item] || 0) < s.def.count ? s.def.failText || 'Objetivo no cumplido' : null; },
  },

  // Deja objetos en el mapa. { item | kind, value, at: posición o lista, hidden }
  pickup: {
    start(s, m, g) {
      const list = Array.isArray(s.def.at) ? s.def.at : [s.def.at];
      for (const a of list) { const p = m.pos(a); g.map.addPickup(s.def.kind || 'item', p.x, p.y, s.def.value || 1, s.def.item || null, !!s.def.hidden); }
    },
  },

  // ---------- Combate ----------
  // Hace aparecer enemigos. { enemy, count = 1, at = 'player', dist = 0, spread = 60, tag, dormant, wake,
  //   targetAlly: 'id', hpMult, dmgMult, credits, scanned, holo (holograma del simulador: sin créditos ni códice) }
  spawn: {
    start(s, m, g) {
      const d = s.def, U = G.util, anchor = m.pos(d.at || 'player');
      let cx = anchor.x, cy = anchor.y;
      if (d.dist) {
        for (let k = 0; k < 20; k++) {
          const a = Math.random() * Math.PI * 2;
          cx = anchor.x + Math.cos(a) * d.dist; cy = anchor.y + Math.sin(a) * d.dist;
          if (g.map.isFree(cx, cy, 120)) break;
        }
      }
      const n = d.count || 1, spread = d.spread !== undefined ? d.spread : (n > 1 ? 60 : 0);
      for (let i = 0; i < n; i++) {
        let x = cx, y = cy;
        if (d.ring) { const a = (i / n) * Math.PI * 2; x = cx + Math.cos(a) * d.ring; y = cy + Math.sin(a) * d.ring; }
        else if (spread) { x += U.rand(-spread, spread); y += U.rand(-spread, spread); }
        const e = g.spawnEnemy(d.enemy, x, y);
        if (d.hpMult) { e.maxHp *= d.hpMult; e.hp = e.maxHp; }
        if (d.dmgMult !== undefined) e.dmgScale *= d.dmgMult;
        if (d.credits !== undefined) e.credits = d.credits;
        if (d.holo) { e.holo = true; e.credits = 0; }
        if (d.bossOpts) e.bsOpts = d.bossOpts;   // ajustes del jefe: { passive }
        if (d.tag) e.tag = d.tag;
        if (d.dormant) { e.awake = false; e.wakeRadius = d.wake || 700; }
        if (d.targetAlly) e.target = g.ally(d.targetAlly);
        if (d.scanned) e.scanT = d.scanned;
        e.face(g.player.x, g.player.y);
      }
    },
  },

  // Esperar a que no quede ningún enemigo con esa etiqueta (o de ese tipo). { tag | enemy, guide }
  // No se cumple hasta haber visto al menos uno (sirve también como objetivo secundario que espera a que aparezcan).
  killAll: {
    update(s, m, g) {
      s.left = 0; s.near = null;
      let bd = Infinity;
      for (const e of g.enemies) {
        if (!e.alive || (s.def.tag ? e.tag !== s.def.tag : e.defId !== s.def.enemy)) continue;
        s.left++;
        const d = g.distTo(e);
        if (d < bd) { bd = d; s.near = e; }
      }
      if (s.left > 0) s.seen = true;
    },
    done(s) { return s.seen && s.left === 0; },
    objective(s) {
      const n = s.near, guide = s.def.guide !== false && n;
      return { text: 'Destruye a los enemigos', x: guide ? n.x : null, y: guide ? n.y : null, info: s.left > 1 ? `quedan ${s.left}` : '' };
    },
  },

  // Igual que killAll, con barra de jefe arriba (nombre y vida del enemigo con la etiqueta). { tag, name, text }
  // Con `time` es una contrarreloj: si el jefe sigue vivo al agotarse, la misión fracasa (`failText`).
  boss: {
    start(s, m, g) { g.bossBar = { tag: s.def.tag, name: s.def.name }; s.clock = s.def.time || 0; },
    update(s, m, g, dt) {
      G.MissionSteps.killAll.update(s, m, g, dt);
      if (s.def.time) s.clock -= dt;
      if (s.seen && s.left === 0) g.bossBar = null;
    },
    done(s) { return s.seen && s.left === 0; },
    failed(s) { return s.def.time && s.clock <= 0 && !(s.seen && s.left === 0) ? s.def.failText || 'Se acabó el tiempo' : null; },
    objective(s) {
      const n = s.near, B = n && n.bs && n.def.boss;
      const o = { text: s.def.text || 'Destruye a ' + (s.def.name || 'el objetivo'), x: n ? n.x : null, y: n ? n.y : null };
      if (B && B.hatch && !n.bs.hatched) o.timer = Math.max(0, B.hatch.at - n.bs.t);   // Progenitora Beta: cuenta atrás de la eclosión
      if (s.def.time) {
        o.timer = Math.max(0, s.clock);
        o.info = `energía ${Math.floor(100 * (1 - o.timer / s.def.time))} %` + (B && B.coreRule === 'window' ? ` · núcleo ${n.bs.open ? 'ABIERTO' : 'cerrado'}` : '');
      }
      return o;
    },
  },

  // Espera a que un jefe (enemigos con esa etiqueta) baje de cierta vida o entre en una fase. { tag, below: 0.5 | phase: 2, text }
  // Termina también si el jefe cae. Sirve para encadenar los guiones de los jefes (aparece el segundo Leviatán...).
  waitBoss: {
    update(s, m, g) {
      s.list = g.enemies.filter((e) => e.alive && e.tag === s.def.tag);
      if (s.list.length) s.seen = true;
    },
    done(s) {
      if (!s.seen) return false;
      if (!s.list.length) return true;
      if (s.def.phase) return s.list.some((e) => e.bs && e.bs.phase >= s.def.phase);
      let hp = 0, max = 0;
      for (const e of s.list) { hp += e.hp; max += e.maxHp; }
      return max > 0 && hp / max < (s.def.below || 0.5);
    },
    objective(s) {
      const b = s.list && s.list[0];
      return { text: s.def.text || 'Combate al jefe', x: b ? b.x : null, y: b ? b.y : null };
    },
  },

  // Aguantar un conjunto de oleadas (G.data.waveSets). { waveSet, targetAlly, allyFrac }
  // Con `guard: id` la misión fracasa si ese aliado (p. ej. la base) es destruido.
  surviveWaves: {
    start(s, m, g) {
      g.startWaves(s.def.waveSet, s.def.targetAlly ? { ally: g.ally(s.def.targetAlly), frac: s.def.allyFrac } : null);
      if (s.def.guard) s.guard = g.ally(s.def.guard);
    },
    done(s, m, g) { return g.spawner.done; },
    failed(s) {
      if (!s.def.guard) return null;
      if (!s.guard) return s.def.failText || 'Aliado destruido';   // ya había caído antes de empezar las oleadas
      return !s.guard.alive && !s.guard.docked ? s.def.failText || `${s.guard.label} destruida` : null;
    },
    objective(s, m, g) {
      const sp = g.spawner;
      return { text: 'Resiste las oleadas', x: null, y: null, info: `oleada ${Math.min(sp.number, sp.total)}/${sp.total}` };
    },
  },

  // Arranca u para oleadas en segundo plano (no espera). { waveSet | null }
  waves: {
    start(s, m, g) { if (s.def.waveSet) g.startWaves(s.def.waveSet); else g.stopWaves(); },
  },

  // ---------- Aliados (defensa y escolta) ----------
  // Defender un aliado (G.MissionAlly) en una zona durante `time` s. La cuenta solo avanza con el jugador en la zona.
  // { ally: { id, kind, label, hp, x, y | poi }, r = 550, time, waveSet, allyFrac = 0.5, keepWaves, failText }
  defend: {
    start(s, m, g) {
      const A = s.def.ally, p = m.pos(A);
      s.ally = g.ally(A.id) || g.addAlly(Object.assign({}, A, p));
      s.p = { x: s.ally.x, y: s.ally.y };
      s.left = s.def.time;
      if (s.def.waveSet) g.startWaves(s.def.waveSet, { ally: s.ally, frac: s.def.allyFrac !== undefined ? s.def.allyFrac : 0.5 });
    },
    update(s, m, g, dt) {
      s.inside = G.vec.dist(g.player.x, g.player.y, s.p.x, s.p.y) < (s.def.r || 550);
      if (s.inside && s.ally.alive) s.left -= dt;
      if (s.left <= 0 && !s.finished) {
        s.finished = true;
        s.ally.leave(g, s.def.doneText || `${s.ally.label}: acoplamiento completado`);
        if (!s.def.keepWaves) g.stopWaves();
      }
    },
    done(s) { return s.finished; },
    failed(s) { return !s.ally.alive && !s.finished ? s.def.failText || `${s.ally.label} destruida` : null; },
    objective(s) {
      const hp = Math.ceil(100 * s.ally.hp / s.ally.maxHp);
      return { text: 'Defiende: ' + s.ally.label, x: s.p.x, y: s.p.y, zone: s.def.r || 550,
        info: `${Math.ceil(Math.max(0, s.left))} s · casco ${hp} %${s.inside ? '' : ' · ¡vuelve a la zona!'}` };
    },
  },

  // Escoltar un aliado por una ruta. Solo avanza con el jugador a menos de `leash` px.
  // Al llegar al final sale de escena a salvo (doneText).
  // { ally: {...} (o el id de uno existente), path: [posiciones], speed = 120, leash = 650, waveSet, allyFrac, failText, doneText }
  escort: {
    start(s, m, g) {
      const A = s.def.ally;
      s.ally = typeof A === 'string' ? g.ally(A) : g.ally(A.id) || g.addAlly(Object.assign({}, A, m.pos(A)));
      s.ally.path = s.def.path.map((a) => m.pos(a));
      s.ally.pathI = 0;
      // Los aliados no esquivan asteroides: se despeja un corredor a lo largo de la ruta.
      let from = { x: s.ally.x, y: s.ally.y };
      for (const to of s.ally.path) {
        const len = G.vec.dist(from.x, from.y, to.x, to.y), n = Math.ceil(len / 80);
        for (let k = 0; k <= n; k++) g.map.clearAsteroids(from.x + (to.x - from.x) * k / n, from.y + (to.y - from.y) * k / n, s.ally.radius + 50);
        from = to;
      }
      s.ally.speed = s.def.speed || 120;
      s.ally.leash = s.def.leash || 650;
      if (s.def.waveSet) g.startWaves(s.def.waveSet, { ally: s.ally, frac: s.def.allyFrac !== undefined ? s.def.allyFrac : 0.4 });
    },
    update(s, m, g) {
      if (s.ally.alive && s.ally.pathI >= s.ally.path.length) s.ally.leave(g, s.def.doneText || `${s.ally.label} a salvo`);
    },
    done(s) { return s.ally.docked; },
    failed(s) { return !s.ally.alive && !s.ally.docked ? s.def.failText || `${s.ally.label} destruida` : null; },
    objective(s, m, g) {
      const hp = Math.ceil(100 * s.ally.hp / s.ally.maxHp), far = s.ally.waiting;
      return { text: 'Escolta: ' + s.ally.label, x: s.ally.x, y: s.ally.y, info: `casco ${hp} %${far ? ' · espera a que te acerques' : ''}` };
    },
  },

  // Objetivo secundario "el aliado termina con más de `min` de su vida" (se cumple al acabar las oleadas). { ally: id, min = 0.5 }
  allyHp: {
    update(s, m, g) {
      if (!s.a) s.a = g.ally(s.def.ally);
      if (s.a && !s.a.alive) s.lost = true;
    },
    done(s, m, g) { return !!s.a && !s.lost && s.a.hp / s.a.maxHp >= (s.def.min || 0.5) && g.spawner.done; },
    objective() { return undefined; },
  },

  // ---------- Pruebas de pilotaje y supervivencia ----------
  // Campo de minas permanentes (el Sembrador deja minas que caducan; estas no). { at, r, count, avoid: [pos], avoidR = 500 }
  mineField: {
    start(s, m, g) {
      const c = m.pos(s.def.at), U = G.util, avoid = (s.def.avoid || []).map((a) => m.pos(a));
      for (let n = 0, tries = 0; n < (s.def.count || 40) && tries < 2000; tries++) {
        const a = Math.random() * Math.PI * 2, d = Math.sqrt(Math.random()) * (s.def.r || 1500);
        const x = c.x + Math.cos(a) * d, y = c.y + Math.sin(a) * d;
        if (!g.map.isFree(x, y, 30) || avoid.some((q) => G.vec.dist(q.x, q.y, x, y) < (s.def.avoidR || 500))) continue;
        g.mines.spawn(x, y, null, null, true); n++;
      }
    },
  },

  // Circuito de anillos, sin armas (desafío de pilotaje). { points: [pos], r = 110, noWeapons = true }
  // Guarda el tiempo total en mission.vars.ringTime.
  rings: {
    start(s, m, g) {
      s.pts = s.def.points.map((a) => m.pos(a)); s.i = 0; s.t0 = g.time;
      for (const q of s.pts) g.map.clearAsteroids(q.x, q.y, (s.def.r || 110) + 30);
      if (s.def.noWeapons !== false) g.player.weaponsLocked = true;
    },
    update(s, m, g) {
      if (s.i >= s.pts.length) return;
      const q = s.pts[s.i];
      if (G.vec.dist(g.player.x, g.player.y, q.x, q.y) < (s.def.r || 110)) {
        s.i++;
        g.particles.emit(q.x, q.y, 0, 0, 0.5, (s.def.r || 110) * 1.5, '#9fffb0', 'ring', 0);
        if (s.i >= s.pts.length) { m.vars.ringTime = g.time - s.t0; g.player.weaponsLocked = false; }
      }
    },
    done(s) { return s.i >= s.pts.length; },
    objective(s, m, g) {
      const q = s.pts[Math.min(s.i, s.pts.length - 1)];
      return { text: 'Atraviesa los anillos (sin armas)', x: q.x, y: q.y, zone: s.def.r || 110, info: `${s.i}/${s.pts.length} · ${(g.time - s.t0).toFixed(1)} s` };
    },
  },

  // Aguantar `time` s con oleadas en marcha; paga `perMinute` créditos por cada minuto cumplido. { time, perMinute }
  surviveTime: {
    start(s) { s.left = s.def.time; s.paid = 0; },
    update(s, m, g, dt) {
      s.left -= dt;
      const mins = Math.floor((s.def.time - s.left) / 60);
      while (s.paid < mins) { s.paid++; g.credits += s.def.perMinute || 0; g.toast(`Minuto ${s.paid} superado (+${s.def.perMinute || 0} cr)`, '#9fffb0'); }
    },
    done(s) { return s.left <= 0; },
    objective(s) { return { text: 'Sobrevive', x: null, y: null, timer: Math.max(0, s.left), info: `+${s.def.perMinute || 0} cr por minuto` }; },
  },

  // ---------- Acto III-IV ----------
  // Terminal que se activa escaneando (F) a menos de `r` px. { poi | x, y, r = 350, text }
  scanTerminal: {
    start(s, m, g) {
      s.p = m.pos(s.def); s.on = false;
      const q = s.def.poi && g.map.poi(s.def.poi);
      if (q) g.discoverPoi(q);
    },
    update(s, m, g) {
      const sc = g.scanner;
      if (s.on || !sc.active || sc.pulseR > 400) return;
      if (G.vec.dist(sc.x, sc.y, s.p.x, s.p.y) < (s.def.r || 350)) {
        s.on = true;
        g.particles.emit(s.p.x, s.p.y, 0, 0, 0.8, 140, '#6fe6ff', 'ring', 0);
        g.toast('Terminal activado', '#6fe6ff');
      }
    },
    done(s) { return s.on; },
    objective(s) { return { text: 'Escanea (F) cerca del terminal', x: s.p.x, y: s.p.y, zone: s.def.r || 350 }; },
  },

  // Entregar objetos en un colector (misión 10). Los lleva del inventario a game.delivered. { item, count, poi | x, y, r = 240 }
  // Varios pasos pueden contar lo mismo (el principal y el secundario): lo entregado se cuenta una sola vez.
  deliver: {
    start(s, m) { s.p = m.pos(s.def); },
    update(s, m, g) {
      if (!g.player.alive || G.vec.dist(g.player.x, g.player.y, s.p.x, s.p.y) > (s.def.r || 240)) return;
      const n = g.inventory[s.def.item] || 0;
      if (n > 0) {
        g.inventory[s.def.item] = 0;
        g.delivered[s.def.item] = (g.delivered[s.def.item] || 0) + n;
        g.toast(`+${n} ${G.data.itemNames[s.def.item] || s.def.item} entregados`, '#9fffb0');
      }
    },
    done(s, m, g) { return (g.delivered[s.def.item] || 0) >= s.def.count; },
    objective(s, m, g) {
      const have = g.delivered[s.def.item] || 0, carry = g.inventory[s.def.item] || 0;
      return { text: s.def.text || 'Entrega ' + (G.data.itemNames[s.def.item] || s.def.item), x: s.p.x, y: s.p.y, zone: s.def.r || 240,
        info: `${Math.min(have, s.def.count)}/${s.def.count} · llevas ${carry}` };
    },
  },

  // Asil: { mode: 'normal' | 'always' | 'locked', unlock = false, summon = false, dismiss = false }
  asilMode: {
    start(s, m, g) {
      const A = g.asil;
      A.mode = s.def.mode || 'normal';
      if (s.def.unlock) A.unlocked = true;
      if (s.def.dismiss) A.dismiss(g);
      if (s.def.summon) A.summon(g, true);
    },
  },

  // Espera a que el jugador invoque a Asil con C (tutorial de D3).
  asilCall: {
    start(s, m, g) { g.asil.unlocked = true; },
    done(s, m, g) { return g.asil.present; },
    objective() { return { text: 'Pulsa ' + G.Keys.label(G.Keys.code('asil')) + ' para invocar a Asil', x: null, y: null }; },
  },

  // Garantiza que haya un jefe con esa etiqueta (si se reintenta desde un punto de control, no hay enemigos guardados).
  // { enemy, tag, at | poi, startHp = 1, fleet = 0 (escuadrón humano), dark, name }
  ensureBoss: {
    start(s, m, g) {
      const d = s.def;
      if (d.dark !== undefined) g.dark = d.dark;
      if (!g.enemies.some((e) => e.alive && e.tag === d.tag)) {
        const p = m.pos(d.at || { poi: d.poi });
        const e = g.spawnEnemy(d.enemy, p.x, p.y);
        e.tag = d.tag; e.face(g.player.x, g.player.y);
        if (d.startHp !== undefined && d.startHp < 1) for (const r of e.bs.parts) if (r.cfg.role === 'core') r.unit.hp = r.unit.maxHp * d.startHp;
      }
      if (d.fleet && !g.allies.some((a) => a.kind === 'wing')) {
        for (let i = 0; i < d.fleet; i++) g.addAlly({ id: 'ala' + i, kind: 'wing', label: 'Escuadrón ' + (i + 1), x: g.player.x - 250 - i * 60, y: g.player.y + 200 - i * 120, angle: 0 });
      }
      g.bossBar = { tag: d.tag, name: d.name || 'Jefe' };
    },
  },

  // ---------- Tiempo ----------
  // Cuenta atrás visible. { time, fail: false, failText }  Con fail: true la misión fracasa al llegar a 0.
  timer: {
    start(s) { s.left = s.def.time; },
    update(s, m, g, dt) { s.left -= dt; },
    done(s) { return !s.def.fail && s.left <= 0; },
    failed(s) { return s.def.fail && s.left <= 0 ? s.def.failText || 'Se acabó el tiempo' : null; },
    objective(s) { return { text: 'Tiempo', x: null, y: null, timer: Math.max(0, s.left) }; },
  },

  // Pausa sin cambiar el objetivo. { time }
  wait: {
    done(s) { return s.t >= s.def.time; },
  },

  // Sin final: solo muestra un texto (exploración libre del simulador).
  freeRoam: {
    done() { return false; },
    objective(s) { return { text: s.def.text || 'Exploración libre', x: null, y: null }; },
  },

  // ---------- Compuestos ----------
  // any: termina cuando termina cualquiera de `of`. all: cuando terminan todos. Fracasan si fracasa cualquiera.
  any: {
    start(s, m) { s.kids = s.def.of.map((d) => m.make(d)); for (const k of s.kids) m.startInst(k); },
    update(s, m, g, dt) { for (const k of s.kids) if (!k.over) { G.MissionSteps.tick(k, m, g, dt); if (G.MissionSteps.isDone(k, m, g)) k.over = true; } },
    done(s) { return s.kids.some((k) => k.over); },
    failed(s, m, g) { for (const k of s.kids) { const f = G.MissionSteps.isFailed(k, m, g); if (f) return f; } return null; },
    objective(s, m, g) { return G.MissionSteps.mergeObjectives(s, m, g, ' · o · '); },
  },
  all: {
    start(s, m) { G.MissionSteps.any.start(s, m); },
    update(s, m, g, dt) { G.MissionSteps.any.update(s, m, g, dt); },
    done(s) { return s.kids.every((k) => k.over); },
    failed(s, m, g) { return G.MissionSteps.any.failed(s, m, g); },
    objective(s, m, g) { return G.MissionSteps.mergeObjectives(s, m, g, ' · y · '); },
  },
  mergeObjectives(s, m, g, sep) {
    const os = s.kids.filter((k) => !k.over).map((k) => G.MissionSteps.objectiveOf(k, m, g)).filter(Boolean);
    const withPos = os.find((o) => o.x != null), timed = os.find((o) => o.timer != null);
    return {
      text: os.map((o) => o.text).join(sep),
      x: withPos ? withPos.x : null, y: withPos ? withPos.y : null, zone: withPos ? withPos.zone : null,
      info: os.map((o) => o.info).filter(Boolean).join(' · '),
      timer: timed ? timed.timer : null,
    };
  },

  // ---------- Acciones instantáneas ----------
  // Enciende o apaga el radar. { on = true }
  enableRadar: { start(s, m, g) { g.setRadar(s.def.on !== false); } },

  // Contactos de radar lejanos (solo puntos en el minimapa): la horda que se acerca. { count, min, max, speed }
  blips: { start(s, m, g) { g.addRadarBlips(s.def.count || 200, s.def.min || 1400, s.def.max || 5000, s.def.speed || 30); } },

  // Descubre un POI en el mapa. { poi }
  discover: { start(s, m, g) { const q = g.map.poi(s.def.poi); if (q) g.discoverPoi(q); } },

  // Aviso breve. { msg, color }
  toast: { start(s, m, g) { g.toast(s.def.msg, s.def.color); } },

  // Guion a medida. { fn(game, mission) }
  call: { start(s, m, g) { s.def.fn(g, m); } },

  // Termina la misión: { result: 'victory' } o { result: 'defeat', failText }
  end: { start(s, m) { if (s.def.result === 'defeat') m.fail(s.def.failText || 'Misión fallida'); else m.win(); } },
};
