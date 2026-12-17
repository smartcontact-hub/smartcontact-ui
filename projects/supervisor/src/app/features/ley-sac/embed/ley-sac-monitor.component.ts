import {
  afterNextRender,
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
  ScDatepickerComponent,
  type ScDatepickerPreset,
  ScPanelComponent,
  ScProgressBarComponent,
  ScSelectButtonComponent,
  ScSelectComponent,
} from '@smartcontact-hub/components';
import { SC_ICONS, ScIconComponent } from '@smartcontact-hub/icons';
import { XlsxExportService } from '@core/services/xlsx-export.service';
import { ThemeService } from '@core/services/theme.service';

import {
  agrupacionesUtiles,
  agrupar,
  evolucion,
  fmtCount,
  fmtKpi,
  fmtPct,
  fmtTime,
  heatmap,
  horas,
  SAC_CLIENT_TYPES,
  SAC_FIRST_DAY,
  SAC_KPIS,
  SAC_LANGUAGES,
  SAC_SERVICES,
  SAC_WEEKDAYS,
  type SacFilters,
  type SacGrain,
  total,
} from '../data/ley-sac-data';
import { isScEmbedMessage, type ScEmbedMessage } from '../embed-protocol';

export type Opt<T> = { readonly label: string; readonly value: T; readonly disabled?: boolean };

/** Los paneles de PrimeNG que se abren sobre el monitor: el calendario (no el que va en línea), los desplegables y los
 *  popovers. */
const CALENDARIO = '.p-datepicker-panel:not(.p-datepicker-panel-inline)';
const CAPAS_ABIERTAS = `${CALENDARIO}, .p-select-overlay, .p-popover`;

/** El día de `d` más `n` días, a medianoche. */
const masDias = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
/** El lunes de la semana de `d`: la semana va de lunes a domingo. */
const lunes = (d: Date) => masDias(d, -((d.getDay() + 6) % 7));
/** `2026-12-17`, para el nombre del fichero. */
const isoDia = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * Los atajos del período, del más corto al más largo. Se resuelven al pulsar: «Hoy» es el día en que se usa. Lo que va
 * en curso («Esta semana», «Este mes», «Este año») acaba hoy; lo anterior, entero. «Este año» es lo que antes era el
 * ejercicio en curso. Son los del selector de fechas de Estadísticas, el mismo en todas partes: sin «Año anterior», que
 * no está en él; un año pasado se elige en el calendario.
 */
const PERIODOS: readonly ScDatepickerPreset[] = [
  { label: 'Hoy', resolve: () => [masDias(new Date(), 0), masDias(new Date(), 0)] },
  { label: 'Ayer', resolve: () => [masDias(new Date(), -1), masDias(new Date(), -1)] },
  { label: 'Esta semana', resolve: () => [lunes(new Date()), masDias(new Date(), 0)] },
  { label: 'Semana anterior', resolve: () => [masDias(lunes(new Date()), -7), masDias(lunes(new Date()), -1)] },
  { label: 'Este mes', resolve: () => [new Date(new Date().getFullYear(), new Date().getMonth(), 1), masDias(new Date(), 0)] },
  {
    label: 'Mes anterior',
    resolve: () => [new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1), new Date(new Date().getFullYear(), new Date().getMonth(), 0)],
  },
  { label: 'Este año', resolve: () => [new Date(new Date().getFullYear(), 0, 1), masDias(new Date(), 0)] },
];
/** Por defecto, «Este año»: lo mismo que enseñaba el ejercicio en curso. */
const PERIODO_INICIAL = PERIODOS[6];

