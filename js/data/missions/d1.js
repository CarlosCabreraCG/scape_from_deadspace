// Nivel 3 (id `d1`, misión de descanso) — BISMO y campo de pruebas. Sin combate real (modo pacífico), en Freya II.
// Historia: el casco de Lendin y los de Liza y Marco (escuadra Jaktfalk) traen incrustaciones con la firma electromagnética de los
// "hostiles" (nombre provisional: aún no se sabe si son naves o formas de vida). Van al módulo BISMO (Biological Studies Module), donde la
// doctora Okafor extrae las muestras. Farlon (ingeniero de Freya II) se presenta, habla de los vants (se acoplan solo en el simulador) y manda al campo de tiro: dianas
// móviles y drones que imitan a Strains y Espinas. Después, el simulador de vants con otra ronda. Cierra Okafor: las muestras
// tienen comportamiento orgánico y la siguiente misión es destruir a una criatura y traer sus restos.
// Ritmo (ver docs/ai/niveles.md): cada diálogo ocurre al llegar/terminar algo y NUNCA con drones en pantalla; los drones aparecen al acabar de hablar.
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};

G.data.maps.halcon = {
  w: 10000, h: 8000, seed: 303,
  start: { x: 1400, y: 7000 },
  radar: true,
  wildEnemies: false,   // aquí no hay enemigos de verdad: solo las imitaciones de Farlon (dianas y drones)
  asteroids: { count: 140, clusters: 5, minR: 14, maxR: 50 },
  // Lugares FIJOS (no aleatorios), a propósito LEJOS entre sí: los diálogos suenan durante cada trayecto (la nave va a ~280 px/s).
  //   Freya II (inicio, suroeste) → BISMO (noreste, ~8000 px) → campo de tiro (norte-oeste, ~5500 px) → simulador (suroeste, ~4800 px).
  pois: [
    { id: 'estacion', kind: 'station', label: 'Estación Freya II',                     x: 1000, y: 7300, discovered: true },
    { id: 'bismo',    kind: 'beacon',  label: 'BISMO (Módulo de Estudios Biológicos)', x: 7500, y: 2200, discovered: true },
    { id: 'tiro',     kind: 'beacon',  label: 'Campo de tiro',                         x: 2000, y: 1800, discovered: true },
    { id: 'sim',      kind: 'beacon',  label: 'Simulador de vants',                    x: 3000, y: 6500, discovered: true },
  ],
  pickups: [],
  // Créditos sueltos por el camino para que ir de un sitio a otro compense. SOLO la primera vez que se juega el nivel
  // (sortie.firstTime lo pone G.App; sin él, como en las pruebas, salen): así no hay créditos infinitos.
  layout(map, sortie) {
    if (sortie.firstTime === false) return;
    const poi = (id) => map.poi(id), lerp = (a, b, t) => a + (b - a) * t;
    const legs = [['start', 'bismo', [0.2, 0.4, 0.6, 0.8]], ['bismo', 'tiro', [0.3, 0.65]], ['tiro', 'sim', [0.35, 0.7]]];
    const pt = (id) => (id === 'start' ? map.def.start : poi(id));
    let k = 0;
    for (const [from, to, ts] of legs) {
      const A = pt(from), B = pt(to);
      for (const t of ts) {
        const side = k % 2 ? 1 : -1, off = 160 + (k % 3) * 60;   // a un lado de la ruta, sin estorbar
        const dx = B.x - A.x, dy = B.y - A.y, len = Math.hypot(dx, dy) || 1;
        const x = lerp(A.x, B.x, t) - (dy / len) * off * side, y = lerp(A.y, B.y, t) + (dx / len) * off * side;
        map.clearAsteroids(x, y, 80);
        map.addPickup('credits', x, y, 30 + (k % 3) * 10);
        k++;
      }
    }
  },
};

