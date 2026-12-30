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

  // Misil guiado (línea de mejora 'arsenal'): daño directo + daño de área a los demás enemigos del radio.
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

  // Misiles en grupo (línea 'swarm'): pequeños, sin guiado, avanzan en onda; cada ráfaga lanza `count`.
  // Menos daño de área que el guiado.
  waveMissile: {
    name: 'Misil en grupo', count: 4, interval: 0.9, spread: 0.12,
    dmg: 22, aoeDmg: 14, aoeR: 40,
    speed: 520, maxSpeed: 560, accel: 100, turnRate: 0, range: 1300,
    radius: 3.5, retargetRadius: 0, homing: false,
    waveAmp: 0.55, waveFreq: 9,   // desviación máxima (rad) y frecuencia de la onda
    color: '#ffd27a',
  },

  // Rayo (Umbral, línea 'ray'): instantáneo, al enemigo más cercano al puntero. Daña todo lo que toque un rectángulo
  // de la nave al objetivo, algo más ancho que el dibujo: `dmg` al objetivo y `areaDmg` a los demás.
  ray: {
    name: 'Rayo', dmg: 90, areaDmg: 35, range: 900, cooldown: 3,
    width: 6, hitHalfWidth: 10,   // ancho dibujado y semiancho de la zona de daño (px)
    show: 0.12,                   // s que se ve
    color: '#d9b8ff',
  },

  // Torreta automática: apunta sola al enemigo más cercano.
  turret: {
    name: 'Torreta',
    dmg: 6, rate: 4, projSpeed: 850, range: 650,
    radius: 2.5, length: 10, color: '#ffe38f',
    turnRate: 360, fireCone: 10,  // grados: dispara si está alineada
  },

  // Disparo de enlace (Tesla): golpea a un enemigo y salta al más cercano sin tocar, y así sucesivamente.
  link: {
    name: 'Enlace',
    dmg: 40, interval: 0.9,        // s entre disparos; las mejoras de Sistemas lo acortan
    soloMult: 2.5,                 // si no hay a quién saltar, toda la energía va al único alcanzado (40 × 2,5 = 100)
    projSpeed: 850, range: 900, radius: 6, length: 22, color: '#66f0ff',
    count: 4, countPerLevel: 1,    // enemigos enlazados; +1 por nivel de Armamento
    jump: 300,                     // distancia máxima de cada salto
    duration: 3, share: 0.35,      // s enlazados y fracción del daño que pasa a los demás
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
  // Especiales de la segunda línea (tecla de especial / escudo). El daño se multiplica por la mejora de Armamento
  // y las recargas se acortan con Sistemas.
  ram: {                 // Meteoro: modo bala
    duration: 4, durationPerLevel: 1,   // s; +1 por nivel de Sistemas
    cooldown: 30, speedMult: 2.2, accelMult: 3,
    hull: 0.8, shield: 2,               // barras extra temporales = casco máximo × 0,8 y escudo máximo × 2
    dmg: 150, rehit: 0.5, reach: 12,    // daño al embestir, s entre golpes al mismo objetivo, alcance extra
  },
  nova: { cooldown: 7, radius: 220, dmg: 70 },                             // Incinerador
  tesla: { duration: 3, cooldown: 16, radius: 170, dmg: 35, rehit: 0.5, push: 420 },   // Tesla: descarga al tocar el campo (push: px/s hacia fuera)
  vortex: {              // Vórtice: pozo de gravedad que sale rápido y frena
    cooldown: 14, duration: 4, durationPerLevel: 0.5,   // +0,5 s por nivel de Sistemas
    speed: 900, drag: 2,           // recorre como mucho speed / drag = 450 px
    radius: 260, pull: 420,        // alcance y px/s con que arrastra
    heavyRadius: 18, heavyPull: 0.07,   // enemigos de radio mayor: solo se mueven un poco
    dps: 14, tick: 0.25,
  },
  repairBot: {
    rate: 4,            // HP/s fuera de combate
    combatRate: 1.5,    // HP/s en combate
    combatCap: 0.6,     // tope en combate (fracción del casco máximo)
    safeDelay: 2,       // s sin recibir daño para dejar de estar "en combate"
    combatRadius: 800,  // enemigos a menos de esto = en combate
  },
  drones: {
    hp: 30, radius: 6,
    deployTime: 6,      // s en reponer un vant destruido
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
  4: [{ off: -4, ang: -1.5 }, { off: 4, ang: 1.5 }, { off: -11, ang: -6 }, { off: 11, ang: 6 }],
  5: [{ off: 0, ang: 0 }, { off: -6, ang: -3 }, { off: 6, ang: 3 }, { off: -12, ang: -7 }, { off: 12, ang: 7 }],
};
