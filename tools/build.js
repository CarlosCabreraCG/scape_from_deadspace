// Compila la versión final del juego en la carpeta release/ (sin herramientas de desarrollador).
//
//   node tools/build.js
//
// Qué hace:
//  1. Lee la lista de scripts de index.html (el mismo orden que usa el juego).
//  2. Excluye los archivos solo de desarrollo (DEV_FILES).
//  3. En cada archivo elimina los bloques entre `// #dev` y `// #/dev`, y activa las líneas `// #release <código>`.
//     Así G.dev queda fijo en false y desaparecen las teclas de prueba (1-8, Z/X/G/K, F3, F4, F8/F9),
//     el panel de depuración, la línea "Pruebas" de la ayuda y el botón "LANZAR (DESARROLLADOR)".
//  4. Junta todo en release/js/darkspace.js y genera release/index.html (un solo <script>), release/css/,
//     el manifest y los iconos.
//  5. Comprueba el resultado: sintaxis, que no quede rastro del modo desarrollador, y arranca el juego en Node
//     (con un canvas falso) para jugar unos segundos del simulador sin errores.
//
// Sin dependencias: solo Node.js. release/ se borra y se regenera entera en cada compilación.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm');

const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'release');
const DEV_FILES = new Set(['js/core/debug.js']);          // archivos que no van a la versión final
const BUNDLE = 'js/darkspace.js';
// Texto que no debe aparecer en la versión final (si aparece, falta un marcador #dev en algún sitio).
const FORBIDDEN = ['G.Debug', 'debugKeys', 'darkspace.dev', 'LANZAR (DESARROLLADOR)', 'Pruebas:', "pressed('F3')", "pressed('F8')", "pressed('F9')"];

function fail(msg) { console.error('ERROR: ' + msg); process.exit(1); }

// Quita los bloques #dev de un archivo. Los marcadores deben ir solos en su línea (con sangría) y no anidarse.
function stripDev(src, file) {
  const out = [];
  let inDev = 0;
  src.split(/\r?\n/).forEach((line, i) => {
    const t = line.trim();
    if (t === '// #dev') { if (inDev) fail(`${file}:${i + 1}: #dev anidado (el anterior empieza en la línea ${inDev})`); inDev = i + 1; return; }
    if (t === '// #/dev') { if (!inDev) fail(`${file}:${i + 1}: #/dev sin #dev`); inDev = 0; return; }
    if (inDev) return;
    const rel = /^(\s*)\/\/ #release (.*)$/.exec(line);
    out.push(rel ? rel[1] + rel[2] : line);
  });
  if (inDev) fail(`${file}:${inDev}: #dev sin cerrar`);
  return out.join('\n');
}

// ---------- 1-3. Leer y limpiar ----------
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const scriptTag = /^[ \t]*<script src="(js\/[^"]+)"><\/script>[ \t]*\r?\n/gm;
const files = [...html.matchAll(scriptTag)].map((m) => m[1]);
if (!files.length) fail('index.html no tiene scripts');

let bundle = '// Escape from Darkspace — versión final generada por tools/build.js. No editar: se regenera.\n';
let removed = 0;
for (const f of files) {
  if (DEV_FILES.has(f)) continue;
  const src = fs.readFileSync(path.join(ROOT, f), 'utf8');
  const clean = stripDev(src, f);
  removed += src.split(/\r?\n/).length - clean.split('\n').length;
  try { new vm.Script(clean, { filename: f }); } catch (e) { fail(`${f} no compila tras quitar los bloques #dev: ${e.message}`); }
  bundle += `\n// ---- ${f} ----\n${clean}\n;\n`;
}

// ---------- 4. Escribir release/ ----------
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'js'), { recursive: true });
fs.cpSync(path.join(ROOT, 'css'), path.join(OUT, 'css'), { recursive: true });
fs.writeFileSync(path.join(OUT, BUNDLE), bundle);
// Instalable en el móvil (pantalla completa, sin la barra del navegador).
fs.copyFileSync(path.join(ROOT, 'manifest.webmanifest'), path.join(OUT, 'manifest.webmanifest'));
fs.cpSync(path.join(ROOT, 'icons'), path.join(OUT, 'icons'), { recursive: true });

let first = true;
const outHtml = html
  .replace(/[ \t]*<!--[\s\S]*?-->[ \t]*\r?\n/g, '')                     // comentarios de desarrollo
  .replace(scriptTag, (m) => (first ? (first = false, `  <script src="${BUNDLE}"></script>\n`) : ''))
  .replace(/\n{3,}/g, '\n\n');
fs.writeFileSync(path.join(OUT, 'index.html'), outHtml);

// ---------- 5. Comprobaciones ----------
for (const s of FORBIDDEN) if (bundle.includes(s)) fail(`la versión final aún contiene "${s}" (¿falta un bloque // #dev?)`);
smokeTest(bundle);

const kb = (n) => (n / 1024).toFixed(0) + ' KB';
console.log(`release/ generada: ${files.length - DEV_FILES.size} scripts → ${BUNDLE} (${kb(Buffer.byteLength(bundle))}), ` +
  `${removed} líneas de desarrollo eliminadas.`);
console.log('Ábrela con doble clic en release/index.html o súbela tal cual (por ejemplo, a GitHub Pages).');

// Arranca el juego en Node con un DOM mínimo: menú → simulador → unos segundos de juego.
function smokeTest(code) {
  // Objeto "comodín": cualquier propiedad o llamada devuelve otro comodín (contexto 2D, gradientes...).
  const any = () => new Proxy(function () {}, {
    get: (t, k) => (k === Symbol.toPrimitive ? () => 0 : k === 'measureText' ? () => ({ width: 10 }) : any()),
    set: () => true,
    apply: () => any(),
  });
  const canvas = () => ({ width: 0, height: 0, style: {}, tabIndex: 0, getContext: () => any(),
    addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1280, height: 720 }), focus() {} });
  const frames = [];
  let now = 0;
  const store = {};
  const ctx = {
    console, Math, Date, JSON, setTimeout, clearTimeout,
    innerWidth: 1280, innerHeight: 720, devicePixelRatio: 1,
    location: { search: '?dev' },                       // aunque se pida ?dev, la versión final no debe activarlo
    localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => { store[k] = String(v); }, removeItem: (k) => { delete store[k]; } },
    performance: { now: () => now },
    requestAnimationFrame: (f) => frames.push(f),
    addEventListener() {}, removeEventListener() {},
    navigator: { maxTouchPoints: 0, userAgent: 'node' },
    document: { getElementById: () => canvas(), createElement: () => canvas(), addEventListener() {}, body: { style: {} } },
  };
  ctx.window = ctx; ctx.self = ctx;
  store['darkspace.dev'] = '1';
  vm.createContext(ctx);
  const run = (n) => { for (let i = 0; i < n; i++) { const f = frames.shift(); if (!f) fail('el bucle del juego se detuvo'); now += 1000 / 60; f(now); } };
  try {
    vm.runInContext(code, ctx, { filename: BUNDLE });
    const G = ctx.G;
    if (G.dev !== false) fail('G.dev no es false en la versión final');
    if (G.Debug) fail('G.Debug sigue existiendo en la versión final');
    run(30);                                            // menú principal
    if (G.app.startSortie('sim') === false) fail('no se pudo lanzar el simulador');
    run(60 * 5);                                        // 5 s de partida
    if (G.app.screen !== 'mission' || !G.game.player) fail('la partida no está en curso tras 5 s');
  } catch (e) {
    fail('la versión final falla al arrancar: ' + (e.stack || e));
  }
}
