// Mejoras compradas (DISENO.md 2.4): 4 líneas por nave con 3 niveles cada una.
// Los efectos se aplican en el constructor de G.PlayerShip; el coste depende de la nave (upgradeBase).
G.data = G.data || {};

G.data.upgrades = {
  maxLevel: 3,
  costMult: [1, 2, 3.5],   // coste del nivel 1, 2 y 3 = upgradeBase de la nave × esto
  order: ['weapons', 'hull', 'engines', 'systems'],
  lines: {
    weapons: { name: 'Armamento', desc: '+15 % de daño en todas las armas por nivel.', dmg: 0.15 },
    hull:    { name: 'Casco',     desc: '+15 % de casco y +3 % de resistencia por nivel.', hp: 0.15, resist: 0.03 },
    engines: { name: 'Motores',   desc: '+7 % de velocidad máxima y +10 % de aceleración por nivel.', speed: 0.07, accel: 0.10 },
    systems: { name: 'Sistemas',  desc: '−10 % de enfriamiento en las habilidades y, por nivel, +1 vant o +2 misiles si la nave los tiene (Céfiro +3; Lanza dispara 2 y luego 3 misiles a la vez).',
               cooldown: 0.10, drones: 1, missiles: 2 },
  },
};

// Coste de comprar el nivel `level` (1..3) de una línea en la nave `shipId`.
G.data.upgradeCost = function (shipId, level) {
  return Math.round(G.data.ships[shipId].upgradeBase * G.data.upgrades.costMult[level - 1]);
};
