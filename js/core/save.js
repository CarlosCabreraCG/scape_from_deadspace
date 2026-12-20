// Guardado en localStorage (o en memoria si el navegador no lo permite).
// Un "storage" es cualquier objeto con getItem/setItem/removeItem (localStorage o memoryStorage()).
G.Save = {
  KEY: 'escapeFromDarkspace.save',
  VERSION: 1,

  // Almacén en memoria: lo usan las pruebas y el navegador si localStorage no está disponible.
  memoryStorage() {
    const m = new Map();
    return {
      getItem: (k) => (m.has(k) ? m.get(k) : null),
      setItem: (k, v) => { m.set(k, String(v)); },
      removeItem: (k) => { m.delete(k); },
    };
  },

  // localStorage si se puede escribir en él; si no, null.
  browserStorage() {
    try {
      const s = window.localStorage, k = '__efd_test';
      s.setItem(k, '1');
      s.removeItem(k);
      return s;
    } catch (e) {
      return null;
    }
  },

  exists(storage) {
    try { return !!storage.getItem(this.KEY); } catch (e) { return false; }
  },

  // Carga el guardado y rellena lo que falte con los valores de una partida nueva.
  // Un guardado corrupto se ignora (se empieza de cero).
  load(storage) {
    const base = G.data.newSave();
    let raw = null;
    try { raw = storage.getItem(this.KEY); } catch (e) { /* sin acceso */ }
    if (!raw) return base;
    try {
      const d = JSON.parse(raw);
      if (!d || typeof d !== 'object' || Array.isArray(d)) return base;
      return this.merge(base, d);
    } catch (e) {
      return base;
    }
  },

  write(storage, data) {
    data.version = this.VERSION;
    try {
      storage.setItem(this.KEY, JSON.stringify(data));
      return true;
    } catch (e) {
      return false;
    }
  },

  clear(storage) {
    try { storage.removeItem(this.KEY); } catch (e) { /* nada */ }
  },

  // Mezcla recursiva: los valores guardados sustituyen a los de base si son del mismo tipo;
  // las claves que solo existen en el guardado (p. ej. mejoras por nave) se conservan.
  merge(base, d) {
    const isObj = (o) => o && typeof o === 'object' && !Array.isArray(o);
    if (d === undefined || d === null) return base;
    if (Array.isArray(base)) return Array.isArray(d) ? d.slice() : base;
    if (isObj(base)) {
      if (!isObj(d)) return base;
      const out = Object.assign({}, base);
      for (const k of Object.keys(d)) out[k] = k in base ? this.merge(base[k], d[k]) : d[k];
      return out;
    }
    return typeof d === typeof base ? d : base;
  },
};
