import { Component, computed, input } from '@angular/core';

/** Un número que, al cambiar, rueda hasta el nuevo en vez de saltar. */
@Component({
  selector: 'app-cifra',
  host: { class: 'inline-flex tabular-nums leading-[inherit]' },
  template: `<span class="sr-only">{{ valor() }}</span>
    @for (d of cifras(); track cifras().length - $index) {
      <span class="cifra" aria-hidden="true"><span [style.translate]="'0 ' + -10 * d + '%'">@for (n of diez; track n) { <span>{{ n }}</span> }</span></span>
    }`,
})
export class Cifra {
  readonly valor = input.required<number>();
  protected readonly diez = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  protected readonly cifras = computed(() => [...`${Math.max(0, Math.round(this.valor()))}`].map(Number));
}
