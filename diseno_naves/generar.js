// Generador de los diseños vectoriales de las naves del jugador.
// Uso:  node diseno_naves/generar.js   → escribe diseno_naves/svg/*.svg y diseno_naves/index.html
// Convención: la nave mira hacia +x (igual que en el juego, ángulo 0). Unidades ≈ 2,4 × las del juego
// (el casco actual mide ~34 u; aquí ~80 u). Para usarlas en el canvas: escala 0,42.
const fs = require('fs');
const path = require('path');

// ---------------------------------------------------------------- utilidades
const f = (n) => +n.toFixed(2);
// Polígono a partir de puntos [[x,y],...]
const P = (pts) => 'M' + pts.map(([x, y]) => `${f(x)},${f(y)}`).join(' L') + ' Z';
// Polígono simétrico: media mitad (y ≤ 0) desde la proa hasta la popa; se refleja en el eje x.
const S = (half) => {
  const back = half.slice(1, -1).reverse().map(([x, y]) => [x, -y]);
  return P(half.concat(back));
};
const OUT = 'stroke="#0a0a10" stroke-width="1.8" stroke-linejoin="round"';
const LINE = 'stroke="#0a0a10" stroke-width="0.9" stroke-linejoin="round" stroke-linecap="round"';
const path_ = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${OUT} ${extra}/>`;
const poly = (pts, fill, extra) => path_(P(pts), fill, extra);
// Pieza a pares: la mitad superior (luz) y su reflejo inferior (sombreado por el filtro #shade).
const mir = (svg) => `<g>${svg}</g><g transform="scale(1,-1)" filter="url(#shade)">${svg}</g>`;
// Detalle a pares sin sombreado (luces, llamas): fn(signo)
const both = (fn) => fn(-1) + fn(1);
const rect = (x, y, w, h, fill, rx = 0.8) => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${rx}" fill="${fill}" ${OUT}/>`;
const circ = (cx, cy, r, fill, extra = OUT) => `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="${fill}" ${extra}/>`;
const seg = (pts, color = '#0a0a10', w = 0.9, op = 0.8) =>
  `<polyline points="${pts.map(([x, y]) => `${f(x)},${f(y)}`).join(' ')}" fill="none" stroke="${color}" stroke-width="${w}" stroke-opacity="${op}" stroke-linecap="round" stroke-linejoin="round"/>`;

// Cañón: cañería metálica con boca oscura
const cannon = (x, y, len, th = 2.6) =>
  rect(x, y - th / 2, len, th, 'url(#barrel)', 0.6) + rect(x + len - 2.2, y - th / 2 - 0.5, 2.2, th + 1, '#2a2e38', 0.4);
// Tobera + llama (kind: 'fire' | 'ion' | 'void')
const engine = (x, y, w, len, kind = 'fire') =>
  `<path d="M${f(x)},${f(y - w)} Q${f(x - len * 0.45)},${f(y - w * 1.15)} ${f(x - len)},${f(y)} Q${f(x - len * 0.45)},${f(y + w * 1.15)} ${f(x)},${f(y + w)} Z" fill="url(#flame-${kind})" filter="url(#glow)"/>` +
  `<path d="M${f(x)},${f(y - w * 0.5)} Q${f(x - len * 0.25)},${f(y - w * 0.55)} ${f(x - len * 0.5)},${f(y)} Q${f(x - len * 0.25)},${f(y + w * 0.55)} ${f(x)},${f(y + w * 0.5)} Z" fill="#fffbe6"/>` +
  rect(x - 0.5, y - w - 0.6, 5, w * 2 + 1.2, 'url(#metal-v)', 0.8);
// Cabina: cúpula oscura violácea con reflejo
const cockpit = (cx, rx, ry, cy = 0) =>
  `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx)}" ry="${f(ry)}" fill="url(#glass)" ${OUT}/>` +
  `<ellipse cx="${f(cx + rx * 0.25)}" cy="${f(cy - ry * 0.4)}" rx="${f(rx * 0.45)}" ry="${f(ry * 0.25)}" fill="#ffffff" fill-opacity="0.55"/>`;
