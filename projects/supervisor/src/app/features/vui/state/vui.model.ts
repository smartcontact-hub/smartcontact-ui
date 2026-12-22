import type { Semana } from '@features/admin/repositories/state/horarios.core.mjs';

/**
 * EL DISEÑADOR VUI: los servicios de voz (un número y su flujo) y los nodos del flujo, en árbol (rama experimental
 * claude/vui-horarios). Réplica del diseñador del Supervisor de producción, que hoy es un iframe del Voice antiguo, para
 * ver cómo entran ahí los horarios de Repositorios.
 *
 * Los tipos de nodo son los que se ven en su árbol: la rama (una salida: «Principal», «Error», «Sí»), el marcador (un
 * punto del flujo con condiciones: voz y teclas, horario, origen), el reconocimiento (lo que dice quien llama), la
 * intención reconocida, la locución, la transferencia a una cola del ACD y colgar.
 */
export type TipoDeNodo = 'rama' | 'marcador' | 'reconocimiento' | 'intencion' | 'locucion' | 'transferencia' | 'colgar';

/**
 * Cuándo pasa la llamada por el nodo: si llega dentro de las horas del horario, fuera de ellas o en fin de semana (el
 * tercer caso de Voice, visto en producción el 2026-12-22 y traído con su clon, DD-305).
 */
export type CasoDeHorario = 'dentro' | 'fuera' | 'finde';

/**
 * El horario de un nodo. Sale siempre de uno de Repositorios (`horarioId`); el día de la migración, cada horario que ya
 * tenía un nodo queda enlazado al suyo del repositorio, sin duplicarlo.
 *
 * Fase 1 (lo acordado con desarrollo el 2026-12-17): el nodo carga el horario del repositorio y, si se cambia en el nodo,
 * pasa a ser PROPIO de ese nodo (`propio`), como una tipificación cambiada en Voice: desde entonces lo que cambie en
 * Repositorios ya no le llega. Sin `propio`, el nodo sigue al repositorio en cascada.
 *
 * Si el horario del repositorio se elimina, los nodos se quedan con sus horas como propias y sueltan su id (`horarioId`
 * null, con `origen`): el siguiente horario que se cree heredaría ese id (DD-252, DD-302).
 *
 * Fase 2: el nodo solo elige el horario y lo enseña; se edita en Repositorios. `propio` no se usa.
 */
export interface HorarioDeNodo {
  readonly caso: CasoDeHorario;
  readonly horarioId: number | null;
  readonly propio: HorasPropias | null;
}

/**
 * Las horas de un nodo cambiadas en él. `origen`: el nombre del horario del que partió, si ya no está en el repositorio.
 * `nombre`: el de un horario creado en el propio nodo («Añadir horario» del clon, DD-305).
 */
export interface HorasPropias {
  readonly semana: Semana;
  readonly festivos: readonly number[];
  readonly origen?: string;
  readonly nombre?: string;
}

export interface NodoVui {
  readonly id: string;
  readonly tipo: TipoDeNodo;
  readonly nombre: string;
  readonly hijos: readonly NodoVui[];
  /**
   * Su condición de horario; `null`, sin ella (pasa a cualquier hora). En producción la tiene cualquier nodo
   * (Condiciones › Horarios); el diseñador del DS solo la enseña en los marcadores y el clon, en todos (DD-305).
   */
  readonly horario?: HorarioDeNodo | null;
  /** Marcador: lo que tiene que decir o marcar quien llama. */
  readonly frases?: readonly string[];
  readonly tecla?: string | null;
  /** Marcador: los prefijos del número que llama. */
  readonly origenes?: readonly string[];
  /** Locución: lo que se dice. */
  readonly texto?: string;
  /** Transferencia: la cola del ACD («Facturación (4521)»). */
  readonly destino?: string;
  /**
   * Lo que el clon del diseñador de producción (DD-305) guarda del nodo además de su nombre y su horario: la acción de
   * producción (`accion`: marcador, locucion, ai, salto, transferencia, aed, variables, colgar) y lo de cada pestaña
   * (locución, condiciones, AI, intenciones, salto, transferencia, AED, variables). Lo escribe y lo lee el clon
   * (`public/nvoice/nvoice.js`, `completar`); el diseñador del DS no lo usa.
   */
  readonly detalle?: DetalleDeNodo;
}

