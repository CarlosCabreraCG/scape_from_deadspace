// Prueba de las teclas reasignables (G.Keys): intercambio, reservadas, carga segura y guardado.
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = process.argv[2] || path.join(__dirname, '..');
global.window = global;
global.G = {};
for (const f of ['js/core/keys.js']) vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });
let fails = 0;
const ok = (c, m) => { if (!c) { fails++; console.log('FALLA ' + m); } };
const K = G.Keys;

ok(K.code('scan') === 'KeyF' && K.code('missile') === 'Space', 'defectos');
ok(K.set('scan', 'KeyT') && K.code('scan') === 'KeyT', 'reasignar');
ok(K.set('asil', 'KeyT') && K.code('asil') === 'KeyT' && K.code('scan') === 'KeyC', 'intercambio al duplicar');
ok(!K.set('scan', 'Escape') && !K.set('scan', 'Enter') && !K.set('scan', 'Tab'), 'reservadas rechazadas');
const saved = K.save();
K.reset(); ok(K.code('asil') === 'KeyC', 'reset');
K.load(saved); ok(K.code('asil') === 'KeyT' && K.code('scan') === 'KeyC', 'carga lo guardado');
K.load({ scan: 'Escape', up: 'KeyZ', down: 'KeyZ', foo: 'KeyA', map: 5 });
ok(K.code('scan') === 'KeyF' && K.code('up') === 'KeyZ' && K.code('down') === 'KeyS' && K.code('map') === 'KeyM', 'carga descarta basura y duplicados');
K.load(null); ok(Object.keys(K.map).length === 0, 'carga nula');
K.set('up', 'KeyW'); ok(!('up' in K.map), 'volver al defecto limpia la sobrescritura');
ok(K.label('KeyF') === 'F' && K.label('Space') === 'Espacio' && K.label('Digit3') === '3', 'etiquetas');
console.log(fails ? `${fails} fallos` : 'keys OK');
process.exit(fails ? 1 : 0);
