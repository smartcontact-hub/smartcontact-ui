import { type CasoDeHorario, type DetalleDeNodo, type HorarioDeNodo, type NodoVui, nodosDe, type ServicioVui, type TipoDeNodo } from './vui.model';

/*
 * Los servicios de ejemplo del Diseñador VUI. Los horarios son los de Repositorios (`horarios.semilla.mjs`, por su id):
 * 1 Horario general, 2 Turno de mañana, 3 Turno de tarde, 4 Turno de noche, 5 Fines de semana, 7 Emergencias 24/7,
 * 9 Postventa. Dos nodos traen un horario PROPIO (fase 1: se cambió en el nodo): el del restaurante, que partió del turno
 * de tarde, y el del taller, que abre el lunes a las 9:40 en vez de a las 9:00.
 */

let siguiente = 0;
const nodo = (tipo: TipoDeNodo, nombre: string, hijos: NodoVui[] = [], extra: Partial<NodoVui> = {}): NodoVui => ({
  id: `n${++siguiente}`,
  tipo,
  nombre,
  hijos,
  ...extra,
});

const enlazado = (horarioId: number, caso: CasoDeHorario = 'dentro'): HorarioDeNodo => ({ caso, horarioId, propio: null });

const rama = (nombre: string, hijos: NodoVui[] = []): NodoVui => nodo('rama', nombre, hijos);
const marcador = (nombre: string, horario: HorarioDeNodo | null, hijos: NodoVui[] = [], extra: Partial<NodoVui> = {}): NodoVui =>
  nodo('marcador', nombre, hijos, { horario, frases: [], tecla: null, origenes: [], ...extra });
const locucion = (nombre: string, texto: string, hijos: NodoVui[] = []): NodoVui => nodo('locucion', nombre, hijos, { texto });
const transferir = (nombre: string, destino: string): NodoVui => nodo('transferencia', nombre, [], { destino });
const reconocer = (nombre: string, hijos: NodoVui[]): NodoVui => nodo('reconocimiento', nombre, hijos);
const intencion = (nombre: string, hijos: NodoVui[] = []): NodoVui => nodo('intencion', nombre, hijos);
const colgar = (): NodoVui => nodo('colgar', 'Colgar');

/*
 * Los nodos con la acción y las pestañas de producción (DD-305): los lee el clon del diseñador. Un destino se escribe con
 * el nombre del nodo al que salta (`a('Despedida')`) y se cambia por su id al acabar el flujo: vale el más cercano,
 * buscando desde el propio nodo hacia arriba, como se lee el árbol.
 */
const a = (nombre: string): string => `@${nombre}`;

const conDetalle = (tipo: TipoDeNodo, nombre: string, hijos: NodoVui[], detalle: DetalleDeNodo, extra: Partial<NodoVui> = {}): NodoVui =>
  nodo(tipo, nombre, hijos, { ...extra, detalle });

/** AI que reconoce intenciones: su pregunta, sus salidas y a qué nodo lleva cada intención. */
const ia = (nombre: string, pregunta: string, hijos: NodoVui[], intenciones: [string, string][], variablesIa: string[] = []): NodoVui =>
  conDetalle('reconocimiento', nombre, hijos, {
    accion: 'ai',
    locucion: { texto: pregunta },
    intenciones: intenciones.map(([texto, destino]) => ({ texto, destino })),
    variablesIa,
  });

/** Salto a otro nodo, con lo que se dice antes de saltar. */
const salto = (nombre: string, destino: string, texto = '', hijos: NodoVui[] = []): NodoVui =>
  conDetalle('rama', nombre, hijos, {
    accion: 'salto',
    salto: { condiciones: [{ tipo: 'Salto a nodo', destino, locucion: !!texto, modo: 'texto', texto }] },
  });

/** Salto que decide por el número que llama (Condiciones › Origen). */
const porOrigen = (nombre: string, origenes: [string, string, string][], hijos: NodoVui[]): NodoVui =>
  conDetalle('rama', nombre, hijos, {
    accion: 'salto',
    origenes: origenes.map(([familia, origen, descripcion]) => ({ familia, origen, descripcion })),
    salto: { condiciones: [{ tipo: 'Salto a nodo', destino: hijos[0] ? hijos[0].id : '', locucion: false, modo: 'texto', texto: '' }] },
  });

