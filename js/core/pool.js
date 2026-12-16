// Pool genérico de objetos reutilizables (proyectiles, partículas...).
// Recorre `active` de atrás hacia delante y usa releaseAt(i) para liberar sin romper la iteración.
G.Pool = class {
  constructor(create) {
    this.create = create;
    this.active = [];
    this.free = [];
  }

  obtain() {
    const o = this.free.pop() || this.create();
    this.active.push(o);
    return o;
  }

  // Quita el elemento i intercambiándolo con el último (O(1)).
  releaseAt(i) {
    const a = this.active;
    const o = a[i];
    const last = a.pop();
    if (o !== last) a[i] = last;
    this.free.push(o);
  }

  clear() {
    while (this.active.length) this.free.push(this.active.pop());
  }

  get count() { return this.active.length; }
};
