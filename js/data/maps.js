// Definición de mapas. Coordenadas de mundo: (0,0) esquina superior izquierda, (w,h) inferior derecha.
// kind de POI: wreck (restos), beacon (baliza), jump (punto de salto), station (estación).
G.data = G.data || {};

G.data.maps = {
  // Mapa del simulador de combate (y de las pruebas). Los mapas de las misiones están en js/data/missions/.
  sandbox: {
    w: 8000, h: 8000, seed: 4242, tokens: 0,
    start: { x: 4000, y: 4000 },
    radar: true,
    asteroids: { count: 240, clusters: 7, minR: 16, maxR: 85 },
    pois: [
      { id: 'corvus',   kind: 'wreck',   label: 'Restos de Corvus',  x: 5600, y: 2500 },
      { id: 'baliza',   kind: 'beacon',  label: 'Baliza abandonada', x: 1500, y: 1800 },
      { id: 'estacion', kind: 'station', label: 'Estación minera',   x: 1400, y: 6400 },
      { id: 'salto',    kind: 'jump',    label: 'Punto de salto',    x: 7300, y: 7200, discovered: true },
    ],
    pickups: [
      { kind: 'repair',  x: 4500, y: 3500, value: 25 },
      { kind: 'repair',  x: 2200, y: 5200, value: 25 },
      { kind: 'credits', x: 3000, y: 4700, value: 50 },
      { kind: 'credits', x: 6400, y: 5200, value: 50 },
      { kind: 'credits', x: 1600, y: 2000, value: 100 },
    ],
  },
};

// Mundo ampliado y carga por cuadros. Coordenadas: cada mapa define su ZONA DE MISIÓN (w × h, con (0,0) arriba a la izquierda);
// alrededor hay un anillo explorable de `margin` cuadros por lado (coordenadas negativas o mayores que w/h).
G.data.world = {
  cell: 500,              // lado de un cuadro (px)
  margin: 20,             // cuadros explorables fuera de la zona de misión, por cada lado
  activeRadius: 5,        // cuadros cargados alrededor del jugador: 5 a cada lado = 11 × 11 (jugador al centro)
  graceSec: 10,           // s de margen al cruzar la línea roja antes de que el piloto automático tome el mando
  recallInset: 1500,      // el piloto automático lleva la nave hasta esta distancia dentro de la línea roja (px)
  recallDone: 1000,       // ...y devuelve el mando al estar a esta distancia dentro (px)
  hardPad: 4000,          // tope duro: la nave no puede pasar de la línea roja + esto
  maxDormant: 120,        // memoria: enemigos simples guardados (al pasar el tope se borran los más lejanos)
  outerAsteroidDensity: 0.5,  // densidad de asteroides del anillo exterior respecto a la zona de misión
  outerAsteroidMax: 2500,     // tope de asteroides del anillo exterior
  // Contenido disperso del anillo (se genera una vez por cuadro, de forma determinista, al entrar en los 11 × 11)
  wild: { credits: 0.10, repair: 0.025, enemies: 0.12, safeCells: 3 },
  wildCredits: [25, 50, 75, 100],
  // Enemigos simples del anillo: id, nivel mínimo de misión y peso
  wildEnemies: [
    { id: 'strain', minLevel: 1, weight: 5 },
    { id: 'espina', minLevel: 1, weight: 4 },
    { id: 'cardo', minLevel: 3, weight: 3 },
    { id: 'acechador', minLevel: 5, weight: 2 },
    { id: 'hidra', minLevel: 6, weight: 1 },
    { id: 'megaParasito', minLevel: 11, weight: 2 },
    { id: 'macroAcechador', minLevel: 11, weight: 1, max: 1 },   // max: tope por cuadro (por defecto 3)
  ],
  tokensDefault: 1,       // fichas coleccionables por mapa (si el mapa no define `tokens`)
  tokenReward: null,      // PENDIENTE: id de la nave que se desbloquea con todas las fichas (ver G.Progress.tokenCount)
  bigMapCells: 25,        // cuadros que abarca el mapa grande (M), centrado en el jugador
};
// Total de fichas del juego (suma de los mapas de misión que las tienen).
G.data.tokenTotal = function () {
  let n = 0;
  for (const id in G.data.maps) { const t = G.data.maps[id].tokens; n += t === undefined ? G.data.world.tokensDefault : t; }
  return n;
};

// Aspecto de cada tipo de POI en mapas e indicadores.
G.data.poiStyle = {
  wreck:   { color: '#ff7b5c', icon: 'x' },
  beacon:  { color: '#ffd36b', icon: 'o' },
  jump:    { color: '#6fb7ff', icon: 'ring' },
  station: { color: '#9fffb0', icon: 'square' },
  bio:     { color: '#e080ff', icon: 'o' },
  ruin:    { color: '#ff9a6a', icon: 'x' },
  shard:   { color: '#ffe38f', icon: 'o' },
};

G.data.pickupStyle = {
  repair:  { color: '#5dff8a', label: '+' },
  credits: { color: '#ffd36b', label: '$' },
  item:    { color: '#6fe6ff', label: '◆' },
  research: { color: '#c99bff', label: 'I' },
  plan:    { color: '#ff9ad5', label: 'P' },
};

G.data.itemNames = {
  cajaNegra: 'Caja negra de ALDE',
  cajaJaktfalk: 'Caja negra de escuadra Jaktfalk',
  planoColmena: 'Fragmento de plano (Colmena)',
  planoBastion: 'Fragmento de plano (Bastión)',
  muestra: 'Muestra biológica',
  piezaAxion: 'Pieza de investigación Axion',
  contenedor: 'Contenedor de chatarra',
  hielo: 'Cubo de hielo',
  ficha: 'Ficha coleccionable',
};

// Strains escondidos en los asteroides al empezar cada nivel, por id de mapa (ver G.StrainDirector.scatter).
//  singles: asteroides con 1 Strain · groups: asteroides con un grupo de `size` (mín, máx). Despiertan al pasar cerca.
G.data.rockStrains = {
  m02:     { singles: 16, groups: 0, size: [3, 5] },   // Cinturón de Kuiper
  obregon: { singles: 22, groups: 3, size: [3, 5] },   // Escolta del Obregon
  m04: { singles: 34, groups: 12, size: [3, 5] },
  m05: { singles: 36, groups: 14, size: [3, 5] },
  m06: { singles: 34, groups: 12, size: [3, 5] },
  m07: { singles: 34, groups: 12, size: [3, 5] },
  m08: { singles: 36, groups: 12, size: [3, 5] },
  d2:  { singles: 20, groups: 5, size: [3, 5] },
  m09: { singles: 34, groups: 12, size: [3, 5] },
  d3:  { singles: 14, groups: 3, size: [3, 5] },
  m10: { singles: 30, groups: 10, size: [3, 5] },
  m11: { singles: 36, groups: 14, size: [3, 5] },
  m12: { singles: 36, groups: 14, size: [3, 5] },
  m13: { singles: 36, groups: 14, size: [3, 5] },
  m14: { singles: 40, groups: 14, size: [3, 5] },
  m15: { singles: 36, groups: 14, size: [3, 5] },
  m16: { singles: 40, groups: 14, size: [3, 5] },
  m17: { singles: 36, groups: 14, size: [3, 5] },
};
