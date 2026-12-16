// PROVISIONAL (Fase 2): secuencia simple de objetivos para probar mapa, escaneo y marcadores.
// En la Fase 6 se sustituye por el motor de misiones (mission.js).
G.Sandbox = class {
  constructor(game) {
    this.game = game;
    this.i = -1;
    this.blackBox = null;
    this.steps = [
      {
        text: 'Escanea el área (F) para localizar a la patrulla Corvus',
        done: (g) => g.map.poi('corvus').discovered,
      },
      {
        text: 'Investiga los restos de Corvus',
        target: (g) => g.map.poi('corvus'),
        done: (g) => g.distTo(g.map.poi('corvus')) < 260,
      },
      {
        text: 'Recoge la caja negra',
        enter: (g) => {
          const c = g.map.poi('corvus');
          this.blackBox = g.map.addPickup('item', c.x + 110, c.y - 60, 1, 'cajaNegra');
          g.toast('Señal de la caja negra detectada');
        },
        target: () => (this.blackBox && this.blackBox.alive ? this.blackBox : null),
        done: (g) => (g.inventory.cajaNegra || 0) > 0,
      },
      {
        text: 'Dirígete al punto de salto',
        target: (g) => g.map.poi('salto'),
        done: (g) => g.distTo(g.map.poi('salto')) < 200,
      },
      {
        text: 'Sector completado — exploración libre',
        enter: (g) => g.toast('¡Objetivo cumplido!', '#9fffb0'),
        done: () => false,
      },
    ];
    this.next();
    this.update(); // fija el objetivo desde el primer frame
  }

  next() {
    this.i++;
    const st = this.steps[this.i];
    if (!st) return;
    if (st.enter) st.enter(this.game);
  }

  update() {
    const g = this.game, st = this.steps[this.i];
    if (!st) return;
    const t = st.target ? st.target(g) : null;
    g.objective = { text: st.text, x: t ? t.x : null, y: t ? t.y : null };
    if (g.player.alive && st.done(g)) this.next();
  }
};
