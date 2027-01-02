import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmToggleGroupImports } from '@spartan-ng/helm/toggle-group';

import { Filtro } from '@app/comun/filtro';
import { CanalEtiqueta, Texto, Vacio } from '@app/comun/piezas';
import { Senales } from '@app/comun/senales';
import { CANALES, ORDEN_DE_CANALES } from '@app/core/canales';
import { diaRelativo, duracion, hora, num, plano, sumarDias } from '@app/core/formato';
import { Bandeja } from '@app/core/bandeja';
import { type Conversacion, Mundo, type Senal, SENALES } from '@app/core/mundo';
import { MOTIVOS } from '@app/core/motivos';

import { FichaConversacion } from './ficha';

type Vista = 'revisar' | 'todas' | 'perdidas';
const TANDA = 40;

/** Una bandeja, no un archivo: arriba lo que merece una escucha y por qué; el resto, a un toque. */
@Component({
  selector: 'app-conversaciones',
  imports: [NgIcon, RouterLink, HlmButton, HlmInputGroupImports, HlmToggleGroupImports, Filtro, CanalEtiqueta, Texto, Vacio, Senales, FichaConversacion],
  host: { class: 'flex min-h-0 flex-1 flex-col border-t lg:h-[calc(100svh-4rem-2px)] lg:flex-none', '(document:keydown)': 'tecla($event)' },
  template: `
    <div class="grid min-h-0 flex-1 lg:grid-cols-[23rem_minmax(0,1fr)]">
      <section class="flex min-h-0 min-w-0 flex-col lg:border-r" [class.max-lg:hidden]="id()" aria-label="Lista de conversaciones">
        <div class="grid gap-3 border-b px-4 py-4">
          <h1 class="text-lg font-medium tracking-tight">Conversaciones</h1>
          <hlm-toggle-group type="single" variant="outline" class="w-full" [value]="vista()" (valueChange)="ponVista($event)" aria-label="Qué conversaciones ver">
            <button hlmToggleGroupItem class="flex-1" value="revisar">Por revisar <span class="text-muted-foreground tabular-nums">{{ bandeja.porRevisar().length }}</span></button>
            <button hlmToggleGroupItem class="flex-1" value="todas">Todas</button>
            <button hlmToggleGroupItem class="flex-1" value="perdidas">Perdidas</button>
          </hlm-toggle-group>
          <hlm-input-group>
            <hlm-input-group-addon><ng-icon name="lucideSearch" /></hlm-input-group-addon>
            <input hlmInputGroupInput [(appTexto)]="busca" placeholder="Cliente, motivo o persona" aria-label="Buscar conversaciones" />
          </hlm-input-group>
          <div class="flex flex-wrap gap-1.5">
            <app-filtro nombre="Qué pasó" [opciones]="senales" [(valores)]="fSenal" />
            <app-filtro nombre="Día" [opciones]="dias()" [(valores)]="fDia" />
            <app-filtro nombre="Grupo" [opciones]="colas()" [(valores)]="fCola" />
            <app-filtro nombre="Motivo" [opciones]="motivos" [(valores)]="fMotivo" />
            <app-filtro nombre="Persona" [opciones]="personas()" [(valores)]="fPersona" />
            <app-filtro nombre="Canal" [opciones]="canales" [(valores)]="fCanal" />
          </div>
          @if (deCliente(); as n) {
            <div class="bg-muted flex items-center justify-between gap-2 rounded-lg py-1 ps-3 pe-1 text-sm"><span class="truncate">Solo {{ n }}</span><a hlmBtn size="xs" variant="ghost" routerLink="." [queryParams]="{}">Ver todas</a></div>
          }
        </div>
        <ol class="relative min-h-0 flex-1 overflow-y-auto">
          @for (c of visibles(); track c.id) {
            <li>
              <a [routerLink]="['/conversaciones', c.id]" queryParamsHandling="preserve" [id]="'c-' + c.id" [attr.aria-current]="c.id === elegida()?.id ? 'true' : null"
                class="focus-visible:ring-ring/50 block border-b px-4 py-3 outline-none focus-visible:ring-3 focus-visible:ring-inset" [class]="c.id === elegida()?.id ? 'lg:bg-accent hover:bg-accent' : 'hover:bg-muted/50'">
                <div class="flex items-baseline justify-between gap-3">
                  <span class="truncate text-sm font-medium">{{ c.cliente.nombre }}</span>
                  <span class="text-muted-foreground shrink-0 text-xs">{{ cuando(c) }}</span>
                </div>
                <div class="text-muted-foreground mt-0.5 flex items-center gap-1.5 text-sm">
                  <app-canal [canal]="c.canal" [solo]="true" /><span class="min-w-0 flex-1 truncate">{{ c.motivo.nombre }}</span>
                  <span class="shrink-0 text-xs tabular-nums" [class.text-destructive]="c.perdida">{{ c.perdida ? 'Perdida' : duracion(c.duracion) }}</span>
                </div>
                @if (c.senales.length) { <app-senales class="mt-2" [senales]="c.senales" [tope]="2" /> }
              </a>
            </li>
          } @empty {
            <li>
              @if (vista() === 'revisar' && !hayFiltros()) { <app-vacio icono="lucideCheckCheck" titulo="Nada por revisar" texto="Cuando un cliente se enfade, repita o quiera irse, su conversación saldrá aquí." /> }
              @else { <app-vacio icono="lucideSearch" titulo="Ninguna coincide" texto="Prueba con menos filtros."><button hlmBtn variant="outline" size="sm" (click)="limpia()">Quitar filtros</button></app-vacio> }
            </li>
          }
          @if (lista().length > visibles().length) {
            <li class="p-3"><button hlmBtn variant="ghost" class="w-full" (click)="tandas.set(tandas() + 1)">Ver más de {{ num(lista().length) }}</button></li>
          }
        </ol>
      </section>

      <section class="flex min-h-0 min-w-0 flex-col" [class.max-lg:hidden]="!id()" aria-label="Conversación">
        @if (elegida(); as c) { <app-ficha-conversacion [conversacion]="c" [puesto]="puesto()" (siguiente)="pasa(1)" (anterior)="pasa(-1)" /> }
        @else { <app-vacio class="my-auto" icono="lucideInbox" titulo="Elige una conversación" /> }
      </section>
    </div>
  `,
})
export class Conversaciones {
  readonly id = input<string>();
  readonly cliente = input<string>();
  readonly motivo = input<string>();
  readonly cola = input<string>();
  readonly persona = input<string>();
  readonly ver = input<string>();
  protected readonly mundo = inject(Mundo);
  protected readonly bandeja = inject(Bandeja);
  private readonly router = inject(Router);
  protected readonly num = num;
  protected readonly duracion = duracion;
  protected readonly vista = signal<Vista>('revisar');
  protected readonly busca = signal('');
  protected readonly tandas = signal(1);
  protected readonly fSenal = signal<readonly (string | number)[]>([]);
  protected readonly fDia = signal<readonly (string | number)[]>([]);
  protected readonly fCola = signal<readonly (string | number)[]>([]);
  protected readonly fMotivo = signal<readonly (string | number)[]>([]);
  protected readonly fPersona = signal<readonly (string | number)[]>([]);
  protected readonly fCanal = signal<readonly (string | number)[]>([]);

