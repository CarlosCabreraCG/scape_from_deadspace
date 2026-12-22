// Vants equipables (tienda en MEJORAS > Mejoras de vants; cada nave guarda el suyo en NAVES). Solo datos.
// Efectos (× potencia = 1 + power * nivel de Potencia, cada vant vivo cuenta):
//   escudo      : pasivo +shieldPct de escudo máximo por vant · activo (R): kamikaze con explosión en área
//   combate     : pasivo +dmg de daño y +speed de velocidad por vant vivo · activo (R): se despliegan y disparan
//   resistencia : pasivo +hullPct de casco máximo y `regen` HP/s por vant · activo (R): si el casco < `healBelow`, un vant se sacrifica y cura
// Los vants destruidos o gastados tardan `respawn` s en reaparecer (uno a la vez).
G.data = G.data || {};
G.data.vants = {
  unlockMission: 'd1',          // se habilitan al completar BISMO
  maxLevel: 3,
  costMult: [0.6, 1.2, 2],      // coste del nivel 1, 2 y 3 de cada línea = price × esto
  power: 0.2,                   // +20 % a los efectos por nivel de Potencia
  lines: {
    count: { name: 'Cantidad', desc: '+1 vant por nivel.' },
    power: { name: 'Potencia', desc: '+20 % de daño, escudo, vida o curación por nivel.' },
  },
  order: ['escudo', 'combate', 'resistencia'],
  types: {
    escudo: { name: 'Vants escudo', color: '#6fe6ff', price: 1500, count: 3, respawn: 20,
      desc: 'Inactivos orbitan y aumentan el escudo. Con R se lanzan como kamikazes y explotan en área.',
      shieldPct: 0.08, boomDmg: 60, boomRadius: 120 },
    combate: { name: 'Vants de combate', color: '#8fffe0', price: 1800, count: 3, respawn: 12,
      desc: 'Inactivos aumentan el daño y la velocidad. Con R se despliegan y disparan a los enemigos.',
      dmg: 0.04, speed: 0.02 },
    resistencia: { name: 'Vants de resistencia', color: '#ffb08f', price: 1800, count: 2, respawn: 30,
      desc: 'Dan más casco y regeneración. Con R se sacrifican para curarte si tu casco baja del 50 %.',
      hullPct: 0.07, regen: 0.5, healBelow: 0.5, heal: 0.25 },
  },
};
