import type { Nodo, Salida } from '@app/core/recorridos';

export const ANCHO = 216;
export const ALTO = 60;
const SALTO_X = 76;
const SALTO_Y = 92;

export interface Puesto {
  readonly clave: string;
  readonly nodo: Nodo | null;
  readonly padre: Nodo | null;
  readonly salida: Salida | null;
  readonly x: number;
  readonly y: number;
  /** De cada cien que entran, cuántos pasan por aquí. */
  readonly trafico: number;
}
export interface Cable {
  readonly clave: string;
  readonly hasta: string;
  readonly d: string;
  readonly grosor: number;
}

/** El árbol en el lienzo: de izquierda a derecha, las hojas en fila y cada paso centrado en lo que sale de él. */
export function trazar(raiz: Nodo): { puestos: readonly Puesto[]; cables: readonly Cable[]; ancho: number; alto: number } {
  const puestos: Puesto[] = [];
  const cables: Cable[] = [];
  let fila = 0;
  let fondo = 0;
  const pone = (nodo: Nodo | null, padre: Nodo | null, salida: Salida | null, nivel: number, trafico: number): number => {
    const x = nivel * (ANCHO + SALTO_X);
    fondo = Math.max(fondo, x);
    const clave = nodo?.id ?? `${padre?.id}-${salida?.id}`;
    const ramas = nodo?.salidas ?? [];
    let y: number;
    if (!ramas.length) y = fila++ * SALTO_Y;
    else {
      const total = ramas.reduce((a, s) => a + s.peso, 0) || 1;
      const ys = ramas.map((s) => pone(s.nodo, nodo, s, nivel + 1, (trafico * s.peso) / total));
      y = (ys[0] + ys[ys.length - 1]) / 2;
      ramas.forEach((s, i) => {
        const x1 = x + ANCHO;
        const x2 = x + ANCHO + SALTO_X;
        const y1 = y + ALTO / 2;
        const y2 = ys[i] + ALTO / 2;
        const t = (trafico * s.peso) / total;
        cables.push({ clave: `${clave}-${s.id}`, hasta: s.nodo?.id ?? `${clave}-${s.id}`, d: `M${x1},${y1} C${x1 + 38},${y1} ${x2 - 38},${y2} ${x2},${y2}`, grosor: 1.5 + t * 0.11 });
      });
    }
    puestos.push({ clave, nodo, padre, salida, x, y, trafico });
    return y;
  };
  pone(raiz, null, null, 0, 100);
  return { puestos: puestos.sort((a, b) => a.x - b.x || a.y - b.y), cables, ancho: fondo + ANCHO, alto: Math.max(1, fila) * SALTO_Y - (SALTO_Y - ALTO) };
}
