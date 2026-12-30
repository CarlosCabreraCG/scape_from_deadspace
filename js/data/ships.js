// Naves del jugador (DISENO.md, sección 4). Solo datos, sin lógica.
// systems: sistemas especiales de cada nave (ver G.data.abilities y G.data.weapons).
//   missiles (guiados) · swarm (en grupo): las dos comparten cargas y se disparan a la vez · ray: true (rayo)
//   hive: true (vants: reposición en la mitad de tiempo y bonus de vida y daño, línea 'hive') · turret: { base, upgrade }
//   missiles: true · turret: true · boost: { duration } · teleport: true · activeShield: true
//   ram: true (modo bala) · nova: true (explosión) · tesla: true (escudo proyectado), las tres en la tecla de especial (G.data.abilities)
//   link: true (en vez de cañones, disparo que encadena enemigos: G.data.weapons.link) · vortex: true (especial) · deflect: probabilidad de repeler
//   un disparo enemigo (deflectPerShield: extra por nivel de Escudo)
//   turret: { perArsenal: n } suma n torretas por nivel de Arsenal · missileAmmo: munición propia · outline: silueta propia
//   missiles: true | { wave, ammo, perUp, volleyUp } (wave = ráfaga en onda sin guiado; volleyUp = hasta 3 misiles guiados por disparo según Arsenal)
//   dash: ... | { charges, boost } (boost = s de boost de velocidad al usarlo) · cannon (fuera de systems): { dmg, range } multiplicadores de los cañones
//   cannonsMax (fuera de systems): cañones a los que se llega con la línea de mejora 'cannons' (+1 por nivel)
//   repairBot: true (los vants no son un sistema: toda nave tiene su slot, G.data.droneTypes) · dash: true | { charges } (mini-impulso con cargas, tecla de boost; `charges` sustituye las de abilities.dash)
G.data = G.data || {};