/** Ver `NodoVui.detalle`: forma libre, la del clon; solo se comprueba que sea un objeto que se pueda guardar. */
export type DetalleDeNodo = Readonly<Record<string, unknown>>;

/** Las acciones de producción, y el tipo de nodo del prototipo que mejor les cuadra (el árbol del DS lee el tipo). */
export const TIPO_POR_ACCION: Readonly<Record<string, TipoDeNodo>> = {
  marcador: 'marcador',
  locucion: 'locucion',
  ai: 'reconocimiento',
  salto: 'rama',
  transferencia: 'transferencia',
  aed: 'transferencia',
  variables: 'reconocimiento',
  colgar: 'colgar',
};

export interface ServicioVui {
  readonly id: number;
  /** El número de teléfono del servicio, sin espacios. */
  readonly numero: string;
  readonly name: string;
  readonly flujo: NodoVui;
}

/** Recorre el árbol, de arriba abajo. */
export function nodosDe(raiz: NodoVui): NodoVui[] {
  return [raiz, ...raiz.hijos.flatMap((h) => nodosDe(h))];
}

export function buscarNodo(raiz: NodoVui, id: string): NodoVui | null {
  return nodosDe(raiz).find((n) => n.id === id) ?? null;
}

/** El árbol con el nodo `id` cambiado. */
export function cambiarNodo(raiz: NodoVui, id: string, cambio: (n: NodoVui) => NodoVui): NodoVui {
  if (raiz.id === id) return cambio(raiz);
  let tocado = false;
  const hijos = raiz.hijos.map((h) => {
    const nuevo = cambiarNodo(h, id, cambio);
    if (nuevo !== h) tocado = true;
    return nuevo;
  });
  return tocado ? { ...raiz, hijos } : raiz;
}

/** El árbol con `nuevo` como último hijo del nodo `padreId`. */
export function anadirHijo(raiz: NodoVui, padreId: string, nuevo: NodoVui): NodoVui {
  return cambiarNodo(raiz, padreId, (p) => ({ ...p, hijos: [...p.hijos, nuevo] }));
}

/** El árbol sin el nodo `id` ni lo que cuelga de él. La raíz no se quita. */
export function quitarNodo(raiz: NodoVui, id: string): NodoVui {
  if (!raiz.hijos.length) return raiz;
  const hijos = raiz.hijos.filter((h) => h.id !== id).map((h) => quitarNodo(h, id));
  return hijos.length !== raiz.hijos.length || hijos.some((h, i) => h !== raiz.hijos[i]) ? { ...raiz, hijos } : raiz;
}

/** Los antepasados de un nodo, de la raíz a su padre: lo que hay que desplegar para verlo. */
export function caminoA(raiz: NodoVui, id: string): string[] | null {
  if (raiz.id === id) return [];
  for (const h of raiz.hijos) {
    const resto = caminoA(h, id);
    if (resto) return [raiz.id, ...resto];
  }
  return null;
}

/** Las colas del ACD a las que transfiere el flujo, sin repetir y en el orden en que aparecen. */
export function colasDe(servicio: ServicioVui): string[] {
  return [...new Set(nodosDe(servicio.flujo).flatMap((n) => (n.tipo === 'transferencia' && n.destino ? [n.destino] : [])))];
}

/** El siguiente id libre de nodo, contando todos los servicios: los ids no se repiten entre flujos. */
export function siguienteIdDeNodo(servicios: readonly ServicioVui[]): string {
  const max = Math.max(0, ...servicios.flatMap((s) => nodosDe(s.flujo).map((n) => Number(n.id.slice(1)) || 0)));
  return `n${max + 1}`;
}

/** Los nodos del flujo con condición de horario, sean del tipo que sean (DD-305). */
export function nodosConHorario(servicio: ServicioVui): NodoVui[] {
  return nodosDe(servicio.flujo).filter((n) => !!n.horario && (n.horario.horarioId !== null || !!n.horario.propio));
}
