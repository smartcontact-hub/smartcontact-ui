import { inject, Injectable } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';

import { type ChatSubchannel, type Group, resolveGroup } from '@features/admin/groups/data/groups-data';
import { GroupsStore } from '@features/admin/groups/state/groups.store';
import { cambiarNodo, nodosConHorario } from '@features/vui/state/vui.model';
import { ServiciosVuiStore } from '@features/vui/state/vui.store';

import { sitiosDeVoz } from './horario-voz';
import { HorariosStore } from './horarios.store';

/** Los subcanales de un grupo que atienden con un horario de verdad: Web Chat activo y WhatsApp activo y con número. */
export function subcanalesConHorario(g: Group): readonly { readonly sub: ChatSubchannel; readonly id: number }[] {
  const ids = g.chat?.attendanceScheduleIds ?? {};
  const activos: ChatSubchannel[] = [];
  if (g.channels.includes('chat')) activos.push('chat');
  if (g.channels.includes('whatsapp') && resolveGroup(g).advanced.whatsappNumber) activos.push('whatsapp');
  return activos.flatMap((sub) => (typeof ids[sub] === 'number' ? [{ sub, id: ids[sub]! }] : []));
}

/**
 * DÓNDE SE USA UN HORARIO, AL BORRARLO (DD-252), como `TipificacionUsoService`. Lo eligen los grupos para su Web Chat y su
 * WhatsApp (DD-152). Borrarlo sin más dejaba a esos grupos apuntando a un id que el siguiente horario creado heredaba
 * (los ids son el máximo más uno): el horario nuevo quedaba puesto en grupos que nunca lo eligieron. El diálogo de
 * eliminar dice a cuántos grupos afecta y qué les pasa, y al eliminarlo esos grupos vuelven a «Siempre». Los sitios de
 * Voice que lo cargaron se quedan con sus horas como propias, igual que al editarlo en el nodo (DD-302): una IVR no se
 * queda sin horario por borrarlo aquí.
 */
@Injectable({ providedIn: 'root' })
export class HorarioUsoService {
  private readonly groupsStore = inject(GroupsStore);
  private readonly horariosStore = inject(HorariosStore);
  private readonly serviciosVui = inject(ServiciosVuiStore);
  private readonly translate = inject(TranslateService);

  /** Los grupos que atienden con alguno de ellos (solo los subcanales que lo usan de verdad). */
  grupos(ids: ReadonlySet<number>): readonly Group[] {
    return this.groupsStore.groups().filter((g) => subcanalesConHorario(g).some((s) => ids.has(s.id)));
  }

  /** El aviso del diálogo de eliminar (grupos y, aparte, Voice), o `null` si no lo usa nadie. */
  aviso(ids: readonly number[]): string | null {
    const varios = ids.length > 1 ? '_bulk' : '';
    const n = this.grupos(new Set(ids)).length;
    const voz = new Set(ids.flatMap((id) => sitiosDeVoz(id, this.serviciosVui.items()).map((s) => s.nombre))).size;
    const partes = [
      n > 0 ? this.translate.instant(`repositories.horarios.in_use${varios}${n === 1 ? '_one' : ''}`, { count: n }) : '',
      voz > 0 ? this.translate.instant(`repositories.horarios.in_use_voice${varios}${voz === 1 ? '_one' : ''}`, { count: voz }) : '',
    ].filter(Boolean);
    return partes.length > 0 ? partes.join(' ') : null;
  }

  /**
   * Al eliminarlos, los grupos que los tenían (en cualquier subcanal, activo o no) vuelven a «Siempre», y los nodos del
   * Diseñador VUI que los seguían se quedan con sus horas y festivos como propios (DD-302, DD-303).
   */
  soltar(ids: readonly number[]): void {
    const quitar = new Set(ids);
    this.quedarseConLasHoras(quitar);
    for (const g of this.groupsStore.groups()) {
      const actuales = g.chat?.attendanceScheduleIds;
      if (!actuales || !Object.values(actuales).some((id) => typeof id === 'number' && quitar.has(id))) continue;
      const limpios = Object.fromEntries(Object.entries(actuales).map(([sub, id]) => [sub, typeof id === 'number' && quitar.has(id) ? null : id]));
      this.groupsStore.updateGroup(g.id, { chat: { ...g.chat, attendanceScheduleIds: limpios } });
    }
  }

  /**
   * Los nodos del VUI de un horario que se elimina se quedan con sus horas y sus festivos (los que lo seguían los copian) y
   * sueltan su id, con el nombre del que partieron: el siguiente horario que se cree lo heredaría.
   */
  private quedarseConLasHoras(quitar: ReadonlySet<number>): void {
    const horarios = new Map(this.horariosStore.items().map((h) => [h.id, h]));
    for (const servicio of this.serviciosVui.items()) {
      let flujo = servicio.flujo;
      for (const n of nodosConHorario(servicio)) {
        const h = n.horario!;
        const repo = h.horarioId === null ? undefined : horarios.get(h.horarioId);
        if (!repo || !quitar.has(repo.id)) continue;
        const propio = h.propio ?? { semana: repo.week, festivos: [...repo.holidayCalendarIds] };
        flujo = cambiarNodo(flujo, n.id, (nodo) => ({ ...nodo, horario: { ...h, horarioId: null, propio: { ...propio, origen: repo.name } } }));
      }
      if (flujo !== servicio.flujo) this.serviciosVui.updateItem(servicio.id, { flujo });
    }
  }
}

/**
 * DÓNDE SE APLICA UN CALENDARIO DE FESTIVOS, AL BORRARLO (DD-252): en los horarios que lo tienen en «Festivos que
 * aplica». Al eliminarlo se quita de ellos, por la misma razón que un horario: el id lo heredaría el siguiente.
 */
@Injectable({ providedIn: 'root' })
export class FestivosUsoService {
  private readonly horariosStore = inject(HorariosStore);
  private readonly translate = inject(TranslateService);

  aviso(ids: readonly number[]): string | null {
    const quitar = new Set(ids);
    const n = this.horariosStore.items().filter((h) => h.holidayCalendarIds.some((id) => quitar.has(id))).length;
    if (n === 0) return null;
    const clave = ids.length > 1 ? 'in_use_bulk' : 'in_use';
    return this.translate.instant(`repositories.festivos.${clave}${n === 1 ? '_one' : ''}`, { count: n });
  }

  soltar(ids: readonly number[]): void {
    const quitar = new Set(ids);
    for (const h of this.horariosStore.items()) {
      if (!h.holidayCalendarIds.some((id) => quitar.has(id))) continue;
      this.horariosStore.updateItem(h.id, { holidayCalendarIds: h.holidayCalendarIds.filter((id) => !quitar.has(id)) });
    }
  }
}
