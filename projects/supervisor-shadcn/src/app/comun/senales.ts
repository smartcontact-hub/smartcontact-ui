import { Component, input } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { HlmBadge } from '@spartan-ng/helm/badge';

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
  template: `@for (s of senales().slice(0, tope()); track s) { <span hlmBadge variant="secondary" [class]="aspecto[s].clase"><ng-icon [name]="aspecto[s].icono" />{{ texto[s] }}</span> } @if (senales().length > tope()) { <span class="text-muted-foreground self-center text-xs">y {{ senales().length - tope() }} más</span> }`,
})
export class Senales {
  readonly senales = input.required<readonly Senal[]>();
  readonly tope = input(9);
  protected readonly aspecto = ASPECTO;
  protected readonly texto = SENALES;
}
