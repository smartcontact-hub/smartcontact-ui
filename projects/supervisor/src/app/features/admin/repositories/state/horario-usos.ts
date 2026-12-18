import type { Group } from '@features/admin/groups/data/groups-data';
import type { ServicioVui } from '@features/vui/state/vui.model';

import { subcanalesConHorario } from './horario-uso.service';
import { type ItemDeUso, sitiosDeVoz } from './horario-voz';

/**
 * Los sitios donde se usa un horario, en el orden en que se enseñan: los grupos que atienden el chat con él y los sitios de Voice
 * que lo cargaron (fase 1, DD-302), con los nodos del Diseñador VUI (DD-303). Los calendarios salen: llegan con Calendarios, en la fase 2.
 */
export type TipoDeUso = 'grupos' | 'voz';

/** La clave de traducción de cada sitio (`repositories.horarios.uses.<clave>`). */
export const CLAVE_DE_USO: Readonly<Record<TipoDeUso, string>> = { grupos: 'groups', voz: 'voice' };

export type { ItemDeUso } from './horario-voz';

export interface UsoDeHorario {
  readonly tipo: TipoDeUso;
  readonly items: readonly ItemDeUso[];
}

/** Dónde se usa un horario: los grupos que lo tienen en un canal (con el canal) y los sitios de Voice. Solo los que lo usan. */
export function usosDelHorario(id: number | null, grupos: readonly Group[], servicios: readonly ServicioVui[] = []): readonly UsoDeHorario[] {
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
    { tipo: 'voz', items: sitiosDeVoz(id, servicios) },
  ];
  return usos.filter((u) => u.items.length > 0);
}