/** Pasar con una cola del ACD (acción Aed de producción). */
const aed = (nombre: string, cola: string, aviso = '', siNoAtiende = ''): NodoVui =>
  conDetalle('transferencia', nombre, [], { accion: 'aed', locucion: { texto: aviso }, aed: { aed: cola, noDisponible: siNoAtiende } }, { destino: cola });

/** Transferir a un teléfono o a una cola (acción Transferencia de producción). */
const llamarA = (nombre: string, destinos: [('telefono' | 'cola'), string, number][], siFalla = '', aviso = ''): NodoVui =>
  conDetalle('transferencia', nombre, [], {
    accion: 'transferencia',
    locucion: { texto: aviso },
    transfer: {
      distribucion: 'secuencial',
      destinos: destinos.map(([tipo, destino, espera], i) => ({ tipo, destino, espera: String(espera), orden: String(i + 1) })),
      ocupado: siFalla,
      noResponde: siFalla,
      otro: siFalla,
    },
  });

/** Pedir datos a quien llama: las variables (las obligatorias, marcadas) y adónde va si las da o si se agotan los intentos. */
const pedir = (nombre: string, pregunta: string, variables: [string, boolean][], siOk: string, siError: string, hijos: NodoVui[] = []): NodoVui =>
  conDetalle('reconocimiento', nombre, hijos, {
    accion: 'variables',
    locucion: { texto: pregunta },
    variables: {
      lista: variables.map(([v, obligatoria]) => ({ nombre: v, obligatoria })),
      salidas: [
        { causa: 'Salto OK captura', destino: siOk },
        { causa: 'Error de exceso de intentos', destino: siError },
      ],
    },
  });

/** Una locución con su texto, de las de «Solo locución». */
const decir = (nombre: string, texto: string, hijos: NodoVui[] = []): NodoVui =>
  conDetalle('locucion', nombre, hijos, { accion: 'locucion', locucion: { texto } }, { texto });

/** Los tres saltos de toda AI de producción: error, silencio y sin coincidencia. */
const saltosDeAi = (pregunta: string, siFalla: string): NodoVui[] => [
  salto('Error', siFalla, 'Perdone, ha habido un error. Le paso con una persona.'),
  salto('Silencio', a(pregunta), 'Perdone, no le he oído.'),
  salto('Sin coincidencia', a(pregunta), 'Perdone, no le he entendido. ¿Me lo puede decir de otra forma?'),
];

