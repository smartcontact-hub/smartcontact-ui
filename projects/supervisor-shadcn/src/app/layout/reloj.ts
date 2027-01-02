import { Component, inject } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';
import { HlmToggleGroupImports } from '@spartan-ng/helm/toggle-group';
import type { Velocidad } from '@features/simulador/reloj-simulado';

import { Mundo } from '@app/core/mundo';

/** Los datos son de ejemplo y el día se puede adelantar, para ver la sala llena o vacía. */
@Component({
  selector: 'app-reloj',
  imports: [NgIcon, HlmButton, HlmPopoverImports, HlmToggleGroupImports],
  template: `
    <hlm-popover align="end" sideOffset="6">
      <button hlmBtn variant="ghost" size="sm" hlmPopoverTrigger class="text-muted-foreground font-normal tabular-nums">
        <ng-icon name="lucideClock" />{{ mundo.sim.horaCorta() }}
      </button>
      <hlm-popover-content *hlmPopoverPortal="let ctx" class="w-72">
        <hlm-popover-header>
          <h3 hlmPopoverTitle>Día de ejemplo</h3>
          <p hlmPopoverDescription>Las llamadas son simuladas. Acelera el reloj o salta a otra hora para ver cómo cambia la sala.</p>
        </hlm-popover-header>
        <hlm-toggle-group type="single" variant="outline" class="w-full" [value]="'' + mundo.sim.velocidad()" (valueChange)="velocidad($event)" aria-label="Velocidad del reloj">
          @for (v of velocidades; track v.valor) {
            <button hlmToggleGroupItem class="flex-1" [value]="v.valor">{{ v.nombre }}</button>
          }
        </hlm-toggle-group>
        <div class="grid grid-cols-4 gap-2">
          @for (h of horas; track h) {
            <button hlmBtn variant="secondary" size="sm" class="tabular-nums" (click)="mundo.sim.irA(mundo.hoy(), h * 60)">{{ h }}:00</button>
          }
        </div>
      </hlm-popover-content>
    </hlm-popover>
  `,
})
export class Reloj {
  protected readonly mundo = inject(Mundo);
  protected readonly horas = [9, 11, 13, 18];
  protected readonly velocidades = [
    { valor: '0', nombre: 'Parar' },
    { valor: '1', nombre: '×1' },
    { valor: '10', nombre: '×10' },
    { valor: '60', nombre: '×60' },
  ];
  protected velocidad(v: unknown): void {
    if (v != null && v !== '') this.mundo.sim.cambiarVelocidad(Number(v) as Velocidad);
  }
}
