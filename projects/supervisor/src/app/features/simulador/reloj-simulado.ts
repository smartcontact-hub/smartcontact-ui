import { almacenDeSesion } from '@core/utils/almacen';
import { ahoraEn, diaDeLaSemana } from '@features/admin/repositories/state/horarios.core.mjs';

/**
 * EL RELOJ DEL SIMULADOR (DD-283): la hora del mundo, que puede ir a la de verdad, más deprisa, parada o en otro día.
 *
 *   ?simulador=0     el Supervisor de siempre, sin mundo (cifras de demostración que se mueven solas)
 *   ?simulador=1     con mundo, aunque lo abra un navegador automático
 *   ?hora=2026-12-14T10:00   el mundo empieza a esa hora de Madrid
 *   ?velocidad=0|1|10|60     parado, a la de verdad, diez o sesenta veces más rápido
 *
 * Sin nada en la dirección, el mundo va a la hora de verdad. Un navegador automático (`navigator.webdriver`) no lo
 * enciende salvo con `?simulador=1`, como la carga simulada: así las pruebas de antes siguen viendo sus cifras fijas.
 * Lo elegido se recuerda en la pestaña (`sessionStorage`): sobrevive a recargar y no a cerrarla.
 */

export const ZONA_DEL_MUNDO = 'Europe/Madrid';
export const VELOCIDADES = [0, 1, 10, 60] as const;
export type Velocidad = (typeof VELOCIDADES)[number];

const CLAVE = 'sc-simulador-reloj';

export interface EstadoDelReloj {
  /** Instante del mundo (ms) en el momento `anclaReal`. */
  readonly anclaMundo: number;
  readonly anclaReal: number;
  readonly velocidad: Velocidad;
}

/** Dónde está el mundo en un instante: su día en Madrid, el segundo del día y el día de la semana (0 = lunes). */
export interface Momento {
  readonly ms: number;
  readonly dia: string;
  readonly segundo: number;
  readonly diaDeLaSemana: number;
}

export function momentoDe(ms: number): Momento {
  const fecha = new Date(ms);
  const { fecha: dia, minutos } = ahoraEn(ZONA_DEL_MUNDO, fecha);
  return { ms, dia, segundo: minutos * 60 + fecha.getUTCSeconds(), diaDeLaSemana: diaDeLaSemana(dia) };
}

/** El instante en que en Madrid es ese día a esos minutos (resuelve el cambio de hora con dos pasadas). */
export function instanteEnMadrid(dia: string, minutos: number): number {
  const [y, m, d] = dia.split('-').map(Number);
  let ms = Date.UTC(y, m - 1, d, 0, minutos);
  for (let i = 0; i < 2; i++) {
    const visto = ahoraEn(ZONA_DEL_MUNDO, new Date(ms));
    const [vy, vm, vd] = visto.fecha.split('-').map(Number);
    const dias = (Date.UTC(vy, vm - 1, vd) - Date.UTC(y, m - 1, d)) / 86400000;
    ms -= (dias * 1440 + visto.minutos - minutos) * 60000;
  }
  return ms;
}

/** Si el mundo está encendido en esta pestaña: lo dice la dirección; si no, sí salvo para un navegador automático. */
export function simuladorEncendido(): boolean {
  if (typeof window === 'undefined') return false;
  const pedido = new URLSearchParams(window.location.search).get('simulador');
  if (pedido === '0') return false;
  if (pedido === '1') return true;
  return !navigator.webdriver;
}

const esVelocidad = (v: number): v is Velocidad => (VELOCIDADES as readonly number[]).includes(v);

/** El reloj con que arranca la pestaña: la dirección manda, luego lo recordado, y si no, la hora de verdad. */
export function relojInicial(ahoraReal = Date.now()): EstadoDelReloj {
  const params = typeof window === 'undefined' ? new URLSearchParams() : new URLSearchParams(window.location.search);
  let estado: EstadoDelReloj = { anclaMundo: ahoraReal, anclaReal: ahoraReal, velocidad: 1 };
  try {
    const guardado = JSON.parse(almacenDeSesion()?.getItem(CLAVE) ?? 'null') as EstadoDelReloj | null;
    if (guardado && Number.isFinite(guardado.anclaMundo) && Number.isFinite(guardado.anclaReal) && esVelocidad(guardado.velocidad)) estado = guardado;
  } catch {
    // almacenamiento bloqueado o roto: la hora de verdad
  }
  const hora = params.get('hora');
  const coincide = hora?.match(/^(\d{4}-\d{2}-\d{2})T(\d{1,2}):(\d{2})$/);
  if (coincide) estado = { ...estado, anclaMundo: instanteEnMadrid(coincide[1], Number(coincide[2]) * 60 + Number(coincide[3])), anclaReal: ahoraReal };
  const velocidad = Number(params.get('velocidad'));
  if (params.has('velocidad') && esVelocidad(velocidad)) estado = { ...enElMundo(estado, ahoraReal), velocidad };
  return estado;
}

/** El instante del mundo para una hora real. */
export const instanteDelMundo = (r: EstadoDelReloj, ahoraReal = Date.now()): number => r.anclaMundo + (ahoraReal - r.anclaReal) * r.velocidad;

/** El mismo reloj, re-anclado ahora (para cambiar la velocidad sin que el mundo salte). */
export const enElMundo = (r: EstadoDelReloj, ahoraReal = Date.now()): EstadoDelReloj => ({ ...r, anclaMundo: instanteDelMundo(r, ahoraReal), anclaReal: ahoraReal });

export function guardarReloj(r: EstadoDelReloj): void {
  try {
    almacenDeSesion()?.setItem(CLAVE, JSON.stringify(r));
  } catch {
    // almacenamiento bloqueado: el reloj dura lo que la página
  }
}
