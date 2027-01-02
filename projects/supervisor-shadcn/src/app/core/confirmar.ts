import { Component, inject, Injectable, signal } from '@angular/core';
import type { CanDeactivateFn } from '@angular/router';
import { HlmAlertDialogImports } from '@spartan-ng/helm/alert-dialog';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInputImports } from '@spartan-ng/helm/input';

import { Texto } from '@app/comun/piezas';

interface Peticion {
  readonly titulo: string;
  readonly texto: string;
  /** A qué más afecta, con nombre. */
  readonly afecta?: readonly string[];
  readonly accion: string;
  readonly cancelar?: string;
  readonly destructiva?: boolean;
  /** Un tercer camino entre cancelar y seguir: «Salir sin guardar». */
  readonly otra?: string;
  /** Lo que hay que escribir antes de poder seguir, solo para lo masivo que no tiene vuelta atrás. */
  readonly escribe?: string;
}
type Respuesta = 'si' | 'no' | 'otra';
const A_LA_VISTA = 6;

/**
 * Una sola pregunta para toda la app. Se pregunta cuando lo que se va a hacer afecta a algo más o no tiene vuelta;
 * lo demás se hace al momento y se puede deshacer.
 */
@Injectable({ providedIn: 'root' })
export class Confirmar {
  readonly peticion = signal<Peticion | null>(null);
  readonly abierta = signal(false);
  private resolver: ((r: Respuesta) => void) | null = null;

  elige(peticion: Peticion): Promise<Respuesta> {
    this.resolver?.('no');
    this.peticion.set(peticion);
    this.abierta.set(true);
    return new Promise((resolve) => (this.resolver = resolve));
  }
  pide = async (peticion: Peticion): Promise<boolean> => (await this.elige(peticion)) === 'si';

  responde(r: Respuesta): void {
    this.abierta.set(false);
    this.resolver?.(r);
    this.resolver = null;
  }
}

@Component({
  selector: 'app-confirmar',
  imports: [HlmAlertDialogImports, HlmButton, HlmInputImports, Texto],
  template: `
    <hlm-alert-dialog [state]="c.abierta() ? 'open' : 'closed'" (stateChanged)="cambia($event === 'open')">
      <hlm-alert-dialog-content *hlmAlertDialogPortal="let ctx" [class]="c.peticion()?.otra ? 'data-[size=default]:sm:max-w-md' : ''">
        @if (c.peticion(); as p) {
          <hlm-alert-dialog-header>
            <h2 hlmAlertDialogTitle>{{ p.titulo }}</h2>
            <p hlmAlertDialogDescription>{{ p.texto }}</p>
          </hlm-alert-dialog-header>
          @if (p.afecta?.length) {
            <ul class="flex flex-wrap gap-1.5" aria-label="Dónde se usa">
              @for (x of p.afecta?.slice(0, tope); track x) { <li class="bg-muted rounded-md px-2 py-1 text-sm">{{ x }}</li> }
              @if ((p.afecta?.length ?? 0) > tope) { <li class="text-muted-foreground px-1 py-1 text-sm">y {{ (p.afecta?.length ?? 0) - tope }} más</li> }
            </ul>
          }
          @if (p.escribe; as palabra) {
            <label class="grid gap-2 text-sm"><span>Escribe <strong class="font-medium tabular-nums">{{ palabra }}</strong> para seguir</span><input hlmInput [(appTexto)]="escrito" autocomplete="off" [attr.inputmode]="+palabra ? 'numeric' : null" (keydown.enter)="escrito().trim() === palabra && c.responde('si')" /></label>
          }
          <hlm-alert-dialog-footer>
            <button hlmBtn [variant]="p.otra ? 'ghost' : 'outline'" [class]="p.otra ? 'sm:me-auto' : ''" (click)="c.responde('no')">{{ p.cancelar ?? 'Cancelar' }}</button>
            @if (p.otra) { <button hlmBtn variant="destructive" (click)="c.responde('otra')">{{ p.otra }}</button> }
            <button hlmBtn [variant]="p.destructiva ? 'destructive' : 'default'" [disabled]="!!p.escribe && escrito().trim() !== p.escribe" (click)="c.responde('si')">{{ p.accion }}</button>
          </hlm-alert-dialog-footer>
        }
      </hlm-alert-dialog-content>
    </hlm-alert-dialog>
  `,
})
export class ConfirmarDialogo {
  protected readonly c = inject(Confirmar);
  protected readonly tope = A_LA_VISTA;
  protected readonly escrito = signal('');
  protected cambia(abierta: boolean): void {
    this.escrito.set('');
    if (!abierta) this.c.responde('no');
  }
}

export interface ConCambios {
  readonly cambiado: () => boolean;
  /** Si lo que hay escrito se puede guardar tal cual. */
  readonly valida: () => boolean;
  guarda(): unknown;
  /** Cómo se llama guardar aquí, si no es «Guardar». */
  readonly salir?: string;
}

/** Salir de una ficha con cambios pregunta antes, con tres caminos: seguir, tirarlos o guardarlos. */
export const avisarDeCambios: CanDeactivateFn<ConCambios> = async (pagina) => {
  if (!pagina.cambiado()) return true;
  const confirmar = inject(Confirmar);
  if (!pagina.valida()) return confirmar.pide({ titulo: 'Tienes cambios sin guardar', texto: 'Falta algo por rellenar. Si sales ahora, se pierden.', accion: 'Salir sin guardar', cancelar: 'Seguir editando', destructiva: true });
  const r = await confirmar.elige({ titulo: 'Tienes cambios sin guardar', texto: 'Si sales sin guardar, se pierden.', accion: pagina.salir ?? 'Guardar y salir', otra: 'Salir sin guardar', cancelar: 'Seguir editando' });
  if (r === 'si') await pagina.guarda();
  // Publicar puede preguntar otra cosa y quedarse a medias: entonces no se sale.
  return r === 'otra' || (r === 'si' && !pagina.cambiado());
};
