import type { CasoDeHorario, HorarioDeNodo, NodoVui, ServicioVui, TipoDeNodo } from './vui.model';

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
          [
            reconocer('Intenciones de reserva', [
              ...salidas([transferir('Pasar con la sala', 'Reservas sala (4650)')]),
              intencion('Hacer reserva', [
                locucion('Reserva tomada', 'Perfecto, tomo nota de su reserva.', [
                  reconocer('Confirmación', [rama('Sí'), rama('No')]),
                ]),
              ]),
              intencion('Modificar reserva', [
                locucion('Reserva modificada', 'De acuerdo, cambio su reserva.', [
                  reconocer('Confirmación del cambio', [rama('Sí'), rama('No')]),
                ]),
              ]),
              intencion('Cancelar reserva', [
                locucion('Reserva cancelada', 'Su reserva queda cancelada.', [
                  reconocer('Confirmación de la cancelación', [rama('Sí'), rama('No')]),
                ]),
              ]),
            ]),
            locucion('Despedida', 'Gracias por llamar. Le esperamos.'),
          ],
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
  ];
}

export const SERVICIOS_VUI_SEMILLA: readonly ServicioVui[] = servicios();