G.data.missionDefs.d1 = {
  map: 'halcon',
  steps: [
    // 1) Intro durante el vuelo a BISMO (que está lejos): las firmas en los cascos.
    { type: 'dialogue', id: 'intro', wait: false },
    { type: 'reachArea', poi: 'bismo', r: 260, label: 'BISMO (Módulo de Estudios Biológicos)' },
    // 2) BISMO: Okafor extrae las muestras. Farlon se presenta (durante el vuelo al campo de tiro) y habla del hangar y de los vants.
    // Balizas de investigación junto a BISMO (ocultas: hay que escanear). Salen ANTES del diálogo: escanear (F) mientras Okafor habla ya las revela.
    { type: 'pickup', kind: 'research', value: 4, hidden: true, at: [{ x: 7150, y: 2500 }, { x: 7850, y: 2450 }, { x: 7300, y: 1850 }] },
    { type: 'dialogue', id: 'bismo', text: 'Escucha a la doctora Okafor' },
    { type: 'call', fn: (g) => g.toast('Hangar: allí puedes adquirir naves', '#ffe38f') },
    { type: 'dialogue', id: 'farlon', wait: false },
    // 3) Campo de tiro. Ronda 1: dianas móviles. Ronda 2: drones persecutores que imitan a Strains y Espinas (obra de Farlon).
    { type: 'reachArea', poi: 'tiro', r: 320 },
    { type: 'dialogue', id: 'range1' },
    { type: 'spawn', enemy: 'dianaMovil', count: 6, at: { poi: 'tiro' }, ring: 260, tag: 'diana1', checkpoint: true },
    { type: 'killAll', tag: 'diana1', text: 'Campo de tiro: destruye las dianas móviles' },
    { type: 'dialogue', id: 'range2' },
    { type: 'spawn', enemy: 'dianaStrain', count: 5, at: { poi: 'tiro' }, ring: 700, tag: 'diana2', holo: true, checkpoint: true },
    { type: 'spawn', enemy: 'dianaEspina', count: 2, at: { poi: 'tiro' }, ring: 800, tag: 'diana2', holo: true },
    { type: 'killAll', tag: 'diana2', text: 'Campo de tiro: destruye a los drones persecutores' },
    { type: 'dialogue', id: 'rangeDone', wait: false },   // suena durante el vuelo al simulador
    // 4) Simulador de vants: los vants SOLO se acoplan aquí. Otra ronda de drones imitadores.
    { type: 'reachArea', poi: 'sim', r: 320 },
    { type: 'call', fn: (g) => { g.player.grantDrones(3); g.toast('Vants acoplados (3)', '#8fffe0'); } },
    { type: 'dialogue', id: 'vants', text: 'Simulador de vants' },
    { type: 'spawn', enemy: 'dianaStrain', count: 8, dist: 700, tag: 'sim1', holo: true, checkpoint: true },
    { type: 'killAll', tag: 'sim1', text: 'Simulador: derriba a los Strains (activa los vants con R)' },
    { type: 'dialogue', id: 'vants2' },
    { type: 'spawn', enemy: 'dianaEspina', count: 3, dist: 650, tag: 'sim2', holo: true, checkpoint: true },
    { type: 'spawn', enemy: 'dianaStrain', count: 6, dist: 750, tag: 'sim2', holo: true },
    { type: 'killAll', tag: 'sim2', text: 'Simulador: segunda ronda' },
    // 5) Cierre: resultado de las muestras y siguiente misión.
    { type: 'dialogue', id: 'outro', scene: true },
  ],
  dialogues: {
    intro: [
      ['ofelia', 'Bienvenido a Freya II, piloto. Los técnicos revisaron su casco y los de la escuadra Jaktfalk.'],
      ['ofelia', 'Tienen incrustaciones con la misma firma electromagnética de los hostiles. Lo llamamos así por ahora: no sabemos si son naves o formas de vida.'],
      ['ofelia', 'Liza y Marco ya van hacia BISMO, el Módulo de Estudios Biológicos. La doctora Okafor extraerá las muestras de los tres cascos. Te lo marco.'],
    ],
    bismo: [
      ['okafor', 'Adelante, Capitán. Deje el casco en la cámara de extracción, sin tocar el tejido.'],
      ['liza', 'Capitán Lendin... gracias por sacarnos de allí.'],
      ['marco', 'Doctora, ¿eso que se pegó a nuestros cascos puede seguir... activo?'],
      ['okafor', 'Eso quiero averiguar. Denme unos minutos con las muestras.'],
      ['okafor', 'Una cosa más, Capitán. Mis balizas de investigación están dispersas por el sector: son cajas pequeñas, sin señal propia.'],
      ['okafor', 'Si las recupera podré completar mis investigaciones, y con eso mejoraremos sus naves. Escanee con F para localizarlas.'],
    ],
    farlon: [
      ['farlon', 'Perdona la intromisión, Capitán. Soy Farlon, ingeniero de Freya II. Mientras la doctora trabaja, hablemos de su nave.'],
      ['farlon', 'Estoy desarrollando naves nuevas. Mientras tanto, tengo unos vants para su nave: orbitan y paran los disparos que le tocarían. Se los acoplo en el simulador.'],
      ['farlon', 'Cuando regrese, échele un vistazo al hangar: allí puede adquirir las naves que ya están listas.'],
      ['farlon', 'Pero primero quiero ver su puntería. Campo de tiro, al oeste. Se lo marco.'],
    ],
    range1: [
      ['farlon', 'Primera prueba: dianas móviles. No se quedan quietas, anticipe el disparo.'],
    ],
    range2: [
      ['farlon', 'Nada mal. Ahora las persecutoras: las construí para imitar a los Strains y a las Espinas. Disparan débil, pero se comportan como ellos.'],
    ],
    rangeDone: [
      ['okafor', 'Yo le di a Farlon las especificaciones de comportamiento, según los datos de batalla que tenemos.'],
      ['okafor', 'Si descubre otros hostiles, estarán disponibles para la imitación en el campo de simulación.'],
      ['farlon', 'Último punto: el simulador de vants. Se lo marco.'],
    ],
    vants: [
      ['farlon', 'En el simulador sus vants se vuelven útiles. R activa su ataque automático: irán a por el enemigo visible más cercano al cursor.'],
      ['farlon', 'Son completamente automáticos: apunte hacia donde quiera que ataquen. Son hologramas, pero pican un poco.'],
    ],
    vants2: [
      ['farlon', 'Segunda ronda: Espinas y Strains juntos. Reparta a sus vants, Capitán.'],
    ],
    outro: [
      ['farlon', 'Buen trabajo. Ingeniería le deja una mejora de Sistemas de regalo.'],
      ['okafor', 'Capitán, ya tengo los resultados. Las muestras no son componentes estructurales comunes: tienen un comportamiento orgánico.'],
      ['okafor', 'Necesito más. Adéntrese en su territorio, destruya a una de esas criaturas y traiga sus restos.'],
    ],
  },
};
