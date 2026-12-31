// Jefes de la Clase Masiva (DISENO.md 3.5). El cuerpo (leviatan, behemot) es un enemigo "fantasma" (noHit) y sus partes
// (placas, núcleos, torretas) son enemigos normales pegados a él: ver js/bosses/bossbase.js.
// Posiciones de las partes (dx, dy) en el sistema del jefe: +x = hacia delante (donde mira), +y = a su derecha.
// Los valores de HP se escalan por nivel como los de cualquier enemigo (G.data.levelScale).
G.data = G.data || {};

Object.assign(G.data.enemies, {
  // ---------- Partes ----------
  // Caparazón: rocas que rodean cada núcleo (def.boss.shell); hay que romper alguna para abrirse un flanco.
  // El radio real lo fija G.Boss según el del núcleo. missileThrough: los misiles lo atraviesan (las balas y el rayo no).
  caparazon: {
    name: 'Caparazón', shape: 'caparazon', color: '#8d7fa6', role: 'shell',
    radius: 60, hp: 250, speed: 0, accel: 0, turnRate: 0, contactDmg: 0, noContact: true, missileThrough: true, credits: 10, ai: 'inert',
  },
  // Roca de los anillos que giran alrededor del Leviatán (def.boss.orbit). Sin créditos: vuelven a formarse.
  rocaLeviatan: {
    name: 'Roca orbital', shape: 'caparazon', color: '#b088d8', role: 'orbit',
    radius: 66, hp: 220, speed: 0, accel: 0, turnRate: 0, contactDmg: 0, noContact: true, missileThrough: true, credits: 0, ai: 'inert',
  },
  placaLeviatan: {
    name: 'Placa del Leviatán', shape: 'placa', color: '#9a4ad8', role: 'plate',
    radius: 40, hp: 300, speed: 0, accel: 0, turnRate: 0, contactDmg: 0, noContact: true, credits: 20, ai: 'inert',
  },
  nucleoLeviatan: {
    name: 'Núcleo del Leviatán', shape: 'nucleo', color: '#ff6aa8', role: 'core',
    radius: 54, hp: 2000, speed: 0, accel: 0, turnRate: 0, contactDmg: 0, noContact: true, credits: 300, ai: 'inert',
  },
  torretaEspina: {
    name: 'Torreta Espina', shape: 'torreta', color: '#ffae4a', role: 'turret',
    radius: 14, hp: 80, speed: 0, accel: 0, turnRate: 220, contactDmg: 0, noContact: true, credits: 15, ai: 'turret',
    weapon: { dmg: 8, interval: 1.5, projSpeed: 450, range: 800, spread: 4, radius: 5, color: '#ffae4a' },
  },
  placaBehemot: {
    name: 'Placa del Behemot', shape: 'placa', color: '#d8704a', role: 'plate',
    radius: 44, hp: 400, speed: 0, accel: 0, turnRate: 0, contactDmg: 0, noContact: true, credits: 25, ai: 'inert',
  },
  nucleoBehemot: {
    name: 'Núcleo del Behemot', shape: 'nucleo', color: '#ff8a4a', role: 'core',
    radius: 48, hp: 1800, speed: 0, accel: 0, turnRate: 0, contactDmg: 0, noContact: true, credits: 400, ai: 'inert',
  },
  arponIntegrado: {
    name: 'Arpón integrado', shape: 'arpon', color: '#ff7040', role: 'turret',
    radius: 18, hp: 120, speed: 0, accel: 0, turnRate: 150, contactDmg: 0, noContact: true, credits: 30,
    ai: 'turret', ability: 'harpoon',
    harpoon: { range: 900, charge: 2.5, cooldown: 6, firstDelay: 4, dmg: 30, speed: 1400, radius: 6, pullDuration: 1, pullSpeed: 450, color: '#ff5030' },
  },

  // ---------- Leviatán (niveles 6 y 9) ----------
  // Placas de 300, núcleo de 2000 que solo se expone en ventanas de 4 s cada 12 s, 4 torretas tipo Espina.
  // orbit: dos anillos de rocas alrededor de todo el cuerpo que giran en sentidos opuestos (`spin`, grados/s); cada roca
  // destruida vuelve a formarse a los `regen` s. Detienen balas y rayo; los misiles pasan. Una misión los quita con bossOpts { orbit: null }.
  leviatan: {
    name: 'Leviatán', shape: 'leviatan', color: '#c04aff',
    radius: 300, hp: 1, speed: 38, accel: 30, turnRate: 16,
    contactDmg: 0, noContact: true, noHit: true, credits: 600, threat: true,
    ai: 'boss', ability: 'bossFx',
    boss: {
      kind: 'leviatan', shell: { count: 6 }, coreRule: 'window', window: { closed: 8, open: 4 }, phases: [0.6, 0.25], enrage: 1.5, keep: 850,
      orbit: { type: 'rocaLeviatan', regen: 14, layers: [{ count: 20, dist: 440, spin: 7 }, { count: 26, dist: 580, spin: -5 }] },
      parts: [
        { type: 'nucleoLeviatan', role: 'core', index: 0, dx: 190, dy: 0 },
        { type: 'placaLeviatan', role: 'plate', dx: 60, dy: -195 },   { type: 'placaLeviatan', role: 'plate', dx: 60, dy: 195 },
        { type: 'placaLeviatan', role: 'plate', dx: -40, dy: -215 },  { type: 'placaLeviatan', role: 'plate', dx: -40, dy: 215 },
        { type: 'placaLeviatan', role: 'plate', dx: -130, dy: -160 }, { type: 'placaLeviatan', role: 'plate', dx: -130, dy: 160 },
        { type: 'torretaEspina', role: 'turret', dx: 20, dy: -100 }, { type: 'torretaEspina', role: 'turret', dx: 20, dy: 100 },
        { type: 'torretaEspina', role: 'turret', dx: -60, dy: -100 }, { type: 'torretaEspina', role: 'turret', dx: -60, dy: 100 },
      ],
      beam: { every: 9, warn: 1.5, sweep: 2.2, arc: 120, dps: 40, length: 1000, width: 9, color: '#ff4a9a' },
      spores: { every: 7, count: 9, fan: 70, speed: 230, dmg: 6, color: '#d4ff4a', slowMult: 0.6, slowDuration: 3 },
      strains: { every: 15, count: 8, max: 24 },
      // Ejército: dos columnas que salen de sus costados en formación. `max` vivos por Leviatán; sin créditos.
      army: { every: 26, first: 8, max: 56, units: [{ type: 'strain', count: 28 }, { type: 'strainElite', count: 6 }] },
      vortex: { every: 20, max: 2 },
      pulse: { every: 10, count: 2, speed: 380, duration: 5 },
    },
  },

  // ---------- Behemot (nivel 11): "masivo endurecido" ----------
  // 3 núcleos de 1800 protegidos por placas de 400 que se regeneran a los 20 s, 2 Arpones integrados.
  behemot: {
    name: 'Behemot', shape: 'behemot', color: '#ff7a3a',
    radius: 340, hp: 1, speed: 52, accel: 40, turnRate: 14,
    contactDmg: 0, noContact: true, noHit: true, credits: 1000, threat: true,
    ai: 'boss', ability: 'bossFx',
    boss: {
      kind: 'behemot', shell: { count: 6 }, coreRule: 'plates', regen: 20, phases: [0.6, 0.25], enrage: 1.5, keep: 600,
      parts: [
        { type: 'nucleoBehemot', role: 'core', index: 0, dx: 200, dy: 0 },
        { type: 'nucleoBehemot', role: 'core', index: 1, dx: -80, dy: -180 },
        { type: 'nucleoBehemot', role: 'core', index: 2, dx: -80, dy: 180 },
        { type: 'placaBehemot', role: 'plate', guard: 0, dx: 265, dy: -200 }, { type: 'placaBehemot', role: 'plate', guard: 0, dx: 265, dy: 200 },
        { type: 'placaBehemot', role: 'plate', guard: 1, dx: 70, dy: -290 },  { type: 'placaBehemot', role: 'plate', guard: 1, dx: -290, dy: -170 },
        { type: 'placaBehemot', role: 'plate', guard: 2, dx: 70, dy: 290 },   { type: 'placaBehemot', role: 'plate', guard: 2, dx: -290, dy: 170 },
        { type: 'arponIntegrado', role: 'turret', dx: 150, dy: -255 }, { type: 'arponIntegrado', role: 'turret', dx: 150, dy: 255 },
      ],
      mines: { every: 20, count: 8 },
      scream: { every: 16, charge: 1.2, duration: 4, range: 1300 },
      charge: { every: 18, warn: 1.5, speed: 600, time: 1.1, dmg: 45 },
    },
  },
});

