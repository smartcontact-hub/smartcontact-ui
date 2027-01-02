import { Component, Directive, ElementRef, inject, input } from '@angular/core';
import { annotate } from 'rough-notation';
import type { RoughAnnotation } from 'rough-notation/lib/model';

type Trazo = 'underline' | 'circle' | 'box' | 'bracket' | 'strike-through' | 'highlight';
/** Un hueco no lleva trazo: va pintado, con lo que mide dentro. */
type Marcado = Trazo | 'hueco';
/** Cuánto se separa el trazo de lo que marca: el círculo, lo bastante para no pisar las letras. */
const HUECO: Readonly<Record<Trazo, number | [number, number]>> = { underline: 2, highlight: [0, 3], circle: [5, 11], bracket: [2, 8], box: 6, 'strike-through': 0 };
/** Y a cuánto se queda la punta de la flecha, a los lados y por arriba o por abajo. */
const PUNTA: Readonly<Record<Marcado, readonly [number, number]>> = { underline: [10, 9], highlight: [8, 6], circle: [18, 11], bracket: [20, 11], box: [13, 12], 'strike-through': [8, 6], hueco: [6, 5] };

/** Lo que se marca a lápiz en un ejemplo. La clave la usan las notas para saber a dónde señalan. */
@Directive({ selector: '[appTrazo]', host: { '[attr.data-trazo]': 'tipo()' } })
export class LoMarcado {
  readonly tipo = input.required<Marcado>({ alias: 'appTrazo' });
  readonly clave = input('');
  /** Qué falla ahí y dónde se explica: solo en la pantalla de practicar, que lo escribe al encontrarlo. */
  readonly nota = input('');
  readonly leccion = input(0);
  readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
}

/** Una nota escrita a mano junto a lo que explica. La flecha la pone la lección. */
@Component({
  selector: 'app-apunte',
  host: { class: 'apunte' },
  template: `{{ texto() }}`,
})
export class Apunte {
  /** A qué señala: una clave, o varias separadas por espacios. */
  readonly de = input.required<string>();
  readonly texto = input.required<string>();
  readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
}

export interface Caja { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
export const cajaDe = (e: HTMLElement, fuera: HTMLElement): Caja => {
  const f = fuera.getBoundingClientRect();
  const d = e.getBoundingClientRect();
  return { x: d.left - f.left, y: d.top - f.top, w: d.width, h: d.height };
};

/** El trazo a mano (rough-notation, MIT). Toma el color del lado en que está. */
export const traza = (e: HTMLElement, tipo: Marcado, animado: boolean): RoughAnnotation | null =>
  tipo === 'hueco' ? null : annotate(e, { type: tipo, color: 'currentColor', strokeWidth: tipo === 'highlight' ? 1 : tipo === 'strike-through' ? 1.5 : 2, padding: HUECO[tipo], iterations: tipo === 'strike-through' ? 1 : 2, multiline: tipo === 'highlight', brackets: 'right', animate: animado, animationDuration: 500 });

const entre = (x: number, a: number, b: number): number => (a > b ? (a + b) / 2 : Math.max(a, Math.min(b, x)));

/** De la nota a lo marcado, por el lado más corto y con la curva de una muñeca. */
export const flecha = (nota: Caja, m: Caja, tipo: Marcado): string => {
  const [lado, alto] = PUNTA[tipo];
  const cx = nota.x + nota.w / 2;
  const mx = m.x + m.w / 2;
  let a: readonly [number, number];
  let z: readonly [number, number];
  const debajo = nota.y >= m.y + m.h;
  if (debajo || nota.y + nota.h <= m.y) {
    const x = entre(mx + (cx >= mx ? 20 : -20), nota.x + 10, nota.x + nota.w - 10);
    a = [x, debajo ? nota.y - 1 : nota.y + nota.h + 1];
    z = [entre(x, m.x + 6, m.x + m.w - 6), debajo ? m.y + m.h + alto : m.y - alto];
  } else {
    const derecha = nota.x >= mx;
    const y = nota.y + nota.h / 2;
    a = [derecha ? nota.x - 5 : nota.x + nota.w + 5, y];
    z = [derecha ? m.x + m.w + lado : m.x - lado, entre(y, m.y + 5, m.y + m.h - 5)];
  }
  const [dx, dy] = [z[0] - a[0], z[1] - a[1]];
  // Curva, pero poca: una nota lejana no da la vuelta por encima de lo demás.
  const gira = (dx * (debajo ? 1 : -1) >= 0 ? 1 : -1) * Math.min(0.24, 13 / Math.hypot(dx, dy));
  const c = [(a[0] + z[0]) / 2 - dy * gira, (a[1] + z[1]) / 2 + dx * gira] as const;
  const rumbo = Math.atan2(z[1] - c[1], z[0] - c[0]);
  const pelo = (g: number): string => `${(z[0] - 9 * Math.cos(rumbo + g)).toFixed(1)} ${(z[1] - 9 * Math.sin(rumbo + g)).toFixed(1)}`;
  const p = ([x, y]: readonly [number, number]): string => `${x.toFixed(1)} ${y.toFixed(1)}`;
  return `M${p(a)}Q${p(c)} ${p(z)}M${pelo(0.5)}L${p(z)}L${pelo(-0.55)}`;
};
