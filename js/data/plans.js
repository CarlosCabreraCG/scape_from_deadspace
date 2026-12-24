// Planos y vants (diseño y reglas: docs/ai/planos.md). Claves de plano: 'ship:<id>', 'upg:<línea>', 'drone:<tipo>'.
G.data = G.data || {};

G.data.plans = {
  shipPenalty: 2,        // naves y vants: sin ningún plano cuestan ×(1 + 2) = ×3; con todos, el precio base
  upgradeDiscount: 0.4,  // mejoras: con todos los planos, −40 %; sin ellos, precio completo
  maxStock: 9,           // planos de mejora o de vant que se pueden guardar de cada tipo

  // Qué pide cada compra. Sin entrada = solo créditos y/o investigación. required = sin ellos no se puede comprar.
  ships: {
    umbral:  { need: 3 },
    colmena: { need: 3, required: true },
    bastion: { need: 3 },
    aurora:  { need: 5 },
  },
  // Por línea de mejora, una regla por nivel (1, 2, 3). Los planos gastados no vuelven.
  upgrades: {
    weapons: [{ need: 1 }, { need: 1 }, { need: 2 }],
    hull:    [{ need: 1 }, { need: 1 }, { need: 2 }],
    shield:  [{ need: 1 }, { need: 1 }, { need: 2 }],
    systems: [{ need: 1 }, { need: 1 }, { need: 2 }],
    arsenal: [{ need: 1 }, { need: 1 }, { need: 2, required: true }],
    swarm:   [{ need: 1 }, { need: 1 }, { need: 2 }],
    ray:     [{ need: 1 }, { need: 1 }, { need: 2 }],
  },

  // Aparición en los mapas. gates[n] = nivel mínimo para que salga cuando ya se tienen n planos de ese tipo.
  // El peso sube de `rare` a `common` durante los `ramp` niveles siguientes a la puerta.
  ramp: 6,
  perMap: 2, mapChance: 0.5,   // huecos por mapa de misión y probabilidad de cada uno
  wildChance: 0.015,           // probabilidad por cuadro del anillo exterior
  pool: {
    'ship:colmena':    { gates: [4, 4, 5], rare: 3, common: 4 },
    'ship:umbral':     { gates: [4], rare: 1, common: 4 },
    'ship:bastion':    { gates: [5, 5, 7], rare: 1, common: 3 },
    'ship:aurora':     { gates: [9, 9, 11, 13, 14], rare: 0.3, common: 2 },
    'upg:weapons':     { gates: [4], rare: 3, common: 4 },
    'upg:hull':        { gates: [4], rare: 3, common: 4 },
    'upg:shield':      { gates: [5], rare: 2, common: 4 },
    'upg:arsenal':     { gates: [4], rare: 2, common: 4 },
    'upg:swarm':       { gates: [4], rare: 1, common: 3 },
    'upg:ray':         { gates: [5], rare: 1, common: 3 },
    'upg:systems':     { gates: [6], rare: 1, common: 3 },
    'drone:avispa':    { gates: [4], rare: 2, common: 3 },
    'drone:guardian':  { gates: [5], rare: 1, common: 3 },
    'drone:artillero': { gates: [7, 8, 10], rare: 0.5, common: 3 },
  },
};

