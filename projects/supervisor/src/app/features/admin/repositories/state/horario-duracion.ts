import { cruzaMedianoche, MINUTOS_DEL_DIA, type Semana } from './horarios.core.mjs';

/**
 * Cuánto se atiende, en horas: al lado de cada día del mapa y en el resumen del editor (DD-294).
 *
 * Corto a propósito («7 h 30», no «7 h 30 min»): la columna de las horas de cada día mide lo mismo con «9 h» que con
 * «23 h 30», y nada del mapa se mueve al cambiar una franja.
 */

/** Los minutos que se atiende en la semana. La franja que cruza la medianoche cuenta hasta las 24 y desde las 0. */
export function minutosDeLaSemana(semana: Semana): number {
  return semana.reduce((s, dia) => s + dia.reduce((t, [a, b]) => t + (cruzaMedianoche([a, b]) ? MINUTOS_DEL_DIA - a + b : b - a), 0), 0);
}

/** «9 h», «7 h 30», «8 h 05», con los textos de cada idioma (`sv.duration_h` y `sv.duration_hm`). */
export function duracionCorta(minutos: number, texto: (clave: 'duration_h' | 'duration_hm', params: Record<string, string | number>) => string): string {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return m === 0 ? texto('duration_h', { h }) : texto('duration_hm', { h, m: String(m).padStart(2, '0') });
}
