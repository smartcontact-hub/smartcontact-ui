import { Component, inject, Injectable, signal } from '@angular/core';
import type { CanDeactivateFn } from '@angular/router';
import { HlmAlertDialogImports } from '@spartan-ng/helm/alert-dialog';
import { HlmButton } from '@spartan-ng/helm/button';

interface Peticion {
  readonly titulo: string;
  readonly texto: string;
  readonly accion: string;
  readonly cancelar?: string;
  readonly destructiva?: boolean;
}

/** Una sola pregunta de confirmación para toda la app: `if (await confirmar.pide({...}))`. */
@Injectable({ providedIn: 'root' })
export class Confirmar {
  readonly peticion = signal<Peticion | null>(null);
  readonly abierta = signal(false);
  private resolver: ((si: boolean) => void) | null = null;

  pide(peticion: Peticion): Promise<boolean> {
    this.resolver?.(false);
    this.peticion.set(peticion);
    this.abierta.set(true);
    return new Promise((resolve) => (this.resolver = resolve));
  }

  responde(si: boolean): void {
    this.abierta.set(false);
    this.resolver?.(si);
    this.resolver = null;
  }
}

@Component({
  selector: 'app-confirmar',
  imports: [HlmAlertDialogImports, HlmButton],
  template: `
    <hlm-alert-dialog [state]="c.abierta() ? 'open' : 'closed'" (stateChanged)="$event === 'closed' && c.responde(false)">
      <hlm-alert-dialog-content *hlmAlertDialogPortal="let ctx" class="sm:max-w-md">
        @if (c.peticion(); as p) {
          <hlm-alert-dialog-header>
            <h2 hlmAlertDialogTitle>{{ p.titulo }}</h2>
            <p hlmAlertDialogDescription>{{ p.texto }}</p>
          </hlm-alert-dialog-header>
          <hlm-alert-dialog-footer>
            <button hlmBtn variant="outline" (click)="c.responde(false)">{{ p.cancelar ?? 'Cancelar' }}</button>
            <button hlmBtn [variant]="p.destructiva ? 'destructive' : 'default'" (click)="c.responde(true)">{{ p.accion }}</button>
          </hlm-alert-dialog-footer>
        }
      </hlm-alert-dialog-content>
    </hlm-alert-dialog>
  `,
})
export class ConfirmarDialogo {
  protected readonly c = inject(Confirmar);
}

export interface ConCambios {
  readonly cambiado: () => boolean;
}

/** Salir de una ficha con cambios sin guardar pregunta antes. */
export const avisarDeCambios: CanDeactivateFn<ConCambios> = (pagina) =>
  !pagina.cambiado() ||
  inject(Confirmar).pide({
    titulo: 'Tienes cambios sin guardar',
    texto: 'Si sales ahora, se pierden.',
    accion: 'Salir sin guardar',
    cancelar: 'Seguir editando',
    destructiva: true,
  });