/** El flujo de reservas de un restaurante, como el de producción: AI con sus saltos, transferencias y la captura de datos. */
function reservas(sala: string, telefono: string): NodoVui[] {
  return [
    ia(
      'Intenciones de reserva',
      '¿En qué le podemos ayudar?',
      [
        ...saltosDeAi('Intenciones de reserva', a('Pasar con la sala')),
        llamarA('Llamar al restaurante', [['telefono', telefono, 60]], a('Pasar con la sala')),
        aed('Pasar con la sala', sala, 'Le paso con la sala.', a('Restaurante ocupado')),
        pedir(
          'Nueva reserva',
          'Perfecto. ¿Para cuántas personas, qué día y a qué hora?',
          [
            ['Comensales', true],
            ['Fecha_reserva', true],
            ['Hora_reserva', true],
            ['Zona_reserva', true],
            ['Trona', false],
            ['Carrito', false],
          ],
          a('Datos personales'),
          a('KO reserva'),
          [
            pedir(
              'Datos personales',
              '¿A nombre de quién hago la reserva? Dígame también un teléfono de contacto.',
              [
                ['Nombre', true],
                ['Primer_Apellido', true],
                ['Segundo_Apellido', false],
                ['Teléfono', true],
              ],
              a('Alergias'),
              a('KO reserva'),
              [
                pedir('Alergias', '¿Alguno de los comensales tiene alguna alergia o intolerancia?', [['Alergia alimentaria', false]], a('OK reserva'), a('OK reserva')),
                decir(
                  'OK reserva',
                  'Le confirmamos su reserva a nombre de [Nombre|ai_entity] [Primer_Apellido|ai_entity], para [Comensales|ai_entity] en [Zona_reserva|ai_entity], el próximo [Fecha_reserva|ai_entity] a las [Hora_reserva|ai_entity].',
                  [
                    ia('¿Algo más?', '¿Le puedo ayudar en algo más?', [salto('Sí', a('Intenciones de reserva')), salto('No', a('Despedida'))], [
                      ['Sí', a('Sí')],
                      ['No', a('No')],
                    ]),
                  ],
                ),
                decir('KO reserva', 'No hemos podido completar su reserva. Le paso con la sala.', [aed('Pasar con la sala tras el error', sala)]),
                decir('Despedida', 'Gracias por su llamada. Le esperamos.', [colgar()]),
              ],
            ),
          ],
        ),
        decir('Información de alérgenos', 'Tenemos la carta de alérgenos en nuestra web. Si lo prefiere, le paso con la sala.', [aed('Consultar alérgenos', sala)]),
        decir('Restaurante ocupado', 'Ahora mismo no podemos atenderle. Vuelva a llamar en unos minutos.', [colgar()]),
      ],
      [
        ['Reservar mesa o pedir para llevar', a('Nueva reserva')],
        ['Hablar con la sala', a('Pasar con la sala')],
        ['Información de alérgenos', a('Información de alérgenos')],
        ['Llamar al restaurante', a('Llamar al restaurante')],
      ],
      ['Nombre', 'Primer_Apellido', 'Comensales', 'Trona'],
    ),
  ];
}

/** El pedido para llevar de la cafetería: AI, captura del pedido y su confirmación. */
function cafeteria(): NodoVui[] {
  return [
    ia(
      'Intenciones de la cafetería',
      'Bienvenido a la cafetería. ¿Quiere hacer un pedido para llevar o hablar con la barra?',
      [
        ...saltosDeAi('Intenciones de la cafetería', a('Hablar con la barra')),
        pedir(
          'Pedido para llevar',
          'Dígame qué quiere tomar y a qué hora pasará a recogerlo.',
          [
            ['Producto', true],
            ['Cantidad', true],
            ['Hora_recogida', true],
            ['Nombre', true],
          ],
          a('Pedido confirmado'),
          a('Pedido no confirmado'),
          [
            decir('Pedido confirmado', 'Su pedido estará listo a las [Hora_recogida|ai_entity] a nombre de [Nombre|ai_entity].', [colgar()]),
            decir('Pedido no confirmado', 'No he podido tomar su pedido. Le paso con la barra.', [aed('Pasar con la barra', 'Barra cafetería (4660)')]),
          ],
        ),
        aed('Hablar con la barra', 'Barra cafetería (4660)', 'Le paso con la barra.'),
      ],
      [
        ['Pedido para llevar', a('Pedido para llevar')],
        ['Hablar con la barra', a('Hablar con la barra')],
      ],
    ),
  ];
}