  protected readonly dias = computed(() => Array.from({ length: 7 }, (_, i) => sumarDias(this.mundo.hoy(), -i)).map((d) => ({ valor: d, texto: diaRelativo(d, this.mundo.hoy()) })));
  protected readonly colas = computed(() => this.mundo.colas().map((c) => ({ valor: c.id, texto: c.name })));
  protected readonly personas = computed(() => this.mundo.personas().slice(0, 24).map((p) => ({ valor: p.id, texto: p.name })));
  protected readonly senales = (Object.keys(SENALES) as Senal[]).map((s) => ({ valor: s, texto: SENALES[s] }));
  protected readonly motivos = MOTIVOS.map((m) => ({ valor: m.id, texto: m.nombre }));
  protected readonly canales = ORDEN_DE_CANALES.map((c) => ({ valor: c, texto: CANALES[c].nombre }));

  constructor() {
    // Lo que se pide desde otra pantalla («ver las de Facturación») llega en la dirección.
    effect(() => {
      const { motivo, cola, persona, cliente, ver } = { motivo: this.motivo(), cola: this.cola(), persona: this.persona(), cliente: this.cliente(), ver: this.ver() };
      untracked(() => {
        if (motivo) this.fMotivo.set([motivo]);
        if (cola) this.fCola.set([Number(cola)]);
        if (persona) this.fPersona.set([Number(persona)]);
        if (motivo || cola || persona || cliente) this.vista.set('todas');
        if (ver === 'perdidas') this.vista.set('perdidas');
      });
    });
    effect(() => {
      this.lista();
      untracked(() => this.tandas.set(1));
    });
  }

