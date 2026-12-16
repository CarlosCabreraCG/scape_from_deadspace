// Rejilla espacial uniforme para acelerar colisiones. Se vacía y se rellena cada paso lógico.
// Los objetos deben tener x, y, radius.
G.SpatialGrid = class {
  constructor(cell = 256) {
    this.cell = cell;
    this.cells = new Map();
    this.used = [];
    this.stamp = 0;
  }

  _key(cx, cy) { return (cx + 32768) * 65536 + (cy + 32768); }

  clear() {
    for (const a of this.used) a.length = 0;
    this.used.length = 0;
    // Evita que el mapa crezca sin límite si el jugador viaja muy lejos.
    if (this.cells.size > 4000) this.cells.clear();
  }

  insert(o) {
    const c = this.cell, r = o.radius;
    const x0 = Math.floor((o.x - r) / c), x1 = Math.floor((o.x + r) / c);
    const y0 = Math.floor((o.y - r) / c), y1 = Math.floor((o.y + r) / c);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const k = this._key(cx, cy);
        let a = this.cells.get(k);
        if (!a) { a = []; this.cells.set(k, a); }
        if (a.length === 0) this.used.push(a);
        a.push(o);
      }
    }
  }

  // Devuelve (en `out`) los objetos de las celdas que toca el círculo (x,y,r), sin duplicados.
  // Es una fase amplia: hay que comprobar la distancia real después.
  query(x, y, r, out) {
    out.length = 0;
    const s = ++this.stamp, c = this.cell;
    const x0 = Math.floor((x - r) / c), x1 = Math.floor((x + r) / c);
    const y0 = Math.floor((y - r) / c), y1 = Math.floor((y + r) / c);
    for (let cy = y0; cy <= y1; cy++) {
      for (let cx = x0; cx <= x1; cx++) {
        const a = this.cells.get(this._key(cx, cy));
        if (!a) continue;
        for (let i = 0; i < a.length; i++) {
          const o = a[i];
          if (o._qs !== s) { o._qs = s; out.push(o); }
        }
      }
    }
    return out;
  }
};
