import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmItemImports } from '@spartan-ng/helm/item';

import { Barra } from '@app/comun/barra';
import { Buscar } from '@app/comun/buscar';
import { Vacio } from '@app/comun/piezas';
import { Renglon } from '@app/comun/renglon';
import { HorarioEstado, HorarioVista } from '@app/comun/semana';
import { lista, plano } from '@app/core/formato';
import { Historial } from '@app/core/historial';

import { ConectarCorreo } from './conectar';
import { FichaRepositorio } from './ficha';
import { PruebaDeIntenciones } from './intenciones';
import { type Dato, type FichaDeLista, type Id, TiposDeRepositorio } from './tipos';

/** En qué se cuenta dónde se usa cada cosa. */
const UNIDADES: Readonly<Record<string, string>> = { tipificaciones: 'grupos', festivos: 'horarios', variables: 'plantillas' };

@Component({
  selector: 'app-repositorio',
  imports: [NgIcon, HlmButton, HlmItemImports, Barra, Buscar, Renglon, Vacio, HorarioEstado, HorarioVista, FichaRepositorio, ConectarCorreo, PruebaDeIntenciones],
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  template: `
    @if (t(); as t) {
      <app-barra [texto]="t.texto"><button hlmBtn (click)="abre(null)"><ng-icon name="lucidePlus" /><span>{{ t.nueva ? 'Nueva' : 'Nuevo' }}<span class="max-sm:sr-only"> {{ t.uno }}</span></span></button></app-barra>
      <section class="pagina" [attr.aria-label]="t.nombre">
        @if (t.ruta === 'intenciones') { <app-prueba-intenciones class="mb-8" /> }
        @if (t.items().length > 4) { <app-buscar class="mb-3" [en]="t.nombre" [(texto)]="busca" /> }
        <hlm-item-group class="gap-0" role="list">
          @for (x of visibles(); track x.id) {
            <app-renglon [titulo]="x.nombre" [detalle]="x.detalle" [apagado]="x.apagado" [ruta]="t.pagina ? ['/repositorios', t.ruta, x.id] : null" pulsable (abre)="abre(x)">
              @if (x.color) { <span delante class="size-3 shrink-0 rounded-full" [class]="x.color"></span> }
              @if (x.icono) { <ng-icon delante [name]="x.icono" class="shrink-0 text-base" [class]="x.tono ?? ''" /> }
              @if (x.horario) { <app-horario-estado debajo class="mt-0.5 @3xl:hidden" [horario]="x.horario" /> }
              @if (x.horario) { <app-horario-vista texto="estado" [horario]="x.horario" [pie]="x.usos?.length ? 'Lo usan ' + enLista(x.usos) : 'Todavía no lo usa nadie'" /> }
              @if (x.usos || x.extra) { <span class="text-muted-foreground w-44 shrink-0 text-right @max-2xl:hidden" [title]="x.usos?.length ? enLista(x.usos) : ''">{{ x.extra ?? (x.usos?.length ? (x.usos?.length === 1 ? x.usos?.[0] : 'En ' + x.usos?.length + ' ' + (UNIDADES[tipo()] ?? 'sitios')) : 'Sin usar') }}</span> }
            </app-renglon>
          } @empty { <app-vacio icono="lucideSearch" [titulo]="busca() ? 'Nada con ese nombre' : 'Todavía no hay nada'" /> }
        </hlm-item-group>
      </section>
      <app-ficha-repositorio [(abierta)]="abierta" [tipo]="t" [dato]="dato()" (guarda)="guarda($event)" (elimina)="elimina()" />
      <app-conectar-correo [(abierto)]="conectando" [cuenta]="null" />
    } @else { <app-barra /><app-vacio class="m-auto" icono="lucideLibrary" titulo="Eso no está en Repositorios" texto="Elige algo del menú." /> }
  `,
})
export class Repositorio {
  protected readonly UNIDADES = UNIDADES;
  readonly tipo = input.required<string>();
  /** Viene de la búsqueda general: qué ficha abrir. */
  readonly abrir = input<string>();
  private readonly tipos = inject(TiposDeRepositorio);
  private readonly historial = inject(Historial);
  private readonly router = inject(Router);
  protected readonly enLista = lista;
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
    if (!t || !this.abierta()) return;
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
