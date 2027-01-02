import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';

import { Cabecera, Texto, Vacio } from '@app/comun/piezas';
import { SemanaMini } from '@app/comun/semana';
import { Confirmar } from '@app/core/confirmar';
import { cuantos, lista, plano } from '@app/core/formato';
import { Historial } from '@app/core/historial';

import { FichaBiblioteca } from './ficha';
import { type Dato, type FichaDeLista, TiposDeBiblioteca } from './tipos';

@Component({
  selector: 'app-biblioteca',
  imports: [RouterLink, RouterLinkActive, NgIcon, HlmButton, HlmInputGroupImports, Cabecera, Texto, Vacio, SemanaMini, FichaBiblioteca],
  host: { class: 'mx-auto block w-full max-w-7xl px-4 pt-2 pb-10 md:px-6' },
  template: `
    <app-cabecera class="entra" titulo="Biblioteca" texto="Lo que comparten las colas y los recorridos. Se cambia aquí una vez." />
    <div class="mt-6 grid gap-x-10 gap-y-5 lg:grid-cols-[13rem_minmax(0,1fr)]">
      <nav aria-label="Biblioteca" class="sin-barra -mx-4 flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:block lg:space-y-5 lg:px-0">
        @for (g of grupos; track g.nombre) {
          <div class="flex gap-1 lg:block">
            <div class="text-muted-foreground mb-1 px-2.5 text-xs max-lg:hidden">{{ g.nombre }}</div>
            @for (t of g.tipos; track t.ruta) {
              <a [routerLink]="['/biblioteca', t.ruta]" routerLinkActive="bg-muted font-medium" [routerLinkActiveOptions]="exacta" ariaCurrentWhenActive="page" class="hover:bg-muted/60 focus-visible:ring-ring/50 flex min-h-8 items-center gap-2 rounded-lg px-2.5 text-sm whitespace-nowrap outline-none focus-visible:ring-3 max-lg:border"><ng-icon [name]="t.icono" class="text-muted-foreground shrink-0 text-base" /><span class="flex-1">{{ t.nombre }}</span><span class="text-muted-foreground text-xs font-normal tabular-nums">{{ t.items().length }}</span></a>
            }
          </div>
        }
      </nav>

      @if (t(); as t) {
        <section [attr.aria-label]="t.nombre" class="min-w-0">
          <div class="flex flex-wrap items-center gap-3">
            <p class="text-muted-foreground min-w-48 flex-1 text-sm">{{ t.texto }}</p>
            @if (t.items().length > 8) { <hlm-input-group class="w-full sm:w-52"><hlm-input-group-addon><ng-icon name="lucideSearch" /></hlm-input-group-addon><input hlmInputGroupInput [(appTexto)]="busca" placeholder="Buscar" [attr.aria-label]="'Buscar en ' + t.nombre" /></hlm-input-group> }
            <button hlmBtn (click)="abre(null)"><ng-icon name="lucidePlus" />{{ t.nueva ? 'Nueva' : 'Nuevo' }} {{ t.uno }}</button>
          </div>
          <ul class="mt-4 divide-y rounded-xl border">
            @for (x of visibles(); track x.id) {
              <li class="hover:bg-muted/40 relative flex min-h-16 items-center gap-4 px-4 py-3 first:rounded-t-xl last:rounded-b-xl">
                @if (x.color) { <span class="size-3 shrink-0 rounded-full" [class]="x.color"></span> }
                @if (x.icono) { <ng-icon [name]="x.icono" class="shrink-0 text-base" [class]="x.tono ?? ''" /> }
                <div class="min-w-0 flex-1" [class.opacity-60]="x.apagado">
                  <h3 class="truncate font-medium"><button class="focus-visible:after:ring-ring/50 max-w-full truncate text-left outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-3" (click)="abre(x)">{{ x.nombre }}</button></h3>
                  @if (x.detalle) { <p class="text-muted-foreground mt-0.5 truncate text-sm">{{ x.detalle }}</p> }
                </div>
                @if (x.semana) { <app-semana class="w-32 shrink-0 max-sm:hidden" [semana]="x.semana" [texto]="x.detalle" /> }
                @if (x.dias) { <div class="bg-muted relative h-5 w-48 shrink-0 overflow-hidden rounded max-sm:hidden" aria-hidden="true">@for (d of x.dias; track $index) { <span class="bg-primary absolute inset-y-0 w-[3px]" [style.left.%]="d * 99"></span> }</div> }
                @if (x.usos || x.extra) { <span class="text-muted-foreground w-28 shrink-0 text-right text-sm max-md:hidden" [title]="x.usos?.length ? enLista(x.usos) : ''">{{ x.extra ?? (x.usos?.length ? (x.usos?.length === 1 ? x.usos?.[0] : 'En ' + x.usos?.length + ' sitios') : 'Sin usar') }}</span> }
                <ng-icon name="lucideChevronRight" class="text-muted-foreground shrink-0 text-base" aria-hidden="true" />
              </li>
            } @empty { <li><app-vacio icono="lucideSearch" [titulo]="busca() ? 'Nada con ese nombre' : 'Todavía no hay nada'" /></li> }
          </ul>
        </section>
        <app-ficha-biblioteca [(abierta)]="abierta" [tipo]="t" [dato]="dato()" (guarda)="guarda($event)" (elimina)="elimina()" />
      } @else { <app-vacio icono="lucideLibrary" titulo="Eso no está en la Biblioteca" texto="Elige algo del menú." /> }
    </div>
  `,
})
export class Biblioteca {
  readonly tipo = input.required<string>();
  private readonly tipos = inject(TiposDeBiblioteca);
  private readonly historial = inject(Historial);
  private readonly confirmar = inject(Confirmar);
  private readonly router = inject(Router);
  protected readonly enLista = lista;
  protected readonly exacta = { paths: 'exact', queryParams: 'ignored', matrixParams: 'ignored', fragment: 'ignored' } as const;
  protected readonly grupos = [...new Set(this.tipos.tipos.map((t) => t.grupo))].map((nombre) => ({ nombre, tipos: this.tipos.tipos.filter((t) => t.grupo === nombre) }));
  protected readonly t = computed(() => this.tipos.tipos.find((t) => t.ruta === this.tipo()));
  protected readonly busca = signal('');
  protected readonly visibles = computed(() => (this.t()?.items() ?? []).filter((x) => plano(`${x.nombre} ${x.detalle}`).includes(plano(this.busca().trim()))));
  protected readonly abierta = signal(false);
  protected readonly dato = signal<Dato | null>(null);
  constructor() {
    effect(() => {
      this.tipo();
      untracked(() => { this.busca.set(''); this.abierta.set(false); });
    });
  }
  protected abre(x: FichaDeLista | null): void {
    if (x && this.tipo() === 'horarios') {
      void this.router.navigate(['/biblioteca/horarios', x.id]);
      return;
    }
    this.dato.set(x?.dato ?? null);
    this.abierta.set(true);
  }
  private nombre = (d: Record<string, unknown>) => String(d[this.t()?.campos[0].clave ?? 'name'] ?? '');
  protected guarda(b: Record<string, unknown>): void {
    const t = this.t();
    if (!t) return;
    const antes = this.dato();
    const { id: _id, ...datos } = b;
    this.abierta.set(false);
    if (antes) {
      t.cambia(antes.id, datos);
      this.historial.registra('Biblioteca', `Cambió ${this.nombre(b)}`, () => t.cambia(antes.id, antes), t.nombre);
      return;
    }
    const n = t.anade(datos);
    this.historial.registra('Biblioteca', `Creó ${this.nombre(b)}`, () => t.borra(n.id), t.nombre);
    if (t.ruta === 'horarios') void this.router.navigate(['/biblioteca/horarios', n.id]);
  }
  protected async elimina(): Promise<void> {
    const t = this.t();
    const d = this.dato();
    if (!t || !d) return;
    const usos = t.items().find((x) => x.id === d.id)?.usos ?? [];
    if (!(await this.confirmar.pide({ titulo: `Eliminar ${this.nombre(d)}`, texto: usos.length ? `Se usa en ${cuantos(usos.length, 'sitio', 'sitios')}: ${lista(usos)}. Dejará de aplicarse ahí.` : 'No se usa en ningún sitio.', accion: 'Eliminar', destructiva: true }))) return;
    this.abierta.set(false);
    t.borra(d.id);
    this.historial.registra('Biblioteca', `Eliminó ${this.nombre(d)}`, () => { const { id: _id, ...datos } = d; t.anade(datos); }, t.nombre);
  }
}
