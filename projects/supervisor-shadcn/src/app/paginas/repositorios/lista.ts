import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';

import { Texto, Vacio } from '@app/comun/piezas';
import { SemanaMini } from '@app/comun/semana';
import { lista, plano, sinPunto } from '@app/core/formato';
import { Historial } from '@app/core/historial';

import { ConectarCorreo } from './conectar';
import { FichaRepositorio } from './ficha';
import { PruebaDeIntenciones } from './intenciones';
import { type Dato, type FichaDeLista, type Id, TiposDeRepositorio } from './tipos';

/** En qué se cuenta dónde se usa cada cosa. */
const UNIDADES: Readonly<Record<string, string>> = { tipificaciones: 'grupos', festivos: 'horarios', variables: 'plantillas' };

@Component({
  selector: 'app-repositorio',
  imports: [RouterLink, RouterLinkActive, NgIcon, HlmButton, HlmInputGroupImports, Texto, Vacio, SemanaMini, FichaRepositorio, ConectarCorreo, PruebaDeIntenciones],
  host: { class: 'mx-auto block w-full max-w-7xl px-4 pt-2 pb-10 md:px-6' },
  template: `
    <div class="grid gap-x-10 gap-y-5 lg:grid-cols-[13rem_minmax(0,1fr)]">
      <nav aria-label="Repositorios" class="sin-barra -mx-4 flex gap-1 overflow-x-auto px-4 lg:mx-0 lg:block lg:space-y-5 lg:px-0">
        <a hlmBtn variant="ghost" size="sm" routerLink="/repositorios" class="shrink-0 max-lg:h-8 lg:-ms-1"><ng-icon name="lucideArrowLeft" />Repositorios</a>
        @for (g of grupos; track g.nombre) {
          <div class="flex gap-1 lg:block">
            <div class="text-muted-foreground mb-1 px-2.5 text-xs max-lg:hidden">{{ g.nombre }}</div>
            @for (t of g.tipos; track t.ruta) {
              <a [routerLink]="['/repositorios', t.ruta]" routerLinkActive="bg-muted font-medium" [routerLinkActiveOptions]="exacta" ariaCurrentWhenActive="page" class="hover:bg-muted/60 focus-visible:ring-ring/50 flex min-h-8 items-center gap-2 rounded-lg px-2.5 text-sm whitespace-nowrap outline-none focus-visible:ring-3 max-lg:border"><ng-icon [name]="t.icono" class="text-muted-foreground shrink-0 text-base" /><span class="flex-1">{{ t.nombre }}</span><span class="text-muted-foreground text-xs font-normal tabular-nums">{{ t.items().length }}</span></a>
            }
          </div>
        }
      </nav>

      @if (t(); as t) {
        <section [attr.aria-label]="t.nombre" class="min-w-0">
          <div class="flex flex-wrap items-start gap-3">
            <div class="min-w-48 flex-1"><h1 class="text-2xl font-medium tracking-tight">{{ t.nombre }}</h1><p class="text-muted-foreground mt-1 max-w-prose text-sm">{{ sinPunto(t.texto) }}</p></div>
            @if (t.items().length > 8) { <hlm-input-group class="w-full sm:w-52"><hlm-input-group-addon><ng-icon name="lucideSearch" /></hlm-input-group-addon><input hlmInputGroupInput [(appTexto)]="busca" placeholder="Buscar" [attr.aria-label]="'Buscar en ' + t.nombre" /></hlm-input-group> }
            <button hlmBtn (click)="abre(null)"><ng-icon name="lucidePlus" />{{ t.nueva ? 'Nueva' : 'Nuevo' }} {{ t.uno }}</button>
          </div>
          @if (t.ruta === 'intenciones') { <app-prueba-intenciones class="mt-6" /> }
          <ul class="mt-6 divide-y border-y">
            @for (x of visibles(); track x.id) {
              <li class="hover:bg-muted/40 relative flex min-h-16 items-center gap-4 py-3 sm:px-2">
                @if (x.color) { <span class="size-3 shrink-0 rounded-full" [class]="x.color"></span> }
                @if (x.icono) { <ng-icon [name]="x.icono" class="shrink-0 text-base" [class]="x.tono ?? ''" /> }
                <div class="min-w-0 flex-1" [class.opacity-60]="x.apagado">
                  <h2 class="truncate font-medium"><button class="focus-visible:after:ring-ring/50 max-w-full truncate text-left outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-3" (click)="abre(x)">{{ x.nombre }}</button></h2>
                  @if (x.detalle) { <p class="text-muted-foreground mt-0.5 truncate text-sm">{{ x.detalle }}</p> }
                </div>
                @if (x.semana) { <app-semana class="w-32 shrink-0 max-sm:hidden" [semana]="x.semana" [texto]="x.detalle" /> }
                @if (x.dias) { <div class="bg-muted relative h-5 w-48 shrink-0 overflow-hidden rounded max-sm:hidden" aria-hidden="true">@for (d of x.dias; track $index) { <span class="bg-primary absolute inset-y-0 w-[3px]" [style.left.%]="d * 99"></span> }</div> }
                @if (x.usos || x.extra) { <span class="text-muted-foreground w-44 shrink-0 text-right text-sm max-md:hidden" [title]="x.usos?.length ? enLista(x.usos) : ''">{{ x.extra ?? (x.usos?.length ? (x.usos?.length === 1 ? x.usos?.[0] : 'En ' + x.usos?.length + ' ' + (UNIDADES[tipo()] ?? 'sitios')) : 'Sin usar') }}</span> }
                <ng-icon name="lucideChevronRight" class="text-muted-foreground shrink-0 text-base" aria-hidden="true" />
              </li>
            } @empty { <li><app-vacio icono="lucideSearch" [titulo]="busca() ? 'Nada con ese nombre' : 'Todavía no hay nada'" /></li> }
          </ul>
        </section>
        <app-ficha-repositorio [(abierta)]="abierta" [tipo]="t" [dato]="dato()" (guarda)="guarda($event)" (elimina)="elimina()" />
        <app-conectar-correo [(abierto)]="conectando" [cuenta]="null" />
      } @else { <app-vacio icono="lucideLibrary" titulo="Eso no está en Repositorios" texto="Elige algo del menú." /> }
    </div>
  `,
})
export class Repositorio {
  protected readonly UNIDADES = UNIDADES;
  readonly tipo = input.required<string>();
  /** Viene de la búsqueda de la portada: qué ficha abrir. */
  readonly abrir = input<string>();
  private readonly tipos = inject(TiposDeRepositorio);
  private readonly historial = inject(Historial);
  private readonly router = inject(Router);
  protected readonly enLista = lista;
  protected readonly sinPunto = sinPunto;
  protected readonly exacta = { paths: 'exact', queryParams: 'ignored', matrixParams: 'ignored', fragment: 'ignored' } as const;
  protected readonly grupos = [...new Set(this.tipos.tipos.map((t) => t.grupo))].map((nombre) => ({ nombre, tipos: this.tipos.tipos.filter((t) => t.grupo === nombre) }));
  protected readonly t = computed(() => this.tipos.tipo(this.tipo()));
  protected readonly busca = signal('');
  protected readonly visibles = computed(() => (this.t()?.items() ?? []).filter((x) => plano(`${x.nombre} ${x.detalle}`).includes(plano(this.busca().trim()))));
  protected readonly abierta = signal(false);
  protected readonly conectando = signal(false);
  protected readonly dato = signal<Dato | null>(null);
  constructor() {
    effect(() => {
      this.tipo();
      const cual = this.abrir();
      untracked(() => {
        this.busca.set('');
        const x = cual ? this.t()?.items().find((y) => String(y.id) === cual) : undefined;
        this.dato.set(x?.dato ?? null);
        this.abierta.set(!!x);
      });
    });
  }
  private ve = (id: Id) => void this.router.navigate(['/repositorios', this.tipo(), id]);
  protected abre(x: FichaDeLista | null): void {
    if (x && this.t()?.pagina) return this.ve(x.id);
    if (!x && this.tipo() === 'email') return this.conectando.set(true);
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
      this.historial.registra('Repositorios', `Cambió ${this.nombre(b)}`, () => t.cambia(antes.id, antes), t.nombre);
      return;
    }
    const n = t.anade(datos);
    this.historial.registra('Repositorios', `Creó ${this.nombre(b)}`, () => t.borra(n.id), t.nombre);
    if (t.pagina) this.ve(n.id);
  }
  protected async elimina(): Promise<void> {
    const d = this.dato();
    if (d && (await this.tipos.elimina(this.tipo(), d.id))) this.abierta.set(false);
  }
}
