import { Component, computed, inject, model, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmDrawerImports } from '@spartan-ng/helm/drawer';
import { HlmToggleGroupImports } from '@spartan-ng/helm/toggle-group';
import type { PresenceStatus } from '@features/admin/agents/data/agents-data';

import { Panel, PanelFijo } from '@app/comun/panel';
import { CanalEtiqueta, Cara, type Opcion, Selector, Texto } from '@app/comun/piezas';
import { PRESENCIAS } from '@app/core/canales';
import { clienteDe } from '@app/core/clientes';
import { reloj } from '@app/core/formato';
import { motivoDelContacto, Mundo } from '@app/core/mundo';

type Modo = 'escuchar' | 'susurrar' | 'entrar';

/** Una persona del turno: cómo está, qué está hablando y cómo ayudarla sin que el cliente lo note. */
@Component({
  selector: 'app-escucha',
  imports: [HlmDrawerImports, HlmButton, HlmToggleGroupImports, HlmInputGroupImports, NgIcon, Cara, CanalEtiqueta, Selector, Texto, RouterLink, PanelFijo],
  template: `
    <hlm-drawer [direction]="panel.lado()" [state]="personaId() ? 'open' : 'closed'" (stateChanged)="$event === 'closed' && cierra()">
      <hlm-drawer-content *hlmDrawerPortal="let ctx" [class]="panel.clase + 'data-[vaul-drawer-direction=right]:sm:max-w-md'"><div appPanelFijo>
        <button hlmBtn variant="ghost" size="icon-sm" class="text-muted-foreground absolute top-3 right-3 z-10" aria-label="Cerrar" (click)="cierra()"><ng-icon name="lucideX" /></button>
        @if (quien(); as e) {
          <hlm-drawer-header class="text-left! flex-row items-center gap-3 border-b pe-12">
            <app-cara [nombre]="e.persona.name" [presencia]="e.presencia" tamano="size-10 text-sm" />
            <div class="min-w-0">
              <h2 hlmDrawerTitle class="truncate">{{ e.persona.name }}</h2>
              <p hlmDrawerDescription>{{ estado(e.presencia) }}, {{ reloj(e.segundos) }}</p>
            </div>
          </hlm-drawer-header>
          @if (e.suyas[0]; as c) {
            <div class="flex flex-wrap items-center justify-between gap-2 px-4 pt-4 text-sm">
              <span class="font-medium">{{ cliente() }}</span>
              <span class="text-muted-foreground flex items-center gap-3"><app-canal [canal]="c.canal" />{{ mundo.nombreDeCola(c.grupoId) }}</span>
            </div>
            <div class="relative flex min-h-0 flex-1 flex-col justify-end gap-2 overflow-y-auto px-4 py-4" aria-live="polite">
              @for (l of lineas(); track $index) {
                <div class="entra max-w-[85%] rounded-xl px-3 py-2 text-sm" [class]="l[0] === 'a' ? 'bg-primary text-primary-foreground self-end rounded-br-sm' : 'bg-muted self-start rounded-bl-sm'">{{ l[1] }}</div>
              }
              <div class="text-muted-foreground flex items-center gap-1.5 pt-1 text-xs"><span class="bg-success size-1.5 animate-pulse rounded-full"></span>Transcripción en directo</div>
            </div>
            <div class="grid gap-3 border-t p-4">
              <hlm-toggle-group type="single" class="desliza w-full" [value]="modo()" (valueChange)="cambiaModo($event)" aria-label="Cómo participar">
                <button hlmToggleGroupItem class="flex-1" value="escuchar"><ng-icon name="lucideEar" />Escuchar</button>
                <button hlmToggleGroupItem class="flex-1" value="susurrar"><ng-icon name="lucideMic" />Susurrar</button>
                <button hlmToggleGroupItem class="flex-1" value="entrar"><ng-icon name="lucidePhoneCall" />Entrar</button>
              </hlm-toggle-group>
              <p class="text-muted-foreground min-h-8 text-xs">{{ explica() }}</p>
              <hlm-input-group>
                <input hlmInputGroupInput [(appTexto)]="nota" placeholder="Escríbele una pista" (keydown.enter)="manda()" aria-label="Nota para {{ e.persona.name }}" />
                <hlm-input-group-addon align="inline-end"><button hlmBtn size="xs" variant="ghost" [disabled]="!nota().trim()" (click)="manda()">Enviar</button></hlm-input-group-addon>
              </hlm-input-group>
            </div>
          } @else {
            <div class="grid gap-5 p-4">
              <div class="grid gap-2">
                <span class="text-sm font-medium">Estado</span>
                <app-select [opciones]="estados" [valor]="$any(e.presencia)" (valorChange)="pon($any($event))" etiqueta="Estado" />
              </div>
              <div class="grid gap-2">
                <span class="text-sm font-medium">Atiende</span>
                <ul class="text-muted-foreground grid gap-1 text-sm">@for (c of mundo.colasDe(e.persona.id); track c) { <li>{{ mundo.nombreDeCola(c) }}</li> }</ul>
              </div>
            </div>
            <div class="mt-auto"></div>
          }
          <div class="border-t p-4"><a hlmBtn variant="ghost" class="w-full" [routerLink]="['/equipo', e.persona.id]" (click)="cierra()">Abrir su ficha</a></div>
        }
      </div></hlm-drawer-content>
    </hlm-drawer>
  `,
})
export class Escucha {
  protected readonly panel = inject(Panel);
  readonly personaId = model<number | null>(null);
  protected readonly mundo = inject(Mundo);
  protected readonly reloj = reloj;
  protected readonly modo = signal<Modo | null>(null);
  protected readonly nota = signal('');
  protected readonly estados: readonly Opcion[] = (['disponible', 'bano', 'comida', 'formacion', 'administrativo'] as const).map((v) => ({ valor: v, texto: PRESENCIAS[v].nombre }));
  protected estado = (p: keyof typeof PRESENCIAS) => PRESENCIAS[p].nombre;
  protected readonly quien = computed(() => this.mundo.equipo().find((e) => e.persona.id === this.personaId()) ?? null);
  private readonly charla = computed(() => this.quien()?.suyas[0] ?? null);
  protected readonly cliente = computed(() => clienteDe(this.charla()?.cliente ?? '').nombre);
  protected readonly lineas = computed(() => {
    const c = this.charla();
    if (!c) return [];
    const { dialogo } = motivoDelContacto(c);
    return dialogo.slice(0, Math.min(dialogo.length, 2 + Math.floor(c.segundos / 25)));
  });
  protected readonly explica = computed(() => {
    const nombre = this.quien()?.persona.name.split(' ')[0] ?? '';
    switch (this.modo()) {
      case 'escuchar': return `Estás oyendo la llamada. Ni ${nombre} ni el cliente lo notan.`;
      case 'susurrar': return `Solo te oye ${nombre}. El cliente no.`;
      case 'entrar': return 'Estás en la llamada. Te oyen los dos.';
      default: return 'Elige cómo quieres ayudar.';
    }
  });
  protected cambiaModo(v: unknown): void {
    this.modo.set((v as Modo) || null);
  }
  protected manda(): void {
    if (!this.nota().trim()) return;
    toast(`Nota enviada a ${this.quien()?.persona.name}`);
    this.nota.set('');
  }
  protected pon(p: PresenceStatus): void {
    const id = this.personaId();
    if (id) this.mundo.cambiarPresencia(id, p);
  }
  protected cierra(): void {
    this.personaId.set(null);
    this.modo.set(null);
    this.nota.set('');
  }
}
