import { afterEveryRender, Directive, ElementRef, inject } from '@angular/core';

/** Cuando las filas de una lista cambian de orden, cada una se desliza hasta su sitio en vez de saltar. */
@Directive({ selector: '[appRecoloca]' })
export class Recoloca {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private sitios = new Map<Element, number>();
  private readonly quieto = matchMedia('(prefers-reduced-motion: reduce)');

  constructor() {
    afterEveryRender({
      earlyRead: () => new Map(([...this.el.children] as HTMLElement[]).map((x) => [x as Element, x.offsetTop])),
      write: (ahora) => {
        const antes = this.sitios;
        this.sitios = ahora;
        const orden = (m: Map<Element, number>) => [...m].filter(([x]) => antes.has(x) && ahora.has(x)).sort((a, b) => a[1] - b[1]).map(([x]) => x);
        const [viejo, nuevo] = [orden(antes), orden(ahora)];
        if (this.quieto.matches || viejo.every((x, i) => x === nuevo[i])) return;
        for (const [x, y] of ahora) {
          const d = (antes.get(x) ?? y) - y;
          if (d) x.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
        }
      },
    });
  }
}
