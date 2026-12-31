// Iconos vectoriales de la interfaz (menús y HUD), dibujados con canvas: sin imágenes ni dependencias.
//   G.Icons.draw(ctx, id, x, y, tam, color)   centrado en (x, y); tam = lado en px
//   G.Icons.has(id) -> ¿tiene icono propio? (un id desconocido se dibuja con el de reserva, 'unknown')
// Ids con espacio de nombres para lo que sale de los datos: 'ship:<nave>', 'weapon:<arma>', 'sys:<sistema>', 'upg:<línea>',
// 'drone:<tipo>', 'droneLine:<stat>', 'mission:<tipo>', 'state:<estado>', 'difficulty:<id>', 'tab:<pestaña>'. El resto, nombres sueltos.
//
// Estilo común: caja de 24 × 24 con el origen en el centro (y hacia abajo), trazo redondeado, relleno tenue del mismo color y
// un acento blanco. Cada icono es una lista de trazos compilada UNA vez al cargar: dibujar no crea objetos, gradientes ni sombras.
// Los trazos marcados con `big` son detalle: solo se dibujan a partir de BIG px, para que a 14-16 px quede una silueta limpia.
G.Icons = (function () {
  const BIG = 26, HOT = '#ffffff', D2R = Math.PI / 180;

  // ---- Mini-lenguaje de trazados ----
  // M x y · L x y · Q cx cy x y · C ax ay bx by x y · Z · O x y r (círculo) · A x y r g0 g1 (arco, grados)
  const ARGS = { M: 2, L: 2, Q: 4, C: 6, Z: 0, O: 3, A: 5 }, CODE = { M: 0, L: 1, Q: 2, C: 3, Z: 4, O: 5, A: 6 }, COUNT = [2, 2, 4, 6, 0, 3, 5];
  function compile(path, rot) {
    const t = path.match(/[MLQCZOA]|-?\d*\.?\d+/g), out = [], c = Math.cos(rot * D2R), s = Math.sin(rot * D2R);
    for (let i = 0; i < t.length;) {
      const k = t[i++], n = ARGS[k], v = [];
      for (let j = 0; j < n; j++) v.push(+t[i++]);
      const pts = k === 'O' || k === 'A' ? 1 : n / 2;    // los puntos se giran; radios y ángulos, aparte
      for (let j = 0; j < pts; j++) { const x = v[2 * j], y = v[2 * j + 1]; v[2 * j] = x * c - y * s; v[2 * j + 1] = x * s + y * c; }
      if (k === 'A') { v[3] = (v[3] + rot) * D2R; v[4] = (v[4] + rot) * D2R; }
      out.push(CODE[k], ...v);
    }
    return out;
  }
  function trace(ctx, p) {
    ctx.beginPath();
    for (let i = 0; i < p.length;) {
      const k = p[i++];
      switch (k) {
        case 0: ctx.moveTo(p[i], p[i + 1]); break;
        case 1: ctx.lineTo(p[i], p[i + 1]); break;
        case 2: ctx.quadraticCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3]); break;
        case 3: ctx.bezierCurveTo(p[i], p[i + 1], p[i + 2], p[i + 3], p[i + 4], p[i + 5]); break;
        case 4: ctx.closePath(); break;
        case 5: ctx.moveTo(p[i] + p[i + 2], p[i + 1]); ctx.arc(p[i], p[i + 1], p[i + 2], 0, 6.2832); break;
        case 6: ctx.moveTo(p[i] + p[i + 2] * Math.cos(p[i + 3]), p[i + 1] + p[i + 2] * Math.sin(p[i + 3]));
          ctx.arc(p[i], p[i + 1], p[i + 2], p[i + 3], p[i + 4]); break;
      }
      i += COUNT[k];
    }
  }

  // ---- Constructores de trazos ----  F: relleno · S: línea · B: relleno tenue con borde
  const F = (d, a = 1) => ({ d, fill: a, line: 0, a: 1 });
  const S = (d, line = 1.7, a = 1) => ({ d, fill: 0, line, a });
  const B = (d, fill = 0.28, line = 1.6) => ({ d, fill, line, a: 1 });
  const hot = (o) => Object.assign(o, { hot: true });       // acento blanco
  const big = (o) => Object.assign(o, { big: true });       // solo con tamaño suficiente
  const small = (o) => Object.assign(o, { small: true });   // solo en pequeño

  // Trazados que salen de una fórmula
  const r2 = (n) => Math.round(n * 100) / 100;
  const at = (x, y, r, deg) => `${r2(x + r * Math.cos(deg * D2R))} ${r2(y + r * Math.sin(deg * D2R))}`;
  const poly = (n, f) => 'M ' + Array.from({ length: n }, (_, i) => f(i)).join(' L ');
  const ngon = (x, y, r, n, a0 = -90) => poly(n, (i) => at(x, y, r, a0 + 360 * i / n)) + ' Z';
  const star = (x, y, ro, ri, n, a0 = -90) => poly(2 * n, (i) => at(x, y, i % 2 ? ri : ro, a0 + 180 * i / n)) + ' Z';
  const spiral = (ri, ro, a0, turn, n = 12) => poly(n + 1, (i) => at(0, 0, ri + (ro - ri) * i / n, a0 + turn * i / n));
  const rays = (ri, ro, n) => Array.from({ length: n }, (_, i) => `M ${at(0, 0, ri, 360 * i / n)} L ${at(0, 0, ro, 360 * i / n)}`).join(' ');

  const SHIELD = 'M0 -10.5 L8.8 -7.2 L8.8 -0.5 Q8.4 6.6 0 10.6 Q-8.4 6.6 -8.8 -0.5 L-8.8 -7.2 Z';
  const DART = 'M0 -9.5 L7.5 7.5 L0 3.6 L-7.5 7.5 Z';
  const RING = 'O 0 0 9.8';

  // Piezas que comparten varios iconos (así una familia se reconoce de un vistazo)
  const speaker = B('M-10.5 -3.2 L-6.5 -3.2 L-1.5 -7.8 L-1.5 7.8 L-6.5 3.2 L-10.5 3.2 Z', 0.45);
  const chevron = (y, a) => F(`M0 ${y} L8.5 ${y + 7.5} L8.5 ${y + 11} L0 ${y + 3.8} L-8.5 ${y + 11} L-8.5 ${y + 7.5} Z`, a);
  const droneBody = [B('M0 -5.8 L4.4 0 L0 5.8 L-4.4 0 Z', 0.4), S('M-4.4 0 L-7 0 M4.4 0 L7 0', 1.8), hot(F('O 0 0 1.7'))];

  const ARROW = [F('M0 -10 L8.4 0.4 L3.2 0.4 L3.2 9 L-3.2 9 L-3.2 0.4 L-8.4 0.4 Z', 0.9), big(hot(S('M0 -6.6 L0 6', 1)))];

  const DEF = {
    unknown: [S('M-9.5 -4 L-9.5 -9.5 L-4 -9.5 M4 -9.5 L9.5 -9.5 L9.5 -4 M9.5 4 L9.5 9.5 L4 9.5 M-4 9.5 L-9.5 9.5 L-9.5 4', 1.5), S('M-3 -2.6 Q-3 -5.6 0 -5.6 Q3.2 -5.6 3.2 -2.8 Q3.2 -0.6 0 0.6 L0 2.2'), F('O 0 5.4 1.2')],

    // ---- Armas ----
    'weapon:laserCannon': [B('M-10.5 -3.6 L-3.5 -5.2 L2 -5.2 L2 5.2 L-3.5 5.2 L-10.5 3.6 Z', 0.35), F('M2 -2.2 L6.5 -2.2 L6.5 2.2 L2 2.2 Z'), hot(S('M8 0 L12 0', 2.2)),
      big(S('M-7 -4.2 L-7 4.2 M-4 -5 L-4 5 M-1 -5.2 L-1 5.2', 0.9)), big(hot(S('M8.2 -3 L10.8 -5 M8.2 3 L10.8 5', 1)))],
    'weapon:missile': { rot: -45, ops: [B('M-6.5 -2.7 L3.5 -2.7 Q9 -2.2 11.5 0 Q9 2.2 3.5 2.7 L-6.5 2.7 Z', 0.35), F('M-6.5 -2.7 L-10 -7 L-5 -7 L-1.2 -2.7 Z M-6.5 2.7 L-10 7 L-5 7 L-1.2 2.7 Z'),
      hot(S('M-9 0 L-12 0', 2)), big(S('M3.5 -2.7 L3.5 2.7 M-4 -2.7 L-4 2.7', 0.9)), big(hot(F('O 0 0 1'))), big(S('M-10.5 -2.4 L-13 -2.4 M-10.5 2.4 L-13 2.4', 0.9, 0.7))] },
    'weapon:waveMissile': [F('M11.5 0 L4 -3 L5.5 0 L4 3 Z'), F('M7 -7.5 L-0.5 -10.5 L1 -7.5 L-0.5 -4.5 Z'), F('M7 7.5 L-0.5 4.5 L1 7.5 L-0.5 10.5 Z'),
      S('M-9.5 0 Q-6.8 -2.6 -4 0 Q-1.2 2.6 1.8 0 M-11.5 -7.5 Q-9.5 -9.6 -7.2 -7.5 Q-5 -5.4 -2.6 -7.5 M-11.5 7.5 Q-9.5 5.4 -7.2 7.5 Q-5 9.6 -2.6 7.5', 1.3, 0.85), big(hot(F('O 6.6 0 0.8 O 2.2 -7.5 0.8 O 2.2 7.5 0.8')))],
    'weapon:ray': [B('M-11.5 -6 L-6 -3 L-6 3 L-11.5 6 Z', 0.4), F('M-5 -2.8 L7 -1.7 L7 1.7 L-5 2.8 Z', 0.45), hot(S('M-5 0 L8 0', 1.8)), S('M8.5 -6.5 L8.5 -3.5 M8.5 3.5 L8.5 6.5 M11.2 -2.6 L12 -3.6 M11.2 2.6 L12 3.6', 1.4),
      big(S('M-3.5 -5 L4 -3.8 M-3.5 5 L4 3.8', 0.8, 0.7)), big(S('M-9 -4.6 L-9 4.6', 0.9))],
    'weapon:turret': [B('M-8.5 10.5 L-6.5 5.4 L6.5 5.4 L8.5 10.5 Z', 0.4), S('M2.2 -3.4 L8.6 -9.6 M5 -0.6 L11 -6.4', 2.3), B('O 0 0.4 5', 0.5), hot(F('O 0 0.4 1.6')), big(S('M-10.5 10.5 L10.5 10.5 M-3 5.6 L-4 10 M3 5.6 L4 10', 0.9))],
    'weapon:link': [S('M-6 6 L-5 1.4 L-2.4 3.4 L-0.8 0 M1.6 -2.6 L2.6 -6.4 L5 -4.6 L7 -7.4', 1.7), B('O -7.8 7.8 3.4', 0.4), B('O 0.4 -0.6 3', 0.5), B('O 8.4 -8.4 2.7', 0.4), hot(F('O -7.8 7.8 1.2 O 0.4 -0.6 1.1 O 8.4 -8.4 1')), big(S('M4 1.6 L6.6 2 L6 4.8 L9.4 5.8 M-3.4 -1.6 L-6 -2.4 L-5.4 -5', 1, 0.7))],
    'weapon:drone': [S('M-6.4 -5.8 L6.4 5.8 M6.4 -5.8 L-6.4 5.8', 1.8), S('O -7.6 -6.8 3 O 7.6 -6.8 3 O -7.6 6.8 3 O 7.6 6.8 3', 1.5), F('M0 -5.6 L4.6 0 L0 5.6 L-4.6 0 Z'), hot(F('O 0 0 1.6')), big(F('O -7.6 -6.8 1 O 7.6 -6.8 1 O -7.6 6.8 1 O 7.6 6.8 1')), big(S('M0 -7.4 L0 -10', 1))],

    // ---- Sistemas de nave ----
    'sys:hive': droneBody.concat([S('A 0 0 10 -70 10 A 0 0 10 50 130 A 0 0 10 170 250', 1.4, 0.8), F('O 0 -10 2 O 8.7 5 2 O -8.7 5 2')]),
    'sys:boost': [chevron(-11, 1), chevron(-5.5, 0.6), chevron(0, 0.3), big(S('M-11 -6 L-11 3 M11 -6 L11 3', 0.9, 0.7))],
    'sys:dash': [F('M12 0 L1.5 -6.6 L4.6 0 L1.5 6.6 Z'), S('M-0.5 -4.6 L-8 -4.6 M1.4 0 L-11.5 0 M-0.5 4.6 L-8 4.6', 1.7, 0.85), big(S('M-10 -4.6 L-11.5 -4.6 M-10 4.6 L-11.5 4.6 M-3 -8 L-6.5 -8 M-3 8 L-6.5 8', 0.9, 0.6)), big(hot(F('O 6.4 0 0.9')))],
    'sys:teleport': [B('M-7.4 -9.5 C-3.4 -9.5 -3.4 9.5 -7.4 9.5 C-11.4 9.5 -11.4 -9.5 -7.4 -9.5 Z', 0.2), B('M7.4 -9.5 C11.4 -9.5 11.4 9.5 7.4 9.5 C3.4 9.5 3.4 -9.5 7.4 -9.5 Z', 0.55), hot(S('M-6 0 L3.6 0 M0.6 -3.2 L3.8 0 L0.6 3.2', 1.8)), big(F('O -1.5 -5.5 0.8 O 1 6.4 0.8 O -2 4.6 0.6 O 2 -7.4 0.6', 0.8))],
    'sys:activeShield': [S('A 0 0 10 -165 -15 A 0 0 10 20 70 A 0 0 10 110 160', 2), F('M0 -6 L4.8 5 L0 2.6 L-4.8 5 Z', 0.9), big(S('A 0 0 7.4 -150 -30', 0.9, 0.7)), big(hot(S('A 0 0 10 -120 -85', 2)))],
    'sys:repairBot': { rot: 45, ops: [B('M-5.8 -10.5 L-5.8 -4.6 L-2.3 -1 L-2.3 9 Q0 12 2.3 9 L2.3 -1 L5.8 -4.6 L5.8 -10.5 L2.3 -7.4 L-2.3 -7.4 Z', 0.45), hot(F('O 0 8 1.1')), big(S('M0 0 L0 4.5', 1)), big(S('M9 -2 L9 3 M6.5 0.5 L11.5 0.5', 1.4, 0.9))] },
    'sys:ram': [F('M10.5 0 Q6 -5.2 -2 -5.2 L-6.5 -5.2 L-6.5 5.2 L-2 5.2 Q6 5.2 10.5 0 Z', 0.85), S('M3 -9.6 Q11.6 -8 12 0 Q11.6 8 3 9.6', 1.7), S('M-8.6 -3 L-12 -3 M-8.6 3 L-12 3', 1.6, 0.7), big(hot(S('M-1 -2.2 Q3.4 -2.2 6.4 -0.6', 1.1))), big(S('M-4 -8.2 L-9.5 -8.2 M-4 8.2 L-9.5 8.2', 0.9, 0.6))],
    'sys:nova': [F(star(0, 0, 7.4, 3, 8), 0.8), hot(F('O 0 0 2.4')), S('A 0 0 10.4 -70 -20 A 0 0 10.4 20 70 A 0 0 10.4 110 160 A 0 0 10.4 200 250', 1.7), big(F('O 0 -11 0.9 O 11 0 0.9 O 0 11 0.9 O -11 0 0.9'))],
    'sys:tesla': [F('M2 -7.4 L-4.4 1.2 L-0.6 1.2 L-2 7.4 L4.4 -1.6 L0.6 -1.6 Z'), S('A 0 0 10.2 -60 40 A 0 0 10.2 120 220', 1.8), S('M5.4 8.6 L8 7.6 L8 4.8 M-5.4 -8.6 L-8 -7.6 L-8 -4.8', 1.4), big(hot(S('A 0 0 10.2 -20 5 A 0 0 10.2 160 185', 1.8)))],
    'sys:vortex': [S(spiral(2, 11, 0, 200), 1.9), S(spiral(2, 11, 120, 200), 1.9, 0.8), S(spiral(2, 11, 240, 200), 1.9, 0.6), hot(F('O 0 0 1.9')), big(F('O 5 -5.5 0.7 O -7 -1 0.7 O 2 7 0.7'))],

    // ---- Líneas de mejora ----
    'upg:weapons': [S('O 0 0 7', 1.7), S('M0 -11.5 L0 -5 M0 11.5 L0 5 M-11.5 0 L-5 0 M11.5 0 L5 0', 1.8), hot(F('M0 -2.6 L2.6 0 L0 2.6 L-2.6 0 Z')), big(S('A 0 0 9.4 -65 -25 A 0 0 9.4 115 155', 0.9))],
    'upg:cannons': [B('M-8 7 L-8 -4.5 L-3 -4.5 L-3 7 Z', 0.4), B('M3 7 L3 -4.5 L8 -4.5 L8 7 Z', 0.4), F('M-10.5 7 L10.5 7 L8.5 11 L-8.5 11 Z', 0.85), hot(S('M-5.5 -6.8 L-5.5 -11 M5.5 -6.8 L5.5 -11', 2.2)), big(S('M-8 0 L-3 0 M3 0 L8 0 M-8 3 L-3 3 M3 3 L8 3', 0.9))],
    'upg:hull': [B('M-5.7 -9.8 L5.7 -9.8 L11.3 0 L5.7 9.8 L-5.7 9.8 L-11.3 0 Z', 0.22, 1.8), F('M-3 -5.2 L3 -5.2 L6 0 L3 5.2 L-3 5.2 L-6 0 Z', 0.85), big(S('M-3 -5.2 L-5.7 -9.8 M3 -5.2 L5.7 -9.8 M6 0 L11.3 0 M3 5.2 L5.7 9.8 M-3 5.2 L-5.7 9.8 M-6 0 L-11.3 0', 0.9)),
      big(hot(F('O 0 -7.6 0.7 O 6.6 -3.8 0.7 O 6.6 3.8 0.7 O 0 7.6 0.7 O -6.6 3.8 0.7 O -6.6 -3.8 0.7')))],
    'upg:shield': [B(SHIELD, 0.2, 1.8), F('M0 -7.4 L0 7 Q-5.6 4 -5.9 -0.6 L-5.9 -5.2 Z', 0.9), big(S('M0 -7.4 L5.9 -5.2 L5.9 -0.6 Q5.6 4 0 7', 0.9)), big(hot(S('M2.4 -3.4 L2.4 1.4', 1.1)))],
    'upg:engines': [B('M-3.6 -11 L3.6 -11 L3.6 -7 Q4.6 -2.6 8 0.6 L-8 0.6 Q-4.6 -2.6 -3.6 -7 Z', 0.4), F('M-5.2 2.8 L5.2 2.8 Q3.4 7.4 0 11.8 Q-3.4 7.4 -5.2 2.8 Z', 0.85), hot(F('M-2 2.8 L2 2.8 L0 7.6 Z')),
      big(S('M-4 -6 L4 -6 M-5.4 -2.6 L5.4 -2.6 M-1.8 -11 L-1.8 -6 M1.8 -11 L1.8 -6', 0.9)), big(S('M-8 3.4 L-7 7 M8 3.4 L7 7', 1.1, 0.7))],
    'upg:arsenal': [B('M-7.6 5 L-7.6 -5 Q-7 -9 -5 -11 Q-3 -9 -2.4 -5 L-2.4 5 Z', 0.45), B('M2.4 5 L2.4 -5 Q3 -9 5 -11 Q7 -9 7.6 -5 L7.6 5 Z', 0.45), F('M-10.5 5 L10.5 5 L10.5 7.6 L-10.5 7.6 Z'), hot(S('M-5 9 L-5 11.5 M5 9 L5 11.5', 1.8)),
      big(S('M-7.6 -5 L-2.4 -5 M2.4 -5 L7.6 -5 M-7.6 2 L-2.4 2 M2.4 2 L7.6 2', 0.9))],
    'upg:systems': [B('M-6.6 -6.6 L6.6 -6.6 L6.6 6.6 L-6.6 6.6 Z', 0.25, 1.8), S('M-3.4 -6.6 L-3.4 -10.8 M3.4 -6.6 L3.4 -10.8 M-3.4 6.6 L-3.4 10.8 M3.4 6.6 L3.4 10.8 M-6.6 -3.4 L-10.8 -3.4 M-6.6 3.4 L-10.8 3.4 M6.6 -3.4 L10.8 -3.4 M6.6 3.4 L10.8 3.4', 1.5), hot(F('M-2.4 -2.4 L2.4 -2.4 L2.4 2.4 L-2.4 2.4 Z')),
      big(S('M0 -6.6 L0 -10 M0 6.6 L0 10 M-2.4 0 L-5 0 L-5 3 M2.4 0 L5 0 L5 -3', 0.9))],

    // ---- Naves: insignia de cada modelo (no es su dibujo, solo un emblema para listas y planos) ----
    'ship:vigia': [B('M-11.5 0 Q0 -11 11.5 0 Q0 11 -11.5 0 Z', 0.22), F('O 0 0 3.6'), hot(F('O 1 -1 1.2')), big(S('M0 -8.4 L0 -11 M-6 -7 L-7.4 -9.4 M6 -7 L7.4 -9.4', 1.1))],
    'ship:lanza': [F('M0 -12 L4 -4 L1.3 -2.4 L-1.3 -2.4 L-4 -4 Z'), S('M0 -2.4 L0 11.5', 2), S('M-6.5 1.5 L0 5 L6.5 1.5', 1.7), big(S('M-6.5 5.5 L0 9 L6.5 5.5', 1.1, 0.7)), big(hot(S('M0 -9.4 L0 -5', 1)))],
    'ship:cefiro': [S('M-11 -3.4 L3 -3.4 Q8 -3.6 7.4 -7.4 Q6.4 -10.4 3.4 -8.8', 1.9), S('M-8 1 L8 1 Q12 1.4 11 5 Q9.4 7.8 6.8 6', 1.9), S('M-11 5.4 L0.6 5.4 Q4 5.8 3 8.8 Q1.6 10.8 -0.6 9.4', 1.7, 0.75), big(S('M-11 1 L-10 1 M-7 -7.4 L-1 -7.4', 1, 0.7))],
    'ship:centinela': [B('M-9 -10 L-9 1 Q-8 7.4 0 11.4 Q8 7.4 9 1 L9 -10 L4.6 -10 L4.6 -7 L2 -7 L2 -10 L-2 -10 L-2 -7 L-4.6 -7 L-4.6 -10 Z', 0.28, 1.7), hot(F('M-1.2 -3.4 L1.2 -3.4 L1.2 5 L-1.2 5 Z')), big(S('M-6 -3 L-6 1.4 Q-5 5.4 0 8 Q5 5.4 6 1.4 L6 -3', 0.9))],
    'ship:umbral': [F('M3.5 -10.8 Q-9.5 -10 -9.5 0.4 Q-9 10.6 3.5 10.8 Q-3.4 6.6 -3.4 0 Q-3.4 -6.6 3.5 -10.8 Z', 0.85), hot(F(star(5.4, 0, 4.4, 1.5, 4))), big(F('O 8.6 -7.2 0.9 O 9 7 0.7 O 3 -5 0.6'))],
    'ship:colmena': [B(ngon(0, -6.1, 5.2, 6), 0.35, 1.5), B(ngon(-5.3, 3.2, 5.2, 6), 0.35, 1.5), B(ngon(5.3, 3.2, 5.2, 6), 0.7, 1.5), hot(F('O 0 -6.1 1.4')), big(S(ngon(-5.3, 3.2, 2.6, 6), 0.9)), big(hot(S(ngon(5.3, 3.2, 2.6, 6), 0.9)))],
    'ship:bastion': [B('M-10 11 L-10 -8.5 L-6 -8.5 L-6 -4.6 L-2.2 -4.6 L-2.2 -8.5 L2.2 -8.5 L2.2 -4.6 L6 -4.6 L6 -8.5 L10 -8.5 L10 11 Z', 0.3, 1.7), hot(F('M-2.6 11 L-2.6 5 Q0 1.6 2.6 5 L2.6 11 Z')), big(S('M-10 -0.6 L10 -0.6 M-6 -0.6 L-6 3.6 M6 -0.6 L6 3.6 M-10 3.6 L-4 3.6 M4 3.6 L10 3.6', 0.9))],
    'ship:aurora': [F('M-6 4.5 Q-6 -2 0 -2 Q6 -2 6 4.5 Z', 0.9), S('M-11.5 4.5 L11.5 4.5', 1.8), S('M0 -5 L0 -11 M-5.6 -3.4 L-9 -8 M5.6 -3.4 L9 -8', 1.8), S('M-7 8.4 L7 8.4', 1.5, 0.7), big(S('M-8.4 0 L-12 -2.2 M8.4 0 L12 -2.2 M-3 -5.4 L-4.4 -9.4 M3 -5.4 L4.4 -9.4', 1, 0.8)), big(S('M-3.5 11.2 L3.5 11.2', 1.1, 0.5)), big(hot(S('A 0 4.5 3.4 200 280', 1)))],
    'ship:tesla': [F('M2.6 -10.5 L-6 1.6 L-0.8 1.6 L-2.6 10.5 L6 -2 L0.8 -2 Z'), big(S('M8.4 -8 L11 -5.4 L8.6 -3.2 L11 0 M-8.4 8 L-11 5.4 L-8.6 3.2 L-11 0', 1.1, 0.8)), small(S('M8.6 -7 L10.6 -3 M-8.6 7 L-10.6 3', 1.5, 0.8)), big(hot(S('M1 -6.4 L-3 -0.4', 1)))],
    'ship:incinerador': [B('M0.6 -11.6 Q1 -7 4.8 -3.6 Q9 0.4 7.8 5 Q6.2 11 0 11 Q-6.6 11 -7.8 5 Q-8.6 0.6 -5.2 -3 Q-4.8 0.2 -2.8 0.6 Q-4 -6 0.6 -11.6 Z', 0.4, 1.7), hot(F('M0.4 -0.4 Q4 3.4 3.4 6 Q2.6 9 0 9 Q-3 9 -3.4 6 Q-3.4 3.4 0.4 -0.4 Z')), big(F('O 8.6 -7 0.9 O -8.4 -7.6 0.8 O 6 -10 0.6'))],
    'ship:meteoro': [B('M8.6 -0.4 L10 5 L6.4 9.8 L0.6 10.4 L-2.6 6.2 L-1.4 0.8 L3.4 -1.8 Z', 0.6, 1.6), S('M-3.2 -1.6 L-10.4 -8.8 M1.6 -4.4 L-4.4 -10.4 M-4.8 3 L-10.8 -3', 1.9, 0.85), big(hot(S('O 3 3.4 1.5 O 6.4 6.2 0.9', 0.9))), big(S('M5.4 -4 L0.8 -8.6 M-5.4 7.4 L-9.4 3.4', 0.9, 0.6))],
    'ship:vortice': [S(spiral(1.5, 11, 40, 330, 18), 2.1), S(spiral(1.5, 11, 220, 330, 18), 2.1, 0.7), hot(F('O 0 0 1.8')), big(F('M11.6 -4.4 L8 -10.4 L6 -5 Z', 0.8))],

    // ---- Vants y sus líneas (droneLine:<stat>) ----
    'drone:avispa': [B('M0 -9 L3.6 -3.4 L2.8 3.6 L0 10.6 L-2.8 3.6 L-3.6 -3.4 Z', 0.4), F('M-4.4 -3.4 L-11.6 -8 L-9 0.6 L-4 1.6 Z M4.4 -3.4 L11.6 -8 L9 0.6 L4 1.6 Z', 0.75), hot(F('O 0 -4 1.5')), big(S('M-2.9 1 L2.9 1 M-2.3 4.4 L2.3 4.4', 1.1)), big(S('M-2 -8 L-4 -11.4 M2 -8 L4 -11.4', 1))],
    'drone:guardian': [B('M0 -10.8 L8 -8 L9.4 1 L5 8 L0 11 L-5 8 L-9.4 1 L-8 -8 Z', 0.25, 1.9), F('M0 -5.6 L4.4 -3.4 L4.4 2 L0 5.6 L-4.4 2 L-4.4 -3.4 Z', 0.85), big(S('M0 -5.6 L0 -10.8 M4.4 2 L9.4 1 M-4.4 2 L-9.4 1 M0 5.6 L0 11', 0.9)), big(hot(F('O 0 -0.4 1.6')))],
    'drone:artillero': [F('M-1.6 -12 L1.6 -12 L1.6 -2 L-1.6 -2 Z'), B('M-6 -2.4 L6 -2.4 L8.6 3 L5 9.6 L-5 9.6 L-8.6 3 Z', 0.4, 1.7), hot(F('O 0 3.4 1.9')), S('M-9.4 -4.6 L-9.4 0 M9.4 -4.6 L9.4 0', 2), big(S('M-3 -9.6 L3 -9.6 M-3.4 9.6 L-4.6 12 M3.4 9.6 L4.6 12', 1.1)), big(S('A 0 3.4 4.2 200 340', 0.9))],
    'droneLine:dmg': [B(star(0, 0, 11, 4.6, 6), 0.4, 1.3), hot(F('O 0 0 2.6'))],
    'droneLine:rate': [F('M-10.5 -8.6 L-3 -8.6 L-0.4 -6.6 L-3 -4.6 L-10.5 -4.6 Z', 0.6), F('M-6.5 -2 L4 -2 L6.6 0 L4 2 L-6.5 2 Z', 0.85), F('M-1.5 4.6 L8.5 4.6 L11.2 6.6 L8.5 8.6 L-1.5 8.6 Z'), S('M-11.5 0 L-9 0 M-8 6.6 L-4.4 6.6', 1.5, 0.7), big(S('M-11.5 6.6 L-10 6.6 M2.4 -6.6 L6 -6.6', 1, 0.6))],
    'droneLine:hp': [F('M-10 -9.5 L0 -11 L10 -9.5 L10 -5 L0 -6.5 L-10 -5 Z'), F('M-10 -2.6 L0 -4.1 L10 -2.6 L10 1.9 L0 0.4 L-10 1.9 Z', 0.7), F('M-8.6 4.4 L0 2.8 L8.6 4.4 Q6 8.8 0 11.2 Q-6 8.8 -8.6 4.4 Z', 0.45), big(hot(F('O -7.4 -7.6 0.7 O 7.4 -7.6 0.7 O -7.4 -0.6 0.7 O 7.4 -0.6 0.7')))],
    'droneLine:range': [F('O -8.4 8.4 2.4'), S('A -8.4 8.4 7.6 -90 0', 1.7), S('A -8.4 8.4 13 -90 0', 1.7, 0.75), hot(S('M-4 4 L8 -8 M2.4 -8.6 L8.6 -8.6 L8.6 -2.4', 1.8)), big(S('A -8.4 8.4 18 -78 -58 A -8.4 8.4 18 -32 -12', 1, 0.6))],

    // ---- Estadísticas ----
    speed: [S('A 0 2 10 -205 25', 1.9), hot(S('M0 2 L5.6 -4.2', 2)), F('O 0 2 2.2'), big(S('M-7.2 2 L-5.4 2 M-5.2 -3.4 L-3.8 -2 M0 -5.4 L0 -3.4 M7.2 2 L5.4 2', 1.1)), big(S('M-5 9.4 L5 9.4', 1.4, 0.7))],
    accel: [S('M-10.5 9 L-4 2.6 L0 5.4 L8.4 -5.6', 2.1), F('M11 -9.4 L10 -1.4 L3.6 -6.4 Z'), S('M-10.5 -2 L-5 -7.4 L-2 -5', 1.4, 0.55), big(S('M-10.5 11.6 L10.5 11.6', 1, 0.6))],
    turn: [S('A 0 0.6 8.6 -40 230', 2.1), F('M10.8 -10 L10.4 -1.6 L3 -5.6 Z'), hot(F('O 0 0.6 1.8')), big(S('M0 -3 L0 -6 M-3.6 0.6 L-5.8 0.6 M0 4.2 L0 6.4', 1))],
    resist: [B(SHIELD, 0.15, 1.7), F('M0 -6.6 L5.6 -4.2 L5.6 -1 L0 -3.4 L-5.6 -1 L-5.6 -4.2 Z'), F('M0 -0.8 L5.6 1.6 L4.4 4.4 L0 2.4 L-4.4 4.4 L-5.6 1.6 Z', 0.75), big(S('M-2.6 6 L0 4.8 L2.6 6', 1.1))],
    deflect: [S('M5 -11 Q10 0 5 11', 2.4), hot(S('M-11 -6.5 L4 0 L-7 5.8', 1.7)), F('M-11 8 L-9 2.6 L-5 7.4 Z'), big(S('M9 -8 Q12.4 0 9 8', 1, 0.6))],
    ammo: [B('M-9.5 9 L-9.5 -3 Q-7.6 -8 -5.6 -10 Q-3.6 -8 -3 -3 L-3 9 Z', 0.4), B('M-0.2 9 L-0.2 -3 Q0.4 -8 3 -10 Q5.4 -8 6 -3 L6 9 Z', 0.4), S('M9.6 9 L9.6 -2', 2, 0.6), S('M-10.5 9 L10.5 9', 1.8), big(S('M-9.5 -3 L-3 -3 M-0.2 -3 L6 -3', 0.9))],
    kills: [B('M0 -10.6 Q9.4 -10.4 9.4 -2 Q9.4 2.4 5.4 4.4 L5.4 9.4 L-5.4 9.4 L-5.4 4.4 Q-9.4 2.4 -9.4 -2 Q-9.4 -10.4 0 -10.6 Z', 0.25, 1.7), F('O -3.7 -2 2.5 O 3.7 -2 2.5'), hot(S('M-1.8 9.4 L-1.8 6.4 M1.8 9.4 L1.8 6.4', 1.3)), big(F('M0 1.4 L1.4 4 L-1.4 4 Z'))],
    time: [B(RING, 0.15), hot(S('M0 -6 L0 0 L4.2 2.6', 1.8)), big(S(rays(7.6, 8.8, 12), 0.9))],
    threat: [B('M0 -10.6 L11 9 L-11 9 Z', 0.25, 1.9), hot(S('M0 -3.6 L0 2.6', 2.2)), hot(F('O 0 5.8 1.3')), big(S('M-7 6.4 L-3 6.4 M3 6.4 L7 6.4', 0.9))],

    // ---- Economía ----
    credits: [B(ngon(0, 0, 11, 6), 0.28, 1.8), S('A 0 0 5 45 315', 2), hot(S('M0 -7.6 L0 -4.6 M0 4.6 L0 7.6', 1.6)), big(S(ngon(0, 0, 8.8, 6), 0.8, 0.6))],
    research: [B('M-3 -10 L-3 -3.2 L-9 6.6 Q-10.4 10.6 -6.6 10.6 L6.6 10.6 Q10.4 10.6 9 6.6 L3 -3.2 L3 -10', 0.12, 1.7), F('M-5.6 3 L5.6 3 L8 7 Q8.8 9.4 6.4 9.4 L-6.4 9.4 Q-8.8 9.4 -8 7 Z', 0.85), S('M-5.2 -10.6 L5.2 -10.6', 1.9), big(hot(F('O -2.4 6 1.1 O 2 7.4 0.8'))), big(F('O 0.6 0 0.9 O -0.8 -3.6 0.7'))],
    plan: [B('M-9 -10.5 L4 -10.5 L9 -5.5 L9 10.5 L-9 10.5 Z', 0.18, 1.7), S('M4 -10.5 L4 -5.5 L9 -5.5', 1.3), F('M0 -4.4 L4.8 6 L0 3.6 L-4.8 6 Z', 0.9), big(S('M-9 -6 L-3 -6 M-9 8.2 L9 8.2 M-6.4 -10.5 L-6.4 10.5', 0.7, 0.5)), big(hot(S('M0 -7 L0 -5.6 M-6.2 0 L-4 0 M4 0 L6.2 0', 0.8)))],

    // ---- Exploración y aliados ----
    scan: [S('O 0 0 10', 1.4, 0.7), F('M0 0 L0 -10 Q8 -9 10 0 Z', 0.45), S('O 0 0 5.2', 1.2, 0.7), hot(S('M0 0 L7 -7', 1.8)), F('O -4.6 3.6 1.5'), big(S('M-10 0 L10 0 M0 -10 L0 10', 0.6, 0.5)), big(hot(F('O 5 5.6 1')))],
    asil: [F('M0 -10.6 Q1.3 -1.6 6.6 0 Q1.3 1.6 0 10.6 Q-1.3 1.6 -6.6 0 Q-1.3 -1.6 0 -10.6 Z', 0.9), S('M-5 -8.6 Q-12.4 -5 -11 4.6 M5 -8.6 Q12.4 -5 11 4.6', 1.7), big(S('M-5.4 -5 Q-9 -2 -8.4 4 M5.4 -5 Q9 -2 8.4 4', 1, 0.7)), hot(F('O 0 0 1.7')), big(F('O -5 8.6 0.8 O 5 8.6 0.8'))],
    radar: [S('O 0 0 10 O 0 0 5', 1.4), hot(F('O 0 0 1.6')), F('O 6 -4 1.5 O -4 6.6 1.3')],
    map: [B('M-10.5 -8 L-3.5 -10 L3.5 -8 L10.5 -10 L10.5 8 L3.5 10 L-3.5 8 L-10.5 10 Z', 0.2, 1.7), S('M-3.5 -10 L-3.5 8 M3.5 -8 L3.5 10', 1.2), hot(S('M5.4 -2.4 L8.6 0.8 M8.6 -2.4 L5.4 0.8', 1.3)), big(S('M-8 5 L-6 2 L-1 3 L1 -1', 0.9, 0.8))],

    // ---- Pestañas del hangar ----
    'tab:missions': [S('M-6.5 11 L-6.5 -10.5', 2), B('M-6.5 -10 Q-1 -12.4 3 -9.6 Q6.4 -7.6 10 -9.6 L10 0.4 Q6.4 2.4 3 0.4 Q-1 -2 -6.5 0.4 Z', 0.55, 1.6), S('M-10 11 L-3 11', 1.6), big(hot(F(star(1.6, -4.7, 2.8, 1.2, 5))))],
    'tab:ships': [B(DART, 0.4, 1.8), hot(F('O 0 -0.6 1.6')), big(S('M-3.6 7.6 L-3.6 10.8 M3.6 7.6 L3.6 10.8', 1.4, 0.8)), big(S('M0 -9.5 L0 -3.6', 0.9))],
    'tab:upgrades': [F('M0 -11 L8.4 -2.4 L3.6 -2.4 L3.6 4 L-3.6 4 L-3.6 -2.4 L-8.4 -2.4 Z', 0.85), S('M-7.6 7.2 L7.6 7.2', 2), S('M-4.6 11 L4.6 11', 1.8, 0.65), big(hot(S('M0 -8 L0 1.4', 1)))],
    'tab:codex': [B('M0 -7.4 Q-5 -10.6 -11 -9 L-11 7.6 Q-5 6 0 9.4 Q5 6 11 7.6 L11 -9 Q5 -10.6 0 -7.4 Z', 0.2, 1.7), S('M0 -7.4 L0 9.4', 1.3), F('O -5.6 -1.4 2.6'), big(S('M-7.4 0.8 L-9 3.4 M-3.8 0.8 L-2.4 3.4 M-5.6 1.4 L-5.6 4', 1)), S('M3.4 -4.6 L8.2 -5.4 M3.4 -0.8 L8.2 -1.6', 1.3), big(S('M3.4 3 L8.2 2.2', 1.2)), big(hot(F('O -6.4 -1.8 0.6 O -4.8 -1.8 0.6')))],
    'tab:logs': [B('M-9.5 -8.5 L9.5 -8.5 L9.5 8.5 L-9.5 8.5 Z', 0.18, 1.7), hot(S('M-6.8 0 L-4.4 0 L-2.6 -4.6 L0.4 4.6 L2.6 -2 L3.8 0 L6.8 0', 1.6)), big(S('M-6.5 -11 L6.5 -11 M-6.8 6.2 L2 6.2', 1.1, 0.7)), big(F('O 6 6 1'))],
    'tab:controls': [B('M-6 -6 L6 -6 Q10 -6 11.2 2.4 Q12 8.4 8.6 8.4 Q6.4 8.4 4.4 4 L-4.4 4 Q-6.4 8.4 -8.6 8.4 Q-12 8.4 -11.2 2.4 Q-10 -6 -6 -6 Z', 0.25, 1.7), S('M-5.6 -3.4 L-5.6 1.4 M-8 -1 L-3.2 -1', 1.6), hot(F('O 4.4 0.4 1.2 O 7 -2.2 1.2')), big(S('M-1.4 -2.6 L1.4 -2.6', 1.1)), big(S('M-6 -8.4 L-3 -8.4 M3 -8.4 L6 -8.4', 1.3, 0.7))],
    'tab:options': [S('M-10.5 -7 L10.5 -7 M-10.5 0 L10.5 0 M-10.5 7 L10.5 7', 1.6, 0.7), F('O -3.6 -7 3 O 5 0 3 O -1 7 3'), big(hot(F('O -3.6 -7 1.1 O 5 0 1.1 O -1 7 1.1')))],

    // ---- Tipos y estados de misión ----
    'mission:main': [B('M0 -11 L11 0 L0 11 L-11 0 Z', 0.22, 1.7), F(star(0, 0.4, 6, 2.5, 5)), big(S('M0 -8.4 L8.4 0 L0 8.4 L-8.4 0 Z', 0.7, 0.5))],
    'mission:rest': [F('M2.6 -10.4 Q-9.6 -9.6 -9.6 1 Q-9 10.6 1 10.6 Q7.4 10.4 10.2 5 Q1.6 6.4 -0.8 0 Q-2.2 -6 2.6 -10.4 Z', 0.85), hot(F(star(6.8, -4.8, 3.4, 1.2, 4))), big(F('O 9.6 0.6 0.8 O 4.4 -0.8 0.6'))],
    'mission:side': [S('A 0 0 9.4 -60 95 A 0 0 9.4 120 275', 1.9), F('M2.6 -12 L9 -9 L3 -4.8 Z M-2.6 12 L-9 9 L-3 4.8 Z'), hot(F('M0 -3.6 L3.6 0 L0 3.6 L-3.6 0 Z'))],
    'mission:survival': [B('M-7 -10 L7 -10 Q7 -4 1.6 0 Q7 4 7 10 L-7 10 Q-7 4 -1.6 0 Q-7 -4 -7 -10 Z', 0.15, 1.7), S('M-9 -10.6 L9 -10.6 M-9 10.6 L9 10.6', 2), F('M-4.4 -5 L4.4 -5 L0 -0.8 Z M0 3 L5.4 9 L-5.4 9 Z', 0.9), big(hot(S('M0 -0.4 L0 4', 1)))],
    'mission:sim': [B('M0 -11 L9.6 -5.5 L9.6 5.5 L0 11 L-9.6 5.5 L-9.6 -5.5 Z', 0.15, 1.6), S('M0 0 L0 11 M0 0 L9.6 -5.5 M0 0 L-9.6 -5.5', 1.4), hot(F('O 0 0 1.8')), big(S('M0 -5.5 L4.8 -2.8 M0 -5.5 L-4.8 -2.8 M4.8 2.8 L4.8 8.2 M-4.8 2.8 L-4.8 8.2', 0.8, 0.6))],
    'state:done': [B(RING, 0.25, 1.7), hot(S('M-5 0.4 L-1.4 4.2 L5.4 -4', 2.4))],
    'state:available': [S(RING, 1.7), F('M-3 -5.4 L6 0 L-3 5.4 Z')],
    'state:locked': [B('M-7.6 -1.6 L7.6 -1.6 L7.6 10 L-7.6 10 Z', 0.35, 1.7), S('M-4.6 -1.6 L-4.6 -5.4 Q-4.6 -10.2 0 -10.2 Q4.6 -10.2 4.6 -5.4 L4.6 -1.6', 1.9), hot(S('M0 2.6 L0 6', 2))],
    'state:failed': [B(RING, 0.2, 1.7), hot(S('M-4 -4 L4 4 M4 -4 L-4 4', 2.2))],
    secondary: [S('M0 -9.5 L9.5 0 L0 9.5 L-9.5 0 Z', 1.7), F('M0 -3.8 L3.8 0 L0 3.8 L-3.8 0 Z', 0.7)],
    objective: [S('M-10.5 -5 L-10.5 -10.5 L-5 -10.5 M5 -10.5 L10.5 -10.5 L10.5 -5 M10.5 5 L10.5 10.5 L5 10.5 M-5 10.5 L-10.5 10.5 L-10.5 5', 1.8), F('M0 -5 L5 0 L0 5 L-5 0 Z')],
    boss: [B('M-10.5 -8 L-5 -3 L0 -10 L5 -3 L10.5 -8 L8.4 5 L-8.4 5 Z', 0.45, 1.6), F('M-8.4 7.4 L8.4 7.4 L8.4 10.4 L-8.4 10.4 Z'), hot(F('O -3.4 1.4 1.2 O 3.4 1.4 1.2'))],

    // ---- Opciones ----
    'difficulty:easy': [chevron(1, 1), chevron(-5.5, 0.2), chevron(-12, 0.2)],
    'difficulty:normal': [chevron(1, 1), chevron(-5.5, 0.8), chevron(-12, 0.2)],
    'difficulty:hard': [chevron(1, 1), chevron(-5.5, 0.8), hot(chevron(-12, 0.95))],
    volume0: [speaker, hot(S('M3.5 -3.6 L10.7 3.6 M10.7 -3.6 L3.5 3.6', 2))],
    volume1: [speaker, S('A -1.5 0 5.4 -42 42', 1.9)],
    volume2: [speaker, S('A -1.5 0 5.4 -42 42 A -1.5 0 9 -42 42', 1.9)],
    volume3: [speaker, S('A -1.5 0 5.4 -42 42 A -1.5 0 9 -42 42 A -1.5 0 12.6 -42 42', 1.8)],
    help: [B(RING, 0.15), S('M-3 -2.6 Q-3 -5.8 0 -5.8 Q3.2 -5.8 3.2 -2.8 Q3.2 -0.8 0 0.6 L0 2.2', 1.9), hot(F('O 0 5.6 1.4'))],

    // ---- Acciones ----
    play: [B(RING, 0.12, 1.5), F('M-3.4 -6 L6.6 0 L-3.4 6 Z')],
    launch: [B('M0 -12 Q5.4 -7 5.4 0 L5.4 4.4 L-5.4 4.4 L-5.4 0 Q-5.4 -7 0 -12 Z', 0.35, 1.7), F('M-5.4 -0.6 L-10 5.4 L-5.4 4.4 Z M5.4 -0.6 L10 5.4 L5.4 4.4 Z', 0.85), hot(S('M-2.6 7 L-2.6 9 M0 7 L0 12 M2.6 7 L2.6 9', 1.8)), big(S('O 0 -3.4 1.9', 1.2))],
    newGame: [F(star(0, 0, 11.5, 3.2, 4)), big(hot(F('O 0 0 1.6'))), F(star(8.4, -8.4, 3.4, 1.1, 4), 0.8), big(F(star(-8.4, 8.4, 2.6, 0.9, 4), 0.6))],
    home: [B('M-8 -1 L-8 10 L8 10 L8 -1', 0.25, 1.7), S('M-11.4 1 L0 -10 L11.4 1', 2), hot(F('M-2.4 10 L-2.4 3.4 L2.4 3.4 L2.4 10 Z'))],
    hangar: [B('M-11 10 L-11 -2 Q-9 -10 0 -10 Q9 -10 11 -2 L11 10', 0.18, 1.7), F('M0 -4 L4.8 7 L0 4.4 L-4.8 7 Z'), S('M-11.5 10 L11.5 10', 1.7), big(S('M-8 10 L-8 -1 M8 10 L8 -1', 0.9, 0.6))],
    trash: [B('M-7 -5.4 L7 -5.4 L5.8 11 L-5.8 11 Z', 0.25, 1.7), S('M-10 -5.4 L10 -5.4 M-3.4 -5.4 L-3.4 -9.4 L3.4 -9.4 L3.4 -5.4', 1.8), S('M-2.4 -1.4 L-2 7 M2.4 -1.4 L2 7', 1.4)],
    reset: [S('A 0 0.6 8.6 -20 250', 2.1), F('M-8.6 -11 L-0.4 -8.6 L-6.6 -2.8 Z')],
    close: [S('M-7 -7 L7 7 M7 -7 L-7 7', 2.5)],
    save: [B('M-9.5 -9.5 L5.6 -9.5 L9.5 -5.6 L9.5 9.5 L-9.5 9.5 Z', 0.22, 1.7), F('M-5 -9.5 L3.6 -9.5 L3.6 -4 L-5 -4 Z', 0.85), S('M-5.4 9.5 L-5.4 1.6 L5.4 1.6 L5.4 9.5', 1.4)],
    equip: [B(DART, 0.2, 1.5), hot(S('M-4.6 1 L-0.8 5 L6.4 -4.6', 2.4))],
    buy: [S('M-11.5 -9 L-8 -9 L-5 3.6 L6.6 3.6 L9.8 -5.6 L-7.2 -5.6', 1.9), F('O -3.6 8.4 2.2 O 5.4 8.4 2.2'), hot(S('M1.4 -3.4 L1.4 1.4 M-1 -1 L3.8 -1', 1.4))],
    pause: [B(RING, 0.15, 1.5), F('M-4.6 -5 L-1.6 -5 L-1.6 5 L-4.6 5 Z M1.6 -5 L4.6 -5 L4.6 5 L1.6 5 Z')],
    record: [B('M-6 -10.4 L6 -10.4 L6 -4 Q5.4 2 0 3 Q-5.4 2 -6 -4 Z', 0.4, 1.7), S('M-6 -8 L-10.4 -8 Q-10.4 -2 -5.4 -1.4 M6 -8 L10.4 -8 Q10.4 -2 5.4 -1.4', 1.5), S('M0 3 L0 7', 2), F('M-5 7 L5 7 L6 10.6 L-6 10.6 Z'), big(hot(F(star(0, -4.4, 3, 1.2, 5))))],
    up: { rot: 0, ops: ARROW }, right: { rot: 90, ops: ARROW }, down: { rot: 180, ops: ARROW }, left: { rot: -90, ops: ARROW },
    touch: [S('A -0.6 -5 5.4 150 390', 1.5, 0.8), B('M-2.4 -5 Q-0.6 -7.6 1.2 -5 L1.2 1 L6.4 2.4 Q8.4 3.2 7.8 6 L6.6 11.4 L-2 11.4 L-6.6 4.6 Q-6.4 2.4 -4 3.2 L-2.4 4.4 Z', 0.4, 1.6)],
  };
  const icons = {};
  for (const id in DEF) {
    const src = Array.isArray(DEF[id]) ? { rot: 0, ops: DEF[id] } : DEF[id];
    icons[id] = src.ops.map((o) => ({ p: compile(o.d, src.rot), fill: o.fill, line: o.line, a: o.a, hot: !!o.hot, big: !!o.big, small: !!o.small }));
  }

  // El mismo dibujo con otros nombres: lo que es lo mismo en el juego se ve igual en toda la interfaz.
  const alias = {
    'sys:missiles': 'weapon:missile', 'sys:swarm': 'weapon:waveMissile', 'sys:ray': 'weapon:ray', 'sys:turret': 'weapon:turret', 'sys:link': 'weapon:link',
    'upg:swarm': 'weapon:waveMissile', 'upg:ray': 'weapon:ray', 'upg:turrets': 'weapon:turret', 'upg:hive': 'sys:hive', 'tab:drones': 'weapon:drone',
    hull: 'upg:hull', shield: 'upg:shield', cannons: 'upg:cannons', damage: 'droneLine:dmg',
  };
  for (const k in alias) icons[k] = icons[alias[k]];

  return {
    BIG,
    ids: Object.keys(icons),
    has(id) { return Object.prototype.hasOwnProperty.call(icons, id); },

    draw(ctx, id, x, y, size, color = '#6fe6ff') {
      const list = this.has(id) ? icons[id] : icons.unknown, k = size / 24, detail = size >= BIG;
      const min = (detail ? 0.9 : 1.15) / k;   // ningún trazo más fino que ~1 px
      const A = typeof ctx.globalAlpha === 'number' ? ctx.globalAlpha : 1;
      ctx.save();
      ctx.translate(x, y);
      ctx.scale(k, k);
      ctx.lineJoin = ctx.lineCap = 'round';
      for (let i = 0; i < list.length; i++) {
        const o = list[i], col = o.hot ? HOT : color;
        if (detail ? o.small : o.big) continue;
        trace(ctx, o.p);
        if (o.fill) { ctx.globalAlpha = A * o.fill; ctx.fillStyle = col; ctx.fill(); }
        if (o.line) { ctx.globalAlpha = A * o.a; ctx.strokeStyle = col; ctx.lineWidth = Math.max(o.line, min); ctx.stroke(); }
      }
      ctx.restore();
    },
  };
})();
