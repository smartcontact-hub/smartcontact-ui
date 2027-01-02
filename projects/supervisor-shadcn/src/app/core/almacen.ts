import { effect, type Signal, signal, type WritableSignal } from '@angular/core';

/** Lo guardado por otra versión, o tocado a mano, puede no ser lo que se espera: entonces se empieza de cero. */
const clase = (x: unknown) => (Array.isArray(x) ? 'lista' : x === null ? 'nada' : typeof x);
const encaja = (leido: unknown, inicial: unknown) => clase(inicial) === 'nada' || clase(leido) === clase(inicial);

/** Una señal que se acuerda de su valor entre visitas. Sin almacenamiento (navegador que lo bloquea), dura la página. */
export function recordada<T>(clave: string, inicial: T): WritableSignal<T> {
  let valor = inicial;
  try {
    const guardado = localStorage.getItem(`shadcn-${clave}`);
    if (guardado != null) {
      const leido: unknown = JSON.parse(guardado);
      if (encaja(leido, inicial)) valor = leido as T;
    }
  } catch {
    // se queda el inicial
  }
  const s = signal<T>(valor);
  effect(() => {
    const v = s();
    try {
      localStorage.setItem(`shadcn-${clave}`, JSON.stringify(v));
    } catch {
      // no se guarda
    }
  });
  return s;
}

/** Quita o pone un valor en una lista sin repetir. */
export const alternar = <T>(xs: readonly T[], x: T): readonly T[] => (xs.includes(x) ? xs.filter((y) => y !== x) : [...xs, x]);
export type Lectura<T> = Signal<T>;
