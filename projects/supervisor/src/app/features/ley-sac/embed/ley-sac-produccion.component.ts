import { Component, computed } from '@angular/core';
import { ChartModule } from 'primeng/chart';
import { PopoverModule } from 'primeng/popover';
import { TooltipModule } from 'primeng/tooltip';
import { TranslateModule } from '@ngx-translate/core';
import type { ChartData, ChartDataset, ChartOptions, LegendItem } from 'chart.js';

import {
  ScButtonComponent,
  ScDatatableComponent,
  ScDatepickerComponent,
  ScPanelComponent,
  ScProgressBarComponent,
  ScSelectButtonComponent,
  ScSelectComponent,
} from '@smartcontact-hub/components';
import { ScIconComponent } from '@smartcontact-hub/icons';

import { fmtPct, SAC_KPIS, type SacGrain } from '../data/ley-sac-data';
import { LeySacMonitorComponent, type Opt } from './ley-sac-monitor.component';

/** Por debajo de esto, la gráfica de cumplimiento pinta una marca hueca en el suelo del eje (como en producción). */
const SUELO = 80;

/** Un conjunto de la gráfica con su serie, para que la leyenda encienda y apague las dos piezas de cada una. */
type Conjunto = ChartDataset<'bar' | 'line'> & { serie: string; enLeyenda?: boolean; reales?: readonly (number | null)[] };

/**
 * LEY SAC, COPIA DE PRODUCCIÓN — la pantalla que BI tiene hoy en producción (captura del 2026-12-17), calcada, con lo
 * que cambia: «Período» en lugar de «Ejercicio» (DD-297), «Agrupar por» debajo del mapa (DD-290 §1) y los filtros fijos
 * arriba, en una barra compacta (DD-299). Es lo que los devs se llevan tal cual. Lo demás va como allí, aunque la
 * referencia del Supervisor (`/embed/ley-sac`) lo resuelva de otra forma: «Definición de indicadores», «Descargar» y la
 * gráfica de cumplimiento con marcas huecas.
 *
 * Hereda la lógica del monitor: mismos datos, filtros y período. Cambian la plantilla, la gráfica de cumplimiento y los
 * rótulos de «Agrupar por».
 */
@Component({
  selector: 'sc-ley-sac-produccion',
  imports: [
    ChartModule,
    PopoverModule,
    TooltipModule,
    TranslateModule,
    ScButtonComponent,
    ScDatatableComponent,
    ScDatepickerComponent,
    ScIconComponent,
    ScPanelComponent,
    ScProgressBarComponent,
    ScSelectButtonComponent,
    ScSelectComponent,
  ],
  templateUrl: './ley-sac-produccion.component.html',
  styleUrls: ['./ley-sac-monitor.component.scss', './ley-sac-produccion.component.scss'],
})
export class LeySacProduccionComponent extends LeySacMonitorComponent {
  protected readonly definitions = SAC_KPIS;

  protected override readonly grainBase: Opt<SacGrain>[] = [
    { label: 'Hora', value: 'hour' },
    { label: 'Día de la semana', value: 'weekday' },
    { label: 'Día del mes', value: 'monthday' },
    { label: 'Mes', value: 'month' },
    { label: 'Año', value: 'year' },
  ];

  /* Cumplimiento como en producción: barras desde el 80 %, y lo que queda por debajo, una marca hueca en el suelo con el
   * valor real en la ayuda. */
  protected override readonly complianceData = computed<ChartData<'bar' | 'line'>>(() => {
    const p = this.palette();
    const b = this.buckets();
    const serie = (label: string, color: string, valores: readonly (number | null)[], huecaEnLeyenda: boolean): Conjunto[] => [
      {
        type: 'bar',
        label,
        serie: label,
        enLeyenda: !huecaEnLeyenda,
        data: valores.map((v) => (v != null && v >= SUELO ? v : null)),
        backgroundColor: color,
        borderRadius: 4,
        maxBarThickness: 18,
      },
      {
        type: 'line',
        label,
        serie: label,
        enLeyenda: huecaEnLeyenda,
        reales: valores,
        data: valores.map((v) => (v == null || v < SUELO ? SUELO : null)),
        showLine: false,
        pointStyle: 'circle',
        pointRadius: 3.5,
        pointHoverRadius: 5,
        pointBorderWidth: 1.5,
        borderColor: color,
        backgroundColor: p.surface,
      },
    ];
    const datasets: Conjunto[] = [
      {
        type: 'line',
        label: 'Referencia 95 %',
        serie: 'ref',
        enLeyenda: true,
        data: b.map(() => 95),
        borderColor: p.target,
        backgroundColor: p.target,
        borderDash: [6, 4],
        borderWidth: 1.5,
        pointRadius: 0,
        pointHoverRadius: 0,
        pointStyle: 'line',
      },
      ...serie('Intención < 3 min', p.series1, b.map((x) => SAC_KPIS[0].value(x.stats)), true),
      ...serie('Agente < 3 min', p.series2, b.map((x) => SAC_KPIS[1].value(x.stats)), false),
    ];
    return { labels: b.map((x) => x.label), datasets } as ChartData<'bar' | 'line'>;
  });

  protected override readonly complianceOptions = computed<ChartOptions>(() => {
    /* El eje, en enteros como en producción («95 %»); la ayuda, con su decimal. */
    const base = this.baseOptions((v) => `${Math.round(v)} %`, { min: SUELO, max: 100 });
    const plugins = base.plugins!;
    return {
      ...base,
      plugins: {
        ...plugins,
        legend: {
          ...plugins.legend,
          labels: {
            ...plugins.legend!.labels,
            /* Cada serie con su marca: la referencia, una raya; la intención, hueca; el agente, llena. */
            pointStyle: undefined,
            filter: (item: LegendItem, data: ChartData) => !!(data.datasets[item.datasetIndex!] as Conjunto).enLeyenda,
          },
          /* Cada serie son dos piezas (barra y marca hueca): la leyenda las enciende y apaga juntas. */
          onClick: (_e, item, legend) => {
            const chart = legend.chart;
            const serie = (chart.data.datasets[item.datasetIndex!] as Conjunto).serie;
            const visible = chart.isDatasetVisible(item.datasetIndex!);
            chart.data.datasets.forEach((d, i) => (d as Conjunto).serie === serie && chart.setDatasetVisibility(i, !visible));
            chart.update();
          },
        },
        tooltip: {
          ...plugins.tooltip,
          filter: (item) => item.raw != null && (item.dataset as Conjunto).serie !== 'ref',
          callbacks: {
            label: (c) => {
              const d = c.dataset as Conjunto;
              const v = d.reales ? d.reales[c.dataIndex] : (c.parsed.y as number);
              return ` ${d.label}: ${v == null ? '—' : fmtPct(v)}`;
            },
          },
        },
      },
    } as ChartOptions;
  });
}
