// HUD (DISENO.md 7): barras, habilidades, objetivo (con contador, cuenta atrás y secundarios), barra de jefe,
// avisos, flechas de borde, minimapa, radio, mapa grande, pausa, muerte y final de misión.
G.HUD = {
  k: 1,   // px CSS por unidad del HUD (lo fija main.js)
  draw(ctx, game, cam) {
    this._dronePanelVisible = !!game.player.drones;
    this.touch = !!(G.Touch && G.Touch.active);
    const small = Math.min(cam.viewW, cam.viewH * 16 / 9);   // ancho útil (en pantallas bajas manda la altura)
    this.barW = small < 900 ? 130 : 200;
    this.statsWidth = this.barW + 130;
    G.Minimap.R = Math.round(G.util.clamp(Math.min(cam.viewW, cam.viewH) * 0.125, this.touch ? 46 : 56, 90));
    G.Minimap.margin = this.touch ? 10 : 16;
    this.hurtVignette(ctx, game, cam);
    this.edgeIndicators(ctx, game, cam);
    this.stats(ctx, game, cam);
    let top = this.objective(ctx, game, cam);
    top = this.bossBar(ctx, game, cam, top);
    this.toasts(ctx, game, cam, top);
    const ch = game.chunks;
    if (ch.recalling) {
      this.centerText(ctx, cam, 'FUERA DE COBERTURA — PILOTO AUTOMÁTICO DE REGRESO', cam.viewH * 0.28, '#ff8a6a', 16, 0.6 + 0.4 * Math.sin(game.time * 8));
    } else if (ch.outside) {
      this.centerText(ctx, cam, `FUERA DE LAS ANTENAS — VUELVE AL SECTOR (${Math.ceil(ch.oobT)} s)`, cam.viewH * 0.28, '#ff5a6a', 16, 0.5 + 0.5 * Math.sin(game.time * 8));
    }
    G.Minimap.draw(ctx, game, cam);
    if (game.showHint && !game.dialogue.cur && !(G.Touch && G.Touch.active)) this.hint(ctx, cam, game);
    if (!this.touch || game.state === 'playing') game.dialogue.draw(ctx, cam, game.time);   // en táctil taparía los botones de pausa y fin

    if (game.bigMap) G.BigMap.draw(ctx, game, cam);
    const t = this.touch;   // en táctil los avisos y botones de G.Touch dicen qué tocar
    if (game.state === 'paused') this.overlay(ctx, cam, 'PAUSA', t ? '' : 'Esc para continuar');
    const cp = game.mission && game.mission.checkpoint ? ' desde el punto de control' : '';
    if (game.state === 'dead' && game.deadT > 1) {
      this.overlay(ctx, cam, 'NAVE DESTRUIDA',
        `Bajas: ${game.kills} · Créditos: +${game.credits} · Investigación: +${game.research}` + (t ? '' : `   —   Enter reintentar${cp} · Esc volver al hangar`));
    }
    if (game.state === 'failed' && game.deadT > 1) {
      this.overlay(ctx, cam, 'MISIÓN FALLIDA', game.endReason + (t ? '' : `   —   Enter reintentar${cp} · Esc volver al hangar`), '#ff8a6a');
    }
    if (game.state === 'won') {
      this.overlay(ctx, cam, 'MISIÓN CUMPLIDA', game.deadT > 1.2 && !t ? 'Enter para continuar' : '', '#5dff8a');
    }
  },

  hurtVignette(ctx, game, cam) {
    if (game.hurtFlash <= 0) return;
    const g = ctx.createRadialGradient(cam.viewW / 2, cam.viewH / 2, Math.min(cam.viewW, cam.viewH) * 0.35,
      cam.viewW / 2, cam.viewH / 2, Math.max(cam.viewW, cam.viewH) * 0.75);
    g.addColorStop(0, 'rgba(255,0,0,0)');
    g.addColorStop(1, `rgba(255,30,30,${0.45 * game.hurtFlash})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cam.viewW, cam.viewH);
  },

  // --- Arriba a la izquierda: nave, casco, escudo, créditos y habilidades ---
  stats(ctx, game, cam) {
    const p = game.player, x = 16, y = 16, bw = this.barW || 200;
    ctx.save();
    ctx.font = '12px Consolas, monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = p.color;
    ctx.fillText(p.name.toUpperCase(), x, y + 4);

    this.bar(ctx, x, y + 18, bw, 10, p.hull / p.hullMax, p.hull / p.hullMax > 0.3 ? '#5dff8a' : '#ff4a4a', 'CASCO',
      `${Math.ceil(p.hull)}/${p.hullMax}`);
    let yy = y + 36;
    if (p.shieldMax > 0) {
      this.bar(ctx, x, yy, bw, 8, p.shield / p.shieldMax, '#6fdcff', 'ESCUDO', `${Math.floor(p.shield)}/${p.shieldMax}`);
      yy += 18;
    }
    if (p.ramT > 0) {   // barras extra del modo bala
      this.bar(ctx, x, yy, bw, 6, p.ramHull / p.ramHullMax, '#ffb45e', 'CASCO+', `${Math.ceil(p.ramHull)} · ${p.ramT.toFixed(1)} s`);
      this.bar(ctx, x, yy + 12, bw, 6, p.ramShield / p.ramShieldMax, '#ffe38f', 'ESC.+', `${Math.ceil(p.ramShield)}`);
      yy += 30;
    }

    ctx.fillStyle = '#ffd36b';
    ctx.fillText(`CRÉDITOS +${game.credits}`, x, yy + 4);
    ctx.fillStyle = '#c99bff';
    ctx.fillText(`${bw < 200 ? 'INV.' : 'INVESTIGACIÓN'} +${game.research}`, x + 130, yy + 4);
    ctx.fillStyle = '#b0bcd8';
    const sp = game.spawner;
    let waves = 'OFF';
    if (sp.enabled) {
      if (sp.done) waves = 'FIN';
      else if (sp.state === 'waiting') waves = `${sp.number} en ${Math.ceil(sp.t)} s`;
      else waves = `${sp.number} (${sp.remaining})`;
    }
    ctx.fillText(`BAJAS ${game.kills}   ENEMIGOS ${game.enemies.length}${sp.setId ? `   OLEADA ${waves}` : ''}`, x, yy + 20);

    // Habilidades
    let ax = x;
    const abil = this.touch ? [] : this.abilityList(game), tagY = yy + (this.touch ? 40 : 86);   // en táctil van en los botones y joysticks
    for (const it of abil) {
      this.ability(ctx, ax, yy + 34, it);
      ax += 42;
    }

    // Estados alterados
    const st = p.status, tags = [];
    if (st.slowT > 0) tags.push([`RALENTIZADO ${st.slowT.toFixed(1)}`, '#ffae4a']);
    if (st.disabledT > 0) tags.push([`SISTEMAS INHABILITADOS ${st.disabledT.toFixed(1)}`, '#ff6a6a']);
    if (st.empT > 0) tags.push([`EMP ${st.empT.toFixed(1)}`, '#ff6a6a']);
    if (st.pullT > 0) tags.push(['ATRAÍDO', '#ff6a8a']);
    if (st.jamT > 0) tags.push([`DISPARADORES BLOQUEADOS ${st.jamT.toFixed(1)}`, '#ff5ad0']);
    if (p.mega) tags.push([`MEGAPARÁSITO: impulso ${p.mega.shakes}/${p.mega.def.attach.shakes}${p.mega.shakeT > 0 ? ` · espera ${p.mega.shakeT.toFixed(1)}` : ' · ¡AHORA!'}`, '#ff5ad0']);
    if (p.parasites > 0) tags.push([`PARÁSITOS ×${p.parasites}`, '#c6ff3a']);
    if (game.marked) tags.push(['MARCADO', '#ff4040']);
    if (p.repairing) tags.push(['REPARANDO', '#5dff8a']);
    tags.forEach(([t, c], i) => { ctx.fillStyle = c; ctx.fillText(t, x, tagY + i * 15); });
    this.statsBottom = tagY + tags.length * 15 + 10;
    ctx.restore();

    if (this.touch) return;   // en táctil su estado está en los botones VANT y ASIL
    this.dronePanel(ctx, game, cam);
    this.asilPanel(ctx, game, cam);
  },

  // Estado de Asil (abajo a la derecha, sobre los vants): lista, en el mapa (tiempo) o en enfriamiento.
  asilPanel(ctx, game, cam) {
    const A = game.asil;
    if (!A || !(A.unlocked || A.mode === 'always' || A.mode === 'locked')) return;
    const w = 170, h = 40, x = cam.viewW - w - 16, y = cam.viewH - h - 16 - (game.player.drones ? 62 : 0);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.5)'; ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(159,255,176,0.4)'; ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.font = '12px Consolas, monospace'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.fillStyle = '#9fffb0';
    const frac = A.mode === 'always' ? 1 : A.present ? A.t / G.data.asil.duration : A.cd > 0 ? 1 - A.cd / G.data.asil.cooldown : 1;
    const txt = A.mode === 'locked' ? 'ASIL · no disponible' : A.mode === 'always' ? 'ASIL · presente'
      : A.present ? `ASIL · ${Math.ceil(A.t)} s` : A.cd > 0 ? `ASIL · ${Math.ceil(A.cd)} s` : 'ASIL [' + G.Keys.label(G.Keys.code('asil')) + '] lista';
    ctx.fillText(txt, x + 10, y + 13);
    ctx.fillStyle = 'rgba(159,255,176,0.2)'; ctx.fillRect(x + 10, y + 26, w - 20, 5);
    ctx.fillStyle = A.mode === 'locked' ? '#5a6478' : '#9fffb0'; ctx.fillRect(x + 10, y + 26, (w - 20) * Math.max(0, Math.min(1, frac)), 5);
    ctx.restore();
  },

  // Lista de iconos de habilidad según los sistemas de la nave.
  abilityList(game) {
    const p = game.player, sys = p.sys, A = G.data.abilities, W = G.data.weapons;
    const cdItem = (key, label, cd, total, extra = {}) =>
      Object.assign({ key, label, frac: cd > 0 ? 1 - cd / total : 1, secs: cd > 0 ? Math.ceil(cd) : null }, extra);
    const sc = game.scanner;
    const KL = (a) => (this.touch ? '' : G.Keys.label(G.Keys.code(a)).toUpperCase());   // en táctil, sin teclas
    const list = [cdItem(KL('scan'), 'ESCANEO', sc.cd, sc.cooldown)];
    if (sys.ray) list.push(cdItem(KL('missile'), 'RAYO', p.cd.ray, W.ray.cooldown * p.cdMult, { blocked: p.emp }));
    if (sys.missiles || sys.swarm) {
      const frac = p.missileAmmo > 0 ? 1 : p.missileReloadT / W.missile.reload;
      list.push({ key: KL('missile'), label: `MISIL ${p.missileAmmo}`, frac, secs: null, blocked: p.emp });
    }
    if (sys.dash) {
      const D = A.dash, none = p.dashCharges <= 0;
      list.push({ key: KL('boost'), label: `IMPULSO ${p.dashCharges}`, frac: none ? p.dashT / D.recharge : 1, secs: null, blocked: p.emp });
    }
    if (sys.boost) list.push(cdItem(KL('boost'), 'BOOST', p.cd.boost, A.boost.cooldown * p.cdMult, { active: p.boosting, blocked: p.emp }));
    if (sys.teleport) list.push(cdItem(KL('teleport'), 'SALTO', p.cd.teleport, A.teleport.cooldown * p.cdMult, { blocked: p.emp }));
    if (sys.activeShield) {
      list.push(cdItem(KL('shield'), 'ESCUDO', p.cd.shield, A.activeShield.cooldown * p.cdMult,
        { active: p.shieldQT > 0, blocked: p.emp || p.disabled }));
    }
    if (sys.ram || sys.nova || sys.tesla || sys.vortex) {
      const key = sys.ram ? 'ram' : sys.nova ? 'nova' : sys.tesla ? 'tesla' : 'vortex';
      list.push(cdItem(KL('shield'), { ram: 'BALA', nova: 'NOVA', tesla: 'TESLA', vortex: 'VÓRTICE' }[key], p.cd.special, A[key].cooldown * p.cdMult,
        { active: p.ramT > 0 || p.teslaT > 0 || !!p.vortex, blocked: p.emp || (sys.tesla && p.disabled) }));
    }
    return list;
  },

  // Panel de vants (abajo a la derecha).
  dronePanel(ctx, game, cam) {
    const dr = game.player.drones;
    if (!dr) return;
    const w = Math.max(170, 110 + dr.max * 15), h = 54, x = cam.viewW - w - 16, y = cam.viewH - h - 16;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = 'rgba(143,255,224,0.4)';
    ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);
    ctx.font = '12px Consolas, monospace';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#8fffe0';
    ctx.fillText(`VANTS ${dr.count}/${dr.max}`, x + 10, y + 14);
    for (let i = 0; i < dr.max; i++) {
      ctx.fillStyle = i < dr.count ? (game.player.disabled ? '#5b7a74' : '#8fffe0') : 'rgba(143,255,224,0.15)';
      ctx.fillRect(x + 100 + i * 15, y + 9, 10, 10);
    }
    ctx.fillStyle = dr.auto ? '#5dff8a' : '#9fb3d9';
    ctx.fillText(`AUTO (${G.Keys.label(G.Keys.code('drones'))}): ${dr.auto ? 'ON' : 'OFF'}`, x + 10, y + 34);
    if (dr.count < dr.max) {
      ctx.fillStyle = 'rgba(143,255,224,0.6)';
      ctx.fillRect(x + 10, y + h - 7, (w - 20) * (dr.timer / dr.deployTime), 3);
    }
    ctx.restore();
  },

  bar(ctx, x, y, w, h, frac, color, label, value) {
    frac = G.util.clamp(frac, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x + 58, y - h / 2, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x + 58, y - h / 2, w * frac, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.strokeRect(x + 58 + 0.5, y - h / 2 + 0.5, w - 1, h - 1);
    ctx.fillStyle = '#d8e2f5';
    ctx.textAlign = 'left';
    ctx.fillText(label, x, y);
    ctx.fillText(value, x + 64 + w, y);
  },

  // Icono de habilidad con relleno de enfriamiento. it: { key, label, frac (1 = lista), secs, active, blocked }
  ability(ctx, x, y, it) {
    const s = 32, ready = it.frac >= 1 && !it.blocked;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(x, y, s, s);
    ctx.fillStyle = it.active ? 'rgba(255,255,255,0.45)' : ready ? 'rgba(110,230,255,0.35)' : 'rgba(110,230,255,0.15)';
    const f = G.util.clamp(it.frac, 0, 1);
    ctx.fillRect(x, y + s * (1 - f), s, s * f);
    ctx.strokeStyle = it.blocked ? '#ff5a5a' : ready ? '#6fe6ff' : 'rgba(255,255,255,0.3)';
    ctx.strokeRect(x + 0.5, y + 0.5, s - 1, s - 1);
    ctx.fillStyle = '#e8f0ff';
    const txt = it.secs ? String(it.secs) : it.key;
    let fs = it.key.length > 2 && !it.secs ? 9 : 13;
    ctx.font = `bold ${fs}px Consolas, monospace`;
    while (fs > 6 && ctx.measureText(txt).width > s - 4) ctx.font = `bold ${--fs}px Consolas, monospace`;   // que quepa en el icono
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(txt, x + s / 2, y + s / 2 + 1);
    if (it.blocked) {
      ctx.strokeStyle = 'rgba(255,90,90,0.8)';
      ctx.beginPath(); ctx.moveTo(x + 4, y + 4); ctx.lineTo(x + s - 4, y + s - 4); ctx.stroke();
    }
    ctx.font = '9px Consolas, monospace';
    ctx.fillStyle = '#9fb3d9';
    ctx.fillText(it.label, x + s / 2, y + s + 8);
    ctx.restore();
  },

  // --- Arriba al centro: objetivo actual, contador/cuenta atrás y objetivos secundarios ---
  // Devuelve la y libre por debajo (para la barra de jefe y los avisos).
  fmtTime(t) { t = Math.ceil(t); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; },

  objective(ctx, game, cam) {
    const o = game.objective;
    if (!o) return 52;
    let text = G.Touch.text(o.text);
    if (o.info) text += `  [${o.info}]`;
    if (o.timer != null) text += `  ⏱ ${this.fmtTime(o.timer)}`;
    if (o.x != null) text += `   ${Math.round(game.distTo(o) / 10) * 10} m`;
    const urgent = o.timer != null && o.timer < 30;
    ctx.save();
    const L = this.objectiveLayout(ctx, cam, text);
    const x = cam.viewW / 2, w = L.w, hh = L.lines.length * L.lh + 10, y = L.y;
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(x - w / 2, y - 13, w, hh);
    ctx.strokeStyle = urgent ? `rgba(255,90,90,${0.5 + 0.5 * Math.sin(game.time * 8)})` : 'rgba(255,226,74,0.5)';
    ctx.strokeRect(x - w / 2 + 0.5, y - 12.5, w - 1, hh - 1);
    ctx.fillStyle = urgent ? '#ff8a6a' : '#ffe24a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    L.lines.forEach((l, i) => ctx.fillText(l, x, y + 1 + i * L.lh));

    // Secundarios
    let yy = y + hh;
    const secs = game.mission ? game.mission.secondary : [];
    ctx.font = `${L.size < 14 ? 11 : 12}px Consolas, monospace`;
    for (const s of secs) {
      ctx.fillStyle = s.done ? '#5dff8a' : s.failed ? '#7a6a6a' : '#b0bcd8';
      ctx.fillText(`${s.done ? '✓' : s.failed ? '✗' : '◇'} Secundario: ${s.def.text}`, x, yy);
      yy += 16;
    }
    ctx.restore();
    return yy + 4;
  },

  // Barra de jefe: nombre y vida total de los enemigos con la etiqueta del paso 'boss'.
  bossBar(ctx, game, cam, top) {
    const B = game.bossBar;
    if (!B) return top;
    let hp = 0, max = 0;
    for (const e of game.enemies) if (e.alive && e.tag === B.tag) { hp += Math.max(0, e.hp); max += e.maxHp; }
    if (max <= 0) return top;
    const w = Math.min(460, cam.viewW - 80), x = cam.viewW / 2 - w / 2, y = top + 8;
    ctx.save();
    ctx.font = 'bold 13px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ff6a8a';
    ctx.fillText((B.name || 'Jefe').toUpperCase(), cam.viewW / 2, y + 6);
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(x, y + 16, w, 10);
    ctx.fillStyle = '#ff3a6a';
    ctx.fillRect(x, y + 16, w * hp / max, 10);
    ctx.strokeStyle = 'rgba(255,255,255,0.3)';
    ctx.strokeRect(x + 0.5, y + 16.5, w - 1, 9);
    ctx.restore();
    return y + 34;
  },

  // Arriba del todo, centrado, si cabe entre el bloque de stats (izq.) y su simétrico a la derecha (botones
  // táctiles, depurador). Si no cabe: letra menor y hasta dos líneas. Si aun así no hay sitio, bajo las stats.
  statsWidth: 330,
  objectiveLayout(ctx, cam, text) {
    const avail = cam.viewW - 2 * (this.statsWidth + 10);
    for (const size of [14, 13, 12]) {
      ctx.font = `bold ${size}px Consolas, monospace`;
      const one = ctx.measureText(text).width + 30;
      if (one <= Math.max(avail, 0)) return { size, lines: [text], lh: size + 6, w: one, y: 22 };
    }
    const size = 12, lh = 18;
    ctx.font = `bold ${size}px Consolas, monospace`;
    if (avail >= 240) {
      const lines = G.UI.wrap(ctx, text, avail - 30);
      if (lines.length <= 2) return { size, lines, lh, w: Math.max(...lines.map((l) => ctx.measureText(l).width)) + 30, y: 22 };
    }
    const maxW = Math.min(cam.viewW - 32, 560), lines = G.UI.wrap(ctx, text, maxW - 30);
    return { size, lines, lh, w: Math.max(...lines.map((l) => ctx.measureText(l).width)) + 30, y: this.statsBottom || 150 };
  },

  toasts(ctx, game, cam, top) {
    ctx.save();
    ctx.font = '13px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    game.toasts.forEach((t, i) => {
      ctx.globalAlpha = Math.min(1, t.t * 2);
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      const w = ctx.measureText(t.text).width + 20;
      ctx.fillRect(cam.viewW / 2 - w / 2, top + i * 24, w, 20);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, cam.viewW / 2, top + 10 + i * 24);
    });
    ctx.restore();
  },

  // --- Flechas en el borde: objetivo y enemigos peligrosos fuera de pantalla ---
  edgeIndicators(ctx, game, cam) {
    const p = game.player;
    if (!p.alive) return;
    let n = 0;
    for (const e of game.enemies) {
      if (n >= 12) break;
      if (!e.alive || !e.def.threat || !e.isVisible(game)) continue;
      if (game.dark && !(e.scanT > 0)) continue;   // en el Espacio Oscuro solo se señala lo escaneado
      if (G.vec.dist(p.x, p.y, e.x, e.y) > 1600) continue;
      if (this.edgeArrow(ctx, cam, e.x, e.y, '#ffae4a', 7)) n++;
    }
    const o = game.objective;
    if (o && o.x != null) this.edgeArrow(ctx, cam, o.x, o.y, '#ffe24a', 11, `${Math.round(game.distTo(o) / 10) * 10} m`);
  },

  // Dibuja una flecha en el borde si (wx,wy) está fuera de pantalla. Devuelve true si la dibujó.
  edgeArrow(ctx, cam, wx, wy, color, size, label) {
    const W = cam.viewW, H = cam.viewH, m = 30;
    const s = cam.worldToScreen(wx, wy);
    if (s.x >= m && s.x <= W - m && s.y >= m && s.y <= H - m) return false;
    const cx = W / 2, cy = H / 2, dx = s.x - cx, dy = s.y - cy;
    const mx = this.touch ? W * 0.24 : m, my = this.touch ? H * 0.2 : m;   // en táctil, por dentro de los controles
    const k = Math.min((W / 2 - mx) / Math.abs(dx || 1e-6), (H / 2 - my) / Math.abs(dy || 1e-6));
    const ex = cx + dx * k, ey = cy + dy * k, ang = Math.atan2(dy, dx);
    ctx.save();
    ctx.translate(ex, ey);
    ctx.rotate(ang);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(size, 0); ctx.lineTo(-size * 0.7, -size * 0.7); ctx.lineTo(-size * 0.3, 0); ctx.lineTo(-size * 0.7, size * 0.7);
    ctx.closePath(); ctx.fill();
    ctx.restore();
    if (label) {
      ctx.save();
      ctx.font = '11px Consolas, monospace';
      ctx.fillStyle = color;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, ex - Math.cos(ang) * 28, ey - Math.sin(ang) * 18);
      ctx.restore();
    }
    return true;
  },

  hint(ctx, cam, game) {
    const K = (a) => G.Keys.label(G.Keys.code(a));
    const lines = [
      `${[K('up'), K('left'), K('down'), K('right')].join('')} mover · Ratón apuntar · Clic izq. disparar · ${K('missile')} misiles/rayo · ${K('boost')} boost · ${K('teleport')} salto · ${K('shield')} escudo/especial`,
      `${K('drones')} vants auto · ${K('scan')} escanear · ${K('asil')} Asil · ${K('map')}/Tab mapa · Esc pausa · ${K('hint')} ocultar ayuda`,
    ];
    // #dev
    if (G.dev) lines.push(
      `Pruebas: Z/X elegir enemigo [${G.data.enemies[G.data.enemyOrder[G.game.spawnSel]].name}] · G generar en cursor · K borrar · 3 oleadas · 4 radar · 5-8 estados · F4 nave · F3`);
    // #/dev
    // Se centra en el espacio entre el minimapa y el panel de vants.
    const left = G.Minimap.margin * 2 + G.Minimap.R * 2;
    const avail = cam.viewW - left - 16 - (this._dronePanelVisible ? Math.max(190, 130 + game.player.drones.max * 15) : 0);
    ctx.save();
    ctx.font = '11px Consolas, monospace';
    const tw = Math.max(...lines.map((l) => ctx.measureText(l).width));
    const size = Math.max(7, Math.floor(11 * Math.min(1, avail / tw)));
    ctx.font = size + 'px Consolas, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = 'rgba(180,200,255,0.5)';
    const n = lines.length;
    lines.forEach((l, i) => ctx.fillText(l, left + avail / 2, cam.viewH - 12 - (n - 1 - i) * (size + 3)));
    ctx.restore();
  },

  centerText(ctx, cam, text, y, color, size, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `bold ${size}px Consolas, monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.fillText(text, cam.viewW / 2, y);
    ctx.restore();
  },

  overlay(ctx, cam, title, sub, color = '#e8f0ff') {
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,10,0.55)';
    ctx.fillRect(0, 0, cam.viewW, cam.viewH);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = color;
    ctx.font = 'bold 34px Consolas, monospace';
    ctx.fillText(title, cam.viewW / 2, cam.viewH / 2 - 16);
    ctx.font = '14px Consolas, monospace';
    const tw = ctx.measureText(sub).width, max = cam.viewW - 24;
    if (tw > max) ctx.font = `${Math.max(9, Math.floor(14 * max / tw))}px Consolas, monospace`;   // que quepa en ventanas estrechas
    ctx.fillStyle = '#9fb3d9';
    ctx.fillText(sub, cam.viewW / 2, cam.viewH / 2 + 22);
    ctx.restore();
  },
};
