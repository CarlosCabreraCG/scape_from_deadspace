// SOLO DESARROLLO. Ejecuta el bot sin navegador (mucho más rápido que el tiempo real) y resume los resultados.
//   node dev/run_bot.js [partidas por caso = 10]     → imprime el resumen y lo guarda en docs/pruebas_bot_m03_datos.md
//   node dev/run_bot.js --html                        → genera dev/bot.html para ver al bot en el navegador
const fs = require('fs'), path = require('path'), vm = require('vm'), os = require('os');
const { execFile } = require('child_process');
const root = path.join(__dirname, '..');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

function makeHtml() {
  const page = html
    .replace(/(src|href)="(js|css)\//g, '$1="../$2/')
    .replace('<script src="../js/main.js"></script>',
      '<script>G.Save.browserStorage = () => null; // no toca la partida guardada</script>\n  <script src="../js/main.js"></script>\n  <script src="bot.js"></script>\n  <script src="bot_page.js"></script>');
  fs.writeFileSync(path.join(__dirname, 'bot.html'), page);
  console.log('dev/bot.html generado');
}

// Una partida: imprime su registro en JSON.
function one(mode, ship, seed, mission) {
  let a = seed * 2654435761 >>> 0;   // azar con semilla: cada partida se puede repetir
  Math.random = () => { a = a + 0x6D2B79F5 >>> 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t ^= t + Math.imul(t ^ t >>> 7, 61 | t); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  global.window = global;
  const files = [...html.matchAll(/src="(js\/[^"]+)"/g)].map((m) => m[1]).filter((f) => !/main\.js|input\.js|loop\.js|debug\.js|starfield\.js|hud\.js|minimap\.js/.test(f));
  for (const f of files.concat('dev/bot.js')) vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });
  console.warn = () => {};
  const bot = new G.Bot(mode), cam = new G.Camera(); cam.resize(1600, 900);
  const app = new G.App(bot.input, cam, G.Save.memoryStorage());
  bot.start(app, ship, mission);
  while (!bot.log.result) bot.tick(app, 1 / 60, (dt) => app.update(dt));
  process.stdout.write(JSON.stringify(bot.log));
}

const run = (args) => new Promise((res, rej) => execFile(process.execPath, [__filename, '--one', ...args], { maxBuffer: 1 << 26 },
  (err, out) => (err ? rej(err) : res(JSON.parse(out)))));

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const pct = (x) => `${Math.round(x * 100)} %`;
const avg = (l) => l.reduce((s, x) => s + x, 0) / l.length;
const range = (l, f) => (l.length ? `${f(avg(l))} (${f(Math.min(...l))}–${f(Math.max(...l))})` : '—');

function report(all, n) {
  const out = ['# Datos del bot en la misión 3 (generado por `node dev/run_bot.js`)', '',
    `${n} partidas por caso, dificultad normal, sin mejoras compradas. Entre paréntesis: mínimo y máximo.`, ''];
  const r = all.find((x) => x.mode === 'ruta');
  out.push('## Modo ruta: tiempos y diálogos (nave ' + r.ship + ')', '', '| Momento | Fase | Diálogo pendiente al entrar |', '|---|---|---|');
  for (const e of r.events) out.push(`| ${mmss(e.t)} | ${e.text} | ${e.pending > 0.5 ? e.pending.toFixed(0) + ' s' : '—'} |`);
  out.push('', '| Diálogo | Se pide | Empieza | Termina |', '|---|---|---|---|');
  for (const d of r.dialogues) out.push(`| ${d.id} | ${mmss(d.queued)} | ${d.start === null ? 'no sonó' : mmss(d.start)} | ${d.end === null ? 'sin terminar' : mmss(d.end)} |`);
  out.push('', `Resultado: ${r.result.result} en ${mmss(r.result.t)}.`, '');
  for (const mode of ['activo', 'pasivo']) for (const ship of [...new Set(all.map((x) => x.ship))]) {
    const l = all.filter((x) => x.mode === mode && x.ship === ship);
    if (!l.length) continue;
    const won = l.filter((x) => x.result.result === 'ganada'), lost = l.filter((x) => x.result.result !== 'ganada');
    out.push(`## Modo ${mode}, nave ${ship}`, '',
      `- El Obregon sobrevive y se gana en **${won.length} de ${l.length}** partidas.`,
      `- Casco del Obregon al final (partidas ganadas): ${range(won.map((x) => x.result.hp), pct)}.`,
      `- Casco mínimo durante la partida: ${range(l.map((x) => x.minHp), pct)}.`,
      `- Duración de las ganadas: ${range(won.map((x) => x.result.t), mmss)}.`);
    for (const x of lost) out.push(`- Partida perdida: ${x.result.result}, ${x.result.wave ? `tramo ${x.result.wave.leg}, oleada ${x.result.wave.n}` : 'sin oleadas'} (${x.result.phase}), a los ${mmss(x.result.t)}.`);
    const st = l.flatMap((x) => x.stuck || []);
    if (st.length) out.push(`- **Sin disparar no puede avanzar**: ${st.length} paradas quedaron bloqueadas por hostiles rezagados (el bot los retiró a los 30 s: ${st.map((q) => `T${q.leg}×${q.n}`).join(', ')}).`);
    for (let leg = 1; leg <= 4; leg++) {
      const v = l.flatMap((x) => x.legs.filter((q) => q.leg === leg)), w = l.map((x) => x.waves.filter((q) => q.leg === leg).length).filter(Boolean);
      if (v.length) out.push(`- Tramo ${leg}: llega con ${range(v.map((q) => q.hpArrive), pct)}; oleadas lanzadas ${range(w, (z) => z.toFixed(0))}; llegan ${v.length} de ${l.length}.`);
    }
    for (const id of ['giovanni', 'liza']) {
      const f = l.map((x) => x.fallen[id]).filter(Boolean);
      out.push(`- ${id}: cae en ${f.length} de ${l.length}${f.length ? ' (' + f.map((q) => `T${q.leg}·O${q.n}`).join(', ') + ')' : ''}.`);
    }
    out.push('');
  }
  return out.join('\n');
}