// Tienda (Fase 5):
//   price       : créditos para comprarla una vez desbloqueada
//   research    : puntos de investigación que también cuesta (researchBase: los del nivel 1 de sus mejoras)
//   unlock      : { mission: 'm01' } se desbloquea al completar esa misión · los planos que pida, en G.data.plans.ships
//                 (sin unlock = disponible desde el principio)
//   upgradeBase : coste del nivel 1 de cada mejora (ver G.data.upgrades.costMult)
G.data.ships = {
  vigia:     { name: 'Vigía',     hull: 100, shield: 0,   shieldRegen: 0,  resist: 0.00, maxSpeed: 280, accel: 500, turnRate: 540, cannons: 1, color: '#8fd3ff',
               systems: { dash: true }, price: 0, research: 0, upgradeBase: 100, researchBase: 4,
               desc: 'Nave de entrenamiento. Sencilla y barata de mejorar.' },
  lanza:     { name: 'Lanza',     hull: 110, shield: 30,  shieldRegen: 6,  resist: 0.05, maxSpeed: 290, accel: 520, turnRate: 540, cannons: 2, color: '#b4ff8f',
               systems: { missiles: { volleyUp: true }, dash: { charges: 6 } }, price: 1500, research: 10, unlock: { mission: 'm01' }, upgradeBase: 300, researchBase: 6,
               desc: 'Caza de línea con lanzamisiles autoguiados y mini-impulsos (uno más que la Vigía).' },
  cefiro:    { name: 'Céfiro',    hull: 85,  shield: 30,  shieldRegen: 8,  resist: 0.00, maxSpeed: 360, accel: 750, turnRate: 720, cannons: 2, color: '#ffe38f',
               systems: { dash: { charges: 6, boost: 1.2 }, swarm: { ammo: 6, perUp: 3 } }, cannon: { dmg: 1.3, range: 1.4 }, price: 2500, research: 25, unlock: { mission: 'm02' }, upgradeBase: 400, researchBase: 8,
               desc: 'La más rápida. Cada mini-impulso da un golpe de velocidad; ráfagas de misiles en grupo y cañones de mayor alcance y daño.' },
  centinela: { name: 'Centinela', hull: 200, shield: 60,  shieldRegen: 6,  resist: 0.15, maxSpeed: 260, accel: 380, turnRate: 360, cannons: 3, cannonsMax: 5, color: '#ffb08f',
               systems: { turret: true, missiles: true, swarm: true, dash: { charges: 4 } }, price: 3500, research: 45, unlock: { mission: 'm03' }, upgradeBase: 550, researchBase: 10,
               desc: 'Blindada. Tres cañones ampliables a cinco, misiles guiados y en grupo, y una torreta automática que cubre los flancos.' },
  umbral:    { name: 'Umbral',    hull: 110, shield: 40,  shieldRegen: 8,  resist: 0.05, maxSpeed: 300, accel: 560, turnRate: 600, cannons: 2, color: '#c99bff',
               systems: { ray: true, teleport: true, boost: { duration: 1.5 }, dash: { charges: 4 } }, price: 4000, research: 60, unlock: { mission: 'm03' }, upgradeBase: 600, researchBase: 12,
               desc: 'Prototipo con salto corto y un rayo instantáneo de partículas Axion.' },
  colmena:   { name: 'Colmena',   hull: 140, shield: 50,  shieldRegen: 7,  resist: 0.10, maxSpeed: 260, accel: 460, turnRate: 450, cannons: 1, color: '#8fffe0',
               systems: { turret: { base: 2, upgrade: 1 }, hive: true, repairBot: true, dash: { charges: 4 } }, price: 5500, research: 80, upgradeBase: 800, researchBase: 14,
               desc: 'Nodriza: dos torretas, vants reforzados que se reponen el doble de rápido y bot de reparación.' },
  bastion:   { name: 'Bastión',   hull: 230, shield: 80,  shieldRegen: 8,  resist: 0.25, maxSpeed: 220, accel: 360, turnRate: 360, cannons: 3, color: '#ff8fa8',
               systems: { missiles: true, swarm: true, activeShield: true, repairBot: true, dash: { charges: 3 } }, price: 7500, research: 110, unlock: { mission: 'm04' }, upgradeBase: 1000, researchBase: 16,
               desc: 'Fortaleza volante con escudo activable, misiles guiados y en grupo.' },
  aurora:    { name: 'Aurora',    hull: 180, shield: 100, shieldRegen: 12, resist: 0.15, maxSpeed: 320, accel: 620, turnRate: 600, cannons: 3, color: '#f0f4ff',
               systems: { missiles: true, teleport: true, activeShield: true, dash: { charges: 4 } },
               price: 12000, research: 180, unlock: { mission: 'm12' }, upgradeBase: 1500, researchBase: 20,
               desc: 'Regalo de Asil: tecnología humana y alienígena combinadas.' },

  // --- Segunda línea (asalto): cada una con una habilidad especial propia ---
  tesla:     { name: 'Tesla',     hull: 130, shield: 70,  shieldRegen: 8,  resist: 0.08, maxSpeed: 290, accel: 520, turnRate: 540, cannons: 1, color: '#66f0ff',
               systems: { link: true, missiles: true, tesla: true }, price: 3000, research: 35, unlock: { mission: 'm02' }, upgradeBase: 500, researchBase: 9,
               outline: [[15, -7], [3, -5], [-5, -14], [-12, -10], [-7, 0], [-12, 10], [-5, 14], [3, 5], [15, 7], [6, 0]],
               desc: 'Su disparo enlaza enemigos cercanos: el daño a uno pasa a los demás. Campo eléctrico defensivo.' },
  incinerador: { name: 'Incinerador', hull: 150, shield: 50, shieldRegen: 6, resist: 0.12, maxSpeed: 270, accel: 480, turnRate: 480, cannons: 2, color: '#ff8a3c',
               systems: { turret: { perArsenal: 1 }, nova: true }, price: 4500, research: 60, unlock: { mission: 'm03' }, upgradeBase: 650, researchBase: 12,
               outline: [[14, 0], [8, -9], [-2, -13], [-12, -12], [-9, -4], [-13, 0], [-9, 4], [-12, 12], [-2, 13], [8, 9]],
               desc: 'Torretas automáticas (hasta 4 con Arsenal) y una explosión alrededor de la nave.' },
  meteoro:   { name: 'Meteoro',   hull: 220, shield: 90,  shieldRegen: 7,  resist: 0.20, maxSpeed: 215, accel: 340, turnRate: 330, cannons: 2, color: '#d9a066',
               systems: { missiles: true, ram: true }, missileAmmo: 14, price: 6500, research: 90, unlock: { mission: 'm04' }, upgradeBase: 850, researchBase: 15,
               outline: [[18, 0], [11, -10], [-3, -15], [-13, -9], [-13, 9], [-3, 15], [11, 10]],
               desc: 'Pesada y lenta, con muchos misiles. Su modo bala lo arrasa todo, asteroides incluidos.' },
  vortice:   { name: 'Vórtice',   hull: 120, shield: 80,  shieldRegen: 10, resist: 0.08, maxSpeed: 370, accel: 760, turnRate: 720, cannons: 3, color: '#b58cff',
               systems: { vortex: true }, deflect: 0.25, deflectPerShield: 0.05, price: 10000, research: 150, unlock: { mission: 'm12' }, upgradeBase: 1300, researchBase: 18,
               outline: [[19, 0], [2, -4], [-10, -17], [-6, -5], [-13, -3], [-13, 3], [-6, 5], [-10, 17], [2, 4]],
               desc: 'Regalo de Asil: veloz, repele disparos y lanza un pozo de gravedad.' },
};

// Nombres legibles de los sistemas (HUD / tienda).
G.data.systemNames = {
  missiles: 'Misil guiado', swarm: 'Misiles en grupo', ray: 'Rayo', hive: 'Enjambre', turret: 'Torreta', boost: 'Boost', teleport: 'Teletransporte',
  activeShield: 'Escudo activo', repairBot: 'Bot de reparación', dash: 'Impulso',
  ram: 'Modo bala', nova: 'Explosión', tesla: 'Escudo eléctrico', link: 'Disparo de enlace', vortex: 'Vórtice',
};

G.data.shipOrder = ['vigia', 'lanza', 'cefiro', 'centinela', 'umbral', 'colmena', 'bastion', 'aurora', 'tesla', 'incinerador', 'meteoro', 'vortice'];

// Parámetros comunes a todas las naves.
G.data.shipCommon = {
  radius: 14,             // tamaño visual
  hitRadius: 10,          // caja de colisión (algo menor que el dibujo, más justo para el jugador)
  idleBrake: 0.3,         // frenado sin teclas = 30 % de la aceleración
  shieldDelay: 3,         // s sin recibir daño antes de regenerar escudo
  contactInvuln: 0.15,    // invulnerabilidad tras un golpe por contacto
};
