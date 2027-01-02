import { effect, type Signal, signal, type WritableSignal } from '@angular/core';

/** Una señal que se acuerda de su valor entre visitas. Sin almacenamiento (navegador que lo bloquea), dura la página. */
export function recordada<T>(clave: string, inicial: T): WritableSignal<T> {
  let valor = inicial;
  try {
    const guardado = localStorage.getItem(`shadcn-${clave}`);
    if (guardado != null) valor = JSON.parse(guardado) as T;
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