/** El triaje de incidencias: qué le pasa a quien llama y a qué equipo va. */
function triaje(): NodoVui[] {
  return [
    ia(
      'Qué le pasa',
      'Cuéntenos brevemente qué le ocurre.',
      [
        ...saltosDeAi('Qué le pasa', a('Pasar con soporte')),
        pedir(
          'Sin servicio',
          'Lo siento. ¿Me dice el código postal de la instalación?',
          [
            ['Código_postal', true],
            ['Teléfono', true],
          ],
          a('Avería masiva'),
          a('Pasar con soporte'),
          [
            decir('Avería masiva', 'Hay una avería en su zona. Estimamos resolverla en las próximas horas.', [colgar()]),
          ],
        ),
        decir('Avería de equipo', 'Vamos a reiniciar su equipo a distancia. No cuelgue.', [aed('Pasar con técnicos', 'Soporte técnico (4530)')]),
        aed('Pasar con soporte', 'Soporte técnico (4530)', 'Le paso con soporte técnico.', a('Soporte saturado')),
        decir('Soporte saturado', 'Todos nuestros técnicos están ocupados. Le llamaremos en cuanto sea posible.', [colgar()]),
      ],
      [
        ['Me he quedado sin servicio', a('Sin servicio')],
        ['El equipo no funciona', a('Avería de equipo')],
        ['Quiero hablar con un técnico', a('Pasar con soporte')],
      ],
    ),
  ];
}
/** Las tres salidas de todo reconocimiento, antes de sus intenciones. */
const salidas = (siNoEntiende: NodoVui[] = []): NodoVui[] => [
  rama('Error', siNoEntiende),
  rama('Silencio', [locucion('Repetir pregunta', 'Perdone, no le he oído. ¿Me lo puede repetir?')]),
  rama('Sin coincidencia', siNoEntiende),
];

const semana = (laborables: [number, number][], finde: [number, number][] = []) => [
  laborables,
  laborables,
  laborables,
  laborables,
  laborables,
  finde,
  finde,
];

const ATENCION = 'Atención general (4520)';

function flujo(nodos: NodoVui[]): NodoVui {
  return rama('Principal', nodos);
}

