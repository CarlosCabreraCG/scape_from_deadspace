// Supervivencia contra legionarios (secundaria S6): oleadas sin fin hechas solo de legionarios espejo, cada uno con su
// propia nave. Datos en G.data.legionArena. Con `game.legionDev` (botón de desarrollador, solo con ?dev) salen las mejores
// naves, estén o no desbloqueadas, con todas las mejoras; si no, variaciones de la nave del jugador.
(function () {
  const pick = (list) => list[Math.floor(Math.random() * list.length)];

  // Nave, mejoras y vants con los que sale un legionario.
  function loadout(g) {
    const D = G.data, U = G.util;
    if (g.legionDev) {
      const ship = pick(D.shipOrder.slice().sort((a, b) => D.ships[b].price - D.ships[a].price).slice(0, D.legionArena.devTop));
      const upgrades = {};
      for (const line of D.upgrades.order) upgrades[line] = D.upgradeAvailable(ship, line) ? D.upgradeMax(line) : 0;
      return { ship, upgrades, drones: { type: pick(D.droneOrder), count: D.droneMax, dmg: D.droneLineMax, spec: D.droneLineMax } };
    }
    // Jugador: su nave equipada; cada mejora entre 0 y la comprada, y uno de sus vants con una cantidad al azar.
    const upgrades = {};
    for (const [line, lvl] of Object.entries(g.upgrades || {})) upgrades[line] = U.randInt(0, lvl);
    const type = pick(Object.keys(g.ownedDrones || {}));
    return { ship: g.shipId, upgrades, drones: type ? { type, count: U.randInt(1, g.ownedDrones[type]) } : null };
  }

  function spawn(g, defId) {
    const p = g.player, U = G.util, A = G.data.legionArena, L = loadout(g);
    let x = p.x + A.min, y = p.y;
    for (let t = 0; t < 40; t++) {
      const a = Math.random() * Math.PI * 2, d = U.rand(A.min, A.max);
      const tx = p.x + Math.cos(a) * d, ty = p.y + Math.sin(a) * d;
      if (g.map.inPlayable(tx, ty) && g.map.isFree(tx, ty, 40)) { x = tx; y = ty; break; }
    }
    g.mirrorShip = L.ship; g.mirrorUpgrades = L.upgrades; g.mirrorDrones = L.drones; g.mirrorPlain = A.copyHull;
    const e = g.spawnEnemy(defId, x, y);
    const ship = G.data.ships[L.ship];
    e.def.color = ship.color;          // se reconoce la nave copiada por su color
    e.shipName = ship.name;
    e.credits = A.credits;
    e.tag = 'legion'; e.awake = true; e.face(p.x, p.y);
    return e;
  }

  const alive = (g) => g.enemies.filter((e) => e.alive && e.tag === 'legion');

  Object.assign(G.MissionSteps, {
    legionArena: {
      start(s, m, g) { g.stopWaves(); g.legionWave = 0; s.wait = G.data.legionArena.first; },
      update(s, m, g, dt) {
        if (alive(g).length) return;
        s.wait -= dt;
        if (s.wait > 0) return;
        const A = G.data.legionArena, n = ++g.legionWave;
        const count = Math.min(A.maxCount, 1 + Math.floor((n - 1) / A.growEvery));
        const heraldo = n < A.heraldFrom ? 0 : Math.min(A.heraldMax, (n - A.heraldFrom + 1) * A.heraldStep);
        const names = [];
        for (let i = 0; i < count; i++) names.push(spawn(g, Math.random() < heraldo ? 'legionario3' : 'legionario2').shipName);
        g.toast(`Oleada ${n}: ${names.join(' · ')}`, '#ff7ab0');
        s.wait = A.rest;
      },
      done() { return false; },
      objective(s, m, g) {
        const left = alive(g);
        let best = null, bd = Infinity;
        for (const e of left) { const d = g.distTo(e); if (d < bd) { bd = d; best = e; } }
        if (!best) return { text: `Prepárate: oleada ${g.legionWave + 1}`, x: null, y: null };
        return { text: `Oleada ${g.legionWave} de legionarios`, x: best.x, y: best.y, info: `quedan ${left.length}` };
      },
    },
  });
})();
