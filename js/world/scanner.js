// Escaneo (F): pulso que se expande y marca enemigos, POIs y objetos durante unos segundos (DISENO.md 2.6).
G.Scanner = class {
  constructor() {
    this.cooldown = 8;      // s
    this.cd = 0;
    this.maxR = 2500;       // alcance del pulso
    this.speed = 3200;      // px/s de expansión
    this.markTime = 5;      // s que permanece marcado lo detectado
    this.pulseR = -1;       // < 0: sin pulso activo
    this.count = 0;         // pulsos lanzados (los pasos de misión lo consultan)
    this.x = 0; this.y = 0;
  }

  get ready() { return this.cd <= 0; }
  get active() { return this.pulseR >= 0; }

  trigger(game) {
    const p = game.player;
    if (!this.ready || !p.alive) return false;
    this.cd = this.cooldown;
    this.count++;
    this.maxR = (game.map && game.map.def.scanRange) || 2500;   // un mapa puede acortar el alcance (nivel 1: 3 cuadros)
    G.Audio.play('scan');
    this.x = p.x; this.y = p.y;
    this.pulseR = 0;
    game.particles.emit(p.x, p.y, 0, 0, 0.4, 60, '#6fe6ff', 'ring', 0);
    return true;
  }

  update(dt, game) {
    if (this.cd > 0) this.cd = Math.max(0, this.cd - dt);
    if (this.pulseR < 0) return;

    const prev = this.pulseR;
    this.pulseR = Math.min(this.maxR, this.pulseR + this.speed * dt);
    const r = this.pulseR, ox = this.x, oy = this.y;
    const inRing = (x, y) => { const d = G.vec.dist(ox, oy, x, y); return d > prev && d <= r || (prev === 0 && d <= r); };

    for (const e of game.enemies) if (e.alive && inRing(e.x, e.y)) e.scanT = this.markTime;
    for (const pk of game.map.pickups) {
      if (!inRing(pk.x, pk.y)) continue;
      if (pk.hidden && !pk.revealed && pk.weak && G.vec.dist(this.x, this.y, pk.x, pk.y) > 450) {
        // Señal débil: solo se ve la dirección (zona de ~260 px de radio desplazada al azar).
        if (!pk.hint) { const a = Math.random() * Math.PI * 2, o = G.util.rand(60, 200); pk.hint = { x: pk.x + Math.cos(a) * o, y: pk.y + Math.sin(a) * o }; }
        pk.hintT = 14;
        game.particles.emit(pk.hint.x, pk.hint.y, 0, 0, 0.6, 60, '#6fe6ff', 'ring', 0);
        continue;
      }
      pk.scanT = this.markTime;
      if (pk.hidden && !pk.revealed) { pk.revealed = true; game.particles.emit(pk.x, pk.y, 0, 0, 0.6, 40, '#6fe6ff', 'ring', 0); }
    }
    for (const m of game.mines.list) if (inRing(m.x, m.y)) m.scanT = this.markTime;
    for (const poi of game.map.pois) {
      if (!inRing(poi.x, poi.y)) continue;
      if (!poi.discovered) game.discoverPoi(poi);
      if (poi.glow) poi.glowT = 6;
    }

    if (this.pulseR >= this.maxR) this.pulseR = -1;
  }

  // Anillo del pulso en el mundo.
  draw(ctx) {
    if (this.pulseR < 0) return;
    const k = this.pulseR / this.maxR;
    ctx.save();
    ctx.strokeStyle = `rgba(110,230,255,${0.6 * (1 - k)})`;
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.arc(this.x, this.y, this.pulseR, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 30;
    ctx.strokeStyle = `rgba(110,230,255,${0.08 * (1 - k)})`;
    ctx.stroke();
    ctx.restore();
  }
};
