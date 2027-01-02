import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmSwitchImports } from '@spartan-ng/helm/switch';

import { Cabecera, Vacio } from '@app/comun/piezas';
import { euros, num, pct } from '@app/core/formato';
import { Historial } from '@app/core/historial';
import { Mundo } from '@app/core/mundo';
import { coste, cumple, PRECIO_ANALISIS, type Regla, ReglasStore } from '@app/core/reglas';

import { type Borrador, condicionNueva, EditorRegla, REGLA_NUEVA } from './editor';

@Component({
  selector: 'app-automatizaciones',
  imports: [NgIcon, HlmButton, HlmDropdownMenuImports, HlmSwitchImports, Cabecera, Vacio, EditorRegla],
  host: { class: 'mx-auto block w-full max-w-7xl px-4 pt-2 pb-10 md:px-6' },
  template: `
    <div class="entra">
      <app-cabecera titulo="Automatizaciones" texto="Qué conversaciones se pasan a texto y se resumen sin que nadie lo pida.">
        <button hlmBtn (click)="abre(nueva)"><ng-icon name="lucidePlus" />Nueva regla</button>
      </app-cabecera>

      <div class="mt-6 grid items-start gap-x-12 gap-y-10 xl:grid-cols-[minmax(0,1fr)_24rem]">
        <section aria-labelledby="t-reglas">
          <h2 id="t-reglas" class="sr-only">Reglas</h2>
          <ul class="divide-y rounded-xl border">
            @for (r of reglas(); track r.regla.id) {
              <li class="hover:bg-muted/40 relative flex items-start gap-4 p-4">
                <hlm-switch class="relative z-10 mt-0.5" [checked]="r.regla.activa" (checkedChange)="activa(r.regla)" [aria-label]="'Activar ' + r.regla.nombre" />
                <div class="min-w-0 flex-1" [class.opacity-60]="!r.regla.activa">
                  <h3 class="font-medium"><button class="focus-visible:after:ring-ring/50 text-left outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3" (click)="abre(r.regla)">{{ r.regla.nombre }}</button></h3>
                  <p class="text-muted-foreground mt-1 text-sm">{{ r.regla.condiciones.length ? 'Si ' + store.frase(r.regla) + ', ' : 'Siempre, ' }}<span class="text-foreground">{{ store.hace(r.regla) }}</span></p>
                  <p class="mt-1 text-sm tabular-nums sm:hidden">{{ num(r.toca) }} a la semana, {{ dinero(r.coste) }}</p>
                </div>
                <div class="text-right text-sm tabular-nums max-sm:hidden" [class.opacity-60]="!r.regla.activa"><div>{{ num(r.toca) }} a la semana</div><div class="text-muted-foreground">{{ dinero(r.coste) }}</div></div>
                <button hlmBtn variant="ghost" size="icon-sm" class="relative z-10 -me-1" [hlmDropdownMenuTrigger]="mas" [hlmDropdownMenuTriggerData]="{ $implicit: r.regla }" align="end" [attr.aria-label]="'Acciones de ' + r.regla.nombre"><ng-icon name="lucideEllipsis" /></button>
              </li>
            } @empty { <li><app-vacio icono="lucideZap" titulo="Ninguna regla" texto="Crea una y se aplicará a lo que entre desde ese momento."><button hlmBtn variant="outline" (click)="abre(nueva)">Nueva regla</button></app-vacio></li> }
          </ul>
        </section>

        <section aria-labelledby="t-cobertura">
          <h2 id="t-cobertura" class="text-base font-medium">Cuánto se resume en cada grupo</h2>
          <p class="text-muted-foreground mt-1 text-sm">{{ pct(cobertura().todo) }} de la última semana, unos {{ dinero(cobertura().coste) }}</p>
          <ul class="mt-4 grid gap-3">
            @for (c of cobertura().colas; track c.id) {
              <li class="grid grid-cols-[minmax(0,1fr)_3rem] items-center gap-x-3 gap-y-1 text-sm">
                <span class="truncate">{{ c.nombre }}</span><span class="text-right tabular-nums">{{ pct(c.pct) }}</span>
                <div class="bg-muted h-2 overflow-hidden rounded-full" aria-hidden="true"><div class="bg-primary h-full rounded-full" [style.width.%]="c.pct"></div></div>
                @if (c.pct < 5) { <button hlmBtn variant="link" size="sm" class="h-4 px-0" (click)="cubre(c.id)" [attr.aria-label]="'Crear una regla para ' + c.nombre">Cubrir</button> }
              </li>
            }
          </ul>
        </section>
      </div>
    </div>
    <ng-template #mas let-r>
      <hlm-dropdown-menu class="w-44">
        <button hlmDropdownMenuItem (triggered)="abre(r)"><ng-icon name="lucidePencil" />Cambiar</button>
        <button hlmDropdownMenuItem (triggered)="duplica(r)"><ng-icon name="lucideCopy" />Duplicar</button>
        <hlm-dropdown-menu-separator />
        <button hlmDropdownMenuItem variant="destructive" (triggered)="elimina(r)"><ng-icon name="lucideTrash2" />Eliminar</button>
      </hlm-dropdown-menu>
    </ng-template>
    <app-editor-regla [(abierto)]="editando" [regla]="borrador()" />
  `,
})
export class Automatizaciones {
  readonly cola = input<string>();
  protected readonly store = inject(ReglasStore);
  private readonly mundo = inject(Mundo);
  private readonly historial = inject(Historial);
  private readonly router = inject(Router);
  protected readonly nueva = REGLA_NUEVA;
  protected readonly num = num;
  protected readonly pct = pct;
  protected readonly dinero = euros;
  protected readonly editando = signal(false);
  protected readonly borrador = signal<Borrador>(REGLA_NUEVA);