// Luz de posición brillante
const lamp = (x, y, color, r = 1.3) => circ(x, y, r * 2.2, color, `fill-opacity="0.35" filter="url(#glow)"`) + circ(x, y, r, color, 'stroke="#0a0a10" stroke-width="0.6"');
const hex = (cx, cy, r) => P([0, 1, 2, 3, 4, 5].map((i) => [cx + r * Math.cos((Math.PI / 3) * i), cy + r * Math.sin((Math.PI / 3) * i)]));
const misil = (x, y, len = 9) =>
  `<rect x="${f(x)}" y="${f(y - 1.3)}" width="${len}" height="2.6" rx="0.6" fill="#e8ecf2" ${LINE}/>` +
  `<path d="M${f(x + len)},${f(y - 1.3)} L${f(x + len + 3)},${f(y)} L${f(x + len)},${f(y + 1.3)} Z" fill="#ff3b3b" ${LINE}/>`;

// ---------------------------------------------------------------- naves
// acc = color de acento vivo (derivado del color del juego, saturado como en same_perspective.jpg)
const SHIPS = [
  {
    id: 'vigia', name: 'Vigía', game: '#8fd3ff', acc: '#38b6ff', lit: '#9be0ff', dk: '#0e6bb8', flame: 'fire',
    idea: 'Dardo de entrenamiento: silueta limpia, un solo motor y un cañón central. Lee bien a tamaño pequeño.',
    draw: (c) =>
      engine(-24, 0, 4, 14) +
      cannon(28, 0, 18) +
      mir(poly([[6, -6], [-8, -24], [-16, -26], [-17, -20], [-10, -6]], c.g) +
          poly([[-8, -24], [-16, -26], [-17, -20], [-12, -21]], c.dk)) +
      path_(S([[40, 0], [26, -4], [6, -7], [-14, -7], [-22, -5], [-25, 0]]), 'url(#metal)') +
      mir(seg([[20, -4.5], [-14, -5.5]]) + poly([[-14, -7], [-24, -14], [-26, -12], [-22, -5]], c.g)) +
      path_(S([[34, 0], [26, -2.4], [20, -2.4], [24, 0]]), c.g) +
      cockpit(10, 8, 3.6) +
      both((s) => lamp(-15, 24 * s, c.lit, 1)),
  },
  {
    id: 'lanza', name: 'Lanza', game: '#b4ff8f', acc: '#6cf03c', lit: '#c4ff9e', dk: '#2f9a12', flame: 'fire',
    idea: 'Caza de línea con proa de lanza muy larga, canards delanteros y vainas de misiles bajo cada ala.',
    draw: (c) =>
      both((s) => engine(-27, 4.5 * s, 3.2, 14)) +
      mir(poly([[2, -7], [-10, -23], [-22, -25], [-21, -8]], c.g) +
          poly([[-10, -23], [-22, -25], [-21.5, -18], [-14, -18]], c.dk) +
          cannon(2, -12, 20) +
          rect(-16, -18, 16, 4, 'url(#metal)', 1.2) + misil(-14, -16, 10)) +
      path_(S([[46, 0], [30, -3], [12, -6], [-4, -8], [-20, -8], [-27, -5], [-28, 0]]), 'url(#metal)') +
      mir(poly([[22, -4], [15, -12], [11, -12], [11, -5.5]], c.g) + seg([[30, -2], [-18, -5]]) + seg([[-4, -8], [-4, -3]])) +
      path_(S([[46, 0], [36, -2], [30, -2], [34, 0]]), c.g) +
      cockpit(16, 8, 3.4) +
      both((s) => lamp(-22, 24 * s, c.lit, 1)),
  },
  {
    id: 'cefiro', name: 'Céfiro', game: '#ffe38f', acc: '#ffd21f', lit: '#fff0a0', dk: '#d48a00', flame: 'fire',
    idea: 'La más rápida: deltas muy barridos que sobrepasan la popa, dos góndolas de motor enormes y fuselaje fino.',
    draw: (c) =>
      both((s) => engine(-30, 11 * s, 3.8, 20)) +
      mir(poly([[10, -6], [-18, -30], [-30, -33], [-24, -15], [-8, -6]], c.g) +
          poly([[-18, -30], [-30, -33], [-27, -25], [-20, -26]], '#1c1e26') +
          seg([[4, -7], [-20, -26]], c.dk, 1.4, 0.9) +
          rect(-30, -14, 30, 6, 'url(#metal)', 2.6) + rect(-24, -14, 8, 6, c.g, 0.6) + cannon(0, -11, 14, 2.2)) +
      path_(S([[42, 0], [26, -3.5], [8, -6], [-12, -6], [-22, -4], [-24, 0]]), 'url(#metal)') +
      path_(S([[42, 0], [30, -2.2], [-14, -2.2], [-20, 0]]), c.g) +
      cockpit(14, 10, 3.6) +
      both((s) => lamp(-28, 32 * s, c.lit, 1)),
  },
  {
    id: 'centinela', name: 'Centinela', game: '#ffb08f', acc: '#ff7a3d', lit: '#ffc29e', dk: '#b8400c', flame: 'fire',
    idea: 'Tanque volante: casco ancho de placas rectas, hombreras blindadas con cañones gruesos y torreta dorsal giratoria.',
    draw: (c) =>
      both((s) => engine(-28, 5 * s, 3, 11) + engine(-22, 17 * s, 2.6, 10)) +
      mir(poly([[18, -12], [10, -23], [-16, -23], [-22, -13]], c.g) +
          poly([[10, -23], [-16, -23], [-17, -20], [8, -20]], c.dk) +
          cannon(10, -17.5, 22, 3.6) + seg([[2, -21], [2, -14]]) + seg([[-8, -21], [-8, -14]])) +
      path_(S([[34, 0], [31, -7], [20, -11], [-14, -13], [-25, -11], [-29, 0]]), 'url(#metal)') +
      mir(seg([[20, -8], [-20, -9]]) + rect(-20, -9, 8, 3, '#23262f', 0.4)) +
      cockpit(24, 5, 4.2) +
      // torreta
      `<g transform="rotate(-25 -6 0)">${rect(-6, -1.8, 20, 3.6, 'url(#barrel)', 0.6)}${circ(-6, 0, 7.5, 'url(#metal)')}${circ(-6, 0, 4.2, c.g)}${lamp(-6, 0, '#fff3c4', 1.2)}</g>`,
  },
  {
    id: 'umbral', name: 'Umbral', game: '#c99bff', acc: '#a45bff', lit: '#d6b4ff', dk: '#5d1fb8', flame: 'void',
    idea: 'Prototipo de salto: proa bifurcada que encierra el anillo Axion brillante; llama violeta para distinguirla.',
    draw: (c) =>
      both((s) => engine(-25, 6 * s, 3.2, 15, 'void')) +
      mir(poly([[-10, -12], [-20, -26], [-28, -24], [-22, -10]], c.g) + poly([[-20, -26], [-28, -24], [-25, -20]], c.dk)) +
      path_(S([[20, 0], [26, -3], [42, -5], [41, -9.5], [22, -12], [4, -15], [-12, -14], [-22, -8], [-26, 0]]), 'url(#metal)') +
      mir(poly([[26, -3], [42, -5], [41, -9.5], [30, -8]], c.g) + seg([[4, -15], [-2, -6]]) + lamp(40, -7.2, '#ffffff', 0.9)) +
      circ(-4, 0, 10, 'none', `stroke="${c.acc}" stroke-width="3.2" filter="url(#glow)"`) +
      circ(-4, 0, 10, 'none', 'stroke="#0a0a10" stroke-width="1.2" stroke-dasharray="3 2.2"') +
      circ(-4, 0, 5.5, `url(#core-${c.id})`) +
      cockpit(14, 6, 3.2),
  },
  {
    id: 'colmena', name: 'Colmena', game: '#8fffe0', acc: '#22e6b8', lit: '#9cffe6', dk: '#0a9673', flame: 'fire',
    idea: 'Nodriza: góndolas laterales con hangares hexagonales iluminados (vants) y brazo de reparación en la cola.',
    draw: (c) =>
      both((s) => engine(-29, 5 * s, 3, 12) + engine(-25, 17 * s, 3, 11)) +
      mir(poly([[14, -10], [8, -25], [-18, -25], [-25, -11]], 'url(#metal)') +
          poly([[8, -25], [-18, -25], [-19, -22], [7, -22]], c.g) +
          [4, -4.5, -13].map((x) => path_(hex(x, -16, 3.6), '#0f2a26') + `<path d="${hex(x, -16, 2.2)}" fill="${c.acc}" filter="url(#glow)"/>`).join('')) +
      path_(S([[34, 0], [26, -6], [10, -10], [-18, -10], [-28, -6], [-30, 0]]), 'url(#metal)') +
      path_(S([[30, 0], [24, -3], [-20, -3], [-24, 0]]), c.g) +
      cannon(26, 0, 14) +
      cockpit(18, 6.5, 3.6) +
      rect(-26, -1.4, 8, 2.8, '#23262f', 0.4) + circ(-26, 0, 2.4, '#ffe14a'),
  },
  {
    id: 'bastion', name: 'Bastión', game: '#ff8fa8', acc: '#ff2e63', lit: '#ff8fae', dk: '#a3002e', flame: 'fire',
    idea: 'Fortaleza: alas-escudo enormes en capas, tres cañones, rampas de misiles y emisores de escudo cian en las puntas.',
    draw: (c) =>
      both((s) => engine(-31, 6 * s, 3.4, 13) + engine(-24, 21 * s, 3.4, 12)) +
      mir(poly([[18, -10], [6, -31], [-14, -33], [-25, -23], [-25, -12]], c.g) +
          poly([[6, -31], [-14, -33], [-17, -29], [3, -27]], c.dk) +
          poly([[8, -12], [0, -24], [-13, -25], [-19, -14]], 'url(#metal)') +
          misil(-12, -19, 8) + misil(-10, -15.5, 8) +
          cannon(10, -14, 22, 3)) +
      path_(S([[36, 0], [30, -7], [14, -10], [-20, -12], [-30, -8], [-32, 0]]), 'url(#metal)') +
      mir(seg([[14, -7], [-24, -8]])) +
      cannon(30, 0, 16, 3.2) +
      path_(S([[30, 0], [26, -3], [6, -3], [2, 0]]), c.g) +
      cockpit(16, 7, 4) +
      both((s) => lamp(4, 30 * s, '#5ff4ff', 1.6)),
  },
  {
    id: 'aurora', name: 'Aurora', game: '#f0f4ff', acc: '#e9f0ff', lit: '#ffffff', dk: '#9aa8c8', flame: 'ion',
    idea: 'Regalo de Asil: casco blanco nacarado con curvas orgánicas, alas en media luna hacia delante y vetas cian alienígenas.',
    draw: (c) =>
      both((s) => engine(-27, 5 * s, 3, 16, 'ion')) +
      mir(`<path d="M6,-8 C-4,-20 0,-30 24,-35 C8,-27 0,-20 -2,-13 C-8,-18 -14,-24 -24,-26 C-20,-18 -18,-12 -16,-8 Z" fill="${c.g}" ${OUT}/>` +
          `<path d="M2,-11 C2,-20 8,-27 20,-32" fill="none" stroke="#3ff0ff" stroke-width="1.6" stroke-linecap="round" filter="url(#glow)"/>` +
          `<path d="M-6,-13 C-12,-18 -16,-21 -22,-24" fill="none" stroke="#3ff0ff" stroke-width="1.2" stroke-linecap="round" filter="url(#glow)"/>` +
          lamp(23, -34, '#3ff0ff', 1)) +
      `<path d="M44,0 C30,-5 16,-8 4,-8.5 C-12,-9 -22,-7 -27,0 C-22,7 -12,9 4,8.5 C16,8 30,5 44,0 Z" fill="url(#pearl)" ${OUT}/>` +
      `<path d="M38,0 C26,-2.2 8,-3 -18,-2 L-18,2 C8,3 26,2.2 38,0 Z" fill="#3ff0ff" fill-opacity="0.85" filter="url(#glow)"/>` +
      cockpit(16, 9, 3.6) +
      circ(-10, 0, 3.4, '#3ff0ff', `stroke="#0a0a10" stroke-width="1" filter="url(#glow)"`),
  },
  {
    id: 'tesla', name: 'Tesla', game: '#66f0ff', acc: '#1fdcff', lit: '#9ef4ff', dk: '#0080a8', flame: 'ion',
    idea: 'Dos púas-bobina paralelas con arco eléctrico entre las puntas (su disparo de enlace) y anillos de bobinado.',
    draw: (c) =>
      both((s) => engine(-26, 5 * s, 3, 13, 'ion')) +
      mir(poly([[-4, -8], [-14, -21], [-23, -21], [-20, -8]], c.g) + poly([[-14, -21], [-23, -21], [-21.5, -17]], c.dk) +
          poly([[40, -8.5], [34, -6.5], [4, -6.5], [0, -11], [4, -13], [34, -11.5]], 'url(#metal)') +
          [10, 17, 24, 31].map((x) => rect(x, -13.2, 3, 7.6, c.g, 0.6)).join('') + lamp(40, -9, '#ffffff', 1)) +
      path_(S([[20, 0], [12, -5], [-8, -8], [-20, -7], [-26, 0]]), 'url(#metal)') +
      path_(S([[16, 0], [10, -2.6], [-18, -2.6], [-22, 0]]), c.g) +
      `<polyline points="40,-9 43,-5 39,-2 44,1 40,4 42,9" fill="none" stroke="#bff9ff" stroke-width="1.4" stroke-linejoin="round" filter="url(#glow)"/>` +
      cockpit(6, 6, 3.2),
  },
  {
    id: 'incinerador', name: 'Incinerador', game: '#ff8a3c', acc: '#ff5a14', lit: '#ffa070', dk: '#a82c00', flame: 'fire',
    idea: 'Casco redondeado y robusto con rejillas al rojo vivo, núcleo de nova visible y cuatro monturas de torreta.',
    draw: (c) =>
      both((s) => engine(-28, 6 * s, 3.4, 13)) +
      mir(poly([[-14, -16], [-24, -27], [-31, -23], [-26, -11]], c.g) + poly([[-24, -27], [-31, -23], [-28, -21]], c.dk)) +
      `<path d="M32,0 C30,-12 16,-19 -2,-19 C-18,-19 -30,-12 -30,0 C-30,12 -18,19 -2,19 C16,19 30,12 32,0 Z" fill="url(#metal)" ${OUT}/>` +
      mir(`<path d="M24,-8 C18,-15 6,-17 -4,-17 L-4,-11 C6,-11 14,-10 20,-6 Z" fill="${c.g}" ${OUT}/>` +
          [-12, -17, -22].map((x) => rect(x, -15, 2.2, 7, '#2a0d02', 0.4) + `<rect x="${x + 0.5}" y="-14" width="1.2" height="5" fill="#ffb02e" filter="url(#glow)"/>`).join('') +
          `<g transform="rotate(-20 10 -13)">${rect(10, -14.2, 13, 2.4, 'url(#barrel)', 0.5)}${circ(10, -13, 4, 'url(#metal)')}</g>` +
          `<g transform="rotate(-50 -18 -6)">${rect(-18, -7.2, 11, 2.4, 'url(#barrel)', 0.5)}</g>`) +
      circ(-4, 0, 6.5, `url(#core-${c.id})`) + circ(-4, 0, 6.5, 'none', 'stroke="#0a0a10" stroke-width="1.2" stroke-dasharray="2 1.5"') +
      cockpit(18, 6, 4),
  },
  {
    id: 'meteoro', name: 'Meteoro', game: '#d9a066', acc: '#f0962a', lit: '#ffc27a', dk: '#8f4e0a', flame: 'fire',
    idea: 'Cuña de embestida: proa-arado de bronce remachada, casco masivo y bastidores con tres misiles por lado.',
    draw: (c) =>
      both((s) => engine(-32, 6 * s, 4.2, 17)) +
      mir(rect(-18, -30, 26, 12, 'url(#metal)', 1.4) + misil(-15, -27, 10) + misil(-1, -27, 6) + misil(-16, -23, 9) + misil(-3, -23, 6) +
          poly([[-14, -16], [-24, -24], [-31, -20], [-30, -10]], c.g)) +
      path_(S([[44, 0], [36, -8], [22, -16], [0, -18], [-20, -16], [-30, -10], [-32, 0]]), 'url(#metal)') +
      path_(S([[44, 0], [36, -8], [24, -14], [20, -9], [24, 0]]), c.g) +
      mir(seg([[24, -14], [20, -9], [24, 0]], c.dk, 1.2) + circ(30, -6, 0.9, c.dk, 'stroke="none"') + circ(36, -4, 0.9, c.dk, 'stroke="none"') +
          circ(25, -11, 0.9, c.dk, 'stroke="none"') + seg([[16, -13], [-22, -12]])) +
      cannon(4, -6, 14, 2.4) + cannon(4, 6, 14, 2.4) +
      cockpit(10, 7, 4.2),
  },
  {
    id: 'vortice', name: 'Vórtice', game: '#b58cff', acc: '#9a52ff', lit: '#cfa8ff', dk: '#4c14b0', flame: 'void',
    idea: 'Regalo de Asil: hojas largas en flecha invertida (alien), fuselaje-aguja y esfera de gravedad tras la cabina.',
    draw: (c) =>
      both((s) => engine(-24, 4 * s, 2.8, 18, 'void')) +
      mir(poly([[-2, -4.5], [17, -32], [11, -35], [-14, -12], [-16, -4.5]], c.g) +
          poly([[17, -32], [11, -35], [6, -28], [12, -26]], '#ff3df0') +
          poly([[-8, -4.5], [-22, -17], [-27, -15], [-20, -4.5]], c.dk) +
          cannon(0, -9, 16, 2) + lamp(14, -33, '#ff7af5', 1)) +
      path_(S([[46, 0], [22, -3], [0, -5], [-16, -5], [-24, 0]]), 'url(#metal)') +
      path_(S([[46, 0], [30, -1.6], [6, -1.6], [10, 0]]), '#ff3df0') +
      circ(-7, 0, 7.5, 'none', `stroke="${'#ff3df0'}" stroke-width="1.6" stroke-opacity="0.8" filter="url(#glow)"`) +
      circ(-7, 0, 5, `url(#core-${'vortice'})`) +
      cockpit(14, 7, 3),
  },
];

