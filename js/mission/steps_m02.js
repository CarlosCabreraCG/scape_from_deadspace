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
    // al terminar la línea `espinaAt`, las primeras `espinas`. Termina al destruir al último hostil;
    // deja en m.vars.restos dónde cayó la última Espina (para marcar el escaneo). { dialogue, strainAt, strains, espinaAt, espinas, poi }
    introFight: {
      start(s, m, g) {
        s.until = m.say(s.def.dialogue);
        s.base = s.until - m.def.dialogues[s.def.dialogue].length;
        s.a = s.b = false;
      },
      update(s, m, g) {
        const fin = g.dialogue.finished - s.base, d = s.def;
        for (const e of s.esp || []) if (e.alive || !m.vars.restos) m.vars.restos = { x: e.x, y: e.y };
        if (!s.a && fin >= d.strainAt - 1) { s.a = true; g.strains.ambush(d.strains, 800, 1300, 'intro', 0.35); }
        if (!s.b && fin >= d.espinaAt) { s.b = true; s.esp = ring(g, 'espina', d.espinas, 900, 1300, 'intro'); g.toast('¡Hostiles extraños!', '#ff9a3c'); }
      },
      done(s, m, g) { return s.b && alive(g, 'intro') === 0; },
      objective(s, m, g) {
        const h = s.def.poi ? g.map.poi(s.def.poi) : null;
        return s.b ? { text: 'Destruye a los hostiles', x: null, y: null, info: `quedan ${alive(g, 'intro')}` }
          : { text: 'Dirígete al primer punto de búsqueda', x: h ? h.x : null, y: h ? h.y : null };
      },
    },

    // Envío de paquete: como `channel` (permanecer `time` s en la zona). Dentro del círculo el contador NUNCA se detiene, ni con hostiles
    // ni con diálogos. Termina al llegar a `time` y acabar todos los `events`. { poi, r, time, tag, events, flow }
    //  · events [{ at, say }]: diálogos EN ORDEN; cada uno suena al llegar a la fracción `at` (0–1) y acabar el anterior.
    //  · flow { talk, quiet }: hostiles que van llegando mientras corre el contador: `talk` con un diálogo en marcha (pocos), `quiet` sin él.
    //    Cada uno: { every: [s, s], strains: [min, max], espina: probabilidad, max: vivos a la vez }
    channelFight: {
      start(s, m, g) {
        G.MissionSteps.channel.start(s, m, g);
        s.tag = s.def.tag || 'envio'; s.ev = 0; s.until = 0; s.playing = false;
        s.mode = null; s.next = 0;
      },
      update(s, m, g, dt) {
        const d = s.def, evs = d.events || [];
        G.MissionSteps.channel.update(s, m, g, dt);
        s.progress = Math.min(d.time, s.progress);
        const full = s.progress >= d.time;
        if (s.playing && g.dialogue.finished >= s.until) { s.playing = false; s.ev++; }
        const ev = evs[s.ev];
        if (ev && !s.playing && (s.inside || full) && s.progress >= (ev.at || 0) * d.time) { s.until = m.say(ev.say); s.playing = true; }
        if (d.flow && s.inside && !full) G.MissionSteps.channelFight.flow(s, g, dt);
      },
      flow(s, g, dt) {
        const U = G.util, mode = g.dialogue.active ? 'talk' : 'quiet', F = s.def.flow[mode];
        if (mode !== s.mode) {
          s.mode = mode;
          s.next = mode === 'quiet' ? 1 : U.rand(...F.every) * 0.5;
          if (mode === 'quiet') g.toast('¡Hostiles aproximándose!', '#ff9a3c');
        }
        s.next -= dt;
        if (s.next > 0) return;
        s.next = U.rand(...F.every);
        const room = F.max - alive(g, s.tag);
        if (room <= 0) return;
        g.strains.ambush(Math.min(room, U.randInt(...F.strains)), 800, 1400, s.tag, 0.35, true);
        if (Math.random() < (F.espina || 0) && alive(g, s.tag) < F.max) ring(g, 'espina', 1, 900, 1400, s.tag);
      },
      done(s) { return s.ev >= (s.def.events || []).length && s.progress >= s.def.time; },
      objective(s, m, g) {
        if (s.progress >= s.def.time) return { text: 'Paquete de coordenadas enviado', x: null, y: null };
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
