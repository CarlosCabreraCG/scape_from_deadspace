// Sistema de oleadas: composición, retardos y puntos de aparición fuera de pantalla.
// Una oleada: { groups: [{ type, count, delay }], timeout, clearAt, after }
//   delay   : s desde el inicio de la oleada hasta que aparece ese grupo
//   timeout : s máximos antes de pasar a la siguiente aunque queden enemigos (por defecto 45)
//   clearAt : se da por superada cuando quedan <= clearAt enemigos de la oleada (por defecto 0)
//   after   : pausa antes de la siguiente (por defecto 4 s)
// Un grupo con `last: true` sale cuando ya no quedan enemigos de los demás grupos (o al agotarse `timeout`); desde ahí la
// oleada solo termina al derrotarlo. `say`: diálogo de la misión que suena al salir ese grupo.
// Opciones de un conjunto fijo: loop (al acabar la lista vuelve a empezar: oleadas sin fin), quiet (sin aviso de
// "OLEADA n") y maxAlive (no empieza otra oleada mientras queden tantos enemigos suyos en juego).
// Un conjunto (G.data.waveSets) puede ser una lista fija ({ waves: [...] }) o infinito ({ generator: 'arena' }).
G.data = G.data || {};

// (Las misiones pueden añadir sus propios conjuntos en js/data/missions/, que se cargan antes que este archivo.)
G.data.waveSets = Object.assign(G.data.waveSets || {}, {
  // Modo arena: oleadas infinitas con presupuesto creciente; los tipos se desbloquean poco a poco.
  arena: { generator: 'arena', firstDelay: 20 },

  // Nivel 1 "Señal perdida": 6 oleadas de Strains, con Espinas desde la 3ª (DISENO.md 6).
  m01: {
    firstDelay: 3,
    waves: [
      { groups: [{ type: 'strain', count: 6 }, { type: 'strain', count: 6, delay: 4 }] },
      { groups: [{ type: 'strain', count: 8 }, { type: 'strain', count: 8, delay: 5 }] },
      { groups: [{ type: 'strain', count: 8 }, { type: 'espina', count: 2, delay: 2 }, { type: 'strain', count: 8, delay: 6 }] },
      { groups: [{ type: 'espina', count: 3 }, { type: 'strain', count: 10, delay: 3 }, { type: 'strain', count: 10, delay: 8 }] },
      { groups: [{ type: 'strain', count: 12 }, { type: 'espina', count: 4, delay: 4 }, { type: 'strain', count: 12, delay: 9 }] },
      { groups: [{ type: 'strain', count: 14 }, { type: 'espina', count: 4, delay: 3 }, { type: 'strain', count: 14, delay: 6 },
        { type: 'espina', count: 3, delay: 10 }], clearAt: 0, timeout: 60 },
    ],
  },
});

// Coste de cada tipo para el generador de arena y oleada a partir de la cual aparece.
G.data.arenaCosts = {
  strain: [1, 1], espina: [2, 1], cardo: [4, 2], parasito: [1, 3], lumen: [4, 3], sembrador: [5, 4],
  marcador: [4, 4], vortice: [6, 5], acechador: [4, 5], macroAcechador: [16, 9], egida: [5, 6], medula: [5, 6], arpon: [9, 7],
  megaParasito: [7, 9], cirial: [12, 8], hidra: [9, 8], superHidra: [28, 12],
};