export interface Palette {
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
 * BI «SAC Pulse»: filtros; lo del período entero (seis indicadores, actividad y mapa de carga); y, bajo «Agrupar por»,
 * lo que agrupa (cumplimiento, tiempos y el detalle, que se exporta desde su panel). No lleva título: lo pone la página
 * del Supervisor que lo aloja (`LeySacPageComponent`). Sin comparación con el ejercicio anterior: no hay datos con qué
 * hacerla (DD-290).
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
    ScDatepickerComponent,
    ScIconComponent,
    ScPanelComponent,
    ScProgressBarComponent,
    ScSelectButtonComponent,
    ScSelectComponent,
  ],
  templateUrl: './ley-sac-monitor.component.html',
  styleUrl: './ley-sac-monitor.component.scss',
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
  protected readonly grainBase: Opt<SacGrain>[] = [
    { label: 'Hora', value: 'hour' },
    { label: 'Día semana', value: 'weekday' },
    { label: 'Día mes', value: 'monthday' },
    { label: 'Mes', value: 'month' },
    { label: 'Año', value: 'year' },
  ];

  // ─── Período ──────────────────────────────────────────────────────────────
  /* Un solo control manda en las fechas (DD-297). «Ejercicio» y un período a la vez podían contradecirse (2025 y
   * «Hoy»), así que el ejercicio en curso pasa a ser un atajo del período, «Este año». */
  protected readonly periodPresets = PERIODOS;
  protected readonly firstDay = SAC_FIRST_DAY;
  protected readonly today = masDias(new Date(), 0);
  protected readonly period = signal<readonly (Date | null)[] | null>(PERIODO_INICIAL.resolve() as readonly Date[]);

  protected readonly service = signal<'all' | number>('all');
  protected readonly clientType = signal<'all' | number>('all');
  protected readonly language = signal<'all' | number>('all');
  protected readonly grain = signal<SacGrain>('hour');

  /* El período que filtra. Con el rango a medias (primer clic en el calendario), el día elegido; el segundo clic lo
   * alarga. */
  private readonly span = computed(() => {
    const [from, to] = this.period() ?? [];
    const inicio = from ?? (PERIODO_INICIAL.resolve() as readonly Date[])[0];
    return { from: inicio, to: to ?? inicio };
  });

  private readonly filters = computed<SacFilters>(() => ({
    service: this.service(),
    clientType: this.clientType(),
    language: this.language(),
    ...this.span(),
  }));

  /* «Agrupar por» solo ofrece lo que da más de un grupo en el período: «Mes» en una semana sería una barra. */
  private readonly usefulGrains = computed(() => agrupacionesUtiles(this.span()));
  protected readonly grainOpts = computed<Opt<SacGrain>[]>(() =>
    this.grainBase.map((g) => ({ ...g, disabled: !this.usefulGrains().has(g.value) })),
  );
  /* Si el período deja la agrupación elegida sin sentido, vuelve a «Hora», que vale siempre. */
  private readonly effectiveGrain = computed<SacGrain>(() => (this.usefulGrains().has(this.grain()) ? this.grain() : 'hour'));

  private readonly totals = computed(() => total(horas(this.filters())));
  protected readonly buckets = computed(() => agrupar(this.filters(), this.effectiveGrain()));
  /* La línea pequeña de cada indicador es su evolución dentro del período (por horas, días o meses según lo largo que
   * sea). «Agrupar por» queda debajo de los indicadores y no la cambia (DD-290). */
  private readonly points = computed(() => evolucion(this.filters()));

  // ─── Indicadores ──────────────────────────────────────────────────────────
  protected readonly kpis = computed(() => {
    const now = this.totals();
    const points = this.points();
    return SAC_KPIS.map((def) => {
      const value = def.value(now);
      /* Lo que falta para el umbral de la ley, en pp; `null` si lo cumple o no tiene umbral. */
      const gap = def.target != null && value != null && value < def.target ? def.target - value : null;
      const cut = def.label.lastIndexOf(' ') + 1;
      return {
        def,
        labelHead: def.label.slice(0, cut),
        labelTail: def.label.slice(cut),
        value: fmtKpi(def.format, value),
        belowTarget: gap != null,
        gap: gap == null ? null : fmtPct(gap).replace(' %', ''),
        /* Un recuento, en media por día (u hora) de cada punto: si no, el día o el mes en curso, a medias, y febrero
         * parecerían caídas. */
        spark: points.map((p) => {
          const v = def.value(p.stats);
          return def.format === 'count' && v != null && p.units ? v / p.units : v;
        }),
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
  protected readonly palette = signal<Palette>(this.readPalette());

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
  protected readonly grainLabel = computed(() => this.grainBase.find((g) => g.value === this.effectiveGrain())?.label ?? '');
  protected readonly grainValue = this.effectiveGrain;
  protected readonly downloadIcon = SC_ICONS.descargar;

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
    };
    win.addEventListener('message', onMessage);

    /* Lo que está abierto (calendario, desplegables, definiciones) se cierra cuando el foco sale del iframe y cuando
     * quien mira hace scroll fuera de ello. Un clic en el Supervisor no llega aquí, así que PrimeNG no lo ve como «clic
     * fuera»; y con los filtros fijos, un panel abierto se iría con la página por detrás de ellos (DD-299). Se cierra
     * como lo cierra PrimeNG: con un clic fuera de él. */
    const doc = this.doc;
    const cerrarCapas = () => {
      if (!doc.querySelector(CAPAS_ABIERTAS)) return;
      for (const type of ['mousedown', 'click']) doc.body.dispatchEvent(new MouseEvent(type, { bubbles: true, button: 0 }));
    };
    /* Al salir, después del `blur`, y otra vez cada 100 ms mientras siga algo abierto y el foco no vuelva: PrimeNG solo
     * escucha el clic de fuera cuando el panel ha terminado de abrirse, y salir justo después de abrirlo no lo cerraba. */
    const alSalir = () => {
      let intentos = 0;
      const intentar = () => {
        cerrarCapas();
        if (doc.querySelector(CAPAS_ABIERTAS) && !doc.hasFocus() && ++intentos < 10) setTimeout(intentar, 100);
      };
      setTimeout(intentar);
    };
    /* La rueda o el dedo, no el evento `scroll`: también lo lanza el navegador al llevar a la vista lo que se enfoca, y
     * cerraría el calendario nada más abrirlo. Bajar dentro de un desplegable largo no lo cierra. */
    const alBajar = (e: Event) => {
      if (!(e.target instanceof Element && e.target.closest(CAPAS_ABIERTAS))) cerrarCapas();
    };
    win.addEventListener('blur', alSalir);
    doc.addEventListener('wheel', alBajar, { passive: true });
    doc.addEventListener('touchmove', alBajar, { passive: true });
    /* Escape cierra también con el foco en un atajo o tras clicar el fondo del panel, donde PrimeNG no lo escucha. Como
     * su propio Escape, devuelve el foco al campo; antes de cerrar, para que el foco no lo vuelva a abrir. */
    const onKeydown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || !doc.querySelector(CAPAS_ABIERTAS)) return;
      if (doc.querySelector(CALENDARIO)) doc.querySelector<HTMLInputElement>('sc-datepicker input')?.focus();
      cerrarCapas();
    };
    doc.addEventListener('keydown', onKeydown);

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
      win.removeEventListener('blur', alSalir);
      doc.removeEventListener('wheel', alBajar);
      doc.removeEventListener('touchmove', alBajar);
      doc.removeEventListener('keydown', onKeydown);
      ro.disconnect();
    });
  }

  /** El período elegido. Vaciar el campo a mano no deja el monitor sin fechas: vuelve a «Este año». */
  protected setPeriod(v: readonly (Date | null)[] | null): void {
    this.period.set(v?.[0] ? v : (PERIODO_INICIAL.resolve() as readonly Date[]));
  }

  /** «Exportar», en el panel del detalle: el Excel de esa tabla tal como se ve, sin aviso (la descarga es el resultado). */
  protected download(): void {
    this.xlsx.export({
      headers: this.columns().map((c) => c.header),
      rows: this.rows().map((r) => this.columns().map((c) => r[c.field] ?? '')),
      sheetName: 'Ley SAC',
      filePrefix: `ley-sac_${isoDia(this.span().from)}_${isoDia(this.span().to)}_${this.effectiveGrain()}`,
    });
  }

  protected baseOptions(tick: (v: number) => string, y: { min?: number; max?: number }): ChartOptions {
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
