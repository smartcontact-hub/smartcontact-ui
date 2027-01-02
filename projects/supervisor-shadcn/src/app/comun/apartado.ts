import { Component, input } from '@angular/core';

import { sinPunto } from '@app/core/formato';

/** Un trozo de ficha: a la izquierda de qué va, a la derecha lo que se toca. */
@Component({
  selector: 'app-apartado',
  host: { class: 'grid gap-x-10 gap-y-4 border-t py-8 first:border-t-0 first:pt-0 @2xl:grid-cols-[12rem_minmax(0,1fr)] @4xl:grid-cols-[15rem_minmax(0,1fr)]', role: 'group', '[attr.aria-label]': 'titulo()' },
  template: `
    <div>
      <h2 class="text-base font-medium">{{ titulo() }}</h2>
      @if (texto()) { <p class="text-muted-foreground mt-1 max-w-prose text-sm">{{ texto() }}</p> }
    </div>
    <div class="min-w-0 max-w-4xl"><ng-content /></div>
  `,
})
export class Apartado {
  readonly titulo = input.required<string>();
  readonly texto = input('', { transform: sinPunto });
}

/** Un interruptor con su nombre y lo que hace. */
@Component({
  selector: 'app-fila',
  host: { class: 'flex min-h-12 items-center justify-between gap-6 py-2' },
  template: `
    <div class="min-w-0"><div class="text-sm font-medium">{{ nombre() }}</div>@if (ayuda()) { <div class="text-muted-foreground mt-0.5 text-sm">{{ ayuda() }}</div> }</div>
    <div class="flex shrink-0 items-center gap-2"><ng-content /></div>
  `,
})
export class Fila {
  readonly nombre = input.required<string>();
  readonly ayuda = input('', { transform: sinPunto });
}
