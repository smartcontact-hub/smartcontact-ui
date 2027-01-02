import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmItemImports } from '@spartan-ng/helm/item';
import { HlmToggleGroupImports } from '@spartan-ng/helm/toggle-group';
import type { Group } from '@features/admin/groups/data/groups-data';
import { GroupsStore } from '@features/admin/groups/state/groups.store';
import { HorariosStore } from '@features/admin/repositories/state/horarios.store';

import { Barra } from '@app/comun/barra';
import { Buscar } from '@app/comun/buscar';
import { CanalEtiqueta, Cara, Texto, Vacio } from '@app/comun/piezas';
import { Renglon } from '@app/comun/renglon';
import { SemanaMini } from '@app/comun/semana';
import { type Canal, CANALES, ORDEN_DE_CANALES } from '@app/core/canales';
import { cuantos, plano } from '@app/core/formato';
import { Historial } from '@app/core/historial';
import { Mundo } from '@app/core/mundo';
import { colasDelRecorrido, RecorridosStore } from '@app/core/recorridos';


@Component({
  selector: 'app-colas',
  imports: [NgIcon, HlmButton, HlmDialogImports, HlmFieldImports, HlmInputImports, HlmItemImports, HlmToggleGroupImports, Barra, Buscar, CanalEtiqueta, Cara, Renglon, Texto, SemanaMini, Vacio],
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  template: `
    <app-barra texto="Cada grupo es un tema, la gente que sabe de él y las horas en que se atiende."><button hlmBtn (click)="nueva.set(true)"><ng-icon name="lucidePlus" /><span>Nuevo<span class="max-sm:sr-only"> grupo</span></span></button></app-barra>
    <div class="pagina">
      <app-buscar class="mb-3" en="Grupos" [(texto)]="busca" />
      <hlm-item-group class="gap-0" role="list">
        @for (c of visibles(); track c.cola.id) {
          <app-renglon [titulo]="c.cola.name" [detalle]="c.entra" [ruta]="['/equipo/grupos', c.cola.id]">
            <div class="flex w-36 shrink-0 justify-end gap-2 @max-3xl:hidden">@for (k of c.canales; track k) { <app-canal [canal]="k" [solo]="true" /> }</div>
            <div class="flex shrink-0 items-center justify-end gap-3 @xl:w-60">
              @if (c.personas.length) {
                <div class="flex gap-1 @max-xl:hidden">@for (p of c.personas.slice(0, 4); track p.id) { <app-cara tamano="size-7 text-[0.6875rem]" [nombre]="p.name" /> }</div>
                <span class="text-muted-foreground min-w-20 text-right tabular-nums">{{ cuantos(c.personas.length, 'persona', 'personas') }}</span>
              } @else { <span class="text-warning-ink flex items-center gap-1.5"><ng-icon name="lucideTriangleAlert" class="text-base" />Sin nadie</span> }
            </div>
            <div class="flex w-64 shrink-0 items-center justify-end gap-3 @max-3xl:hidden"><span class="text-muted-foreground truncate">{{ c.horario?.name ?? 'Sin horario' }}</span>@if (c.horario; as h) { <app-semana corta class="w-28 shrink-0" [semana]="h.week" [texto]="'Horario ' + h.name" /> }</div>
          </app-renglon>
        } @empty { <app-vacio icono="lucideSearch" titulo="Nada con ese nombre" /> }
      </hlm-item-group>
    </div>
    <hlm-dialog [state]="nueva() ? 'open' : 'closed'" (stateChanged)="nueva.set($event === 'open')">
      <hlm-dialog-content *hlmDialogPortal="let ctx" class="sm:max-w-md">
        <hlm-dialog-header><h2 hlmDialogTitle>Nuevo grupo</h2><p hlmDialogDescription>Nace con el horario general y sin nadie. En su ficha pones quién lo atiende.</p></hlm-dialog-header>
        <form class="grid gap-4" (submit)="$event.preventDefault(); crea()">
          <div hlmField><label hlmFieldLabel for="c-nombre">De qué se encarga</label><input hlmInput id="c-nombre" [(appTexto)]="nombre" placeholder="Por ejemplo, Traslados" autocomplete="off" /></div>
          <div hlmField><span hlmFieldLabel>Por dónde le escriben o llaman</span>
            <hlm-toggle-group type="multiple" variant="outline" [value]="$any(canales())" (valueChange)="canales.set($any($event) ?? [])" class="flex-wrap">@for (k of todos; track k) { <button hlmToggleGroupItem [value]="k">{{ nombreDe(k) }}</button> }</hlm-toggle-group>
          </div>
          <hlm-dialog-footer><button hlmBtn type="button" variant="outline" (click)="nueva.set(false)">Cancelar</button><button hlmBtn type="submit" [disabled]="nombre().trim().length < 3 || !canales().length">Crear grupo</button></hlm-dialog-footer>
        </form>
      </hlm-dialog-content>
    </hlm-dialog>
  `,
})
export class Colas {
  private readonly mundo = inject(Mundo);
  private readonly grupos = inject(GroupsStore);
  private readonly horarios = inject(HorariosStore);
  private readonly recorridos = inject(RecorridosStore);
  private readonly historial = inject(Historial);
  private readonly router = inject(Router);
  protected readonly cuantos = cuantos;
  protected readonly todos = ORDEN_DE_CANALES;
  protected nombreDe = (k: Canal) => CANALES[k].nombre;
  protected readonly nueva = signal(false);
  protected readonly busca = signal('');
  protected readonly visibles = computed(() => this.colas().filter((c) => plano(c.cola.name).includes(plano(this.busca()))));
  protected readonly nombre = signal('');
  protected readonly canales = signal<readonly Canal[]>(['phone']);

  protected readonly colas = computed(() => {
    const porRecorrido = this.recorridos.items().map((r) => ({ nombre: r.nombre, colas: colasDelRecorrido(r.raiz) }));
    return this.mundo.colas().map((cola) => {
      const entran = porRecorrido.filter((r) => r.colas.includes(cola.id));
      return {
        cola,
        canales: ORDEN_DE_CANALES.filter((k) => cola.channels.includes(k)),
        personas: this.mundo.personasDe(cola.id).flatMap((id) => this.mundo.persona(id) ?? []),
        horario: this.horarios.items().find((h) => h.id === cola.schedules?.[0]),
        entra: cola.id === 9 ? 'Solo llamadas que hacemos' : entran.length ? `Llega desde ${entran.length === 1 ? entran[0].nombre : cuantos(entran.length, 'recorrido', 'recorridos')}` : 'Solo se lo pasan otros grupos',
      };
    });
  });

  protected crea(): void {
    const name = this.nombre().trim();
    if (name.length < 3 || !this.canales().length || !this.nueva()) return;
    const { id: _id, code: _code, ...modelo } = this.mundo.colas()[0];
    const g = this.grupos.addGroup({ ...modelo, name, channels: this.canales(), priority: 'Media', strategy: 'Más tiempo inactivo' } as Omit<Group, 'id' | 'code'>);
    this.historial.registra('Grupos', `Creó el grupo ${name}`, () => this.grupos.deleteGroup(g.id));
    this.nueva.set(false);
    void this.router.navigate(['/equipo/grupos', g.id]);
  }
}
