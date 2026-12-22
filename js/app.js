// Aplicación: máquina de estados de pantallas  menu -> hangar -> mission -> result -> hangar.
// Guarda el progreso (G.Progress) y una única partida (G.Game) que se reinicia en cada salida.
G.App = class {
  // storage: localStorage (o null si no se puede guardar). canvas: opcional, para cambiar el cursor.
  constructor(input, camera, storage, canvas = null) {
    this.input = input;
    this.camera = camera;
    this.canvas = canvas;
    this.persistent = !!storage;
    const st = storage || G.Save.memoryStorage();
    this.hasSave = G.Save.exists(st);
    this.progress = new G.Progress(st);
    this.game = new G.Game(input, camera);

    this.tab = 'missions';
    G.Audio.setVolume(this.progress.options.volume);   // volumen guardado
    G.Keys.load(this.progress.options.keys);           // controles guardados
    this.sel = { mission: 'sim', ship: this.progress.data.currentShip, upgradeShip: null, codex: G.data.enemyOrder[0] };
    this.scroll = { missions: 0, ships: 0, codex: 0 };
    this.vantWarn = null;      // aviso "nave sin vants" antes de lanzar { id }
    this.vantPopup = null;     // selector de vants { ship }
    this.vantHighlight = 0;    // s que queda resaltada la casilla de vants en NAVES
    this.confirm = null;       // confirmación de dos pasos { id, t }
    this.rebind = null;        // acción cuya tecla se está reasignando (pestaña CONTROLES)
    this.notice = null;        // aviso breve en los menús { text, color, t }
    this.result = null;        // resumen de la última salida
    this.carry = null;         // lo conseguido en intentos anteriores de la salida actual (reintentos)
    this.missionId = null;
    this.previews = new Map(); // naves de muestra para el hangar
    this.time = 0;
    this.setScreen('menu');
    if (!this.persistent) this.notify('Este navegador no permite guardar: la partida se perderá al cerrar.', '#ff8a6a', 6);
  }

  setScreen(s) {
    this.screen = s;
    this.confirm = null;
    if (this.canvas) this.canvas.style.cursor = s === 'mission' ? 'crosshair' : 'default';
    if (s !== 'mission') { const c = this.camera; c.trauma = 0; c.shakeX = c.shakeY = 0; }
  }

  setTab(id) { this.tab = id; this.confirm = null; this.input.capture = null; this.rebind = null; }

  notify(text, color = '#e8f0ff', t = 3) { this.notice = { text, color, t }; }

  newGame() {
    this.progress.newGame();
    this.hasSave = true;
    this.sel.mission = 'sim';
    this.sel.ship = this.progress.data.currentShip;
    this.sel.upgradeShip = null;
    this.tab = 'missions';
    this.setScreen('hangar');
  }

  continueGame() { this.setScreen('hangar'); }

  // Nave de muestra (stats con mejoras y dibujo) para el hangar.
  previewShip(id, upgrades) {
    const key = id + JSON.stringify(upgrades || {});
    let s = this.previews.get(key);
    if (!s) { s = new G.PlayerShip(id, 0, 0, upgrades); this.previews.set(key, s); }
    return s;
  }

  // ---------- Salidas ----------
  // El simulador siempre; una misión de la campaña cuando tenga definición jugable y no esté bloqueada.
  canLaunch(id) {
    if (id === 'sim') return true;
    return !!G.data.missionDefs[id] && this.progress.missionState(id) !== 'locked';
  }

  // Lanza desde el hangar: si la nave no lleva vants (y ya están habilitados) antes avisa.
  tryLaunch(id) {
    const pr = this.progress;
    if (this.canLaunch(id) && pr.vantsUnlocked() && !pr.vantOf(pr.data.currentShip) && !pr.vd.hideWarn) { this.vantWarn = { id }; return false; }
    return this.startSortie(id);
  }

  // "De acuerdo" del aviso: lleva a NAVES con la nave actual y resalta la casilla de vants.
  goEquipVants() {
    this.vantWarn = null;
    this.sel.ship = this.progress.data.currentShip;
    this.setTab('ships');
    this.vantHighlight = 8;
  }

  startSortie(id) {
    if (!this.canLaunch(id)) return false;
    const pr = this.progress, g = this.game, opt = pr.options;
    const m = G.data.missionById(id), def = id === 'sim' ? G.data.simulator : G.data.missionDefs[id];
    g.shipId = pr.data.currentShip;
    // Mejor nave de la flota del jugador (la copian los legionarios espejo): la más avanzada según el orden de la tienda.
    g.mirrorShip = pr.data.ships.reduce((best, id) => (G.data.shipOrder.indexOf(id) > G.data.shipOrder.indexOf(best) ? id : best), 'vigia');
    g.upgrades = pr.upgradesOf(g.shipId);
    g.vant = pr.vantConfig(g.shipId);
    g.ownedTokens = (pr.data.tokens || []).slice();   // fichas ya conseguidas (no vuelven a aparecer)
    g.level = id === 'sim' || m.level === 'progress' ? pr.simLevel() : m.level;   // las secundarias escalan con el progreso
    g.progressLevel = pr.simLevel();
    g.asilUnlocked = !!pr.data.flags.asil;   // la invocación (C) se desbloquea con la misión D3
    g.mapId = def.map || 'sandbox';
    g.waveSetId = def.waveSet || null;   // las misiones arrancan sus oleadas desde el guion
    g.missionDef = def;
    g.retryFrom = null;
    g.sortie = { secondaryDone: {}, firstTime: !pr.isDone(id) };   // firstTime: botín que solo sale la primera vez (nivel 3)
    g.enemyDmgMult = (G.data.difficulty[opt.difficulty] || G.data.difficulty.normal).enemyDmg;
    g.showHint = opt.showHint;
    g.reset();
    this.missionId = id;
    this.carry = null;
    this.setScreen('mission');
    return true;
  }

  // Lo conseguido en el intento actual.
  collect() {
    const g = this.game;
    return { credits: g.credits, kills: g.kills, time: g.time,
      inventory: Object.assign({}, g.inventory), killsByType: Object.assign({}, g.killsByType), tokenIds: g.tokenIds.slice() };
  }

  static mergeSortie(a, b) {
    if (!a) return b;
    const sum = (x, y) => { const o = Object.assign({}, x); for (const k in y) o[k] = (o[k] || 0) + y[k]; return o; };
    return { credits: a.credits + b.credits, kills: a.kills + b.kills, time: a.time + b.time,
      inventory: sum(a.inventory, b.inventory), killsByType: sum(a.killsByType, b.killsByType),
      tokenIds: (a.tokenIds || []).concat(b.tokenIds || []) };
  }

  // Termina la salida: pasa lo conseguido al guardado y muestra los resultados.
  // reason: victory | defeat (misión fallida) | dead (nave destruida) | abandon (desde la pausa)
  // Las bajas y los objetos recogidos se cobran siempre, también al fallar o abandonar; la recompensa
  // de la misión, solo al ganarla (la pasa finishVictory en `reward`).
  endSortie(reason, reward = null) {
    const g = this.game, s = G.App.mergeSortie(this.carry, this.collect());
    this.carry = null;
    this.progress.data.options.showHint = g.showHint; // H durante la partida
    const banked = this.progress.bankSortie(s);
    const secDefs = (g.missionDef && g.missionDef.secondary) || [];
    this.result = Object.assign({
      reason, missionId: this.missionId, time: s.time, reward,
      failText: reason === 'defeat' ? g.endReason : '',
      secondary: secDefs.map((d) => ({ text: d.text, done: !!g.sortie.secondaryDone[d.id] })),
    }, banked);
    if (this.missionId === 'sv') {   // Supervivencia: récord local de tiempo aguantado
      const wave = Math.max(0, g.spawner.number - 1);
      this.result.record = { time: s.time, wave, best: this.progress.recordSurvival(s.time, wave) };
    }
    this.hasSave = true;
    this.setScreen('result');
  }

  // Sale de la pantalla de resultados: tras el final del juego (misión 17), los créditos.
  leaveResult() {
    const r = this.result;
    if (r && r.reason === 'victory' && r.missionId === 'm17') { this.creditsT = 0; this.setScreen('credits'); }
    else this.setScreen('hangar');
  }

  // Misión ganada: recompensas (la primera vez) y desbloqueos.
  finishVictory() {
    const r = this.missionId === 'sim' ? null : this.progress.completeMission(this.missionId);
    this.endSortie('victory', r);
  }

  // ---------- Bucle ----------
  update(dt) {
    this.time += dt;
    if (this.vantHighlight > 0) this.vantHighlight -= dt;
    if (this.notice && (this.notice.t -= dt) <= 0) this.notice = null;
    if (this.confirm && (this.confirm.t -= dt) <= 0) this.confirm = null;
    if (this.screen === 'mission') { this.updateMission(dt); return; }

    this.camera.snapTo(this.time * 30, this.time * 9); // el fondo estrellado se desplaza despacio
    const scr = G.Screens[this.screen];
    if (scr.update) scr.update(this, dt);
    if (G.Screens[this.screen] === scr) { const v = this.menuView(); G.UI.click(scr.layout(this, v.cam), v.input); }
  }

  // Vista virtual para menús: en pantallas pequeñas (móvil) se diseña para ~960x640 y se escala todo (dibujo y ratón).
  menuView() {
    const c = this.camera, k = Math.min(1, c.viewH / 640, c.viewW / 960), i = this.input;
    if (k >= 1) return { k: 1, cam: c, input: i };
    const cam = Object.create(c);
    cam.viewW = c.viewW / k; cam.viewH = c.viewH / k;
    const input = Object.create(i);
    input.mouse = Object.assign({}, i.mouse, { x: i.mouse.x / k, y: i.mouse.y / k });
    return { k, cam, input };
  }

  updateMission(dt) {
    const g = this.game, input = this.input;
    if (g.state === 'won' && g.deadT > 1.2 && (input.pressed('Enter') || input.pressed('Escape') || g.deadT > 8)) {
      this.finishVictory();
      return;
    }
    if ((g.state === 'dead' || g.state === 'failed') && g.deadT > 1) {
      if (input.pressed('Escape')) { this.endSortie(g.state === 'dead' ? 'dead' : 'defeat'); return; }
      // Enter: Game.update reintenta desde el último punto de control; antes se guarda lo conseguido en este intento.
      if (input.pressed('Enter')) this.carry = G.App.mergeSortie(this.carry, this.collect());
    }
    if (g.state === 'paused') { const v = this.menuView(); if (G.UI.click(G.Screens.pause.layout(this, v.cam), v.input)) return; }
    g.update(dt);
  }

  // Encima del mundo y del HUD durante la partida.
  drawMissionOverlay(ctx) {
    if (this.game.state === 'paused') this.drawScaled(ctx, G.Screens.pause);
  }

  drawScaled(ctx, scr) {
    const v = this.menuView();
    ctx.save();
    ctx.scale(v.k, v.k);
    G.UI.draw(ctx, scr.layout(this, v.cam), v.input);
    ctx.restore();
  }

  // Pantallas de menú (el fondo estrellado ya está dibujado).
  drawMenu(ctx) {
    const cam = this.camera;
    this.drawScaled(ctx, G.Screens[this.screen]);
    const n = this.notice;
    if (!n) return;
    ctx.save();
    ctx.globalAlpha = Math.min(1, n.t * 2);
    ctx.font = G.UI.font(14, true);
    const w = ctx.measureText(n.text).width + 30, y = cam.viewH - 78;
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(cam.viewW / 2 - w / 2, y, w, 30);
    G.UI.text(ctx, n.text, cam.viewW / 2, y + 15, { size: 14, bold: true, color: n.color, align: 'center', baseline: 'middle' });
    ctx.restore();
  }
};
