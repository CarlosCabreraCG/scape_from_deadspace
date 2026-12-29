// Progresión y guardado (Fase 5): partida nueva, dificultad y fragmentos de plano.
G.data = G.data || {};

// Dificultad (DISENO.md 9, Fase 10). Multiplica el daño de los enemigos.
G.data.difficulty = {
  easy:   { name: 'Fácil',   enemyDmg: 0.7 },
  normal: { name: 'Normal',  enemyDmg: 1 },
  hard:   { name: 'Difícil', enemyDmg: 1.3 },
};
G.data.difficultyOrder = ['easy', 'normal', 'hard'];

// Puntos de investigación: segunda moneda. Están escondidos en los mapas (solo los revela el escaneo, F) y los dan
// las misiones.
G.data.research = {
  perMap: 5, value: 4,          // depósitos ocultos en la zona de misión de cada mapa
  wildChance: 0.03, wildValue: 3,   // probabilidad por cuadro del anillo exterior
  mainBase: 10, perLevel: 2,    // recompensa de misión principal: mainBase + perLevel × nivel
  side: 8,                      // recompensa de las secundarias (un mapa puede fijar rewards.research)
  killMult: 1,                  // multiplica los PI por baja (campo `research` de cada enemigo, data/enemies.js); 0 = desactivado
};

// Objetos de misión que son fragmentos de plano -> nave que desbloquean.
G.data.fragmentItems = {
  planoColmena: 'colmena',
  planoBastion: 'bastion',
};

// Estado de una partida nueva. Es también el "esquema" del guardado: al cargar,
// los campos que falten en un guardado antiguo se rellenan con estos valores.
G.data.newSave = function () {
  return {
    version: 1,
    credits: 0,
    research: 0,                         // puntos de investigación
    completed: [],                       // ids de misiones completadas
    ships: ['vigia'],                    // naves compradas
    currentShip: 'vigia',
    upgrades: {},                        // { shipId: { weapons, hull, engines, systems } }
    plans: {},                           // { clave de plano: unidades } (G.data.plans)
    drones: { owned: { avispa: 0 }, equipped: 'avispa' },   // owned[tipo] = vants extra comprados (0 = 1 vant)
    logs: {},                            // bitácoras desbloqueadas { id: true } (G.data.logs)
    tokens: [],                          // ids de fichas coleccionables conseguidas (anillo exterior de cada mapa)
    codex: {},                           // { enemyId: bajas } (una entrada aparece con la primera baja)
    flags: {},                           // desbloqueos de historia (p. ej. asil)
    options: { showHint: true, difficulty: 'normal', volume: 0.6, keys: {} },
    stats: { kills: 0, sorties: 0 },
    records: { survival: { time: 0, wave: 0 } },   // modo Supervivencia (post-juego)
  };
};
