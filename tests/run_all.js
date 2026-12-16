// Ejecuta todas las pruebas de lógica (sin navegador): node tests/run_all.js
// Cada archivo *.test.js carga los scripts del juego listados en index.html (salvo los de dibujo/entrada)
// y simula partidas con una entrada falsa.
const { spawnSync } = require('child_process');
const fs = require('fs'), path = require('path');

const dir = __dirname;
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.test.js')).sort();
let failed = 0;
for (const f of files) {
  const r = spawnSync(process.execPath, [path.join(dir, f)], { encoding: 'utf8' });
  const out = r.stdout + r.stderr;
  const fails = out.split('\n').filter((l) => l.startsWith('FALLA'));
  console.log(`${r.status === 0 ? 'OK   ' : 'FALLA'} ${f}${fails.length ? '\n  ' + fails.join('\n  ') : ''}`);
  if (r.status !== 0) { failed++; if (!fails.length) console.log(out); }
}
console.log(failed ? `\n${failed} archivo(s) con fallos` : '\nTodas las pruebas pasan');
process.exit(failed ? 1 : 0);
