import { Component, input, output } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';

/** Los tres puntos de una ficha. Eliminar vive aquí siempre, lejos del botón principal. */
@Component({
  selector: 'app-mas',
  imports: [NgIcon, HlmButton, HlmDropdownMenuImports],
  template: `
    <button hlmBtn variant="ghost" size="icon" [hlmDropdownMenuTrigger]="mas" align="end" aria-label="Más acciones"><ng-icon name="lucideEllipsis" /></button>
    <ng-template #mas>
      <hlm-dropdown-menu class="w-48"><button hlmDropdownMenuItem variant="destructive" (triggered)="elimina.emit()"><ng-icon name="lucideTrash2" />{{ texto() }}</button></hlm-dropdown-menu>
    </ng-template>
  `,
})
export class Mas {
  readonly texto = input('Eliminar');
  readonly elimina = output<void>();
}
