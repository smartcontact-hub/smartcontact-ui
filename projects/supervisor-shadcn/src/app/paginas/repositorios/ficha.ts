import { Component, computed, effect, inject, input, model, output, signal, untracked } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmDrawerImports } from '@spartan-ng/helm/drawer';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';

import { Nombre } from '@app/comun/nombre';
import { Panel, PanelFijo } from '@app/comun/panel';
import { Selector, Texto } from '@app/comun/piezas';
import { lista } from '@app/core/formato';

import { COLORES, type Dato, type TipoDeFicha } from './tipos';

type Borrador = Record<string, unknown>;

/** La ficha lateral de un repositorio. Los campos los dice su tipo. */
@Component({
  selector: 'app-ficha-repositorio',
  imports: [NgIcon, HlmButton, HlmFieldImports, HlmInputImports, HlmDrawerImports, HlmTextareaImports, Nombre, Selector, Texto, PanelFijo],
  template: `
    <hlm-drawer [direction]="panel.lado()" [state]="abierta() ? 'open' : 'closed'" (stateChanged)="abierta.set($event === 'open')">
      <hlm-drawer-content *hlmDrawerPortal="let ctx" [class]="panel.clase + 'data-[vaul-drawer-direction=right]:sm:max-w-lg'"><div appPanelFijo>
        <button hlmBtn variant="ghost" size="icon-sm" class="text-muted-foreground absolute top-3 right-3 z-10" aria-label="Cerrar" (click)="abierta.set(false)"><ng-icon name="lucideX" /></button>
        <hlm-drawer-header class="text-left! border-b pe-12">
          <h2 hlmDrawerTitle class="sr-only">{{ titulo() }}</h2><p hlmDrawerDescription class="sr-only">{{ tipo().texto }}</p>
          <app-nombre suelto [nombre]="txt(claveDelNombre())" (nombreChange)="pon(claveDelNombre(), $event)" [descripcion]="conDescripcion() ? txt('description') : null" (descripcionChange)="pon('description', $event)" [etiqueta]="tipo().campos[0].nombre" [ejemplo]="tipo().campos[0].ejemplo ?? 'Ponle un nombre'">@if (usos(); as u) { <span estado>{{ u }}</span> }</app-nombre>
        </hlm-drawer-header>
        <form class="relative grid flex-1 content-start gap-6 overflow-y-auto p-4" (submit)="$event.preventDefault()">
          @for (c of resto(); track c.clave) {
            <div hlmField>
              <label hlmFieldLabel [for]="'f-' + c.clave">{{ c.nombre }}</label>
              @switch (c.clase) {
                @case ('texto') { <input hlmInput [id]="'f-' + c.clave" [appTexto]="txt(c.clave)" (appTextoChange)="pon(c.clave, $event)" [placeholder]="c.ejemplo ?? ''" autocomplete="off" /> }
                @case ('largo') { <textarea hlmTextarea rows="4" [id]="'f-' + c.clave" [appTexto]="txt(c.clave)" (appTextoChange)="pon(c.clave, $event)"></textarea> }
                @case ('opcion') { <app-select [id]="'f-' + c.clave" [opciones]="c.opciones?.() ?? []" [valor]="txt(c.clave)" (valorChange)="pon(c.clave, $event)" /> }
                @case ('color') {
                  <div class="flex flex-wrap gap-2" role="radiogroup" [attr.aria-label]="c.nombre">@for (k of colores; track k.id) { <button type="button" role="radio" class="focus-visible:ring-ring/50 grid size-8 place-items-center rounded-full outline-none focus-visible:ring-3" [class]="k.clase" [attr.aria-checked]="txt(c.clave) === k.id" [attr.aria-label]="k.nombre" (click)="pon(c.clave, k.id)">@if (txt(c.clave) === k.id) { <ng-icon name="lucideCheck" class="text-white" /> }</button> }</div>
                }
                @case ('frases') {
                  <ul class="flex flex-wrap gap-1.5">@for (x of frases(c.clave); track $index) { <li class="bg-muted flex items-center gap-1 rounded-full py-0.5 ps-3 pe-0.5 text-sm">{{ x }}<button hlmBtn type="button" variant="ghost" size="icon-xs" class="rounded-full" (click)="quitaFrase(c.clave, $index)" [attr.aria-label]="'Quitar ' + x"><ng-icon name="lucideX" /></button></li> }</ul>
                  <div class="flex gap-2"><input hlmInput class="flex-1" [id]="'f-' + c.clave" [(appTexto)]="frase" placeholder="Escribe una frase y pulsa Intro" autocomplete="off" (keydown.enter)="$event.preventDefault(); anadeFrase(c.clave)" /><button hlmBtn type="button" variant="outline" [disabled]="!frase().trim()" (click)="anadeFrase(c.clave)">Añadir</button></div>
                }
              }
              @if (c.ayuda) { <p hlmFieldDescription>{{ c.ayuda }}</p> }
            </div>
          }
        </form>
        <hlm-drawer-footer class="flex-row border-t">
          @if (dato()) { <button hlmBtn variant="ghost" class="text-destructive me-auto" (click)="elimina.emit()"><ng-icon name="lucideTrash2" />Eliminar</button> }
          <button hlmBtn variant="outline" class="ms-auto" (click)="abierta.set(false)">Cancelar</button>
          <button hlmBtn [disabled]="!valida()" (click)="guarda.emit(b())">{{ dato() ? 'Guardar' : 'Crear' }}</button>
        </hlm-drawer-footer>
      </div></hlm-drawer-content>
    </hlm-drawer>
  `,
})
export class FichaRepositorio {
  protected readonly panel = inject(Panel);
  readonly abierta = model(false);
  readonly tipo = input.required<TipoDeFicha>();
  readonly dato = input<Dato | null>(null);
  readonly guarda = output<Borrador>();
  readonly elimina = output<void>();
  protected readonly colores = Object.entries(COLORES).map(([id, c]) => ({ id, ...c }));
  protected readonly b = signal<Borrador>({});