// Rastro Axion II con la Céfiro: ¿sobrevive el Obregon con el bot pasivo y con el activo (1 vant)?
function reportM05(all, n) {
  const out = ['# Bot en Rastro Axion II (generado por `node dev/run_bot.js m05`)', '',
    `Céfiro sin mejoras, bot inmortal, ${n} partidas por modo. Pasivo: ni armas ni vants. Activo: cañones, misiles y 1 vant.`, ''];
  for (const mode of ['pasivo', 'activo']) {
    const l = all.filter((x) => x.mode === mode);
    const ok = l.filter((x) => x.capsule), lost = l.filter((x) => !x.capsule);
    out.push(`## Modo ${mode} (vants: ${l[0].vants})`, '',
      `- El Obregon sobrevive a la escolta y la recogida en **${ok.length} de ${l.length}**.`,
      `- Llega a la cápsula en ${l.filter((x) => x.arrive).length} de ${l.length}; casco al llegar: ${range(l.filter((x) => x.arrive).map((x) => x.arrive.hp), pct)}.`,
      `- Casco al retirarse (si sobrevive): ${range(ok.map((x) => x.capsule.hp), pct)}.`);
    const where = {};
    for (const x of lost) { const k = x.arrive ? 'en la recogida' : 'en la escolta'; (where[k] = where[k] || []).push(x.result.t); }
    for (const k of Object.keys(where)) out.push(`- Perdido ${k}: ${where[k].length} (a los ${range(where[k], mmss)}).`);
    if (mode === 'activo') out.push(`- Misión completa ganada: **${l.filter((x) => x.result.result === 'ganada').length} de ${l.length}** (resultados: ${l.map((x) => x.result.result).join(', ')}).`);
    out.push('');
  }
  return out.join('\n');
}

async function mainM05() {
  const n = +process.argv[3] || 10, jobs = [];
  for (const mode of ['pasivo', 'activo']) for (let s = 1; s <= n; s++) jobs.push([mode, 'cefiro', s, 'm05']);
  const results = [];
  let next = 0;
  await Promise.all(Array.from({ length: Math.max(1, os.cpus().length - 2) }, async () => {
    while (next < jobs.length) {
      const i = next++;
      results[i] = await run(jobs[i].map(String));
    }
  }));
  const text = reportM05(results, n);
  fs.writeFileSync(path.join(root, 'docs', 'pruebas_bot_m05_datos.md'), text + '\n');
  console.log(text);
}

async function main() {
  const n = +process.argv[2] || 10;
  const jobs = [['ruta', 'vigia', 1]];
  for (const mode of ['activo', 'pasivo']) for (const ship of ['vigia', 'lanza']) for (let s = 1; s <= n; s++) jobs.push([mode, ship, s]);
  const results = new Array(jobs.length);
  let next = 0, done = 0;
  await Promise.all(Array.from({ length: Math.max(1, os.cpus().length - 2) }, async () => {
    while (next < jobs.length) {
      const i = next++;
      results[i] = await run(jobs[i].map(String));
      console.error(`${++done}/${jobs.length} ${jobs[i].join(' ')}: ${results[i].result.result}`);
    }
  }));
  const text = report(results, n);
  fs.writeFileSync(path.join(root, 'docs', 'pruebas_bot_m03_datos.md'), text + '\n');
  console.log(text);
}

if (process.argv[2] === '--one') one(process.argv[3], process.argv[4], +process.argv[5], process.argv[6]);
else if (process.argv[2] === '--html') makeHtml();
else (process.argv[2] === 'm05' ? mainM05() : main()).catch((e) => { console.error(e); process.exit(1); });
