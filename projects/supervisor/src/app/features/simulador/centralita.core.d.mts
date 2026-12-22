/** Tipos del simulador de centralita (la lógica vive en `centralita.core.mjs`, DD-283). */

export type CanalSim = 'phone' | 'chat' | 'whatsapp' | 'email';
export type FamiliaSim = 'phone' | 'chat' | 'email';
export type PrioridadSim = 'Baja' | 'Media' | 'Alta' | 'Máxima';
export type Apertura = 'abierto' | 'fuera_de_horario' | 'dia_no_laborable';
export type EstadoDeContacto =
  | 'esperando'
  | 'en_curso'
  | 'atendida'
  | 'abandonada'
  | 'desbordada'
  | 'colgada'
  | 'fuera_de_horario';

export interface ColaSim {
  /** Cuántos caben esperando: fijo, o por agente conectado si `porAgente`. */
  readonly tamano: number;
  readonly porAgente: boolean;
  /** Segundos que espera una llamada entrante antes de desbordarse; 0 = sin tope. */
  readonly esperaMaxima: number;
  /** Segundos del nivel de servicio. */
  readonly nivelDeServicio: number;
}

export interface GrupoSim {
  readonly id: number;
  readonly nombre: string;
  readonly prioridad: PrioridadSim;
  /** Contactos de un laborable entero. Sin él, los de su prioridad (`VOLUMEN_POR_PRIORIDAD`). */
  readonly volumen?: number;
  readonly canales: readonly CanalSim[];
  readonly colas: Readonly<Record<FamiliaSim, ColaSim>>;
  /** El horario de atención de Web Chat y WhatsApp (id de Horarios); `null` = siempre. */
  readonly horarioDe: Readonly<{ chat: number | null; whatsapp: number | null }>;
}

export interface AgenteSim {
  readonly id: number;
  /** Disponible en Administración: el único estado que recibe conversaciones. */
  readonly disponible: boolean;
  readonly conectado: boolean;
}

export interface EnlaceSim {
  readonly agenteId: number;
  readonly grupoId: number;
  readonly familias: readonly FamiliaSim[];
  readonly activo: boolean;
}

export interface MundoSim {
  readonly grupos: readonly GrupoSim[];
  readonly agentes: readonly AgenteSim[];
  readonly enlaces: readonly EnlaceSim[];
}

export interface VersionDelMundo {
  /** Segundo del día desde el que manda. */
  readonly desde: number;
  readonly mundo: MundoSim;
}

export interface Catalogos {
  /** Pesos de cada intención y de cada tipificación, en el orden de sus nombres. */
  readonly intenciones: readonly number[];
  readonly tipificaciones: readonly number[];
}

export interface ContactoSim {
  readonly id: string;
  readonly cliente: string;
  readonly grupoId: number;
  readonly canal: CanalSim;
  readonly direccion: 'in' | 'out';
  /** Segundos desde las 0:00. */
  readonly llegada: number;
  readonly duracion: number;
  readonly post: number;
  readonly paciencia: number;
  readonly transferida: boolean;
  readonly intencion: number;
  readonly tipificacion: number;
  readonly estado: EstadoDeContacto;
  readonly motivo?: Apertura | 'cola_llena' | 'espera_maxima';
  readonly inicio: number | null;
  readonly fin: number | null;
  readonly agenteId: number | null;
  readonly rechazadaPor: readonly number[];
}

export interface AgenteDelDia {
  readonly id: number;
  readonly activos: readonly ContactoSim[];
  readonly ofrecidas: number;
  readonly atendidas: number;
  readonly rechazadas: number;
  readonly transferidas: number;
  readonly hablado: number;
}

export interface FotoDelDia {
  readonly dia: string;
  /** Último segundo simulado. */
  readonly hasta: number;
  readonly contactos: readonly ContactoSim[];
  readonly agentes: ReadonlyMap<number, AgenteDelDia>;
  readonly mundo: MundoSim;
}

export interface FiltroSim {
  readonly grupos?: readonly number[];
  readonly canales?: readonly CanalSim[];
  readonly direccion?: 'all' | 'in' | 'out';
  readonly agentes?: readonly number[];
  /** Cualquier otra condición (por ejemplo, el servicio del contacto). */
  readonly donde?: (contacto: ContactoSim) => boolean;
}

export interface ResumenSim {
  readonly enEspera: number;
  readonly enCurso: number;
  readonly total: number;
  readonly atendidas: number;
  readonly noAtendidas: number;
  readonly abandonadas: number;
  readonly desbordadas: number;
  readonly colgadas: number;
  readonly fueraDeHorario: number;
  readonly hablado: number;
  readonly post: number;
  readonly espera: number;
  readonly esperaAbandono: number;
  readonly nivelDeServicio: number | null;
  readonly nivelDeAtencion: number | null;
}

export interface CifrasDeAgente {
  readonly conversaciones: number;
  readonly atendidas: number;
  readonly rechazadas: number;
  readonly transferidas: number;
  readonly media: number;
  readonly activos: number;
}

export const SEGUNDOS_DEL_DIA: number;
export const FACTOR_DEL_DIA: readonly number[];
export const VOLUMEN_POR_PRIORIDAD: Readonly<Record<PrioridadSim, number>>;
export const CHATS_A_LA_VEZ: number;

export function hash(texto: string): number;
export function azar(semilla: number): () => number;
export function esDeSalida(nombre: string): boolean;

export function llegadasDe(args: {
  semilla: number;
  dia: string;
  diaDeLaSemana: number;
  grupo: GrupoSim;
  canal: CanalSim;
  catalogos: Catalogos;
}): readonly Omit<ContactoSim, 'estado' | 'inicio' | 'fin' | 'agenteId' | 'rechazadaPor'>[];

export function simularDia(args: {
  semilla: number;
  dia: string;
  /** 0 = lunes. */
  diaDeLaSemana: number;
  versiones: readonly VersionDelMundo[];
  hasta: number;
  horario: (grupoId: number, canal: 'chat' | 'whatsapp', segundo: number, mundo: MundoSim) => Apertura;
  catalogos: Catalogos;
}): FotoDelDia;

export function estadoEn(contacto: ContactoSim, segundo: number): EstadoDeContacto | null;
export function resumen(
  foto: FotoDelDia,
  filtro?: FiltroSim,
  segundo?: number,
  nivelDeServicio?: (grupoId: number, canal: CanalSim) => number,
): ResumenSim;
export function serie(foto: FotoDelDia, filtro: FiltroSim, clave: keyof ResumenSim, puntos?: number, paso?: number): number[];
export function pico(foto: FotoDelDia, filtro: FiltroSim): number;
export function delAgente(foto: FotoDelDia, agenteId: number, filtro?: FiltroSim): CifrasDeAgente;
export function recuento(foto: FotoDelDia, filtro: FiltroSim, campo: 'intencion' | 'tipificacion', n: number): number[];
export function enVivo(
  foto: FotoDelDia,
  filtro: FiltroSim,
  estado: 'esperando' | 'en_curso',
): readonly (ContactoSim & { readonly segundos: number })[];
