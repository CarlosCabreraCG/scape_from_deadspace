// Naves del jugador (DISENO.md, sección 4). Solo datos, sin lógica.
// systems: sistemas especiales de cada nave (ver G.data.abilities y G.data.weapons).
//   missiles: true · turret: true · boost: { duration } · teleport: true · activeShield: true
//   missiles: true | { wave, ammo, perUp, volleyUp } (wave = ráfaga en onda sin guiado; volleyUp = hasta 3 misiles guiados por disparo según Sistemas)
//   dash: ... | { charges, boost } (boost = s de boost de velocidad al usarlo)
//   cannon (fuera de systems): { dmg, range } multiplicadores de los cañones
//   repairBot: true · drones: { max, deployTime } · dash: true | { charges } (mini-impulso con cargas, tecla de boost; `charges` sustituye las de abilities.dash)
G.data = G.data || {};

// Tienda (Fase 5):
//   price       : créditos para comprarla una vez desbloqueada
//   unlock      : { mission: 'm01' } se desbloquea al completar esa misión · { fragments: 3 } con fragmentos de plano
//                 (sin unlock = disponible desde el principio)
//   upgradeBase : coste del nivel 1 de cada mejora (ver G.data.upgrades.costMult)
G.data.ships = {
  vigia:     { name: 'Vigía',     hull: 100, shield: 0,   shieldRegen: 0,  resist: 0.00, maxSpeed: 280, accel: 500, turnRate: 540, cannons: 1, color: '#8fd3ff',
               systems: { dash: true }, price: 0, upgradeBase: 100,
               desc: 'Nave de entrenamiento. Sencilla y barata de mejorar.' },
  lanza:     { name: 'Lanza',     hull: 110, shield: 30,  shieldRegen: 6,  resist: 0.05, maxSpeed: 290, accel: 520, turnRate: 540, cannons: 2, color: '#b4ff8f',
               systems: { missiles: { volleyUp: true }, dash: { charges: 6 } }, price: 1500, unlock: { mission: 'm01' }, upgradeBase: 300,
               desc: 'Caza de línea con lanzamisiles autoguiados y mini-impulsos (uno más que la Vigía).' },
  cefiro:    { name: 'Céfiro',    hull: 85,  shield: 30,  shieldRegen: 8,  resist: 0.00, maxSpeed: 360, accel: 750, turnRate: 720, cannons: 2, color: '#ffe38f',
               systems: { dash: { charges: 6, boost: 1.2 }, missiles: { wave: true, ammo: 6, perUp: 3 } }, cannon: { dmg: 1.3, range: 1.4 },
               price: 2500, unlock: { mission: 'm02' }, upgradeBase: 400,
               desc: 'La más rápida. Cada mini-impulso da un golpe de velocidad; ráfagas de misiles pequeños en onda y cañones de mayor alcance y daño.' },
  centinela: { name: 'Centinela', hull: 170, shield: 60,  shieldRegen: 6,  resist: 0.15, maxSpeed: 230, accel: 380, turnRate: 360, cannons: 2, color: '#ffb08f',
               systems: { turret: true, missiles: true, dash: { charges: 4 } }, price: 3500, unlock: { mission: 'm03' }, upgradeBase: 550,
               desc: 'Blindada y lenta. Dos cañones, misiles y una torreta automática que cubre los flancos.' },
  umbral:    { name: 'Umbral',    hull: 110, shield: 40,  shieldRegen: 8,  resist: 0.05, maxSpeed: 300, accel: 560, turnRate: 600, cannons: 2, color: '#c99bff',
               systems: { teleport: true, boost: { duration: 1.5 }, dash: { charges: 4 } }, price: 4000, unlock: { mission: 'm03' }, upgradeBase: 600,
               desc: 'Prototipo con salto corto basado en las partículas Axion.' },
  colmena:   { name: 'Colmena',   hull: 140, shield: 50,  shieldRegen: 7,  resist: 0.10, maxSpeed: 260, accel: 460, turnRate: 450, cannons: 1, color: '#8fffe0',
               systems: { drones: { max: 4, deployTime: 6 }, repairBot: true, dash: { charges: 4 } }, price: 5500, unlock: { fragments: 3 }, upgradeBase: 800,
               desc: 'Nodriza ligera: cuatro vants y un bot de reparación.' },
  bastion:   { name: 'Bastión',   hull: 230, shield: 80,  shieldRegen: 8,  resist: 0.25, maxSpeed: 220, accel: 360, turnRate: 360, cannons: 3, color: '#ff8fa8',
               systems: { missiles: true, activeShield: true, repairBot: true, dash: { charges: 3 } }, price: 7500, unlock: { fragments: 3 }, upgradeBase: 1000,
               desc: 'Fortaleza volante con escudo activable y misiles.' },
  aurora:    { name: 'Aurora',    hull: 180, shield: 100, shieldRegen: 12, resist: 0.15, maxSpeed: 320, accel: 620, turnRate: 600, cannons: 3, color: '#f0f4ff',
               systems: { missiles: true, teleport: true, drones: { max: 3, deployTime: 6 }, activeShield: true, dash: { charges: 4 } },
               price: 12000, unlock: { mission: 'm12' }, upgradeBase: 1500,
               desc: 'Regalo de Asil: tecnología humana y alienígena combinadas.' },
};

// Nombres legibles de los sistemas (HUD / tienda).
G.data.systemNames = {
  missiles: 'Misiles', turret: 'Torreta', boost: 'Boost', teleport: 'Teletransporte',
  activeShield: 'Escudo activo', repairBot: 'Bot de reparación', drones: 'Vants', dash: 'Impulso',
};

G.data.shipOrder = ['vigia', 'lanza', 'cefiro', 'centinela', 'umbral', 'colmena', 'bastion', 'aurora'];

// Parámetros comunes a todas las naves.
G.data.shipCommon = {
  radius: 14,             // tamaño visual
  hitRadius: 10,          // caja de colisión (algo menor que el dibujo, más justo para el jugador)
  idleBrake: 0.3,         // frenado sin teclas = 30 % de la aceleración
  shieldDelay: 3,         // s sin recibir daño antes de regenerar escudo
  contactInvuln: 0.15,    // invulnerabilidad tras un golpe por contacto
};