G.WaveDirector = class {
  // setId null o desconocido: director vacío y apagado (misiones antes de que su guion arranque oleadas).
  constructor(setId) {
    this.setId = G.data.waveSets[setId] ? setId : null;
    this.set = G.data.waveSets[setId] || { waves: [] };
    this.enabled = !!this.setId;
    this.allyTarget = null;      // aliado de misión al que va una parte de los enemigos (defensa/escolta)
    this.allyFrac = 0;
    this.index = 0;              // oleada actual (0 = primera)
    this.state = 'waiting';      // waiting | running | done
    this.t = this.set.firstDelay !== undefined ? this.set.firstDelay : 5;
    this.queue = [];
    this.elapsed = 0;
    this.members = [];           // enemigos de la oleada en curso
    this.wave = null;
    this.spawned = new Set();    // todos los que ha generado (solo con maxAlive)
  }

  get number() { return this.index + 1; }
  get total() { return this.set.waves && !this.set.loop ? this.set.waves.length : Infinity; }
  get remaining() { return this.members.filter((e) => e.alive).length + this.queue.reduce((s, g) => s + g.count, 0); }
  get done() { return this.state === 'done'; }

  getWave(i) {
    if (this.set.waves) return this.set.waves[this.set.loop ? i % this.set.waves.length : i];
    return G.WaveDirector.generators[this.set.generator](i);
  }

  update(dt, game) {
    if (!this.enabled || this.paused || !this.setId || this.state === 'done' || !game.player.alive) return;
    if (this.state === 'waiting') {
      this.t -= dt;
      if (this.t <= 0 && !this.crowded(game)) this.startWave(game);
      return;
    }
    // running
    this.elapsed += dt;
    for (let i = this.queue.length - 1; i >= 0; i--) {
      const g = this.queue[i];
      if (!g.last && this.elapsed >= g.delay) { this.spawnGroup(game, g.type, g.count, this.members); this.queue.splice(i, 1); }
    }
    const w = this.wave;
    let alive = this.members.filter((e) => e.alive).length;
    const late = this.elapsed > (w.timeout || 45);
    if (this.queue.length && this.queue.every((g) => g.last) && (alive === 0 || late)) {   // grupo final
      const out = [];
      this.queue = this.queue.filter((g) => {
        if (!this.spawnGroup(game, g.type, g.count, out).length) return true;   // sin sitio: se reintenta
        if (g.say && game.mission) game.mission.say(g.say);
        return false;
      });
      if (out.length) { this.members = out; this.finale = true; alive = out.length; }
    }
    if (this.queue.length === 0 && (alive <= (this.finale ? 0 : w.clearAt || 0) || (late && !this.finale))) {
      this.index++;
      if (this.index >= this.total) {
        this.state = 'done';
        game.toast('Oleadas superadas', '#9fffb0');
      } else {
        this.state = 'waiting';
        this.t = w.after !== undefined ? w.after : 4;
      }
    }
  }

  // ¿Se ha alcanzado el tope de enemigos vivos del conjunto? (los que el jugador dejó lejos, en memoria, no cuentan)
  crowded(game) {
    if (!this.set.maxAlive) return false;
    let n = 0;
    for (const e of game.enemies) if (e.alive && this.spawned.has(e)) n++;
    return n >= this.set.maxAlive;
  }

  startWave(game) {
    this.wave = this.getWave(this.index);
    this.state = 'running';
    this.elapsed = 0;
    this.members = [];
    this.finale = false;         // ya ha salido el grupo final (`last`)
    this.queue = this.wave.groups.map((g, i) => ({ type: g.type, count: g.count, last: !!g.last, say: g.say, delay: g.delay !== undefined ? g.delay : i * 1.5 }));
    if (!this.set.quiet) game.toast(`OLEADA ${this.number}${this.total < Infinity ? '/' + this.total : ''}`, '#ff8a6a');
  }

  // Busca un punto justo fuera de la pantalla, dentro del mapa y libre de asteroides.
  // spread: dispersión del grupo (para que ningún miembro aparezca a la vista).
  spawnPoint(game, spread = 0) {
    const c = game.camera, p = game.player;
    const hw = c.viewW / 2 / c.zoom, hh = c.viewH / 2 / c.zoom;
    // + adelanto máximo de la cámara + margen
    const dist = Math.sqrt(hw * hw + hh * hh) + c.lookAhead + 60 + spread * 1.42;
    for (let t = 0; t < 16; t++) {
      const a = Math.random() * Math.PI * 2;
      const x = p.x + Math.cos(a) * dist, y = p.y + Math.sin(a) * dist;
      if (!game.map || game.map.isFree(x, y, 80)) return { x, y };
    }
    return null;
  }

  // Aparece un grupo (también lo usan las teclas de prueba). out: lista donde apuntar a los miembros.
  spawnGroup(game, type, count, out) {
    const spread = 40 + count * 6;
    const pt = this.spawnPoint(game, spread);
    if (!pt) return [];
    const p = game.player, U = G.util;
    const list = [];
    for (let i = 0; i < count; i++) {
      const e = game.spawnEnemy(type, pt.x + U.rand(-spread, spread), pt.y + U.rand(-spread, spread));
      e.face(p.x, p.y);
      const al = this.allyTarget;
      if (al && al.alive && !e.def.legion && Math.random() < this.allyFrac) { e.target = al; e.face(al.x, al.y); }
      list.push(e);
      if (out) out.push(e);
      if (this.set.maxAlive) this.spawned.add(e);
    }
    return list;
  }
};

G.WaveDirector.generators = {
  // Presupuesto 8 + 5·n; mezcla los tipos desbloqueados en grupos.
  arena(i) {
    const n = i + 1, budget = 8 + n * 5;
    const avail = Object.entries(G.data.arenaCosts).filter(([, [, from]]) => from <= n);
    const counts = {};
    let left = budget;
    while (left > 0) {
      const opts = avail.filter(([, [cost]]) => cost <= left);
      if (!opts.length) break;
      // Más peso a los tipos recién desbloqueados y a los Strains
      const [type, [cost]] = opts[Math.floor(Math.random() * opts.length)];
      counts[type] = (counts[type] || 0) + 1;
      left -= cost;
    }
    const groups = Object.entries(counts).map(([type, count], k) => ({ type, count, delay: k * 2 }));
    return { groups, timeout: 50 };
  },
};
