// Catálogo de misiones de la campaña (DISENO.md 6), tal como se ve en el hangar.
// Aquí solo hay lo que necesitan el hangar y la economía (orden, requisitos y recompensas).
// El contenido jugable de cada misión (mapa, pasos, oleadas, diálogos) va en la Fase 6, en
// G.data.missionDefs[id]: una misión del catálogo se puede lanzar en cuanto tiene su definición.
//   kind     : main (principal) · rest (descanso)
//   level    : nivel de la misión (escalado de enemigos, DISENO.md 3)
//   requires : misiones que hay que completar antes
//   rewards  : { credits, freeUpgrade: 'systems' (nivel 1 gratis en la nave equipada), flags: { ... } }
//              Las naves no se dan aquí: se desbloquean solas según G.data.ships[id].unlock.
G.data = G.data || {};

G.data.campaign = [
  // Acto I — Contacto
  { id: 'm01', label: '1',  act: 1, kind: 'main', level: 1,  title: 'Señal perdida',
    desc: 'Encuentra a la patrulla Corvus, desaparecida. Después, huye al punto de salto o aguanta 6 oleadas.',
    rewards: { credits: 800 } },
  { id: 'm02', label: '2',  act: 1, kind: 'main', level: 2,  title: 'Cinturón de Kuiper',
    desc: 'Las escuadras enviadas por ALDE quedaron incomunicadas. Recorre tres puntos de búsqueda y transmíteles las coordenadas de regreso bajo el acoso de los hostiles.',
    rewards: { credits: 1200 } },
  { id: 'd1',  label: 'D1', act: 1, kind: 'rest', level: 2,  title: 'BISMO y campo de pruebas',
    desc: 'Lleva las muestras a BISMO, prueba tu puntería con las dianas de Farlon y los vants en el simulador.',
    rewards: { credits: 300, freeUpgrade: 'systems' } },
  { id: 'm03', label: '3',  act: 1, kind: 'main', level: 3,  title: 'Escolta del Obregon',
    desc: 'Adéntrate en la zona y escolta al transporte Obregon mientras evacua las estaciones, defendiéndolo de las oleadas.',
    rewards: { credits: 1500 } },
  // Acto II — La amenaza crece
  { id: 'm04', label: '4',  act: 2, kind: 'main', level: 4,  title: 'Rastro Axion I',
    desc: 'Recupera 3 de las 6 piezas de investigación. Hay fragmentos de plano escondidos.',
    rewards: { credits: 1800 } },
  { id: 'm05', label: '5',  act: 2, kind: 'main', level: 5,  title: 'Rastro Axion II',
    desc: 'Escolta al Obregon para rescatar a la piloto Vega y recupera las piezas restantes en un campo de minas.',
    rewards: { credits: 2700 } },
  { id: 'm06', label: '6',  act: 2, kind: 'main', level: 6,  title: 'Contra el reloj',
    desc: 'Llega hasta el Leviatán con Liza y Marco, bajo ataque continuo, y destrúyelo antes de que termine de cargar su disparo.',
    rewards: { credits: 2500 } },
  { id: 'm07', label: '7',  act: 2, kind: 'main', level: 7,  title: 'Defensa del Módulo Kinsa',
    desc: 'Protege el módulo durante 8 oleadas, con Matrices Artilleras y Superhidras incluidas.',
    rewards: { credits: 3000 } },
  { id: 'm08', label: '8',  act: 2, kind: 'main', level: 8,  title: 'Red de Faros',
    desc: 'Reactiva 4 estaciones-faro para devolver la energía a la Tierra. Los legionarios vendrán a impedirlo.',
    rewards: { credits: 3200 } },
  { id: 'd2',  label: 'D2', act: 2, kind: 'rest', level: 8,  title: 'Ecos',
    desc: 'Patrulla tranquila por un campo de restos. Transmisiones que no son humanas.',
    rewards: { credits: 500 } },
  // Acto III — Aliados
  { id: 'm09', label: '9',  act: 3, kind: 'main', level: 9,  title: 'Gemelos',
    desc: 'Rompe el cerco, destruye dos Leviatanes rodeados de rocas que se regeneran y resiste el contraataque.',
    rewards: { credits: 4000 } },
  { id: 'd3',  label: 'D3', act: 3, kind: 'rest', level: 9,  title: 'El emisario',
    desc: 'Asil explica la guerra de su pueblo contra los Incursores.',
    rewards: { credits: 0, flags: { asil: true } } },
  { id: 'm10', label: '10', act: 3, kind: 'main', level: 10, title: 'Hielo para el Módulo Kinsa',
    desc: 'Entrega 20 cubos de hielo bajo ataque continuo y resiste el asalto final. Muy difícil.',
    rewards: { credits: 3500 } },
  { id: 'm11', label: '11', act: 3, kind: 'main', level: 11, title: 'Behemot',
    desc: 'Destruye al Behemot. Los enemigos de este nivel son endurecidos.',
    rewards: { credits: 5000 } },
  // Acto IV — El Espacio Oscuro
  { id: 'm12', label: '12', act: 4, kind: 'main', level: 12, title: 'Emboscada',
    desc: 'Sobrevive a 8 oleadas en el Espacio Oscuro junto a Asil.',
    rewards: { credits: 5500 } },
  { id: 'm13', label: '13', act: 4, kind: 'main', level: 13, title: 'Progenitora Alfa',
    desc: 'Destruye la primera gran nodriza.',
    rewards: { credits: 7000 } },
  { id: 'm14', label: '14', act: 4, kind: 'main', level: 14, title: 'El Archivo',
    desc: 'Explora las ruinas y activa 4 terminales. El Heraldo custodia el último.',
    rewards: { credits: 6000 } },
  { id: 'm15', label: '15', act: 4, kind: 'main', level: 15, title: 'Progenitora Beta',
    desc: 'Destruye la Progenitora Beta antes de que eclosione el Leviatán.',
    rewards: { credits: 8000 } },
  { id: 'm16', label: '16', act: 4, kind: 'main', level: 16, title: 'Sin Asil',
    desc: 'Destruye 5 Vórtices-ancla sin ayuda de Asil mientras llega un Heraldo.',
    rewards: { credits: 7000 } },
  { id: 'm17', label: '17', act: 4, kind: 'main', level: 17, title: 'Corazón Oscuro',
    desc: 'Destruye a la Reina con toda la flota humana y Asil.',
    rewards: { credits: 0, flags: { ending: true } } },
];

