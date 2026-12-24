// Prueba sin navegador de planos, balizas de investigación y vants (docs/ai/planos.md).
const fs = require('fs'), path = require('path'), vm = require('vm');
const root = process.argv[2] || path.join(__dirname, '..');
global.window = global;
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const files = [...html.matchAll(/src="(js\/[^"]+)"/g)].map((m) => m[1])
  .filter((f) => !/main\.js|input\.js|loop\.js|debug\.js|starfield\.js|hud\.js|minimap\.js/.test(f));
for (const f of files) vm.runInThisContext(fs.readFileSync(path.join(root, f), 'utf8'), { filename: f });

let ok = true;
const check = (name, cond, info) => { console.log((cond ? 'OK   ' : 'FALLA') + ' ' + name + (info ? '  ' + info : '')); ok = ok && cond; };
const rich = () => { const pr = new G.Progress(G.Save.memoryStorage()); pr.data.credits = 1e6; pr.data.research = 1e4; return pr; };

console.log('--- Naves ---');
let pr = rich(); pr.data.completed.push('m03', 'm04');
const U = G.data.ships.umbral;
check('Sin planos, la nave con planos opcionales cuesta el triple', pr.shipCost('umbral').credits === U.price * 3 && pr.shipState('umbral') === 'buyable');
pr.data.plans['ship:umbral'] = 3;
check('Con todos los planos, precio base', pr.shipCost('umbral').credits === U.price && pr.shipCost('umbral').research === U.research);
check('Comprar consume los planos', pr.buyShip('umbral') && pr.plans('ship:umbral') === 0);
check('La Colmena exige sus planos', pr.shipState('colmena') === 'locked' && !pr.buyShip('colmena'), pr.shipLock('colmena'));
pr.data.plans['ship:colmena'] = 3;
check('…y con ellos se puede fabricar', pr.buyShip('colmena'));

console.log('--- Mejoras ---');
pr = rich(); pr.data.ships.push('lanza');
const full = pr.upgradeCost('lanza', 'hull').credits;
pr.data.plans['upg:hull'] = 1;
check('Un plano de casco abarata la mejora un 40 %', pr.upgradeCost('lanza', 'hull').credits === Math.round(full * 0.6));
check('Se consume al comprar', pr.buyUpgrade('lanza', 'hull') && pr.plans('upg:hull') === 0);
pr.buyUpgrade('lanza', 'arsenal'); pr.buyUpgrade('lanza', 'arsenal');
check('El tercer nivel de misiles exige planos', pr.upgradesOf('lanza').arsenal === 2 && !pr.canUpgrade('lanza', 'arsenal'));
pr.data.plans['upg:arsenal'] = 2;
check('…y con 2 planos se compra', pr.buyUpgrade('lanza', 'arsenal'));

console.log('--- Vants ---');
pr = rich();
check('Sin completar D1 no hay vants', pr.droneLoadout() === null && !pr.buyDrone('guardian'));
pr.data.completed.push('d1');
check('Tras D1 hay un vant Avispa', pr.droneLoadout().type === 'avispa' && pr.droneLoadout().count === 1);
check('El daño y la mejora propia suben 3 niveles', [1, 2, 3].every(() => pr.upgradeDroneLine('avispa', 'dmg') && pr.upgradeDroneLine('avispa', 'spec')) &&
  pr.droneLineQuote('avispa', 'dmg') === null && G.data.droneStats('avispa', pr.droneLoadout()).dmg === 8);
for (let i = 0; i < 9; i++) pr.upgradeDrone('avispa');
check('El número llega hasta 6', pr.droneCount('avispa') === 6 && pr.droneUpgradeQuote('avispa') === null);
check('El Artillero exige planos', !pr.buyDrone('artillero'));
pr.data.plans['drone:artillero'] = 3;
check('…con ellos se fabrica, empieza en 1 y sin planos se puede ampliar', pr.buyDrone('artillero') && pr.droneCount('artillero') === 1 && pr.upgradeDrone('artillero'));
pr.equipDrone('artillero');
const s = new G.PlayerShip('colmena', 0, 0, null, pr.droneLoadout());
check('La nave vuela con el tipo equipado', s.drones.count === 2 && s.drones.kind.name === 'Artillero');
check('Cualquier nave usa el slot de vants', !!new G.PlayerShip('vigia', 0, 0, null, pr.droneLoadout()).drones);

console.log('--- Apariciones ---');
pr = rich();
check('Antes del nivel 4 no salen planos', pr.planPool(3).length === 0);
const w = (level, key) => (pr.planPool(level).find((p) => p.key === key) || { weight: 0 }).weight;
check('Los planos de la Aurora salen tarde y cada vez más', w(8, 'ship:aurora') === 0 && w(9, 'ship:aurora') > 0 && w(15, 'ship:aurora') > w(9, 'ship:aurora'));
pr.data.plans['ship:aurora'] = 3;
check('…y sus últimas piezas solo a partir de más nivel', w(12, 'ship:aurora') === 0 && w(13, 'ship:aurora') > 0);
pr.bankSortie({ plans: { 'upg:hull': 2 }, inventory: { planoBastion: 1 } });
check('Lo recogido en una salida queda guardado', pr.plans('upg:hull') === 2 && pr.plans('ship:bastion') === 1);

console.log('--- Guardado antiguo ---');
const old = G.Save.memoryStorage();
old.setItem(G.Save.KEY, JSON.stringify({ ships: ['vigia', 'colmena'], fragments: { colmena: 3, bastion: 2 } }));
pr = new G.Progress(old);
check('Conserva los fragmentos como planos y sus 4 vants', pr.plans('ship:bastion') === 2 && pr.droneCount('avispa') === 4);

console.log(ok ? '\nTODO OK' : '\nHAY FALLOS');
process.exit(ok ? 0 : 1);
