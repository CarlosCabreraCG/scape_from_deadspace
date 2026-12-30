// Mejoras compradas (DISENO.md 2.4): líneas por nave con 3 niveles cada una.
// Los efectos se aplican en el constructor de G.PlayerShip. El coste depende de la nave (upgradeBase en créditos,
// researchBase en puntos de investigación) y de `pay` de cada línea (0 = esa moneda no se pide):
//   solo créditos: cantidades (casco, misiles, vants) · solo investigación: software (sistemas) · ambas: el resto.
G.data = G.data || {};

G.data.upgrades = {
  maxLevel: 3,
  costMult: [1, 2, 3.5, 5],   // coste del nivel 1, 2, 3 (y 4, en las líneas con `max`) = base de la nave × esto
  order: ['weapons', 'cannons', 'hull', 'shield', 'engines', 'arsenal', 'swarm', 'ray', 'turrets', 'hive', 'systems'],
  lines: {
    weapons: { name: 'Armamento', desc: '+15 % de daño en todas las armas por nivel.', dmg: 0.15, pay: { credits: 1, research: 1 } },
    cannons: { name: 'Cañones',   desc: '+1 cañón por nivel.', max: 2, pay: { credits: 1, research: 1 } },
    hull:    { name: 'Casco',     desc: '+15 % de casco y +3 % de resistencia por nivel.', hp: 0.15, resist: 0.03, pay: { credits: 1, research: 0 } },
    shield:  { name: 'Escudo',    desc: '+20 % de escudo y +15 % de regeneración por nivel.', hp: 0.20, regen: 0.15, pay: { credits: 1, research: 1 } },
    engines: { name: 'Motores',   desc: '+7 % de velocidad máxima y +10 % de aceleración por nivel.', speed: 0.07, accel: 0.10, pay: { credits: 1, research: 1 } },
    arsenal: { name: 'Arsenal',   desc: '+2 cargas y +25 % de daño de área por nivel (Lanza dispara 2 y luego 3 a la vez).', missiles: 2, aoe: 0.25, pay: { credits: 1, research: 0 } },
    swarm:   { name: 'Misil en grupo', desc: '+1 misil por ráfaga y +25 % de daño de área por nivel (Céfiro, además +3 cargas).', count: 1, aoe: 0.25, pay: { credits: 1, research: 0 } },
    ray:     { name: 'Rayo',      desc: '+25 % de daño del rayo por nivel.', dmg: 0.25, pay: { credits: 1, research: 1 } },
    turrets: { name: 'Torretas',  desc: '+1 torreta por nivel (hasta 6).', max: 4, pay: { credits: 1, research: 0 } },
    hive:    { name: 'Enjambre',  desc: '+20 % de vida y daño de los vants por nivel (de +20 % a +100 %).', max: 4, base: 0.2, step: 0.2, pay: { credits: 1, research: 1 } },
    systems: { name: 'Sistemas',  desc: '−10 % de enfriamiento en las habilidades por nivel.', cooldown: 0.10, pay: { credits: 0, research: 2 } },
  },
};

// ¿La nave admite esa línea? Cada tipo de arma tiene la suya (los vants se mejoran aparte).
G.data.upgradeAvailable = function (shipId, line) {
  const s = G.data.ships[shipId], sys = s.systems;
  if (line === 'shield') return s.shield > 0;
  if (line === 'cannons') return (s.cannonsMax || 0) > s.cannons;
  if (line === 'arsenal') return !!sys.missiles || !!(sys.turret && sys.turret.perArsenal);
  if (line === 'swarm') return !!sys.swarm;
  if (line === 'ray') return !!sys.ray;
  if (line === 'turrets') return !!(sys.turret && sys.turret.upgrade);
  if (line === 'hive') return !!sys.hive;
  return true;
};

G.data.upgradeMax = (line) => G.data.upgrades.lines[line].max || G.data.upgrades.maxLevel;

// Nombre y descripción de una línea en una nave concreta (Arsenal son misiles guiados o, en el Incinerador, torretas).
G.data.upgradeText = function (shipId, line) {
  const L = G.data.upgrades.lines[line];
  if (line !== 'arsenal') return L;
  const t = G.data.ships[shipId].systems.turret;
  return t && t.perArsenal ? { name: 'Torretas', desc: '+1 torreta por nivel.' } : { name: 'Misil guiado', desc: L.desc };
};

// Coste { credits, research } de comprar el nivel `level` (1..3) de una línea en la nave `shipId`.
G.data.upgradeCost = function (shipId, line, level) {
  const s = G.data.ships[shipId], P = G.data.upgrades.lines[line].pay, m = G.data.upgrades.costMult[level - 1];
  return { credits: Math.round(s.upgradeBase * m * P.credits), research: Math.round(s.researchBase * m * P.research) };
};

// "1500 cr + 10 PI"
G.data.costText = function (c) {
  return [c.credits ? `${c.credits} cr` : '', c.research ? `${c.research} PI` : ''].filter(Boolean).join(' + ') || 'gratis';
};
