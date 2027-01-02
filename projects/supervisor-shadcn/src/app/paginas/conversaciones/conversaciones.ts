import { Component, computed, effect, inject, input, signal, untracked, viewChild } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmToggleGroupImports } from '@spartan-ng/helm/toggle-group';

import { Barra } from '@app/comun/barra';
import { Buscar } from '@app/comun/buscar';
import { Filtros, type UnFiltro } from '@app/comun/filtros';
import { CanalEtiqueta, Vacio } from '@app/comun/piezas';
import { ASPECTO } from '@app/comun/senales';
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
  imports: [NgIcon, RouterLink, HlmButton, HlmToggleGroupImports, Barra, Buscar, Filtros, CanalEtiqueta, Vacio, FichaConversacion],
  host: { class: 'flex min-h-0 flex-1 flex-col md:h-full md:flex-none', '(document:keydown)': 'tecla($event)' },
  template: `
    <div class="grid min-h-0 flex-1 lg:grid-cols-[22rem_minmax(0,1fr)]">
      <section class="flex min-h-0 min-w-0 flex-col lg:border-r" [class.max-lg:hidden]="id()" aria-label="Lista de conversaciones">
        <app-barra lista class="md:px-4!" />
        <div class="grid gap-2 px-4 pt-3 pb-2">
          <div class="flex gap-2"><app-buscar class="sm:max-w-none" en="Conversaciones" [(texto)]="busca" /><app-filtros solo [filtros]="filtros()" (pon)="filtra($event)" /></div>
          <hlm-toggle-group type="single" class="desliza w-full" [value]="vista()" (valueChange)="ponVista($event)" aria-label="Qué conversaciones ver">
            <button hlmToggleGroupItem size="sm" class="flex-1" value="revisar">Por revisar <span class="text-muted-foreground tabular-nums">{{ num(bandeja.porRevisar().length) }}</span></button>
            <button hlmToggleGroupItem size="sm" class="flex-1" value="todas">Todas</button>
            <button hlmToggleGroupItem size="sm" class="flex-1" value="perdidas">Perdidas</button>
          </hlm-toggle-group>
          @if (resumen(); as r) {
            <div class="text-muted-foreground flex items-center justify-between gap-2 text-sm"><span class="truncate">{{ r }}</span><button hlmBtn size="xs" variant="ghost" (click)="limpia()">Quitar</button></div>
          }
        </div>
        <ol class="relative min-h-0 flex-1 px-2 pb-2 md:overflow-y-auto">
          @for (c of visibles(); track c.id) {
            <li>
              <a [routerLink]="['/conversaciones', c.id]" queryParamsHandling="preserve" [id]="'c-' + c.id" [attr.aria-current]="c.id === elegida()?.id ? 'true' : null"
                class="focus-visible:ring-ring/50 block rounded-lg px-2 py-2.5 text-sm outline-none focus-visible:ring-3" [class]="c.id === elegida()?.id ? 'lg:bg-accent hover:bg-accent' : 'hover:bg-muted/60'">
                <div class="flex items-baseline justify-between gap-3">
                  <span class="truncate font-medium" [class.text-muted-foreground]="vista() !== 'revisar' && mundo.revisadas().includes(c.id)">{{ c.cliente.nombre }}</span>
                  <span class="text-muted-foreground shrink-0 text-xs">{{ cuando(c) }}</span>
                </div>
                <div class="text-muted-foreground mt-0.5 flex items-center gap-1.5"><app-canal [canal]="c.canal" [solo]="true" /><span class="min-w-0 flex-1 truncate">{{ c.motivo.nombre }}</span></div>
                @if (porque(c); as p) { <div class="mt-0.5 flex items-center gap-1.5" [class]="p.grave ? 'text-destructive' : 'text-muted-foreground'"><ng-icon [name]="p.icono" class="shrink-0 text-base" aria-hidden="true" /><span class="truncate">{{ p.texto }}</span></div> }
              </a>
            </li>
          } @empty {
            <li>
              @if (vista() === 'revisar' && !hayFiltros()) { <app-vacio icono="lucideCheckCheck" titulo="Nada por revisar" texto="Cuando un cliente se enfade, repita o quiera irse, su conversación saldrá aquí." /> }
              @else { <app-vacio icono="lucideSearch" titulo="Ninguna coincide" texto="Prueba con menos filtros."><button hlmBtn variant="outline" size="sm" (click)="limpia()">Quitar filtros</button></app-vacio> }
            </li>
          }
          @if (lista().length > visibles().length) {
            <li class="p-3"><button hlmBtn variant="outline" class="w-full" (click)="tandas.set(tandas() + 1)">Ver más de {{ num(lista().length) }}</button></li>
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
  private readonly ficha = viewChild(FichaConversacion);
  protected readonly mundo = inject(Mundo);
  protected readonly bandeja = inject(Bandeja);
  private readonly router = inject(Router);
  protected readonly num = num;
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

  protected readonly filtros = computed<readonly UnFiltro[]>(() => [
    { clave: 'senal', nombre: 'Qué pasó', icono: 'lucideFrown', opciones: this.senales, valores: this.fSenal() },
    { clave: 'dia', nombre: 'Día', icono: 'lucideCalendarClock', opciones: this.dias(), valores: this.fDia() },
    { clave: 'cola', nombre: 'Grupo', icono: 'lucideLayers', opciones: this.colas(), valores: this.fCola() },
    { clave: 'motivo', nombre: 'Motivo', icono: 'lucideTags', opciones: this.motivos, valores: this.fMotivo() },
    { clave: 'persona', nombre: 'Persona', icono: 'lucideUser', opciones: this.personas(), valores: this.fPersona() },
    { clave: 'canal', nombre: 'Canal', icono: 'lucidePhone', opciones: this.canales, valores: this.fCanal() },
  ]);
  protected filtra({ clave, valores }: { clave: string; valores: readonly (string | number)[] }): void {
    ({ senal: this.fSenal, dia: this.fDia, cola: this.fCola, motivo: this.fMotivo, persona: this.fPersona, canal: this.fCanal })[clave]?.set(valores);
  }
  /** Lo que se está mirando, dicho en una línea. */
  protected readonly resumen = computed(() => {
    const puestos = this.filtros().filter((f) => f.valores.length).map((f) => (f.valores.length > 2 ? `${f.valores.length} en ${f.nombre.toLowerCase()}` : f.opciones.filter((o) => f.valores.includes(o.valor)).map((o) => o.texto.split(',')[0]).join(' y ')));
    return [this.deCliente(), ...puestos].filter(Boolean).join(', ');
  });
  /** Por qué está en la lista, en una línea. Solo va en rojo quien dice que se va: si todo es rojo, nada destaca. */
  protected porque(c: Conversacion): { texto: string; icono: string; grave: boolean } | null {
    const grave = c.senales.includes('baja');
    const s = grave ? 'baja' : c.senales[0];
    if (!s) return c.perdida && this.vista() === 'todas' ? { texto: 'Perdida', icono: 'lucidePhoneMissed', grave: false } : null;
    const dicho: Readonly<Record<string, string>> = { baja: 'Quiere irse', enfado: 'Enfadado', repite: `${c.veces}.ª vez esta semana`, espera: `Esperó ${duracion(c.espera)}`, larga: `Duró ${duracion(c.duracion)}` };
    const texto = [s, ...c.senales.filter((x) => x !== s)].slice(0, 2).map((x, i) => (i ? dicho[x].replace(/^[A-Z]/, (l) => l.toLowerCase()) : dicho[x])).join(', ');
    return { texto, icono: ASPECTO[s].icono, grave };
  }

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
    if (e.key === 'e' && !this.elegida()?.perdida) this.ficha()?.revisa();
  }
}
