import type { Nodo, Salida } from '@app/core/recorridos';

const ALTO = 80;
const CABECERA = 72;
const RENGLON = 34;
const HUECO_X = 72;
const HUECO_Y = 18;

/** Un paso que se abre en varios lleva sus caminos escritos dentro, un renglón por camino. */
export const seAbre = (n: Nodo | null): n is Nodo => !!n && n.salidas.length > 1;
export const claveDeHueco = (padre: Nodo, salida: Salida) => `${padre.id}|${salida.id}`;

export interface Puesto {
  readonly clave: string;
  readonly nodo: Nodo | null;
  readonly padre: Nodo | null;
  readonly salida: Salida | null;
  readonly x: number;
  readonly y: number;
  readonly ancho: number;
  readonly alto: number;
}
export interface Cable {
  readonly clave: string;
  readonly padre: Nodo;
  readonly salida: Salida;
  readonly hasta: string;
  readonly d: string;
  /** Más gordo cuanta más gente pasa por él. */
  readonly grosor: number;
  /** Dónde va el «+» para meter un paso en medio. */
  readonly x: number;
  readonly y: number;
}

/** El árbol en el lienzo: de izquierda a derecha, las hojas en fila y cada paso centrado en lo que sale de él. */
export function trazar(raiz: Nodo): { puestos: readonly Puesto[]; cables: readonly Cable[]; ancho: number; alto: number } {
  const puestos: Puesto[] = [];
  const cables: Cable[] = [];
  const anchos: number[] = [];
  const mide = (n: Nodo | null, nivel: number): void => {
    anchos[nivel] = Math.max(anchos[nivel] ?? 0, seAbre(n) ? 268 : 232);
    n?.salidas.forEach((s) => mide(s.nodo, nivel + 1));
  };
  mide(raiz, 0);
  const izquierda = anchos.map((_, i) => anchos.slice(0, i).reduce((a, b) => a + b + HUECO_X, 0));
  let fila = 0;

  const pone = (nodo: Nodo | null, padre: Nodo | null, salida: Salida | null, nivel: number, trafico: number): number => {
    const x = izquierda[nivel];
    const ramas = nodo?.salidas ?? [];
    const abre = seAbre(nodo);
    const ancho = abre ? 268 : 232;
    const alto = abre ? CABECERA + ramas.length * RENGLON + 8 : ALTO;
    const clave = nodo ? nodo.id : padre && salida ? claveDeHueco(padre, salida) : 'vacio';
    let y: number;
    if (!nodo || !ramas.length) y = fila++ * (ALTO + HUECO_Y);
    else {
      const total = ramas.reduce((a, s) => a + s.peso, 0) || 1;
      const entradas = ramas.map((s) => pone(s.nodo, nodo, s, nivel + 1, (trafico * s.peso) / total));
      // Con una sola salida, a la misma altura que lo que viene; si se abre, sus caminos centrados frente a ellos.
      const medio = (entradas[0] + entradas[entradas.length - 1]) / 2;
      y = abre ? medio - CABECERA - (ramas.length * RENGLON) / 2 : medio - ALTO / 2;
      ramas.forEach((s, i) => {
        const x1 = x + ancho;
        const x2 = izquierda[nivel + 1];
        const y1 = abre ? y + CABECERA + RENGLON * (i + 0.5) : medio;
        const y2 = entradas[i];
        const recto = x2 - HUECO_X;
        cables.push({
          clave: claveDeHueco(nodo, s), padre: nodo, salida: s, hasta: s.nodo?.id ?? claveDeHueco(nodo, s),
          d: `M${x1},${y1} L${recto},${y1} C${recto + 40},${y1} ${x2 - 40},${y2} ${x2},${y2}`,
          grosor: 1.5 + ((trafico * s.peso) / total) * 0.09, x: recto + HUECO_X / 2, y: (y1 + y2) / 2,
        });
      });
    }
    puestos.push({ clave, nodo, padre, salida, x, y, ancho, alto });
    return y + (abre ? CABECERA / 2 : ALTO / 2);
  };
  pone(raiz, null, null, 0, 100);
  // Un paso con muchos caminos puede asomar por arriba: todo baja hasta que nada quede fuera.
  const techo = Math.min(...puestos.map((p) => p.y));
  const suelo = Math.max(...puestos.map((p) => p.y + p.alto));
  const baja = (d: string) => d.replace(/,(-?[\d.]+)/g, (_, v: string) => `,${Number(v) - techo}`);
  return {
    puestos: puestos.map((p) => ({ ...p, y: p.y - techo })).sort((a, b) => a.x - b.x || a.y - b.y),
    cables: cables.map((c) => ({ ...c, d: baja(c.d), y: c.y - techo })),
    ancho: Math.max(...puestos.map((p) => p.x + p.ancho)),
    alto: suelo - techo,
  };
}
