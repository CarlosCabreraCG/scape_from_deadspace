// SOLO DESARROLLO. En dev/bot.html: ?modo=activo|pasivo|ruta  &nave=vigia  &mision=m05  &vel=4 (pasos por cuadro).
(function () {
  const q = new URLSearchParams(location.search), app = G.app;
  const bot = new G.Bot(q.get('modo') || 'activo'), vel = Math.max(1, +q.get('vel') || 1);
  const box = document.body.appendChild(document.createElement('pre'));
  box.style.cssText = 'position:fixed;top:8px;left:50%;transform:translateX(-50%);margin:0;padding:6px 10px;background:#000b;color:#9fffb0;font:12px Consolas,monospace;pointer-events:none;z-index:9';
  const update = app.update.bind(app);
  bot.start(app, q.get('nave') || 'vigia', q.get('mision') || 'm03');
  app.update = (dt) => {
    for (let i = 0; i < vel && !bot.log.result; i++) bot.tick(app, dt, update);
    const L = bot.log, ob = bot.lastOb, w = L.waves[L.waves.length - 1];
    box.textContent = `BOT ${L.mode} · ${L.ship} · t=${bot.t.toFixed(0)} s · ${bot.phase || ''}` +
      (w ? ` · oleada ${w.leg}.${w.n}` : '') + (ob ? ` · Obregon ${Math.round(100 * ob.hp / ob.maxHp)} %` : '') +
      (L.arrive ? `\nllegó a la cápsula con ${Math.round(100 * L.arrive.hp)} %` : '') +
      (L.capsule ? ` · se retira con ${Math.round(100 * L.capsule.hp)} %` : '') + (L.result ? `\nFIN: ${L.result.result}` : '');
  };
  G.bot = bot;
})();
