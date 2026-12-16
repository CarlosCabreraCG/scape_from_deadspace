// Bucle de juego: lógica a paso fijo (1/60 s) con acumulador y render interpolado.
// update(dt) se llama 0..N veces por frame; render(alpha) una vez por frame.
G.Loop = class {
  constructor(update, render, onStepEnd) {
    this.update = update;
    this.render = render;
    this.onStepEnd = onStepEnd;  // se llama tras cada paso lógico (p. ej. input.endStep)
    this.step = 1 / 60;
    this.maxFrame = 0.1;         // dt máximo por frame (evita la "espiral de la muerte")
    this.acc = 0;
    this.last = 0;
    this.running = false;
    this.time = 0;               // tiempo lógico acumulado (s)

    // Estadísticas
    this.fps = 0;
    this.ups = 0;
    this._frames = 0;
    this._updates = 0;
    this._statT = 0;

    this._frame = this._frame.bind(this);
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this._frame);
  }

  stop() { this.running = false; }

  _frame(now) {
    if (!this.running) return;
    let dt = (now - this.last) / 1000;
    this.last = now;
    if (dt > this.maxFrame) dt = this.maxFrame;
    if (dt < 0) dt = 0;

    this.acc += dt;
    while (this.acc >= this.step) {
      this.update(this.step);
      if (this.onStepEnd) this.onStepEnd();
      this.time += this.step;
      this.acc -= this.step;
      this._updates++;
    }

    this.render(this.acc / this.step);
    this._frames++;

    this._statT += dt;
    if (this._statT >= 0.5) {
      this.fps = Math.round(this._frames / this._statT);
      this.ups = Math.round(this._updates / this._statT);
      this._frames = this._updates = 0;
      this._statT = 0;
    }

    requestAnimationFrame(this._frame);
  }
};
