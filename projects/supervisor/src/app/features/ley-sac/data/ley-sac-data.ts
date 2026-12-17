import { DEMO_ENTITIES } from '@features/dashboard/data/demo-entities';

/**
 * DATOS DE MUESTRA DE LA LEY SAC (experiencia telefónica): llamadas por hora, con lo que mide la ley (intención en
 * menos de 3 min, descuelgue del agente en menos de 3 min, consentimiento de grabación). Generador determinista: la
 * misma combinación de filtros da siempre las mismas cifras, sin red ni aleatorio de verdad.
 *
 * Reutilizable desde cualquier pantalla del Supervisor: `horas(filtros)` devuelve la serie horaria del período y las
 * funciones `agrupar` / `evolucion` / `heatmap` la resumen. Los servicios son los de la demo del Dashboard, para que un
 * mismo nombre signifique lo mismo en toda la app.
 *
 * Hay datos desde el 1 de enero de 2023 hasta la hora en curso: «Hoy» lleva lo que va de día.
 */

/** El primer día con datos: el calendario del período no deja ir más atrás. */
export const SAC_FIRST_DAY = new Date(2023, 0, 1);

export const SAC_SERVICES: readonly string[] = DEMO_ENTITIES.services.slice(0, 4);
export const SAC_CLIENT_TYPES = ['Vulnerable', 'No vulnerable'] as const;
export const SAC_LANGUAGES = ['Castellano', 'Catalán', 'Euskera', 'Gallego', 'Valenciano'] as const;
export const SAC_MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'] as const;
export const SAC_WEEKDAYS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] as const;

const SVC_BASE = [565, 295, 315, 175];
const LANG_SHARES = [0.745, 0.1, 0.042, 0.061, 0.052];
const TYPE_SHARES = [0.18, 0.82];
const HR_WEIGHTS = [
  0.14, 0.1, 0.08, 0.07, 0.06, 0.08, 0.15, 0.42, 1.12, 1.48, 1.53, 1.48, 1.24, 1.05, 0.96, 1.14, 1.38, 1.33, 1.11, 0.78,
  0.52, 0.37, 0.28, 0.2,
];
const HR_SUM = HR_WEIGHTS.reduce((a, b) => a + b, 0);

export const SAC_STAT_KEYS = [
  'calls',
  'intention',
  'intent3',
  'agentReq',
  'agentServed',
  'agent3',
  'consentAsked',
  'consentYes',
  'intentSecs',
  'agentSecs',
] as const;
export type SacStatKey = (typeof SAC_STAT_KEYS)[number];
export type SacStats = Record<SacStatKey, number>;

/** `'all'` o el índice en su lista; y el período, de `from` a `to`, los dos días enteros. */
export interface SacFilters {
  readonly service: 'all' | number;
  readonly clientType: 'all' | number;
  readonly language: 'all' | number;
  readonly from: Date;
  readonly to: Date;
}

/** Lo que filtra sin fechas: la serie de un año se calcula una vez por combinación y se recorta al período. */
type SacSegment = Pick<SacFilters, 'service' | 'clientType' | 'language'>;

export type SacGrain = 'hour' | 'weekday' | 'monthday' | 'month' | 'year';

/** Una hora: cuándo y qué pasó. */
export interface SacHour {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly weekday: number; // 0 = lunes
  readonly hour: number;
  readonly stats: SacStats;
}

export const emptyStats = (): SacStats =>
  Object.fromEntries(SAC_STAT_KEYS.map((k) => [k, 0])) as SacStats;

function addInto(a: SacStats, b: SacStats): SacStats {
  for (const k of SAC_STAT_KEYS) a[k] += b[k];
  return a;
}

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const seeded = (n: number) => {
  let x = n | 0;
  x ^= x >>> 16;
  x = Math.imul(x, 0x7feb352d);
  x ^= x >>> 15;
  x = Math.imul(x, 0x846ca68b);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967295;
};
const stochastic = (n: number, p: number, r: number) => {
  const v = n * clamp(p, 0, 1);
  const base = Math.floor(v);
  return Math.min(n, base + (r < v - base ? 1 : 0));
};

