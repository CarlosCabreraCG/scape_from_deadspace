// Pantallas de menú (DISENO.md 7): menú principal, hangar (misiones, naves, mejoras, vants, códice, bitácoras, controles,
// opciones), resultados de una salida, créditos y menú de pausa. Cada pantalla tiene layout(app, cam) -> widgets (ver G.UI)
// y opcionalmente update(app, dt) para el teclado. Los iconos salen de G.Icons.
G.Screens = {};

(function () {
  const UI = G.UI, C = UI.C;
  const icon = (ctx, id, x, y, s, color) => G.Icons.draw(ctx, id, x, y, s, color);
  // Widget solo decorativo (no recibe clics).
  const deco = (draw) => ({ x: 0, y: 0, w: 0, h: 0, draw: (ctx) => draw(ctx) });
  // Dibuja recortado a un rectángulo (el texto nunca pisa lo de fuera).
  const clipped = (ctx, x, y, w, h, fn) => { ctx.save(); UI.clip(ctx, x, y, w, h); try { fn(); } finally { ctx.restore(); } };
  const fmtTime = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const stateColor = { done: '#5dff8a', available: '#e8f0ff', locked: '#5a6478', owned: '#5dff8a', buyable: '#ffd36b' };
  const LOCK = '#5a6478';

  const touch = () => !!(G.Touch && G.Touch.active);
  const rowOf = (c, normal, compact) => (touch() ? Math.max(40, normal) : c ? compact : normal);   // filas que se aciertan con el dedo (36 px + 4 de hueco)

  // Emblema en un marco hexagonal: naves, vants, mejoras.
  const badge = (ctx, id, x, y, s, color) => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = Math.PI / 3 * i; ctx.lineTo(x + Math.cos(a) * s / 2, y + Math.sin(a) * s / 2); }
    ctx.closePath();
    ctx.fillStyle = UI.alpha(color, 0.1); ctx.fill();
    ctx.strokeStyle = UI.alpha(color, 0.45); ctx.lineWidth = 1; ctx.stroke();
    icon(ctx, id, x, y, s * 0.56, color);
  };

  // ---------------------------------------------------------------- Menú principal
  G.Screens.menu = {
    layout(app, cam) {
      const W = [], cx = cam.viewW / 2, low = cam.viewH < 520, bw = Math.min(320, cam.viewW - 40), bh = low ? 42 : 48, gap = low ? 10 : 14;
      const ts = Math.min(46, cam.viewW / 18, cam.viewH / 9), save = app.hasSave;
      const asking = app.confirm && app.confirm.id === 'newGame';
      // Bloque centrado: título, frase, resumen de la partida y botones.
      const headH = ts + (low ? 44 : 72), saveH = save || asking ? (low ? 36 : 50) : 0, total = headH + saveH + 2 * bh + gap;
      const y0 = Math.max(12, (cam.viewH - (low ? 24 : 40) - total) / 2), by = y0 + headH + saveH;
      W.push(deco((ctx) => {
        const tw = Math.min(cam.viewW - 40, ts * 21 * 0.56);
        ctx.fillStyle = 'rgba(110,230,255,0.35)';
        ctx.fillRect(cx - tw / 2, y0 + ts + 7, tw, 1);
        ctx.fillStyle = '#6fe6ff';
        ctx.fillRect(cx - 30, y0 + ts + 6, 60, 3);
        UI.text(ctx, 'ESCAPE FROM DARKSPACE', cx, y0, { size: ts, bold: true, color: '#e8f0ff', align: 'center', maxW: cam.viewW - 24 });
        UI.text(ctx, 'Los Incursores del Espacio Oscuro han llegado desde el cinturón de Kuiper.', cx, y0 + ts + (low ? 18 : 26),
          { size: cam.viewW < 700 ? 13 : 15, color: '#9fb3d9', align: 'center', maxW: cam.viewW - 32 });
        UI.text(ctx, 'v0.6 · Fase 6 (motor de misiones y Acto I)', cx, cam.viewH - (low ? 18 : 30), { size: 11, color: '#566078', align: 'center' });
        if (asking) {
          if (!low) icon(ctx, 'threat', cx, by - 44, 22, C.orange);
          UI.text(ctx, 'Se borrará la partida guardada. ¿Empezar de cero?', cx, by - (low ? 20 : 26), { size: 15, color: '#ffae4a', align: 'center', maxW: cam.viewW - 32 });
        } else if (save) {
          // Resumen de la partida guardada.
          const pr = app.progress, ship = G.data.ships[pr.data.currentShip], main = G.data.campaign.filter((m) => m.kind !== 'side');
          const list = [['ship:' + pr.data.currentShip, ship.name, ship.color], ['tab:missions', `${main.filter((m) => pr.isDone(m.id)).length}/${main.length}`, C.cyan],
            ['credits', pr.creditsText(), C.gold], ['research', `${pr.researchText()} PI`, C.violet]];
          const o = { size: 12, h: 24 }, ws = list.map((c) => UI.chip(ctx, 0, 0, c[0], c[1], { size: 12, dry: true }));
          let x = cx - (ws.reduce((a, b) => a + b, 0) + 6 * (list.length - 1)) / 2;
          list.forEach((c, i) => { UI.chip(ctx, x, by - (low ? 34 : 42), c[0], c[1], Object.assign({ color: c[2] }, o)); x += ws[i] + 6; });
        }
      }));
      if (asking) {
        const hw = Math.min(bw, (cam.viewW - 60) / 2);
        W.push({ x: cx - hw - 10, y: by, w: hw, h: bh, label: 'SÍ, PARTIDA NUEVA', color: '#ff6a6a', icon: 'trash',
          onClick: () => { app.confirm = null; app.newGame(); } });
        W.push({ x: cx + 10, y: by, w: hw, h: bh, label: 'CANCELAR', icon: 'close', onClick: () => { app.confirm = null; } });
        return W;
      }
      let y = by;
      if (save) {
        W.push({ x: cx - bw / 2, y, w: bw, h: bh, size: 16, label: 'CONTINUAR', icon: 'play', primary: true, onClick: () => app.continueGame() });
        y += bh + gap;
      }
      W.push({ x: cx - bw / 2, y, w: bw, h: bh, label: 'PARTIDA NUEVA', icon: 'newGame', primary: !save,
        onClick: () => { if (app.hasSave) app.confirm = { id: 'newGame', t: 20 }; else app.newGame(); } });
      return W;
    },
    update(app) {
      if (app.input.pressed('Enter') && !app.confirm) { if (app.hasSave) app.continueGame(); else app.newGame(); }
    },
  };

  // ---------------------------------------------------------------- Hangar
  G.Screens.hangar = {
    tabs: [['missions', 'MISIONES'], ['ships', 'NAVES'], ['upgrades', 'MEJORAS'], ['drones', 'VANTS'], ['codex', 'CÓDICE'], ['logs', 'BITÁCORAS'], ['controls', 'CONTROLES'], ['options', 'OPCIONES']],

    // Medidas de la cabecera: normal o compacta (pantallas bajas o estrechas, p. ej. móviles en horizontal).
    dims(cam) {
      const c = UI.compact(cam), m = cam.viewW < 700 ? 12 : c ? 16 : 24;
      return c ? { c, m, titleY: 15, title: 16, subY: 32, tabY: 44, tabH: 36, top: 88, bottom: 24 }
        : { c, m, titleY: 28, title: 22, subY: 52, tabY: 70, tabH: 40, top: 124, bottom: 40 };
    },
    area(cam) { const D = this.dims(cam); return { x: D.m, y: D.top, w: cam.viewW - 2 * D.m, h: cam.viewH - D.top - D.bottom, c: D.c }; },

    layout(app, cam) {
      const W = [], pr = app.progress, d = pr.data, Dm = this.dims(cam), c = Dm.c;
      W.push(deco((ctx) => {
        // Franja de cabecera
        ctx.fillStyle = 'rgba(4,10,22,0.6)'; ctx.fillRect(0, 0, cam.viewW, Dm.tabY + Dm.tabH);
        ctx.fillStyle = 'rgba(110,230,255,0.35)'; ctx.fillRect(0, Dm.tabY + Dm.tabH, cam.viewW, 1);
        const is = c ? 20 : 34;
        icon(ctx, 'hangar', Dm.m + is / 2, c ? Dm.titleY : 35, is, '#6fe6ff');
        const tx = Dm.m + is + (c ? 7 : 12);
        UI.text(ctx, cam.viewW < 900 ? 'HANGAR' : 'HANGAR · MÓDULO KINSA', tx, Dm.titleY, { size: Dm.title, bold: true, color: '#e8f0ff', baseline: 'middle' });
        const ship = G.data.ships[d.currentShip];
        const sx = c ? Dm.m : tx, i2 = c ? 13 : 15;
        icon(ctx, 'ship:' + d.currentShip, sx + i2 / 2, Dm.subY - 1, i2, ship.color);
        UI.text(ctx, `Nave: ${ship.name}`, sx + i2 + 5, Dm.subY, { size: c ? 11 : 12, color: '#9fb3d9', baseline: 'middle' });
        // Monedas, a la derecha
        let x = cam.viewW - Dm.m;
        for (const [id, t, col] of [['research', `${pr.researchText()} PI`, C.violet], ['credits', `${pr.creditsText()} CR`, C.gold]]) {
          const o = { size: c ? 13 : 17, h: c ? 22 : 28, bold: true, color: col, textColor: col };
          x -= UI.chip(ctx, 0, 0, id, t, Object.assign({ dry: true }, o));
          UI.chip(ctx, x, Dm.titleY - o.h / 2 - (c ? 0 : 4), id, t, o);
          x -= 8;
        }
        // Planos
        const stock = Object.keys(d.plans).filter((k) => d.plans[k] > 0).map((k) => `${G.data.planName(k)} ×${d.plans[k]}`);
        const plans = `Planos: ${G.devUnlimited ? 'ilimitados (desarrollador)' : stock.length ? stock.slice(0, 4).join(' · ') + (stock.length > 4 ? ' …' : '') : 'ninguno'}`;
        const right = cam.viewW - Dm.m, maxW = cam.viewW - 2 * Dm.m - 190;
        UI.text(ctx, plans, right, Dm.subY + (c ? 1 : 3), { size: c ? 11 : 12, color: '#9fb3d9', align: 'right', baseline: 'middle', maxW });
        icon(ctx, 'plan', right - Math.min(maxW, ctx.measureText(plans).width) - 11, Dm.subY + (c ? 0 : 2), 13, C.pink);
        let help = touch() ? '' : 'Esc menú principal';   // en táctil: OPCIONES > MENÚ PRINCIPAL
        // #dev
        if (G.dev) help = 'Pruebas: F8 completar la misión seleccionada · F9 +1000 créditos y +100 PI     ·     ' + help;
        // #/dev
        UI.text(ctx, help, Dm.m, cam.viewH - (c ? 17 : 25), { size: c ? 10 : 11, color: '#566078' });
      }));
      const n = this.tabs.length, gap = 4, tw = Math.min(150, Math.floor((cam.viewW - 2 * Dm.m - gap * (n - 1)) / n));
      this.tabs.forEach(([id, name], i) => {
        W.push({ x: Dm.m + i * (tw + gap), y: Dm.tabY, w: tw, h: Dm.tabH, label: name, selected: app.tab === id, onClick: () => app.setTab(id),
          draw: (ctx, w, hover) => this.tabButton(ctx, w, hover, 'tab:' + id) });
      });
      this[app.tab](app, this.area(cam), W);
      return W;
    },

    // Pestaña: unida a la línea de la cabecera; la activa lleva fondo y una barra de color.
    tabButton(ctx, w, hover, id) {
      const s = w.selected, col = s ? '#6fe6ff' : hover ? '#e8f0ff' : '#9fb3d9', r = 8;
      ctx.beginPath();
      ctx.moveTo(w.x + r, w.y); ctx.lineTo(w.x + w.w - r, w.y); ctx.lineTo(w.x + w.w, w.y + r); ctx.lineTo(w.x + w.w, w.y + w.h); ctx.lineTo(w.x, w.y + w.h); ctx.lineTo(w.x, w.y + r); ctx.closePath();
      ctx.fillStyle = s ? 'rgba(110,230,255,0.2)' : hover ? 'rgba(110,230,255,0.12)' : 'rgba(8,16,32,0.8)'; ctx.fill();
      ctx.strokeStyle = s ? 'rgba(110,230,255,0.8)' : 'rgba(110,230,255,0.18)'; ctx.lineWidth = 1; ctx.stroke();
      if (s) { ctx.fillStyle = '#6fe6ff'; ctx.fillRect(w.x, w.y + w.h - 3, w.w, 3); }
      const wide = w.w >= 78, is = w.w >= 120 ? 18 : 13, gap = w.w >= 120 ? 8 : 4;
      let size = w.w >= 120 ? 14 : 12;
      const room = w.w - 8 - (wide ? is + gap : 0);
      for (ctx.font = UI.font(size, true); size > 8 && ctx.measureText(w.label).width > room;) ctx.font = UI.font(--size, true);
      const tw = ctx.measureText(w.label).width, x = w.x + (w.w - tw - (wide ? is + gap : 0)) / 2, cy = w.y + w.h / 2;
      if (wide) icon(ctx, id, x + is / 2, cy, is, col);
      UI.text(ctx, w.label, x + (wide ? is + gap : 0), cy + 1, { size, bold: true, color: col, baseline: 'middle' });
    },

    update(app) {
      const i = app.input, pr = app.progress;
      if (i.pressed('Escape')) { app.setScreen('menu'); return; }
      if (i.wheel && app.scroll[app.tab] !== undefined) app.scroll[app.tab] += i.wheel * 2;
      // #dev
      // Teclas de prueba (provisionales): economía sin motor de misiones.
      if (G.dev && i.pressed('F9')) { pr.data.credits += 1000; pr.data.research = pr.ownResearch + 100; pr.save(); app.notify('Prueba: +1000 créditos y +100 PI', '#ffd36b'); }
      if (G.dev && i.pressed('F8')) {
        const id = app.sel.mission, m = G.data.missionById(id);
        const r = id === 'sim' ? null : pr.completeMission(id);
        if (!r) app.notify(id === 'sim' ? 'El simulador no se completa' : 'Misión bloqueada', '#ff8a6a');
        else {
          const ships = r.unlocked.map((s) => G.data.ships[s].name).join(', ');
          app.notify(`Prueba: "${m.title}" completada · +${r.credits} cr, +${r.research} PI${ships ? ' · Nuevas naves en la tienda: ' + ships : ''}`, '#5dff8a', 4);
        }
      }
      // #/dev
    },

    // Filas visibles de una lista con desplazamiento (rueda del ratón).
    listRows(app, key, n, h, rowH) {
      const visible = Math.max(1, Math.floor(h / rowH)), max = Math.max(0, n - visible);
      app.scroll[key] = G.util.clamp(Math.round(app.scroll[key] || 0), 0, max);
      const start = app.scroll[key];
      return { start, end: Math.min(n, start + visible), max };
    },

    // Fila de lista. R: { icon, iconColor, label, right (texto), rightIcon, color }
    row(ctx, w, hover, R) {
      const cy = w.y + w.h / 2, s = w.selected, color = R.color || C.text;
      UI.box(ctx, w.x, w.y, w.w, w.h, 6, s ? 'rgba(110,230,255,0.2)' : hover ? 'rgba(110,230,255,0.11)' : 'rgba(8,16,32,0.8)', s ? '#6fe6ff' : hover ? 'rgba(110,230,255,0.45)' : 'rgba(110,230,255,0.1)');
      if (s) { ctx.fillStyle = '#6fe6ff'; ctx.fillRect(w.x + 1, w.y + 8, 3, w.h - 10); }
      let x = w.x + 12, r = w.x + w.w - 10;
      const is = Math.min(18, w.h - 8);
      if (R.icon) { icon(ctx, R.icon, x + is / 2, cy, is, R.iconColor || color); x += is + 9; }
      if (R.rightIcon) { icon(ctx, R.rightIcon, r - 8, cy, 15, color); r -= 22; }
      if (R.right) {
        UI.text(ctx, R.right, r, cy + 1, { size: 12, color, align: 'right', baseline: 'middle', maxW: w.w * 0.5 });
        r -= ctx.measureText(R.right).width + 10;
      }
      UI.text(ctx, R.label, x, cy + 1, { size: 13, bold: s, color, baseline: 'middle', maxW: r - x });
    },

    // Barra de desplazamiento a la derecha de la lista y, debajo, cómo moverla.
    scrollHint(W, x, y, w, rows, top, total) {
      if (rows.max === 0) return;
      W.push(deco((ctx) => {
        UI.scrollbar(ctx, x + w + 6, top, y - top - 4, rows, total);
        UI.text(ctx, `▲▼ ${touch() ? 'desliza' : 'rueda del ratón'} (${rows.start + 1}–${rows.end} de ${total})`, x + w, y, { size: 11, color: '#566078', align: 'right' });
      }));
    },

    // --- Pestaña MISIONES ---
    missions(app, A, W) {
      const pr = app.progress, ids = ['sim', ...G.data.campaign.map((m) => m.id)];
      const listW = Math.min(440, Math.floor(A.w * 0.42)), rowH = rowOf(A.c, 36, 28);
      const rows = this.listRows(app, 'missions', ids.length, A.h - 18, rowH);
      for (let i = rows.start; i < rows.end; i++) {
        const id = ids[i], m = G.data.missionById(id), st = pr.missionState(id), color = id === 'sim' ? '#6fe6ff' : stateColor[st];
        W.push({ x: A.x, y: A.y + (i - rows.start) * rowH, w: listW, h: rowH - 4, selected: app.sel.mission === id,
          onClick: () => { app.sel.mission = id; },
          draw: (ctx, w, hover) => this.row(ctx, w, hover, { icon: 'mission:' + m.kind, label: `${m.label.padStart(3)}  ${m.title}`, color,
            iconColor: st === 'locked' ? LOCK : this.kindColor[m.kind], rightIcon: id === 'sim' ? null : 'state:' + st }) });
      }
      this.scrollHint(W, A.x, A.y + A.h - 14, listW, rows, A.y, ids.length);

      const id = app.sel.mission, m = G.data.missionById(id), st = pr.missionState(id);
      const D = { x: A.x + listW + 20, y: A.y, w: A.w - listW - 20, h: A.h };
      const c = A.c, pad = c ? 14 : 22, bh = c ? 38 : 48, bw = Math.min(c ? 190 : 240, D.w - 2 * pad);
      const by = D.y + D.h - bh - (c ? 10 : 18), short = D.h < 480;
      const lockText = st === 'locked' ? `Bloqueada: completa antes la misión ${G.data.missionById(m.requires[0]).label}` : '';
      let showShip = true;
      // #dev
      if (G.dev && (G.data.missionDefs[id] || {}).devLaunch) showShip = false;   // ahí va el botón de desarrollador
      // #/dev
      W.push(deco((ctx) => {
        UI.panel(ctx, D.x, D.y, D.w, D.h);
        const x = D.x + pad, mw = D.w - 2 * pad, kc = this.kindColor[m.kind];
        clipped(ctx, D.x, D.y, D.w, by - D.y - 4, () => {   // el texto nunca pisa el botón
          // Cabecera: tipo, acto, título y estado
          const bs = c ? 34 : 58, hx = x + bs + (c ? 8 : 14);
          badge(ctx, 'mission:' + m.kind, x + bs / 2, D.y + pad * 0.7 + bs / 2, bs, kc);
          const head = id === 'sim' ? 'ENTRENAMIENTO' : G.data.actNames[m.act] + (m.kind === 'rest' ? ' · Misión de descanso' : '');
          const stText = id === 'sim' ? '' : st === 'done' ? 'Completada' : st === 'available' ? 'Disponible' : 'Bloqueada';
          let sw = 0;
          if (stText) {
            const o = { size: c ? 11 : 12, color: st === 'locked' ? '#9fb3d9' : st === 'done' ? C.green : C.cyan };
            sw = UI.chip(ctx, 0, 0, 'state:' + st, stText, Object.assign({ dry: true }, o)) + 10;
            UI.chip(ctx, D.x + D.w - pad - sw + 10, D.y + (c ? 10 : 18), 'state:' + st, stText, o);
          }
          UI.text(ctx, head, hx, D.y + (c ? 12 : 24), { size: c ? 11 : 12, color: '#9fb3d9', maxW: x + mw - hx - sw });
          UI.text(ctx, id === 'sim' ? m.title : `${m.label}. ${m.title}`, hx, D.y + (c ? 26 : 42), { size: c ? 16 : 23, bold: true, color: '#e8f0ff', maxW: x + mw - hx - (c ? 0 : sw) });
          let y = D.y + (c ? 52 : 94);
          y = UI.paragraph(ctx, m.desc, x, y, mw, { size: c ? 12 : 14, maxH: c ? 54 : 110 }) + (c ? 6 : 14);
          // Amenaza: un tramo por nivel de la campaña
          const lvl = id === 'sim' || m.level === 'progress' ? pr.simLevel() : m.level, top = this.maxLevel;
          const tcol = lvl <= 5 ? C.green : lvl <= 10 ? C.gold : '#ff8a6a';
          icon(ctx, 'threat', x + 8, y + 7, 16, tcol);
          UI.text(ctx, `Nivel de amenaza: ${lvl}`, x + 24, y + 8, { size: c ? 12 : 13, color: '#9fb3d9', baseline: 'middle' });
          const px = x + (c ? 164 : 190), pw = Math.max(3, Math.min(14, Math.floor((x + mw - px) / top) - 4));
          UI.pips(ctx, px, y + 3, lvl, top, tcol, { w: pw });
          y += c ? 20 : 32;
          if (id !== 'sim') {
            if (!c) { UI.heading(ctx, 'RECOMPENSA', x, y + 6, mw, { icon: 'record', color: C.gold }); y += 22; }
            const R = this.rewardItems(pr, m), paid = pr.isDone(m.id) && !m.repeatable;
            if (paid) R.unshift(['state:done', 'ya conseguida', '#566078']);
            y = UI.chips(ctx, R.map(([a, b, k]) => [a, b, paid ? '#566078' : k]), x, y, mw, { size: c ? 10 : 13, h: c ? 19 : 27, gap: c ? 4 : 8 });
            if (st === 'locked' && !c) {
              if (!short) y += 8;
              icon(ctx, 'state:locked', x + 7, y + 7, 14, C.orange);
              UI.text(ctx, lockText, x + 21, y + 8, { size: 13, color: C.orange, baseline: 'middle', maxW: mw - 22 });
              y += 20;
            }
          }
          if (!c && by - y > 190) {   // emblema de fondo en el hueco que queda
            ctx.save(); ctx.globalAlpha = 0.07;
            icon(ctx, 'mission:' + m.kind, D.x + D.w - pad - 90, by - 96, 170, kc);
            ctx.restore();
          }
          if (!app.canLaunch(id) && st !== 'locked') UI.paragraph(ctx, 'Esta misión todavía no tiene contenido jugable.', x, Math.max(y, by - 30), mw, { size: 12, color: '#ffae4a' });
        });
        // Junto al botón: con qué nave se sale (en compacto, si está bloqueada, el motivo)
        const nx = x + bw + 16, room = D.x + D.w - pad - nx, S = G.data.ships[pr.data.currentShip];
        if (c && lockText) UI.paragraph(ctx, lockText, nx, by + 5, room, { size: 12, color: C.orange, maxH: bh });
        else if (showShip && room >= 100) {
          const bs = Math.min(38, bh);
          badge(ctx, 'ship:' + pr.data.currentShip, nx + bs / 2, by + bh / 2, bs, S.color);
          UI.text(ctx, S.name, nx + bs + 8, by + bh / 2 - 8, { size: c ? 13 : 15, bold: true, color: S.color, baseline: 'middle', maxW: room - bs - 8 });
          UI.text(ctx, 'Cámbiala en NAVES', nx + bs + 8, by + bh / 2 + 10, { size: 11, color: '#9fb3d9', baseline: 'middle', maxW: room - bs - 8 });
        }
      }));
      W.push({ x: D.x + pad, y: by, w: bw, h: bh, label: 'LANZAR', size: c ? 15 : 18, icon: app.canLaunch(id) ? 'launch' : 'state:locked', primary: true, enabled: app.canLaunch(id),
        onClick: () => app.startSortie(id) });
      // #dev
      if (G.dev && (G.data.missionDefs[id] || {}).devLaunch) {
        W.push({ x: D.x + pad + (D.w - 2 * pad >= 2 * bw + 10 ? bw + 10 : 0), y: D.w - 2 * pad >= 2 * bw + 10 ? by : by - bh - 6, w: bw, h: bh,
          label: 'LANZAR (DESARROLLADOR)', color: '#ff7ab0', onClick: () => app.startSortie(id, { dev: true }) });
      }
      // #/dev
    },
    kindColor: { main: '#6fe6ff', rest: '#c99bff', side: '#ffd36b', survival: '#ff8a6a', sim: '#6fe6ff' },
    maxLevel: Math.max(...G.data.campaign.map((m) => +m.level || 0)),

    // Recompensas de una misión: [icono, texto, color].
    rewardItems(pr, m) {
      const R = m.rewards || {}, out = [];
      if (m.rewardNote) return [['credits', m.rewardNote, C.gold]];
      if (pr.rewardCredits(m)) out.push(['credits', `${pr.rewardCredits(m)} créditos`, C.gold]);
      if (pr.rewardResearch(m) && m.kind !== 'sim') out.push(['research', `${pr.rewardResearch(m)} PI de investigación`, C.violet]);
      if (R.freeUpgrade) out.push(['upg:' + R.freeUpgrade, `mejora de ${G.data.upgrades.lines[R.freeUpgrade].name} nivel 1 gratis`, C.cyan]);
      for (const s of G.data.shipOrder) if ((G.data.ships[s].unlock || {}).mission === m.id) out.push(['ship:' + s, `desbloquea ${G.data.ships[s].name}`, G.data.ships[s].color]);
      if (R.flags && R.flags.asil) out.push(['asil', 'invocación de Asil', '#9fffb0']);
      if (!out.length) out.push(['tab:logs', 'historia', C.dim]);
      return out;
    },

    // --- Pestaña NAVES ---
    ships(app, A, W) {
      const pr = app.progress, ids = G.data.shipOrder;
      const listW = Math.min(380, Math.floor(A.w * 0.36)), rowH = A.c ? rowOf(true, 32, 32) : 44;
      const rows = this.listRows(app, 'ships', ids.length, A.h - 18, rowH);
      for (let i = rows.start; i < rows.end; i++) {
        const id = ids[i], s = G.data.ships[id], st = pr.shipState(id), cur = id === pr.data.currentShip;
        const right = cur ? 'EQUIPADA' : st === 'owned' ? 'EN PROPIEDAD' : st === 'buyable' ? '' : 'BLOQUEADA';
        W.push({ x: A.x, y: A.y + (i - rows.start) * rowH, w: listW, h: rowH - (A.c ? 4 : 6), selected: app.sel.ship === id,
          onClick: () => { app.sel.ship = id; },
          draw: (ctx, w, hover) => {
            this.row(ctx, w, hover, { icon: 'ship:' + id, iconColor: st === 'locked' ? LOCK : s.color, label: s.name, color: cur ? C.cyan : stateColor[st],
              right: A.c && listW < 300 && !cur ? '' : right, rightIcon: cur ? 'equip' : st === 'owned' ? 'state:done' : st === 'locked' ? 'state:locked' : null });
            if (st === 'buyable') {
              const q = pr.shipCost(id), size = A.c ? 11 : 12, cw = UI.costWidth(ctx, q, size);
              UI.cost(ctx, q, w.x + w.w - 10 - cw, w.y + w.h / 2, size);
            }
          } });
      }
      this.scrollHint(W, A.x, A.y + A.h - 14, listW, rows, A.y, ids.length);

      const id = app.sel.ship, def = G.data.ships[id], st = pr.shipState(id), cur = id === pr.data.currentShip;
      const ship = app.previewShip(id, pr.owns(id) ? pr.upgradesOf(id) : null), price = pr.shipCost(id);
      const mine = cur ? null : app.previewShip(pr.data.currentShip, pr.upgradesOf(pr.data.currentShip));   // con la que se compara
      const D = { x: A.x + listW + 20, y: A.y, w: A.w - listW - 20, h: A.h };
      const c = A.c, pad = c ? 14 : 22, bh = c ? 36 : 44, by = D.y + D.h - bh - (c ? 10 : 18), bw = Math.min(c ? 220 : 270, D.w - 2 * pad);
      const x = D.x + pad, mw = D.w - 2 * pad, short = D.h < 500;
      let note = '';
      if (st === 'locked') note = 'Bloqueada · ' + pr.shipLock(id);
      else if (st === 'buyable' && !pr.canAfford(price)) note = `Te faltan ${pr.missing(price)}`;
      const sys = Object.keys(def.systems).map((k) => ['sys:' + k, G.data.systemNames[k], def.color]);
      const stats = this.shipStats(def, ship, mine), extra = this.shipExtras(def, ship);
      W.push(deco((ctx) => {
        UI.panel(ctx, D.x, D.y, D.w, D.h, UI.alpha(def.color, 0.4));
        if (c) this.shipCompact(ctx, app, { D, x, mw, by, bw, bh, def, id, ship, stats, extra, sys });
        else {
          badge(ctx, 'ship:' + id, x + 26, D.y + 42, 52, def.color);
          const stage = 236, tw = mw - stage - 20;
          UI.text(ctx, def.name.toUpperCase(), x + 64, D.y + 20, { size: 24, bold: true, color: def.color, maxW: tw - 64 });
          const tag = cur ? 'Equipada' : st === 'owned' ? 'En propiedad' : st === 'buyable' ? 'A la venta' : 'Bloqueada';
          UI.text(ctx, tag + (pr.owns(id) && Object.values(pr.upgradesOf(id)).some((n) => n > 0) ? ' (con tus mejoras)' : ''), x + 64, D.y + 48, { size: 12, color: cur ? C.cyan : st === 'locked' ? '#9fb3d9' : stateColor[st], maxW: tw - 64 });
          UI.paragraph(ctx, def.desc, x, D.y + 76, tw, { size: 13, color: '#b0bcd8', maxH: short ? 38 : 58 });
          // Plataforma con la nave
          const sx = x + mw - stage, sy = D.y + 16, sh = short ? 116 : 150;
          UI.box(ctx, sx, sy, stage, sh, 10, 'rgba(8,18,36,0.7)', UI.alpha(def.color, 0.25));
          ctx.strokeStyle = UI.alpha(def.color, 0.14); ctx.lineWidth = 1;
          for (const r of [24, 46, 68]) { ctx.beginPath(); ctx.ellipse(sx + stage / 2, sy + sh / 2, r * 1.5, r * (short ? 0.75 : 1), 0, 0, Math.PI * 2); ctx.stroke(); }
          clipped(ctx, sx, sy, stage, sh, () => this.drawShip(ctx, ship, sx + stage / 2, sy + sh / 2, app.time, short ? 2.6 : 3.2));
          // Barras comparadas con la nave equipada
          let y = D.y + (short ? 116 : 138);
          const lh = short ? 20 : 24;
          for (const S of stats) { UI.statBar(ctx, x, y, tw, S, { h: lh, labelW: 116, valueW: 124 }); y += lh; }
          UI.text(ctx, mine ? `Marca blanca y cifras de color: diferencia con tu ${mine.name}.` : 'Es la nave con la que sales.', x, y + 2, { size: 11, color: '#566078', maxW: tw });
          y = Math.max(y + 20, sy + sh + 104);
          y = UI.chips(ctx, extra, x, y, mw, { size: 12, h: 24 }) + (short ? 0 : 6);
          UI.heading(ctx, 'SISTEMAS', x, y + 6, mw, { icon: 'upg:systems' }); y += short ? 16 : 20;
          UI.chips(ctx, sys.length ? sys : [['state:failed', 'ninguno', '#9fb3d9']], x, y, mw, { size: 12, h: 24 });
        }
        // Junto al botón: planos y lo que falta
        const nx = x + bw + 14, room = x + mw - nx, two = price.need && st !== 'owned';
        if (two) {
          icon(ctx, 'plan', nx + 7, by + (note ? bh * 0.24 : bh / 2), 14, '#ff9ad5');
          UI.text(ctx, `Planos ${price.used}/${price.need} · ` + (price.required ? 'obligatorios' : c ? 'opcionales' : `opcionales (sin ellos, hasta ×${1 + G.data.plans.shipPenalty})`),
            nx + 19, by + (note ? bh * 0.24 : bh / 2) + 1, { size: c ? 11 : 13, color: '#ff9ad5', baseline: 'middle', maxW: room - 19 });
        }
        if (note) UI.text(ctx, note, nx, by + (two ? bh * 0.78 : bh / 2), { size: c ? 11 : 13, color: '#ffae4a', baseline: 'middle', maxW: room, min: 8 });
      }));
      this.shipSlots(app, D, by, pad, c, short, W);
      if (st === 'owned') {
        W.push({ x, y: by, w: bw, h: bh, label: cur ? 'EQUIPADA' : 'EQUIPAR', icon: 'equip', primary: !cur, enabled: !cur,
          onClick: () => { pr.equip(id); app.notify(`${def.name} equipada`, def.color); } });
      } else {
        W.push({ x, y: by, w: bw, h: bh, label: st === 'locked' ? 'BLOQUEADA' : `COMPRAR · ${G.data.costText(price)}`,
          text: st === 'locked' ? null : 'COMPRAR', cost: st === 'locked' ? null : price, icon: st === 'locked' ? 'state:locked' : 'buy',
          enabled: pr.canBuyShip(id), primary: true, color: '#ffd36b',
          onClick: () => { if (pr.buyShip(id)) app.notify(`${def.name} comprada. Pulsa EQUIPAR para usarla.`, '#5dff8a', 4); } });
      }
    },

    // Ficha compacta: nave pequeña arriba a la derecha y estadísticas en tres columnas.
    shipCompact(ctx, app, P) {
      const { D, x, mw, def, id, ship, stats, extra, sys } = P;
      badge(ctx, 'ship:' + id, x + 14, D.y + 22, 28, def.color);
      UI.text(ctx, def.name.toUpperCase(), x + 34, D.y + 23, { size: 17, bold: true, color: def.color, baseline: 'middle', maxW: mw - 130 });
      clipped(ctx, D.x + D.w - 96, D.y + 4, 92, 74, () => this.drawShip(ctx, ship, D.x + D.w - 50, D.y + 42, app.time, 1.7));
      UI.paragraph(ctx, def.desc, x, D.y + 40, mw - 92, { size: 11, color: '#b0bcd8', maxH: 42, lineHeight: 14 });
      const all = stats.map((S) => [S.icon, S.label, S.value, S.delta]).concat(extra.map((e) => [e[0], e[1].split(': ')[0], e[1].split(': ')[1]]));
      const cols = 3, colW = Math.floor(mw / cols), top = D.y + 84, bottom = P.by - 72, lh = Math.min(16, Math.floor((bottom - top) / Math.ceil(all.length / cols)));
      all.forEach(([ic, k, v, delta], i) => {
        const cx = x + (i % cols) * colW, cy = top + Math.floor(i / cols) * lh + lh / 2;
        icon(ctx, ic, cx + 6, cy, 12, '#6fe6ff');
        UI.text(ctx, String(v), cx + colW - 10, cy + 1, { size: 11, bold: true, color: !delta ? '#e8f0ff' : delta[0] === '+' ? C.green : C.orange, align: 'right', baseline: 'middle' });
        const vw = ctx.measureText(String(v)).width;
        UI.text(ctx, k, cx + 16, cy + 1, { size: 11, color: '#9fb3d9', baseline: 'middle', maxW: colW - 32 - vw, min: 8 });
      });
      // Sistemas en una fila, con la letra que quepa
      let size = 11, o;
      const list = sys.length ? sys : [['state:failed', 'sin sistemas', '#9fb3d9']];
      const width = () => list.reduce((n, s) => n + UI.chip(ctx, 0, 0, s[0], s[1], o) + 3, -3);
      do o = { size: size--, h: 18, dry: true, gap: 3 }; while (size >= 7 && width() > mw);
      UI.chips(ctx, list, x, P.by - 66, mw + 20, Object.assign(o, { dry: false }));
    },

    // Slots de la pestaña NAVES: el primero es el de vants (clic: cambia entre los que tienes); el resto, vacíos.
    shipSlots(app, D, by, pad, c, short, W) {
      const pr = app.progress, n = G.data.shipSlots, gap = 6;
      // Normal: debajo de la plataforma de la nave. Compacta: una fila encima del botón.
      const sw = c ? Math.floor((D.w - 2 * pad - gap * (n - 1)) / n) : Math.floor((236 - gap * (n - 1)) / n);
      const x = c ? D.x + pad : D.x + D.w - pad - (n * sw + gap * (n - 1));
      const y = c ? by - 42 : D.y + (short ? 156 : 190), h = c ? 36 : 60;
      const unlocked = pr.dronesUnlocked(), owned = G.data.droneOrder.filter((t) => pr.droneOwned(t));
      const type = pr.data.drones.equipped, T = G.data.droneTypes[type];
      if (!c) {
        const hint = !unlocked ? `SLOTS · vants tras la misión ${G.data.missionById(G.data.droneUnlockMission).label}`
          : owned.length > 1 ? 'SLOTS · clic para cambiar' : 'SLOTS';
        W.push(deco((ctx) => UI.heading(ctx, hint, x, y - 11, 236, { size: 11 })));
      }
      for (let i = 0; i < n; i++) {
        const vant = i === 0;
        W.push({ x: x + i * (sw + gap), y, w: sw, h, enabled: vant && unlocked,
          onClick: () => {
            if (owned.length < 2) { app.setTab('drones'); return; }
            const next = owned[(owned.indexOf(type) + 1) % owned.length];
            pr.equipDrone(next); app.notify(`Vant ${G.data.droneTypes[next].name} equipado`, G.data.droneTypes[next].color);
          },
          draw: (ctx, w, hover) => {
            const full = vant && unlocked, cx = w.x + w.w / 2, cy = w.y + w.h / 2, color = full ? T.color : LOCK;
            UI.box(ctx, w.x, w.y, w.w, w.h, 7, full && hover ? 'rgba(110,230,255,0.2)' : 'rgba(8,16,32,0.8)', full ? color : 'rgba(255,255,255,0.14)');
            const title = !vant ? 'VACÍO' : !unlocked ? 'VANTS' : T.name.toUpperCase(), sub = !vant ? '' : !unlocked ? 'BLOQUEADO' : `×${pr.droneCount(type)}`;
            const ic = !vant ? null : unlocked ? 'drone:' + type : 'state:locked';
            if (c) {
              if (ic) icon(ctx, ic, w.x + 18, cy, 20, color);
              UI.text(ctx, `${title} ${sub}`, ic ? w.x + 34 : cx, cy + 1, { size: 11, bold: full, color, align: ic ? 'left' : 'center', baseline: 'middle', maxW: w.w - (ic ? 40 : 10) });
            } else {
              if (ic) icon(ctx, ic, cx, w.y + 19, 26, color);
              UI.text(ctx, title, cx, ic ? w.y + 40 : cy, { size: 11, bold: full, color, align: 'center', baseline: 'middle', maxW: w.w - 6 });
              if (sub) UI.text(ctx, sub, cx, w.y + 52, { size: 10, color: full ? '#e8f0ff' : LOCK, align: 'center', baseline: 'middle', maxW: w.w - 6 });
            }
          } });
      }
    },

    // Topes de las barras: lo mejor que puede llegar a tener una nave, con todas sus mejoras.
    fleetMax() {
      if (this._fleet) return this._fleet;
      const L = G.data.upgrades.lines, S = Object.values(G.data.ships), top = (k, up) => Math.max(...S.map((s) => s[k])) * (1 + up * G.data.upgrades.maxLevel);
      return (this._fleet = { hull: top('hull', L.hull.hp), shield: top('shield', L.shield.hp), resist: Math.max(...S.map((s) => s.resist)) + 3 * L.hull.resist,
        speed: top('maxSpeed', L.engines.speed), accel: top('accel', L.engines.accel), turn: top('turnRate', 0) });
    },

    // Estadísticas con barra (ver G.UI.statBar) de una nave con sus mejoras. mine: nave con la que se compara, o null.
    shipStats(def, ship, mine) {
      const M = this.fleetMax(), S = [];
      const add = (ic, label, get, max, show, color) => {
        const v = get(ship), r = mine ? get(mine) : null, d = mine ? Math.round((v - r) * (show.unit || 1)) : 0;
        S.push({ icon: ic, label, value: show(v), frac: v / max, ref: mine ? r / max : undefined, delta: d ? (d > 0 ? '+' : '−') + Math.abs(d) : '', color });
      };
      const int = (v) => Math.round(v), pct = (v) => `${Math.round(v * 100)} %`;
      pct.unit = 100;
      add('upg:hull', 'Casco', (s) => s.hullMax, M.hull, int, '#5dff8a');
      add('upg:shield', 'Escudo', (s) => s.shieldMax, M.shield, () => (ship.shieldMax ? `${ship.shieldMax} (+${Math.round(ship.shieldRegen * 10) / 10}/s)` : '—'), '#6fdcff');
      add('resist', 'Resistencia', (s) => s.resist, M.resist, pct, '#ffb08f');
      add('speed', 'Velocidad', (s) => s.maxSpeed, M.speed, int, '#ffe38f');
      add('accel', 'Aceleración', (s) => s.accel, M.accel, int, '#ffe38f');
      add('turn', 'Giro', (s) => s.def.turnRate, M.turn, (v) => `${v}°/s`, '#ffe38f');
      return S;
    },
    // Armamento y cantidades: [icono, 'Nombre: valor', color].
    shipExtras(def, ship) {
      const out = [def.systems.link ? ['weapon:link', `Enlace: ${G.data.weapons.link.count + ship.upgrades.weapons} enemigos`] : ['weapon:laserCannon', `Cañones: ${ship.cannons}`]];
      if (ship.missileAmmoMax) out.push(['ammo', `Cargas de misil: ${ship.missileAmmoMax}`]);
      if (ship.swarmCount) out.push(['weapon:waveMissile', `Misiles por ráfaga: ${ship.swarmCount}`]);
      if (ship.sys.ray) out.push(['weapon:ray', `Rayo: ${Math.round(G.data.weapons.ray.dmg * ship.dmgMult * ship.rayMult)}`]);
      if (ship.deflectChance) out.push(['deflect', `Repele disparos: ${Math.round(ship.deflectChance * 100)} %`]);
      if (ship.turrets.length) out.push(['weapon:turret', `Torretas: ${ship.turrets.length}`]);
      if (ship.drones) out.push(['weapon:drone', `Vants: ${ship.drones.max}`]);
      return out;
    },

    // Silueta de la nave, girando un poco.
    drawShip(ctx, ship, x, y, t, sc = 3.2) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(sc, sc);
      ship.angle = -Math.PI / 2 + Math.sin(t * 0.8) * 0.25;
      const dr = ship.drones;
      ship.drones = null;
      ship.draw(ctx, 1);
      ship.drones = dr;
      ctx.restore();
    },

    // --- Pestaña MEJORAS ---
    // Lo que cambia cada línea en una nave concreta: [nombre, valor].
    upgradeEffect(line, ship) {
      const r = G.data.weapons.ray, x2 = (v) => `×${v.toFixed(2)}`;
      switch (line) {
        case 'weapons': return [['Daño', x2(ship.dmgMult)]].concat(ship.sys.link ? [['Enlaza', G.data.weapons.link.count + ship.upgrades.weapons]] : []);
        case 'cannons': return [['Cañones', ship.cannons]];
        case 'hull': return [['Casco', ship.hullMax], ['Resistencia', `${Math.round(ship.resist * 100)} %`]];
        case 'engines': return [['Velocidad', Math.round(ship.maxSpeed)], ['Aceleración', Math.round(ship.accel)]];
        case 'shield': return [['Escudo', ship.shieldMax], ['Regeneración', `${Math.round(ship.shieldRegen * 10) / 10}/s`]];
        case 'arsenal': return ship.sys.turret && ship.sys.turret.perArsenal ? [['Torretas', ship.turrets.length]] : [['Cargas', ship.missileAmmoMax], ['Daño de área', x2(ship.missileAoe)]];
        case 'swarm': return [['Por ráfaga', ship.swarmCount], ['Daño de área', x2(ship.swarmAoe)]];
        case 'ray': return [['Daño', Math.round(r.dmg * ship.dmgMult * ship.rayMult)], ['Área', Math.round(r.areaDmg * ship.dmgMult * ship.rayMult)]];
        case 'turrets': return [['Torretas', ship.turrets.length]];
        case 'hive': return [['Vida y daño de los vants', `+${Math.round(ship.hiveBonus * 100)} %`]];
        case 'systems': return [['Enfriamiento', x2(ship.cdMult)]];
      }
      return [];
    },

    upgrades(app, A, W) {
      const pr = app.progress, owned = pr.data.ships, c = A.c;
      if (!owned.includes(app.sel.upgradeShip)) app.sel.upgradeShip = pr.data.currentShip;
      const id = app.sel.upgradeShip;
      // Selector de nave: insignia y nombre (al lado si hay sitio; si no, debajo)
      const step = Math.min(150, Math.floor((A.w + 6) / owned.length)), sh = c ? 36 : 42;
      owned.forEach((s, i) => {
        const S = G.data.ships[s];
        W.push({ x: A.x + i * step, y: A.y, w: step - 6, h: sh, label: S.name, selected: s === id, color: S.color, onClick: () => { app.sel.upgradeShip = s; },
          draw: (ctx, w, hover) => {
            const sel = w.selected, col = sel || hover ? S.color : UI.alpha(S.color, 0.65), wide = w.w >= 108, cx = w.x + w.w / 2;
            UI.box(ctx, w.x, w.y, w.w, w.h, 7, sel ? UI.alpha(S.color, 0.2) : hover ? UI.alpha(S.color, 0.12) : 'rgba(8,16,32,0.8)', sel ? S.color : UI.alpha(S.color, 0.25), sel ? 2 : 1);
            if (wide) {
              icon(ctx, 'ship:' + s, w.x + 20, w.y + w.h / 2, 20, S.color);
              UI.text(ctx, S.name, w.x + 38, w.y + w.h / 2 + 1, { size: 13, bold: sel, color: col, baseline: 'middle', maxW: w.w - 44 });
            } else {
              icon(ctx, 'ship:' + s, cx, w.y + w.h * 0.36, 18, S.color);
              UI.text(ctx, S.name, cx, w.y + w.h - 8, { size: 10, bold: sel, color: col, align: 'center', baseline: 'middle', maxW: w.w - 6, min: 8 });
            }
          } });
      });
      const ups = pr.upgradesOf(id), ship = app.previewShip(id, ups), color = G.data.ships[id].color;
      // Tarjetas en dos columnas
      const lines = G.data.upgrades.order.filter((l) => G.data.upgradeAvailable(id, l)), cols = A.w >= 560 ? 2 : 1, nRows = Math.ceil(lines.length / cols);
      const gap = c ? 5 : 10, top = A.y + sh + (c ? 6 : 14), cw = Math.floor((A.w - gap * (cols - 1)) / cols), ch = Math.min(124, Math.floor((A.y + A.h - top + gap) / nRows) - gap);
      lines.forEach((line, i) => {
        const T = G.data.upgradeText(id, line), max = G.data.upgradeMax(line), lvl = ups[line], cost = pr.upgradeCost(id, line);
        const x = A.x + (i % cols) * (cw + gap), y = top + Math.floor(i / cols) * (ch + gap), roomy = ch >= 78;
        const next = cost ? this.upgradeEffect(line, app.previewShip(id, Object.assign({}, ups, { [line]: lvl + 1 }))) : null;
        const bw = roomy ? Math.min(180, Math.floor(cw * 0.32)) : 128, bh = Math.min(roomy ? 46 : 40, ch - 8), bx = x + cw - bw - (roomy ? 14 : 6), planH = roomy && cost && cost.need ? 18 : 0;
        const by = y + (ch - bh - planH) / 2;
        let minus = 0;   // hueco del botón "−" (solo desarrollador)
        // #dev
        if (G.devUnlimited) {
          minus = 38;
          W.push({ x: bx - minus, y: by, w: 34, h: bh, label: '−', color: '#ff7ab0',
            enabled: pr.owns(id) && lvl > 0, onClick: () => { if (pr.downgradeUpgrade(id, line)) app.notify(`${T.name} nivel ${lvl - 1}`, '#ff7ab0'); } });
        }
        // #/dev
        W.push(deco((ctx) => {
          UI.panel(ctx, x, y, cw, ch, cost ? 'rgba(110,230,255,0.25)' : 'rgba(93,255,138,0.35)');
          const full = !cost, main = full ? C.green : lvl ? '#6fe6ff' : '#9fb3d9', bs = roomy ? 56 : Math.min(34, ch - 10);
          badge(ctx, line === 'arsenal' && T.name === 'Torretas' ? 'weapon:turret' : 'upg:' + line, x + (roomy ? 14 : 6) + bs / 2, y + ch / 2, bs, main);
          const tx = x + bs + (roomy ? 28 : 12), tw = bx - minus - tx - 8;
          clipped(ctx, x, y, bx - minus - x - 4, ch, () => {
            const name = T.name.toUpperCase(), ns = roomy ? 15 : 12, pw = roomy ? 16 : 9;
            const eff = this.upgradeEffect(line, ship).map(([k, v], j) => `${k} ${v}${next && String(next[j][1]) !== String(v) ? ` → ${next[j][1]}` : ''}`);
            if (roomy) {
              const block = ch >= 100 ? 84 : 72, y0 = y + (ch - block) / 2;
              UI.text(ctx, name, tx, y0, { size: ns, bold: true, color: '#e8f0ff', maxW: tw - max * (pw + 4) - 44 });
              const nw = ctx.measureText(name).width;
              UI.pips(ctx, tx + nw + 12, y0 + 3, lvl, max, main, { w: pw, h: 9, next: !!cost });
              if (nw + 42 + max * (pw + 4) <= tw) UI.text(ctx, `${lvl}/${max}`, tx + nw + 18 + max * (pw + 4), y0 + 2, { size: 12, bold: true, color: main });
              UI.paragraph(ctx, T.desc, tx, y0 + 21, tw, { size: 12, color: '#b0bcd8', maxH: ch >= 100 ? 36 : 28, min: 9 });
              UI.text(ctx, eff.join(' · '), tx, y0 + block - 14, { size: 12, bold: true, color: '#6fe6ff', maxW: tw });
            } else {
              UI.text(ctx, name, tx, y + ch * 0.27, { size: ns, bold: true, color: '#e8f0ff', baseline: 'middle', maxW: tw - max * (pw + 4) - 30 });
              const px = tx + ctx.measureText(name).width + 7;
              UI.pips(ctx, px, y + ch * 0.27 - 4, lvl, max, main, { w: pw, h: 7, next: !!cost });
              const qx = px + max * (pw + 4) + 6;
              if (cost && cost.need && qx + 34 <= tx + tw) {
                icon(ctx, 'plan', qx + 6, y + ch * 0.27, 12, cost.blocked ? C.orange : C.pink);
                UI.text(ctx, `${cost.used}/${cost.need}`, qx + 15, y + ch * 0.27 + 1, { size: 10, color: cost.blocked ? C.orange : C.pink, baseline: 'middle' });
              }
              if (eff.length > 1 && ch >= 46) eff.forEach((e, j) => UI.text(ctx, e, tx, y + ch * (0.57 + 0.27 * j), { size: 10, color: '#6fe6ff', baseline: 'middle', maxW: tw }));
              else UI.text(ctx, eff.join(' · '), tx, y + ch * 0.7, { size: 11, color: '#6fe6ff', baseline: 'middle', maxW: tw, min: 7 });
            }
          });
          if (planH) {
            const t = `Planos ${cost.used}/${cost.need} · ${cost.required ? 'obligatorios' : 'opcionales'}`, col = cost.blocked ? C.orange : C.pink;
            icon(ctx, 'plan', bx + 6, by + bh + 12, 12, col);
            UI.text(ctx, t, bx + 16, by + bh + 13, { size: 11, color: col, baseline: 'middle', maxW: bw - 16 });
          }
        }));
        W.push({ x: bx, y: by, w: bw, h: bh, color: cost ? '#ffd36b' : '#5dff8a', size: roomy ? 14 : 12,
          label: cost ? `MEJORAR · ${G.data.costText(cost)}` : G.data.upgradeAvailable(id, line) ? 'NIVEL MÁXIMO' : 'NO DISPONIBLE',
          text: cost ? 'MEJORAR' : null, cost, icon: cost ? (roomy ? 'tab:upgrades' : null) : 'state:done',
          enabled: pr.canUpgrade(id, line),
          onClick: () => { if (pr.buyUpgrade(id, line)) app.notify(`${T.name} nivel ${lvl + 1}`, '#5dff8a'); } });
      });
      W.push(deco((ctx) => { ctx.fillStyle = UI.alpha(color, 0.5); ctx.fillRect(A.x, A.y + sh + (c ? 2 : 6), A.w, 1); }));
    },

    // --- Pestaña VANTS: fabricar tipos, equipar uno y mejorarlos (número, daño y la mejora propia del tipo) ---
    // Una columna por tipo; en pantallas bajas, una fila por tipo con sus cuatro botones debajo.
    drones(app, A, W) {
      const pr = app.progress, ids = G.data.droneOrder, c = A.c, gap = c ? 4 : 14;
      const unlock = G.data.missionById(G.data.droneUnlockMission), headH = c ? 16 : 26;
      W.push(deco((ctx) => {
        const open = pr.dronesUnlocked(), s = c ? 11 : 13;
        icon(ctx, open ? 'weapon:drone' : 'state:locked', A.x + 8, A.y + s / 2, c ? 13 : 16, open ? '#8fffe0' : C.orange);
        UI.text(ctx, open ? 'El vant equipado vuela con cualquier nave (slot de vants).' : `Los vants se consiguen al completar la misión ${unlock.label}: ${unlock.title}.`,
          A.x + 22, A.y, { size: s, color: open ? '#9fb3d9' : C.orange, maxW: A.w - 24 });
      }));
      const top = A.y + headH, n = ids.length;
      const cw = c ? A.w : Math.floor((A.w - gap * (n - 1)) / n), ch = c ? Math.floor((A.h - headH - gap * (n - 1)) / n) : Math.min(560, A.h - headH);
      const TOP = this.droneMaxStats();
      ids.forEach((id, i) => {
        const T = G.data.droneTypes[id], x = c ? A.x : A.x + i * (cw + gap), y = c ? top + i * (ch + gap) : top;
        const owned = pr.droneOwned(id), equipped = owned && pr.data.drones.equipped === id, count = owned ? pr.droneCount(id) : 0;
        const stats = G.data.droneStats(id, { dmg: pr.droneLevel(id, 'dmg'), spec: pr.droneLevel(id, 'spec') });
        const q = owned ? pr.droneUpgradeQuote(id) : pr.droneQuote(id);
        const tall = !c && ch >= 470, bth = c ? 36 : 42, pad = c ? 8 : 16, bgap = c ? 6 : 8;
        const by = y + ch - (c ? 2 : pad) - (tall ? 4 * bth + 3 * bgap : c ? bth : 2 * bth + bgap);
        const planText = q && q.need ? `Planos ${q.used}/${q.need} · ${q.required ? 'obligatorios' : 'opcionales'}` : '';
        W.push(deco((ctx) => {
          UI.panel(ctx, x, y, cw, ch, equipped ? UI.alpha(T.color, 0.8) : UI.alpha(T.color, 0.28));
          const col = owned ? T.color : UI.alpha(T.color, 0.6);
          const state = equipped ? ['equip', 'Equipado', T.color] : owned ? ['state:done', 'En propiedad', C.green] : pr.dronesUnlocked() ? ['buy', 'Sin fabricar', C.gold] : ['state:locked', 'Bloqueado', '#9fb3d9'];
          if (c) {
            const cy = y + (by - y) / 2;
            icon(ctx, 'drone:' + id, x + 22, cy, 26, col);
            UI.text(ctx, T.name.toUpperCase(), x + 42, cy + 1, { size: 14, bold: true, color: col, baseline: 'middle' });
            UI.pips(ctx, x + 128, cy - 4, count, G.data.droneMax, T.color, { w: 10 });
            let sx = x + 128 + 6 * 14 + 12;
            const right = x + cw - 10;
            for (const [ic, v] of [['upg:hull', stats.hp], ['damage', stats.dmg], ['droneLine:rate', `${stats.rate}/s`], ['droneLine:range', `×${stats.range}`]]) {
              icon(ctx, ic, sx + 7, cy, 14, '#6fe6ff');
              UI.text(ctx, String(v), sx + 18, cy + 1, { size: 12, bold: true, color: '#e8f0ff', baseline: 'middle' });
              sx += 26 + ctx.measureText(String(v)).width;
            }
            if (planText) {
              UI.text(ctx, planText, right, cy + 1, { size: 11, color: q.blocked ? C.orange : C.pink, align: 'right', baseline: 'middle', maxW: right - sx - 18 });
              icon(ctx, 'plan', right - Math.min(right - sx - 18, ctx.measureText(planText).width) - 9, cy, 12, q.blocked ? C.orange : C.pink);
            }
            return;
          }
          const bs = tall ? 76 : 54, ix = x + pad;
          badge(ctx, 'drone:' + id, ix + bs / 2, y + pad + bs / 2, bs, T.color);
          UI.text(ctx, T.name.toUpperCase(), ix + bs + 14, y + pad + (tall ? 12 : 4), { size: tall ? 20 : 17, bold: true, color: T.color, maxW: cw - bs - 2 * pad - 14 });
          UI.chip(ctx, ix + bs + 14, y + pad + (tall ? 42 : 27), state[0], state[1], { size: 12, color: state[2] });
          let yy = y + pad + bs + (tall ? 12 : 7);
          UI.paragraph(ctx, T.desc, ix, yy, cw - 2 * pad, { size: 13, color: '#b0bcd8', maxH: tall ? 38 : 30 });
          yy += tall ? 46 : 32;
          const lh = Math.max(16, Math.min(26, Math.floor((by - yy - (tall ? 54 : 42)) / 4)));
          for (const S of [['upg:hull', 'Casco', stats.hp, stats.hp / TOP.hp, '#5dff8a'], ['damage', 'Daño', stats.dmg, stats.dmg / TOP.dmg, '#ffb45e'],
            ['droneLine:rate', 'Cadencia', `${stats.rate}/s`, stats.rate / TOP.rate, '#6fe6ff'], ['droneLine:range', 'Alcance', `×${stats.range}`, stats.range / TOP.range, '#c99bff']]) {
            UI.statBar(ctx, ix, yy, cw - 2 * pad, { icon: S[0], label: S[1], value: S[2], frac: S[3], color: S[4] }, { h: lh, labelW: 96, valueW: 58 });
            yy += lh;
          }
          yy += tall ? 8 : 4;
          UI.text(ctx, `En vuelo ${count}/${G.data.droneMax}`, ix, yy + 8, { size: 12, color: '#9fb3d9', baseline: 'middle' });
          UI.pips(ctx, ix + 108, yy + 4, count, G.data.droneMax, T.color, { w: Math.min(24, Math.floor((cw - 2 * pad - 112) / 6) - 4), h: 9, next: !!q && owned });
          yy += tall ? 22 : 17;
          if (planText) {
            icon(ctx, 'plan', ix + 7, yy + 8, 14, q.blocked ? C.orange : C.pink);
            UI.text(ctx, planText, ix + 20, yy + 9, { size: 12, color: q.blocked ? C.orange : C.pink, baseline: 'middle', maxW: cw - 2 * pad - 20 });
          }
        }));
        // Botones: 0 fabricar/+1 · 1 equipar · 2 daño · 3 mejora propia. En modo desarrollador, cada mejora lleva a su izquierda el botón "−".
        const nc = tall ? 1 : c ? 4 : 2, bw = Math.floor((cw - 2 * pad - bgap * (nc - 1)) / nc);
        const cell = (k, btn, down) => {
          let bx = x + pad + (k % nc) * (bw + bgap), w = bw;
          const cy = by + Math.floor(k / nc) * (bth + bgap);
          // #dev
          if (G.devUnlimited && down) {
            W.push({ x: bx, y: cy, w: 34, h: bth, label: '−', color: '#ff7ab0', enabled: down.enabled, onClick: down.onClick });
            bx += 38; w -= 38;
          }
          // #/dev
          W.push(Object.assign({ x: bx, y: cy, w, h: bth, color: '#ffd36b', size: tall ? 13 : 12 }, btn));
        };
        let downCount = null;
        const downLine = {};
        // #dev
        downCount = { enabled: owned && (id !== 'avispa' || pr.droneCount(id) > 1), onClick: () => { pr.downgradeDrone(id); } };
        for (const line of ['dmg', 'spec']) downLine[line] = { enabled: owned && pr.droneLevel(id, line) > 0, onClick: () => { pr.downgradeDroneLine(id, line); } };
        // #/dev
        cell(0, {
          label: !owned ? `FABRICAR · ${G.data.costText(q)}` : q ? `+1 VANT · ${G.data.costText(q)}` : 'NÚMERO MÁXIMO',
          text: !owned ? 'FABRICAR' : q ? '+1 VANT' : null, cost: q, icon: c ? null : q ? 'weapon:drone' : 'state:done',
          enabled: pr.dronesUnlocked() && !!q && !q.blocked && pr.canAfford(q),
          onClick: () => { if (owned ? pr.upgradeDrone(id) : pr.buyDrone(id)) app.notify(`${T.name}: ${pr.droneCount(id)} en vuelo`, T.color); },
        }, downCount);
        cell(1, { label: equipped ? 'EQUIPADO' : 'EQUIPAR', color: undefined, icon: 'equip', enabled: owned && !equipped,
          onClick: () => { pr.equipDrone(id); app.notify(`Vant ${T.name} equipado`, T.color); } });
        ['dmg', 'spec'].forEach((line, k) => {
          const L = G.data.droneLine(id, line), lvl = pr.droneLevel(id, line), cost = pr.droneLineQuote(id, line);
          const name = `${L.name.toUpperCase()} ${lvl}/${G.data.droneLineMax}`;
          cell(2 + k, {
            label: cost ? `${name} · ${G.data.costText(cost)}` : name, text: name, cost, icon: c ? null : 'droneLine:' + L.stat,
            enabled: !!cost && !cost.blocked && pr.canAfford(cost),
            onClick: () => { if (pr.upgradeDroneLine(id, line)) app.notify(`${T.name}: ${L.name} nivel ${lvl + 1}`, T.color); },
          }, downLine[line]);
        });
      });
    },
    // Topes de las barras de los vants: el mejor valor de cualquier tipo con todas sus mejoras.
    droneMaxStats() {
      if (this._droneMax) return this._droneMax;
      const all = G.data.droneOrder.map((t) => G.data.droneStats(t, { dmg: G.data.droneLineMax, spec: G.data.droneLineMax })), out = {};
      for (const k of ['hp', 'dmg', 'rate', 'range']) out[k] = Math.max(...all.map((s) => s[k]));
      return (this._droneMax = out);
    },

    // --- Pestaña CÓDICE ---
    codex(app, A, W) {
      const pr = app.progress, ids = G.data.codexOrder || G.data.enemyOrder, rowH = rowOf(A.c, 34, 28), c = A.c;
      const listW = Math.min(320, Math.floor(A.w * 0.32));
      const known = (id) => (pr.data.codex[id] || 0) > 0;
      const nKnown = ids.filter(known).length;
      W.push(deco((ctx) => this.listCount(ctx, `Entradas: ${nKnown}/${ids.length}`, nKnown / ids.length, A.x, A.y, listW)));
      const rows = this.listRows(app, 'codex', ids.length, A.h - 40, rowH);
      for (let i = rows.start; i < rows.end; i++) {
        const id = ids[i], k = known(id), def = G.data.enemies[id];
        W.push({ x: A.x, y: A.y + 22 + (i - rows.start) * rowH, w: listW, h: rowH - 4, selected: app.sel.codex === id,
          onClick: () => { app.sel.codex = id; },
          draw: (ctx, w, hover) => this.row(ctx, w, hover, { icon: !k ? 'state:locked' : def.boss ? 'boss' : 'kills', label: k ? def.name : '???', right: k ? `×${pr.data.codex[id]}` : '—', color: k ? def.color : LOCK }) });
      }
      this.scrollHint(W, A.x, A.y + A.h - 14, listW, rows, A.y + 22, ids.length);

      const id = app.sel.codex, def = G.data.enemies[id], k = known(id);
      const D = { x: A.x + listW + 20, y: A.y, w: A.w - listW - 20, h: A.h };
      W.push(deco((ctx) => {
        UI.panel(ctx, D.x, D.y, D.w, D.h, k ? UI.alpha(def.color, 0.4) : undefined);
        clipped(ctx, D.x, D.y, D.w, D.h, () => this.codexDetail(ctx, D, D.x + (c ? 14 : 22), id, def, k, pr, app, c));
      }));
    },
    // Recuento con barra encima de una lista.
    listCount(ctx, t, frac, x, y, w) {
      UI.text(ctx, t, x, y + 1, { size: 12, color: '#9fb3d9' });
      const tw = ctx.measureText(t).width + 12;
      ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x + tw, y + 6, w - tw, 4);
      ctx.fillStyle = '#6fe6ff'; ctx.fillRect(x + tw, y + 6, (w - tw) * frac, 4);
    },

    codexDetail(ctx, D, x, id, def, k, pr, app, c) {
      const pw = c ? 104 : 200, ph = c ? 92 : 170, px = D.x + D.w - pw - (c ? 12 : 20), py = D.y + (c ? 12 : 20), mw = D.x + D.w - (c ? 14 : 22) - x;
      // Marco del retrato
      UI.box(ctx, px, py, pw, ph, 10, 'rgba(8,18,36,0.7)', k ? UI.alpha(def.color, 0.3) : 'rgba(255,255,255,0.12)');
      if (!k) {
        icon(ctx, 'state:locked', px + pw / 2, py + ph / 2, c ? 34 : 56, LOCK);
        UI.text(ctx, '???', x, D.y + 18, { size: 24, bold: true, color: LOCK });
        UI.paragraph(ctx, 'Sin datos. Destruye uno para completar la entrada.', x, D.y + (c ? 50 : 60), px - x - 16, { size: c ? 12 : 14, color: '#9fb3d9' });
        return;
      }
      UI.text(ctx, def.name.toUpperCase(), x, D.y + (c ? 12 : 20), { size: c ? 17 : 24, bold: true, color: def.color, maxW: px - x - 14 });
      // Dibujo del enemigo con su forma vectorial
      ctx.save();
      ctx.translate(px + pw / 2, py + ph / 2);
      const sc = (c ? 24 : 40) / def.radius;
      ctx.scale(sc, sc);
      ctx.rotate(-Math.PI / 2);
      (G.EnemyShapes[def.shape] || G.EnemyShapes.blob)(ctx, { def, radius: def.radius, ab: {}, x: 0, markOn: false }, def.color, app.time);
      ctx.restore();
      const dmg = def.weapon ? `${def.weapon.dmg} por disparo` : def.contactDmg ? `${def.contactDmg} por contacto` : 'especial';
      const hull = def.boss ? def.boss.parts.filter((q) => q.role === 'core').reduce((n, q) => n + G.data.enemies[q.type].hp, 0) : def.hp;   // jefes: suma de núcleos
      const stats = [['upg:hull', 'Casco', hull, '#5dff8a'], ['speed', 'Velocidad', def.speed, '#ffe38f'], ['damage', 'Daño', dmg, '#ff8a6a'], ['credits', 'Créditos', def.credits, C.gold], ['kills', 'Bajas', pr.data.codex[id], '#e8f0ff']];
      let y = D.y + (c ? 36 : 62);
      const lh = c ? 15 : 25;
      for (const [ic, a, b, col] of stats) {
        icon(ctx, ic, x + 8, y + lh / 2, c ? 13 : 17, col);
        UI.text(ctx, a, x + 24, y + lh / 2 + 1, { size: c ? 11 : 13, color: '#9fb3d9', baseline: 'middle' });
        UI.text(ctx, String(b), x + (c ? 100 : 124), y + lh / 2 + 1, { size: c ? 11 : 13, bold: true, color: '#e8f0ff', baseline: 'middle', maxW: px - x - (c ? 110 : 134) });
        y += lh;
      }
      y = Math.max(y, py + ph) + (c ? 6 : 18);
      ctx.fillStyle = 'rgba(110,230,255,0.16)'; ctx.fillRect(x, y - (c ? 3 : 8), mw, 1);
      UI.paragraph(ctx, G.data.codex[id], x, y + 2, mw, { size: c ? 12 : 15, maxH: D.y + D.h - y - 10 });
    },

    // --- Pestaña BITÁCORAS: textos desbloqueados con objetos (G.data.logs) ---
    logs(app, A, W) {
      const ids = Object.keys(G.data.logs), got = app.progress.data.logs || {}, rowH = rowOf(A.c, 38, 28), c = A.c;
      const listW = Math.min(320, Math.floor(A.w * 0.32)), cur = app.sel.log || ids[0], nGot = ids.filter((id) => got[id]).length;
      W.push(deco((ctx) => this.listCount(ctx, `Recuperadas: ${nGot}/${ids.length}`, nGot / ids.length, A.x, A.y, listW)));
      const rows = this.listRows(app, 'logs', ids.length, A.h - 40, rowH);
      for (let i = rows.start; i < rows.end; i++) {
        const id = ids[i];
        W.push({ x: A.x, y: A.y + 22 + (i - rows.start) * rowH, w: listW, h: rowH - 4, selected: cur === id,
          onClick: () => { app.sel.log = id; },
          draw: (ctx, w, hover) => this.row(ctx, w, hover, { icon: got[id] ? 'tab:logs' : 'state:locked', label: got[id] ? G.data.logs[id].title : '???', right: got[id] ? '' : '—', color: got[id] ? '#e8f0ff' : LOCK }) });
      }
      this.scrollHint(W, A.x, A.y + A.h - 14, listW, rows, A.y + 22, ids.length);
      const L = G.data.logs[cur], D = { x: A.x + listW + 20, y: A.y, w: A.w - listW - 20, h: A.h };
      W.push(deco((ctx) => {
        UI.panel(ctx, D.x, D.y, D.w, D.h);
        clipped(ctx, D.x, D.y, D.w, D.h, () => {
          const k = got[cur], pad = c ? 14 : 24, bs = c ? 28 : 46, x = D.x + pad, y = D.y + (c ? 10 : 20), mw = Math.min(D.w - 2 * pad, 760);
          badge(ctx, k ? 'tab:logs' : 'state:locked', x + bs / 2, y + bs / 2, bs, k ? '#6fe6ff' : '#5a6478');
          UI.text(ctx, k ? L.title.toUpperCase() : '???', x + bs + 12, y + bs / 2 + 1, { size: c ? 15 : 21, bold: true, color: k ? '#6fe6ff' : '#5a6478', baseline: 'middle', maxW: D.w - 2 * pad - bs - 12 });
          const ty = y + bs + (c ? 8 : 20);
          UI.paragraph(ctx, k ? L.text : 'Bitácora sin recuperar. ' + (L.hint || ''), x, ty, mw, { size: c ? 12 : 15, color: k ? '#e8f0ff' : '#9fb3d9', maxH: D.y + D.h - ty - 6 });
        });
      }));
    },

    // --- Pestaña CONTROLES: reasignar teclas (clic en una acción y pulsar la nueva tecla) ---
    keyIcon: { up: 'up', down: 'down', left: 'left', right: 'right', missile: 'weapon:missile', boost: 'sys:boost', teleport: 'sys:teleport', shield: 'sys:activeShield', drones: 'weapon:drone', scan: 'scan', asil: 'asil', map: 'map', hint: 'help' },
    controls(app, A, W) {
      if (touch()) {
        const L = [
          ['sys:dash', 'Joystick izquierdo', 'mover. Hasta el borde: mini-impulso o boost.'],
          ['upg:weapons', 'Joystick derecho', 'apuntar y disparar. Hasta el borde: misiles o rayo.'],
          ['scan', 'SCAN', 'pulso de escaneo.'],
          ['weapon:drone', 'VANT', 'activa o para el ataque automático de los vants.'],
          ['sys:activeShield', 'Otros botones', 'los sistemas de la nave equipada (salto, escudo, especial) y Asil.'],
          ['radar', 'Radar', 'tócalo para abrir el mapa grande.'],
          ['touch', 'Tocar la pantalla', 'pasar al siguiente mensaje de radio.'],
        ];
        W.push(deco((ctx) => {
          UI.panel(ctx, A.x, A.y, A.w, A.h);
          const lh = Math.min(46, Math.floor((A.h - 16) / L.length));
          L.forEach(([ic, a, b], i) => {
            const cy = A.y + 8 + (i + 0.5) * lh;
            if (i) { ctx.fillStyle = 'rgba(110,230,255,0.1)'; ctx.fillRect(A.x + 14, cy - lh / 2, A.w - 28, 1); }
            icon(ctx, ic, A.x + 28, cy, Math.min(26, lh - 8), '#6fe6ff');
            UI.text(ctx, a, A.x + 52, cy + 1, { size: 14, bold: true, color: '#6fe6ff', baseline: 'middle', maxW: 150 });
            UI.text(ctx, b, A.x + 212, cy + 1, { size: 14, baseline: 'middle', maxW: A.w - 226 });
          });
        }));
        return;
      }
      const pr = app.progress, K = G.Keys, c = A.c, rowH = c ? 28 : 38, colW = Math.min(640, Math.floor((A.w - 20) / 2)), half = Math.ceil(K.actions.length / 2);
      const stop = () => { app.input.capture = null; app.rebind = null; };
      K.actions.forEach(([id, name], i) => {
        const col = i < half ? 0 : 1, row = col ? i - half : i, waiting = app.rebind === id;
        W.push({ x: A.x + col * (colW + 20), y: A.y + row * rowH, w: colW, h: rowH - 4, selected: waiting,
          onClick: () => {
            if (waiting) { stop(); return; }
            stop();
            app.rebind = id;
            app.input.capture = (code) => {
              app.rebind = null;
              if (K.reserved.has(code)) { app.notify(`${K.label(code)} está reservada: elige otra tecla`, '#ff8a6a'); return; }
              K.set(id, code); pr.setOption('keys', K.save());
              G.Audio.play('ui');
            };
          },
          draw: (ctx, w, hover) => {
            this.row(ctx, w, hover, { icon: this.keyIcon[id] || 'tab:controls', iconColor: waiting ? '#ffd36b' : '#6fe6ff', label: name, color: waiting ? '#ffd36b' : '#e8f0ff' });
            // Tecla dibujada como tal
            const t = waiting ? 'pulsa una tecla…' : K.label(K.code(id)), kc = waiting ? '#ffd36b' : K.map[id] ? '#6fe6ff' : '#e8f0ff', kh = w.h - 8;
            ctx.font = UI.font(12, true);
            const kw = Math.max(kh + 6, ctx.measureText(t).width + 16), kx = w.x + w.w - kw - 8, ky = w.y + 4;
            ctx.fillStyle = 'rgba(255,255,255,0.09)'; ctx.fillRect(kx, ky, kw, kh);
            ctx.fillStyle = UI.alpha(kc, 0.45); ctx.fillRect(kx, ky + kh - 3, kw, 3);
            ctx.strokeStyle = UI.alpha(kc, 0.55); ctx.lineWidth = 1; ctx.strokeRect(kx + 0.5, ky + 0.5, kw - 1, kh - 1);
            UI.text(ctx, t, kx + kw / 2, ky + kh / 2, { size: 12, bold: true, color: kc, align: 'center', baseline: 'middle' });
          } });
      });
      const by = A.y + half * rowH + (c ? 6 : 18), bh = c ? 36 : 42;
      W.push({ x: A.x, y: by, w: c ? 240 : 280, h: bh, label: 'RESTABLECER TECLAS', icon: 'reset',
        onClick: () => { stop(); K.reset(); pr.setOption('keys', {}); app.notify('Teclas restablecidas', '#5dff8a'); } });
      W.push(deco((ctx) => {
        // En pantallas bajas la ayuda va a la derecha del botón.
        const tx = c ? A.x + 256 : A.x, ty = c ? by : by + 58, tw = A.x + A.w - tx;
        const y = UI.paragraph(ctx, 'Clic en una acción y pulsa la tecla nueva. Si ya la usaba otra acción, se intercambian (en azul: tecla cambiada).',
          tx, ty, tw, { size: c ? 11 : 13, color: '#9fb3d9', maxH: c ? 38 : undefined, lineHeight: c ? 13 : undefined });
        if (!c) UI.text(ctx, 'Fijas: Esc (pausa/atrás) · Enter (confirmar) · Tab (mapa) · Ratón: clic izq. disparar.', A.x, y + 4, { size: 12, color: '#566078' });
      }));
    },

    // --- Pestaña OPCIONES: dos columnas (partida · sonido y dificultad) ---
    options(app, A, W) {
      const pr = app.progress, o = pr.options, c = A.c, gap = c ? 12 : 20, colW = Math.min(640, Math.floor((A.w - gap) / 2)), x2 = A.x + colW + gap;
      const pad = c ? 12 : 20, bh = c ? 38 : 46, head = c ? 32 : 44, bg = c ? 6 : 12, bw = colW - 2 * pad;
      const h1 = head + 3 * bh + 2 * bg + (c ? 46 : 60), hs = head + bh + (c ? 24 : 36), hd = head + bh + (c ? 32 : 44), y2 = A.y + hs + gap;
      const wiping = app.confirm && app.confirm.id === 'wipe', steps = Math.round(o.volume * 4), volIcon = 'volume' + Math.min(3, Math.ceil(steps * 0.75));
      W.push(deco((ctx) => {
        UI.panel(ctx, A.x, A.y, colW, h1, undefined, { title: 'PARTIDA', icon: 'save' });
        UI.paragraph(ctx, app.persistent ? 'La partida se guarda sola en este navegador (localStorage).'
          : 'Este navegador no permite guardar: la partida se perderá al cerrar.', A.x + pad, A.y + h1 - (c ? 38 : 46), bw,
        { size: 12, color: app.persistent ? '#7f8aa6' : '#ff8a6a', maxH: 34 });
        UI.panel(ctx, x2, A.y, colW, hs, undefined, { title: 'SONIDO', icon: volIcon });
        const sw = Math.floor((bw - 12) / 4);   // un tramo por paso de volumen
        for (let i = 0; i < 4; i++) { ctx.fillStyle = i < steps ? '#6fe6ff' : 'rgba(255,255,255,0.1)'; ctx.fillRect(x2 + pad + i * (sw + 4), A.y + head + bh + (c ? 8 : 12), sw, 6); }
        UI.panel(ctx, x2, y2, colW, hd, undefined, { title: 'DIFICULTAD', icon: 'difficulty:' + o.difficulty });
        UI.text(ctx, `Multiplica el daño de los enemigos (ahora ×${(G.data.difficulty[o.difficulty] || G.data.difficulty.normal).enemyDmg}).`, x2 + pad, y2 + head + bh + (c ? 8 : 14), { size: 12, color: '#9fb3d9', maxW: bw });
      }));
      const X = A.x + pad, Y = (i) => A.y + head + i * (bh + bg);
      W.push({ x: X, y: Y(0), w: bw, h: bh, align: 'left', label: `AYUDA EN PANTALLA: ${o.showHint ? 'SÍ' : 'NO'}`, icon: 'help', selected: o.showHint,
        onClick: () => pr.setOption('showHint', !o.showHint) });
      W.push({ x: X, y: Y(1), w: bw, h: bh, align: 'left', label: 'MENÚ PRINCIPAL', icon: 'home', onClick: () => app.setScreen('menu') });
      W.push({ x: X, y: Y(2), w: bw, h: bh, align: 'left', color: '#ff6a6a', textColor: wiping ? '#ff6a6a' : undefined, icon: 'trash', primary: wiping,
        label: wiping ? '¿SEGURO? PULSA OTRA VEZ' : 'BORRAR PARTIDA',
        onClick: () => {
          if (!wiping) { app.confirm = { id: 'wipe', t: 4 }; return; }
          app.confirm = null;
          app.newGame();
          app.notify('Partida borrada: empiezas de cero', '#ff8a6a');
        } });
      W.push({ x: x2 + pad, y: A.y + head, w: bw, h: bh, align: 'left', label: `VOLUMEN: ${Math.round(o.volume * 100)} %`, icon: volIcon,
        onClick: () => {   // 0 → 25 → 50 → 75 → 100 → 0
          const v = Math.round(o.volume * 4) / 4, next = v >= 1 ? 0 : v + 0.25;
          pr.setOption('volume', next); G.Audio.setVolume(next); G.Audio.play('ui');
        } });
      const nd = G.data.difficultyOrder.length, dw = Math.floor((bw - 8 * (nd - 1)) / nd);
      G.data.difficultyOrder.forEach((d, i) => {
        const D = G.data.difficulty[d];
        W.push({ x: x2 + pad + i * (dw + 8), y: y2 + head, w: dw, h: bh, size: 13, label: `${D.name} ×${D.enemyDmg}`, icon: 'difficulty:' + d, color: ['#5dff8a', '#ffd36b', '#ff8a6a'][i], selected: o.difficulty === d,
          onClick: () => pr.setOption('difficulty', d) });
      });
    },
  };

  // ---------------------------------------------------------------- Resultados de una salida
  const REASON = {
    dead: ['NAVE DESTRUIDA', 'kills', '#ff6a6a'], defeat: ['MISIÓN FALLIDA', 'state:failed', '#ff6a6a'],
    victory: ['MISIÓN CUMPLIDA', 'record', '#5dff8a'], abandon: ['REGRESO AL HANGAR', 'hangar', '#6fe6ff'],
  };
  G.Screens.result = {
    layout(app, cam) {
      const r = app.result, pr = app.progress, W = [];
      const m = G.data.missionById(r.missionId), R = m && m.rewards, c = cam.viewH < 560;
      const [title, tIcon, tCol] = REASON[r.reason] || REASON.abandon;
      // Casillas: lo conseguido en la salida
      const tiles = [['time', 'Tiempo', fmtTime(r.time || 0), C.cyan], ['kills', 'Bajas', r.kills, '#ff8a6a'], ['credits', 'Créditos', `+${r.credits}`, C.gold], ['research', 'Investigación', `+${r.research} PI`, C.violet]];
      // Filas: [icono, texto, valor, color]
      const lines = [];
      if (r.reward) {
        const paid = r.reward.first || r.reward.credits;
        lines.push(['record', 'Recompensa de la misión', paid ? `+${r.reward.credits} cr · +${r.reward.research} PI` : 'ya cobrada', paid ? C.gold : C.off]);
      }
      for (const s of r.secondary || []) lines.push([s.done ? 'state:done' : 'state:failed', 'Secundario: ' + s.text, s.done ? 'cumplido' : 'sin cumplir', s.done ? C.green : '#7f8aa6']);
      for (const p of r.plans) lines.push(['plan', `Plano: ${G.data.planName(p.key)}`, p.of ? `${p.have}/${p.of}` : `×${p.have}`, C.pink]);
      if (r.record) lines.push(['record', `${r.record.best ? '¡Nuevo récord! ' : ''}Aguantaste ${fmtTime(r.record.time)} (${r.record.wave} oleadas)`, `Mejor: ${fmtTime(pr.data.records[r.record.key].time)}`, r.record.best ? C.green : C.dim]);
      if (r.reward) for (const s of r.reward.unlocked) lines.push(['ship:' + s, `Nueva nave en la tienda: ${G.data.ships[s].name}`, '', G.data.ships[s].color]);
      if (r.reward && r.reward.first && R && R.freeUpgrade) lines.push(['upg:' + R.freeUpgrade, `Mejora de ${G.data.upgrades.lines[R.freeUpgrade].name} nivel 1 gratis`, '', C.green]);
      if (r.newCodex.length) lines.push(['tab:codex', 'Códice: ' + r.newCodex.map((id) => G.data.enemies[id].name).join(', '), `+${r.newCodex.length}`, C.cyan]);
      if (r.logs && r.logs.length) lines.push(['tab:logs', 'Nueva bitácora: ' + r.logs.map((id) => G.data.logs[id].title).join(', '), '', C.cyan]);
      lines.push(['credits', 'En total', `${pr.creditsText()} cr · ${pr.researchText()} PI`, C.text]);

      const pad = c ? 16 : 30, bh = c ? 38 : 46, w = Math.min(680, cam.viewW - 24), headH = c ? 46 : 84, tileH = c ? 44 : 68, fail = r.failText ? (c ? 18 : 26) : 0;
      const fixed = headH + fail + tileH + bh + (c ? 26 : 48), maxH = cam.viewH - (c ? 12 : 40);
      const lh = Math.max(13, Math.min(c ? 22 : 30, Math.floor((maxH - fixed) / lines.length)));   // con muchas filas, más apretadas
      const h = Math.min(maxH, fixed + lines.length * lh), x = cam.viewW / 2 - w / 2, y = cam.viewH / 2 - h / 2;
      W.push(deco((ctx) => {
        UI.panel(ctx, x, y, w, h, UI.alpha(tCol, 0.5));
        UI.cut(ctx, x + 1, y + 1, w - 2, headH - 1, 12);
        ctx.fillStyle = UI.alpha(tCol, 0.1); ctx.fill();
        const bs = c ? 36 : 60, hx = x + pad + bs + 14, hw = x + w - pad - hx;
        badge(ctx, tIcon, x + pad + bs / 2, y + headH / 2, bs, tCol);
        UI.text(ctx, title, hx, y + headH * (c ? 0.34 : 0.36), { size: c ? 19 : 28, bold: true, color: tCol, baseline: 'middle', maxW: hw });
        if (m) UI.text(ctx, m.title, hx, y + headH * (c ? 0.76 : 0.72), { size: c ? 12 : 14, color: '#9fb3d9', baseline: 'middle', maxW: hw });
        let yy = y + headH + (c ? 6 : 12);
        if (fail) { UI.text(ctx, r.failText, x + pad, yy + fail / 2 - 2, { size: c ? 12 : 14, color: '#ff8a6a', baseline: 'middle', maxW: w - 2 * pad }); yy += fail; }
        const g = 8, tw = (w - 2 * pad - 3 * g) / 4;
        tiles.forEach(([ic, k, v, col], i) => {
          const tx = x + pad + i * (tw + g);
          UI.box(ctx, tx, yy, tw, tileH, 7, UI.alpha(col, 0.07), UI.alpha(col, 0.3));
          icon(ctx, ic, tx + (c ? 15 : 22), yy + tileH / 2, c ? 18 : 26, col);
          const lx = tx + (c ? 28 : 42), lw = tw - (c ? 32 : 48);
          UI.text(ctx, k, lx, yy + tileH * 0.3, { size: c ? 10 : 12, color: '#9fb3d9', baseline: 'middle', maxW: lw, min: 8 });
          UI.text(ctx, String(v), lx, yy + tileH * 0.68, { size: c ? 14 : 18, bold: true, color: col, baseline: 'middle', maxW: lw });
        });
        yy += tileH + (c ? 5 : 12);
        const size = Math.min(c ? 12 : 14, lh - 2);
        lines.forEach(([ic, a, b, col], i) => {
          const cy = yy + lh / 2;
          if (i) { ctx.fillStyle = 'rgba(110,230,255,0.08)'; ctx.fillRect(x + pad, yy, w - 2 * pad, 1); }
          icon(ctx, ic, x + pad + 8, cy, Math.min(17, lh - 3), col);
          UI.text(ctx, b, x + w - pad, cy + 1, { size, bold: true, align: 'right', color: col, baseline: 'middle' });
          const vw = b ? ctx.measureText(b).width + 12 : 0;
          UI.text(ctx, a, x + pad + 24, cy + 1, { size, color: C.soft, baseline: 'middle', maxW: w - 2 * pad - 24 - vw });
          yy += lh;
        });
      }));
      W.push({ x: x + w / 2 - 130, y: y + h - bh - (c ? 8 : 16), w: 260, h: bh, label: 'CONTINUAR', icon: 'play', primary: true, onClick: () => app.leaveResult() });
      return W;
    },
    update(app) {
      if (app.input.pressed('Enter') || app.input.pressed('Escape')) app.leaveResult();
    },
  };

  // ---------------------------------------------------------------- Créditos finales (tras la misión 17)
  G.Screens.credits = {
    lines: [
      ['ESCAPE FROM DARKSPACE', 34, '#6fe6ff'], ['', 20], ['FIN', 22, '#ffd36b'], ['', 30],
      ['La puerta del Espacio Oscuro se ha cerrado.', 16], ['Los Incursores, y quienes fueron antes de serlo, descansan.', 16], ['', 24],
      ['Piloto', 14, '#9fb3d9'], ['Tú', 20], ['', 18],
      ['Comandante Ofelia', 14, '#9fb3d9'], ['Dra. Okafor · Dr. Vidal', 18], ['', 18],
      ['Asil, emisario de la luz', 14, '#9fb3d9'], ['Hijos de la luz, hasta pronto', 18], ['', 18],
      ['Hecho con HTML5 Canvas y JavaScript puro', 14, '#9fb3d9'], ['', 40],
      ['Gracias por jugar', 24, '#ffd36b'],
    ],
    layout(app, cam) {
      const W = [], c = UI.compact(cam), bh = c ? 38 : 44, bar = bh + (c ? 16 : 28), top = cam.viewH - bar;
      W.push(deco((ctx) => {
        clipped(ctx, 0, 0, cam.viewW, top, () => {
          let y = cam.viewH - (app.creditsT || 0) * 40;
          for (const [t, size, color] of this.lines) {
            // Se desvanece al acercarse a los bordes
            const edge = Math.min(y, top - y - size) / 70;
            if (t && edge > 0) {
              ctx.save();
              ctx.globalAlpha = Math.min(1, edge);
              UI.text(ctx, t, cam.viewW / 2, y, { size, bold: size > 20, color: color || '#e8f0ff', align: 'center', maxW: cam.viewW - 32 });
              if (size > 30) { ctx.fillStyle = '#6fe6ff'; ctx.fillRect(cam.viewW / 2 - 40, y + size + 12, 80, 2); }
              ctx.restore();
            }
            y += size * 1.7;
          }
        });
        ctx.fillStyle = 'rgba(4,10,22,0.7)'; ctx.fillRect(0, top, cam.viewW, bar);
        ctx.fillStyle = 'rgba(110,230,255,0.35)'; ctx.fillRect(0, top, cam.viewW, 1);
      }));
      const bw = Math.min(260, cam.viewW - 32);
      W.push({ x: cam.viewW - bw - (c ? 16 : 24), y: top + (bar - bh) / 2, w: bw, h: bh, label: 'VOLVER AL HANGAR', icon: 'hangar', onClick: () => app.setScreen('hangar') });
      return W;
    },
    update(app, dt) { app.creditsT = (app.creditsT || 0) + dt; },
  };

  // ---------------------------------------------------------------- Menú de pausa (sobre la partida)
  G.Screens.pause = {
    layout(app, cam) {
      const g = app.game, low = cam.viewH < 500, w = Math.min(460, cam.viewW - 24), pad = low ? 16 : 24, bh = low ? 40 : 46;
      const secs = (g.mission && g.mission.secondary) || [], o = g.objective, m = G.data.missionById(app.missionId);
      const headH = low ? 48 : 70, objH = o ? (low ? 42 : 58) : 0, secH = secs.length * (low ? 16 : 20), tileH = low ? 30 : 40;
      const h = headH + objH + secH + tileH + 2 * bh + (low ? 38 : 60), x = cam.viewW / 2 - w / 2, y = Math.max(6, (cam.viewH - h) / 2);
      const bx = x + pad, bw = w - 2 * pad, by = y + h - 2 * bh - (low ? 20 : 34);
      return [
        deco((ctx) => {
          UI.panel(ctx, x, y, w, h, 'rgba(110,230,255,0.45)');
          const bs = low ? 34 : 48;
          badge(ctx, 'pause', bx + bs / 2, y + headH / 2 + 2, bs, '#6fe6ff');
          UI.text(ctx, 'PAUSA', bx + bs + 12, y + headH * 0.38, { size: low ? 19 : 26, bold: true, color: '#e8f0ff', baseline: 'middle' });
          UI.text(ctx, (m ? m.title : '') + (touch() ? '' : '  ·  Esc para continuar'), bx + bs + 12, y + headH * 0.76, { size: low ? 11 : 13, color: '#9fb3d9', baseline: 'middle', maxW: bw - bs - 12 });
          let yy = y + headH + 2;
          if (o) {
            icon(ctx, 'objective', bx + 9, yy + 10, 18, '#ffe24a');
            UI.paragraph(ctx, G.Touch ? G.Touch.text(o.text) : o.text, bx + 26, yy + 2, bw - 26, { size: low ? 12 : 14, color: '#ffe24a', maxH: objH - 6 });
            yy += objH;
          }
          for (const s of secs) {
            const col = s.done ? C.green : s.failed ? '#7a6a6a' : '#b0bcd8';
            icon(ctx, s.done ? 'state:done' : s.failed ? 'state:failed' : 'secondary', bx + 9, yy + 7, 13, col);
            UI.text(ctx, s.def.text, bx + 26, yy + 8, { size: 12, color: col, baseline: 'middle', maxW: bw - 26 });
            yy += low ? 16 : 20;
          }
          const tw = bw / 4;
          [['time', fmtTime(g.time || 0), C.cyan], ['kills', g.kills, '#ff8a6a'], ['credits', `+${g.credits}`, C.gold], ['research', `+${g.research}`, C.violet]].forEach(([ic, v, col], i) => {
            icon(ctx, ic, bx + i * tw + 9, yy + tileH / 2, 17, col);
            UI.text(ctx, String(v), bx + i * tw + 24, yy + tileH / 2 + 1, { size: 14, bold: true, color: col, baseline: 'middle', maxW: tw - 28 });
          });
        }),
        { x: bx, y: by, w: bw, h: bh, label: 'CONTINUAR', icon: 'play', primary: true, onClick: () => { app.game.state = 'playing'; } },
        { x: bx, y: by + bh + (low ? 8 : 12), w: bw, h: bh, label: 'VOLVER AL HANGAR', icon: 'hangar', onClick: () => app.endSortie('abandon') },
      ];
    },
  };
})();
