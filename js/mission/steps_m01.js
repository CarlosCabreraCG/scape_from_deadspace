// Pasos de misión añadidos para el nivel 1 (se registran en G.MissionSteps; ver el encabezado de mission.js).
Object.assign(G.MissionSteps, {
  // Bloquea o habilita los cañones. { on = true }
  lockWeapons: {
    start(s, m, g) {
      const on = s.def.on !== false;
      g.player.weaponsLocked = on;
      if (!on) g.toast('Cañones habilitados', '#ffe38f');
    },
  },

  // Llegar a una fila del mapa (y de mundo creciente hacia abajo). { y, label }
  reachY: {
    done(s, m, g) { return g.player.y >= s.def.y; },
    objective(s, m, g) { return { text: s.def.label || 'Llega a la meta', x: g.player.x, y: s.def.y }; },
  },

  // Esperar a que el jugador use el escáner (F) al menos una vez desde que empieza el paso.
  // hideBlackBox: al escanear deja de mostrarse la línea "Recogiendo caja negra" del objetivo.
  // at: nombre de una posición guardada en m.vars ({ x, y }); la marca con flecha y un círculo amarillo de radio `zone`.
  // Con `say` el diálogo suena SIN bloquear: escanear mientras suena ya cumple el paso.
  scanPulse: {
    start(s, m, g) { s.n0 = m.vars.scanFrom !== undefined ? m.vars.scanFrom : g.scanner.count; delete m.vars.scanFrom; },
    update(s, m, g) { if (s.def.hideBlackBox && g.scanner.count > s.n0) m.vars.bbHide = true; },
    done(s, m, g) { return g.scanner.count > s.n0; },
    objective(s, m) {
      const p = s.def.at && m.vars[s.def.at];
      return { text: 'Escanea toda el área (F)', x: p ? p.x : null, y: p ? p.y : null, zone: p ? s.def.zone || 200 : undefined };
    },
  },

  // Strains perseguidores que aparecen cerca del jugador (tras el escaneo del nivel 1). { count, min, max }
  ambush: { start(s, m, g) { g.strains.ambush(s.def.count || 8, s.def.min || 900, s.def.max || 1500); } },

  // Activa el director de Strains (individuales, hordas y dispersos). { cfg: {...} } (ver strains.js)
  strainField: { start(s, m, g) { g.strains.enable(s.def.cfg); } },

  // Motor experimental: la nave sale propulsada sin control (animación). { angle }
  propulsion: { start(s, m, g) { g.startPropulsion(s.def.angle); } },

  // Secundaria: permanecer en el círculo del POI `time` s en total (el progreso se conserva al salir y al volver).
  // El resto de la misión lee m.vars.bb. { poi, r, time, item }
  blackBox: {
    start(s, m) { s.bb = m.vars.bb = m.vars.bb || { p: 0, T: s.def.time }; },
    update(s, m, g, dt) {
      const poi = g.map.poi(s.def.poi);
      if (!m.vars.bbOn) return;   // el contador solo corre una vez empieza la extracción (tras el diálogo de los restos)
      s.inside = !!(poi && poi.discovered && g.player.alive && G.vec.dist(g.player.x, g.player.y, poi.x, poi.y) < s.def.r);
      if (s.inside && s.bb.p < s.bb.T) {
        s.bb.p = Math.min(s.bb.T, s.bb.p + dt);
        if (s.bb.p >= s.bb.T) g.inventory[s.def.item || 'cajaNegra'] = 1;
      }
    },
    done(s) { return s.bb.p >= s.bb.T; },
    // Mientras la caja no se haya recogido (ni se haya hecho el escaneo general), el objetivo principal incluye esta línea.
    overlay(s, m, g, o) {
      if (!m.vars.bbOn || m.vars.bbHide || s.bb.p >= s.bb.T || (o && o.bb)) return o;
      const poi = g.map.poi(s.def.poi), pct = Math.floor(100 * Math.min(1, s.bb.p / s.bb.T));
      const out = Object.assign({ x: null, y: null }, o || {});
      out.text = (o && o.text ? o.text + ' · ' : '') + 'Recogiendo caja negra';
      out.info = [o && o.info, `${pct} %` + (s.inside ? '' : ' · ¡vuelve a la zona!')].filter(Boolean).join(' · ');
      out.zones = (out.zones || []).concat([{ x: poi.x, y: poi.y, r: s.def.r }]);
      if (out.x == null) { out.x = poi.x; out.y = poi.y; }
      return out;
    },
  },

  // Deja `count` "restos del contacto" (esquirlas) donde murió el primer Strain: solo los muestra el escáner. { count, id }
  shardsAtDeath: {
    start(s, m, g) {
      const at = m.vars.eliteDeath || { x: g.player.x, y: g.player.y }, n = s.def.count || 2;
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + 0.7;
        g.map.pois.push({ id: (s.def.id || 'resto') + (i + 1), kind: 'shard', label: 'Restos del contacto', x: at.x + Math.cos(a) * 70, y: at.y + Math.sin(a) * 70,
          hidden: true, scanOnly: true, glow: true, discovered: false, t: 0, glowT: 0 });
      }
    },
  },

  // Principal: en los restos de ALDE aguanta el contador de la caja negra (empieza al acabar el diálogo de los restos). A los `spawnAt` s
  // aparece QUIETO ("firma desconocida"); desde la línea `moveAtLine` del diálogo avanza y
  // llega a `showDist` px del jugador justo al terminar la línea `arriveAtLine`; los cañones se habilitan en `unlockAtLine`.
  // El diálogo se reproduce UNA vez (campo `contactSay`, no `say`). Termina al destruirlo.
  // { poi, r, spawnAt, after, contactSay, dist, showDist, moveAtLine, arriveAtLine, unlockAtLine, hpMult, osc }
  blackBoxEvent: {
    start(s, m, g) {
      const d = s.def;
      s.bb = m.vars.bb = m.vars.bb || { p: 0, T: 40 };
      s.poi = g.map.poi(d.poi);
      s.spawned = false; s.dead = false; s.tS = 0; s.e = null;
      g.player.weaponsLocked = true;   // los cañones se habilitan durante el contacto
      // Duración estimada del diálogo hasta que el Strain debe estar a la vista; el contador de aparición sale de ahí.
      // El contador empieza ahora y dura hasta DESPUÉS del impulso del perseguidor: aparición + diálogo hasta que llega + `after` s.
      const lines = (m.def.dialogues[d.contactSay] || []).slice(0, d.arriveAtLine);
      const est = lines.reduce((t, l) => t + G.Dialogue.duration(l[1], l[2]), 0);
      s.spawnAt = d.spawnAt;
      s.bb.T = d.spawnAt + est + d.after;
      m.vars.bbOn = true;
    },
    update(s, m, g, dt) {
      const p = g.player, poi = s.poi, d = s.def, dlg = g.dialogue;
      s.inside = !!(poi && p.alive && G.vec.dist(p.x, p.y, poi.x, poi.y) < d.r);
      if (!s.spawned && s.bb.p >= s.spawnAt) {
        let x = p.x, y = p.y;
        for (let k = 0; k < 24; k++) {
          const a = Math.random() * Math.PI * 2;
          x = p.x + Math.cos(a) * d.dist; y = p.y + Math.sin(a) * d.dist;
          if (g.map.inPlayable(x, y) && g.map.isFree(x, y, 80)) break;
        }
        const e = g.spawnEnemy('strain', x, y);
        e.tag = 'elite';
        e.maxHp *= d.hpMult; e.hp = e.maxHp;
        e.noSuicide = true;   // no se deshace al chocar: hay que destruirlo
        e.radius = 13;
        e.osc = Object.assign({}, e.osc, d.osc);
        e.mode = 1; e.modeT = 3; e.rushLeft = 2;   // empieza persiguiendo, despacio
        e.hold = true;        // totalmente quieto hasta que toque moverse
        e.face(p.x, p.y);
        g.bossBar = { tag: 'elite', name: 'Contacto desconocido' };
        s.until = m.say(d.contactSay);
        s.base = s.until - m.def.dialogues[d.contactSay].length;
        s.e = e;
        s.spawned = true;
      }
      if (!s.spawned) return;
      s.tS += dt;
      const e = s.e, fin = dlg.finished - s.base;   // líneas del bloque ya terminadas
      if (e && e.alive && e.hold) {
        e.scanT = Math.max(e.scanT, 1);             // aparece en el minimapa como firma desconocida
        // Contacto físico en mitad del diálogo: se corta, suena "¡El objeto me atacó!" y se salta hasta "Habilitando cañones".
        if (!s.hit && d.hitSay && G.vec.dist(e.x, e.y, p.x, p.y) < e.radius + (p.radius || 14) + 6) {
          s.hit = true;
          dlg.skipTo(s.until);
          s.until = m.say(d.hitSay);
          s.base = s.until - m.def.dialogues[d.hitSay].length;
          s.unlockAt = d.hitUnlockAtLine || 2;
          e.hold = false; e.speed = e.osc.chaseSpeed; e.face(p.x, p.y);
          g.toast('¡Impacto!', '#ff8a6a');
        } else if (fin >= d.arriveAtLine || s.tS > 60) { e.hold = false; e.speed = e.osc.chaseSpeed; e.face(p.x, p.y); }
        else if (fin >= d.moveAtLine - 1) {         // empieza a moverse al comenzar la línea moveAtLine
          const dist = G.vec.dist(e.x, e.y, p.x, p.y);
          // Se decide una vez, tras el aviso de colisión: si el jugador dejó la zona y se acercó, el objeto se arrastra hacia él muy
          // despacio (velocidad según la distancia de ese momento: tocaría al jugador quieto a ~60 % del resto del diálogo).
          if (!s.approach) s.approach = (!s.inside && dist < (d.approachDist || 1500)) ? 'slow' : 'rush';
          let v;
          if (s.approach === 'slow') {
            if (s.vSlow === undefined) s.vSlow = Math.min(d.slowMax || 240, dist / Math.max(1, dlg.timeUntil(s.until)) * 1.6);
            v = s.vSlow;
          } else {
            const tRem = Math.max(0.25, dlg.timeUntil(s.base + d.arriveAtLine));
            v = Math.min(1100, Math.max(0, (dist - d.showDist) / tRem));
          }
          const a = Math.atan2(p.y - e.y, p.x - e.x);
          e.prevX = e.x; e.prevY = e.y;
          e.x += Math.cos(a) * v * dt; e.y += Math.sin(a) * v * dt;
          e.heading = e.angle = a; e.speed = v;
        }
      }
      if (p.weaponsLocked && (fin >= (s.unlockAt || d.unlockAtLine) - 1 || s.tS > 45)) { p.weaponsLocked = false; g.toast('Cañones habilitados', '#ffe38f'); }
      s.near = null;
      for (const q of g.enemies) if (q.alive && q.tag === 'elite') s.near = q;
      if (!s.near && s.tS > 0.5) {
        s.dead = true; g.bossBar = null; p.weaponsLocked = false;
        if (s.e) m.vars.eliteDeath = { x: s.e.x, y: s.e.y };
      }
    },
    done(s) { return s.dead; },
    objective(s, m, g) {
      if (!s.spawned) {
        const pct = Math.floor(100 * Math.min(1, s.bb.p / s.bb.T));
        return { text: 'Recupera la caja negra: permanece en la zona', x: s.poi.x, y: s.poi.y, zone: s.def.r, bb: true, info: s.inside ? `${pct} %` : `${pct} % · ¡vuelve a la zona!` };
      }
      // La línea "Recogiendo caja negra" se añade sola (overlay de la secundaria) y sigue hasta recogerla o hasta el escaneo general.
      return { text: 'Esquiva y destruye el contacto', x: s.near ? s.near.x : null, y: s.near ? s.near.y : null };
    },
  },
});
