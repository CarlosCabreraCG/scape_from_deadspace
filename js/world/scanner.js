// Escaneo (F): pulso que se expande y marca enemigos, POIs y objetos durante unos segundos (DISENO.md 2.6).
G.Scanner = class {
  constructor() {
    this.cooldown = 8;      // s
    this.cd = 0;
    this.maxR = 2500;       // alcance del pulso
    this.speed = 3200;      // px/s de expansión
    this.markTime = 5;      // s que permanece marcado lo detectado
    this.pulseR = -1;       // < 0: sin pulso activo
    this.x = 0; this.y = 0;
  }

  get ready() { return this.cd <= 0; }
  get active() { return this.pulseR >= 0; }

  trigger(game) {
    const p = game.player;
    if (!this.ready || !p.alive) return false;
    this.cd = this.cooldown;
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
    for (const pk of game.map.pickups) if (inRing(pk.x, pk.y)) pk.scanT = this.markTime;
    for (const m of game.mines.list) if (inRing(m.x, m.y)) m.scanT = this.markTime;
    for (const poi of game.map.pois) if (!poi.discovered && inRing(poi.x, poi.y)) game.discoverPoi(poi);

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
