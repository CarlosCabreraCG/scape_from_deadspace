// Punto de entrada: crea el canvas, la entrada, la cámara y la aplicación (menús + partida), y arranca el bucle.
(function () {
  const canvas = document.getElementById('game');
  canvas.tabIndex = 0;
  const ctx = canvas.getContext('2d');

  const input = new G.Input(canvas);
  for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => G.Audio.resume());   // WebAudio exige un gesto previo
  const camera = new G.Camera();
  const starfield = new G.Starfield();
  // #dev
  const debug = new G.Debug();
  // #/dev

  // --- Redimensionado con soporte de pantallas HiDPI ---
  let dpr = 1;
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth, h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    camera.resize(w, h);
  }
  window.addEventListener('resize', resize);
  resize();

  const app = new G.App(input, camera, G.Save.browserStorage(), canvas);
  G.app = app;
  G.Touch.init(input, canvas, app);
  G.game = app.game;

  // Móvil en vertical: el juego es apaisado. Se pide girar el dispositivo y la partida se pausa. Solo en móviles: en un PC una ventana
  // estrecha no se puede "girar".
  const portrait = () => G.Touch.mobile && camera.viewH > camera.viewW && camera.viewW < 700;

  function update(dt) {
    if (portrait() && app.screen === 'mission' && app.game.state === 'playing') app.game.state = 'paused';
    // #dev
    if (G.dev && input.pressed('F3')) debug.toggle();
    // #/dev
    G.Touch.update(dt, app);
    app.update(dt);
  }

  function render(alpha) {
    const game = app.game;
    camera.interpolate(alpha);

    // Todo se dibuja en px CSS; el dpr se aplica aquí una vez.
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    starfield.draw(ctx, camera, loop.time + alpha * loop.step);

    const ui = app.ui(), s = G.UI.scale;   // interfaz escalada en pantallas grandes
    if (app.screen !== 'mission') {
      ctx.setTransform(dpr * s, 0, 0, dpr * s, 0, 0);
      app.drawMenu(ctx);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      drawRotate();
      return;
    }

    // Mundo
    ctx.save();
    camera.apply(ctx);
    // #dev
    debug.drawWorld(ctx, camera, input);
    // #/dev
    game.drawWorld(ctx, game.state === 'paused' ? 1 : alpha);
    ctx.restore();
    G.Dark.draw(ctx, game, camera);   // visión limitada del Espacio Oscuro (solo si game.dark)

    // Pantalla
    // HUD más pequeño en pantallas bajas; en táctil se reduce menos (el HUD táctil tiene menos cosas y el texto debe leerse).
    const hk = s > 1 ? 1 : G.Touch.active ? Math.max(0.75, Math.min(1, camera.viewH / 440)) : Math.max(0.55, Math.min(1, camera.viewH / 600));
    G.HUD.k = s * hk;   // px CSS por unidad del HUD (lo usa G.Touch para colocar lo suyo)
    let hud = ui;
    if (hk < 1) {
      hud = Object.create(camera);
      hud.viewW = camera.viewW / hk; hud.viewH = camera.viewH / hk;
      hud.worldToScreen = (x, y) => { const p = camera.worldToScreen(x, y); return { x: p.x / hk, y: p.y / hk }; };
    }
    ctx.setTransform(dpr * s * hk, 0, 0, dpr * s * hk, 0, 0);
    G.HUD.draw(ctx, game, hud);
    ctx.setTransform(dpr * s, 0, 0, dpr * s, 0, 0);
    app.drawMissionOverlay(ctx);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    G.Touch.draw(ctx, app, camera);
    // #dev
    debug.drawScreen(ctx, {
      viewW: camera.viewW,
      fps: loop.fps,
      ups: loop.ups,
      entities: game.entityCount,
      camX: camera.x, camY: camera.y, zoom: camera.zoom,
      mouseX: input.mouse.worldX, mouseY: input.mouse.worldY,
      buttons: input.buttons.map((b) => (b ? 1 : 0)).join(' '),
      keys: [...input.keys].join(' '),
      time: loop.time,
      extra: `Vel: ${Math.hypot(game.player.vx, game.player.vy).toFixed(0)} px/s  (${game.player.vx.toFixed(0)}, ${game.player.vy.toFixed(0)})`,
    });
    // #/dev
    drawRotate();
  }

  function drawRotate() {
    if (!portrait()) return;
    const W = camera.viewW, H = camera.viewH;
    ctx.fillStyle = 'rgba(2,6,14,0.92)';
    ctx.fillRect(0, 0, W, H);
    ctx.save();
    ctx.translate(W / 2, H / 2 - 40);
    ctx.rotate(Math.sin(loop.time * 2) * 0.5 - 0.5);   // teléfono que gira
    ctx.strokeStyle = '#6fe6ff'; ctx.lineWidth = 3;
    ctx.strokeRect(-22, -38, 44, 76);
    ctx.fillStyle = '#6fe6ff'; ctx.fillRect(-6, 30, 12, 3);
    ctx.restore();
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#e8f0ff'; ctx.font = 'bold 18px Consolas, monospace';
    ctx.fillText('Gira el dispositivo', W / 2, H / 2 + 50);
    ctx.fillStyle = '#9fb3d9'; ctx.font = '13px Consolas, monospace';
    ctx.fillText('Escape from Darkspace se juega en horizontal', W / 2, H / 2 + 76);
  }

  const loop = new G.Loop(update, render, () => input.endStep());
  G.loop = loop;
  loop.start();
})();
