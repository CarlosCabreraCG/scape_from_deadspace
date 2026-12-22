// Progresión y guardado (Fase 5): partida nueva, dificultad y fragmentos de plano.
G.data = G.data || {};

// Dificultad (DISENO.md 9, Fase 10). Multiplica el daño de los enemigos.
G.data.difficulty = {
  easy:   { name: 'Fácil',   enemyDmg: 0.7 },
  normal: { name: 'Normal',  enemyDmg: 1 },
  hard:   { name: 'Difícil', enemyDmg: 1.3 },
};
G.data.difficultyOrder = ['easy', 'normal', 'hard'];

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
    completed: [],                       // ids de misiones completadas
    ships: ['vigia'],                    // naves compradas
    currentShip: 'vigia',
    upgrades: {},                        // { shipId: { weapons, hull, engines, systems } }
    fragments: { colmena: 0, bastion: 0 },
    vants: { owned: {}, equip: {}, hideWarn: false },   // vants comprados { tipo: { count, power } }, el equipado por nave y el aviso
    logs: {},                            // bitácoras desbloqueadas { id: true } (G.data.logs)
    tokens: [],                          // ids de fichas coleccionables conseguidas (anillo exterior de cada mapa)
    codex: {},                           // { enemyId: bajas } (una entrada aparece con la primera baja)
    flags: {},                           // desbloqueos de historia (p. ej. asil)
    options: { showHint: true, difficulty: 'normal', volume: 0.6, keys: {} },
    stats: { kills: 0, sorties: 0 },
    records: { survival: { time: 0, wave: 0 } },   // modo Supervivencia (post-juego)
  };
};