function servicios(): ServicioVui[] {
  siguiente = 0;
  return [
    {
      id: 1,
      numero: '911234567',
      name: 'Atención al cliente',
      flujo: flujo([
        locucion('Bienvenida', 'Bienvenido al servicio de atención al cliente. Esta llamada puede ser grabada.'),
        marcador('En horario de atención', enlazado(1, 'dentro'), [
          reconocer('Menú principal', [
            ...salidas([transferir('Pasar con un agente', ATENCION)]),
            intencion('Facturas', [
              locucion('Aviso de facturas', 'Le paso con el departamento de facturación.'),
              transferir('Transferir a facturación', 'Facturación (4521)'),
            ]),
            intencion('Averías', [transferir('Transferir a soporte técnico', 'Soporte técnico (4530)')]),
            intencion('Hablar con un agente', [transferir('Transferir a atención general', ATENCION)]),
          ]),
        ]),
        marcador('Guardia de averías', enlazado(4, 'dentro'), [
          locucion('Aviso de guardia', 'Está llamando fuera de nuestro horario. Le atiende el equipo de guardia.'),
          transferir('Transferir a la guardia', 'Guardia técnica (4540)'),
        ]),
        marcador('Fuera de horario', enlazado(1, 'fuera'), [
          locucion('Aviso de horario', 'Nuestro horario es de lunes a viernes, de 9:00 a 18:00. Gracias por su llamada.'),
          colgar(),
        ]),
      ]),
    },
    {
      id: 2,
      numero: '900101202',
      name: 'Reservas restaurante',
      flujo: flujo([
        marcador(
          'Horario de reservas',
          {
            caso: 'dentro',
            horarioId: 3,
            // Partió del turno de tarde y se ajustó en el nodo: comidas y cenas, y el lunes cerrado.
            propio: {
              semana: [[], ...semana([[780, 960], [1200, 1410]]).slice(1, 5), [[780, 960], [1200, 1440]], [[780, 960]]],
              festivos: [1],
            },
          },
          reservas('Reservas sala (4650)', '932 001 122'),
        ),
        marcador('Restaurante cerrado', enlazado(3, 'fuera'), [
          locucion('Aviso de cierre', 'Ahora mismo el restaurante está cerrado. Puede reservar en nuestra web.'),
          colgar(),
        ]),
      ]),
    },
    {
      id: 3,
      numero: '932345678',
      name: 'Postventa Barcelona',
      flujo: flujo([
        locucion('Bienvenida', 'Bienvenido al servicio de postventa.'),
        marcador('Atención de postventa', enlazado(9, 'dentro'), [
          reconocer('Motivo de la llamada', [
            ...salidas([transferir('Pasar con postventa', 'Postventa (4601)')]),
            intencion('Estado de un pedido', [transferir('Transferir a pedidos', 'Postventa (4601)')]),
            intencion('Devoluciones', [transferir('Transferir a devoluciones', 'Devoluciones (4602)')]),
          ]),
        ]),
        marcador('Fuera de horario', enlazado(9, 'fuera'), [
          locucion('Aviso de horario', 'Le atendemos de lunes a jueves de 9:00 a 18:00 y los viernes hasta las 15:00.'),
          colgar(),
        ]),
      ]),
    },
    {
      id: 4,
      numero: '955012345',
      name: 'Citas de taller',
      flujo: flujo([
        marcador(
          'Horario del taller',
          {
            caso: 'dentro',
            horarioId: 1,
            // El general, con el lunes desde las 9:40: el taller abre más tarde ese día.
            propio: { semana: [[[580, 1080]], [[540, 1080]], [[540, 1080]], [[540, 1080]], [[540, 1080]], [], []], festivos: [1] },
          },
          [
            reconocer('Gestión de citas', [
              ...salidas([transferir('Pasar con el taller', 'Soporte taller (4655)')]),
              intencion('Pedir cita', [transferir('Transferir a citas', 'Soporte taller (4655)')]),
              intencion('Recoger el vehículo', [locucion('Horario de recogida', 'Puede recoger su vehículo hasta las 18:00.')]),
            ]),
          ],
        ),
        marcador('Resto de llamadas', null, [
          locucion('Taller cerrado', 'El taller está cerrado. Llámenos de lunes a viernes.'),
          colgar(),
        ]),
      ]),
    },
    {
      id: 5,
      numero: '902202303',
      name: 'Emergencias técnicas',
      flujo: flujo([
        marcador('Guardia permanente', enlazado(7, 'dentro'), [
          locucion('Aviso de grabación', 'Esta llamada se graba para garantizar la calidad del servicio.'),
          transferir('Transferir a la guardia', 'Guardia técnica (4540)'),
        ]),
      ]),
    },
    {
      id: 6,
      numero: '910500600',
      name: 'Información general',
      flujo: flujo([
        locucion('Bienvenida', 'Gracias por llamar. Le pasamos con un agente.'),
        transferir('Transferir a atención general', ATENCION),
      ]),
    },
    {
      id: 7,
      numero: '933210987',
      name: 'Atención en catalán',
      flujo: flujo([
        marcador('En horario de atención', enlazado(1, 'dentro'), [transferir('Transferir a atención', 'Atenció al client (4525)')]),
        marcador('Fuera de horario', enlazado(1, 'fuera'), [
          locucion('Aviso de horario', 'El nostre horari és de dilluns a divendres, de 9:00 a 18:00.'),
          colgar(),
        ]),
      ]),
    },
    {
      id: 8,
      numero: '914560789',
      name: 'Altas y contratación',
      flujo: flujo([
        marcador('Turno comercial', enlazado(2, 'dentro'), [
          reconocer('Qué quiere contratar', [
            ...salidas([transferir('Pasar con ventas', 'Ventas (4560)')]),
            intencion('Contratar fibra', [transferir('Transferir a ventas', 'Ventas (4560)')]),
            intencion('Portabilidad', [transferir('Transferir a portabilidad', 'Portabilidad (4561)')]),
          ]),
        ]),
        marcador('Fuera de turno', enlazado(2, 'fuera'), [
          locucion('Aviso de turno', 'Nuestro equipo comercial le atiende de 7:00 a 15:00.'),
          colgar(),
        ]),
      ]),
    },
    {
      id: 9,
      numero: '917000111',
      name: 'Atención fin de semana',
      flujo: flujo([
        marcador('Sábados y domingos', enlazado(5, 'dentro'), [transferir('Transferir a fin de semana', 'Fin de semana (4570)')]),
      ]),
    },
    {
      // La centralita de un grupo, del tamaño de las de producción: decide por el número que llama y reparte entre
      // los servicios de sus empresas, cada uno con su flujo.
      id: 10,
      numero: '917945449',
      name: 'Centralita del grupo',
      flujo: flujo([
        decir('Bienvenida del grupo', 'Bienvenido. Esta llamada puede ser grabada para mejorar nuestro servicio.'),
        porOrigen('¿Llama una empresa cliente?', [['Prefijo', '91', 'Fijos de Madrid'], ['Prefijo', '93', 'Fijos de Barcelona']], [
          marcador('Empresas', null, [
            ia(
              'Menú de empresas',
              '¿Llama por una factura, por una incidencia o para contratar algo nuevo?',
              [
                ...saltosDeAi('Menú de empresas', a('Atención a empresas')),
                aed('Facturación de empresas', 'Facturación (4521)', 'Le paso con facturación.'),
                aed('Ventas a empresas', 'Ventas (4560)', 'Le paso con el equipo comercial.'),
                llamarA('Gestor de cuenta', [['telefono', '910 223 344', 30], ['cola', 'Atención general (4520)', 60]], a('Atención a empresas')),
                aed('Atención a empresas', 'Atención general (4520)'),
              ],
              [
                ['Tengo una duda con una factura', a('Facturación de empresas')],
                ['Quiero contratar', a('Ventas a empresas')],
                ['Quiero hablar con mi gestor', a('Gestor de cuenta')],
              ],
            ),
          ]),
        ]),
        porOrigen('¿Llama desde México?', [['Internacional', '+52', 'México']], [
          marcador('México', null, [
            decir('Bienvenida México', 'Bienvenido. En un momento le atiende nuestro equipo en México.'),
            aed('Atención México', 'Atención México (4590)', '', a('Fuera de turno en México')),
            decir('Fuera de turno en México', 'Nuestro equipo en México le atiende de 8:00 a 17:00, hora local.', [colgar()]),
          ]),
        ]),
        porOrigen('¿Llama un proveedor?', [['Prefijo', '96', 'Proveedores de Valencia']], [
          marcador('Proveedores', null, [
            ia(
              'Pedidos y albaranes',
              '¿Llama por un pedido, por un albarán o por un pago?',
              [
                ...saltosDeAi('Pedidos y albaranes', a('Pasar con compras')),
                pedir('Número de pedido', 'Dígame el número de pedido, por favor.', [['Número_pedido', true]], a('Pasar con compras'), a('Pasar con compras')),
                aed('Pasar con compras', 'Compras (4580)'),
                aed('Pasar con pagos', 'Pagos a proveedores (4581)'),
              ],
              [
                ['Un pedido', a('Número de pedido')],
                ['Un albarán', a('Pasar con compras')],
                ['Un pago', a('Pasar con pagos')],
              ],
            ),
          ]),
        ]),
        marcador('Servicios del grupo', null, [
          marcador('Ley SAC', null, [
            decir('Aviso Ley SAC', 'Le informamos de que tiene derecho a ser atendido por una persona. Diga «persona» en cualquier momento.'),
            ia(
              'Motivo de la reclamación',
              '¿Cuál es el motivo de su reclamación?',
              [
                ...saltosDeAi('Motivo de la reclamación', a('Pasar con reclamaciones')),
                pedir(
                  'Datos de la reclamación',
                  'Dígame su nombre y el número de pedido, si lo tiene.',
                  [
                    ['Nombre', true],
                    ['Número_pedido', false],
                    ['Motivo', true],
                  ],
                  a('Reclamación registrada'),
                  a('Pasar con reclamaciones'),
                  [decir('Reclamación registrada', 'Su reclamación queda registrada. Le responderemos en un plazo de quince días.', [colgar()])],
                ),
                aed('Pasar con reclamaciones', 'Reclamaciones (4610)', 'Le paso con una persona.'),
              ],
              [
                ['Quiero poner una reclamación', a('Datos de la reclamación')],
                ['Quiero hablar con una persona', a('Pasar con reclamaciones')],
              ],
            ),
          ]),
          marcador('Desborde de colas', null, [
            decir('Colas llenas', 'Todas nuestras líneas están ocupadas.'),
            ia(
              'Esperar o dejar recado',
              '¿Prefiere esperar o que le llamemos más tarde?',
              [
                ...saltosDeAi('Esperar o dejar recado', a('Transferir al desborde')),
                pedir('Dejar recado', 'Dígame un teléfono y el motivo de su llamada.', [['Teléfono', true], ['Motivo', false]], a('Le llamaremos'), a('Transferir al desborde'), [
                  decir('Le llamaremos', 'Gracias. Le llamaremos lo antes posible.', [colgar()]),
                ]),
                llamarA('Transferir al desborde', [['cola', 'Desborde (4599)', 120], ['telefono', '910 223 399', 60]], a('Dejar recado')),
              ],
              [
                ['Prefiero esperar', a('Transferir al desborde')],
                ['Que me llamen', a('Dejar recado')],
              ],
            ),
          ]),
          marcador('Reservas del restaurante', null, reservas('Reservas sala (4650)', '932 001 122')),
          marcador('Triaje de incidencias', null, triaje()),
          marcador('Información general', null, [
            decir('Horario y dirección', 'Estamos en la calle Mayor, 12. Abrimos de lunes a viernes de 9:00 a 18:00.'),
            ia('¿Algo más?', '¿Le puedo ayudar en algo más?', [salto('Sí', a('Pasar con atención')), salto('No', a('Despedida del grupo'))], [
              ['Sí', a('Sí')],
              ['No', a('No')],
            ]),
            aed('Pasar con atención', 'Atención general (4520)'),
          ]),
          marcador('Confirmación sí o no', null, [
            ia(
              'Confirmar la cita',
              'Tiene una cita mañana a las 10:00. ¿La confirma?',
              [
                ...saltosDeAi('Confirmar la cita', a('Pasar con citas')),
                salto('Sí', a('Cita confirmada')),
                salto('No', a('Cita anulada')),
                decir('Cita confirmada', 'Perfecto, su cita queda confirmada.', [colgar()]),
                decir('Cita anulada', 'De acuerdo, anulamos su cita. Le llamaremos para darle otra.', [colgar()]),
                aed('Pasar con citas', 'Citas (4620)'),
              ],
              [
                ['Sí', a('Sí')],
                ['No', a('No')],
              ],
            ),
          ]),
          marcador('Cafetería', null, cafeteria()),
        ]),
        marcador('Resto de llamadas', null, [
          aed('Atención general del grupo', 'Atención general (4520)', 'Le pasamos con un agente.', a('Despedida del grupo')),
          decir('Despedida del grupo', 'Gracias por llamar. Hasta pronto.', [colgar()]),
        ]),
      ]),
    },
  ];
}

