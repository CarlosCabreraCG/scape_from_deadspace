// Utilidades generales. Namespace global G.
window.G = window.G || {};

// #dev
// Herramientas de prueba (teclas de depuración 1-8, Z/X/G/K y F4, panel F3, F8/F9 del hangar y la línea "Pruebas" de la
// ayuda): desactivadas salvo con `?dev` en la dirección o localStorage 'darkspace.dev' = '1'. Las pruebas sin navegador
// las activan con `G.dev = true`. El código entre `// #dev` y `// #/dev` no llega a la versión final (tools/build.js).
G.dev = (() => {
  try { return /[?&]dev\b/.test(location.search) || localStorage.getItem('darkspace.dev') === '1'; } catch (e) { return false; }
})();
// Recursos ilimitados del modo desarrollador (planos y PI): solo en el navegador con ?dev. Las pruebas de Node ponen
// G.dev = true pero no esto, así que siguen comprobando la economía real.
G.devUnlimited = G.dev;
// #/dev
// #release G.dev = false;
// #release G.devUnlimited = false;

G.util = {
  clamp(v, min, max) { return v < min ? min : v > max ? max : v; },
  lerp(a, b, t) { return a + (b - a) * t; },
  rand(min, max) { return min + Math.random() * (max - min); },
  randInt(min, max) { return Math.floor(min + Math.random() * (max - min + 1)); },

  // Hash entero determinista de 2 coordenadas + semilla -> entero sin signo de 32 bits.
  hash2(x, y, seed) {
    let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 982451653)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return h >>> 0;
  },

  DEG: Math.PI / 180,

  // Diferencia angular más corta de a hacia b, en (-PI, PI].
  angleDiff(a, b) {
    const TAU = Math.PI * 2;
    return ((((b - a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
  },

  // Gira `current` hacia `target` como máximo `maxStep` radianes.
  turnTowards(current, target, maxStep) {
    const d = G.util.angleDiff(current, target);
    return current + (d > maxStep ? maxStep : d < -maxStep ? -maxStep : d);
  },

  // ¿El segmento (x0,y0)-(x1,y1) toca el círculo (cx,cy,r)? Evita que proyectiles rápidos atraviesen objetivos.
  segCircle(x0, y0, x1, y1, cx, cy, r) {
    const dx = x1 - x0, dy = y1 - y0;
    const l2 = dx * dx + dy * dy;
    let t = l2 > 0 ? ((cx - x0) * dx + (cy - y0) * dy) / l2 : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const px = x0 + dx * t - cx, py = y0 + dy * t - cy;
    return px * px + py * py <= r * r;
  },

  // Generador pseudoaleatorio con semilla (mulberry32). Devuelve una función () -> [0,1).
  rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  },
};

// Vectores 2D como funciones sobre números sueltos (evita crear objetos en bucles calientes).
G.vec = {
  len(x, y) { return Math.sqrt(x * x + y * y); },
  dist(ax, ay, bx, by) { const dx = bx - ax, dy = by - ay; return Math.sqrt(dx * dx + dy * dy); },
  angle(ax, ay, bx, by) { return Math.atan2(by - ay, bx - ax); },
  // Normaliza (x,y); devuelve {x,y}. Si la longitud es 0 devuelve {0,0}.
  norm(x, y) {
    const l = Math.sqrt(x * x + y * y);
    return l > 0 ? { x: x / l, y: y / l } : { x: 0, y: 0 };
  },
};
