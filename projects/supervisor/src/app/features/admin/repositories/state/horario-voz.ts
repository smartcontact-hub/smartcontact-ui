import { nodosConHorario, type ServicioVui } from '@features/vui/state/vui.model';

/** Un sitio donde se usa un horario (`horario-usos.ts`). */
export interface ItemDeUso {
  readonly nombre: string;
  /** Etiquetas del sitio: los canales de un grupo, el producto de Voice. */
  readonly etiquetas: readonly string[];
  readonly grupoId?: number;
  /** A dónde lleva su nombre, si no es un grupo: el nodo del Diseñador VUI (rama experimental claude/vui-horarios, DD-303). */
  readonly enlace?: { readonly ruta: readonly (string | number)[]; readonly query: Readonly<Record<string, string>> };
}

/**
 * EN VOICE, UN HORARIO DEL REPOSITORIO SE CARGA en un nodo de IVR, en Click to Call o en Memory y queda unido a él: guardarlo
 * aquí le cambia las horas a todos los que lo cargaron. Si alguien lo edita en el nodo, el nodo se queda con su propia copia y
 * sale de esta lista (como las tipificaciones). Los nodos de IVR son los del Diseñador VUI (DD-303); Click to Call y Memory no
 * tienen pantalla en el prototipo: cada horario recibe, por su id, una lista de EJEMPLO para ver cómo se refleja. Los grupos, en
 * cambio, son los de verdad (DD-252).
 */
const SITIOS_DE_VOZ: readonly (readonly [string, string])[] = [
  ['IVR › Atención al cliente › Fuera de horario', 'IVR'],
  ['IVR › Reservas › Bienvenida', 'IVR'],
  ['Click to Call › Web de reservas', 'Click to Call'],
  ['IVR › Centralita › Desvío a guardia', 'IVR'],
  ['Memory › Recordatorio de citas', 'Memory'],
  ['IVR › Incidencias › Menú principal', 'IVR'],
  ['Click to Call › Tienda online', 'Click to Call'],
  ['IVR › Ventas › Horario comercial', 'IVR'],
];

/** Los sitios de Voice de EJEMPLO de un horario, sin los de IVR: esos salen del Diseñador VUI. */
export function sitiosDeVozDeEjemplo(id: number): ItemDeUso[] {
  return Array.from({ length: (id * 3) % 5 }, (_, k) => SITIOS_DE_VOZ[(id + k * 3) % SITIOS_DE_VOZ.length])
    .filter(([, producto]) => producto !== 'IVR')
    .map(([nombre, producto]) => ({ nombre, etiquetas: [producto] }));
}

/**
 * Los nodos del Diseñador VUI que siguen a un horario: «IVR › Servicio › Nodo», con enlace al nodo. Los que lo cambiaron en el
 * nodo (propios, fase 1) no cuentan: lo que cambie aquí ya no les llega.
 */
export function nodosDelVui(id: number, servicios: readonly ServicioVui[]): ItemDeUso[] {
  return servicios.flatMap((s) =>
    nodosConHorario(s)
      .filter((n) => n.horario!.horarioId === id && !n.horario!.propio)
      .map((n) => ({ nombre: `IVR › ${s.name} › ${n.nombre}`, etiquetas: ['IVR'], enlace: { ruta: ['/vui-designer', s.id], query: { nodo: n.id } } })),
  );
}

/**
 * Los sitios de Voice de un horario: los nodos del Diseñador VUI y los de ejemplo de Click to Call y Memory. Aquí, y no en
 * `horario-usos.ts`, para que el diálogo de eliminar (`HorarioUsoService`) los cuente sin un import circular.
 */
export function sitiosDeVoz(id: number, servicios: readonly ServicioVui[]): ItemDeUso[] {
  return [...nodosDelVui(id, servicios), ...sitiosDeVozDeEjemplo(id)];
}
