import {
  afterNextRender,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  DOCUMENT,
  ElementRef,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { ChartModule } from 'primeng/chart';
import { TooltipModule } from 'primeng/tooltip';
import { TranslateModule } from '@ngx-translate/core';
import type { ChartData, ChartOptions } from 'chart.js';

import {
  ScButtonComponent,
  type ScColumnDef,
  ScDatatableComponent,
  ScPanelComponent,
  ScProgressBarComponent,
  ScSelectButtonComponent,
  ScSelectComponent,
} from '@smartcontact-hub/components';
import { ScIconComponent } from '@smartcontact-hub/icons';
import { XlsxExportService } from '@core/services/xlsx-export.service';
import { ThemeService } from '@core/services/theme.service';

import {
  agrupar,
  fmtCount,
  fmtKpi,
  fmtPct,
  fmtTime,
  heatmap,
  SAC_CLIENT_TYPES,
  SAC_KPIS,
  SAC_LANGUAGES,
  SAC_SERVICES,
  SAC_WEEKDAYS,
  SAC_YEARS,
  sameSpanPreviousYear,
  sacStats,
  type SacFilters,
  type SacGrain,
  type SacKpiDef,
  total,
} from '../data/ley-sac-data';
import { isScEmbedMessage, type ScEmbedMessage } from '../embed-protocol';

type Opt<T> = { readonly label: string; readonly value: T };

interface Palette {
  readonly series1: string;
  readonly series2: string;
  readonly target: string;
  readonly text: string;
  readonly grid: string;
  readonly surface: string;
  readonly font: string;
}

/**
 * MONITOR LEY SAC — lo que va DENTRO del iframe (`/embed/ley-sac`). Es la reinterpretación con el DS del prototipo de
 * BI «SAC Pulse»: filtros, seis indicadores con su variación interanual, actividad, cumplimiento, tiempos, mapa de
 * carga y detalle. No lleva título ni CTA: los pone la página del Supervisor que lo aloja (`LeySacPageComponent`).
 *
 * Excepción acotada: gráficas (`p-chart` de PrimeNG sobre Chart.js) y mapa de calor no existen en el DS; se pintan
 * aquí con tokens `--sc-*` leídos en tiempo de ejecución, sin registrar piezas nuevas.
 */
@Component({
  selector: 'sc-ley-sac-monitor',
  imports: [
    ChartModule,
    TooltipModule,
    TranslateModule,
    ScButtonComponent,
    ScDatatableComponent,
    ScIconComponent,
    ScPanelComponent,
    ScProgressBarComponent,
    ScSelectButtonComponent,
    ScSelectComponent,
  ],
  templateUrl: './ley-sac-monitor.component.html',
  styleUrl: './ley-sac-monitor.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LeySacMonitorComponent {
  private readonly doc = inject(DOCUMENT);
  private readonly theme = inject(ThemeService);
  private readonly xlsx = inject(XlsxExportService);

  // ─── Filtros ──────────────────────────────────────────────────────────────
  protected readonly serviceOpts: Opt<'all' | number>[] = [
    { label: 'Todos los servicios', value: 'all' },
    ...SAC_SERVICES.map((label, value) => ({ label, value })),
  ];
  protected readonly typeOpts: Opt<'all' | number>[] = [
    { label: 'Todos', value: 'all' },
    ...SAC_CLIENT_TYPES.map((label, value) => ({ label, value })),
  ];
  protected readonly langOpts: Opt<'all' | number>[] = [
    { label: 'Todos los idiomas', value: 'all' },
    ...SAC_LANGUAGES.map((label, value) => ({ label, value })),
  ];
  protected readonly yearOpts: Opt<number>[] = [...SAC_YEARS]
    .reverse()
    .map((y) => ({ label: y === 2026 ? '2026 (en curso)' : String(y), value: y }));
  protected readonly grainOpts: Opt<SacGrain>[] = [
    { label: 'Hora', value: 'hour' },
    { label: 'Día semana', value: 'weekday' },
    { label: 'Día mes', value: 'monthday' },
    { label: 'Mes', value: 'month' },
    { label: 'Año', value: 'year' },
  ];

  protected readonly service = signal<'all' | number>('all');
  protected readonly clientType = signal<'all' | number>('all');
  protected readonly language = signal<'all' | number>('all');
  protected readonly year = signal<number>(2026);
  protected readonly grain = signal<SacGrain>('hour');

  private readonly filters = computed<SacFilters>(() => ({
    service: this.service(),
    clientType: this.clientType(),
    language: this.language(),
    year: this.year(),
  }));

  private readonly totals = computed(() => total(sacStats(this.filters())));
  private readonly prevTotals = computed(() => {
    const prev = sameSpanPreviousYear(this.filters());
    return prev ? total(prev) : null;
  });
  private readonly buckets = computed(() => agrupar(this.filters(), this.grain()));

  // ─── Indicadores ──────────────────────────────────────────────────────────
  protected readonly kpis = computed(() => {
    const now = this.totals();
    const prev = this.prevTotals();
    const buckets = this.buckets();
    return SAC_KPIS.map((def) => {
      const value = def.value(now);
      const before = prev ? def.value(prev) : null;
      const delta = value != null && before != null ? value - before : null;
      const good = delta == null || Math.abs(delta) < 0.05 ? null : delta > 0 === def.higherIsBetter;
      return {
        def,
        value: fmtKpi(def.format, value),
        delta: delta == null ? null : this.fmtDelta(def, delta),
        deltaIcon: delta == null || Math.abs(delta) < 0.05 ? 'trending_flat' : delta > 0 ? 'trending_up' : 'trending_down',
        /* Bajo el umbral manda el aviso: la tendencia pasa a gris para no competir con él. */
        tone: good == null || (def.target != null && value != null && value < def.target) ? 'neutral' : good ? 'success' : 'danger',
        belowTarget: def.target != null && value != null && value < def.target,
        /* Lo que falta para el umbral de la ley, en pp, con el formato de la variación. */
        gap: def.target != null && value != null && value < def.target ? fmtPct(def.target - value).replace(' %', '') : null,
        /* La línea pequeña sigue a «Agrupar por», como las gráficas; la cifra es del período entero. */
        spark: buckets.map((b) => def.value(b.stats)),
      };
    });
  });

  protected readonly activity = computed(() => {
    const t = this.totals();
    return [
      { label: 'Llamadas recibidas', value: fmtCount(t.calls), pct: 100, icon: 'call' },
      { label: 'Intenciones presentadas', value: fmtCount(t.intention), pct: t.calls ? (100 * t.intention) / t.calls : 0, icon: 'forum' },
      { label: 'Solicitudes de agente', value: fmtCount(t.agentReq), pct: t.calls ? (100 * t.agentReq) / t.calls : 0, icon: 'support_agent' },
    ];
  });

  // ─── Gráficas (p-chart, Chart.js) ─────────────────────────────────────────
  /** Colores del tema leídos de los tokens; se releen al cambiar de tema. */
  private readonly palette = signal<Palette>(this.readPalette());

  protected readonly complianceData = computed<ChartData<'bar' | 'line'>>(() => {
    const p = this.palette();
    const b = this.buckets();
    const [intentKpi, agentKpi] = [SAC_KPIS[0], SAC_KPIS[1]];
    return {
      labels: b.map((x) => x.label),
      datasets: [
        { type: 'bar', label: 'Intención < 3 min', data: b.map((x) => intentKpi.value(x.stats)), backgroundColor: p.series1, borderRadius: 4, maxBarThickness: 18 },
        { type: 'bar', label: 'Agente < 3 min', data: b.map((x) => agentKpi.value(x.stats)), backgroundColor: p.series2, borderRadius: 4, maxBarThickness: 18 },
        { type: 'line', label: 'Referencia 95 %', data: b.map(() => 95), borderColor: p.target, borderDash: [6, 4], borderWidth: 1.5, pointRadius: 0, pointHoverRadius: 0 },
      ],
    } as ChartData<'bar' | 'line'>;
  });

  protected readonly timesData = computed<ChartData<'line'>>(() => {
    const p = this.palette();
    const b = this.buckets();
    return {
      labels: b.map((x) => x.label),
      datasets: [
        { label: 'Presentación de intención', data: b.map((x) => SAC_KPIS[3].value(x.stats)), borderColor: p.series1, backgroundColor: p.series1, tension: 0.35, pointRadius: 0, pointHoverRadius: 4, borderWidth: 2 },
        { label: 'Descuelgue del agente', data: b.map((x) => SAC_KPIS[4].value(x.stats)), borderColor: p.series2, backgroundColor: p.series2, tension: 0.35, pointRadius: 0, pointHoverRadius: 4, borderWidth: 2 },
      ],
    } as ChartData<'line'>;
  });

  protected readonly complianceOptions = computed<ChartOptions>(() =>
    this.baseOptions((v) => fmtPct(v), { min: 80, max: 100 }),
  );
  protected readonly timesOptions = computed<ChartOptions>(() => this.baseOptions((v) => fmtTime(v), { min: 0 }));

  protected sparkData(values: readonly (number | null)[]): ChartData<'line'> {
    const p = this.palette();
    return {
      labels: values.map((_, i) => i),
      datasets: [{ data: [...values], borderColor: p.series1, borderWidth: 1.5, pointRadius: 0, tension: 0.4, fill: false }],
    } as ChartData<'line'>;
  }
  protected readonly sparkOptions: ChartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    animation: { duration: 300 },
    plugins: { legend: { display: false }, tooltip: { enabled: false } },
    scales: { x: { display: false }, y: { display: false } },
    events: [],
  };

  // ─── Mapa de carga ────────────────────────────────────────────────────────
  protected readonly weekdays = SAC_WEEKDAYS;
  protected readonly slots = Array.from({ length: 12 }, (_, i) => `${String(i * 2).padStart(2, '0')}h`);
  protected readonly heat = computed(() => {
    const grid = heatmap(this.filters());
    const max = Math.max(1, ...grid.flat());
    return grid.map((row, d) =>
      row.map((calls, s) => ({
        level: Math.round((calls / max) * 100),
        label: `${SAC_WEEKDAYS[d]}, ${this.slots[s]}–${String(s * 2 + 2).padStart(2, '0')}h: ${fmtCount(calls)} llamadas`,
      })),
    );
  });

  // ─── Detalle ──────────────────────────────────────────────────────────────
  protected readonly columns = computed<ScColumnDef[]>(() => [
    { field: 'period', header: 'Período' },
    { field: 'calls', header: 'Llamadas', align: 'right' },
    { field: 'intentPct', header: 'Intención < 3 min', align: 'right' },
    { field: 'agentPct', header: 'Agente < 3 min', align: 'right' },
    { field: 'intentAvg', header: 'T. intención', align: 'right' },
    { field: 'agentAvg', header: 'T. agente', align: 'right' },
    { field: 'consentTotal', header: 'Consienten', align: 'right' },
    { field: 'consentPct', header: '% consienten', align: 'right' },
  ]);
  protected readonly rows = computed(() =>
    this.buckets()
      .filter((b) => b.stats.calls > 0)
      .map((b, i) => {
        const row: Record<string, string | number> = { id: i, period: b.label, calls: fmtCount(b.stats.calls) };
        for (const k of SAC_KPIS) row[k.id] = fmtKpi(k.format, k.value(b.stats));
        return row;
      }),
  );
  protected readonly grainLabel = computed(() => this.grainOpts.find((g) => g.value === this.grain())?.label ?? '');

  constructor() {
    const win = this.doc.defaultView;
    const destroyRef = inject(DestroyRef);

    /* Tema: lo dicta el Supervisor. Al cambiar, se releen los tokens tras aplicar la clase. */
    effect(() => {
      this.theme.effectiveMode();
      queueMicrotask(() => this.palette.set(this.readPalette()));
    });

    if (!win) return;
    const onMessage = (e: MessageEvent) => {
      if (e.source !== win.parent || !isScEmbedMessage(e.data)) return;
      const msg = e.data;
      if (msg.type === 'sc-embed:theme') this.theme.set(msg.mode);
      if (msg.type === 'sc-embed:download') this.download();
    };
    win.addEventListener('message', onMessage);

    /* Alto: se avisa cada vez que cambia, para que la página que aloja no tenga doble scroll. */
    const post = (m: ScEmbedMessage) => win.parent !== win && win.parent.postMessage(m, '*');
    /* Se mide el propio monitor, no el documento: el `body` de la app ocupa la ventana y daría el alto del iframe. */
    const host = inject(ElementRef<HTMLElement>).nativeElement as HTMLElement;
    const report = () => post({ type: 'sc-embed:height', height: Math.ceil(host.getBoundingClientRect().height) });
    const ro = new ResizeObserver(report);
    ro.observe(host);
    /* El ResizeObserver va con el render, y un iframe en segundo plano no renderiza: se avisa también tras pintar y al
     * cargar, que no dependen de él. */
    afterNextRender(report);
    win.addEventListener('load', report, { once: true });

    destroyRef.onDestroy(() => {
      win.removeEventListener('message', onMessage);
      ro.disconnect();
    });
  }

  /** El modal lo abre el Supervisor: dentro del iframe se centraría en su alto y no taparía la pantalla. */
  protected openDefinitions(): void {
    const win = this.doc.defaultView;
    if (!win || win.parent === win) return;
    const msg: ScEmbedMessage = {
      type: 'sc-embed:definitions',
      title: 'Definición de indicadores',
      items: SAC_KPIS.map((k) => ({ term: k.label, description: k.formula, note: k.base })),
    };
    win.parent.postMessage(msg, '*');
  }

  protected download(): void {
    this.xlsx.export({
      headers: this.columns().map((c) => c.header),
      rows: this.rows().map((r) => this.columns().map((c) => r[c.field] ?? '')),
      sheetName: 'Ley SAC',
      filePrefix: `ley-sac_${this.year()}_${this.grain()}`,
    });
  }

  private fmtDelta(def: SacKpiDef, d: number): string {
    const sign = d > 0 ? '+' : d < 0 ? '−' : '';
    const abs = Math.abs(d);
    if (def.format === 'pct') return `${sign}${fmtPct(abs).replace(' %', '')} pp`;
    if (def.format === 'time') return `${sign}${Math.round(abs)} s`;
    return `${sign}${fmtCount(abs)}`;
  }

  private baseOptions(tick: (v: number) => string, y: { min?: number; max?: number }): ChartOptions {
    const p = this.palette();
    const font = { family: p.font, size: 12 };
    return {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { position: 'bottom', align: 'start', labels: { color: p.text, font, usePointStyle: true, pointStyle: 'circle', boxWidth: 7, boxHeight: 7, padding: 14 } },
        tooltip: {
          backgroundColor: p.surface,
          titleColor: p.text,
          bodyColor: p.text,
          borderColor: p.grid,
          borderWidth: 1,
          padding: 10,
          titleFont: { ...font, weight: 600 },
          bodyFont: font,
          usePointStyle: true,
          callbacks: { label: (c) => ` ${c.dataset.label}: ${tick(c.parsed.y as number)}` },
        },
      },
      scales: {
        x: { grid: { display: false }, border: { color: p.grid }, ticks: { color: p.text, font, maxRotation: 0, autoSkipPadding: 8 } },
        y: { ...y, grid: { color: p.grid }, border: { display: false }, ticks: { color: p.text, font, maxTicksLimit: 5, callback: (v) => tick(Number(v)) } },
      },
    } as ChartOptions;
  }

  private readPalette(): Palette {
    const cs = this.doc.defaultView?.getComputedStyle(this.doc.documentElement);
    const v = (name: string, fallback: string) => cs?.getPropertyValue(name).trim() || fallback;
    return {
      series1: v('--sc-bg-accent', '#2563eb'),
      series2: v('--sc-bg-violet', '#7c3aed'),
      target: v('--sc-border-danger', '#dc2626'),
      text: v('--sc-text-secondary', '#475569'),
      grid: v('--sc-border-default', '#e2e8f0'),
      surface: v('--sc-bg-surface', '#ffffff'),
      font: v('--sc-font-family-primary', 'sans-serif'),
    };
  }
}
