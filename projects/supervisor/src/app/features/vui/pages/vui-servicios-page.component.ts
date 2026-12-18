import { Component, computed, inject, type TemplateRef, viewChild } from '@angular/core';
import { Router } from '@angular/router';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { type ScColumnCellContext, type ScColumnDef } from '@smartcontact-hub/components';

import { injectLangChange } from '@core/utils/lang-change';
import { ListPageComponent } from '@shared/components';
import { HorariosStore } from '@features/admin/repositories/state/horarios.store';

import { colasDe, nodosConHorario, type ServicioVui } from '../state/vui.model';
import { ServiciosVuiStore } from '../state/vui.store';

/** Un número de 9 cifras en grupos de 3, como se dicta: «911 234 567». */
export const numeroLegible = (n: string): string => (/^\d{9}$/.test(n) ? n.replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3') : n);

interface FilaDeServicio extends ServicioVui {
  readonly colas: readonly string[];
  /** Los horarios de sus nodos: los del repositorio por su nombre, sin repetir; los propios, aparte. */
  readonly horarios: readonly string[];
  readonly propios: number;
}

type Celda = ScColumnCellContext<FilaDeServicio>;

/**
 * LOS SERVICIOS DEL DISEÑADOR VUI (rama experimental claude/vui-horarios): la lista que abre el diseñador en Voice, con las
 * columnas de su tabla (número, nombre, ACD y horario) y la lista de todo el Supervisor (`sc-list-page`). La fila abre el
 * flujo del servicio.
 *
 * El horario dice los del repositorio que usan sus nodos y, si alguno se cambió en el nodo, cuántos son propios: es lo que
 * deja de seguir a Repositorios.
 */
@Component({
  selector: 'sc-vui-servicios-page',
  imports: [ListPageComponent, TranslateModule],
  templateUrl: './vui-servicios-page.component.html',
  styleUrl: './vui-servicios-page.component.scss',
})
export class VuiServiciosPageComponent {
  private readonly store = inject(ServiciosVuiStore);
  private readonly horariosStore = inject(HorariosStore);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);
  private readonly lang = injectLangChange();

  private readonly numeroTpl = viewChild.required<TemplateRef<Celda>>('numeroTpl');
  private readonly nombreTpl = viewChild.required<TemplateRef<Celda>>('nombreTpl');
  private readonly colasTpl = viewChild.required<TemplateRef<Celda>>('colasTpl');
  private readonly horarioTpl = viewChild.required<TemplateRef<Celda>>('horarioTpl');

  protected readonly filas = computed<readonly FilaDeServicio[]>(() => {
    const nombres = new Map(this.horariosStore.items().map((h) => [h.id, h.name]));
    return this.store.items().map((s) => {
      const conHorario = nodosConHorario(s);
      const enlazados = conHorario.filter((n) => !n.horario!.propio && n.horario!.horarioId !== null).map((n) => nombres.get(n.horario!.horarioId!) ?? '');
      return {
        ...s,
        colas: colasDe(s),
        horarios: [...new Set(enlazados.filter(Boolean))],
        propios: conHorario.filter((n) => !!n.horario!.propio).length,
      };
    });
  });

  protected readonly columnas = computed<readonly ScColumnDef<FilaDeServicio>[]>(() => {
    this.lang();
    const t = (k: string): string => this.translate.instant(`vui.list.${k}`) as string;
    return [
      { field: 'numero', header: t('number'), width: '9rem', sortable: true, cellTemplate: this.numeroTpl() },
      { field: 'name', header: t('name'), sortable: true, rowHeader: true, cellTemplate: this.nombreTpl() },
      { field: 'colas', header: t('acd'), cellTemplate: this.colasTpl() },
      { field: 'horarios', header: t('schedule'), cellTemplate: this.horarioTpl() },
    ];
  });

  protected readonly numeroLegible = numeroLegible;

  /** Busca por número (con o sin espacios), nombre, cola u horario. */
  protected readonly buscar = (fila: FilaDeServicio, consulta: string): boolean => {
    const q = consulta.replace(/\s+/g, ' ').trim();
    const sinEspacios = q.replace(/\s/g, '');
    return (
      (sinEspacios.length > 0 && /^\d+$/.test(sinEspacios) && fila.numero.includes(sinEspacios)) ||
      [fila.name, ...fila.colas, ...fila.horarios].some((t) => t.toLocaleLowerCase('es').includes(q))
    );
  };

  protected abrir(fila: FilaDeServicio): void {
    void this.router.navigate(['/vui-designer', fila.id], { queryParamsHandling: 'preserve' });
  }
}