  constructor() {
    effect(() => {
      if (!this.abierta()) return;
      untracked(() => {
        this.b.set({ ...(this.dato() ?? this.tipo().vacio) });
        this.frase.set('');
      });
    });
  }
  protected readonly claveDelNombre = computed(() => this.tipo().campos[0].clave);
  protected readonly conDescripcion = computed(() => this.tipo().campos.some((c) => c.clave === 'description' && c.clase === 'texto'));
  protected readonly resto = computed(() => this.tipo().campos.slice(1).filter((c) => c.clave !== 'description' || c.clase !== 'texto'));
  protected readonly titulo = computed(() => (this.dato() ? String(this.dato()?.[this.claveDelNombre()] ?? '') : `${this.tipo().nueva ? 'Nueva' : 'Nuevo'} ${this.tipo().uno}`));
  protected readonly usos = computed(() => {
    const u = this.tipo().items().find((x) => x.id === this.dato()?.id)?.usos;
    return u?.length ? `Se usa en ${lista(u)}` : '';
  });
  protected readonly valida = computed(() => this.txt(this.claveDelNombre()).trim().length > 1);
  protected txt = (clave: string) => String(this.b()[clave] ?? '');
  protected pon(clave: string, v: unknown): void {
    this.b.update((b) => ({ ...b, [clave]: v }));
  }

  protected readonly frase = signal('');
  protected frases = (clave: string): readonly string[] => this.txt(clave).split(',').map((x) => x.trim()).filter(Boolean);
  protected anadeFrase(clave: string): void {
    const nueva = this.frase().replaceAll(',', ' ').trim();
    if (!nueva) return;
    this.pon(clave, [...this.frases(clave), nueva].join(', '));
    this.frase.set('');
  }
  protected quitaFrase(clave: string, i: number): void {
    this.pon(clave, this.frases(clave).filter((_, j) => j !== i).join(', '));
  }
}
