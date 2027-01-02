import { hash } from '@features/simulador/centralita.core.mjs';

const NOMBRES = ['Alicia', 'Antonio', 'Blanca', 'Borja', 'Clara', 'Cristina', 'Diego', 'Dolores', 'Eduardo', 'Emilio', 'Eva', 'Francisco', 'Gabriel', 'Guillermo', 'Isabel', 'Joaquín', 'José Luis', 'Juan', 'Leticia', 'Lidia', 'Magdalena', 'Marta', 'Mercedes', 'Miguel', 'Mónica', 'Pedro', 'Pilar', 'Ramón', 'Rosa', 'Santiago', 'Sofía', 'Teresa', 'Verónica', 'Ximena'];
const APELLIDOS = ['Abad', 'Alonso', 'Arias', 'Barrios', 'Bravo', 'Caballero', 'Carrasco', 'Castro', 'Cortés', 'Domínguez', 'Fuentes', 'Gil', 'Giménez', 'Guerrero', 'Hidalgo', 'Iglesias', 'León', 'Lorenzo', 'Medina', 'Méndez', 'Montero', 'Mora', 'Moreno', 'Muñoz', 'Nieto', 'Pardo', 'Pascual', 'Peralta', 'Redondo', 'Rubio', 'Santana', 'Santos', 'Sanz', 'Soto', 'Suárez', 'Vargas', 'Vázquez', 'Vera'];

export interface Cliente {
  readonly id: number;
  readonly nombre: string;
  /** El teléfono va tapado: para revisar una conversación no hace falta verlo entero. */
  readonly telefono: string;
}
const TOTAL = 24000;
const vistos = new Map<number, Cliente>();

/** Cada contacto de la centralita, siempre la misma persona. Unos pocos llaman varias veces por semana. */
export function clienteDe(clave: string): Cliente {
  const h = hash(clave);
  // Un puñado de clientes llama mucho más que el resto, como en cualquier centro.
  const id = h % 100 < 7 ? h % 211 : h % TOTAL;
  let c = vistos.get(id);
  if (!c) {
    const g = hash(`cliente ${id}`);
    c = {
      id,
      nombre: `${NOMBRES[g % NOMBRES.length]} ${APELLIDOS[(g >>> 8) % APELLIDOS.length]}`,
      telefono: `6•• ••• ${String(100 + (g % 900))}`,
    };
    vistos.set(id, c);
  }
  return c;
}
