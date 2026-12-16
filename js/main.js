// Punto de entrada: crea el canvas, la entrada, la cámara y la partida, y arranca el bucle.
(function () {
  const canvas = document.getElementById('game');
  canvas.tabIndex = 0;
  const ctx = canvas.getContext('2d');

  const input = new G.Input(canvas);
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

  const game = new G.Game(input, camera);
  G.game = game;

  function update(dt) {
    if (input.pressed('F3')) debug.toggle();
    game.update(dt);
  }

  function render(alpha) {
    camera.interpolate(alpha);

    // Todo se dibuja en px CSS; el dpr se aplica aquí una vez.
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    starfield.draw(ctx, camera, loop.time + alpha * loop.step);

    // Mundo
    ctx.save();
    camera.apply(ctx);
    debug.drawWorld(ctx, camera, input);
    game.drawWorld(ctx, game.state === 'paused' ? 1 : alpha);
    ctx.restore();

    // Pantalla
    G.HUD.draw(ctx, game, camera);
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
