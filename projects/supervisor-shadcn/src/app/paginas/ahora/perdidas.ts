import { Component, computed, inject, model } from '@angular/core';
import { toast } from '@spartan-ng/brain/sonner';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDrawerImports } from '@spartan-ng/helm/drawer';

import { Panel, PanelFijo } from '@app/comun/panel';
import { Vacio } from '@app/comun/piezas';
import { cuantos, duracion, hora } from '@app/core/formato';
import { Historial } from '@app/core/historial';
import { type Conversacion, Mundo } from '@app/core/mundo';

/** Quien llamó y no habló con nadie. No es una estadística: es gente a la que hay que llamar. */
@Component({
  selector: 'app-perdidas',
  imports: [HlmDrawerImports, HlmButton, Vacio, NgIcon, PanelFijo],
  template: `
    <hlm-drawer [direction]="panel.lado()" [state]="abierto() ? 'open' : 'closed'" (stateChanged)="abierto.set($event === 'open')">
      <hlm-drawer-content *hlmDrawerPortal="let ctx" [class]="panel.clase + 'data-[vaul-drawer-direction=right]:sm:max-w-md'"><div appPanelFijo>
        <button hlmBtn variant="ghost" size="icon-sm" class="text-muted-foreground absolute top-3 right-3 z-10" aria-label="Cerrar" (click)="abierto.set(false)"><ng-icon name="lucideX" /></button>
        <hlm-drawer-header class="text-left! border-b pe-12">
          <h2 hlmDrawerTitle>{{ cuantos(mundo.porDevolver().length, 'llamada', 'llamadas') }} por devolver</h2>
          <p hlmDrawerDescription>Colgaron esperando y hoy siguen sin hablar con nadie. Las más antiguas, primero.</p>
        </hlm-drawer-header>
        <div class="relative min-h-0 flex-1 overflow-y-auto">
          @for (c of mundo.porDevolver(); track c.id; let i = $index) {
            <div class="flex items-center gap-3 border-b px-4 py-3 last:border-0">
              <div class="min-w-0 flex-1">
                <div class="truncate text-sm font-medium">{{ c.cliente.nombre }}</div>
                <div class="text-muted-foreground truncate text-xs">{{ hora(c.segundo) }}, {{ mundo.nombreDeCola(c.colaId) }}. Esperó {{ duracion(c.espera) }}</div>
              </div>
              <button hlmBtn size="sm" variant="outline" (click)="llama(c, i)">@if (quien(c, i); as e) { Que llame {{ e.persona.name.split(' ')[0] }} } @else { Dejar en cola }</button>
            </div>
          } @empty {
            <app-vacio icono="lucideCheckCheck" titulo="Todas devueltas" texto="Si alguien cuelga esperando, aparecerá aquí." />
          }
        </div>
        @if (mundo.porDevolver().length > 1) {
          <hlm-drawer-footer class="border-t">
            <button hlmBtn [disabled]="!libres().length" (click)="reparte()">{{ libres().length ? 'Repartir entre ' + cuantos(libres().length, 'persona libre', 'personas libres') : 'Nadie libre ahora' }}</button>
          </hlm-drawer-footer>
        }
      </div></hlm-drawer-content>
    </hlm-drawer>
  `,
})
export class Perdidas {
  protected readonly panel = inject(Panel);
  readonly abierto = model(false);
  protected readonly mundo = inject(Mundo);
  private readonly historial = inject(Historial);
  protected readonly hora = hora;
  protected readonly duracion = duracion;
  protected readonly cuantos = cuantos;
  protected readonly libres = computed(() => this.mundo.equipo().filter((e) => e.presencia === 'disponible'));

  /** Mejor alguien de esa misma cola; si no, quien esté libre. */
  protected quien = (c: Conversacion, turno: number) => {
    const libres = this.libres();
    const suyos = libres.filter((e) => this.mundo.colasDe(e.persona.id).includes(c.colaId));
    const quienes = suyos.length ? suyos : libres;
    return quienes[turno % Math.max(1, quienes.length)];
  };
  protected llama(c: Conversacion, turno: number): void {
    const quien = this.quien(c, turno);
    this.mundo.devueltas.update((xs) => [...xs, c.id]);
    toast(quien ? `${quien.persona.name} llama a ${c.cliente.nombre}` : `${c.cliente.nombre} queda en cola para quien se libere`, {
      action: { label: 'Deshacer', onClick: () => this.mundo.devueltas.update((xs) => xs.filter((x) => x !== c.id)) },
    });
  }
  protected reparte(): void {
    const ids = this.mundo.porDevolver().map((c) => c.id);
    const antes = this.mundo.devueltas();
    this.mundo.devueltas.set([...antes, ...ids]);
    this.historial.registra('Conversaciones', `${cuantos(ids.length, 'llamada repartida', 'llamadas repartidas')} entre ${cuantos(this.libres().length, 'persona', 'personas')}`, () => this.mundo.devueltas.set(antes));
  }
}
