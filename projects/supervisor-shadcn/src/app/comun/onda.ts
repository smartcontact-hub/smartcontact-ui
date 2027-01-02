import { Component, computed, input } from '@angular/core';

/**
 * El dibujo de la casa: un día de llamadas con la forma de una voz. Cada barra es media hora y crece con lo que entra;
 * las horas sin llamadas quedan en un punto, como los de la marca. Solo acompaña, así que no se lee en voz alta.
 */
@Component({
  selector: 'app-onda',
  host: { class: 'flex items-center', 'aria-hidden': 'true' },
  template: `
    @for (b of barras(); track $index) {
      <span class="onda-barra flex min-w-0 flex-1 items-center justify-center" [style.height.%]="b.alto" [style.--retraso]="b.retraso"><span class="h-full w-[38%] rounded-full transition-[height] duration-700" [class]="b.clase"></span></span>
    }
  `,
})
export class Onda {
  /** Cuánto entra en cada media hora. */
  readonly valores = input.required<readonly number[]>();
  /** La media hora en la que estamos; lo que falta por llegar va más suave. */
  readonly ahora = input<number | null>(null);
  protected readonly barras = computed(() => {
    const tope = Math.max(1, ...this.valores());
    const ahora = this.ahora();
    return this.valores().map((v, i) => ({
      alto: (v / tope) * 100,
      retraso: `${-((i * 7) % 11) * 0.4}s`,
      clase: ahora === null || i < ahora ? 'bg-sidebar-primary' : i === ahora ? 'bg-sidebar-foreground' : 'bg-sidebar-foreground/25',
    }));
  });
}
