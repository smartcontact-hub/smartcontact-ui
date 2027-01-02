import { booleanAttribute, Component, computed, input, output, signal } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmButtonGroupImports } from '@spartan-ng/helm/button-group';
import { HlmCheckboxImports } from '@spartan-ng/helm/checkbox';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmPopoverImports } from '@spartan-ng/helm/popover';

import { alternar } from '@app/core/almacen';
import { plano } from '@app/core/formato';

import { type Opcion, Texto } from './piezas';

type Valor = string | number;
export interface UnFiltro {
  readonly clave: string;
  readonly nombre: string;
  readonly icono?: string;
  readonly opciones: readonly Opcion<Valor>[];
  readonly valores: readonly Valor[];
  readonly cuentas?: ReadonlyMap<Valor, number> | null;
}
const MUCHAS = 8;

/** Un solo botón para todos los filtros: se elige por qué y luego cuáles. Los puestos quedan al lado y se quitan con la X. */
@Component({
  selector: 'app-filtros',
  imports: [NgIcon, HlmButton, HlmButtonGroupImports, HlmCheckboxImports, HlmInputGroupImports, HlmPopoverImports, Texto],
  host: { class: 'contents' },
  template: `
    <hlm-popover align="start" sideOffset="6" [state]="abierto() ? 'open' : 'closed'" (stateChanged)="cambia($event === 'open')">
      <button hlmBtn hlmPopoverTrigger variant="outline" [size]="solo() ? 'icon' : 'default'" class="relative" [attr.aria-label]="solo() ? 'Filtrar' : null"><ng-icon name="lucideListFilter" /><span [class.sr-only]="solo()">Filtrar</span>@if (solo() && puestos().length) { <span class="bg-primary ring-background absolute -top-0.5 -right-0.5 size-2 rounded-full ring-2"></span> }</button>
      <hlm-popover-content nombre="Filtrar" *hlmPopoverPortal="let ctx" class="w-64 gap-1 p-1.5">
        @if (cual(); as f) {
          <button hlmBtn variant="ghost" size="sm" class="w-full justify-start px-1.5" (click)="dentro.set('')"><ng-icon name="lucideChevronLeft" />{{ f.nombre }}</button>
          @if (f.opciones.length > muchas) { <hlm-input-group><hlm-input-group-addon><ng-icon name="lucideSearch" /></hlm-input-group-addon><input hlmInputGroupInput [(appTexto)]="busca" placeholder="Buscar" [attr.aria-label]="'Buscar en ' + f.nombre" autocomplete="off" /></hlm-input-group> }
          <div class="relative max-h-72 overflow-y-auto" role="group" [attr.aria-label]="f.nombre">
            @for (o of visibles(); track o.valor) {
              <label class="hover:bg-muted flex min-h-8 cursor-pointer items-center gap-2 rounded-md px-2 py-1 text-sm">
                <hlm-checkbox [checked]="f.valores.includes(o.valor)" (checkedChange)="toca(f, o.valor)" [aria-label]="o.texto" />
                <span class="min-w-0 flex-1 truncate">{{ o.texto }}</span>
                @if (f.cuentas?.get(o.valor); as n) { <span class="text-muted-foreground text-xs tabular-nums">{{ n }}</span> }
              </label>
            } @empty { <p class="text-muted-foreground p-2 text-sm">Nada con ese nombre</p> }
          </div>
        } @else {
          @for (f of filtros(); track f.clave) {
            <button hlmBtn variant="ghost" class="w-full justify-start px-2 font-normal" (click)="entra(f.clave)">@if (f.icono) { <ng-icon [name]="f.icono" class="text-muted-foreground" /> }{{ f.nombre }}<span class="text-muted-foreground ms-auto flex items-center gap-1 tabular-nums">{{ f.valores.length || '' }}<ng-icon name="lucideChevronRight" /></span></button>
          }
          @if (puestos().length) { <button hlmBtn variant="ghost" class="text-muted-foreground mt-1 w-full justify-start px-2 font-normal" (click)="limpia()"><ng-icon name="lucideX" />Quitar todos</button> }
        }
      </hlm-popover-content>
    </hlm-popover>
    @if (!solo()) {
      @for (f of puestos(); track f.clave) {
        <hlm-button-group class="entra max-w-full">
          <button hlmBtn variant="secondary" class="min-w-0 font-normal" (click)="entra(f.clave); abierto.set(true)"><span class="text-muted-foreground">{{ f.nombre }}</span><span class="max-w-44 truncate font-medium">{{ elegido(f) }}</span></button>
          <button hlmBtn variant="secondary" size="icon" (click)="pon.emit({ clave: f.clave, valores: [] })" [attr.aria-label]="'Quitar el filtro ' + f.nombre"><ng-icon name="lucideX" /></button>
        </hlm-button-group>
      }
    }
  `,
})
export class Filtros {
  readonly filtros = input.required<readonly UnFiltro[]>();
  /** Solo el icono, para columnas estrechas. */
  readonly solo = input(false, { transform: booleanAttribute });
  readonly pon = output<{ clave: string; valores: readonly Valor[] }>();
  protected readonly muchas = MUCHAS;
  protected readonly abierto = signal(false);
  protected readonly dentro = signal('');
  protected readonly busca = signal('');
  protected readonly cual = computed(() => this.filtros().find((f) => f.clave === this.dentro()) ?? (this.filtros().length === 1 ? this.filtros()[0] : null));
  protected readonly puestos = computed(() => this.filtros().filter((f) => f.valores.length));
  protected readonly visibles = computed(() => (this.cual()?.opciones ?? []).filter((o) => plano(o.texto).includes(plano(this.busca()))));
  protected elegido = (f: UnFiltro) => (f.valores.length === 1 ? (f.opciones.find((o) => o.valor === f.valores[0])?.texto ?? '') : `${f.valores.length} elegidos`);
  protected cambia(abierto: boolean): void {
    this.abierto.set(abierto);
    if (!abierto) this.dentro.set('');
  }
  protected entra(clave: string): void {
    this.busca.set('');
    this.dentro.set(clave);
  }
  protected toca(f: UnFiltro, v: Valor): void {
    this.pon.emit({ clave: f.clave, valores: alternar(f.valores, v) });
  }
  protected limpia(): void {
    for (const f of this.puestos()) this.pon.emit({ clave: f.clave, valores: [] });
  }
}
