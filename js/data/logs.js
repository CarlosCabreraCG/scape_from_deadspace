// Bitácoras: textos de lore que se desbloquean con objetos opcionales. Se guardan en `data.logs` (G.Progress.bankSortie).
// Se leen en la pestaña BITÁCORAS del hangar. `hint`: cómo conseguirla (se ve mientras está bloqueada). \n separa párrafos.
G.data = G.data || {};

// Objeto del inventario de la salida -> id de bitácora que desbloquea.
G.data.logItems = { cajaNegra: 'alde' };

G.data.logs = {
  alde: {
    title: 'Bitácora del Módulo ALDE',
    hint: 'Recupera la caja negra de ALDE en "Señal perdida".',
    text: 'Registro recuperado de la caja negra del módulo de investigación ALDE.\n\n' +
          'ENTRADA 1. Nos alejamos de Freya II para probar el motor de pulsos lejos de la estación. Todo en orden.\n\n' +
          'ENTRADA 2. El radar marca un objeto que no figura en ninguna carta. Lo tomamos por un asteroide, pero corrige el rumbo cada vez que lo hacemos nosotros.\n\n' +
          'ENTRADA 3. Son más de uno. Golpean el casco y vuelven a por otra pasada. No responden a la radio.\n\n' +
          'ENTRADA 4. Si alguien encuentra esto: no vienen a hablar. [Fin del registro]',
  },
};