function sample(y: number, m: number, d: number, h: number, s: number, t: number, l: number, wd: number): SacStats | null {
  const hash = (y * 91 + m * 113 + d * 97 + h * 181 + s * 21841 + t * 19333 + l * 3821) | 0;
  const r = seeded(hash);
  const r2 = seeded(hash + 311);
  const r3 = seeded(hash + 733);
  const weekend = wd > 4 ? (wd === 6 ? 0.68 : 0.76) : 1;
  const stress = HR_WEIGHTS[h] > 1.25 ? 1 : 0;
  const seasonal = 1 + 0.105 * Math.sin(((m + 1) * Math.PI) / 6 + 0.8) + (m === 7 ? 0.07 : 0);
  const annual = 1 + (y - 2023) * 0.063;
  const exp =
    SVC_BASE[s] * LANG_SHARES[l] * TYPE_SHARES[t] * (HR_WEIGHTS[h] / HR_SUM) * weekend * seasonal * annual * (0.78 + 0.44 * r);
  const calls = Math.max(0, Math.floor(exp + r2));
  if (!calls) return null;
  const vul = t === 0;
  const intention = stochastic(
    calls,
    clamp(0.972 - (vul ? 0.018 : 0) - (s === 3 ? 0.023 : 0) - 0.014 * stress + (y - 2023) * 0.0026, 0.75, 0.999),
    seeded(hash + 112),
  );
  const intent3 = stochastic(
    intention,
    clamp(
      0.964 - (vul ? 0.019 : 0) - (s === 1 ? 0.019 : 0) - (s === 3 ? 0.021 : 0) - 0.028 * stress + 0.008 * Math.sin(m * 0.6 + l) + (y - 2023) * 0.003,
      0.79,
      0.998,
    ),
    seeded(hash + 224),
  );
  const agentReq = stochastic(calls, [0.31, 0.56, 0.37, 0.79][s] + (vul ? 0.045 : 0), seeded(hash + 336));
  const agentServed = stochastic(agentReq, clamp(0.982 - (vul ? 0.008 : 0) - 0.011 * stress, 0.87, 0.999), seeded(hash + 448));
  const agent3 = stochastic(
    agentServed,
    clamp(0.964 - (vul ? 0.021 : 0) - (s === 3 ? 0.019 : 0) - 0.025 * stress + 0.012 * Math.cos(m * 0.48 + 1) + (y - 2023) * 0.003, 0.7, 0.995),
    seeded(hash + 559),
  );
  const consentAsked = stochastic(calls, clamp(0.885 - (s === 1 ? 0.045 : 0), 0.5, 0.98), seeded(hash + 671));
  const consentYes = stochastic(
    consentAsked,
    clamp(0.775 - (vul ? 0.035 : 0) + (l === 0 ? 0.01 : 0) + 0.02 * Math.cos(m * 0.45 + 2) + 0.028 * (r3 - 0.5) + (y - 2023) * 0.003, 0.35, 0.95),
    seeded(hash + 782),
  );
  const intentAvg = clamp(43 + (s === 3 ? 11 : 0) + (vul ? 6 : 0) + stress * 13 + (h >= 18 ? 7 : 0) + 8 * Math.sin(m * 0.65 + 0.4) + (r2 - 0.5) * 12 - (y - 2023) * 1.1, 18, 150);
  const agentAvg = clamp(69 + (s === 3 ? 19 : 0) + (vul ? 9 : 0) + stress * 22 + (h >= 18 ? 6 : 0) + 12 * Math.sin(m * 0.55 + 0.8) + (r3 - 0.5) * 14 - (y - 2023) * 2.3, 25, 170);
  return {
    calls,
    intention,
    intent3,
    agentReq,
    agentServed,
    agent3,
    consentAsked,
    consentYes,
    intentSecs: intentAvg * intention,
    agentSecs: agentAvg * agentServed,
  };
}

const cache = new Map<string, readonly SacHour[]>();

/**
 * Las horas de un año con los filtros puestos, hasta la hora en curso si es el año de hoy. Con caché: cambiar de filtro
 * y volver es inmediato. La clave lleva la hora del corte, así que el año en curso se rehace cuando cambia la hora.
 */
function horasDelAño(f: SacSegment, year: number, ahora: Date): readonly SacHour[] {
  const enCurso = year === ahora.getFullYear();
  const key = [year, f.service, f.clientType, f.language, enCurso ? ahora.toDateString() + ahora.getHours() : ''].join('|');
  const hit = cache.get(key);
  if (hit) return hit;
  const ss = f.service === 'all' ? [0, 1, 2, 3] : [f.service];
  const ts = f.clientType === 'all' ? [0, 1] : [f.clientType];
  const ls = f.language === 'all' ? [0, 1, 2, 3, 4] : [f.language];
  const out: SacHour[] = [];
  for (let month = 0; month < 12; month++) {
    if (enCurso && month > ahora.getMonth()) break;
    const last = new Date(year, month + 1, 0).getDate();
    for (let day = 1; day <= last; day++) {
      const hoy = enCurso && month === ahora.getMonth() && day === ahora.getDate();
      if (enCurso && month === ahora.getMonth() && day > ahora.getDate()) break;
      const weekday = (new Date(year, month, day).getDay() + 6) % 7;
      for (let hour = 0; hour < 24; hour++) {
        if (hoy && hour > ahora.getHours()) break;
        const stats = emptyStats();
        let any = false;
        for (const s of ss)
          for (const t of ts)
            for (const l of ls) {
              const v = sample(year, month, day, hour, s, t, l, weekday);
              if (v) {
                addInto(stats, v);
                any = true;
              }
            }
        if (any) out.push({ year, month, day, weekday, hour, stats });
      }
    }
  }
  cache.set(key, out);
  return out;
}