// Tipos de vant. Todas las naves tienen un slot de vants (y `shipSlots - 1` vacíos, para otras cosas) a partir de
// completar la misión droneUnlockMission. Se empieza con 1 vant y las mejoras son: número (hasta droneMax), daño y una
// propia de cada tipo (`spec`), ambas con droneLineMax niveles. `buy.plans`: como en las naves.
G.data.shipSlots = 3;
G.data.droneUnlockMission = 'd1';
G.data.droneMax = 6;
G.data.droneCostMult = [1, 2, 3.5, 5, 7];    // coste del 2.º … 6.º vant = upgrade × esto
G.data.droneLineMax = 3;                     // niveles de daño y de la mejora propia (coste = upgrade × upgrades.costMult)
G.data.droneDmgLine = { name: 'Daño', stat: 'dmg', step: 0.2 };   // +20 % por nivel
G.data.droneOrder = ['avispa', 'guardian', 'artillero'];
G.data.droneTypes = {
  avispa:    { name: 'Avispa', color: '#8fffe0', hp: 30, dmg: 5, rate: 3, desc: 'El vant de Farlon: equilibrado.', spec: { name: 'Cadencia', stat: 'rate', step: 0.15 },
               buy: { credits: 0, research: 0 }, upgrade: { credits: 800, research: 10 }, upgradePlans: { need: 1 } },
  guardian:  { name: 'Guardián', color: '#7fb2ff', hp: 90, dmg: 3, rate: 3, desc: 'Casco grueso: para muchos más disparos, pega poco.', spec: { name: 'Blindaje', stat: 'hp', step: 0.25 },
               buy: { credits: 3000, research: 40 }, plans: { need: 2 }, upgrade: { credits: 1000, research: 14 }, upgradePlans: { need: 1 } },
  artillero: { name: 'Artillero', color: '#ffb45e', hp: 30, dmg: 16, rate: 1.2, desc: 'Disparo pesado y lento. Solo se fabrica con sus planos.', spec: { name: 'Alcance', stat: 'range', step: 0.15 },
               buy: { credits: 5000, research: 60 }, plans: { need: 3, required: true }, upgrade: { credits: 1400, research: 20 }, upgradePlans: { need: 1 } },
};

// Mejora `line` ('dmg' | 'spec') de un tipo de vant.
G.data.droneLine = (type, line) => (line === 'dmg' ? G.data.droneDmgLine : G.data.droneTypes[type].spec);

// Ficha de un vant con sus niveles { dmg, spec }. `range` multiplica el alcance de G.data.weapons.drone.
G.data.droneStats = function (type, levels) {
  const out = Object.assign({ range: 1 }, G.data.droneTypes[type]);
  for (const line of ['dmg', 'spec']) {
    const L = G.data.droneLine(type, line);
    out[L.stat] = Math.round(out[L.stat] * (1 + L.step * ((levels && levels[line]) || 0)) * 100) / 100;
  }
  return out;
};

G.data.planName = function (key) {
  const [kind, id] = key.split(':');
  if (kind === 'ship') return 'Nave ' + G.data.ships[id].name;
  if (kind === 'drone') return 'Vant ' + G.data.droneTypes[id].name;
  return 'Mejora de ' + G.data.upgrades.lines[id].name;
};

// Precio final de una compra según los planos que se tienen (`have`).
// mode: 'penalty' (naves y vants: faltar planos encarece) | 'discount' (mejoras: tenerlos abarata).
// Devuelve { credits, research, need, used (se consumen al comprar), required, blocked }.
G.data.quote = function (base, rule, have, mode) {
  const P = G.data.plans;
  const need = rule ? rule.need : 0, used = Math.min(need, have || 0), frac = need ? used / need : 1;
  const mult = !need ? 1 : mode === 'penalty' ? 1 + P.shipPenalty * (1 - frac) : 1 - P.upgradeDiscount * frac;
  return { credits: Math.round(base.credits * mult), research: Math.round(base.research * mult), need, used,
    required: !!(rule && rule.required), blocked: !!(rule && rule.required && used < need) };
};

// Peso de un plano en el nivel dado (0 = todavía no puede salir).
G.data.planWeight = function (key, level, have) {
  const e = G.data.plans.pool[key];
  const gate = e.gates[Math.min(have || 0, e.gates.length - 1)];
  if (level < gate) return 0;
  return e.rare + (e.common - e.rare) * Math.min(1, (level - gate) / G.data.plans.ramp);
};

// Elige una clave de una lista [{ key, weight }]; null si está vacía. `r` en [0, 1).
G.data.pickPlan = function (pool, r) {
  let total = 0;
  for (const p of pool) total += p.weight;
  let x = r * total;
  for (const p of pool) { x -= p.weight; if (x < 0) return p.key; }
  return null;
};
