// Definición de mapas. Coordenadas de mundo: (0,0) esquina superior izquierda, (w,h) inferior derecha.
// kind de POI: wreck (restos), beacon (baliza), jump (punto de salto), station (estación).
G.data = G.data || {};

G.data.maps = {
  // PROVISIONAL (Fase 2): mapa de pruebas con el arranque del nivel 1.
  sandbox: {
    w: 8000, h: 8000, seed: 4242,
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

// Aspecto de cada tipo de POI en mapas e indicadores.
G.data.poiStyle = {
  wreck:   { color: '#ff7b5c', icon: 'x' },
  beacon:  { color: '#ffd36b', icon: 'o' },
  jump:    { color: '#6fb7ff', icon: 'ring' },
  station: { color: '#9fffb0', icon: 'square' },
};

G.data.pickupStyle = {
  repair:  { color: '#5dff8a', label: '+' },
  credits: { color: '#ffd36b', label: '$' },
  item:    { color: '#6fe6ff', label: '◆' },
};

G.data.itemNames = {
  cajaNegra: 'Caja negra',
};
