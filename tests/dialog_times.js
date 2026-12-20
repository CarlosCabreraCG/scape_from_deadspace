// Herramienta (no es una prueba): duración de cada línea de diálogo de una misión.
//   node tests/dialog_times.js [idMisión=m01]          -> imprime la tabla
//   node tests/dialog_times.js m01 --write             -> la guarda en docs.md (sección "tiempos_de_dialogos")
// Una línea dura: texto/velocidad (escribirse) + tiempo en pantalla. Para fijar el tiempo en pantalla de UNA línea,
// pon un tercer elemento en el diálogo:  ['ofelia', 'Texto', 3.5]   (segundos en pantalla tras escribirse).
// Los valores generales están en G.data.dialogueTiming (js/mission/dialogue.js).
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = path.join(__dirname, '..');
global.window = global;
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [...html.matchAll(/src="(js\/[^"]+)"/g)].map((m) => m[1])
  .filter((f) => !/main\.js|input\.js|loop\.js|debug\.js|starfield\.js|hud\.js|minimap\.js/.test(f));
for (const f of files) vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });

const id = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'm01';
const def = G.data.missionDefs[id];
if (!def) { console.error('Misión desconocida: ' + id); process.exit(1); }
const T = G.data.dialogueTiming;
let out = `Misión ${id}. Velocidad de escritura ${T.speed} car/s; en pantalla ${T.holdBase} s + ${T.holdPerChar} s por carácter (salvo tiempo fijado en la línea).\n`;
for (const [name, lines] of Object.entries(def.dialogues || {})) {
  let total = 0;
  out += `\n${name}\n`;
  lines.forEach((l, i) => {
    const d = G.Dialogue.duration(l[1], l[2]);
    total += d;
    out += `  ${String(i + 1).padStart(2)}. ${d.toFixed(1).padStart(5)} s  ${l[2] !== undefined ? '[fijo] ' : ''}${l[0]}: ${l[1].slice(0, 60)}${l[1].length > 60 ? '…' : ''}\n`;
  });
  out += `      total ${total.toFixed(1)} s\n`;
}
console.log(out);
if (process.argv.includes('--write')) {
  const p = path.join(root, 'docs.md');
  let s = fs.readFileSync(p, 'utf8');
  const A = '<!-- tiempos_de_dialogos -->', B = '<!-- /tiempos_de_dialogos -->';
  const block = `${A}\n## tiempos_de_dialogos\n\n\`\`\`\n${out}\`\`\`\n${B}`;
  if (s.includes(A)) s = s.replace(new RegExp(A + '[\\s\\S]*' + B), () => block);
  else s += '\n\n---\n\n' + block + '\n';
  fs.writeFileSync(p, s);
  console.log('docs.md actualizado');
}
