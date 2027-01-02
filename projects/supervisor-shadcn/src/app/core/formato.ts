const entero = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 });
const decimal = new Intl.NumberFormat('es-ES', { maximumFractionDigits: 1 });
export const num = (n: number) => entero.format(n);
export const dec = (n: number) => decimal.format(n);
export const pct = (n: number | null) => (n == null ? '—' : `${entero.format(n)}\u00a0%`);
export const euros = (n: number) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: n < 100 ? 2 : 0 }).format(n);

/** 134 → «2:14»; 3725 → «1:02:05». */
export function reloj(segundos: number): string {
  const s = Math.max(0, Math.round(segundos));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}
/** 134 → «2 min»; 3725 → «1 h 2 min». */
export function duracion(segundos: number): string {
  const s = Math.max(0, Math.round(segundos));
  if (s < 60) return `${s} s`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min`;
  const resto = m % 60;
  return resto ? `${Math.floor(m / 60)} h ${resto} min` : `${Math.floor(m / 60)} h`;
}
/** Segundo del día → «11:42». */
export const hora = (segundo: number) => `${Math.floor(segundo / 3600)}:${String(Math.floor((segundo % 3600) / 60)).padStart(2, '0')}`;
export const minutosAHora = (min: number) => hora(min * 60);

const corto = new Intl.DateTimeFormat('es-ES', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const largo = new Intl.DateTimeFormat('es-ES', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const fechaUtc = (iso: string) => new Date(`${iso}T12:00:00Z`);
export const diaCorto = (iso: string) => corto.format(fechaUtc(iso)).replace(/[.,]/g, '');
export const diaLargo = (iso: string) => largo.format(fechaUtc(iso));
export function sumarDias(iso: string, n: number): string {
  const d = fechaUtc(iso);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
/** «Hoy», «Ayer» o «mar 29 dic», contado desde el día de los datos. */
export const diaRelativo = (iso: string, hoy: string) => (iso === hoy ? 'Hoy' : iso === sumarDias(hoy, -1) ? 'Ayer' : diaCorto(iso));
/** «12 nov», y con el año si no es este. */
export const conAnio = (iso: string, hoy: string) => `${diaCorto(iso).split(' ').slice(1).join(' ')}${iso.slice(0, 4) === hoy.slice(0, 4) ? '' : ` ${iso.slice(0, 4)}`}`;
export const cuantos = (n: number, uno: string, varios: string) => `${num(n)} ${n === 1 ? uno : varios}`;
export const iniciales = (nombre: string) =>
  nombre
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0] ?? '')
    .join('')
    .toUpperCase();
export const lista = (xs: readonly string[]) => new Intl.ListFormat('es-ES', { type: 'conjunction' }).format(xs);
export const plano = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
/** Una frase suelta bajo un título no lleva punto; si son varias, sí. */
export const sinPunto = (t: string) => (/[.?!]\s/.test(t) ? t : t.replace(/\.$/, ''));
/** «8:00», no «08:00», como en el resto de la plataforma. */
export const sinCeros = (t: string) => t.replace(/\b0(\d:)/g, '$1');
