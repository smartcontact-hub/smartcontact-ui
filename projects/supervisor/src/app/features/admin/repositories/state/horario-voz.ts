/** Un sitio donde se usa un horario (`horario-usos.ts`). */
export interface ItemDeUso {
  readonly nombre: string;
  /** Etiquetas del sitio: los canales de un grupo, el producto de Voice. */
  readonly etiquetas: readonly string[];
  readonly grupoId?: number;
}

/**
 * EN VOICE, UN HORARIO DEL REPOSITORIO SE CARGA en un nodo de IVR, en Click to Call o en Memory y queda unido a él: guardarlo
 * aquí le cambia las horas a todos los que lo cargaron. Si alguien lo edita en el nodo, el nodo se queda con su propia copia y
 * sale de esta lista (como las tipificaciones). El prototipo no tiene Voice: cada horario recibe, por su id, una lista de
 * EJEMPLO (de 0 a 4 sitios) para ver cómo se refleja. Los grupos, en cambio, son los de verdad (DD-252).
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

/**
 * Los sitios de Voice de EJEMPLO de un horario. Aquí, y no en `horario-usos.ts`, para que el diálogo de eliminar
 * (`HorarioUsoService`) los cuente sin un import circular.
 */
export function sitiosDeVozDeEjemplo(id: number): ItemDeUso[] {
  return Array.from({ length: (id * 3) % 5 }, (_, k) => {
    const [nombre, producto] = SITIOS_DE_VOZ[(id + k * 3) % SITIOS_DE_VOZ.length];
    return { nombre, etiquetas: [producto] };
  });
}
