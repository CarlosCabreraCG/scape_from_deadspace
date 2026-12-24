// Mejoras compradas (DISENO.md 2.4): líneas por nave con 3 niveles cada una.
// Los efectos se aplican en el constructor de G.PlayerShip. El coste depende de la nave (upgradeBase en créditos,
// researchBase en puntos de investigación) y de `pay` de cada línea (0 = esa moneda no se pide):
//   solo créditos: cantidades (casco, misiles, vants) · solo investigación: software (sistemas) · ambas: el resto.
G.data = G.data || {};

G.data.upgrades = {
  maxLevel: 3,
  costMult: [1, 2, 3.5],   // coste del nivel 1, 2 y 3 = base de la nave × esto
  order: ['weapons', 'hull', 'shield', 'engines', 'arsenal', 'systems'],
  lines: {
    weapons: { name: 'Armamento', desc: '+15 % de daño en todas las armas por nivel.', dmg: 0.15, pay: { credits: 1, research: 1 } },
    hull:    { name: 'Casco',     desc: '+15 % de casco y +3 % de resistencia por nivel.', hp: 0.15, resist: 0.03, pay: { credits: 1, research: 0 } },
    shield:  { name: 'Escudo',    desc: '+20 % de escudo y +15 % de regeneración por nivel.', hp: 0.20, regen: 0.15, pay: { credits: 1, research: 1 } },
    engines: { name: 'Motores',   desc: '+7 % de velocidad máxima y +10 % de aceleración por nivel.', speed: 0.07, accel: 0.10, pay: { credits: 1, research: 1 } },
    arsenal: { name: 'Arsenal',   desc: '+2 misiles por nivel (Céfiro +3; Lanza dispara 2 y luego 3 a la vez); en el Incinerador, +1 torreta.', missiles: 2, pay: { credits: 1, research: 0 } },
    systems: { name: 'Sistemas',  desc: '−10 % de enfriamiento en las habilidades por nivel.', cooldown: 0.10, pay: { credits: 0, research: 2 } },
  },
};

// ¿La nave admite esa línea? (sin escudo no hay mejora de escudo; sin misiles no hay arsenal; los vants se mejoran aparte)
G.data.upgradeAvailable = function (shipId, line) {
  const s = G.data.ships[shipId];
  if (line === 'shield') return s.shield > 0;
  if (line === 'arsenal') return !!s.systems.missiles || !!(s.systems.turret && s.systems.turret.perArsenal);
  return true;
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
