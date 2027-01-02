import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { HlmToasterImports } from '@spartan-ng/helm/sonner';

import { ConfirmarDialogo } from './core/confirmar';
import { Tema } from './core/tema';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, HlmToasterImports, ConfirmarDialogo],
  template: `<router-outlet /><hlm-toaster position="bottom-right" [duration]="6000" [theme]="tema.oscuro() ? 'dark' : 'light'" /><app-confirmar />`,
})
export class App {
  protected readonly tema = inject(Tema);
}
