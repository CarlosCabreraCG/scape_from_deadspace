// Punto de entrada: crea el canvas, la entrada, la cámara y la aplicación (menús + partida), y arranca el bucle.
(function () {
  const canvas = document.getElementById('game');
  canvas.tabIndex = 0;
  const ctx = canvas.getContext('2d');

  const input = new G.Input(canvas);
  for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => G.Audio.resume());   // WebAudio exige un gesto previo
  const camera = new G.Camera();
  const starfield = new G.Starfield();
  const debug = new G.Debug();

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

  function update(dt) {
    if (G.dev && input.pressed('F3')) debug.toggle();
    G.Touch.update(dt, app);
    app.update(dt);
  }

  function render(alpha) {
    const game = app.game;
    camera.interpolate(alpha);

    // Todo se dibuja en px CSS; el dpr se aplica aquí una vez.
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    starfield.draw(ctx, camera, loop.time + alpha * loop.step);

    if (app.screen !== 'mission') {
      app.drawMenu(ctx);
      return;
    }

    // Mundo
    ctx.save();
    camera.apply(ctx);
    debug.drawWorld(ctx, camera, input);
    game.drawWorld(ctx, game.state === 'paused' ? 1 : alpha);
    ctx.restore();
    G.Dark.draw(ctx, game, camera);   // visión limitada del Espacio Oscuro (solo si game.dark)

    // Pantalla
    const hk = Math.max(0.55, Math.min(1, camera.viewH / 600));   // HUD más pequeño en móvil
    if (hk < 1) {
      const hc = Object.create(camera);
      hc.viewW = camera.viewW / hk; hc.viewH = camera.viewH / hk;
      ctx.save(); ctx.scale(hk, hk);
      G.HUD.draw(ctx, game, hc);
      ctx.restore();
    } else G.HUD.draw(ctx, game, camera);
    app.drawMissionOverlay(ctx);
    G.Touch.draw(ctx, app, camera);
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
  }

  const loop = new G.Loop(update, render, () => input.endStep());
  G.loop = loop;
  loop.start();
})();
