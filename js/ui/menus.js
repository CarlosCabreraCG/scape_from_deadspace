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

  // ---------------------------------------------------------------- Menú principal
  G.Screens.menu = {
    layout(app, cam) {
      const W = [], cx = cam.viewW / 2, cy = cam.viewH / 2, bw = 300, bh = 46;
      W.push(deco((ctx) => {
        UI.text(ctx, 'ESCAPE FROM DARKSPACE', cx, cy - 170, { size: Math.min(46, cam.viewW / 18), bold: true, color: '#e8f0ff', align: 'center' });
        UI.text(ctx, 'Los Incursores del Espacio Oscuro han llegado desde el cinturón de Kuiper.', cx, cy - 108,
          { size: 15, color: '#9fb3d9', align: 'center' });
        UI.text(ctx, 'v0.6 · Fase 6 (motor de misiones y Acto I)', cx, cam.viewH - 30, { size: 11, color: '#566078', align: 'center' });
      }));
      if (app.confirm && app.confirm.id === 'newGame') {
        W.push(deco((ctx) => UI.text(ctx, 'Se borrará la partida guardada. ¿Empezar de cero?', cx, cy - 40,
          { size: 15, color: '#ffae4a', align: 'center' })));
        W.push({ x: cx - bw - 10, y: cy, w: bw, h: bh, label: 'SÍ, PARTIDA NUEVA', color: '#ff6a6a',
          onClick: () => { app.confirm = null; app.newGame(); } });
        W.push({ x: cx + 10, y: cy, w: bw, h: bh, label: 'CANCELAR', onClick: () => { app.confirm = null; } });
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
    tabs: [['missions', 'MISIONES'], ['ships', 'NAVES'], ['upgrades', 'MEJORAS'], ['codex', 'CÓDICE'], ['controls', 'CONTROLES'], ['options', 'OPCIONES']],

    area(cam) { return { x: 24, y: 124, w: cam.viewW - 48, h: cam.viewH - 124 - 44 }; },

    layout(app, cam) {
      const W = [], pr = app.progress, d = pr.data;
      W.push(deco((ctx) => {
        UI.text(ctx, 'HANGAR · ESTACIÓN HALCÓN-3', 24, 22, { size: 22, bold: true, color: '#e8f0ff' });
        UI.text(ctx, `CRÉDITOS ${d.credits}`, cam.viewW - 24, 18, { size: 20, bold: true, color: '#ffd36b', align: 'right' });
        UI.text(ctx, `Nave: ${G.data.ships[d.currentShip].name}   ·   Planos: Colmena ${d.fragments.colmena}/3 · Bastión ${d.fragments.bastion}/3`,
          cam.viewW - 24, 46, { size: 12, color: '#9fb3d9', align: 'right' });
        UI.text(ctx, G.dev ? 'Pruebas: F8 completar la misión seleccionada · F9 +1000 créditos     ·     Esc menú principal' : 'Esc menú principal',
          24, cam.viewH - 26, { size: 11, color: '#566078' });
      }));
      this.tabs.forEach(([id, name], i) => {
        W.push({ x: 24 + i * 156, y: 72, w: 148, h: 36, label: name, selected: app.tab === id, onClick: () => app.setTab(id) });
      });
      this[app.tab](app, this.area(cam), W);
      if (app.vantWarn || app.vantPopup) {   // ventana emergente: lo de debajo no recibe clics
        for (const w of W) if (w.onClick) w.enabled = false;
        this.modal(app, cam, W);
      }
      return W;
    },

    // Ventanas emergentes de vants: aviso antes de lanzar y selector de vants de una nave.
    modal(app, cam, W) {
      const pr = app.progress, V = G.data.vants, cx = cam.viewW / 2, cy = cam.viewH / 2;
      W.push({ x: 0, y: 0, w: cam.viewW, h: cam.viewH, onClick: () => {}, draw: (ctx) => { ctx.fillStyle = 'rgba(0,0,0,0.6)'; ctx.fillRect(0, 0, cam.viewW, cam.viewH); } });
      if (app.vantWarn) {
        const w = 560, h = 190, x = cx - w / 2, y = cy - h / 2, id = app.vantWarn.id;
        W.push({ x, y, w, h, onClick: () => {}, draw: (ctx) => {
          UI.panel(ctx, x, y, w, h, '#ffae4a');
          UI.text(ctx, 'ADVERTENCIA', cx, y + 24, { size: 18, bold: true, color: '#ffae4a', align: 'center' });
          UI.paragraph(ctx, 'Nave no equipada con vants. Equípalos en "Naves".', x + 30, y + 54, w - 60, { size: 15 });
        } });
        const bw = 240, by = y + h - 62;
        W.push({ x: x + 30, y: by, w: bw, h: 42, label: 'DE ACUERDO', color: '#ffd36b', onClick: () => app.goEquipVants() });
        W.push({ x: x + w - 30 - bw, y: by, w: bw, h: 42, label: 'NO MOSTRAR OTRA VEZ',
          onClick: () => { pr.vd.hideWarn = true; pr.save(); app.vantWarn = null; app.startSortie(id); } });
        return;
      }
      const shipId = app.vantPopup.ship, rowH = 52, owned = V.order.filter((t) => pr.ownsVant(t));
      const w = 460, h = 110 + (owned.length + 1) * rowH + (owned.length ? 0 : 50), x = cx - w / 2, y = Math.max(10, cy - h / 2);
      W.push({ x, y, w, h, onClick: () => {}, draw: (ctx) => {
        UI.panel(ctx, x, y, w, h);
        UI.text(ctx, `VANTS DE ${G.data.ships[shipId].name.toUpperCase()}`, x + 20, y + 22, { size: 16, bold: true, color: '#e8f0ff' });
        if (!owned.length) UI.paragraph(ctx, 'Aún no tienes vants. Cómpralos en MEJORAS > Mejoras de vants.', x + 20, y + 52 + rowH + 6, w - 40, { size: 13, color: '#ffae4a' });
      } });
      const cur = pr.vantOf(shipId);
      const items = [[null, 'Ninguno', 'sin vants equipados', '#9fb3d9']].concat(owned.map((t) => [t, V.types[t].name, `${V.types[t].count + pr.vantLevels(t).count} vants`, V.types[t].color]));
      items.forEach(([t, name, sub, col], i) => {
        W.push({ x: x + 20, y: y + 46 + i * rowH, w: w - 40, h: rowH - 6, selected: cur === t, onClick: () => { pr.equipVant(shipId, t); app.vantPopup = null; },
          draw: (ctx, ww, hover) => {
            G.Screens.hangar.row(ctx, ww, hover, name, sub, col);
            ctx.fillStyle = col; ctx.fillRect(ww.x + 2, ww.y + 4, 3, ww.h - 8);
          } });
      });
      W.push({ x: x + w / 2 - 80, y: y + h - 50, w: 160, h: 36, label: 'CERRAR', onClick: () => { app.vantPopup = null; } });
    },

    update(app) {
      const i = app.input, pr = app.progress;
      if (i.pressed('Escape')) { if (app.vantWarn || app.vantPopup) { app.vantWarn = null; app.vantPopup = null; } else app.setScreen('menu'); return; }
      if (i.wheel && app.scroll[app.tab] !== undefined) app.scroll[app.tab] += i.wheel * 2;
      // Teclas de prueba (provisionales): economía sin motor de misiones.
      if (G.dev && i.pressed('F9')) { pr.data.credits += 1000; pr.save(); app.notify('Prueba: +1000 créditos', '#ffd36b'); }
      if (G.dev && i.pressed('F8')) {
        const id = app.sel.mission, m = G.data.missionById(id);
        const r = id === 'sim' ? null : pr.completeMission(id);
        if (!r) app.notify(id === 'sim' ? 'El simulador no se completa' : 'Misión bloqueada', '#ff8a6a');
        else {
          const ships = r.unlocked.map((s) => G.data.ships[s].name).join(', ');
          app.notify(`Prueba: "${m.title}" completada · +${r.credits} cr${ships ? ' · Nuevas naves en la tienda: ' + ships : ''}`, '#5dff8a', 4);
        }
      }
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
      UI.text(ctx, label, w.x + 10, w.y + w.h / 2, { size: 13, bold: w.selected, color, baseline: 'middle' });
      if (right) UI.text(ctx, right, w.x + w.w - 10, w.y + w.h / 2, { size: 12, color, align: 'right', baseline: 'middle' });
      ctx.restore();
    },

    scrollHint(W, x, y, w, rows) {
      if (rows.max === 0) return;
      W.push(deco((ctx) => UI.text(ctx, `▲▼ rueda del ratón (${rows.start + 1}–${rows.end})`, x + w, y, { size: 11, color: '#566078', align: 'right' })));
    },

    // --- Pestaña MISIONES ---
    missions(app, A, W) {
      const pr = app.progress, ids = ['sim', ...G.data.campaign.map((m) => m.id)];
      const listW = Math.min(440, Math.floor(A.w * 0.42)), rowH = 30;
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
      W.push(deco((ctx) => {
        UI.panel(ctx, D.x, D.y, D.w, D.h);
        const x = D.x + 20, mw = D.w - 40;
        let y = D.y + 18;
        const head = id === 'sim' ? 'ENTRENAMIENTO' : G.data.actNames[m.act] + (m.kind === 'rest' ? ' · Misión de descanso' : '');
        UI.text(ctx, head, x, y, { size: 12, color: '#9fb3d9' }); y += 20;
        UI.text(ctx, id === 'sim' ? m.title : `${m.label}. ${m.title}`, x, y, { size: 22, bold: true, color: '#e8f0ff' }); y += 38;
        y = UI.paragraph(ctx, m.desc, x, y, mw, { size: 14 }) + 12;
        UI.text(ctx, `Nivel de amenaza: ${id === 'sim' || m.level === 'progress' ? pr.simLevel() : m.level}`, x, y, { size: 13, color: '#9fb3d9' }); y += 22;
        if (id !== 'sim') {
          y = UI.paragraph(ctx, 'Recompensa: ' + this.rewardText(pr, m), x, y, mw, { size: 13, color: '#ffd36b' }) + 4;
          const stText = st === 'done' ? 'Completada' : st === 'available' ? 'Disponible'
            : `Bloqueada: completa antes la misión ${G.data.missionById(m.requires[0]).label}`;
          UI.text(ctx, 'Estado: ' + stText, x, y, { size: 13, color: stateColor[st] }); y += 22;
        }
        if (!app.canLaunch(id) && st !== 'locked') {
          UI.paragraph(ctx, 'Esta misión todavía no tiene contenido jugable.',
          x, D.y + D.h - 116, mw, { size: 12, color: '#ffae4a' });
        }
        UI.text(ctx, `Nave: ${G.data.ships[pr.data.currentShip].name} (cámbiala en NAVES)`, x + 260, D.y + D.h - 39,
          { size: 12, color: '#9fb3d9', baseline: 'middle' });
      }));
      W.push({ x: D.x + 20, y: D.y + D.h - 60, w: 230, h: 42, label: 'LANZAR', enabled: app.canLaunch(id),
        onClick: () => app.tryLaunch(id) });
    },

    rewardText(pr, m) {
      const R = m.rewards || {}, parts = [];
      if (pr.rewardCredits(m)) parts.push(`${pr.rewardCredits(m)} créditos`);
      if (R.freeUpgrade) parts.push(`mejora de ${G.data.upgrades.lines[R.freeUpgrade].name} nivel 1 gratis`);
      const ships = G.data.shipOrder.filter((s) => (G.data.ships[s].unlock || {}).mission === m.id).map((s) => G.data.ships[s].name);
      if (ships.length) parts.push('desbloquea ' + ships.join(' y '));
      if (R.flags && R.flags.asil) parts.push('invocación de Asil');
      if (R.flags && R.flags.torpedo) parts.push('Torpedo de Túnel');
      if (!parts.length) parts.push('historia');
      return parts.join(', ') + (pr.isDone(m.id) && !m.repeatable ? ' (ya conseguida)' : '');
    },

    // --- Pestaña NAVES ---
    ships(app, A, W) {
      const pr = app.progress, ids = G.data.shipOrder;
      const listW = Math.min(380, Math.floor(A.w * 0.36)), rowH = 44;
      const rows = this.listRows(app, 'ships', ids.length, A.h - 18, rowH);
      for (let i = rows.start; i < rows.end; i++) {
        const id = ids[i], s = G.data.ships[id], st = pr.shipState(id);
        const right = id === pr.data.currentShip ? 'EQUIPADA' : st === 'owned' ? 'EN PROPIEDAD' : st === 'buyable' ? `${s.price} cr` : 'BLOQUEADA';
        W.push({ x: A.x, y: A.y + (i - rows.start) * rowH, w: listW, h: rowH - 6, selected: app.sel.ship === id,
          onClick: () => { app.sel.ship = id; },
          draw: (ctx, w, hover) => {
            this.row(ctx, w, hover, s.name, right, stateColor[st]);
            ctx.fillStyle = s.color; ctx.fillRect(w.x + 2, w.y + 4, 3, w.h - 8);
          } });
      }
      this.scrollHint(W, A.x, A.y + A.h - 14, listW, rows);

      const id = app.sel.ship, def = G.data.ships[id], st = pr.shipState(id);
      const ship = app.previewShip(id, pr.owns(id) ? pr.upgradesOf(id) : null);
      const D = { x: A.x + listW + 20, y: A.y, w: A.w - listW - 20, h: A.h };
      W.push(deco((ctx) => {
        UI.panel(ctx, D.x, D.y, D.w, D.h);
        const x = D.x + 20;
        UI.text(ctx, def.name.toUpperCase(), x, D.y + 18, { size: 24, bold: true, color: def.color });
        UI.paragraph(ctx, def.desc, x, D.y + 52, D.w - 220, { size: 13, color: '#b0bcd8' });
        this.drawShip(ctx, ship, D.x + D.w - 100, D.y + 90, app.time);

        const sys = Object.keys(def.systems).map((k) => G.data.systemNames[k]);
        const stats = [
          ['Casco', ship.hullMax], ['Escudo', def.shield ? `${def.shield} (+${def.shieldRegen}/s)` : '—'],
          ['Resistencia', `${Math.round(ship.resist * 100)} %`], ['Velocidad', Math.round(ship.maxSpeed)],
          ['Aceleración', Math.round(ship.accel)], ['Giro', `${def.turnRate}°/s`], ['Cañones', def.cannons],
        ];
        if (ship.missileAmmoMax) stats.push(['Misiles', ship.missileAmmoMax]);
        if (ship.drones) stats.push(['Vants', ship.drones.max]);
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
        if (st === 'owned' && pr.vantsUnlocked()) {
          const eq = pr.vantOf(id), sx = D.x + D.w - 230, sy = D.y + 190;
          const col = eq ? G.data.vants.types[eq].color : '#566078';
          if (!eq) UI.text(ctx, 'Advertencia: nave sin vants equipados', sx, sy - 18, { size: 11, color: '#ffae4a' });
          UI.text(ctx, 'vants', sx + 105, sy + 76, { size: 12, color: '#9fb3d9', align: 'center' });
        }
        let note = '';
        if (st === 'locked') note = 'Bloqueada · ' + pr.shipLock(id);
        else if (st === 'buyable' && pr.credits < def.price) note = `Te faltan ${def.price - pr.credits} créditos`;
        if (note) UI.text(ctx, note, x + 260, D.y + D.h - 39, { size: 13, color: '#ffae4a', baseline: 'middle' });
      }));
      if (st === 'owned' && pr.vantsUnlocked()) {   // casilla de vants de esta nave (configuración propia de cada nave)
        const eq = pr.vantOf(id), T = eq ? G.data.vants.types[eq] : null, sx = D.x + D.w - 230, sy = D.y + 190;
        W.push({ x: sx, y: sy, w: 210, h: 60, onClick: () => { app.vantPopup = { ship: id }; },
          draw: (ctx, w, hover) => {
            const hl = app.vantHighlight > 0 && Math.sin(app.time * 8) > -0.2;
            ctx.fillStyle = hover ? 'rgba(110,230,255,0.13)' : 'rgba(8,16,32,0.8)'; ctx.fillRect(w.x, w.y, w.w, w.h);
            ctx.strokeStyle = hl ? '#ffd36b' : T ? T.color : 'rgba(255,255,255,0.25)'; ctx.lineWidth = hl ? 3 : 1;
            ctx.strokeRect(w.x + 0.5, w.y + 0.5, w.w - 1, w.h - 1);
            UI.text(ctx, T ? T.name : '+ vacío', w.x + w.w / 2, w.y + w.h / 2, { size: 13, bold: !!T, color: T ? T.color : '#9fb3d9', align: 'center', baseline: 'middle' });
          } });
      }
      const bx = D.x + 20, by = D.y + D.h - 60;
      if (st === 'owned') {
        const cur = id === pr.data.currentShip;
        W.push({ x: bx, y: by, w: 230, h: 42, label: cur ? 'EQUIPADA' : 'EQUIPAR', enabled: !cur,
          onClick: () => { pr.equip(id); app.notify(`${def.name} equipada`, def.color); } });
      } else {
        W.push({ x: bx, y: by, w: 230, h: 42, label: st === 'locked' ? 'BLOQUEADA' : `COMPRAR · ${def.price} cr`,
          enabled: pr.canBuyShip(id), color: '#ffd36b',
          onClick: () => { if (pr.buyShip(id)) app.notify(`${def.name} comprada. Pulsa EQUIPAR para usarla.`, '#5dff8a', 4); } });
      }
    },

    // Silueta de la nave, girando un poco.
    drawShip(ctx, ship, x, y, t) {
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(3.2, 3.2);
      ship.angle = -Math.PI / 2 + Math.sin(t * 0.8) * 0.25;
      const dr = ship.drones;
      ship.drones = null;
      ship.draw(ctx, 1);
      ship.drones = dr;
      ctx.restore();
    },

    // --- Pestaña MEJORAS ---
    upgrades(app, A0, W) {
      const pr = app.progress, owned = pr.data.ships;
      const mode = app.sel.upMode === 'vants' ? 'vants' : 'ships';
      [['ships', 'MEJORAS DE NAVES'], ['vants', 'MEJORAS DE VANTS']].forEach(([m, label], i) => {
        W.push({ x: A0.x + i * 236, y: A0.y, w: 228, h: 32, size: 12, label, selected: mode === m, onClick: () => { app.sel.upMode = m; } });
      });
      const A = { x: A0.x, y: A0.y + 42, w: A0.w, h: A0.h - 42 };
      if (mode === 'vants') { this.vantUpgrades(app, A, W); return; }
      if (!owned.includes(app.sel.upgradeShip)) app.sel.upgradeShip = pr.data.currentShip;
      const id = app.sel.upgradeShip;
      owned.forEach((s, i) => {
        W.push({ x: A.x + i * 128, y: A.y, w: 120, h: 30, size: 12, label: G.data.ships[s].name, selected: s === id,
          color: G.data.ships[s].color, onClick: () => { app.sel.upgradeShip = s; } });
      });
      const ups = pr.upgradesOf(id), ship = app.previewShip(id, ups), L = G.data.upgrades.lines;
      const top = A.y + 46, bh = Math.min(104, Math.floor((A.h - 46) / 4) - 10);
      const effect = {
        weapons: `Daño ×${ship.dmgMult.toFixed(2)}`,
        hull: `Casco ${ship.hullMax} · Resistencia ${Math.round(ship.resist * 100)} %`,
        engines: `Velocidad ${Math.round(ship.maxSpeed)} · Aceleración ${Math.round(ship.accel)}`,
        systems: `Enfriamiento ×${ship.cdMult.toFixed(2)}` + (ship.drones ? ` · Vants ${ship.drones.max}` : '') +
          (ship.missileAmmoMax ? ` · Misiles ${ship.missileAmmoMax}` : ''),
      };
      G.data.upgrades.order.forEach((line, i) => {
        const y = top + i * (bh + 10), lvl = ups[line], cost = pr.upgradeCost(id, line);
        W.push(deco((ctx) => {
          UI.panel(ctx, A.x, y, A.w, bh);
          UI.text(ctx, L[line].name.toUpperCase(), A.x + 16, y + 12, { size: 16, bold: true, color: '#e8f0ff' });
          UI.pips(ctx, A.x + 160, y + 16, lvl, G.data.upgrades.maxLevel);
          UI.paragraph(ctx, L[line].desc, A.x + 16, y + 38, A.w - 330, { size: 12, color: '#b0bcd8' });
          UI.text(ctx, 'Ahora: ' + effect[line], A.x + 16, y + bh - 22, { size: 12, color: '#6fe6ff' });
        }));
        W.push({ x: A.x + A.w - 270, y: y + bh / 2 - 21, w: 250, h: 42, color: '#ffd36b',
          label: cost === null ? 'NIVEL MÁXIMO' : `MEJORAR · ${cost} cr`, enabled: pr.canUpgrade(id, line),
          onClick: () => { if (pr.buyUpgrade(id, line)) app.notify(`${L[line].name} nivel ${lvl + 1}`, '#5dff8a'); } });
      });
    },

    // Subpestaña MEJORAS DE VANTS: compra de cada tipo y sus dos líneas de mejora.
    vantUpgrades(app, A, W) {
      const pr = app.progress, V = G.data.vants;
      if (!pr.vantsUnlocked()) {
        const m = G.data.missionById(V.unlockMission);
        W.push(deco((ctx) => UI.paragraph(ctx, `Los vants se habilitan al completar la misión ${m.label}: ${m.title}.`, A.x, A.y + 20, A.w, { size: 15, color: '#ffae4a' })));
        return;
      }
      const bh = Math.min(120, Math.floor(A.h / 3) - 10);
      V.order.forEach((t, i) => {
        const T = V.types[t], y = A.y + i * (bh + 10), L = pr.vantLevels(t), owned = pr.ownsVant(t);
        W.push(deco((ctx) => {
          UI.panel(ctx, A.x, y, A.w, bh, owned ? T.color : undefined);
          UI.text(ctx, T.name.toUpperCase(), A.x + 16, y + 12, { size: 16, bold: true, color: T.color });
          UI.paragraph(ctx, T.desc, A.x + 16, y + 36, A.w - 330, { size: 12, color: '#b0bcd8' });
          UI.text(ctx, owned ? `Ahora: ${T.count + L.count} vants · potencia +${Math.round(V.power * L.power * 100)} %` : 'No comprados', A.x + 16, y + bh - 20, { size: 12, color: '#6fe6ff' });
        }));
        const bx = A.x + A.w - 270;
        if (!owned) {
          W.push({ x: bx, y: y + bh / 2 - 21, w: 250, h: 42, color: '#ffd36b', label: `COMPRAR · ${T.price} cr`, enabled: pr.canBuyVant(t),
            onClick: () => { if (pr.buyVant(t)) app.notify(`${T.name} comprados. Equípalos en NAVES.`, '#5dff8a', 4); } });
          return;
        }
        ['count', 'power'].forEach((line, j) => {
          const cost = pr.vantUpgradeCost(t, line), by = y + 8 + j * (bh / 2 - 4);
          W.push({ x: bx, y: by, w: 250, h: bh / 2 - 12, color: '#ffd36b', size: 12,
            label: `${V.lines[line].name} ${L[line]}/${V.maxLevel} · ` + (cost === null ? 'MÁXIMO' : `${cost} cr`), enabled: pr.canUpgradeVant(t, line),
            onClick: () => { if (pr.buyVantUpgrade(t, line)) app.notify(`${T.name}: ${V.lines[line].name} nivel ${L[line] + 1}`, '#5dff8a'); } });
        });
      });
    },

    // --- Pestaña CÓDICE ---
    codex(app, A, W) {
      const pr = app.progress, ids = G.data.codexOrder || G.data.enemyOrder, rowH = 30;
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
        if (!k) {
          UI.text(ctx, '???', x, D.y + 18, { size: 24, bold: true, color: '#5a6478' });
          UI.paragraph(ctx, 'Sin datos. Destruye uno para completar la entrada.', x, D.y + 60, D.w - 40, { size: 14, color: '#9fb3d9' });
          return;
        }
        UI.text(ctx, def.name.toUpperCase(), x, D.y + 18, { size: 24, bold: true, color: def.color });
        // Dibujo del enemigo con su forma vectorial
        ctx.save();
        ctx.translate(D.x + D.w - 90, D.y + 80);
        const sc = 36 / def.radius;
        ctx.scale(sc, sc);
        ctx.rotate(-Math.PI / 2);
        (G.EnemyShapes[def.shape] || G.EnemyShapes.blob)(ctx, { radius: def.radius, ab: {}, x: 0, markOn: false }, def.color, app.time);
        ctx.restore();
        const dmg = def.weapon ? `${def.weapon.dmg} por disparo` : def.contactDmg ? `${def.contactDmg} por contacto` : 'especial';
        const hull = def.boss ? def.boss.parts.filter((q) => q.role === 'core').reduce((n, q) => n + G.data.enemies[q.type].hp, 0) : def.hp;   // jefes: suma de núcleos
        const stats = [['Casco', hull], ['Velocidad', def.speed], ['Daño', dmg], ['Créditos', def.credits], ['Bajas', pr.data.codex[id]]];
        let y = D.y + 60;
        for (const [a, b] of stats) {
          UI.text(ctx, a, x, y, { size: 13, color: '#9fb3d9' });
          UI.text(ctx, String(b), x + 120, y, { size: 13, bold: true, color: '#e8f0ff' });
          y += 21;
        }
        UI.paragraph(ctx, G.data.codex[id], x, y + 14, D.w - 40, { size: 14 });
      }));
    },

    // --- Pestaña CONTROLES: reasignar teclas (clic en una acción y pulsar la nueva tecla) ---
    controls(app, A, W) {
      const pr = app.progress, K = G.Keys, rowH = 34, colW = Math.min(420, Math.floor((A.w - 20) / 2));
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
      const by = A.y + 8 * rowH + 10;
      W.push({ x: A.x, y: by, w: 300, h: 40, align: 'left', label: 'RESTABLECER TECLAS',
        onClick: () => { stop(); K.reset(); pr.setOption('keys', {}); app.notify('Teclas restablecidas', '#5dff8a'); } });
      W.push(deco((ctx) => {
        UI.text(ctx, 'Clic en una acción y pulsa la tecla nueva. Si ya la usaba otra acción, se intercambian (en azul: tecla cambiada).',
          A.x, by + 56, { size: 12, color: '#9fb3d9' });
        UI.text(ctx, 'Fijas: Esc (pausa/atrás) · Enter (confirmar) · Tab (mapa) · Ratón: clic izq. disparar.',
          A.x, by + 76, { size: 12, color: '#566078' });
      }));
    },

    // --- Pestaña OPCIONES ---
    options(app, A, W) {
      const pr = app.progress, o = pr.options, x = A.x, bw = 300;
      W.push({ x, y: A.y, w: bw, h: 40, align: 'left', label: `AYUDA EN PANTALLA: ${o.showHint ? 'SÍ' : 'NO'}`,
        onClick: () => pr.setOption('showHint', !o.showHint) });
      W.push({ x: x + bw + 20, y: A.y, w: 260, h: 40, align: 'left', label: `VOLUMEN: ${Math.round(o.volume * 100)} %`,
        onClick: () => {   // 0 → 25 → 50 → 75 → 100 → 0
          const v = Math.round(o.volume * 4) / 4, next = v >= 1 ? 0 : v + 0.25;
          pr.setOption('volume', next); G.Audio.setVolume(next); G.Audio.play('ui');
        } });
      W.push(deco((ctx) => {
        UI.text(ctx, 'DIFICULTAD (daño de los enemigos)', x, A.y + 62, { size: 13, color: '#9fb3d9' });
        UI.text(ctx, app.persistent ? 'La partida se guarda sola en este navegador (localStorage).'
          : 'Este navegador no permite guardar: la partida se perderá al cerrar.', x, A.y + 260,
        { size: 12, color: app.persistent ? '#566078' : '#ff8a6a' });
      }));
      G.data.difficultyOrder.forEach((d, i) => {
        const D = G.data.difficulty[d];
        W.push({ x: x + i * 160, y: A.y + 84, w: 150, h: 38, size: 13, label: `${D.name} ×${D.enemyDmg}`, selected: o.difficulty === d,
          onClick: () => pr.setOption('difficulty', d) });
      });
      const wiping = app.confirm && app.confirm.id === 'wipe';
      W.push({ x, y: A.y + 150, w: bw, h: 40, align: 'left', color: '#ff6a6a', textColor: wiping ? '#ff6a6a' : undefined,
        label: wiping ? '¿SEGURO? PULSA OTRA VEZ' : 'BORRAR PARTIDA',
        onClick: () => {
          if (!wiping) { app.confirm = { id: 'wipe', t: 4 }; return; }
          app.confirm = null;
          app.newGame();
          app.notify('Partida borrada: empiezas de cero', '#ff8a6a');
        } });
      W.push({ x, y: A.y + 200, w: bw, h: 40, align: 'left', label: 'MENÚ PRINCIPAL', onClick: () => app.setScreen('menu') });
    },
  };

  // ---------------------------------------------------------------- Resultados de una salida
  G.Screens.result = {
    layout(app, cam) {
      const r = app.result, pr = app.progress, W = [];
      const bad = r.reason === 'dead' || r.reason === 'defeat';
      const lines = [['Tiempo', fmtTime(r.time || 0)], ['Bajas', r.kills], ['Créditos obtenidos (bajas y objetos)', `+${r.credits}`]];
      if (r.reward) lines.push(['Recompensa de la misión', r.reward.first || r.reward.credits ? `+${r.reward.credits}` : 'ya cobrada']);
      if (r.secondary && r.secondary.length) lines.push(['Objetivos secundarios', `${r.secondary.filter((s) => s.done).length}/${r.secondary.length}`]);
      lines.push(['Créditos en total', pr.credits]);
      for (const f of r.fragments) lines.push(['Fragmento de plano', `${G.data.ships[f.ship].name} ${f.have}/${f.of}`]);
      const notes = [];
      if (r.record) notes.push([`${r.record.best ? '¡Nuevo récord! ' : ''}Aguantaste ${fmtTime(r.record.time)} (${r.record.wave} oleadas). Mejor: ${fmtTime(pr.data.records.survival.time)}`, r.record.best ? '#5dff8a' : '#9fb3d9']);
      if (r.failText) notes.push([r.failText, '#ff8a6a']);
      if (r.reward && r.reward.unlocked.length) {
        notes.push(['Nuevas naves en la tienda: ' + r.reward.unlocked.map((s) => G.data.ships[s].name).join(', '), '#5dff8a']);
      }
      const m = G.data.missionById(r.missionId), R = m && m.rewards;
      if (r.reward && r.reward.first && R && R.freeUpgrade) notes.push([`Mejora de ${G.data.upgrades.lines[R.freeUpgrade].name} nivel 1 gratis`, '#5dff8a']);
      if (r.newCodex.length) notes.push(['Nuevas entradas del códice: ' + r.newCodex.map((id) => G.data.enemies[id].name).join(', '), '#6fe6ff']);
      const w = 560, h = Math.min(cam.viewH - 20, 170 + lines.length * 26 + notes.length * 40);
      const x = cam.viewW / 2 - w / 2, y = cam.viewH / 2 - h / 2;
      W.push(deco((ctx) => {
        UI.panel(ctx, x, y, w, h, bad ? 'rgba(255,90,90,0.5)' : 'rgba(110,230,255,0.4)');
        const title = r.reason === 'dead' ? 'NAVE DESTRUIDA' : r.reason === 'victory' ? 'MISIÓN CUMPLIDA'
          : r.reason === 'defeat' ? 'MISIÓN FALLIDA' : 'REGRESO AL HANGAR';
        UI.text(ctx, title, x + w / 2, y + 24, { size: 28, bold: true, align: 'center',
          color: bad ? '#ff6a6a' : r.reason === 'victory' ? '#5dff8a' : '#e8f0ff' });
        UI.text(ctx, m ? m.title : '', x + w / 2, y + 62, { size: 14, align: 'center', color: '#9fb3d9' });
        let yy = y + 96;
        for (const [a, b] of lines) {
          UI.text(ctx, a, x + 40, yy, { size: 14, color: '#9fb3d9' });
          UI.text(ctx, String(b), x + w - 40, yy, { size: 14, bold: true, align: 'right', color: '#e8f0ff' });
          yy += 26;
        }
        yy += 6;
        for (const [t, c] of notes) yy = UI.paragraph(ctx, t, x + 40, yy, w - 80, { size: 13, color: c }) + 4;
      }));
      W.push({ x: x + w / 2 - 120, y: y + h - 62, w: 240, h: 42, label: 'CONTINUAR', onClick: () => app.leaveResult() });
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
      const cx = cam.viewW / 2, y = cam.viewH / 2 + 56, bw = 260;
      return [
        { x: cx - bw / 2, y, w: bw, h: 40, label: 'CONTINUAR', onClick: () => { app.game.state = 'playing'; } },
        { x: cx - bw / 2, y: y + 52, w: bw, h: 40, label: 'VOLVER AL HANGAR', onClick: () => app.endSortie('abandon') },
      ];
    },
  };
})();
