import { Component, input, model } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';

import { Texto } from './piezas';

/** Buscar en una lista. Siempre arriba a la izquierda, del mismo ancho, con su X para vaciarlo. */
@Component({
  selector: 'app-buscar',
  imports: [NgIcon, HlmButton, HlmInputGroupImports, Texto],
  host: { class: 'block min-w-0 flex-1 @xl:max-w-64' },
  template: `
    <hlm-input-group>
      <hlm-input-group-addon><ng-icon name="lucideSearch" /></hlm-input-group-addon>
      <input hlmInputGroupInput [(appTexto)]="texto" placeholder="Buscar" [attr.aria-label]="'Buscar en ' + en()" autocomplete="off" (keydown.escape)="texto.set('')" />
      @if (texto()) { <hlm-input-group-addon align="inline-end"><button hlmBtn variant="ghost" size="icon-xs" (click)="texto.set('')" aria-label="Vaciar la búsqueda"><ng-icon name="lucideX" /></button></hlm-input-group-addon> }
    </hlm-input-group>
  `,
})
export class Buscar {
  readonly texto = model('');
  readonly en = input.required<string>();
}
