import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HlmButton } from '@spartan-ng/helm/button';

import { Vacio } from '@app/comun/piezas';

@Component({
  selector: 'app-no-encontrada',
  imports: [RouterLink, HlmButton, Vacio],
  host: { class: 'grid flex-1 place-items-center' },
  template: `<app-vacio icono="lucideMap" titulo="Aquí no hay nada" texto="El enlace puede estar mal escrito o ser de algo que ya se eliminó."><a hlmBtn routerLink="/">Ir a Ahora</a></app-vacio>`,
})
export class NoEncontrada {}
