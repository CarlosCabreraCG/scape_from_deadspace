// Pasos de misión del nivel 3 "Escolta del Obregon" (se registran en G.MissionSteps; ver el encabezado de mission.js).
(function () {
  Object.assign(G.MissionSteps, {
    // Recoger una cápsula con el transporte: gira sobre su eje `time` s bajo oleadas; al acabar suena `done` y se retira solo, con
    // el motor de pulsos (el jugador se queda). { ally: {..., poi}, pod: { id, label }, time, waveSet, allyFrac, done, failText }
    recoverPod: {
      start(s, m, g) {
        const A = s.def.ally;
        const a = s.ally = g.ally(A.id) || g.addAlly(Object.assign({}, A, m.pos(A)));
        a.path = null; a.vx = a.vy = 0; a.spin = 1.2;
        s.pod = g.addAlly(Object.assign({ kind: 'pod' }, s.def.pod, { x: a.x + 160, y: a.y + 90 }));
        s.pod.immune = true;
        s.ph = 'load'; s.left = s.def.time; s.until = 0;
        g.startWaves(s.def.waveSet, { ally: a, frac: s.def.allyFrac !== undefined ? s.def.allyFrac : 0.5 });
      },
      update(s, m, g, dt) {
        const a = s.ally;
        if (!a.alive) return;
        if (s.ph === 'load') {
          s.left -= dt;
          const k = Math.min(1, dt / Math.max(dt, s.left));   // la cápsula llega al casco justo al terminar
          s.pod.x += (a.x - s.pod.x) * k; s.pod.y += (a.y - s.pod.y) * k;
          if (s.left <= 0) {
            g.stopWaves();
            s.pod.leave(g);
            a.spin = 0; a.immune = true;
            s.until = m.say(s.def.done);
            s.ph = 'talk';
          }
        } else if (s.ph === 'talk') {
          a.angle = G.util.turnTowards(a.angle, Math.PI / 2, 2 * dt);
          if (g.dialogue.finished >= s.until) {
            for (let y = a.y; y < a.y + 5000; y += 200) g.map.clearAsteroids(a.x, y, a.radius + 60);
            a.path = [{ x: a.x, y: a.y + 20000 }]; a.pathI = 0; a.speed = 1100; a.leash = 1e9;
            a.ignited = a.burst = true;
            g.particles.emit(a.x, a.y, 0, 0, 0.6, 110, '#ffffff', 'ring', 0); g.camera.shake(0.5);
            s.ph = 'pulse'; s.left = 4.5;
          }
        } else if (s.ph === 'pulse') {
          s.left -= dt;
          G.MissionSteps.escortRoute.trail(g);
          if (s.left <= 0) { a.leave(g, `${a.label} se retira`); s.ph = 'done'; }
        }
      },
      done(s) { return s.ph === 'done'; },
      failed(s) { return !s.ally.alive && !s.ally.docked ? s.def.failText || `${s.ally.label} destruido` : null; },
      objective(s) {
        const a = s.ally, hp = Math.ceil(100 * a.hp / a.maxHp);
        if (s.ph === 'load') return { text: 'Protege al Obregon mientras recoge la cápsula', x: a.x, y: a.y, timer: Math.max(0, s.left), info: `casco ${hp} %` };
        return { text: 'El Obregon se retira', x: null, y: null };
      },
    },

    // Escolta por etapas: el aliado recorre una ruta de paradas (estaciones). En cada etapa avanza solo con el jugador cerca (`leash`) y
    // atacan oleadas (`waveSet`). Al llegar a una parada las oleadas se detienen; cuando NO hay hostiles cerca y el jugador está junto al
    // aliado suena `say` (nadie lee en combate) y comienza el abordaje (`hold` s con el jugador cerca); después sigue la siguiente etapa.
    // La última etapa (`final: true`) termina con el aliado a salvo (sale de escena). Se puede partir una ruta en varios pasos (un punto de
    // control por tramo): el aliado sigue vivo entre pasos y, si se reintenta, se crea en el POI de `ally.poi` (la parada anterior).
    // { ally: { id, kind, label, hp, poi }, speed, leash, allyFrac, near = 900,
    //   legs: [{ to: poi, waveSet, say, hold, boardText, final }], failText }
    escortRoute: {
      start(s, m, g) {
        const A = s.def.ally;
        s.ally = g.ally(A.id) || g.addAlly(Object.assign({}, A, m.pos(A)));
        // Acompañantes (cazas de escolta): se reponen si faltan, junto al aliado. { id, kind, label, color, hp, orbit }
        for (const c of s.def.escorts || []) {
          if (g.ally(c.id) || (m.vars.fallen || {})[c.id]) continue;   // los caídos no regresan
          g.addAlly(Object.assign({ guard: A.id }, c, { x: s.ally.x + Math.cos(c.orbit || 0) * 200, y: s.ally.y + Math.sin(c.orbit || 0) * 200 }));
        }
        s.i = 0; s.ph = 'go'; s.left = 0; s.until = 0; s.waiting = false;
        // Los aliados no esquivan asteroides: se despeja un corredor a lo largo de TODA la ruta.
        let from = { x: s.ally.x, y: s.ally.y };
        for (const leg of s.def.legs) {
          if (leg.curve) continue;
          const to = m.pos({ poi: leg.to }), len = G.vec.dist(from.x, from.y, to.x, to.y), n = Math.ceil(len / 80);
          for (let k = 0; k <= n; k++) g.map.clearAsteroids(from.x + (to.x - from.x) * k / n, from.y + (to.y - from.y) * k / n, s.ally.radius + 50);
          from = to;
        }
        G.MissionSteps.escortRoute.begin(s, m, g);
      },
      begin(s, m, g) {
        const leg = s.def.legs[s.i];
        const T = G.MissionSteps.escortRoute;
        s.ally.path = leg.curve ? T.curvePath(s, g, leg.curve) : [m.pos({ poi: leg.to })]; s.ally.pathI = 0;
        s.pulseI = leg.curve ? s.pulseI : s.ally.path.length; s.pulse = false;
        s.ally.speed = s.def.speed || 110; s.ally.leash = s.def.leash || 800;
        s.ph = 'go';
        s.legLen = T.remain(s) || 1;
        if (leg.startSay) m.say(leg.startSay);
        s.evs = (leg.events || []).map((E) => ({ E, st: 0, foes: [] }));
        if (leg.waveSet) g.startWaves(leg.waveSet, { ally: s.ally, frac: s.def.allyFrac !== undefined ? s.def.allyFrac : 0.4 });
      },
      // Ruta en curva (`leg.curve`): desde el rumbo actual (el de la parada anterior `from` hasta el aliado) gira por el lado corto hasta
      // `heading` (grados; 90 = hacia abajo) con radio `radius`, sigue recto `slow` px y, al llegar ahí (s.pulseI), enciende el motor de pulsos
      // (`pulseSpeed` durante `pulseTime` s por un tramo recto `tail`) y sale de escena.
      curvePath(s, g, C) {
        const a = s.ally, from = g.map.poi(C.from), R = C.radius || 800;
        let h = Math.atan2(a.y - from.y, a.x - from.x);
        const target = (C.heading !== undefined ? C.heading : 90) * Math.PI / 180;
        const d = ((target - h + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;   // giro corto con signo
        const n = Math.max(2, Math.ceil(Math.abs(d) / (12 * Math.PI / 180))), dh = d / n, seg = R * Math.abs(dh);
        const pts = []; let x = a.x, y = a.y;
        const push = () => { y = Math.min(y, g.map.h - 150); pts.push({ x, y }); g.map.clearAsteroids(x, y, a.radius + 60); };
        for (let k = 0; k < n; k++) { h += dh; x += Math.cos(h) * seg; y += Math.sin(h) * seg; push(); }
        const ux = Math.cos(h), uy = Math.sin(h);
        for (let k = 0; k < Math.ceil((C.slow || 900) / 200); k++) { x += ux * 200; y += uy * 200; push(); }
        s.pulseI = pts.length;
        for (let k = 0; k < Math.ceil((C.tail || 4500) / 300); k++) { x += ux * 300; y += uy * 300; push(); }
        return pts;
      },
      // Secuencia de salida (`leg.launch = { ready, ack, engine, pilot }`): el aliado avisa y, en cadena, cada superviviente confirma y enciende
      // su motor; el jugador es el último. Desde el aviso los aliados son inmunes; el jugador lo es cuando enciende el suyo (animación
      // de propulsión, como en la misión 1). Luego todos se van a pulsos `pulseTime` s y la misión termina en éxito.
      launch(s, m, g, leg) {
        const a = s.ally, L = leg.launch, C = leg.curve, T = G.MissionSteps.escortRoute;
        s.ph = 'launch'; s.seq = [];
        for (const al of g.allies) if (al === a || al.kind === 'escort') al.immune = true;
        const add = (lines, fn) => { const u = g.dialogue.play(lines); s.seq.push({ at: u - 1, fn: fn || (() => {}) }); };   // fn al empezar la última línea
        add([['obregon', L.ready, 1.2]], () => T.ignite(g, a, C.preSpeed || 260, true));
        for (const c of s.def.escorts || []) {
          if (!g.ally(c.id)) continue;
          add([[c.id, L.ack, 0.9]]);
          add([[c.id, L.engine, 0.9]], () => { const al = g.ally(c.id); if (al) T.ignite(g, al, 0, false); });
        }
        add([['piloto', L.pilot, 1.4]], () => {
          for (const al of g.allies) if (al === a || al.kind === 'escort') { al.burst = true; al.ignited = true; }
          a.speed = C.pulseSpeed || 1100; a.leash = 1e9;
          if (g.player.alive) { g.startPropulsion(Math.PI / 2); g.player.safe = true; }
          g.particles.emit(a.x, a.y, 0, 0, 0.6, 110, '#ffffff', 'ring', 0); g.camera.shake(0.5);
          s.ph = 'pulse'; s.left = C.pulseTime || 4.5;
        });
      },
      ignite(g, al, speed, keepLeash) {
        al.ignited = true;
        if (speed) { al.speed = speed; al.leash = 1e9; }
        g.particles.emit(al.x, al.y, 0, 0, 0.6, 70, '#9fd8ff', 'ring', 0); g.camera.shake(0.2);
      },
      trail(g) {
        for (const al of g.allies) if (al.ignited && al.alive) {
          const ang = al.angle, sp = al.burst ? 360 : 160;
          g.particles.emit(al.x - Math.cos(ang) * al.radius, al.y - Math.sin(ang) * al.radius, -Math.cos(ang) * sp, -Math.sin(ang) * sp, 0.5, al.burst ? 7 : 4, '#9fd8ff', 'dot', 0);
        }
      },
      // Distancia que falta hasta el punto de pulsos (o hasta la parada en las rutas rectas).
      remain(s) {
        const a = s.ally, p = a.path;
        if (a.pathI >= s.pulseI) return 0;
        let r = G.vec.dist(a.x, a.y, p[a.pathI].x, p[a.pathI].y);
        for (let k = a.pathI; k < s.pulseI - 1; k++) r += G.vec.dist(p[k].x, p[k].y, p[k + 1].x, p[k + 1].y);
        return r;
      },
      // Sin hostiles (ni de las oleadas ni sueltos) a menos de 2200 px del jugador.
      calm(g) { return !g.enemies.some((e) => e.alive && !e.rock && !e.holo && g.distTo(e) < 2200); },
      // Ataques dirigidos de un tramo (`leg.events`): al pasar la fracción `at` del recorrido, grupos de hostiles se lanzan contra
      // acompañantes concretos (que pueden salvarse o morir según lo que haga el jugador). Cuando todos esos hostiles caen suena `endSay`.
      // events: [{ at, say, endSay, hits: [{ target, type, n }] }]
      event(s, m, g, leg) {
        const a = s.ally;
        const prog = 1 - G.MissionSteps.escortRoute.remain(s) / s.legLen;
        for (const ev of s.evs) {
          const E = ev.E;
          if (ev.st === 0) {
            if (prog < E.at || g.dialogue.finished < (s.evUntil || 0)) continue;
            for (const h of E.hits) {
              const tgt = g.ally(h.target);
              if (!tgt) continue;
              for (let i = 0; i < h.n; i++) {
                const ang = (i / h.n) * Math.PI * 2 + Math.random() * 0.4, e = g.spawnEnemy(h.type || 'strain', tgt.x + Math.cos(ang) * 950, tgt.y + Math.sin(ang) * 950);
                e.face(tgt.x, tgt.y); e.target = tgt; ev.foes.push(e);
              }
              g.toast(`¡${tgt.label} bajo ataque!`, '#ff8a6a');
            }
            ev.st = ev.foes.length ? 1 : 2;
            if (E.say && ev.foes.length) s.evUntil = m.say(E.say);
          } else if (ev.st === 1 && !ev.foes.some((e) => e.alive)) {
            ev.st = 2;
            if (E.endSay) s.evUntil = m.say(E.endSay);
          }
        }
      },
      update(s, m, g, dt) {
        const a = s.ally, d = s.def, leg = d.legs[s.i], T = G.MissionSteps.escortRoute;
        if (!a.alive || !leg) return;
        for (const c of d.escorts || []) if (!g.ally(c.id)) { m.vars.fallen = m.vars.fallen || {}; m.vars.fallen[c.id] = true; }
        const near = g.player.alive && G.vec.dist(g.player.x, g.player.y, a.x, a.y) < (d.near || 900);
        if (s.ph === 'go') {
          if (s.evs.length) T.event(s, m, g, leg);
          if (leg.curve && leg.launch && a.pathI >= s.pulseI) { T.launch(s, m, g, leg); return; }
          if (leg.curve && a.pathI >= s.pulseI) {   // motor de pulsos
            s.ph = 'pulse'; s.left = leg.curve.pulseTime || 4.5; a.speed = leg.curve.pulseSpeed || 620; a.leash = 1e9;
            if (leg.pulseSay) m.say(leg.pulseSay);
            g.particles.emit(a.x, a.y, 0, 0, 0.6, 90, '#9fd8ff', 'ring', 0); g.camera.shake(0.3);
            return;
          }
          if (a.pathI < a.path.length) return;
          g.stopWaves();   // llegó a la parada: las oleadas paran (los hostiles que queden hay que destruirlos)
          if (leg.arrive) { s.ph = 'finished'; return; }   // el paso termina al llegar (rescate de Rastro Axion II)
          if (leg.final) { a.leave(g, leg.doneText || `${a.label} a salvo`); s.ph = 'done'; }
          else {
            s.ph = 'wait';
            a.hp = Math.min(a.maxHp, a.hp + a.maxHp * (d.stopHeal !== undefined ? d.stopHeal : 0.25));   // la estación repara al transporte
            g.toast(`${a.label}: casco reparado en la estación`, '#9fffb0');
          }
        }
        // Reparación rápida del jugador mientras está junto a la estación (el Obregon acoplado).
        if ((s.ph === 'wait' || s.ph === 'hold') && near && g.player.alive) {
          for (const al of g.allies) if (al.kind === 'escort' && al.alive && al.hp < al.maxHp) al.hp = Math.min(al.maxHp, al.hp + al.maxHp * (d.stopRepair !== undefined ? d.stopRepair : 0.08) * dt);
          const pl = g.player;
          if (pl.hull < pl.hullMax) pl.hull = Math.min(pl.hullMax, pl.hull + pl.hullMax * (d.stopRepair !== undefined ? d.stopRepair : 0.08) * dt);
        }
        if (s.ph === 'launch') {
          while (s.seq.length && g.dialogue.finished >= s.seq[0].at) { const { fn } = s.seq.shift(); if (fn) fn(); }
          T.trail(g);
        }
        if (s.ph === 'pulse') {
          s.left -= dt;
          T.trail(g);
          if (!leg.launch) g.particles.emit(a.x - Math.cos(a.angle) * a.radius, a.y - Math.sin(a.angle) * a.radius, -Math.cos(a.angle) * 200, -Math.sin(a.angle) * 200, 0.5, 5, '#9fd8ff', 'dot', 0);
          if (s.left <= 0) {
            g.stopWaves();
            for (const al of g.allies) if (al.kind === 'escort') al.leave(g);
            a.leave(g, leg.doneText || `${a.label} a salvo`); s.ph = 'done';
          }
        }
        if (s.ph === 'wait') {
          if (near && T.calm(g)) { if (leg.say) s.until = m.say(leg.say); s.left = leg.hold || 12; s.ph = 'hold'; }
        } else if (s.ph === 'hold') {
          if (near) s.left -= dt;
          if (s.left <= 0 && g.dialogue.finished >= s.until) { g.toast(leg.boardDone || `${a.label}: abordaje completado`, '#9fffb0'); s.i++; if (s.i < d.legs.length) T.begin(s, m, g); else s.ph = 'finished'; }
        }
      },
      done(s) { return s.ph === 'finished' || (s.ph === 'done' && s.ally.docked); },
      failed(s) { return !s.ally.alive && !s.ally.docked ? s.def.failText || `${s.ally.label} destruido` : null; },
      objective(s, m, g) {
        const a = s.ally, hp = Math.ceil(100 * a.hp / a.maxHp), leg = s.def.legs[Math.min(s.i, s.def.legs.length - 1)];
        if (s.ph === 'wait' && !G.MissionSteps.escortRoute.calm(g))
          return { text: 'Destruye a los hostiles cercanos antes del abordaje', x: null, y: null, info: `casco ${hp} %` };
        if (s.ph === 'wait' || s.ph === 'hold')
          return { text: leg.boardText || 'Cubre el abordaje: permanece junto al ' + a.label, x: a.x, y: a.y, zone: s.def.near || 900,
            info: s.ph === 'hold' ? `${Math.ceil(Math.max(0, s.left))} s · casco ${hp} %` : `casco ${hp} %` };
        if (s.ph === 'launch') return { text: leg.launchText || 'Preparando la salida: mantente junto al Obregon', x: a.x, y: a.y, info: `casco ${hp} %` };
        if (s.ph === 'pulse') return { text: leg.pulseText || 'Motor de pulsos en marcha', x: a.x, y: a.y, info: `casco ${hp} %` };
        return { text: leg.goText || 'Escolta: ' + a.label, x: a.x, y: a.y, info: `casco ${hp} %${a.waiting ? ' · espera a que te acerques' : ''}` };
      },
    },
  });
})();
