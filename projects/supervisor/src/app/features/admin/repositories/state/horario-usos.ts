import type { Group } from '@features/admin/groups/data/groups-data';

import { subcanalesConHorario } from './horario-uso.service';

/** Los sitios donde se usa un horario, en el orden en que se enseñan. */
export type TipoDeUso = 'grupos' | 'calendarios';
export const TIPOS_DE_USO: readonly TipoDeUso[] = ['grupos', 'calendarios'];

/** El icono (Material Symbols) de cada sitio. */
export const ICONO_DE_USO: Readonly<Record<TipoDeUso, string>> = { grupos: 'groups', calendarios: 'calendar_month' };

/** La clave de traducción de cada sitio (`repositories.horarios.uses.<clave>`). */
export const CLAVE_DE_USO: Readonly<Record<TipoDeUso, string>> = { grupos: 'groups', calendarios: 'calendars' };

export interface ItemDeUso {
  readonly nombre: string;
  /** Etiquetas del sitio: los canales de un grupo, el ámbito de un calendario. */
  readonly etiquetas: readonly string[];
  readonly grupoId?: number;
}

export interface UsoDeHorario {
  readonly tipo: TipoDeUso;
  readonly items: readonly ItemDeUso[];
}

/**
 * Los calendarios aún no guardan qué horario usan: cada horario recibe, por su id, una lista de EJEMPLO (de 2 a 6) para ver cómo
 * se refleja. Los grupos, en cambio, son los de verdad: las mismas cifras que el aviso de borrar el horario (DD-252).
 */
const CALENDARIOS: readonly (readonly [string, string])[] = [
  ['Calendario laboral España', 'España'], ['Calendario Barcelona', 'Cataluña'], ['Calendario Madrid', 'Madrid'],
  ['Calendario México', 'México'], ['Calendario Colombia', 'Colombia'], ['Calendario de guardias', 'Interno'],
  ['Calendario de verano', 'Estacional'], ['Calendario de festivos', 'Festivos'], ['Calendario de campañas', 'Marketing'],
  ['Calendario Portugal', 'Portugal'],
];

function calendariosDeEjemplo(id: number): ItemDeUso[] {
  return Array.from({ length: 2 + ((id * 3) % 5) }, (_, k) => {
    const [nombre, ambito] = CALENDARIOS[(id + k * 3) % CALENDARIOS.length];
    return { nombre, etiquetas: [ambito] };
  });
}

/** Dónde se usa un horario: los grupos que lo tienen en un canal (con el canal) y los calendarios (de ejemplo). Solo los sitios que lo usan. */
export function usosDelHorario(id: number | null, grupos: readonly Group[]): readonly UsoDeHorario[] {
  if (id === null) return [];
  const mios = grupos.filter((g) => subcanalesConHorario(g).some((s) => s.id === id));
  const reales: ItemDeUso[] = mios.map((g) => ({
    nombre: g.name,
    grupoId: g.id,
    etiquetas: subcanalesConHorario(g)
      .filter((s) => s.id === id)
      .map((s) => (s.sub === 'chat' ? 'Web Chat' : 'WhatsApp')),
  }));
  const usos: UsoDeHorario[] = [
    { tipo: 'grupos', items: reales },
    { tipo: 'calendarios', items: calendariosDeEjemplo(id) },
  ];
  return usos.filter((u) => u.items.length > 0);
}
