// Armas (DISENO.md, sección 2.3).
G.data = G.data || {};

G.data.weapons = {
  laserCannon: {
    name: 'Cañón láser',
    dmg: 10,          // por proyectil y cañón
    rate: 6,          // disparos/s
    projSpeed: 900,
    range: 1000,
    radius: 3,
    length: 16,       // longitud visual del rayo
    color: '#7fe9ff',
  },

  // Misil autoguiado: daño directo + daño de área a los demás enemigos del radio.
  missile: {
    name: 'Misil',
    dmg: 45, aoeDmg: 40, aoeR: 70,
    interval: 0.75,     // s entre misiles (Lanza)
    speed: 500, maxSpeed: 700, accel: 400,
    turnRate: 240,      // grados/s
    range: 1200,
    ammo: 8, reload: 3.6, // munición máxima; recarga 1 cada 3,6 s
    radius: 5,
    retargetRadius: 500,
    color: '#ffb45e',
  },

  // Misil en onda del Céfiro: pequeño, sin guiado; cada ráfaga lanza `count` y describen una onda al avanzar.
  waveMissile: {
    name: 'Misil en onda', count: 4, interval: 0.9, spread: 0.12,
    dmg: 22, aoeDmg: 14, aoeR: 40,
    speed: 520, maxSpeed: 560, accel: 100, turnRate: 0, range: 1300,
    radius: 3.5, retargetRadius: 0, homing: false,
    waveAmp: 0.55, waveFreq: 9,   // desviación máxima (rad) y frecuencia de la onda
    color: '#ffd27a',
  },

  // Torreta automática: apunta sola al enemigo más cercano.
  turret: {
    name: 'Torreta',
    dmg: 6, rate: 4, projSpeed: 850, range: 650,
    radius: 2.5, length: 10, color: '#ffe38f',
    turnRate: 360, fireCone: 10,  // grados: dispara si está alineada
  },

  // Arma de los vants.
  drone: {
    name: 'Vant',
    dmg: 5, rate: 3, projSpeed: 800, range: 500,
    radius: 2.5, length: 8, color: '#8fffe0',
  },
};

// Habilidades del jugador (DISENO.md 2.2, 2.3 y 2.5).
G.data.abilities = {
  boost: { cooldown: 10, speedMult: 1.8, accelMult: 2.5 },
  // Mini-impulso de la Vigía (tecla de boost): sacude la nave en la dirección que pulsas para esquivar.
  dash: {
    charges: 5,         // cargas máximas
    recharge: 3.5,      // s para recuperar 1 carga
    speed: 1.9,         // la velocidad pasa a ser maxSpeed × esto (luego decae sola)
    keep: 0.3,          // fracción de la velocidad anterior que se conserva
  },
  teleport: { distance: 320, cooldown: 6, immune: 0.3 },
  activeShield: { duration: 2.5, cooldown: 18, pushRadius: 150 },
  repairBot: {
    rate: 4,            // HP/s fuera de combate
    combatRate: 1.5,    // HP/s en combate
    combatCap: 0.6,     // tope en combate (fracción del casco máximo)
    safeDelay: 2,       // s sin recibir daño para dejar de estar "en combate"
    combatRadius: 800,  // enemigos a menos de esto = en combate
  },
  drones: {
    hp: 30, radius: 6,
    orbitRadius: 70, orbitSpeed: 120,   // px, grados/s
    speed: 420, accel: 1400,
    attackRadius: 160,  // distancia a la que rodean a su objetivo
    closeRange: 120,    // en órbita disparan a lo que pase a menos de esto
  },
};

// Disposición de los cañones según cuántos tenga la nave.
// off = desplazamiento lateral (px), ang = desviación en grados (abanico).
G.data.cannonLayouts = {
  1: [{ off: 0, ang: 0 }],
  2: [{ off: -6, ang: 0 }, { off: 6, ang: 0 }],
  3: [{ off: 0, ang: 0 }, { off: -9, ang: -6 }, { off: 9, ang: 6 }],
};