// Cada misión requiere la anterior de la lista.
G.data.campaign.forEach((m, i) => { if (!m.requires) m.requires = i ? [G.data.campaign[i - 1].id] : []; });

// Misiones secundarias repetibles (DISENO.md 6.S): disponibles tras la misión 3, nunca bloquean la campaña y se pueden
// jugar tantas veces como se quiera (cobran en cada victoria). Su nivel es el del progreso del jugador y la recompensa
// sube con él: credits + perLevel × (nivel − 3).
G.data.campaign.push(
  { id: 's1', label: 'S1', act: 0, kind: 'side', level: 'progress', repeatable: true, requires: ['m03'], title: 'Chatarreo',
    desc: 'Recoge 15 contenedores de chatarra en cuatro minutos. Patrullas ligeras por la zona.',
    rewards: { credits: 500, perLevel: 60 } },
  { id: 's2', label: 'S2', act: 0, kind: 'side', level: 'progress', repeatable: true, requires: ['m03'], title: 'Escolta de carguero',
    desc: 'Protege al carguero Bruma, lento y sin armas, hasta su punto de entrega.',
    rewards: { credits: 600, perLevel: 70 } },
  { id: 's3', label: 'S3', act: 0, kind: 'side', level: 'progress', repeatable: true, requires: ['m03'], title: 'Cacería',
    desc: 'Destruye una nodriza instalada en el sector (la que toque según tu progreso).',
    rewards: { credits: 700, perLevel: 80 } },
  { id: 's4', label: 'S4', act: 0, kind: 'side', level: 'progress', repeatable: true, requires: ['m03'], title: 'Desafío de pilotaje',
    desc: 'Circuito de doce anillos entre asteroides, sin armas. Bonus de créditos según el tiempo.',
    rewards: { credits: 300, perLevel: 30 } },
  { id: 's5', label: 'S5', act: 0, kind: 'side', level: 'progress', repeatable: true, requires: ['m03'], title: 'Supervivencia',
    desc: 'Oleadas sin fin durante cinco minutos. 150 créditos por cada minuto aguantado.',
    rewards: { credits: 300, perLevel: 40 } },
  { id: 's6', label: 'S6', act: 0, kind: 'side', level: 'progress', repeatable: true, requires: ['m03'], title: 'Duelo con legionarios',
    desc: 'Oleadas sin fin de legionarios que copian naves, mejoras, habilidades y vants.',
    rewards: { research: 0 }, rewardNote: 'créditos por cada legionario destruido' },
);

G.data.actNames = { 0: 'Misiones secundarias', 1: 'Acto I — Contacto', 2: 'Acto II — La amenaza crece', 3: 'Acto III — Aliados', 4: 'Acto IV — El Espacio Oscuro' };

// Salida de entrenamiento, siempre disponible: oleadas infinitas en el mapa de pruebas.
// Da los créditos de las bajas y de los objetos recogidos. Es PROVISIONAL hasta que haya misiones jugables;
// después puede quedarse como modo de práctica o convertirse en el modo Supervivencia (Fase 9).
G.data.simulator = {
  id: 'sim', label: 'SIM', title: 'Simulador de combate', kind: 'sim',
  desc: 'Oleadas sin fin para entrenar y conseguir créditos. Los enemigos escalan con tu progreso en la campaña. ' +
    'Sal cuando quieras desde la pausa (Esc): te quedas con todo lo conseguido.',
  map: 'sandbox', waveSet: 'arena',
  // Objetivos de exploración opcionales mientras llegan las oleadas (no terminan la salida).
  steps: [
    { type: 'findPoi', poi: 'corvus', text: 'Escanea el área (F) para localizar a la patrulla Corvus' },
    { type: 'reachArea', poi: 'corvus', r: 260, text: 'Investiga los restos de Corvus' },
    { type: 'collect', item: 'cajaNegra', spawn: [{ poi: 'corvus', dx: 110, dy: -60 }], text: 'Recoge la caja negra' },
    { type: 'reachArea', poi: 'salto', r: 200, text: 'Dirígete al punto de salto' },
    { type: 'toast', msg: '¡Objetivo cumplido!', color: '#9fffb0' },
    { type: 'freeRoam', text: 'Sector completado — exploración libre' },
  ],
};

// Definiciones jugables de las misiones (motor de misiones, js/mission/mission.js). Cada misión del
// catálogo se puede lanzar en cuanto tiene la suya; están en js/data/missions/.
G.data.missionDefs = G.data.missionDefs || {};

G.data.missionById = function (id) {
  if (id === 'sim') return G.data.simulator;
  return G.data.campaign.find((m) => m.id === id) || null;
};