/** Medianoche de ese día: el número con que se comparan días sin que la hora cuente. */
const dia = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();

/** Días naturales del período, los dos extremos incluidos. */
export const diasDelPeriodo = (f: Pick<SacFilters, 'from' | 'to'>) =>
  Math.round((dia(f.to) - dia(f.from)) / 86_400_000) + 1;

/** Las horas del período con los filtros puestos, de la más antigua a la más reciente. */
export function horas(f: SacFilters, ahora = new Date()): readonly SacHour[] {
  const desde = dia(f.from);
  const hasta = dia(f.to);
  const out: SacHour[] = [];
  for (let year = f.from.getFullYear(); year <= f.to.getFullYear(); year++) {
    for (const h of horasDelAño(f, year, ahora)) {
      const t = new Date(h.year, h.month, h.day).getTime();
      if (t >= desde && t <= hasta) out.push(h);
    }
  }
  return out;
}

export const total = (hours: readonly SacHour[]): SacStats => hours.reduce((acc, h) => addInto(acc, h.stats), emptyStats());

export interface SacBucket {
  readonly label: string;
  readonly stats: SacStats;
}

/**
 * Las agrupaciones que dan más de un grupo en el período: «Mes» en un período de un solo mes, o «Día semana» en un
 * solo día, darían una barra. «Hora» vale siempre.
 */
export function agrupacionesUtiles(f: Pick<SacFilters, 'from' | 'to'>): ReadonlySet<SacGrain> {
  const dias = diasDelPeriodo(f);
  const otroMes = f.from.getFullYear() !== f.to.getFullYear() || f.from.getMonth() !== f.to.getMonth();
  const otroAño = f.from.getFullYear() !== f.to.getFullYear();
  const utiles: SacGrain[] = ['hour'];
  if (dias > 1) utiles.push('weekday', 'monthday');
  if (otroMes) utiles.push('month');
  if (otroAño) utiles.push('year');
  return new Set(utiles);
}

/** Suma por la granularidad pedida, dentro del período. Con más de un año, los meses llevan el año. */
export function agrupar(f: SacFilters, grain: SacGrain): readonly SacBucket[] {
  const hours = horas(f);
  const años = f.to.getFullYear() - f.from.getFullYear() + 1;
  const primerAño = f.from.getFullYear();
  const spec: Record<SacGrain, { n: number; idx: (h: SacHour) => number; label: (i: number) => string }> = {
    hour: { n: 24, idx: (h) => h.hour, label: (i) => `${String(i).padStart(2, '0')}h` },
    weekday: { n: 7, idx: (h) => h.weekday, label: (i) => SAC_WEEKDAYS[i] },
    monthday: { n: 31, idx: (h) => h.day - 1, label: (i) => String(i + 1) },
    month: {
      n: 12 * años,
      idx: (h) => (h.year - primerAño) * 12 + h.month,
      label: (i) => (años > 1 ? `${SAC_MONTHS[i % 12]} ${primerAño + Math.floor(i / 12)}` : SAC_MONTHS[i % 12]),
    },
    year: { n: años, idx: (h) => h.year - primerAño, label: (i) => String(primerAño + i) },
  };
  const s = spec[grain];
  const buckets = Array.from({ length: s.n }, emptyStats);
  for (const h of hours) addInto(buckets[s.idx(h)], h.stats);
  return buckets
    .map((stats, i) => ({ label: s.label(i), stats }))
    .filter((b) => (grain !== 'month' && grain !== 'year') || b.stats.calls > 0);
}

/** Un punto de la línea pequeña: lo que pasó y en cuántas unidades (días u horas) se repartió. */
export interface SacPoint {
  readonly units: number;
  readonly stats: SacStats;
}

