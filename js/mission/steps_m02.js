// Pasos de misión del nivel 2 (se registran en G.MissionSteps; ver el encabezado de mission.js). Se carga después de steps_m01.js.
(function () {
  // `n` enemigos de tipo `type` a entre min y max px del jugador (fuera del mapa jugable o sobre asteroides no valen).
  function ring(g, type, n, min, max, tag) {
    const p = g.player, U = G.util, out = [];
    for (let i = 0; i < n; i++) {
      for (let t = 0; t < 14; t++) {
        const a = Math.random() * Math.PI * 2, d = U.rand(min, max);
        const x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
        if (!g.map.inPlayable(x, y) || !g.map.isFree(x, y, 40)) continue;
        const e = g.spawnEnemy(type, x, y);
        e.tag = tag; e.awake = true; e.face(p.x, p.y);
        out.push(e);
        break;
      }
    }
    return out;
  }
  const alive = (g, tag) => g.enemies.filter((e) => e.alive && e.tag === tag).length;

  Object.assign(G.MissionSteps, {
    // Principio del nivel 2: suena el diálogo `dialogue`; al empezar la línea `strainAt` (1 = primera) llegan `strains` Strains y,
    // al terminar la línea `espinaAt`, las primeras `espinas`. Termina al destruir al último hostil. { dialogue, strainAt, strains, espinaAt, espinas, poi }
    introFight: {
      start(s, m, g) {
        s.until = m.say(s.def.dialogue);
        s.base = s.until - m.def.dialogues[s.def.dialogue].length;
        s.a = s.b = false;
      },
      update(s, m, g) {
        const fin = g.dialogue.finished - s.base, d = s.def;
        if (!s.a && fin >= d.strainAt - 1) { s.a = true; g.strains.ambush(d.strains, 800, 1300, 'intro', 0.35); }
        if (!s.b && fin >= d.espinaAt) { s.b = true; ring(g, 'espina', d.espinas, 900, 1300, 'intro'); g.toast('¡Hostiles extraños!', '#ff9a3c'); }
      },
      done(s, m, g) { return s.b && alive(g, 'intro') === 0; },
      objective(s, m, g) {
        const h = s.def.poi ? g.map.poi(s.def.poi) : null;
        return s.b ? { text: 'Destruye a los hostiles', x: null, y: null, info: `quedan ${alive(g, 'intro')}` }
          : { text: 'Dirígete al primer punto de búsqueda', x: h ? h.x : null, y: h ? h.y : null };
      },
    },

    // Envío de paquete: como `channel` (permanecer `time` s en la zona; el contador sigue mientras suenan los diálogos) pero con una
    // secuencia de `events` [{ at, say, wave, waveAt }] que se cumplen EN ORDEN:
    //  · at: fracción (0–1) del progreso a la que se dispara el evento (solo con el jugador en la zona y sin hostiles cerca si hay `say`).
    //  · say: diálogo que suena entonces (nadie lee en pleno combate).
    //  · wave { strains, espinas, min, max }: oleada que sale al terminar el diálogo y al llegar a `waveAt` (fracción; por defecto, al acabar).
    // Mientras vive la oleada el contador se detiene; tras vencerla hay un descanso en el que el jugador sigue enviando. Hasta cumplir
    // todas las oleadas el contador no pasa del 90 %. Termina al cumplirse todos los eventos y llegar a `time`. { poi, r, time, tag, events }
    channelFight: {
      start(s, m, g) {
        G.MissionSteps.channel.start(s, m, g);
        s.tag = s.def.tag || 'final'; s.ev = 0; s.ph = 0; s.until = 0;
      },
      calm(g) { return !g.enemies.some((e) => e.alive && !e.rock && g.distTo(e) < 2200); },
      update(s, m, g, dt) {
        const d = s.def, evs = d.events || [], T = G.MissionSteps.channelFight;
        s.inside = g.player.alive && G.vec.dist(g.player.x, g.player.y, s.p.x, s.p.y) < (d.r || 250);
        const waveAlive = alive(g, s.tag) > 0;
        const cap = evs.slice(s.ev).some((e) => e.wave) ? d.time * 0.9 : d.time;
        if (s.inside && !waveAlive && s.progress < cap) s.progress = Math.min(cap, s.progress + dt);
        const ev = evs[s.ev];
        if (!ev) return;
        if (s.ph === 0) {
          s.waiting = s.progress >= (ev.at || 0) * d.time && ev.say && !(s.inside && T.calm(g));
          if (s.progress >= (ev.at || 0) * d.time && !s.waiting) { if (ev.say) s.until = m.say(ev.say); s.ph = 1; }
        }
        if (s.ph === 1 && g.dialogue.finished >= s.until && s.progress >= (ev.waveAt || 0) * d.time) {
          if (ev.wave) {
            const w = ev.wave;
            ring(g, 'espina', w.espinas || 0, w.min || 800, w.max || 1400, s.tag);
            g.strains.ambush(w.strains || 0, w.min || 800, w.max || 1400, s.tag, 0.35);
            g.toast('¡Hostiles aproximándose!', '#ff9a3c');
            s.ph = 2;
          } else { s.ev++; s.ph = 0; }
        } else if (s.ph === 2 && !waveAlive) { s.ev++; s.ph = 0; }
      },
      done(s) { return s.ev >= (s.def.events || []).length && s.progress >= s.def.time; },
      objective(s, m, g) {
        const left = alive(g, s.tag);
        const nearest = (any) => {
          let best = null, bd = Infinity;
          for (const e of g.enemies) if (e.alive && !e.rock && (any || e.tag === s.tag)) { const d = g.distTo(e); if (d < bd) { bd = d; best = e; } }
          return best;
        };
        if (left) { const e = nearest(false); return { text: 'Destruye a los hostiles: el envío está interrumpido', x: e ? e.x : null, y: e ? e.y : null, info: `quedan ${left}` }; }
        if (s.waiting) { const e = nearest(true); return { text: 'Destruye a los hostiles cercanos para continuar el envío', x: e ? e.x : s.p.x, y: e ? e.y : s.p.y }; }
        const o = G.MissionSteps.channel.objective(s, m, g);
        o.text = 'Enviando paquete de coordenadas: permanece en la zona';
        return o;
      },
    },

    // Strains escondidos en asteroides cercanos (solo los muestra el escáner; despiertan si les disparas o te acercas). { count, min, max }
    hiddenStrains: { start(s, m, g) { g.strains.hidden(s.def.count || 4, s.def.min || 500, s.def.max || 1600); } },

    // Oleada cercana que hay que vencer. { strains, espinas, min, max, tag }
    wave: {
      start(s, m, g) {
        const d = s.def, tag = d.tag || 'ola';
        ring(g, 'espina', d.espinas || 0, d.min || 800, d.max || 1400, tag);
        g.strains.ambush(d.strains || 0, d.min || 800, d.max || 1400, tag, 0.35);   // 65 % arrancan como precipitadores
        s.seen = true;
      },
      done(s, m, g) { return s.seen && alive(g, s.def.tag || 'ola') === 0; },
      objective(s, m, g) {
        let best = null, bd = Infinity;
        for (const e of g.enemies) if (e.alive && e.tag === (s.def.tag || 'ola')) { const d = g.distTo(e); if (d < bd) { bd = d; best = e; } }
        return { text: 'Vence a la oleada', x: best ? best.x : null, y: best ? best.y : null, info: `quedan ${alive(g, s.def.tag || 'ola')}` };
      },
    },
  });
})();
