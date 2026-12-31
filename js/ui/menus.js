// Pantallas de menú (DISENO.md 7): menú principal, hangar (misiones, naves, mejoras, códice, opciones),
// resultados de una salida y menú de pausa. Cada pantalla tiene layout(app, cam) -> widgets (ver G.UI)
// y opcionalmente update(app, dt) para el teclado.
G.Screens = {};

(function () {
  const UI = G.UI;
  // Widget solo decorativo (no recibe clics).
  const deco = (draw) => ({ x: 0, y: 0, w: 0, h: 0, draw: (ctx) => draw(ctx) });
  const fmtTime = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
  const stateColor = { done: '#5dff8a', available: '#e8f0ff', locked: '#5a6478', owned: '#5dff8a', buyable: '#ffd36b' };

  const touch = () => !!(G.Touch && G.Touch.active);
  const rowOf = (c, normal, compact) => (touch() ? Math.max(36, normal) : c ? compact : normal);   // filas que se aciertan con el dedo

  // ---------------------------------------------------------------- Menú principal
  G.Screens.menu = {
    layout(app, cam) {
      const W = [], cx = cam.viewW / 2, low = cam.viewH < 520, bw = Math.min(300, cam.viewW - 40), bh = low ? 40 : 46;
      const cy = low ? cam.viewH * 0.5 + 10 : cam.viewH / 2;   // en pantallas bajas el bloque sube
      const titleY = low ? Math.max(12, cy - 150) : cy - 170;
      W.push(deco((ctx) => {
        UI.text(ctx, 'ESCAPE FROM DARKSPACE', cx, titleY, { size: Math.min(46, cam.viewW / 18, cam.viewH / 9), bold: true, color: '#e8f0ff', align: 'center' });
        UI.paragraph(ctx, 'Los Incursores del Espacio Oscuro han llegado desde el cinturón de Kuiper.', cx, titleY + Math.min(62, cam.viewH / 7),
          cam.viewW - 40, { size: cam.viewW < 700 ? 13 : 15, color: '#9fb3d9', align: 'center' });
        UI.text(ctx, 'v0.6 · Fase 6 (motor de misiones y Acto I)', cx, cam.viewH - (low ? 18 : 30), { size: 11, color: '#566078', align: 'center' });
      }));
      if (app.confirm && app.confirm.id === 'newGame') {
        W.push(deco((ctx) => UI.text(ctx, 'Se borrará la partida guardada. ¿Empezar de cero?', cx, cy - 40,
          { size: 15, color: '#ffae4a', align: 'center' })));
        const hw = Math.min(bw, (cam.viewW - 60) / 2);
        W.push({ x: cx - hw - 10, y: cy, w: hw, h: bh, label: 'SÍ, PARTIDA NUEVA', color: '#ff6a6a',
          onClick: () => { app.confirm = null; app.newGame(); } });
        W.push({ x: cx + 10, y: cy, w: hw, h: bh, label: 'CANCELAR', onClick: () => { app.confirm = null; } });
        return W;
      }
      let y = cy - 30;
      if (app.hasSave) {
        W.push({ x: cx - bw / 2, y, w: bw, h: bh, label: 'CONTINUAR', onClick: () => app.continueGame() });
        y += bh + 14;
      }
      W.push({ x: cx - bw / 2, y, w: bw, h: bh, label: 'PARTIDA NUEVA',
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
      return c ? { c, m, titleY: 10, title: 17, money: 15, subY: 32, tabY: 50, tabH: 30, top: 88, bottom: 26 }
        : { c, m, titleY: 22, title: 22, money: 20, subY: 46, tabY: 72, tabH: 36, top: 124, bottom: 44 };
    },
    area(cam) { const D = this.dims(cam); return { x: D.m, y: D.top, w: cam.viewW - 2 * D.m, h: cam.viewH - D.top - D.bottom, c: D.c }; },

    layout(app, cam) {
      const W = [], pr = app.progress, d = pr.data, Dm = this.dims(cam);
      W.push(deco((ctx) => {
        UI.text(ctx, cam.viewW < 900 ? 'HANGAR' : 'HANGAR · MÓDULO KINSA', Dm.m, Dm.titleY, { size: Dm.title, bold: true, color: '#e8f0ff' });
        UI.text(ctx, cam.viewW < 900 ? `${pr.creditsText()} CR · ${pr.researchText()} PI` : `CRÉDITOS ${pr.creditsText()}   ·   INVESTIGACIÓN ${pr.researchText()} PI`,
          cam.viewW - Dm.m, Dm.titleY - 4, { size: Dm.money, bold: true, color: '#ffd36b', align: 'right' });
        const stock = Object.keys(d.plans).filter((k) => d.plans[k] > 0).map((k) => `${G.data.planName(k)} ×${d.plans[k]}`);
        UI.text(ctx, `Nave: ${G.data.ships[d.currentShip].name}   ·   Planos: ${G.devUnlimited ? 'ilimitados (desarrollador)' : stock.length ? stock.slice(0, 4).join(' · ') + (stock.length > 4 ? ' …' : '') : 'ninguno'}`,
          cam.viewW - Dm.m, Dm.subY, { size: Dm.c ? 11 : 12, color: '#9fb3d9', align: 'right' });
        let help = touch() ? '' : 'Esc menú principal';   // en táctil: OPCIONES > MENÚ PRINCIPAL
        // #dev
        if (G.dev) help = 'Pruebas: F8 completar la misión seleccionada · F9 +1000 créditos y +100 PI     ·     ' + help;
        // #/dev
        UI.text(ctx, help, Dm.m, cam.viewH - (Dm.c ? 18 : 26), { size: Dm.c ? 10 : 11, color: '#566078' });
      }));
      const n = this.tabs.length, gap = Dm.c ? 6 : 8, tw = Math.min(148, Math.floor((cam.viewW - 2 * Dm.m - gap * (n - 1)) / n));
      this.tabs.forEach(([id, name], i) => {
        W.push({ x: Dm.m + i * (tw + gap), y: Dm.tabY, w: tw, h: Dm.tabH, size: tw < 120 ? 12 : 14, label: name, selected: app.tab === id, onClick: () => app.setTab(id) });
      });
      this[app.tab](app, this.area(cam), W);
      return W;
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

    row(ctx, w, hover, label, right, color) {
      ctx.save();
      ctx.fillStyle = w.selected ? 'rgba(110,230,255,0.2)' : hover ? 'rgba(110,230,255,0.1)' : 'rgba(8,16,32,0.8)';
      ctx.fillRect(w.x, w.y, w.w, w.h);
      if (w.selected) { ctx.strokeStyle = '#6fe6ff'; ctx.strokeRect(w.x + 0.5, w.y + 0.5, w.w - 1, w.h - 1); }
      ctx.font = UI.font(12);
      const room = w.w - 26 - (right ? ctx.measureText(right).width : 0);
      let size = 13;
      for (ctx.font = UI.font(size, w.selected); size > 8 && ctx.measureText(label).width > room;) ctx.font = UI.font(--size, w.selected);   // que no pise el texto de la derecha
      UI.text(ctx, label, w.x + 10, w.y + w.h / 2, { size, bold: w.selected, color, baseline: 'middle' });
      if (right) UI.text(ctx, right, w.x + w.w - 10, w.y + w.h / 2, { size: 12, color, align: 'right', baseline: 'middle' });
      ctx.restore();
    },

    scrollHint(W, x, y, w, rows) {
      if (rows.max === 0) return;
      W.push(deco((ctx) => UI.text(ctx, `▲▼ ${touch() ? 'desliza' : 'rueda del ratón'} (${rows.start + 1}–${rows.end})`, x + w, y, { size: 11, color: '#566078', align: 'right' })));
    },

    // --- Pestaña MISIONES ---
    missions(app, A, W) {
      const pr = app.progress, ids = ['sim', ...G.data.campaign.map((m) => m.id)];
      const listW = Math.min(440, Math.floor(A.w * 0.42)), rowH = rowOf(A.c, 30, 26);
      const rows = this.listRows(app, 'missions', ids.length, A.h - 18, rowH);
      for (let i = rows.start; i < rows.end; i++) {
        const id = ids[i], m = G.data.missionById(id), st = pr.missionState(id);
        const mark = st === 'done' ? '✓' : st === 'locked' ? '—' : id === 'sim' ? '∞' : '●';
        W.push({ x: A.x, y: A.y + (i - rows.start) * rowH, w: listW, h: rowH - 4, selected: app.sel.mission === id,
          onClick: () => { app.sel.mission = id; },
          draw: (ctx, w, hover) => this.row(ctx, w, hover, `${m.label.padStart(3)}  ${m.title}`, mark,
            id === 'sim' ? '#6fe6ff' : stateColor[st]) });
      }
      this.scrollHint(W, A.x, A.y + A.h - 14, listW, rows);

      const id = app.sel.mission, m = G.data.missionById(id), st = pr.missionState(id);
      const D = { x: A.x + listW + 20, y: A.y, w: A.w - listW - 20, h: A.h };
      const c = A.c, pad = c ? 14 : 20, bh = c ? 36 : 42, bw = Math.min(230, D.w - 2 * pad);
      const by = D.y + D.h - bh - (c ? 12 : 18);
      W.push(deco((ctx) => {
        UI.panel(ctx, D.x, D.y, D.w, D.h);
        const x = D.x + pad, mw = D.w - 2 * pad;
        ctx.save();
        UI.clip(ctx, D.x, D.y, D.w, by - D.y - 4);   // el texto nunca pisa el botón
        let y = D.y + (c ? 12 : 18);
        const head = id === 'sim' ? 'ENTRENAMIENTO' : G.data.actNames[m.act] + (m.kind === 'rest' ? ' · Misión de descanso' : '');
        UI.text(ctx, head, x, y, { size: c ? 11 : 12, color: '#9fb3d9' }); y += c ? 16 : 20;
        UI.text(ctx, id === 'sim' ? m.title : `${m.label}. ${m.title}`, x, y, { size: c ? 17 : 22, bold: true, color: '#e8f0ff' }); y += c ? 26 : 38;
        y = UI.paragraph(ctx, m.desc, x, y, mw, { size: c ? 12 : 14 }) + (c ? 6 : 12);
        UI.text(ctx, `Nivel de amenaza: ${id === 'sim' || m.level === 'progress' ? pr.simLevel() : m.level}`, x, y, { size: c ? 12 : 13, color: '#9fb3d9' }); y += c ? 18 : 22;
        if (id !== 'sim') {
          y = UI.paragraph(ctx, 'Recompensa: ' + this.rewardText(pr, m), x, y, mw, { size: c ? 12 : 13, color: '#ffd36b' }) + 4;
          const stText = st === 'done' ? 'Completada' : st === 'available' ? 'Disponible'
            : `Bloqueada: completa antes la misión ${G.data.missionById(m.requires[0]).label}`;
          UI.text(ctx, 'Estado: ' + stText, x, y, { size: c ? 12 : 13, color: stateColor[st] }); y += 22;
        }
        if (!app.canLaunch(id) && st !== 'locked') {
          UI.paragraph(ctx, 'Esta misión todavía no tiene contenido jugable.', x, Math.max(y, by - 30), mw, { size: 12, color: '#ffae4a' });
        }
        ctx.restore();
        if (D.w - 2 * pad - bw >= 240) {
          UI.text(ctx, `Nave: ${G.data.ships[pr.data.currentShip].name} (cámbiala en NAVES)`, x + bw + 30, by + bh / 2,
            { size: 12, color: '#9fb3d9', baseline: 'middle' });
        }
      }));
      W.push({ x: D.x + pad, y: by, w: bw, h: bh, label: 'LANZAR', enabled: app.canLaunch(id),
        onClick: () => app.startSortie(id) });
      // #dev
      if (G.dev && (G.data.missionDefs[id] || {}).devLaunch) {
        W.push({ x: D.x + pad + (D.w - 2 * pad >= 2 * bw + 10 ? bw + 10 : 0), y: D.w - 2 * pad >= 2 * bw + 10 ? by : by - bh - 6, w: bw, h: bh,
          label: 'LANZAR (DESARROLLADOR)', color: '#ff7ab0', onClick: () => app.startSortie(id, { dev: true }) });
      }
      // #/dev
    },

    rewardText(pr, m) {
      const R = m.rewards || {}, parts = [];
      if (m.rewardNote) return m.rewardNote;
      if (pr.rewardCredits(m)) parts.push(`${pr.rewardCredits(m)} créditos`);
      if (pr.rewardResearch(m) && m.kind !== 'sim') parts.push(`${pr.rewardResearch(m)} PI de investigación`);
      if (R.freeUpgrade) parts.push(`mejora de ${G.data.upgrades.lines[R.freeUpgrade].name} nivel 1 gratis`);
      const ships = G.data.shipOrder.filter((s) => (G.data.ships[s].unlock || {}).mission === m.id).map((s) => G.data.ships[s].name);
      if (ships.length) parts.push('desbloquea ' + ships.join(' y '));
      if (R.flags && R.flags.asil) parts.push('invocación de Asil');
      if (!parts.length) parts.push('historia');
      return parts.join(', ') + (pr.isDone(m.id) && !m.repeatable ? ' (ya conseguida)' : '');
    },

    // --- Pestaña NAVES ---
    ships(app, A, W) {
      const pr = app.progress, ids = G.data.shipOrder;
      const listW = Math.min(380, Math.floor(A.w * 0.36)), rowH = A.c ? rowOf(true, 32, 32) : 44;
      const rows = this.listRows(app, 'ships', ids.length, A.h - 18, rowH);
      for (let i = rows.start; i < rows.end; i++) {
        const id = ids[i], s = G.data.ships[id], st = pr.shipState(id);
        const right = id === pr.data.currentShip ? 'EQUIPADA' : st === 'owned' ? 'EN PROPIEDAD' : st === 'buyable' ? G.data.costText(pr.shipCost(id)) : 'BLOQUEADA';
        W.push({ x: A.x, y: A.y + (i - rows.start) * rowH, w: listW, h: rowH - 6, selected: app.sel.ship === id,
          onClick: () => { app.sel.ship = id; },
          draw: (ctx, w, hover) => {
            this.row(ctx, w, hover, s.name, right, stateColor[st]);
            ctx.fillStyle = s.color; ctx.fillRect(w.x + 2, w.y + 4, 3, w.h - 8);
          } });
      }
      this.scrollHint(W, A.x, A.y + A.h - 14, listW, rows);

      const id = app.sel.ship, def = G.data.ships[id], st = pr.shipState(id);
      const ship = app.previewShip(id, pr.owns(id) ? pr.upgradesOf(id) : null), price = pr.shipCost(id);
      const D = { x: A.x + listW + 20, y: A.y, w: A.w - listW - 20, h: A.h };
      const c = A.c, pad = c ? 14 : 20, bh = c ? 36 : 42, by = D.y + D.h - bh - (c ? 12 : 18), bw = Math.min(c ? 260 : 230, D.w - 2 * pad);
      W.push(deco((ctx) => {
        UI.panel(ctx, D.x, D.y, D.w, D.h);
        const x = D.x + pad;
        if (c) {
          // Compacta: nave pequeña arriba a la derecha y estadísticas en columnas.
          UI.text(ctx, def.name.toUpperCase(), x, D.y + 12, { size: 18, bold: true, color: def.color });
          this.drawShip(ctx, ship, D.x + D.w - 50, D.y + 44, app.time, 1.9);
          ctx.save();
          UI.clip(ctx, D.x, D.y, D.w, by - D.y - 4);
          let y = UI.paragraph(ctx, def.desc, x, D.y + 38, D.w - 2 * pad - 90, { size: 12, color: '#b0bcd8' }) + 6;
          const stats = this.shipStats(def, ship), lh = 16;
          const planY = by - 54, rows = Math.max(1, Math.floor((planY - 20 - y) / lh));
          const cols = Math.ceil(stats.length / rows), colW = Math.floor((D.w - 2 * pad) / Math.max(1, cols));
          stats.forEach(([k, v], i) => {
            const cx = x + Math.floor(i / rows) * colW, cy = y + (i % rows) * lh;
            UI.text(ctx, k, cx, cy, { size: 12, color: '#9fb3d9' });
            UI.text(ctx, String(v), cx + Math.min(110, colW * 0.55), cy, { size: 12, bold: true, color: '#e8f0ff' });
          });
          y += Math.min(rows, stats.length) * lh + 2;
          const sys = Object.keys(def.systems).map((k) => G.data.systemNames[k]);
          UI.text(ctx, 'Sistemas: ' + (sys.length ? sys.join(', ') : 'ninguno'), x, y, { size: 12 });
          if (price.need && st !== 'owned') {
            UI.text(ctx, `Planos ${price.used}/${price.need} · ${price.required ? 'obligatorios' : 'opcionales'}`, x, planY, { size: 12, color: '#ff9ad5' });
          }
          ctx.restore();
          let note = '';
          if (st === 'locked') note = 'Bloqueada · ' + pr.shipLock(id);
          else if (st === 'buyable' && !pr.canAfford(price)) note = `Te faltan ${pr.missing(price)}`;
          if (note) {
            ctx.save(); UI.clip(ctx, x + bw + 12, by, D.x + D.w - pad - (x + bw + 12), bh);
            UI.paragraph(ctx, note, x + bw + 12, by + 2, D.x + D.w - pad - (x + bw + 12), { size: 11, color: '#ffae4a' });
            ctx.restore();
          }
          return;
        }
        UI.text(ctx, def.name.toUpperCase(), x, D.y + 18, { size: 24, bold: true, color: def.color });
        UI.paragraph(ctx, def.desc, x, D.y + 52, D.w - 220, { size: 13, color: '#b0bcd8' });
        this.drawShip(ctx, ship, D.x + D.w - 100, D.y + 90, app.time);

        const sys = Object.keys(def.systems).map((k) => G.data.systemNames[k]);
        const stats = this.shipStats(def, ship);
        const lh = D.h < 520 ? 17 : 21; // ventanas bajas: tabla más apretada para no tocar el botón
        let y = D.y + (D.h < 520 ? 140 : 160);
        for (const [k, v] of stats) {
          UI.text(ctx, k, x, y, { size: 13, color: '#9fb3d9' });
          UI.text(ctx, String(v), x + 140, y, { size: 13, bold: true, color: '#e8f0ff' });
          y += lh;
        }
        UI.paragraph(ctx, 'Sistemas: ' + (sys.length ? sys.join(', ') : 'ninguno'), x, y + 6, D.w - 40, { size: 13 });
        if (pr.owns(id) && Object.values(pr.upgradesOf(id)).some((n) => n > 0)) {
          UI.text(ctx, '(con tus mejoras)', x + 240, D.y + (D.h < 520 ? 140 : 160), { size: 11, color: '#566078' });
        }
        if (price.need && st !== 'owned') {
          UI.text(ctx, price.required ? `Planos ${price.used}/${price.need} · obligatorios` : `Planos ${price.used}/${price.need} · opcionales (sin ellos, hasta ×${1 + G.data.plans.shipPenalty})`,
            x, D.y + D.h - 82, { size: 13, color: '#ff9ad5' });
        }
        let note = '';
        if (st === 'locked') note = 'Bloqueada · ' + pr.shipLock(id);
        else if (st === 'buyable' && !pr.canAfford(price)) note = `Te faltan ${pr.missing(price)}`;
        if (note) UI.text(ctx, note, x + 260, D.y + D.h - 39, { size: 13, color: '#ffae4a', baseline: 'middle' });
      }));
      this.shipSlots(app, D, by, pad, c, W);
      const bx = D.x + pad;
      if (st === 'owned') {
        const cur = id === pr.data.currentShip;
        W.push({ x: bx, y: by, w: bw, h: bh, label: cur ? 'EQUIPADA' : 'EQUIPAR', enabled: !cur,
          onClick: () => { pr.equip(id); app.notify(`${def.name} equipada`, def.color); } });
      } else {
        W.push({ x: bx, y: by, w: bw, h: bh, label: st === 'locked' ? 'BLOQUEADA' : `COMPRAR · ${G.data.costText(price)}`,
          enabled: pr.canBuyShip(id), color: '#ffd36b',
          onClick: () => { if (pr.buyShip(id)) app.notify(`${def.name} comprada. Pulsa EQUIPAR para usarla.`, '#5dff8a', 4); } });
      }
    },

    // Slots de la pestaña NAVES: el primero es el de vants (clic: cambia entre los que tienes); el resto, vacíos.
    shipSlots(app, D, by, pad, c, W) {
      const pr = app.progress, n = G.data.shipSlots, gap = 8;
      // Normal: debajo del dibujo de la nave. Compacta: una fila encima del botón.
      const sw = c ? Math.floor((D.w - 2 * pad - gap * (n - 1)) / n) : Math.min(118, Math.floor((D.w - pad - 300 - gap * (n - 1)) / n));
      const x = c ? D.x + pad : D.x + D.w - pad - (n * sw + gap * (n - 1));
      const y = c ? by - 32 : D.y + 180, h = c ? 26 : 58;
      const unlocked = pr.dronesUnlocked(), owned = G.data.droneOrder.filter((t) => pr.droneOwned(t));
      const type = pr.data.drones.equipped, T = G.data.droneTypes[type];
      if (!c) {
        const hint = !unlocked ? `SLOTS · vants tras la misión ${G.data.missionById(G.data.droneUnlockMission).label}`
          : owned.length > 1 ? 'SLOTS · clic para cambiar de vant' : 'SLOTS';
        W.push(deco((ctx) => UI.text(ctx, hint, x, y - 18, { size: 12, color: '#9fb3d9' })));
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
            const full = vant && unlocked, cx = w.x + w.w / 2;
            ctx.save();
            ctx.fillStyle = full && hover ? 'rgba(110,230,255,0.2)' : 'rgba(8,16,32,0.8)';
            ctx.fillRect(w.x, w.y, w.w, w.h);
            ctx.strokeStyle = full ? '#6fe6ff' : 'rgba(255,255,255,0.18)';
            ctx.strokeRect(w.x + 0.5, w.y + 0.5, w.w - 1, w.h - 1);
            UI.clip(ctx, w.x, w.y, w.w, w.h);
            const title = !vant ? 'VACÍO' : !unlocked ? 'VANTS' : T.name.toUpperCase();
            const sub = !vant ? '' : !unlocked ? 'BLOQUEADO' : `×${pr.droneCount(type)}`;
            const color = full ? T.color : '#5a6478';
            if (c) UI.text(ctx, `${title} ${sub}`, cx, w.y + w.h / 2, { size: 11, bold: full, color, align: 'center', baseline: 'middle' });
            else {
              UI.text(ctx, title, cx, w.y + (sub ? 12 : 22), { size: 13, bold: full, color, align: 'center' });
              if (sub) UI.text(ctx, sub, cx, w.y + 36, { size: sw < 95 ? 9 : 11, color: full ? '#e8f0ff' : '#5a6478', align: 'center' });
            }
            ctx.restore();
          } });
      }
    },

    // Tabla de estadísticas de una nave (con sus mejoras).
    shipStats(def, ship) {
      const stats = [
        ['Casco', ship.hullMax], ['Escudo', ship.shieldMax ? `${ship.shieldMax} (+${Math.round(ship.shieldRegen * 10) / 10}/s)` : '—'],
        ['Resistencia', `${Math.round(ship.resist * 100)} %`], ['Velocidad', Math.round(ship.maxSpeed)],
        ['Aceleración', Math.round(ship.accel)], ['Giro', `${def.turnRate}°/s`], def.systems.link ? ['Enlace', `${G.data.weapons.link.count + ship.upgrades.weapons} enemigos`] : ['Cañones', ship.cannons],
      ];
      if (ship.missileAmmoMax) stats.push(['Cargas de misil', ship.missileAmmoMax]);
      if (ship.swarmCount) stats.push(['Misiles por ráfaga', ship.swarmCount]);
      if (ship.sys.ray) stats.push(['Rayo', Math.round(G.data.weapons.ray.dmg * ship.dmgMult * ship.rayMult)]);
      if (ship.deflectChance) stats.push(['Repele disparos', `${Math.round(ship.deflectChance * 100)} %`]);
      if (ship.turrets.length) stats.push(['Torretas', ship.turrets.length]);
      if (ship.drones) stats.push(['Vants', ship.drones.max]);
      return stats;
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
    upgrades(app, A, W) {
      const pr = app.progress, owned = pr.data.ships;
      if (!owned.includes(app.sel.upgradeShip)) app.sel.upgradeShip = pr.data.currentShip;
      const id = app.sel.upgradeShip;
      const step = Math.min(128, Math.floor(A.w / owned.length)), c = A.c;   // con muchas naves, botones más estrechos
      owned.forEach((s, i) => {
        W.push({ x: A.x + i * step, y: A.y, w: step - 8, h: c ? 26 : 30, size: step < 100 ? 10 : 12, label: G.data.ships[s].name, selected: s === id,
          color: G.data.ships[s].color, onClick: () => { app.sel.upgradeShip = s; } });
      });
      const ups = pr.upgradesOf(id), ship = app.previewShip(id, ups);
      const head = c ? 32 : 46, gap = c ? 4 : 8, top = A.y + head, lines = G.data.upgrades.order.filter((l) => G.data.upgradeAvailable(id, l)), n = lines.length, bh = Math.min(104, Math.floor((A.h - head) / n) - gap);
      const effect = {
        weapons: `Daño ×${ship.dmgMult.toFixed(2)}` + (ship.sys.link ? ` · enlaza ${G.data.weapons.link.count + ship.upgrades.weapons}` : ''),
        cannons: `Cañones ${ship.cannons}`,
        hull: `Casco ${ship.hullMax} · Resistencia ${Math.round(ship.resist * 100)} %`,
        engines: `Velocidad ${Math.round(ship.maxSpeed)} · Aceleración ${Math.round(ship.accel)}`,
        shield: ship.shieldMax ? `Escudo ${ship.shieldMax} (+${Math.round(ship.shieldRegen * 10) / 10}/s)` : 'sin escudo',
        arsenal: ship.sys.turret && ship.sys.turret.perArsenal ? `Torretas ${ship.turrets.length}`
          : `Cargas ${ship.missileAmmoMax} · Daño de área ×${ship.missileAoe.toFixed(2)}`,
        swarm: `${ship.swarmCount} por ráfaga · Daño de área ×${ship.swarmAoe.toFixed(2)}`,
        ray: `Daño ${Math.round(G.data.weapons.ray.dmg * ship.dmgMult * ship.rayMult)} (área ${Math.round(G.data.weapons.ray.areaDmg * ship.dmgMult * ship.rayMult)})`,
        turrets: `Torretas ${ship.turrets.length}`,
        hive: `Vants +${Math.round(ship.hiveBonus * 100)} % de vida y daño`,
        systems: `Enfriamiento ×${ship.cdMult.toFixed(2)}`,
      };
      lines.forEach((line, i) => {
        const T = G.data.upgradeText(id, line), max = G.data.upgradeMax(line);
        const y = top + i * (bh + gap), lvl = ups[line], cost = pr.upgradeCost(id, line);
        const compact = bh < 70;   // ventanas bajas: sin descripción
        const bw = Math.min(250, Math.floor(A.w * 0.34));
        let minus = 0;   // hueco del botón "−" (solo desarrollador)
        // #dev
        if (G.devUnlimited) {
          minus = 40;
          const mh = bh < 46 ? bh - 6 : Math.min(42, bh - 8), right = bh < 46 ? bw + 10 : 270;
          W.push({ x: A.x + A.w - right - minus, y: y + (bh - mh) / 2, w: 34, h: mh, label: '−', color: '#ff7ab0',
            enabled: pr.owns(id) && lvl > 0, onClick: () => { if (pr.downgradeUpgrade(id, line)) app.notify(`${T.name} nivel ${lvl - 1}`, '#ff7ab0'); } });
        }
        // #/dev
        if (bh < 46) {   // muy bajas: todo en una línea
          W.push(deco((ctx) => {
            UI.panel(ctx, A.x, y, A.w, bh);
            UI.text(ctx, T.name.toUpperCase(), A.x + 10, y + bh / 2, { size: 12, bold: true, color: '#e8f0ff', baseline: 'middle' });
            UI.pips(ctx, A.x + 130, y + bh / 2 - 4, lvl, max);
            const tx = A.x + 140 + max * 18, tw = A.x + A.w - bw - 30 - minus - tx;
            if (tw > 60) {
              const plans = cost && cost.need ? ` · Planos ${cost.used}/${cost.need}` : '';
              ctx.save(); UI.clip(ctx, tx, y, tw, bh);
              UI.text(ctx, effect[line] + plans, tx, y + bh / 2, { size: 11, color: '#6fe6ff', baseline: 'middle' });
              ctx.restore();
            }
          }));
          W.push({ x: A.x + A.w - bw - 10, y: y + 3, w: bw, h: bh - 6, color: '#ffd36b', size: 12,
            label: cost ? `MEJORAR · ${G.data.costText(cost)}` : G.data.upgradeAvailable(id, line) ? 'NIVEL MÁXIMO' : 'NO DISPONIBLE',
            enabled: pr.canUpgrade(id, line),
            onClick: () => { if (pr.buyUpgrade(id, line)) app.notify(`${T.name} nivel ${lvl + 1}`, '#5dff8a'); } });
          return;
        }
        W.push(deco((ctx) => {
          UI.panel(ctx, A.x, y, A.w, bh);
          UI.text(ctx, T.name.toUpperCase(), A.x + 16, y + 8, { size: 15, bold: true, color: '#e8f0ff' });
          UI.pips(ctx, A.x + 160, y + 12, lvl, max);
          if (!compact) UI.paragraph(ctx, T.desc, A.x + 16, y + 29, A.w - 330 - minus, { size: 12, color: '#b0bcd8' });
          const plans = cost && cost.need ? `   ·   Planos ${cost.used}/${cost.need} (${cost.required ? 'obligatorios' : 'opcionales'})` : '';
          UI.text(ctx, 'Ahora: ' + effect[line] + plans, A.x + 16, y + bh - 19, { size: 12, color: '#6fe6ff' });
        }));
        const bth = Math.min(42, bh - 8);
        W.push({ x: A.x + A.w - 270, y: y + (bh - bth) / 2, w: 250, h: bth, color: '#ffd36b',
          label: cost ? `MEJORAR · ${G.data.costText(cost)}` : G.data.upgradeAvailable(id, line) ? 'NIVEL MÁXIMO' : 'NO DISPONIBLE',
          enabled: pr.canUpgrade(id, line),
          onClick: () => { if (pr.buyUpgrade(id, line)) app.notify(`${T.name} nivel ${lvl + 1}`, '#5dff8a'); } });
      });
    },

    // --- Pestaña VANTS: fabricar tipos, equipar uno y mejorarlos (número, daño y la mejora propia del tipo) ---
    drones(app, A, W) {
      const pr = app.progress, ids = G.data.droneOrder, gap = A.c ? 4 : 8;
      const bh = Math.min(120, Math.floor((A.h - 24) / ids.length) - gap), roomy = bh >= 56;
      const unlock = G.data.missionById(G.data.droneUnlockMission);
      W.push(deco((ctx) => UI.text(ctx, pr.dronesUnlocked() ? 'El vant equipado vuela con cualquier nave (slot de vants).'
        : `Los vants se consiguen al completar la misión ${unlock.label}: ${unlock.title}.`, A.x, A.y, { size: 12, color: '#9fb3d9' })));
      const bw = Math.min(230, Math.floor(A.w * 0.26)), bth = Math.min(36, Math.floor((bh - 12) / 2));
      const bx = A.x + A.w - 2 * bw - 16;
      ids.forEach((id, i) => {
        const T = G.data.droneTypes[id], y = A.y + 22 + i * (bh + gap), owned = pr.droneOwned(id), equipped = owned && pr.data.drones.equipped === id;
        const stats = G.data.droneStats(id, { dmg: pr.droneLevel(id, 'dmg'), spec: pr.droneLevel(id, 'spec') });
        const q = owned ? pr.droneUpgradeQuote(id) : pr.droneQuote(id);
        W.push(deco((ctx) => {
          UI.panel(ctx, A.x, y, A.w, bh);
          UI.text(ctx, T.name.toUpperCase(), A.x + 16, y + 10, { size: 16, bold: true, color: T.color });
          UI.pips(ctx, A.x + 140, y + 14, owned ? pr.droneCount(id) : 0, G.data.droneMax);
          ctx.save(); UI.clip(ctx, A.x, y, bx - A.x - 8, bh);
          if (roomy) UI.text(ctx, T.desc, A.x + 16, y + 30, { size: 12, color: '#b0bcd8' });
          const plans = q && q.need ? `   ·   Planos ${q.used}/${q.need} (${q.required ? 'obligatorios' : 'opcionales'})` : '';
          UI.text(ctx, `Casco ${stats.hp} · Daño ${stats.dmg} × ${stats.rate}/s · Alcance ×${stats.range}${plans}`, A.x + 16, y + bh - (roomy ? 18 : 16),
            { size: roomy ? 12 : 11, color: '#6fe6ff' });
          ctx.restore();
        }));
        // Cuadrícula de 2 × 2. En modo desarrollador, cada mejora lleva a su izquierda el botón "−".
        const cell = (col, row, btn, down) => {
          let x = bx + col * (bw + 8), w = bw;
          const cy = y + (bh - 2 * bth - 4) / 2 + row * (bth + 4);
          // #dev
          if (G.devUnlimited && down) {
            W.push({ x, y: cy, w: 34, h: bth, label: '−', color: '#ff7ab0', enabled: down.enabled, onClick: down.onClick });
            x += 38; w -= 38;
          }
          // #/dev
          W.push(Object.assign({ x, y: cy, w, h: bth, color: '#ffd36b', size: 12 }, btn));
        };
        let downCount = null;
        const downLine = {};
        // #dev
        downCount = { enabled: owned && (id !== 'avispa' || pr.droneCount(id) > 1), onClick: () => { pr.downgradeDrone(id); } };
        for (const line of ['dmg', 'spec']) downLine[line] = { enabled: owned && pr.droneLevel(id, line) > 0, onClick: () => { pr.downgradeDroneLine(id, line); } };
        // #/dev
        cell(0, 0, {
          label: !owned ? `FABRICAR · ${G.data.costText(q)}` : q ? `+1 VANT · ${G.data.costText(q)}` : 'NÚMERO MÁXIMO',
          enabled: pr.dronesUnlocked() && !!q && !q.blocked && pr.canAfford(q),
          onClick: () => { if (owned ? pr.upgradeDrone(id) : pr.buyDrone(id)) app.notify(`${T.name}: ${pr.droneCount(id)} en vuelo`, T.color); },
        }, downCount);
        cell(1, 0, { label: equipped ? 'EQUIPADO' : 'EQUIPAR', color: undefined, enabled: owned && !equipped,
          onClick: () => { pr.equipDrone(id); app.notify(`Vant ${T.name} equipado`, T.color); } });
        ['dmg', 'spec'].forEach((line, col) => {
          const L = G.data.droneLine(id, line), lvl = pr.droneLevel(id, line), cost = pr.droneLineQuote(id, line);
          const name = `${L.name.toUpperCase()} ${lvl}/${G.data.droneLineMax}`;
          cell(col, 1, {
            label: cost ? `${name} · ${G.data.costText(cost)}` : name,
            enabled: !!cost && !cost.blocked && pr.canAfford(cost),
            onClick: () => { if (pr.upgradeDroneLine(id, line)) app.notify(`${T.name}: ${L.name} nivel ${lvl + 1}`, T.color); },
          }, downLine[line]);
        });
      });
    },

    // --- Pestaña CÓDICE ---
    codex(app, A, W) {
      const pr = app.progress, ids = G.data.codexOrder || G.data.enemyOrder, rowH = rowOf(A.c, 30, 26);
      const listW = Math.min(320, Math.floor(A.w * 0.3));
      const known = (id) => (pr.data.codex[id] || 0) > 0;
      const nKnown = ids.filter(known).length;
      W.push(deco((ctx) => UI.text(ctx, `Entradas: ${nKnown}/${ids.length}`, A.x, A.y, { size: 12, color: '#9fb3d9' })));
      const rows = this.listRows(app, 'codex', ids.length, A.h - 40, rowH);
      for (let i = rows.start; i < rows.end; i++) {
        const id = ids[i], k = known(id);
        W.push({ x: A.x, y: A.y + 22 + (i - rows.start) * rowH, w: listW, h: rowH - 4, selected: app.sel.codex === id,
          onClick: () => { app.sel.codex = id; },
          draw: (ctx, w, hover) => this.row(ctx, w, hover, k ? G.data.enemies[id].name : '???', k ? '' : '—',
            k ? G.data.enemies[id].color : '#5a6478') });
      }
      this.scrollHint(W, A.x, A.y + A.h - 14, listW, rows);

      const id = app.sel.codex, def = G.data.enemies[id], k = known(id);
      const D = { x: A.x + listW + 20, y: A.y, w: A.w - listW - 20, h: A.h };
      W.push(deco((ctx) => {
        UI.panel(ctx, D.x, D.y, D.w, D.h);
        const x = D.x + 20;
        ctx.save();
        UI.clip(ctx, D.x, D.y, D.w, D.h);
        try { this.codexDetail(ctx, D, x, id, def, k, pr, app, A.c); } finally { ctx.restore(); }
      }));
    },

    codexDetail(ctx, D, x, id, def, k, pr, app, c) {
      {
        if (!k) {
          UI.text(ctx, '???', x, D.y + 18, { size: 24, bold: true, color: '#5a6478' });
          UI.paragraph(ctx, 'Sin datos. Destruye uno para completar la entrada.', x, D.y + 60, D.w - 40, { size: 14, color: '#9fb3d9' });
          return;
        }
        UI.text(ctx, def.name.toUpperCase(), x, D.y + (c ? 12 : 18), { size: c ? 18 : 24, bold: true, color: def.color });
        // Dibujo del enemigo con su forma vectorial
        ctx.save();
        ctx.translate(D.x + D.w - (c ? 60 : 90), D.y + (c ? 56 : 80));
        const sc = (c ? 26 : 36) / def.radius;
        ctx.scale(sc, sc);
        ctx.rotate(-Math.PI / 2);
        (G.EnemyShapes[def.shape] || G.EnemyShapes.blob)(ctx, { def, radius: def.radius, ab: {}, x: 0, markOn: false }, def.color, app.time);
        ctx.restore();
        const dmg = def.weapon ? `${def.weapon.dmg} por disparo` : def.contactDmg ? `${def.contactDmg} por contacto` : 'especial';
        const hull = def.boss ? def.boss.parts.filter((q) => q.role === 'core').reduce((n, q) => n + G.data.enemies[q.type].hp, 0) : def.hp;   // jefes: suma de núcleos
        const stats = [['Casco', hull], ['Velocidad', def.speed], ['Daño', dmg], ['Créditos', def.credits], ['Bajas', pr.data.codex[id]]];
        let y = D.y + (c ? 40 : 60);
        for (const [a, b] of stats) {
          UI.text(ctx, a, x, y, { size: c ? 12 : 13, color: '#9fb3d9' });
          UI.text(ctx, String(b), x + 120, y, { size: c ? 12 : 13, bold: true, color: '#e8f0ff' });
          y += c ? 16 : 21;
        }
        UI.paragraph(ctx, G.data.codex[id], x, y + (c ? 6 : 14), D.w - 40, { size: c ? 12 : 14 });
      }
    },

    // --- Pestaña BITÁCORAS: textos desbloqueados con objetos (G.data.logs) ---
    logs(app, A, W) {
      const ids = Object.keys(G.data.logs), got = app.progress.data.logs || {}, rowH = rowOf(A.c, 30, 26);
      const listW = Math.min(320, Math.floor(A.w * 0.3)), cur = app.sel.log || ids[0];
      W.push(deco((ctx) => UI.text(ctx, `Recuperadas: ${ids.filter((id) => got[id]).length}/${ids.length}`, A.x, A.y, { size: 12, color: '#9fb3d9' })));
      const rows = this.listRows(app, 'logs', ids.length, A.h - 40, rowH);
      for (let i = rows.start; i < rows.end; i++) {
        const id = ids[i];
        W.push({ x: A.x, y: A.y + 22 + (i - rows.start) * rowH, w: listW, h: rowH - 4, selected: cur === id,
          onClick: () => { app.sel.log = id; },
          draw: (ctx, w, hover) => this.row(ctx, w, hover, got[id] ? G.data.logs[id].title : '???', got[id] ? '' : '—', got[id] ? '#e8f0ff' : '#5a6478') });
      }
      this.scrollHint(W, A.x, A.y + A.h - 14, listW, rows);
      const L = G.data.logs[cur], D = { x: A.x + listW + 20, y: A.y, w: A.w - listW - 20, h: A.h };
      W.push(deco((ctx) => {
        UI.panel(ctx, D.x, D.y, D.w, D.h);
        ctx.save();
        UI.clip(ctx, D.x, D.y, D.w, D.h);
        try {
          const k = got[cur], y = D.y + (A.c ? 12 : 18);
          UI.text(ctx, k ? L.title.toUpperCase() : '???', D.x + 20, y, { size: A.c ? 16 : 22, bold: true, color: k ? '#6fe6ff' : '#5a6478' });
          UI.paragraph(ctx, k ? L.text : 'Bitácora sin recuperar. ' + (L.hint || ''), D.x + 20, y + (A.c ? 28 : 44), D.w - 40,
            { size: A.c ? 11 : 14, color: k ? '#e8f0ff' : '#9fb3d9' });
        } finally { ctx.restore(); }
      }));
    },

    // --- Pestaña CONTROLES: reasignar teclas (clic en una acción y pulsar la nueva tecla) ---
    controls(app, A, W) {
      if (touch()) {
        const L = [
          ['Joystick izquierdo', 'mover. Hasta el borde: mini-impulso o boost.'],
          ['Joystick derecho', 'apuntar y disparar. Hasta el borde: misiles o rayo.'],
          ['SCAN', 'pulso de escaneo.'],
          ['VANT', 'activa o para el ataque automático de los vants.'],
          ['Otros botones', 'los sistemas de la nave equipada (salto, escudo, especial) y Asil.'],
          ['Radar', 'tócalo para abrir el mapa grande.'],
          ['Tocar la pantalla', 'pasar al siguiente mensaje de radio.'],
        ];
        W.push(deco((ctx) => {
          UI.panel(ctx, A.x, A.y, A.w, A.h);
          const lh = Math.min(34, Math.floor((A.h - 20) / L.length));
          L.forEach(([a, b], i) => {
            UI.text(ctx, a, A.x + 16, A.y + 14 + i * lh, { size: 14, bold: true, color: '#6fe6ff' });
            UI.text(ctx, b, A.x + 190, A.y + 14 + i * lh, { size: 14 });
          });
        }));
        return;
      }
      const pr = app.progress, K = G.Keys, rowH = A.c ? 28 : 34, colW = Math.min(420, Math.floor((A.w - 20) / 2));
      const stop = () => { app.input.capture = null; app.rebind = null; };
      K.actions.forEach(([id, name], i) => {
        const col = i < 7 ? 0 : 1, row = col ? i - 7 : i, waiting = app.rebind === id;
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
          draw: (ctx, w, hover) => this.row(ctx, w, hover, name, waiting ? 'pulsa una tecla…' : K.label(K.code(id)),
            waiting ? '#ffd36b' : K.map[id] ? '#6fe6ff' : '#e8f0ff') });
      });
      const by = A.y + 7 * rowH + (A.c ? 6 : rowH + 10), bh = A.c ? 32 : 40;
      W.push({ x: A.x, y: by, w: 300, h: bh, align: 'left', label: 'RESTABLECER TECLAS',
        onClick: () => { stop(); K.reset(); pr.setOption('keys', {}); app.notify('Teclas restablecidas', '#5dff8a'); } });
      W.push(deco((ctx) => {
        // En pantallas bajas la ayuda va a la derecha del botón.
        const tx = A.c ? A.x + 320 : A.x, ty = A.c ? by : by + 56, tw = A.x + A.w - tx;
        let y = UI.paragraph(ctx, 'Clic en una acción y pulsa la tecla nueva. Si ya la usaba otra acción, se intercambian (en azul: tecla cambiada).',
          tx, ty, tw, { size: A.c ? 11 : 12, color: '#9fb3d9', lineHeight: A.c ? 13 : undefined });
        if (!A.c) UI.text(ctx, 'Fijas: Esc (pausa/atrás) · Enter (confirmar) · Tab (mapa) · Ratón: clic izq. disparar.', A.x, y + 4, { size: 12, color: '#566078' });
      }));
    },

    // --- Pestaña OPCIONES ---
    options(app, A, W) {
      const pr = app.progress, o = pr.options, x = A.x, bw = 300;
      const k = Math.min(1, A.h / 280), Y = (v) => A.y + Math.round(v * k), bh = Math.round(40 * Math.max(0.8, k));
      W.push({ x, y: A.y, w: bw, h: bh, align: 'left', label: `AYUDA EN PANTALLA: ${o.showHint ? 'SÍ' : 'NO'}`,
        onClick: () => pr.setOption('showHint', !o.showHint) });
      W.push({ x: x + bw + 20, y: A.y, w: 260, h: bh, align: 'left', label: `VOLUMEN: ${Math.round(o.volume * 100)} %`,
        onClick: () => {   // 0 → 25 → 50 → 75 → 100 → 0
          const v = Math.round(o.volume * 4) / 4, next = v >= 1 ? 0 : v + 0.25;
          pr.setOption('volume', next); G.Audio.setVolume(next); G.Audio.play('ui');
        } });
      W.push(deco((ctx) => {
        UI.text(ctx, 'DIFICULTAD (daño de los enemigos)', x, Y(62), { size: 13, color: '#9fb3d9' });
        UI.text(ctx, app.persistent ? 'La partida se guarda sola en este navegador (localStorage).'
          : 'Este navegador no permite guardar: la partida se perderá al cerrar.', x + (k < 1 ? bw + 20 : 0), k < 1 ? Y(200) + bh / 2 - 6 : Y(260),
        { size: 12, color: app.persistent ? '#566078' : '#ff8a6a' });
      }));
      G.data.difficultyOrder.forEach((d, i) => {
        const D = G.data.difficulty[d];
        W.push({ x: x + i * 160, y: Y(84), w: 150, h: Math.min(38, bh), size: 13, label: `${D.name} ×${D.enemyDmg}`, selected: o.difficulty === d,
          onClick: () => pr.setOption('difficulty', d) });
      });
      const wiping = app.confirm && app.confirm.id === 'wipe';
      W.push({ x, y: Y(150), w: bw, h: bh, align: 'left', color: '#ff6a6a', textColor: wiping ? '#ff6a6a' : undefined,
        label: wiping ? '¿SEGURO? PULSA OTRA VEZ' : 'BORRAR PARTIDA',
        onClick: () => {
          if (!wiping) { app.confirm = { id: 'wipe', t: 4 }; return; }
          app.confirm = null;
          app.newGame();
          app.notify('Partida borrada: empiezas de cero', '#ff8a6a');
        } });
      W.push({ x, y: Y(200), w: bw, h: bh, align: 'left', label: 'MENÚ PRINCIPAL', onClick: () => app.setScreen('menu') });
    },
  };

  // ---------------------------------------------------------------- Resultados de una salida
  G.Screens.result = {
    layout(app, cam) {
      const r = app.result, pr = app.progress, W = [];
      const bad = r.reason === 'dead' || r.reason === 'defeat';
      const lines = [['Tiempo', fmtTime(r.time || 0)], ['Bajas', r.kills], ['Créditos obtenidos (bajas y objetos)', `+${r.credits}`], ['Investigación encontrada', `+${r.research} PI`]];
      if (r.reward) lines.push(['Recompensa de la misión', r.reward.first || r.reward.credits ? `+${r.reward.credits} cr · +${r.reward.research} PI` : 'ya cobrada']);
      if (r.secondary && r.secondary.length) lines.push(['Objetivos secundarios', `${r.secondary.filter((s) => s.done).length}/${r.secondary.length}`]);
      lines.push(['En total', `${pr.creditsText()} cr · ${pr.researchText()} PI`]);
      for (const p of r.plans) lines.push(['Plano', `${G.data.planName(p.key)} ${p.of ? `${p.have}/${p.of}` : `×${p.have}`}`]);
      const notes = [];
      if (r.record) notes.push([`${r.record.best ? '¡Nuevo récord! ' : ''}Aguantaste ${fmtTime(r.record.time)} (${r.record.wave} oleadas). Mejor: ${fmtTime(pr.data.records[r.record.key].time)}`, r.record.best ? '#5dff8a' : '#9fb3d9']);
      if (r.failText) notes.push([r.failText, '#ff8a6a']);
      if (r.reward && r.reward.unlocked.length) {
        notes.push(['Nuevas naves en la tienda: ' + r.reward.unlocked.map((s) => G.data.ships[s].name).join(', '), '#5dff8a']);
      }
      const m = G.data.missionById(r.missionId), R = m && m.rewards;
      if (r.reward && r.reward.first && R && R.freeUpgrade) notes.push([`Mejora de ${G.data.upgrades.lines[R.freeUpgrade].name} nivel 1 gratis`, '#5dff8a']);
      if (r.newCodex.length) notes.push(['Nuevas entradas del códice: ' + r.newCodex.map((id) => G.data.enemies[id].name).join(', '), '#6fe6ff']);
      if (r.logs && r.logs.length) notes.push(['Nueva bitácora: ' + r.logs.map((id) => G.data.logs[id].title).join(', '), '#6fe6ff']);
      const c = cam.viewH < 560, lh = c ? 18 : 26, pad = c ? 24 : 40, bh = c ? 34 : 42;
      const w = Math.min(560, cam.viewW - 24), h = Math.min(cam.viewH - 16, (c ? 110 : 170) + lines.length * lh + notes.length * (c ? 30 : 40));
      const x = cam.viewW / 2 - w / 2, y = cam.viewH / 2 - h / 2;
      W.push(deco((ctx) => {
        UI.panel(ctx, x, y, w, h, bad ? 'rgba(255,90,90,0.5)' : 'rgba(110,230,255,0.4)');
        const title = r.reason === 'dead' ? 'NAVE DESTRUIDA' : r.reason === 'victory' ? 'MISIÓN CUMPLIDA'
          : r.reason === 'defeat' ? 'MISIÓN FALLIDA' : 'REGRESO AL HANGAR';
        ctx.save();
        UI.clip(ctx, x, y, w, h - bh - (c ? 14 : 24));
        UI.text(ctx, title, x + w / 2, y + (c ? 12 : 24), { size: c ? 20 : 28, bold: true, align: 'center',
          color: bad ? '#ff6a6a' : r.reason === 'victory' ? '#5dff8a' : '#e8f0ff' });
        UI.text(ctx, m ? m.title : '', x + w / 2, y + (c ? 38 : 62), { size: c ? 12 : 14, align: 'center', color: '#9fb3d9' });
        let yy = y + (c ? 60 : 96);
        for (const [a, b] of lines) {
          UI.text(ctx, a, x + pad, yy, { size: c ? 12 : 14, color: '#9fb3d9' });
          UI.text(ctx, String(b), x + w - pad, yy, { size: c ? 12 : 14, bold: true, align: 'right', color: '#e8f0ff' });
          yy += lh;
        }
        yy += 6;
        for (const [t, col] of notes) yy = UI.paragraph(ctx, t, x + pad, yy, w - 2 * pad, { size: c ? 12 : 13, color: col }) + 4;
        ctx.restore();
      }));
      W.push({ x: x + w / 2 - 120, y: y + h - bh - (c ? 10 : 20), w: 240, h: bh, label: 'CONTINUAR', onClick: () => app.leaveResult() });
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
      const W = [];
      W.push(deco((ctx) => {
        let y = cam.viewH - (app.creditsT || 0) * 40;
        for (const [t, size, color] of this.lines) {
          if (t) UI.text(ctx, t, cam.viewW / 2, y, { size, bold: size > 20, color: color || '#e8f0ff', align: 'center' });
          y += size * 1.7;
        }
      }));
      W.push({ x: cam.viewW - 260, y: cam.viewH - 70, w: 230, h: 42, label: 'VOLVER AL HANGAR', onClick: () => app.setScreen('hangar') });
      return W;
    },
    update(app, dt) { app.creditsT = (app.creditsT || 0) + dt; },
  };

  // ---------------------------------------------------------------- Menú de pausa (sobre la partida)
  G.Screens.pause = {
    layout(app, cam) {
      const cx = cam.viewW / 2, y = cam.viewH / 2 + (cam.viewH < 500 ? 36 : 56), bw = 260;
      return [
        { x: cx - bw / 2, y, w: bw, h: 40, label: 'CONTINUAR', onClick: () => { app.game.state = 'playing'; } },
        { x: cx - bw / 2, y: y + 52, w: bw, h: 40, label: 'VOLVER AL HANGAR', onClick: () => app.endSortie('abandon') },
      ];
    },
  };
})();