  constructor() {
    effect(() => {
      const c = Number(this.cola());
      if (!c) return;
      untracked(() => this.cubre(c));
      void this.router.navigate([], { queryParams: { cola: null }, queryParamsHandling: 'merge', replaceUrl: true });
    });
  }
  private readonly posibles = computed(() => this.mundo.conversaciones().filter((c) => !c.perdida));
  protected readonly reglas = computed(() =>
    this.store.items().map((regla) => {
      const suyas = this.posibles().filter((x) => cumple(regla, x));
      return { regla, toca: suyas.length, coste: suyas.reduce((a, x) => a + coste(regla, x), 0) };
    }),
  );
  /** Una conversación a la que tocan dos reglas se pasa a texto y se resume una sola vez. */
  protected readonly cobertura = computed(() => {
    const activas = this.store.items().filter((r) => r.activa);
    const porCola = new Map<number, [number, number]>();
    let dinero = 0;
    let si = 0;
    for (const x of this.posibles()) {
      const suyas = activas.filter((r) => cumple(r, x));
      const analizada = suyas.some((r) => r.analizar);
      const transcrita = suyas.some((r) => r.transcribir);
      dinero += coste({ transcribir: transcrita, analizar: false }, x) + (analizada ? PRECIO_ANALISIS : 0);
      const par = porCola.get(x.colaId) ?? [0, 0];
      par[0]++;
      if (analizada) { par[1]++; si++; }
      porCola.set(x.colaId, par);
    }
    const colas = this.mundo.colas().map((c) => {
      const [n, a] = porCola.get(c.id) ?? [0, 0];
      return { id: c.id, nombre: c.name, pct: n ? (a / n) * 100 : 0 };
    });
    return { todo: (si / Math.max(1, this.posibles().length)) * 100, coste: dinero, colas: colas.sort((a, b) => b.pct - a.pct) };
  });

  protected abre(r: Borrador): void {
    this.borrador.set(r);
    this.editando.set(true);
  }
  protected cubre(colaId: number): void {
    this.abre({ ...REGLA_NUEVA, nombre: this.mundo.nombreDeCola(colaId).split(',')[0], condiciones: [condicionNueva('cola', [colaId])] });
  }
  protected activa(r: Regla): void {
    this.store.cambia(r.id, { activa: !r.activa });
    this.historial.registra('Automatizaciones', `${r.activa ? 'Apagó' : 'Encendió'} la regla ${r.nombre}`, () => this.store.cambia(r.id, { activa: r.activa }));
  }
  protected duplica(r: Regla): void {
    const { id: _id, ...datos } = r;
    const n = this.store.anade({ ...datos, nombre: `${r.nombre} (copia)`, activa: false });
    this.historial.registra('Automatizaciones', `Duplicó la regla ${r.nombre}`, () => this.store.borra(n.id), 'Nace apagada');
  }
  protected elimina(r: Regla): void {
    this.store.borra(r.id);
    this.historial.registra('Automatizaciones', `Eliminó la regla ${r.nombre}`, () => this.store.repone(r));
  }
}
