// Misión 2 — Cinturón de Kuiper (Acto I). El resto de escuadras enviadas por ALDE desapareció y la interferencia de los hostiles impide
// mandarles los paquetes de coordenadas: hay que ir a 3 puntos de búsqueda y enviarlos desde allí (quedándose dentro del círculo).
// Los escombros (esquirlas) y las cajas negras solo aparecen con el escáner (F). En los asteroides hay Strains latentes.
// Los 3 puntos cambian de sitio en cada partida (se conservan al reintentar) y cada uno queda más arriba que el anterior.
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};

(function () {
  G.data.maps.m02 = {
    w: 12000, h: 12000, seed: 202,
    start: { x: 1200, y: 10800 },
    radar: true,
    wildEnemies: false,   // solo los enemigos del guion y los Strains del director
    scanRange: 1700,      // el escáner de un punto no debe descubrir el siguiente (los puntos distan > 1800 px en vertical)
    asteroids: { count: 650, clusters: 16, minR: 18, maxR: 110 },
    // Posiciones al azar en px (y de mundo crece hacia abajo): 1.º cerca del inicio, 2.º en medio, 3.º arriba del todo.
    layout(map, sortie) {
      const r = (a, b) => a + Math.random() * (b - a);
      let L = sortie.m02Layout;
      if (!L) {
        const x1 = r(3000, 6000), y1 = r(8600, 9500);
        const x2 = r(2500, 10000), y2 = r(4700, 5900);
        let x3 = r(2500, 10000); const y3 = r(1400, 2900);
        if (Math.abs(x3 - x2) < 2000) x3 = x2 < 6000 ? x2 + 2500 : x2 - 2500;
        L = sortie.m02Layout = { p1: [x1, y1], p2: [x2, y2], p3: [x3, y3] };
      }
      for (const id in L) {
        const q = map.poi(id);
        q.x = L[id][0]; q.y = L[id][1];
        map.clearAsteroids(q.x, q.y, 320);
        map.addPickup('item', q.x + 90, q.y - 60, 1, 'cajaJaktfalk', true);   // caja negra recogible, solo visible tras escanear
      }
    },
    pois: [
      { id: 'p1', kind: 'shard', label: 'Escombros del escuadrón', x: 4500, y: 8800, hidden: true, scanOnly: true, glow: true },
      { id: 'p2', kind: 'shard', label: 'Escombros del escuadrón', x: 6000, y: 6000, hidden: true, scanOnly: true, glow: true },
      { id: 'p3', kind: 'shard', label: 'Escombros del escuadrón', x: 6000, y: 3000, hidden: true, scanOnly: true, glow: true },
    ],
    pickups: [
      { kind: 'repair',  x: 3900, y: 8400, value: 30 },
      { kind: 'repair',  x: 6200, y: 5000, value: 30 },
      { kind: 'repair',  x: 8600, y: 6800, value: 30 },
      { kind: 'credits', x: 2000, y: 6800, value: 60 },
      { kind: 'credits', x: 7300, y: 3400, value: 80 },
      { kind: 'credits', x: 10400, y: 9800, value: 100 },
    ],
  };

  // Hostiles que llegan durante los envíos: pocos Strains mientras alguien habla, más (con moderación: es el nivel 2) en los silencios.
  const flow = {
    talk:  { every: [5, 8],   strains: [1, 1], espina: 0,   max: 3 },
    quiet: { every: [3.5, 5], strains: [2, 3], espina: 0.4, max: 8 },
  };

  G.data.missionDefs.m02 = {
    map: 'm02',
    steps: [
      // 1) Intro: enemigos desde la 4.ª línea; la primera Espina, tras "hostiles extraños detectados" (línea 6).
      { type: 'introFight', dialogue: 'intro', strainAt: 4, strains: 4, espinaAt: 6, espinas: 2, poi: 'p1' },
      // 2) Al destruir a los nuevos hostiles (Espinas): escaneo OBLIGATORIO (F) de sus restos, marcados con círculo y flecha. meetEnemy suena
      //    sin bloquear: si se escanea mientras habla, ya cuenta. Luego, primer punto: escanear (F) revela escombros, caja negra de
      //    Jaktfalk y Strains escondidos -> resto del diálogo.
      { type: 'scanPulse', say: 'meetEnemy', at: 'restos', zone: 200, text: 'Escanea (F) los restos del hostil' },
      { type: 'dialogue', id: 'meetAlloy' },   // recién tras escanear el jugador nota la aleación
      { type: 'reachArea', poi: 'p1', discover: false, r: 900, label: 'primer punto de búsqueda' },
      { type: 'hiddenStrains', count: 4, min: 500, max: 1600 },
      { type: 'findPoi', poi: 'p1', hint: { poi: 'p1' }, zone: 350, text: 'Escanea (F) la zona' },
      { type: 'strainField', cfg: { individualEvery: [22, 38], hordeEvery: [99999, 99999], rockChance: 0.8, maxAlive: 30 } },
      { type: 'dialogue', id: 'meetScan' },
      // 3) Segundo punto: envío del paquete (diálogo debris), F sobre los escombros y oleada.
      { type: 'reachArea', poi: 'p2', discover: false, r: 900, label: 'segundo punto de búsqueda' },
      // El contador sigue siempre que el jugador esté en el círculo, aunque haya hostiles o diálogos. Escanear durante el envío también vale
      // para el escaneo que viene después (el POI queda descubierto). debris dura ~18 s: quedan ~8 s de más acción.
      { type: 'channelFight', poi: 'p2', r: 350, time: 26, flow, events: [{ at: 0, say: 'debris' }] },
      { type: 'findPoi', poi: 'p2', hint: { poi: 'p2' }, zone: 350, text: 'Escanea (F) los escombros' },
      { type: 'wave', strains: 12, espinas: 3, min: 800, max: 1400, tag: 'ola', checkpoint: true },
      // 4) Tercer punto: tras vencer la oleada, envío final (signal).
      { type: 'reachArea', poi: 'p3', discover: false, r: 900, label: 'tercer punto de búsqueda', checkpoint: true },
      // Envío final: signalA -> hostiles -> signalB -> hostiles -> envío completo -> signalC (cierre: ahora sí Jaktfalk puede volver a Freya II).
      { type: 'channelFight', poi: 'p3', r: 350, time: 38, tag: 'final', flow, events: [
        { at: 0, say: 'signalA' },
        { at: 0.36, say: 'signalB' },
        { at: 1, say: 'signalC' },
      ] },
      { type: 'findPoi', poi: 'p3', hint: { poi: 'p3' }, zone: 350, text: 'Escanea (F) los escombros' },
      { type: 'strainField', cfg: { individualEvery: [70, 110], hordeEvery: [99999, 99999], rockChance: 0.8, maxAlive: 8 } },
      { type: 'wait', time: 3 },   // deja que el escaneo termine y la caja negra del último punto se recoja antes de la escena final
      { type: 'dialogue', id: 'outro', scene: true },
    ],
    secondary: [],
    dialogues: {
      intro: [
        ['ofelia', 'Cap. Lendin, vemos al resto de naves enviadas por ALDE, pero la comunicación es imposible.', 2.6],
        ['piloto', '¿Es por la misma interferencia que estoy captando?', 1.6],
        ['ofelia', 'Eso indican los datos de su último vuelo, los hostiles emiten un fuerte campo que interrumpe nuestra señal.', 2.8],
        ['ofelia', 'Busca a las escuadras en los puntos específicos y enviáles los paquetes de coordenadas.', 2.2],
        ['ofelia', '¡Apresúrate!, empezamos a ver menos emisiones de la escuadra.', 1.8],
        ['sistema', 'Aviso: hostiles extraños detectados', 1.6],
      ],
      meetEnemy: [
        ['piloto', 'Lendin a Freya II. Destruí a otro tipo de hostil, ¿me captan?'],
      ],
      meetAlloy: [
        ['piloto', 'Tiene trozos de la aleación de las naves, y hay esquirlas por todas partes'],
      ],
      meetScan: [
        ['sistema', 'Cuidado, parece haber hostiles ocultos en los asteroides.'],
        ['sistema', 'Mensaje de Ofelia: ve a las direcciones indicadas, rápido, otra nave ha caído'],
      ],
      debris: [
        ['piloto', 'Lendin a escuadra Jaktfalk, transmitiré el paquete de coordenadas, no aceleren sin él o irán sin rumbo al vacío.'],
        ['liza', '¡Alej...se de los asteroides. Boria t... tie...en en l.. mira, ¡atrás tuy...!'],
        ['piloto', 'Jaktfalk, respondan, ¡utilicen las coordenadas y salgan de allí!'],
      
      ],
      signalA: [
        ['piloto', 'Jaktfalk, estoy enviando las coordenadas, ¿me copian?'],
      ],
      signalB: [
        ['marco', 'Liza, sal de allí, el caso de Boria está expuesto, no hay nada por hacer.'],
        ['liza', '¡Desacopló su cabina, aún podemos ir por él!'],
        ['piloto', 'Salgan de allí, ¡ya!, veo una gran grupo de persecutores yendo a por ustedes.'],
      ],
      signalC: [
        ['liza', '...'],
        ['marco', 'Lo lamento Boria. Escuadra Jaktfalk retornando a Freya II.'],
      ],
      outro: [
        ['sistema', 'Mensaje de la comandante: Pulsos experimentales detectados, regrese ya capitán.'],
      ],
    },
  };
})();