/** Cambia cada destino escrito con su nombre (`a('…')`) por el id del nodo: el más cercano, del nodo hacia arriba. */
function resolverDestinos(raiz: NodoVui): NodoVui {
  const padres = new Map<string, NodoVui>();
  for (const n of nodosDe(raiz)) for (const h of n.hijos) padres.set(h.id, n);
  const buscarDesde = (desde: NodoVui, nombre: string): string => {
    for (let n: NodoVui | undefined = desde; n; n = padres.get(n.id)) {
      const hallado = nodosDe(n).find((x) => x.nombre === nombre);
      if (hallado) return hallado.id;
    }
    return '';
  };
  const resolver = (v: unknown, desde: NodoVui): unknown => {
    if (typeof v === 'string') return v.startsWith('@') ? buscarDesde(desde, v.slice(1)) : v;
    if (Array.isArray(v)) return v.map((x) => resolver(x, desde));
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, resolver(x, desde)]));
    return v;
  };
  const recorrer = (n: NodoVui): NodoVui => ({
    ...n,
    ...(n.detalle ? { detalle: resolver(n.detalle, n) as DetalleDeNodo } : {}),
    hijos: n.hijos.map(recorrer),
  });
  return recorrer(raiz);
}

export const SERVICIOS_VUI_SEMILLA: readonly ServicioVui[] = servicios().map((s) => ({ ...s, flujo: resolverDestinos(s.flujo) }));
