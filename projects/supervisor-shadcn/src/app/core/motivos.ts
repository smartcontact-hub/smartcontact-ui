/** Por qué llama la gente. Cada motivo es de un grupo y trae una conversación de ejemplo, en el orden en que se dijo. */
export type Voz = 'c' | 'a';
export interface Motivo {
  readonly id: string;
  readonly nombre: string;
  readonly cola: number;
  readonly peso: number;
  /** Cuántas de cada cien acaban con el cliente enfadado. */
  readonly enfado: number;
  readonly resumen: string;
  readonly cierre: string;
  readonly dialogo: readonly (readonly [Voz, string])[];
}

const m = (id: string, nombre: string, cola: number, peso: number, enfado: number, resumen: string, cierre: string, ...dialogo: [Voz, string][]): Motivo => ({
  id, nombre, cola, peso, enfado, resumen, cierre, dialogo,
});

export const MOTIVOS: readonly Motivo[] = [
  m('estado', 'Saber cómo va un pedido', 1, 34, 8, 'Pregunta por un pedido que no le ha llegado.', 'Se le da la fecha de entrega y el enlace de seguimiento.',
    ['c', 'Hola, pedí un router el lunes y todavía no sé nada.'], ['a', 'Lo miro ahora mismo. ¿Me dice el número de pedido o su DNI?'], ['c', 'El pedido es el 40218.'],
    ['a', 'Aquí está. Salió ayer del almacén y llega mañana por la mañana.'], ['c', 'Ah, pues nadie me había avisado.'], ['a', 'Le mando ahora el enlace de seguimiento por SMS, así lo ve usted.'], ['c', 'Perfecto, gracias.']),
  m('datos', 'Cambiar sus datos', 1, 18, 3, 'Se ha mudado y quiere cambiar la dirección de contacto.', 'Dirección cambiada en la misma llamada.',
    ['c', 'Buenos días, me he mudado y quería cambiar la dirección.'], ['a', 'Claro. ¿Me confirma su nombre completo y la dirección nueva?'], ['c', 'Calle del Olmo, 14, segundo B, en Getafe.'],
    ['a', 'Cambiada. ¿Se lleva también la línea de fibra a la casa nueva?'], ['c', 'Eso todavía no lo sé, ya les llamaré.'], ['a', 'Sin problema, queda anotado.']),
  m('queja', 'Quejarse de la atención', 1, 12, 62, 'Ha llamado varias veces por lo mismo y nadie le ha dado una solución.', 'Se le pide disculpas y se abre una reclamación.',
    ['c', 'Es la tercera vez que llamo esta semana y cada uno me dice una cosa distinta.'], ['a', 'Lamento mucho lo que ha pasado. Cuénteme desde el principio y lo cierro yo.'], ['c', 'Ya se lo conté ayer a su compañero, y anteayer a otra persona.'],
    ['a', 'Tiene razón, aquí veo las dos llamadas. Le prometieron un abono que no se hizo.'], ['c', 'Exacto. ¿Y ahora qué, vuelvo a llamar mañana?'], ['a', 'No. Lo dejo hecho ahora y le llamo yo el jueves para confirmarlo.'], ['c', 'A ver si es verdad.']),
  m('cobro', 'Un cobro que no reconoce', 2, 31, 41, 'Le han cobrado 45,50 € de más y no entiende por qué.', 'Terminó su promoción. Se le aplica una bonificación de tres meses.',
    ['c', 'Me han cobrado cuarenta y cinco euros de más este mes.'], ['a', 'Déjeme ver la factura. Ha terminado la promoción de bienvenida.'], ['c', 'Nadie me avisó de que se acababa.'],
    ['a', 'El aviso iba en la factura anterior, en la segunda página.'], ['c', '¿Y quién lee la segunda página? Me parece fatal.'], ['a', 'Lo entiendo. Le aplico un veinte por ciento menos durante tres meses.'], ['c', 'Bueno, así sí. Pero avisen antes.']),
  m('duplicado', 'Un duplicado de la factura', 2, 24, 2, 'Necesita la factura de noviembre para su gestoría.', 'Factura enviada por correo durante la llamada.',
    ['c', 'Necesito la factura de noviembre, que me la pide la gestoría.'], ['a', 'Se la envío al correo que tenemos. ¿Sigue siendo el mismo?'], ['c', 'Sí, el mismo.'], ['a', 'Enviada. También las tiene todas en su área de cliente.'], ['c', 'Ah, no lo sabía. Gracias.']),
  m('pago', 'Cambiar la forma de pago', 2, 15, 5, 'Quiere cambiar la cuenta en la que se le cobra.', 'Cuenta cambiada. Se aplica desde el próximo recibo.',
    ['c', 'He cambiado de banco y quiero que me cobren en la cuenta nueva.'], ['a', 'Le mando un enlace seguro para que la escriba usted. No me la dicte por teléfono.'], ['c', 'Vale, me ha llegado. Ya está puesta.'], ['a', 'La veo. El próximo recibo ya va a la cuenta nueva.']),
  m('aplazar', 'Aplazar un pago', 2, 10, 16, 'No puede pagar la factura este mes y pide aplazarla.', 'Pago dividido en dos plazos sin recargo.',
    ['c', 'Este mes voy justo. ¿Podría pagar la factura en dos veces?'], ['a', 'Sí. La mitad ahora y la otra mitad el día 20, sin recargo.'], ['c', 'Me haría un favor enorme.'], ['a', 'Hecho. Le llega la confirmación por SMS.']),
  m('conexion', 'Se ha quedado sin conexión', 3, 36, 37, 'Lleva dos días sin internet en casa.', 'Avería de zona. Se le avisará por SMS cuando se resuelva.',
    ['c', 'Llevo dos días sin internet. He reiniciado el router mil veces.'], ['a', 'Hay una avería en su zona desde el martes. No es su router.'], ['c', '¿Y por qué no me lo han dicho? Yo trabajo desde casa.'],
    ['a', 'Tendríamos que haberle avisado. Le activo datos ilimitados en el móvil mientras tanto.'], ['c', 'Eso me sirve. ¿Cuándo estará arreglado?'], ['a', 'La previsión es hoy antes de las ocho. Le mando un SMS cuando vuelva.']),
  m('lento', 'Internet va lento', 3, 22, 21, 'La conexión va lenta en las habitaciones del fondo.', 'Se cambia el canal del wifi y se le ofrece un repetidor.',
    ['c', 'En el salón va bien, pero en el dormitorio no carga nada.'], ['a', 'Lo estoy midiendo. Al router le llega bien, es el wifi.'], ['c', '¿Y qué puedo hacer?'], ['a', 'Le cambio el canal desde aquí. Pruebe ahora.'], ['c', 'Algo mejor, sí.'], ['a', 'Si se queda corto, un repetidor lo resuelve. Se lo dejo apuntado.']),
  m('router', 'Instalar el router', 3, 17, 7, 'Ha recibido el router y no sabe conectarlo.', 'Router instalado durante la llamada.',
    ['c', 'Me ha llegado el router y no sé dónde va cada cable.'], ['a', 'Lo hacemos juntos. Busque el cable verde, el finito.'], ['c', 'Lo tengo.'], ['a', 'Ese va a la roseta de la pared. Ahora enciéndalo y espere dos minutos.'], ['c', 'Ya están las luces fijas. ¡Funciona!']),
  m('averia', 'La avería sigue sin arreglar', 3, 11, 71, 'El técnico no se presentó y es la segunda vez.', 'Visita nueva para mañana a primera hora, con aviso previo.',
    ['c', 'El técnico tenía que venir ayer y no apareció nadie.'], ['a', 'Lo siento. Veo la visita marcada como ausente.'], ['c', '¿Ausente? Estuve en casa todo el día. Pedí la mañana libre.'],
    ['a', 'Le creo. Le reservo la primera de mañana, a las ocho, y le llama el técnico antes.'], ['c', 'Si mañana no viene nadie, me doy de baja.'], ['a', 'Me lo apunto y lo sigo yo personalmente.']),
  m('alta', 'Contratar', 4, 26, 2, 'Quiere contratar fibra y dos líneas de móvil.', 'Alta hecha. Instalación en 48 horas.',
    ['c', 'Quería información de fibra con dos móviles.'], ['a', 'Ahora mismo, seiscientos megas con dos líneas son treinta y nueve euros.'], ['c', '¿Con permanencia?'], ['a', 'Doce meses. Sin permanencia son cuarenta y cuatro.'], ['c', 'Me quedo con la primera.'], ['a', 'Perfecto, la instalamos pasado mañana.']),
  m('ampliar', 'Mejorar su tarifa', 4, 20, 3, 'Se queda sin datos antes de fin de mes.', 'Cambia a la tarifa de 50 GB por 3 € más.',
    ['c', 'Siempre me quedo sin datos la última semana.'], ['a', 'Por tres euros más pasa de veinte a cincuenta gigas.'], ['c', '¿Y cambia algo más?'], ['a', 'Nada más. Mismo número y sin permanencia nueva.'], ['c', 'Pues adelante.']),
  m('precios', 'Comparar precios', 4, 14, 9, 'Ha visto una oferta más barata y pregunta si se puede igualar.', 'Se le envía una propuesta por correo. Decide esta semana.',
    ['c', 'En la competencia me dan lo mismo por diez euros menos.'], ['a', '¿Me dice qué velocidad le ofrecen? A veces no es la misma.'], ['c', 'Trescientos megas.'], ['a', 'Usted tiene seiscientos. Le mando una propuesta con las dos opciones.'], ['c', 'Vale, la miro y les digo.']),
  m('pedircita', 'Pedir cita con el técnico', 5, 30, 4, 'Necesita que un técnico le cambie la roseta.', 'Cita el jueves de 9:00 a 11:00.',
    ['c', 'Necesito que venga un técnico, la roseta está rota.'], ['a', '¿Le viene bien el jueves entre las nueve y las once?'], ['c', 'El jueves, perfecto.'], ['a', 'Reservado. Le llega un recordatorio el día antes.']),
  m('cambiarcita', 'Cambiar la cita', 5, 21, 6, 'No puede estar en casa a la hora de la visita.', 'Cita cambiada al viernes por la tarde.',
    ['c', 'Mañana no voy a poder estar en casa para el técnico.'], ['a', 'La movemos. ¿Viernes por la tarde?'], ['c', 'A partir de las cinco, sí.'], ['a', 'Viernes de cinco a siete. Cambiada.']),
  m('precio', 'Se va por el precio', 6, 22, 28, 'Quiere darse de baja porque paga demasiado.', 'Se queda con un 30 % de descuento durante seis meses.',
    ['c', 'Quiero darme de baja. Pago sesenta euros y es una barbaridad.'], ['a', 'Lo entiendo. ¿Me deja mirar si podemos bajarlo antes de tramitarlo?'], ['c', 'Ya me lo han dicho otras veces.'], ['a', 'Puedo dejárselo en cuarenta y dos durante seis meses, por escrito.'], ['c', 'Por escrito, ¿eh?'], ['a', 'Se lo envío ahora, y si no le llega hoy, tramito la baja.']),
  m('servicio', 'Se va por el servicio', 6, 15, 76, 'Se da de baja tras tres averías en un mes.', 'Baja tramitada. No acepta ofertas.',
    ['c', 'Me doy de baja. Tres averías en un mes y nadie me llama.'], ['a', 'Siento que hayamos llegado a esto. ¿Hay algo que le haría quedarse?'], ['c', 'No. Ya lo tengo contratado con otros.'], ['a', 'De acuerdo. Se la tramito hoy y no tiene penalización.'], ['c', 'Solo faltaba.']),
  m('sinrespuesta', 'Reclamación sin respuesta', 7, 24, 66, 'Puso una reclamación hace tres semanas y no le han contestado.', 'Se le da un plazo por escrito: 48 horas.',
    ['c', 'Puse una reclamación hace tres semanas. Ni una llamada.'], ['a', 'La tengo delante. Está pendiente de facturación.'], ['c', 'Llevo tres semanas oyendo eso.'], ['a', 'La respuesta la tiene en cuarenta y ocho horas, y se lo mando por escrito.'], ['c', 'Si no, voy a Consumo.']),
  m('compensacion', 'Pedir una compensación', 7, 16, 38, 'Pide que le descuenten los días que estuvo sin servicio.', 'Abono de 18,20 € en la próxima factura.',
    ['c', 'Estuve cinco días sin línea y me han cobrado el mes entero.'], ['a', 'Le corresponde el descuento de esos días. Son dieciocho con veinte.'], ['c', '¿Tengo que hacer algo?'], ['a', 'Nada. Lo verá en la próxima factura.']),
  m('retraso', 'El pedido llega tarde', 8, 28, 33, 'El móvil que compró tenía que haber llegado el viernes.', 'Nuevo envío urgente sin coste.',
    ['c', 'El móvil tenía que llegar el viernes y estamos a miércoles.'], ['a', 'El transportista lo ha perdido. Le mando otro hoy.'], ['c', '¿Y cuándo llega ese?'], ['a', 'Mañana antes de las dos, sin coste.'], ['c', 'Eso espero.']),
  m('devolver', 'Devolver un producto', 8, 19, 8, 'El repetidor no le hace falta y quiere devolverlo.', 'Recogida a domicilio pedida.',
    ['c', 'Compré un repetidor y al final no lo necesito.'], ['a', 'Está en plazo. ¿Lo recogemos en casa?'], ['c', 'Sí, mejor.'], ['a', 'Pasan mañana. El dinero vuelve a su tarjeta en tres días.']),
  m('equivocado', 'Le ha llegado otra cosa', 8, 9, 44, 'Pidió un modelo y le ha llegado otro.', 'Cambio del producto y recogida a la vez.',
    ['c', 'Pedí el modelo negro y me ha llegado uno blanco y de otro tamaño.'], ['a', 'Ha sido un error nuestro. Le llevan el correcto y recogen ese a la vez.'], ['c', 'Lo necesitaba para hoy, era un regalo.'], ['a', 'Lo marco como urgente y le aplico un vale de diez euros.']),
  m('confirmar', 'Confirmar una visita', 9, 30, 2, 'Llamada para confirmar la visita del técnico de mañana.', 'Visita confirmada.',
    ['a', 'Le llamo para confirmar la visita del técnico de mañana a las diez.'], ['c', 'Sí, sí, aquí estaré.'], ['a', 'Perfecto. Le llamará media hora antes.']),
  m('encuesta', 'Preguntar qué tal fue', 9, 20, 5, 'Llamada para saber si la avería quedó resuelta.', 'Resuelta. Valora la atención con un 9.',
    ['a', 'Hola, le llamo por la avería de la semana pasada. ¿Quedó bien?'], ['c', 'Sí, el técnico fue muy amable.'], ['a', 'Me alegro. Del uno al diez, ¿qué nota nos pone?'], ['c', 'Un nueve.']),
];

const porId = new Map(MOTIVOS.map((x) => [x.id, x]));
export const motivo = (id: string): Motivo => porId.get(id) ?? MOTIVOS[0];
const porCola = new Map<number, readonly Motivo[]>();
export function motivosDe(cola: number): readonly Motivo[] {
  let lista = porCola.get(cola);
  if (!lista) {
    lista = MOTIVOS.filter((x) => x.cola === cola);
    if (!lista.length) lista = MOTIVOS.filter((x) => x.cola === 1);
    porCola.set(cola, lista);
  }
  return lista;
}
