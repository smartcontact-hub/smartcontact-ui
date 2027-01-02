import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';

import { Barra } from '@app/comun/barra';
import { Vacio } from '@app/comun/piezas';

@Component({
  selector: 'app-no-encontrada',
  imports: [RouterLink, HlmButton, Barra, Vacio],
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  template: `<app-barra /><app-vacio class="m-auto" icono="lucideMap" titulo="Aquí no hay nada" texto="El enlace puede estar mal escrito o ser de algo que ya se eliminó."><a hlmBtn routerLink="/">Ir a Ahora</a></app-vacio>`,
})
export class NoEncontrada {}
