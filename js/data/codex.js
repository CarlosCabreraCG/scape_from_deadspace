// Códice de enemigos (hangar). Una entrada se desbloquea con la primera baja de ese tipo.
// El orden es el de G.data.enemyOrder; los stats se leen de G.data.enemies.
G.data = G.data || {};

G.data.codex = {
  strain:    'Enjambre básico de los Incursores. Persigue a su presa y se destruye al impactar. Uno solo no es peligroso; cien sí.',
  strainMega: 'Strain mayor, cazador de naves rápidas: no se le deja atrás, encadena más embestidas y su golpe ralentiza.',
  espina:    'Disparador ligero que mantiene la distancia. Herido de muerte muta en un Strain frenético, más rápido y rojo.',
  cardo:     'Lanza esporas lentas que entorpecen los motores durante unos segundos. El boost las sacude.',
  hidra:     'Ráfagas de tres disparos. Su pulso disruptor, que se ve venir, apaga escudos, torreta y vants. Su melena de cilios se estira de golpe hacia ti o hacia donde vas: si te toca, te deja sin habilidades.',
  superHidra: 'Hidra colosal de cinco cabezas. Lanza cuatro cilios a la vez, largos como una estación: cuando se ilumine la melena, cambia de rumbo.',
  vortice:   'Abre un pozo que arrastra al centro a naves propias y aliadas: brutal al principio y más débil cada segundo. Cañones gemelos. Si muere, el pozo se cierra.',
  lumen:     'Haz continuo que apunta a donde estabas, no a donde estás. Muévete y fallará.',
  marcador:  'Marca su objetivo con un láser fino (los Strains cercanos son casi infalibles) y despliega Strains sin parar. Prioritario.',
  arpon:     'Cazador rápido: se te echa encima, te fija con un rayo guía que pasa de amarillo a rojo en un suspiro y te atrae. Rompe la línea de visión o salta.',
  sembrador: 'Deja minas explosivas, EMP, gravitatorias o de esporas. Se ven de cerca o con el escaneo.',
  parasito:  'Se adhiere al casco, ralentiza y corroe. Se suelta con boost, salto o escudo activo, o con la torreta y los vants.',
  megaParasito: 'Muerde los circuitos de disparo: cañones, misiles y rayo quedan mudos 1,5 s, una y otra vez. Hacen falta tres impulsos, con dos segundos entre cada uno, para arrancárselo. La torreta y los vants también lo alcanzan.',
  egida:     'Una coraza casi impenetrable... hasta que ayuda a los suyos: mientras da su escudo de luz a cuatro aliados queda indefensa. A veces levanta una cúpula hexagonal que hace inmune a todo lo de dentro: entra en ella y serán vulnerables.',
  medula:    'Cura a los aliados cercanos y huye de ti.',
  macroAcechador: 'Nodriza camuflada. Se coloca a tu espalda, se descubre un instante y suelta un enjambre de Acechadores. Ese instante, y los segundos siguientes, son tu oportunidad.',
  acechador: 'Invisible salvo de muy cerca o escaneado. Ataca por la espalda y se retira.',
  cirial:    'Kamikaze que se multiplica. Se detiene, expulsa cuatro o cinco esporas y vuelve a por ti; ellas incuban, crecen y hacen lo mismo, hasta la cuarta generación. Todos explotan, también si los matas cerca. Destruye al mayor cuanto antes.',
  strainElite: 'El primer Incursor que vio un humano. Un Strain cinco veces más resistente que no se deshace al embestir. ' +
    'Nadie sabe si es un líder o solo un explorador.',
  matrizEnjambre: 'Nodriza lenta que pare Strains sin descanso. Sus aberturas solo se abren al generar: es entonces cuando más daño recibe.',
  matrizArtillera: 'Nodriza con seis torretas de 60 de casco y un manto de cilios del que caen minas a su paso: no la sigas por detrás. Pare Espinas y Cardos: destruye primero las torretas y ataca cuando abra sus aberturas.',
  matrizFocal: 'Su haz da una vuelta completa cada diez segundos: hay que saltarlo, no huir de él. Cría Lumen y Marcadores.',
  matrizSembradora: 'Deja un rastro de minas a su paso y suelta Sembradores. No la persigas a ciegas: escanea (F) antes.',
  matrizSimbionte: 'Lleva una Égida pegada que reduce a la mitad el daño que recibe. Cría Parásitos y Acechadores.',
  legionario1: 'Vástago. Una nave "espejo" con la mitad de los medios de la tuya: imita nuestros cazas, y su piloto no existe. Vuela siempre tan rápido como tú y dispara a donde vas a estar: cambia de rumbo.',
  legionario2: 'Réplica. Copia la mejor nave que tengas, con sus mejoras, sus armas, sus habilidades y sus vants, y la blinda más que a un Vástago. Piensa: esquiva tus disparos, se retira a recuperar el escudo y se te echa encima cuando te ve débil.',
};

// Tipos que cuentan para la entrada de otro (las formas mutadas y los nombres antiguos).
G.data.codexAlias = { strainFrenetico: 'espina', bulbo: 'cirial' };
