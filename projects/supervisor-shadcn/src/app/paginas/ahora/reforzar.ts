import { Component, computed, effect, inject, model, signal, untracked } from '@angular/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCheckboxImports } from '@spartan-ng/helm/checkbox';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';

import { Cara, Selector } from '@app/comun/piezas';
import { alternar } from '@app/core/almacen';
import { PRESENCIAS } from '@app/core/canales';
import { cuantos, hora, lista } from '@app/core/formato';
import { Mundo } from '@app/core/mundo';
import { type Hasta, Refuerzos } from '@app/core/refuerzos';

/** Sumar gente a un grupo: los que están libres y cuya cola está tranquila salen primero y ya marcados. */
@Component({
  selector: 'app-reforzar',
  imports: [HlmDialogImports, HlmButton, HlmCheckboxImports, Cara, Selector],
  template: `
    <hlm-dialog [state]="colaId() ? 'open' : 'closed'" (stateChanged)="$event === 'closed' && colaId.set(null)">
      <hlm-dialog-content *hlmDialogPortal="let ctx" class="sm:max-w-md">
        <hlm-dialog-header>
          <h2 hlmDialogTitle>Reforzar {{ cola()?.name }}</h2>
          <p hlmDialogDescription>Siguen también en las suyas</p>
        </hlm-dialog-header>
        <div class="relative -mx-2 max-h-[46vh] overflow-y-auto">
          @for (c of candidatos(); track c.persona.id) {
            <label class="hover:bg-muted/60 flex min-h-12 cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5">
              <hlm-checkbox [checked]="elegidos().includes(c.persona.id)" (checkedChange)="elige(c.persona.id)" [aria-label]="c.persona.name" />
              <app-cara [nombre]="c.persona.name" [presencia]="c.presencia" />
              <span class="min-w-0 flex-1">
                <span class="block truncate text-sm font-medium">{{ c.persona.name }}</span>
                <span class="text-muted-foreground block truncate text-xs">{{ c.estado }}, atiende {{ c.colas }}</span>
              </span>
            </label>
          } @empty {
            <p class="text-muted-foreground px-2 py-6 text-center text-sm">Todo el turno atiende ya este grupo</p>
          }
        </div>
        <div class="flex items-center justify-between gap-4 border-t pt-4">
          <span class="text-sm font-medium">Hasta</span>
          <app-select class="w-60" etiqueta="Hasta cuándo" [opciones]="plazos()" [(valor)]="hasta" />
        </div>
        <hlm-dialog-footer>
          <button hlmBtn variant="outline" (click)="colaId.set(null)">Cancelar</button>
          <button hlmBtn [disabled]="!elegidos().length" (click)="confirma()">{{ elegidos().length ? 'Sumar ' + cuantos(elegidos().length, 'persona', 'personas') : 'Sumar' }}</button>
        </hlm-dialog-footer>
      </hlm-dialog-content>
    </hlm-dialog>
  `,
})
export class Reforzar {
  readonly colaId = model<number | null>(null);
  private readonly mundo = inject(Mundo);
  private readonly refuerzos = inject(Refuerzos);
  protected readonly cuantos = cuantos;
  protected readonly elegidos = signal<readonly number[]>([]);
  protected readonly hasta = signal<Hasta | null>('calma');
  protected readonly plazos = computed(() => [
    { valor: 'calma' as const, texto: 'Que no espere nadie' },
    { valor: 'turno' as const, texto: `El fin del turno, a las ${hora(this.refuerzos.finDelTurno())}` },
    { valor: 'siempre' as const, texto: 'Nuevo aviso' },
  ]);
  protected readonly cola = computed(() => this.mundo.cola(this.colaId() ?? 0));

  protected readonly candidatos = computed(() => {
    const id = this.colaId();
    if (!id) return [];
    const ya = new Set(this.mundo.personasDe(id));
    const apuradas = new Set(this.mundo.estadoDeColas().filter((e) => e.enEspera.length).map((e) => e.cola.id));
    return this.mundo
      .equipo()
      .filter((e) => !ya.has(e.persona.id) && e.presencia !== 'desconectado')
      .map((e) => {
        const suyas = this.mundo.colasDe(e.persona.id);
        const puntos = (e.presencia === 'disponible' ? 0 : e.presencia === 'hablando' ? 2 : 4) + (suyas.some((c) => apuradas.has(c)) ? 1 : 0);
        return { ...e, puntos, estado: PRESENCIAS[e.presencia].nombre, colas: lista(suyas.map(this.mundo.nombreDeCola)) };
      })
      .sort((a, b) => a.puntos - b.puntos || a.persona.id - b.persona.id);
  });

  constructor() {
    effect(() => {
      const id = this.colaId();
      if (id) untracked(() => this.elegidos.set(this.candidatos().filter((c) => c.puntos === 0).slice(0, 2).map((c) => c.persona.id)));
    });
  }

  protected elige(id: number): void {
    this.elegidos.update((xs) => alternar(xs, id));
  }
  protected confirma(): void {
    const id = this.colaId();
    if (!id) return;
    this.refuerzos.suma(id, this.elegidos(), this.hasta() ?? 'calma');
    this.colaId.set(null);
  }
}