// ---------------------------------------------------------------- SVG
const defs = (c) => `
<defs>
  <filter id="shade" color-interpolation-filters="sRGB"><feComponentTransfer>
    <feFuncR type="linear" slope="0.72"/><feFuncG type="linear" slope="0.72"/><feFuncB type="linear" slope="0.78"/>
  </feComponentTransfer></filter>
  <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.2" result="b"/>
    <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  <linearGradient id="acc-${c.id}" x1="0" y1="0" x2="0.35" y2="1"><stop offset="0" stop-color="${c.lit}"/><stop offset="0.55" stop-color="${c.acc}"/><stop offset="1" stop-color="${c.dk}"/></linearGradient>
  <radialGradient id="core-${c.id}"><stop offset="0" stop-color="#ffffff"/><stop offset="0.45" stop-color="${c.lit}"/><stop offset="1" stop-color="${c.dk}"/></radialGradient>
  <linearGradient id="metal" gradientUnits="userSpaceOnUse" x1="0" y1="-20" x2="0" y2="20"><stop offset="0" stop-color="#7a8396"/><stop offset="0.45" stop-color="#4b5263"/><stop offset="1" stop-color="#262a34"/></linearGradient>
  <linearGradient id="metal-v" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a93a6"/><stop offset="1" stop-color="#2c303b"/></linearGradient>
  <linearGradient id="barrel" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6ebf3"/><stop offset="0.5" stop-color="#9aa3b4"/><stop offset="1" stop-color="#4a505e"/></linearGradient>
  <linearGradient id="pearl" gradientUnits="userSpaceOnUse" x1="0" y1="-9" x2="0" y2="9"><stop offset="0" stop-color="#ffffff"/><stop offset="0.5" stop-color="#dfe6f5"/><stop offset="1" stop-color="#8e9bbb"/></linearGradient>
  <linearGradient id="glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a6cff"/><stop offset="0.5" stop-color="#3a2470"/><stop offset="1" stop-color="#140a2e"/></linearGradient>
  <linearGradient id="flame-fire" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#fff6c0"/><stop offset="0.3" stop-color="#ffd21f"/><stop offset="0.7" stop-color="#ff7a00"/><stop offset="1" stop-color="#ff3d00" stop-opacity="0"/></linearGradient>
  <linearGradient id="flame-ion" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset="0.3" stop-color="#7ff6ff"/><stop offset="0.7" stop-color="#1fa8ff"/><stop offset="1" stop-color="#1f5cff" stop-opacity="0"/></linearGradient>
  <linearGradient id="flame-void" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#ffffff"/><stop offset="0.3" stop-color="#ff9af7"/><stop offset="0.7" stop-color="#b03dff"/><stop offset="1" stop-color="#6a1fff" stop-opacity="0"/></linearGradient>
</defs>`;

