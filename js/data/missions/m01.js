// Misión 1 — Señal perdida (Acto I). Cap. Maurice Lendin busca el módulo de investigación ALDE desde la estación Freya II
// (cmdte. Ofelia Blommor). Mapa de 16 × 32 cuadros de 500 px; radar apagado por guion.
//
// NOMENCLATURA DE COORDENADAS DEL NIVEL (cuadros, no píxeles): el punto 0×0 es la esquina INFERIOR IZQUIERDA y crece como el plano
// cartesiano (derecha = X, arriba = Y). El motor usa píxeles con Y hacia abajo: px(X) y py(Y) convierten. Para que 8×24 sea el
// centro de un cuadro habría que sumar 0,5; aquí son los PUNTOS de la cuadrícula (6×0 = 3000 px desde la izquierda, en el borde inferior).
G.data = G.data || {};
G.data.maps = G.data.maps || {};
G.data.missionDefs = G.data.missionDefs || {};

(function () {
  const CELL = 500, W = 16 * CELL, H = 32 * CELL;
  const px = (X) => X * CELL, py = (Y) => H - Y * CELL;
  const at = (X, Y) => ({ x: px(X), y: py(Y) });

  G.data.maps.m01 = {
    w: W, h: H, seed: 101,
    start: at(6, 0),
    radar: false,
    scanRange: 1500,      // el escáner solo ve a 3 cuadros (por defecto 2500 px)
    wildEnemies: false,   // solo hay Strains y los gestiona el director (paso strainField), no los del anillo exterior
    asteroids: { count: 260, clusters: 9, minR: 16, maxR: 70 },
    // Los restos cambian de sitio en cada partida (se conservan al reintentar): suben de esquirla en esquirla y ALDE queda siempre lo
    // más arriba. Rangos en cuadros; la zona de búsqueda (`ultima`) queda un cuadro por debajo de la primera esquirla.
    layout(map, sortie) {
      const r = (a, b) => a + Math.random() * (b - a), cl = (v, a, b) => Math.max(a, Math.min(b, v));
      let L = sortie.m01Layout;
      if (!L) {
        const ay = r(27.5, 30), ax = r(5, 11);
        const y3 = ay - r(3, 5), x3 = cl(ax + r(-4, 4), 2, 14);
        const y1 = r(6, 9), x1 = r(3, 13);
        const y2 = (y1 + y3) / 2 + r(-1, 1), x2 = cl((x1 + x3) / 2 + r(-3, 3), 2, 14);
        L = sortie.m01Layout = {
          esq1: [x1, y1], esq2: [x2, y2], esq3: [x3, y3], alde: [ax, ay],
          ultima: [cl(x1 + r(-1, 1), 1.5, 14.5), y1 - r(0.8, 1.4)],
        };
      }
      for (const id in L) {
        const q = map.poi(id);
        q.x = px(L[id][0]); q.y = py(L[id][1]);
        map.clearAsteroids(q.x, q.y, 320);
      }
    },
    pois: [
      { id: 'ultima', kind: 'beacon', label: 'Última posición conocida de ALDE', ...at(4, 7), hidden: true, scanOnly: true },
      // Restos esquirlas: solo los descubre y hace brillar el escáner.
      { id: 'esq1', kind: 'shard', label: 'Restos esquirlas', ...at(4, 8),  hidden: true, scanOnly: true, glow: true },
      { id: 'esq2', kind: 'shard', label: 'Restos esquirlas', ...at(5, 14), hidden: true, scanOnly: true, glow: true },
      { id: 'esq3', kind: 'shard', label: 'Restos esquirlas', ...at(5, 20), hidden: true, scanOnly: true, glow: true },
      { id: 'alde', kind: 'wreck',  label: 'Módulo ALDE',      ...at(8, 24), hidden: true, scanOnly: true },
    ],
    pickups: [
      { kind: 'credits', ...at(3, 4),  value: 40 },
      { kind: 'repair',  ...at(7, 10), value: 30 },
      { kind: 'credits', ...at(6, 17), value: 60 },
      { kind: 'repair',  ...at(10, 20), value: 30 },
    ],
  };

  G.data.missionDefs.m01 = {
    map: 'm01',
    steps: [
      // 1) Intro por radio; SOLO al terminar aparece la zona de búsqueda (marca en el HUD y en el minimapa).
      { type: 'lockWeapons', on: true },
      { type: 'dialogue', id: 'intro' },
      { type: 'discover', poi: 'ultima' },
      { type: 'reachArea', poi: 'ultima', r: 500, label: 'última posición conocida de ALDE' },
      // 2) Escáner (F, alcance corto: 3 cuadros): las esquirlas solo brillan al escanear cerca. Cada rastro está más arriba que el anterior;
      //    ALDE, lo más arriba. La flecha hacia la siguiente zona solo sale al acabar el último diálogo de "found".
      { type: 'findPoi', poi: 'esq1', say: 'scan', text: 'Activa el escáner (F) para detectar las esquirlas' },
      { type: 'dialogue', id: 'found' },
      { type: 'findPoi', poi: 'esq2', text: 'Sigue el rastro: avanza y escanea (F)', hint: { poi: 'esq2', dy: 500 } },
      { type: 'findPoi', poi: 'esq3', text: 'Sigue el rastro: avanza y escanea (F)', hint: { poi: 'esq3', dy: 500 } },
      { type: 'findPoi', poi: 'alde', text: 'Avanza y escanea (F): el rastro lleva a ALDE', hint: { poi: 'alde', dy: 500 } },
      { type: 'reachArea', poi: 'alde', r: 450, checkpoint: true, text: 'Acércate a los restos del Módulo ALDE' },
      // 3) La caja negra: el contador empieza al acabar el diálogo de los restos, en un círculo pequeño, y dura hasta después del
      //    primer impulso del perseguidor. El primer Strain aparece quieto y está a la vista al acabar la línea 6 del contacto.
      { type: 'dialogue', id: 'wreck' },
      { type: 'blackBoxEvent', poi: 'alde', r: 150, spawnAt: 6, after: 5, contactSay: 'contact', dist: 2100, showDist: 520, hpMult: 4,
        moveAtLine: 4, arriveAtLine: 6, unlockAtLine: 8,
        // Si tras el aviso de colisión el jugador dejó la zona y está a < approachDist px, el objeto avanza muy lento hacia él; si lo
        // toca, se corta el diálogo y suena `hitSay` (cañones en su línea hitUnlockAtLine).
        approachDist: 1500, hitSay: 'contactHit', hitUnlockAtLine: 2,
        osc: { chaseSpeed: 190, rushSpeed: 560, range: 520 } },
      // 4) Primer escaneo: solo los restos del primer Strain (esquirlas donde murió). Luego el segundo escaneo (F) muestra a todos los
      //    enemigos. Si el jugador muere a partir de aquí, se reintenta desde ANTES del segundo escaneo. Nada se congela.
      { type: 'dialogue', id: 'afterElite' },
      { type: 'shardsAtDeath', count: 2, id: 'resto' },
      { type: 'findPoi', poi: 'resto1', text: 'Escanea (F) los restos del contacto', hint: { poi: 'resto1' } },
      { type: 'dialogue', id: 'afterScan', skipWhen: 'scan' },   // F durante este diálogo lo salta y cuenta como el segundo escaneo
      { type: 'scanPulse', checkpoint: true, hideBlackBox: true },
      { type: 'wait', time: 0.5 },     // la onda del escáner recorre el mapa antes de que todo se ponga rojo
      { type: 'enableRadar' },
      { type: 'blips', count: 280, min: 1300, max: 4800, speed: 22 },
      { type: 'ambush', count: 10, min: 900, max: 1500 },
      { type: 'dialogue', id: 'horde', wait: false },
      // 5) Huida a la fila 0: llegan Strains individuales, hordas y dispersos (uno por cada fila que cruzas).
      { type: 'strainField', say: 'flee',
        cfg: { disperseAtY: [py(25), py(21), py(17), py(13), py(9), py(5), py(2.5)] } },
      { type: 'reachY', y: H - CELL, label: 'Regresa a la fila 0 (Freya II)', text: 'Regresa a la fila 0 (Freya II)' },
      // 6) Llega a la fila 0: motor experimental, propulsión sin control y misión cumplida.
      { type: 'propulsion', angle: Math.PI / 2, say: 'outro' },
      { type: 'wait', time: 7 },
    ],
    secondary: [
      // Si el jugador mata al primer Strain y vuelve, puede completar el contador: desbloquea la bitácora de ALDE.
      { id: 'cajaNegra', text: 'Recupera la caja negra de ALDE (desbloquea su bitácora)', credits: 150,
        step: { type: 'blackBox', poi: 'alde', r: 150, time: 40, item: 'cajaNegra' } },
    ],
  dialogues: {
    intro: [
      ['ofelia', 'Piloto, aquí la comandante Ofelia Blommor desde Freya2. Seguimos sin establecer comunicación con el módulo de investigación ALDE, continúe con la búsqueda.'],
      ['ofelia', 'Mueve la nave con W, A, S y D. Apuntas con el ratón: la nave gira, pero no cambia de rumbo. Acostúmbrate a la inercia.'],
      ['ofelia', 'Dirígete a una de sus posibles ubicaciones. Te la marco en el HUD.'],
      ['piloto', 'Recibido, comandante. En camino.'],
    ],
    scan: [
      ['ofelia', 'Si no hay nada utiliza un pulso de escaneo con F. He puesto en prioridad a la aleación del módulo.'],
    ],
    found: [
      ["sistema", 'Contacto... esquirlas metálicas detectadas, el patrón corresponde al casco de ALDE.'],
      ["piloto", 'Lendin a Freya II, el módulo está cerca.'],
      ["ofelia", 'Recibido, los sensores indican presencia de esquirlas más al frente.'],
    ],
    wreck: [
      ['piloto', 'Comandante, encontré el módulo.'],
      ['ofelia', 'Reporte el estado.'],
      ['piloto', 'Sin sobrevivientes, el módulo parece haber implosionado.'],
      ['ofelia', 'Recibido, recupera la caja negra. Necesitamos saber qué ha pasado aquí.']
    ],
    contact: [
      ['sistema', 'Firma desconocida aproximándose'],
      ['ofelia', 'Es una de las cápsulas de emergencia, confirme Capitán Lendin'],
      ['piloto', 'Eso parece, trataré de establecer comunicación'],
      ['sistema', 'Aviso: Colisión inminente con objeto, en 10..., 9...'],
      
      ['piloto', 'Comandante, el objeto empezó a acelerar a mi posición, ¡es mucho más grande que las cápsulas!'],
      ['ofelia', 'Recibio, esquive el asteroide y reanude la búsqueada'],
      ['piloto', '¡No es un asteroide! ¡Me persigue!'],
      ['sistema', 'Habilitando cañones, use clic izquierdo para disparar.']
    ],
    // Alternativa: el objeto toca al jugador en mitad del contacto (reemplaza el resto de líneas).
    contactHit: [
      ['piloto', '¡El objeto me atacó!', 1.6],
      ['sistema', 'Habilitando cañones, use clic izquierdo para disparar.']
    ],
    // Tras destruir al primer Strain: primero se escanean SUS restos y luego, con el segundo escaneo, toda el área.
    afterElite: [
      ['ofelia', 'Lendin, confirme estado'],
      ['piloto', 'Logré destruirlo, procedo a escanear...'],
    ],
    afterScan: [
      ['piloto', 'El objeto tenía incrustradas escombros de Alde, y una firma electromagnética partícular, enviando data'],
      ['ofelia', 'Piloto, escanee toda el área con énfasis en la firma, mis sensores detectan objetos similares en su zona']
    ],
    horde: [
      ['sistema', 'Radar activo. Contactos: 12... 48... 160... más de 300.'],
      ['piloto', 'Comandante... hay muchos más cerca, se dirigen hacia mi posición'],
      ['ofelia', 'Lo veo. Te daré el paquete de coordenadas para que retornes a Freyados. Sal de ahí.']
    ],
    flee: [
      ['ofelia', '¡Vienen hacia ti! ¡Muévete!'],
      ['ofelia', 'Utiliza SHIFT para un microimpulso.'],
    ],
    outro: [
      ['piloto', 'Paquetes recibidos, activado motor experimental de pulsos.'],
      ['ofelia', 'Recibido, mantenga la discreción sobre lo visto al llegar']
    ],
  },
  };
})();