// Orden del códice: los enemigos normales y después los jefes. (Los jefes NO van en enemyOrder: son el selector de
// pruebas y la prueba de rendimiento, que generan muchos de cada tipo.)
G.data.codexOrder = G.data.enemyOrder.concat(['leviatan', 'behemot']);

G.data.codex.leviatan = 'Manta de metal vivo del tamaño de una estación. Solo su núcleo es vulnerable y solo lo abre un instante. Dos anillos de rocas giran a su alrededor y vuelven a formarse; las placas lo protegen, el haz avisa antes de barrer.';
G.data.codex.behemot = 'Evolución del Leviatán: tres núcleos y una armadura que vuelve a crecer a los 20 s. Grita para apagar tus sistemas y embiste en línea recta.';

// =====================================================================================================
// Fase 9 — Acto IV: Legionario III, Progenitoras y Corazón Oscuro (DISENO.md 3.4 y 3.5)
// =====================================================================================================
Object.assign(G.data.enemies, {
  // ---------- Legionario III — Heraldo (niveles 14-16) ----------
  // Igual que la Réplica (mejor nave del jugador, con todo) y además regenera casco en combate (fracción por segundo).
  legionario3: {
    name: 'Heraldo', title: 'Legionario III — Heraldo', shape: 'legionario', color: '#ff5a9a',
    radius: 16, hp: 234, speed: 320, accel: 640, turnRate: 450,
    contactDmg: 10, credits: 600, threat: true, mini: true,
    ai: 'legion', keepDistance: [340, 500],
    legion: { mirror: true, dmgFactor: 0.3, fire: [1.2, 0.9], missileRange: 900, regen: 0.01 },
  },

  // Vórtice-ancla (misión 16): Vórtice gigante e inmóvil que mantiene atrapada a Asil.
  vorticeAncla: {
    name: 'Vórtice-ancla', shape: 'vortice', color: '#c07dff',
    radius: 30, hp: 420, speed: 0, accel: 0, turnRate: 60,
    contactDmg: 10, credits: 80, threat: true,
    ai: 'drifter', ability: 'vortex',
    vortex: { interval: 9, firstDelay: 3, radius: 300, duration: 6, warn: 1, range: 1100 },
  },

  // ---------- Partes de las Progenitoras ----------
  // Útero de la Alfa: produce Matrices Enjambre y Artilleras; protege al corazón mientras viva.
  uteroAlfa: {
    name: 'Útero', shape: 'placa', color: '#e06aff', role: 'plate',
    radius: 48, hp: 600, speed: 0, accel: 0, turnRate: 0, contactDmg: 0, noContact: true, credits: 60,
    ai: 'inert', ability: 'spawner',
    spawner: { groups: [{ type: 'matrizEnjambre', count: 1, interval: 28, max: 2 }, { type: 'matrizArtillera', count: 1, interval: 45, delay: 12, max: 1 }],
      max: 3, open: 1.2, openDmg: 1.5, wakeRadius: 1400 },
  },
  corazonAlfa: {
    name: 'Corazón de la Alfa', shape: 'nucleo', color: '#ff4a6a', role: 'core',
    radius: 70, hp: 3000, speed: 0, accel: 0, turnRate: 0, contactDmg: 0, noContact: true, credits: 800, ai: 'inert',
  },
  // Torreta Lumen: haz continuo como el del Lumen, pegada al casco.
  torretaLumen: {
    name: 'Torreta Lumen', shape: 'torreta', color: '#ff3fd0', role: 'turret',
    radius: 16, hp: 140, speed: 0, accel: 0, turnRate: 120, contactDmg: 0, noContact: true, credits: 25,
    ai: 'turret', ability: 'beam',
    beam: { on: 3, off: 4, warm: 0.5, dps: 20, turnRate: 55, delay: 0.35, length: 750, width: 6, color: '#ff3fd0' },
  },
  // Faro-ancla de la Beta: mientras viva alguno, el escudo global la protege. Se regeneran a los 15 s.
  faroAncla: {
    name: 'Faro-ancla', shape: 'placa', color: '#7dd8ff', role: 'plate',
    radius: 36, hp: 450, speed: 0, accel: 0, turnRate: 0, contactDmg: 0, noContact: true, credits: 40, ai: 'inert',
  },
  corazonBeta: {
    name: 'Corazón de la Beta', shape: 'nucleo', color: '#ff6aa8', role: 'core',
    radius: 62, hp: 2600, speed: 0, accel: 0, turnRate: 0, contactDmg: 0, noContact: true, credits: 800, ai: 'inert',
  },
  corazonReina: {
    name: 'Corazón Oscuro', shape: 'nucleo', color: '#b04aff', role: 'core',
    radius: 78, hp: 4200, speed: 0, accel: 0, turnRate: 0, contactDmg: 0, noContact: true, credits: 2000, ai: 'inert',
  },
  // Cordón (fase 3 de la Reina): hay que destruirlos para dejar el núcleo al descubierto.
  cordon: {
    name: 'Cordón', shape: 'placa', color: '#d06aff', role: 'plate',
    radius: 34, hp: 500, speed: 0, accel: 0, turnRate: 0, contactDmg: 0, noContact: true, credits: 50, ai: 'inert',
  },

  // ---------- Progenitora Alfa (nivel 13) ----------
  // 4 úteros de 600 que producen Matrices; al destruirlos queda expuesto el corazón (3000). Anillo de 8 torretas Lumen.
  progenitoraAlfa: {
    name: 'Progenitora Alfa', shape: 'progenitora', color: '#d04aa0',
    radius: 620, hp: 1, speed: 12, accel: 14, turnRate: 6,
    contactDmg: 0, noContact: true, noHit: true, credits: 1500, threat: true,
    ai: 'boss', ability: 'bossFx',
    boss: {
      kind: 'progenitora', coreRule: 'plates', regen: 1e9, phases: [0.6, 0.25], enrage: 1.3, keep: 900, shell: { count: 6 },
      parts: [
        { type: 'corazonAlfa', role: 'core', index: 0, dx: 0, dy: 0 },
        { type: 'uteroAlfa', role: 'plate', guard: 0, dx: 230, dy: -230 }, { type: 'uteroAlfa', role: 'plate', guard: 0, dx: 230, dy: 230 },
        { type: 'uteroAlfa', role: 'plate', guard: 0, dx: -230, dy: -230 }, { type: 'uteroAlfa', role: 'plate', guard: 0, dx: -230, dy: 230 },
        ...[0, 1, 2, 3, 4, 5, 6, 7].map((i) => ({ type: 'torretaLumen', role: 'turret', dx: Math.round(Math.cos(i * Math.PI / 4) * 440), dy: Math.round(Math.sin(i * Math.PI / 4) * 440) })),
      ],
    },
  },

  // ---------- Progenitora Beta (nivel 15): un Leviatán incubándose ----------
  // Escudo global: el corazón solo es vulnerable mientras estén destruidos sus 3 Faros-ancla (se regeneran a los 15 s).
  // Si se tarda más de 6 min eclosiona un Leviatán adicional.
  progenitoraBeta: {
    name: 'Progenitora Beta', shape: 'progenitora', color: '#6aa0ff',
    radius: 560, hp: 1, speed: 16, accel: 18, turnRate: 8,
    contactDmg: 0, noContact: true, noHit: true, credits: 1500, threat: true,
    ai: 'boss', ability: 'bossFx',
    boss: {
      kind: 'progenitora', coreRule: 'plates', regen: 15, phases: [0.6, 0.25], enrage: 1.4, keep: 850, shell: { count: 6 },
      hatch: { at: 360 },
      parts: [
        { type: 'corazonBeta', role: 'core', index: 0, dx: 0, dy: 0 },
        { type: 'faroAncla', role: 'plate', guard: 0, dx: 400, dy: 0 },
        { type: 'faroAncla', role: 'plate', guard: 0, dx: -200, dy: -346 },
        { type: 'faroAncla', role: 'plate', guard: 0, dx: -200, dy: 346 },
        { type: 'torretaEspina', role: 'turret', dx: 220, dy: -180 }, { type: 'torretaEspina', role: 'turret', dx: 220, dy: 180 },
        { type: 'torretaEspina', role: 'turret', dx: -220, dy: -80 }, { type: 'torretaEspina', role: 'turret', dx: -220, dy: 80 },
      ],
      spores: { every: 8, count: 7, fan: 80, speed: 220, dmg: 6, color: '#d4ff4a', slowMult: 0.6, slowDuration: 3 },
      strains: { every: 13, count: 6, max: 20 },
      vortex: { every: 22, max: 1 },
    },
  },

  // ---------- Corazón Oscuro — la Progenitora Reina (nivel 17, jefe final) ----------
  // Fase 1 Coraza: úteros + faros-ancla + torretas Lumen. Fase 2 Despertar: oscuridad y Acechadores. Fase 3 Colapso:
  // absorbe a sus criaturas para curarse, aparecen cordones que protegen el núcleo hasta destruirlos.
  corazonOscuro: {
    name: 'Corazón Oscuro', shape: 'progenitora', color: '#b04aff',
    radius: 700, hp: 1, speed: 10, accel: 12, turnRate: 5,
    contactDmg: 0, noContact: true, noHit: true, credits: 4000, threat: true,
    ai: 'boss', ability: 'bossFx',
    boss: {
      kind: 'progenitora', coreRule: 'plates', regen: 1e9, phases: [0.6, 0.25], enrage: 1.4, keep: 950, shell: { count: 6 },
      parts: [
        { type: 'corazonReina', role: 'core', index: 0, dx: 0, dy: 0 },
        { type: 'uteroAlfa', role: 'plate', guard: 0, dx: 260, dy: -240 }, { type: 'uteroAlfa', role: 'plate', guard: 0, dx: 260, dy: 240 },
        { type: 'uteroAlfa', role: 'plate', guard: 0, dx: -260, dy: -240 }, { type: 'uteroAlfa', role: 'plate', guard: 0, dx: -260, dy: 240 },
        { type: 'faroAncla', role: 'plate', guard: 0, dx: 440, dy: 0, regen: 15, untilPhase: 2 },
        { type: 'faroAncla', role: 'plate', guard: 0, dx: -220, dy: -380, regen: 15, untilPhase: 2 },
        { type: 'faroAncla', role: 'plate', guard: 0, dx: -220, dy: 380, regen: 15, untilPhase: 2 },
        ...[0, 1, 2, 3].map((i) => ({ type: 'torretaLumen', role: 'turret', dx: Math.round(Math.cos(i * Math.PI / 2 + 0.4) * 520), dy: Math.round(Math.sin(i * Math.PI / 2 + 0.4) * 520) })),
        // Cordones de la fase 3
        ...[0, 1, 2, 3].map((i) => ({ type: 'cordon', role: 'plate', guard: 0, phase: 3, regen: 1e9, dx: Math.round(Math.cos(i * Math.PI / 2 + 0.8) * 300), dy: Math.round(Math.sin(i * Math.PI / 2 + 0.8) * 300) })),
      ],
      spores: { every: 9, count: 9, fan: 90, speed: 230, dmg: 7, color: '#d4ff4a', slowMult: 0.6, slowDuration: 3 },
      strains: { every: 12, count: 8, max: 24 },
      stalkers: { every: 12, max: 4, phase: 2 },
      absorb: { every: 5, radius: 650, heal: 60, phase: 3 },
      pulse: { every: 11, count: 2, speed: 380, duration: 5 },
    },
  },
});

G.data.codexOrder = G.data.codexOrder.concat(['legionario3', 'progenitoraAlfa', 'progenitoraBeta', 'corazonOscuro']);
Object.assign(G.data.codex, {
  legionario3: 'Heraldo. La copia más perfecta de tu mejor nave, con sus mejoras, armas y vants. Su casco se regenera en pleno combate.',
  progenitoraAlfa: 'La primera gran nodriza. Sus cuatro úteros paren Matrices; cuando caen, el corazón queda al descubierto. Un anillo de torretas Lumen la defiende.',
  progenitoraBeta: 'Un Leviatán incubándose. Su escudo global solo cae si destruyes sus tres Faros-ancla a la vez. Tarda seis minutos en eclosionar.',
  corazonOscuro: 'La Reina. Combina las defensas de las Progenitoras, apaga la luz del escenario y se cura con sus propias criaturas. Para detenerla hay que destrozar su corazón a disparos.',
});