const svgOf = (c) => {
  const ctx = { ...c, g: `url(#acc-${c.id})` };
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-50 -42 100 84" width="400" height="336">
<!-- ${c.name} · color en juego ${c.game} · acento ${c.acc} · mira hacia +x -->${defs(c)}
<g>${c.draw(ctx)}</g>
</svg>
`;
};

const outDir = path.join(__dirname, 'svg');
fs.mkdirSync(outDir, { recursive: true });
for (const c of SHIPS) fs.writeFileSync(path.join(outDir, `${c.id}.svg`), svgOf(c));

// ---------------------------------------------------------------- galería
const cards = SHIPS.map((c) => `
  <figure class="card">
    <div class="tile"><img src="svg/${c.id}.svg" alt="${c.name}"></div>
    <figcaption>
      <h2>${c.name}</h2>
      <div class="sw"><span style="background:${c.game}" title="color en juego"></span><span style="background:${c.acc}" title="acento"></span><span style="background:${c.dk}" title="sombra"></span><code>${c.acc}</code></div>
      <p>${c.idea}</p>
    </figcaption>
  </figure>`).join('');

fs.writeFileSync(path.join(__dirname, 'index.html'), `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Diseño de naves</title>
<style>
  :root { --bg:#14151b; --card:#5c606b; --frame:#2b2d35; --tile:#0b0716; --text:#f2f3f7; --muted:#c3c7d2; }
  * { box-sizing:border-box; }
  body { margin:0; background:var(--bg); color:var(--text); font:15px/1.45 system-ui, sans-serif; padding:24px 16px 48px; }
  h1 { margin:0 0 4px; font-size:22px; } .lead { margin:0 0 20px; color:var(--muted); max-width:70ch; }
  .grid { display:grid; grid-template-columns:repeat(auto-fill, minmax(240px, 1fr)); gap:16px; max-width:1200px; }
  .card { margin:0; background:linear-gradient(#6a6e79,#4b4f59); border:3px solid #111; border-radius:14px; padding:10px; box-shadow:0 3px 0 #000; }
  .tile { background:radial-gradient(ellipse at 50% 40%, #1d1433, var(--tile)); border:3px solid #111; border-radius:10px; aspect-ratio:100/84; display:grid; place-items:center; }
  .tile img { width:100%; height:100%; }
  h2 { margin:8px 2px 4px; font-size:17px; text-shadow:0 2px 0 #000; }
  .sw { display:flex; gap:6px; align-items:center; margin:0 2px 6px; } .sw span { width:16px; height:16px; border:2px solid #111; border-radius:4px; }
  .sw code { font-size:12px; color:var(--muted); }
  p { margin:0 2px; font-size:13px; color:#e6e8ee; }
  .small { display:flex; gap:12px; align-items:center; margin:28px 0 8px; flex-wrap:wrap; }
  .small img { width:84px; height:70px; background:#000; border-radius:6px; }
</style></head><body>
<h1>Escape from Darkspace — rediseño de naves</h1>
<p class="lead">Vista cenital, proa hacia la derecha (como en el juego). Contorno negro grueso, metal oscuro sombreado y paneles de acento en colores vivos, llamas brillantes. Generado por <code>generar.js</code>.</p>
<section class="grid">${cards}
</section>
<h2 style="margin-top:32px">Prueba de lectura a tamaño de juego</h2>
<div class="small">${SHIPS.map((c) => `<img src="svg/${c.id}.svg" alt="${c.name}" title="${c.name}">`).join('')}</div>
</body></html>
`);
console.log(`OK: ${SHIPS.length} naves → ${outDir}`);
