import { Component, input, output } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { HlmBadge } from '@spartan-ng/helm/badge';

import { reloj } from '@app/core/formato';
import { type Senal, SENALES } from '@app/core/mundo';

const ASPECTO: Readonly<Record<Senal, { icono: string; clase: string }>> = {
  enfado: { icono: 'lucideFrown', clase: 'bg-destructive/10 text-destructive' },
  baja: { icono: 'lucideDoorOpen', clase: 'bg-destructive/10 text-destructive' },
  repite: { icono: 'lucideRepeat', clase: 'bg-warning/20 text-warning-ink' },
  espera: { icono: 'lucideClock', clase: 'bg-warning/20 text-warning-ink' },
  larga: { icono: 'lucideClock', clase: 'bg-muted text-muted-foreground' },
};

@Component({
  selector: 'app-senales',
  imports: [HlmBadge, NgIcon],
  host: { class: 'flex flex-wrap gap-1' },
  template: `@for (s of senales().slice(0, tope()); track s) {
    @let t = momentos()[s];
    @if (t !== undefined) { <button hlmBadge variant="secondary" type="button" class="cursor-pointer outline-none hover:underline" [class]="aspecto[s].clase" [attr.aria-label]="texto[s] + '. Ir al ' + reloj(t)" (click)="salta.emit(t)"><ng-icon [name]="aspecto[s].icono" />{{ texto[s] }}<span class="ms-0.5 font-normal tabular-nums opacity-75">{{ reloj(t) }}</span></button> }
    @else { <span hlmBadge variant="secondary" [class]="aspecto[s].clase"><ng-icon [name]="aspecto[s].icono" />{{ texto[s] }}</span> }
  } @if (senales().length > tope()) { <span class="text-muted-foreground self-center text-xs">y {{ senales().length - tope() }} más</span> }`,
})
export class Senales {
  readonly senales = input.required<readonly Senal[]>();
  readonly tope = input(9);
  /** En qué segundo se oye cada una, si se oye: tocarla lleva allí. */
  readonly momentos = input<Partial<Record<Senal, number>>>({});
  readonly salta = output<number>();
  protected readonly reloj = reloj;
  protected readonly aspecto = ASPECTO;
  protected readonly texto = SENALES;
}