  protected readonly deCliente = computed(() => {
    const id = Number(this.cliente());
    return this.cliente() ? (this.bandeja.todas().find((c) => c.cliente.id === id)?.cliente.nombre ?? '') : '';
  });
  protected readonly hayFiltros = computed(() => !!(this.busca().trim() || this.fSenal().length || this.fDia().length || this.fCola().length || this.fMotivo().length || this.fPersona().length || this.fCanal().length || this.cliente()));
  protected readonly lista = computed<readonly Conversacion[]>(() => {
    const base = this.vista() === 'revisar' ? this.bandeja.porRevisar() : this.vista() === 'perdidas' ? this.bandeja.todas().filter((c) => c.perdida && !c.saliente) : this.bandeja.todas();
    const q = plano(this.busca().trim());
    const en = (f: readonly (string | number)[], v: string | number | null) => !f.length || (v != null && f.includes(v));
    const senales = this.fSenal();
    const cliente = this.cliente() ? Number(this.cliente()) : null;
    return base.filter(
      (c) =>
        (!senales.length || c.senales.some((s) => senales.includes(s))) && en(this.fDia(), c.dia) && en(this.fCola(), c.colaId) && en(this.fMotivo(), c.motivo.id) && en(this.fPersona(), c.agenteId) && en(this.fCanal(), c.canal) &&
        (cliente == null || c.cliente.id === cliente) &&
        (!q || plano(`${c.cliente.nombre} ${c.motivo.nombre} ${this.mundo.nombreDe(c.agenteId)}`).includes(q)),
    );
  });
  protected readonly visibles = computed(() => this.lista().slice(0, this.tandas() * TANDA));
  protected readonly elegida = computed(() => {
    const id = this.id();
    return (id ? this.bandeja.una(id) : this.visibles()[0]) ?? null;
  });

  protected readonly puesto = computed(() => {
    const i = this.lista().findIndex((c) => c.id === this.elegida()?.id);
    return i < 0 ? null : { n: i + 1, de: this.lista().length };
  });

  protected cuando = (c: Conversacion) => (c.dia === this.mundo.hoy() ? hora(c.segundo) : diaRelativo(c.dia, this.mundo.hoy()));
  protected ponVista(v: unknown): void {
    if (v) this.vista.set(v as Vista);
  }
  protected limpia(): void {
    this.busca.set('');
    for (const f of [this.fSenal, this.fDia, this.fCola, this.fMotivo, this.fPersona, this.fCanal]) f.set([]);
    void this.router.navigate([], { queryParams: {} });
  }
  protected pasa(n: number): void {
    const xs = this.lista();
    const i = xs.findIndex((c) => c.id === this.elegida()?.id);
    const c = xs[Math.max(0, i + n)] ?? xs[i - n];
    if (!c) return;
    if (i + n >= this.visibles().length) this.tandas.update((t) => t + 1);
    void this.router.navigate(['/conversaciones', c.id], { queryParamsHandling: 'preserve' });
    document.getElementById(`c-${c.id}`)?.scrollIntoView({ block: 'nearest' });
  }
  protected tecla(e: KeyboardEvent): void {
    if (e.metaKey || e.ctrlKey || (e.target as HTMLElement).closest('input, textarea, [role=dialog], [role=slider], [role=menu]')) return;
    if (e.key === 'j') this.pasa(1);
    if (e.key === 'k') this.pasa(-1);
  }
}
