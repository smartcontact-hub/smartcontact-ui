import { NgTemplateOutlet } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';

import { Cabecera, Texto, Vacio } from '@app/comun/piezas';
import { SemanaMini } from '@app/comun/semana';
import { cuantos } from '@app/core/formato';
import { ReglasStore } from '@app/core/reglas';

import { type FichaDeLista, type TipoDeFicha, TiposDeRepositorio } from './tipos';

/** Todos los repositorios a la vista, cada uno con un trozo de lo que tiene dentro. */
@Component({
  selector: 'app-repositorios',
  imports: [NgTemplateOutlet, RouterLink, NgIcon, HlmInputGroupImports, Cabecera, Texto, Vacio, SemanaMini],
  host: { class: 'mx-auto block w-full max-w-7xl px-4 pt-2 pb-12 md:px-6' },
  template: `
    <app-cabecera class="entra" titulo="Repositorios" texto="Lo que comparten los grupos y los recorridos. Se cambia aquí una vez.">
      <hlm-input-group class="w-full sm:w-72"><hlm-input-group-addon><ng-icon name="lucideSearch" /></hlm-input-group-addon><input hlmInputGroupInput [(appTexto)]="texto" placeholder="Buscar en todos" aria-label="Buscar en todos los repositorios" /></hlm-input-group>
    </app-cabecera>

    @if (texto().trim()) {
      <p class="sr-only" role="status">{{ cuantos(halladas().length, 'resultado', 'resultados') }}</p>
      <ul class="mt-6 max-w-3xl divide-y">
        @for (h of halladas().slice(0, 40); track h.tipo.ruta + h.ficha.id) {
          <li><a [routerLink]="enlace(h.tipo, h.ficha)" [queryParams]="h.tipo.pagina ? {} : { abrir: h.ficha.id }" class="hover:bg-muted/60 focus-visible:ring-ring/50 -mx-3 flex min-h-14 items-center gap-3 rounded-lg px-3 py-2 outline-none focus-visible:ring-3">
            <ng-icon [name]="h.tipo.icono" class="text-muted-foreground shrink-0 text-base" />
            <span class="min-w-0 flex-1"><span class="block truncate text-sm font-medium">{{ h.ficha.nombre }}</span><span class="text-muted-foreground block truncate text-sm">{{ h.ficha.detalle }}</span></span>
            <span class="text-muted-foreground shrink-0 text-sm max-sm:hidden">{{ h.tipo.nombre }}</span>
          </a></li>
        } @empty { <li><app-vacio icono="lucideSearch" titulo="Nada con ese nombre" texto="Prueba con otra palabra." /></li> }
      </ul>
    } @else {
      @for (g of grupos; track g.nombre) {
        <section class="mt-10 first-of-type:mt-8" [attr.aria-label]="g.nombre">
          <h2 class="text-muted-foreground text-sm font-medium">{{ g.nombre }}</h2>
          <ul class="mt-3 grid max-sm:divide-y max-sm:border-y sm:grid-cols-2 sm:gap-4 xl:grid-cols-3">
            @for (t of g.tipos; track t.ruta) {
              <li class="group/r relative max-sm:flex max-sm:gap-3 max-sm:py-3">
                <div class="bg-muted/50 group-hover/r:bg-muted hidden h-36 flex-col sm:flex justify-center overflow-hidden rounded-xl px-5 transition-[background-color] duration-150" aria-hidden="true">
                  <ng-container [ngTemplateOutlet]="muestra" [ngTemplateOutletContext]="{ $implicit: t.ruta, xs: t.items() }" />
                </div>
                <ng-icon [name]="t.icono" class="text-muted-foreground mt-1 text-base sm:hidden" aria-hidden="true" />
                <div class="min-w-0 flex-1 sm:mt-2.5 sm:px-1">
                  <h3 class="flex items-baseline gap-2 font-medium"><a [routerLink]="'/repositorios/' + t.ruta" class="focus-visible:after:ring-ring/50 outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3">{{ t.nombre }}</a><span class="text-muted-foreground text-sm font-normal tabular-nums">{{ t.items().length }}</span></h3>
                  <p class="text-muted-foreground mt-0.5 text-sm">{{ corto(t.texto) }}</p>
                </div>
              </li>
            }
            @if (g.nombre === 'IA') {
              <li class="group/r relative max-sm:flex max-sm:gap-3 max-sm:py-3">
                <div class="bg-muted/50 group-hover/r:bg-muted hidden h-36 flex-col sm:flex justify-center gap-2 overflow-hidden rounded-xl px-5 transition-[background-color] duration-150" aria-hidden="true">
                  @for (r of reglas.items().slice(0, 3); track r.id) { <div class="bg-background flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs shadow-xs"><span class="size-1.5 rounded-full" [class]="r.activa ? 'bg-success' : 'bg-muted-foreground/40'"></span><span class="truncate">{{ r.nombre }}</span></div> }
                </div>
                <ng-icon name="lucideZap" class="text-muted-foreground mt-1 text-base sm:hidden" aria-hidden="true" />
                <div class="min-w-0 flex-1 sm:mt-2.5 sm:px-1">
                  <h3 class="flex items-baseline gap-2 font-medium"><a routerLink="/automatizaciones" class="focus-visible:after:ring-ring/50 outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3">Reglas</a><span class="text-muted-foreground text-sm font-normal tabular-nums">{{ reglas.items().length }}</span></h3>
                  <p class="text-muted-foreground mt-0.5 text-sm">Qué conversaciones se resumen solas. Están en Automatizaciones</p>
                </div>
              </li>
            }
          </ul>
        </section>
      }
    }

    <ng-template #muestra let-ruta let-xs="xs">
      @switch (ruta) {
        @case ('agendas') {
          <div class="grid gap-2 text-xs">@for (c of contactos(); track c.phone) { <div class="flex justify-between gap-4"><span class="truncate font-medium">{{ c.name }}</span><span class="text-muted-foreground tabular-nums">{{ c.phone }}</span></div> }</div>
        }
        @case ('horarios') {
          <div class="grid grid-cols-3 gap-4">@for (x of primeros(xs, 3); track x.id) { <div class="min-w-0"><app-semana [semana]="x.semana!" /><div class="text-muted-foreground mt-2 truncate text-xs">{{ x.nombre }}</div></div> }</div>
        }
        @case ('festivos') {
          <div class="grid gap-3">@for (x of primeros(xs, 2); track x.id) { <div><div class="bg-foreground/8 relative h-6 overflow-hidden rounded-md">@for (d of x.dias; track $index) { <span class="bg-primary absolute inset-y-0 w-1" [style.left.%]="d * 99"></span> }</div><div class="text-muted-foreground mt-1 truncate text-xs">{{ x.nombre }}</div></div> }</div>
        }
        @case ('email') {
          <div class="grid gap-2">@for (x of primeros(xs, 2); track x.id) { <div class="bg-background flex items-center gap-2 rounded-lg px-3 py-2 text-xs shadow-xs"><ng-icon name="lucideMail" class="text-canal-email text-sm" /><span class="truncate font-medium">{{ x.nombre }}</span><span class="text-muted-foreground ms-auto shrink-0">{{ x.extra }}</span></div> }</div>
        }
        @case ('plantillas') {
          <div class="grid gap-2 text-xs"><div class="bg-background max-w-[85%] truncate rounded-2xl rounded-bl-md px-3 py-2 shadow-xs">{{ plantilla(xs, 'chat') }}</div><div class="bg-success/15 ms-auto max-w-[85%] truncate rounded-2xl rounded-br-md px-3 py-2">{{ plantilla(xs, 'whatsapp') }}</div></div>
        }
        @case ('tipificaciones') {
          <div class="flex flex-wrap gap-1.5">@for (o of opciones(xs); track $index) { <span class="bg-background rounded-full px-2.5 py-1 text-xs shadow-xs">{{ o }}</span> }</div>
        }
        @case ('etiquetas') {
          <div class="flex flex-wrap gap-x-4 gap-y-2">@for (x of primeros(xs, 6); track x.id) { <span class="flex items-center gap-1.5 text-xs"><span class="size-2 rounded-full" [class]="x.color"></span>{{ x.nombre }}</span> }</div>
        }
        @case ('variables') {
          <p class="text-sm leading-7">Hola, <span class="bg-primary/12 text-primary rounded-md px-1.5 py-0.5 font-mono text-xs">{{ '{cliente}' }}</span>. Su cita es el <span class="bg-primary/12 text-primary rounded-md px-1.5 py-0.5 font-mono text-xs">{{ '{fecha}' }}</span></p>
        }
        @case ('intenciones') {
          <div class="grid gap-1.5 text-xs">@for (x of primeros(xs, 7).slice(2, 5); track x.id) { <div class="flex items-center gap-2"><span class="text-muted-foreground min-w-0 flex-1 truncate">{{ x.detalle }}</span><ng-icon name="lucideArrowRight" class="text-muted-foreground shrink-0" /><span class="shrink-0 font-medium">{{ x.nombre }}</span></div> }</div>
        }
        @default {
          <div class="grid gap-2 text-xs">@for (x of primeros(xs, 3); track x.id) { <div class="flex justify-between gap-4"><span class="truncate font-medium">{{ x.nombre }}</span><span class="text-muted-foreground shrink-0">{{ x.extra }}</span></div> }</div>
        }
      }
    </ng-template>
  `,
})
export class Portada {
  private readonly tipos = inject(TiposDeRepositorio);
  protected readonly reglas = inject(ReglasStore);
  protected readonly cuantos = cuantos;
  protected readonly grupos = [...new Set(this.tipos.tipos.map((t) => t.grupo))].map((nombre) => ({ nombre, tipos: this.tipos.tipos.filter((t) => t.grupo === nombre) }));
  protected readonly texto = signal('');
  protected readonly halladas = computed(() => this.tipos.busca(this.texto()));
  protected enlace = (t: TipoDeFicha, x: FichaDeLista) => (t.pagina ? ['/repositorios', t.ruta, x.id] : ['/repositorios', t.ruta]);
  /** En la portada basta la primera frase. */
  protected corto = (t: string) => t.split('. ')[0].replace(/\.$/, '');
  protected primeros = (xs: readonly FichaDeLista[], n: number) => xs.slice(0, n);
  protected plantilla = (xs: readonly FichaDeLista[], canal: string) => xs.find((x) => x.dato['type'] === canal)?.detalle ?? '';
  protected opciones = (xs: readonly FichaDeLista[]) => xs.slice(0, 3).flatMap((x) => (x.dato['options'] as readonly { label: string }[]).map((o) => o.label));
  protected readonly contactos = computed(() => (this.tipos.tipo('agendas')?.items()[0]?.dato['contacts'] ?? []).slice(0, 4) as readonly { name: string; phone: string }[]);
}
