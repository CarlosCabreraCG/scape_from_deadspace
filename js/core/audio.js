// Sonido sintetizado con WebAudio (DISENO.md 9, Fase 10): sin archivos de audio. Cada efecto es un par de osciladores
// y/o ruido filtrado con una envolvente corta. G.Audio.play(nombre, intervaloMínimo, volumen).
// Sin AudioContext (pruebas en Node) todo es no-op. El navegador solo deja sonar tras un gesto del usuario: main.js llama a
// G.Audio.resume() en el primer clic o tecla. El volumen general (0..1) es la opción `volume` del guardado.
G.Audio = {
  ctx: null,
  master: null,
  noiseBuf: null,
  volume: 0.6,
  _last: {},
  calls: 0,       // efectos que se han reproducido de verdad (para las pruebas)

  get available() { return typeof window !== 'undefined' && !!(window.AudioContext || window.webkitAudioContext); },

  init() {
    if (this.ctx || !this.available) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
      // 1 s de ruido blanco reutilizable
      const n = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, n, n);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    } catch (e) { this.ctx = null; }
  },

  resume() {
    this.init();
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  },

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master) this.master.gain.value = this.volume;
  },

  // Tono con envolvente (freq inicial → final), tipo de onda y volumen.
  tone(freq, freq2, dur, type, vol, delay = 0) {
    const c = this.ctx, t = c.currentTime + delay;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, freq2), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master);
    o.start(t); o.stop(t + dur + 0.02);
  },

  // Ráfaga de ruido filtrado (explosiones, impactos, misiles).
  noise(dur, vol, f1, f2, delay = 0) {
    const c = this.ctx, t = c.currentTime + delay;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf;
    f.type = 'lowpass';
    f.frequency.setValueAtTime(f1, t);
    f.frequency.exponentialRampToValueAtTime(Math.max(40, f2), t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.02);
  },

  // gap: segundos mínimos entre dos reproducciones del mismo efecto; v: multiplicador de volumen (0..1).
  play(name, gap = 0, v = 1) {
    if (!this.ctx || this.volume <= 0 || v <= 0.02) return;
    const now = this.ctx.currentTime;
    if (gap && this._last[name] !== undefined && now - this._last[name] < gap) return;
    this._last[name] = now;
    const fx = this.fx[name];
    if (!fx) return;
    this.calls++;
    fx(this, Math.min(1, v));
  },

  // Igual que play(), con el volumen atenuado según la distancia al jugador (alcance 1400 px).
  at(name, x, y, gap = 0) {
    if (!this.ctx) return;
    const g = G.game, p = g && g.player;
    this.play(name, gap, p ? Math.max(0, 1 - G.vec.dist(x, y, p.x, p.y) / 1400) : 1);
  },

  fx: {
    laser:     (a, v) => a.tone(900, 260, 0.09, 'square', 0.07 * v),
    enemyShot: (a, v) => a.tone(320, 140, 0.1, 'sawtooth', 0.05 * v),
    missile:   (a, v) => { a.noise(0.35, 0.12 * v, 2400, 300); a.tone(180, 90, 0.3, 'sawtooth', 0.05 * v); },
    boom:      (a, v) => { a.noise(0.35, 0.22 * v, 1800, 120); a.tone(110, 40, 0.3, 'sine', 0.16 * v); },
    bigBoom:   (a, v) => { a.noise(0.9, 0.35 * v, 1400, 60); a.tone(70, 28, 0.8, 'sine', 0.3 * v); },
    hit:       (a, v) => { a.noise(0.12, 0.2 * v, 900, 200); a.tone(140, 70, 0.12, 'square', 0.08 * v); },
    pickup:    (a, v) => { a.tone(660, 660, 0.07, 'triangle', 0.09 * v); a.tone(990, 990, 0.1, 'triangle', 0.09 * v, 0.07); },
    scan:      (a, v) => { a.tone(300, 1500, 0.5, 'sine', 0.1 * v); a.noise(0.5, 0.03 * v, 4000, 800); },
    alarm:     (a, v) => { a.tone(740, 740, 0.16, 'square', 0.09 * v); a.tone(520, 520, 0.16, 'square', 0.09 * v, 0.18); },
    chime:     (a, v) => { [523, 659, 784].forEach((f, i) => a.tone(f, f, 0.35, 'sine', 0.09 * v, i * 0.1)); },
    ui:        (a, v) => a.tone(620, 420, 0.05, 'square', 0.05 * v),
    win:       (a, v) => { [523, 659, 784, 1046].forEach((f, i) => a.tone(f, f, 0.3, 'triangle', 0.1 * v, i * 0.12)); },
    lose:      (a, v) => { [392, 311, 233].forEach((f, i) => a.tone(f, f * 0.9, 0.4, 'sawtooth', 0.08 * v, i * 0.2)); },
    teleport:  (a, v) => a.tone(1400, 200, 0.2, 'sine', 0.1 * v),
    boost:     (a, v) => a.noise(0.4, 0.12 * v, 600, 3000),
    shield:    (a, v) => a.tone(300, 600, 0.3, 'triangle', 0.1 * v),
  },
};
