// Bitácoras: textos de lore que se desbloquean con objetos opcionales. Se guardan en `data.logs` (G.Progress.bankSortie).
// PROVISIONAL: textos de relleno hasta que se escriban los definitivos. Aún no hay pantalla para leerlas.
G.data = G.data || {};

// Objeto del inventario de la salida -> id de bitácora que desbloquea.
G.data.logItems = { cajaNegra: 'alde' };

G.data.logs = {
  alde: {
    title: 'Bitácora del Módulo ALDE',
    text: 'PROVISIONAL. Registro recuperado de la caja negra del módulo de investigación ALDE, destruido mientras se alejaba de Freya II ' +
          'para las pruebas de motores de pulsos y partículas Axión.',
  },
};