/**
 * La evolución dentro del período, para la línea pequeña de cada indicador: por horas en un período de uno o dos días,
 * por días hasta unos tres meses y por meses en lo demás. `units` son los días (o las horas) que lleva cada punto, para
 * pasar un recuento a su media: si no, el día o el mes en curso, a medias, parecerían una caída.
 */
export function evolucion(f: SacFilters): readonly SacPoint[] {
  const dias = diasDelPeriodo(f);
  const paso: (h: SacHour) => string =
    dias <= 2 ? (h) => `${h.year}-${h.month}-${h.day}-${h.hour}` : dias <= 92 ? (h) => `${h.year}-${h.month}-${h.day}` : (h) => `${h.year}-${h.month}`;
  const unidad: (h: SacHour) => string = dias <= 2 ? () => '' : dias <= 92 ? (h) => String(h.hour) : (h) => String(h.day);
  const puntos = new Map<string, { stats: SacStats; units: Set<string> }>();
  for (const h of horas(f)) {
    const k = paso(h);
    const p = puntos.get(k) ?? { stats: emptyStats(), units: new Set<string>() };
    addInto(p.stats, h.stats);
    p.units.add(unidad(h));
    puntos.set(k, p);
  }
  return [...puntos.values()].map((p) => ({ units: p.units.size, stats: p.stats }));
}

/** Matriz día de la semana × franja de 2 h (7 × 12), en llamadas. */
export function heatmap(f: SacFilters): number[][] {
  const grid = Array.from({ length: 7 }, () => new Array<number>(12).fill(0));
  for (const h of horas(f)) grid[h.weekday][Math.floor(h.hour / 2)] += h.stats.calls;
  return grid;
}

// ─── Indicadores ────────────────────────────────────────────────────────────

export type SacKpiId = 'intentPct' | 'agentPct' | 'consentTotal' | 'intentAvg' | 'agentAvg' | 'consentPct';
export type SacKpiFormat = 'pct' | 'time' | 'count';

export interface SacKpiDef {
  readonly id: SacKpiId;
  readonly label: string;
  readonly base: string;
  readonly formula: string;
  readonly format: SacKpiFormat;
  /** Umbral de la Ley SAC, si lo hay: por debajo, la cifra va en rojo y lo dice con texto. */
  readonly target?: number;
  readonly value: (s: SacStats) => number | null;
}

const pct = (n: number, d: number) => (d > 0 ? (100 * n) / d : null);

export const SAC_KPIS: readonly SacKpiDef[] = [
  { id: 'intentPct', label: 'Intención en menos de 3 min', base: 'Sobre llamadas recibidas', formula: 'Intenciones en < 3 min / llamadas recibidas', format: 'pct', target: 95, value: (s) => pct(s.intent3, s.calls) },
  { id: 'agentPct', label: 'Atendidas por agente en menos de 3 min', base: 'Sobre solicitudes de agente', formula: 'Descuelgues en < 3 min / solicitudes de agente', format: 'pct', target: 95, value: (s) => pct(s.agent3, s.agentReq) },
  { id: 'consentTotal', label: 'Llamadas con consentimiento de grabación', base: 'Total de consentimientos', formula: 'Suma de consentimientos aceptados', format: 'count', value: (s) => s.consentYes },
  { id: 'intentAvg', label: 'Tiempo medio hasta presentar intención', base: 'Desde el inicio de la llamada', formula: 'Segundos hasta la intención / intenciones', format: 'time', value: (s) => (s.intention ? s.intentSecs / s.intention : null) },
  { id: 'agentAvg', label: 'Tiempo medio hasta el descuelgue del agente', base: 'Desde la solicitud de agente', formula: 'Segundos hasta el descuelgue / llamadas atendidas', format: 'time', value: (s) => (s.agentServed ? s.agentSecs / s.agentServed : null) },
  { id: 'consentPct', label: 'Porcentaje que consiente la grabación', base: 'De llamadas con solicitud', formula: 'Consentimientos / solicitudes de consentimiento', format: 'pct', value: (s) => pct(s.consentYes, s.consentAsked) },
];

const nf0 = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 });
const nf1 = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export const fmtCount = (n: number | null) => (n == null || !Number.isFinite(n) ? '—' : nf0.format(Math.round(n)));
export const fmtPct = (n: number | null) => (n == null || !Number.isFinite(n) ? '—' : `${nf1.format(n)} %`);
export const fmtTime = (n: number | null) => {
  if (n == null || !Number.isFinite(n)) return '—';
  const s = Math.round(n);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};
export const fmtKpi = (format: SacKpiFormat, n: number | null) =>
  format === 'pct' ? fmtPct(n) : format === 'time' ? fmtTime(n) : fmtCount(n);
