import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDialogImports } from '@spartan-ng/helm/dialog';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmToggleGroupImports } from '@spartan-ng/helm/toggle-group';
import type { Group } from '@features/admin/groups/data/groups-data';
import { GroupsStore } from '@features/admin/groups/state/groups.store';
import { HorariosStore } from '@features/admin/repositories/state/horarios.store';

import { Pestanas } from '@app/comun/pestanas';
import { Cabecera, CanalEtiqueta, Cara, Texto } from '@app/comun/piezas';
import { SemanaMini } from '@app/comun/semana';
import { type Canal, CANALES, ORDEN_DE_CANALES } from '@app/core/canales';
import { cuantos } from '@app/core/formato';
import { Historial } from '@app/core/historial';
import { Mundo } from '@app/core/mundo';
import { colasDelRecorrido, RecorridosStore } from '@app/core/recorridos';

import { estrategia } from './estrategias';
import { DE_EQUIPO } from './personas';

@Component({
  selector: 'app-colas',
  imports: [NgIcon, RouterLink, HlmButton, HlmDialogImports, HlmFieldImports, HlmInputImports, HlmToggleGroupImports, Pestanas, Cabecera, CanalEtiqueta, Cara, Texto, SemanaMini],
  host: { class: 'mx-auto block w-full max-w-7xl px-4 pt-2 pb-10 md:px-6' },
  template: `
    <div class="entra">
      <app-cabecera titulo="Equipo" texto="Cada grupo es un tema, la gente que sabe de él y las horas en que se atiende.">
        <button hlmBtn (click)="nueva.set(true)"><ng-icon name="lucidePlus" />Nuevo grupo</button>
      </app-cabecera>
      <app-pestanas class="mt-5" nombre="Equipo" [enlaces]="enlaces" />
      <ul class="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        @for (c of colas(); track c.cola.id) {
          <li class="hover:border-foreground/20 focus-within:ring-ring/50 relative flex flex-col rounded-xl border p-4 transition-[border-color] duration-150 focus-within:ring-3">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <h2 class="truncate font-medium"><a [routerLink]="['/equipo/grupos', c.cola.id]" class="outline-none after:absolute after:inset-0">{{ c.cola.name }}</a></h2>
                <p class="text-muted-foreground mt-0.5 truncate text-sm">{{ c.reparto }}</p>
              </div>
              <div class="flex gap-1.5 pt-1">@for (k of c.canales; track k) { <app-canal [canal]="k" [solo]="true" /> }</div>
            </div>
            <div class="mt-4 flex items-center gap-3">
              @if (c.personas.length) {
                <div class="flex -space-x-1">@for (p of c.personas.slice(0, 5); track p.id) { <app-cara class="ring-background rounded-full ring-2" [nombre]="p.name" /> }</div>
                <span class="text-muted-foreground text-sm">{{ cuantos(c.personas.length, 'persona', 'personas') }}</span>
              } @else { <span class="text-warning-foreground flex items-center gap-1.5 text-sm"><ng-icon name="lucideTriangleAlert" class="text-base" />No lo atiende nadie</span> }
            </div>
            <div class="mt-4 grid grid-cols-[1fr_7rem] items-center gap-4 border-t pt-4">
              <div class="min-w-0 text-sm"><div class="truncate">{{ c.horario?.name ?? 'Sin horario' }}</div><div class="text-muted-foreground truncate">{{ c.entra }}</div></div>
              @if (c.horario; as h) { <app-semana [semana]="h.week" [texto]="'Horario ' + h.name" /> }
            </div>
          </li>
        }
      </ul>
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
  protected readonly enlaces = DE_EQUIPO;
  protected readonly cuantos = cuantos;
  protected readonly todos = ORDEN_DE_CANALES;
  protected nombreDe = (k: Canal) => CANALES[k].nombre;
  protected readonly nueva = signal(false);
  protected readonly nombre = signal('');
  protected readonly canales = signal<readonly Canal[]>(['phone']);

  protected readonly colas = computed(() => {
    const porRecorrido = this.recorridos.items().map((r) => ({ nombre: r.nombre, colas: colasDelRecorrido(r.raiz) }));
    return this.mundo.colas().map((cola) => {
      const entran = porRecorrido.filter((r) => r.colas.includes(cola.id));
      return {
        cola,
        reparto: estrategia(cola.strategy).nombre,
        canales: ORDEN_DE_CANALES.filter((k) => cola.channels.includes(k)),
        personas: this.mundo.personasDe(cola.id).flatMap((id) => this.mundo.persona(id) ?? []),
        horario: this.horarios.items().find((h) => h.id === cola.schedules?.[0]),
        entra: cola.id === 9 ? 'Solo llamadas que hacemos' : entran.length ? `Llega desde ${entran.length === 1 ? entran[0].nombre : cuantos(entran.length, 'recorrido', 'recorridos')}` : 'Solo se lo pasan otros grupos',
      };
    });
  });

  protected crea(): void {
    const name = this.nombre().trim();
    if (name.length < 3 || !this.canales().length) return;
    const { id: _id, code: _code, ...modelo } = this.mundo.colas()[0];
    const g = this.grupos.addGroup({ ...modelo, name, channels: this.canales(), priority: 'Media', strategy: 'Más tiempo inactivo' } as Omit<Group, 'id' | 'code'>);
    this.historial.registra('Grupos', `Creó el grupo ${name}`, () => this.grupos.deleteGroup(g.id));
    this.nueva.set(false);
    void this.router.navigate(['/equipo/grupos', g.id]);
  }
}
