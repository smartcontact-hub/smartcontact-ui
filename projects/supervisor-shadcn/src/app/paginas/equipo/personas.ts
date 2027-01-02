import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmBadge } from '@spartan-ng/helm/badge';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCheckboxImports } from '@spartan-ng/helm/checkbox';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { HlmTableImports } from '@spartan-ng/helm/table';
import { delAgente } from '@features/simulador/centralita.core.mjs';

import { Filtro } from '@app/comun/filtro';
import { Pestanas } from '@app/comun/pestanas';
import { Cabecera, Cara, Texto, Vacio } from '@app/comun/piezas';
import { alternar } from '@app/core/almacen';
import { type Presencia, PRESENCIAS } from '@app/core/canales';
import { Confirmar } from '@app/core/confirmar';
import { cuantos, num, plano } from '@app/core/formato';
import { Gente, PAPELES, type Papel, type Persona } from '@app/core/gente';
import { Historial } from '@app/core/historial';
import { Mundo } from '@app/core/mundo';

import { Alta } from './alta';

export const DE_EQUIPO = [{ ruta: '/equipo', nombre: 'Personas' }, { ruta: '/equipo/turno', nombre: 'Turno' }, { ruta: '/equipo/grupos', nombre: 'Grupos' }];
const PAGINA = 15;
type Orden = 'nombre' | 'hoy';

@Component({
  selector: 'app-personas',
  imports: [NgIcon, RouterLink, HlmBadge, HlmButton, HlmCheckboxImports, HlmDropdownMenuImports, HlmInputGroupImports, HlmTableImports, Filtro, Pestanas, Cabecera, Cara, Texto, Vacio, Alta],
  host: { class: 'mx-auto flex w-full max-w-7xl flex-1 flex-col px-4 pt-2 pb-10 md:px-6' },
  template: `
    <div class="entra">
      <app-cabecera titulo="Equipo" [texto]="cuantos(gente.todas().length, 'persona', 'personas') + ', ' + conectadas() + ' conectadas ahora'">
        <button hlmBtn (click)="dandoDeAlta.set(true)"><ng-icon name="lucideUserPlus" />Dar de alta</button>
      </app-cabecera>
      <app-pestanas class="mt-5" nombre="Equipo" [enlaces]="enlaces" />

      <div class="mt-4 flex flex-wrap items-center gap-2">
        <hlm-input-group class="w-full sm:w-72">
          <hlm-input-group-addon><ng-icon name="lucideSearch" /></hlm-input-group-addon>
          <input hlmInputGroupInput [(appTexto)]="busca" placeholder="Nombre o correo" aria-label="Buscar personas" />
        </hlm-input-group>
        <app-filtro nombre="Grupo" [opciones]="colas()" [cuentas]="porCola()" [(valores)]="fCola" />
        <app-filtro nombre="Estado" [opciones]="estados" [cuentas]="porEstado()" [(valores)]="fEstado" />
        <app-filtro nombre="Papel" [opciones]="papeles" [(valores)]="fPapel" />
        <app-filtro nombre="Etiqueta" [opciones]="etiquetas()" [(valores)]="fEtiqueta" />
      </div>

      <div class="relative mt-4 overflow-x-auto border-b">
        <table hlmTable class="w-full">
          <thead hlmTHead>
            <tr hlmTr>
              <th hlmTh class="w-10 ps-4 max-sm:hidden"><hlm-checkbox [checked]="todasMarcadas()" [indeterminate]="!todasMarcadas() && marcadas().length > 0" (checkedChange)="marcaTodas()" aria-label="Marcar las de esta página" /></th>
              <th hlmTh [attr.aria-sort]="orden() === 'nombre' ? 'ascending' : null"><button hlmBtn variant="ghost" size="sm" class="-ms-2.5" (click)="orden.set('nombre')">Persona @if (orden() === 'nombre') { <ng-icon name="lucideArrowUp" /> }</button></th>
              <th hlmTh class="max-md:hidden">Atiende</th>
              <th hlmTh>Ahora</th>
              <th hlmTh class="text-right max-sm:hidden" [attr.aria-sort]="orden() === 'hoy' ? 'descending' : null"><button hlmBtn variant="ghost" size="sm" class="-me-2.5" (click)="orden.set('hoy')">Hoy @if (orden() === 'hoy') { <ng-icon name="lucideArrowDown" /> }</button></th>
              <th hlmTh class="w-10"><span class="sr-only">Acciones</span></th>
            </tr>
          </thead>
          <tbody hlmTBody>
            @for (p of pagina(); track p.clave) {
              <tr hlmTr class="cursor-pointer" [attr.data-state]="marcadas().includes(p.clave) ? 'selected' : null" (click)="abre($event, p)">
                <td hlmTd class="ps-4 max-sm:hidden" (click)="$event.stopPropagation()"><hlm-checkbox [checked]="marcadas().includes(p.clave)" (checkedChange)="marca(p.clave)" [aria-label]="'Marcar a ' + p.nombre" /></td>
                <td hlmTd class="max-sm:max-w-52 max-sm:pe-0"><div class="flex min-w-0 items-center gap-3"><app-cara [nombre]="p.nombre" /><div class="min-w-0"><a [routerLink]="['/equipo', p.clave]" class="focus-visible:ring-ring/50 block truncate rounded-sm font-medium outline-none focus-visible:ring-3" [class.text-muted-foreground]="!p.activa">{{ p.nombre }}</a><span class="text-muted-foreground block truncate text-xs">{{ p.activa ? p.correo : 'Sin acceso' }}</span></div></div></td>
                <td hlmTd class="max-md:hidden">
                  @if (p.agente) { <div class="flex flex-wrap gap-1">@for (c of p.colas.slice(0, 2); track c) { <span hlmBadge variant="secondary">{{ mundo.nombreDeCola(c).split(',')[0] }}</span> } @empty { <span class="text-muted-foreground">Ningún grupo</span> } @if (p.colas.length > 2) { <span hlmBadge variant="outline">+{{ p.colas.length - 2 }}</span> }</div> }
                  @else { <span class="text-muted-foreground">{{ papel(p.papel) }}</span> }
                </td>
                <td hlmTd><span class="inline-flex items-center gap-2 whitespace-nowrap">@if (p.agente) { <span class="size-2 rounded-full" [class]="estado(p).punto"></span>{{ estado(p).nombre }} } @else { <span class="text-muted-foreground">No atiende</span> }</span></td>
                <td hlmTd class="text-right tabular-nums max-sm:hidden">{{ estado(p).nombre === 'Fuera de turno' ? '' : num(hoy().get(p.clave) ?? 0) }}</td>
                <td hlmTd (click)="$event.stopPropagation()"><button hlmBtn variant="ghost" size="icon-sm" [hlmDropdownMenuTrigger]="mas" [hlmDropdownMenuTriggerData]="{ $implicit: p }" align="end" [attr.aria-label]="'Acciones de ' + p.nombre"><ng-icon name="lucideEllipsis" /></button></td>
              </tr>
            }
          </tbody>
        </table>
        @if (!lista().length) { <app-vacio icono="lucideSearch" titulo="Nadie coincide" texto="Prueba con menos filtros."><button hlmBtn variant="outline" size="sm" (click)="limpia()">Quitar filtros</button></app-vacio> }
      </div>
      <div class="text-muted-foreground mt-3 flex items-center justify-between gap-3 text-sm">
        <span>{{ desde() }} a {{ hasta() }} de {{ lista().length }}</span>
        <div class="flex gap-2"><button hlmBtn variant="outline" size="sm" [disabled]="n() === 0" (click)="n.set(n() - 1)">Anterior</button><button hlmBtn variant="outline" size="sm" [disabled]="hasta() >= lista().length" (click)="n.set(n() + 1)">Siguiente</button></div>
      </div>
    </div>

    @if (marcadas().length) {
      <div class="pointer-events-none sticky bottom-4 z-20 mt-auto">
        <div class="bg-popover entra pointer-events-auto mx-auto flex w-fit max-w-full flex-wrap items-center gap-1.5 rounded-xl border p-2 ps-4 shadow-lg" role="region" aria-label="Acciones para las marcadas">
          <span class="pe-2 text-sm">{{ cuantos(marcadas().length, 'marcada', 'marcadas') }}</span>
          <button hlmBtn variant="outline" size="sm" [hlmDropdownMenuTrigger]="aCola" side="top"><ng-icon name="lucideLayers" />Añadir a un grupo</button>
          <button hlmBtn variant="outline" size="sm" [hlmDropdownMenuTrigger]="aEtiqueta" side="top"><ng-icon name="lucideTag" />Etiquetar</button>
          <button hlmBtn variant="ghost" size="icon-sm" (click)="marcadas.set([])" aria-label="Quitar la selección"><ng-icon name="lucideX" /></button>
        </div>
      </div>
    }
    <ng-template #mas let-p>
      <hlm-dropdown-menu class="w-52">
        <a hlmDropdownMenuItem [routerLink]="['/equipo', p.clave]"><ng-icon name="lucideUser" />Abrir la ficha</a>
        @if (p.agente) { <a hlmDropdownMenuItem routerLink="/conversaciones" [queryParams]="{ persona: p.clave }"><ng-icon name="lucideInbox" />Ver sus conversaciones</a> }
        <hlm-dropdown-menu-separator />
        <button hlmDropdownMenuItem [variant]="p.activa ? 'destructive' : 'default'" (triggered)="acceso(p)"><ng-icon [name]="p.activa ? 'lucideBan' : 'lucideKeyRound'" />{{ p.activa ? 'Quitar el acceso' : 'Devolver el acceso' }}</button>
      </hlm-dropdown-menu>
    </ng-template>
    <ng-template #aCola><hlm-dropdown-menu class="w-56">@for (c of colas(); track c.valor) { <button hlmDropdownMenuItem (triggered)="anadeACola(c.valor)">{{ c.texto }}</button> }</hlm-dropdown-menu></ng-template>
    <ng-template #aEtiqueta><hlm-dropdown-menu class="w-56">@for (e of etiquetas(); track e.valor) { <button hlmDropdownMenuItem (triggered)="etiqueta(e.valor)">{{ e.texto }}</button> }</hlm-dropdown-menu></ng-template>
    <app-alta [(abierta)]="dandoDeAlta" />
  `,
})
export class Personas {
  /** `?alta=1` abre el alta al llegar. */
  readonly alta = input<string>();
  readonly cola = input<string>();
  protected readonly gente = inject(Gente);
  protected readonly mundo = inject(Mundo);
  private readonly historial = inject(Historial);
  private readonly confirmar = inject(Confirmar);
  private readonly router = inject(Router);
  protected readonly enlaces = DE_EQUIPO;
  protected readonly num = num;
  protected readonly cuantos = cuantos;
  protected readonly dandoDeAlta = signal(false);
  protected readonly busca = signal('');
  protected readonly orden = signal<Orden>('nombre');
  protected readonly n = signal(0);
  protected readonly marcadas = signal<readonly string[]>([]);
  protected readonly fCola = signal<readonly (string | number)[]>([]);
  protected readonly fEstado = signal<readonly (string | number)[]>([]);
  protected readonly fPapel = signal<readonly (string | number)[]>([]);
  protected readonly fEtiqueta = signal<readonly (string | number)[]>([]);

  protected readonly estados = (['disponible', 'hablando', 'comida', 'bano', 'formacion', 'administrativo', 'desconectado'] as const).map((v) => ({ valor: v, texto: PRESENCIAS[v].nombre }));
  protected readonly papeles = (Object.keys(PAPELES) as Papel[]).map((v) => ({ valor: v, texto: PAPELES[v].nombre }));
  protected readonly colas = computed(() => this.mundo.colas().map((c) => ({ valor: c.id, texto: c.name })));
  protected readonly etiquetas = computed(() => this.gente.etiquetas.labels().map((e) => ({ valor: e.id, texto: e.name })));
  protected papel = (p: Papel) => PAPELES[p].nombre;

  constructor() {
    effect(() => this.alta() && this.dandoDeAlta.set(true));
    effect(() => {
      const c = this.cola();
      if (c) untracked(() => this.fCola.set([Number(c)]));
    });
    effect(() => {
      this.lista();
      untracked(() => this.n.set(0));
    });
  }

  private readonly presencias = computed(() => new Map(this.mundo.equipo().map((e) => [String(e.persona.id), e.presencia])));
  private presencia = (p: Persona): Presencia => this.presencias().get(p.clave) ?? 'desconectado';
  protected estado = (p: Persona) => PRESENCIAS[this.presencia(p)];
  protected readonly conectadas = computed(() => [...this.presencias().values()].filter((p) => p !== 'desconectado').length);
  private readonly minuto = computed(() => Math.floor(this.mundo.segundo() / 60));
  protected readonly hoy = computed(() => {
    this.minuto();
    const foto = untracked(this.mundo.foto);
    return new Map(this.mundo.personas().map((p) => [String(p.id), foto ? delAgente(foto, p.id).atendidas : 0]));
  });
  protected readonly porCola = computed(() => {
    const m = new Map<string | number, number>();
    for (const p of this.gente.todas()) for (const c of p.colas) m.set(c, (m.get(c) ?? 0) + 1);
    return m;
  });
  protected readonly porEstado = computed(() => {
    const m = new Map<string | number, number>();
    for (const p of this.gente.todas()) if (p.agente) m.set(this.presencia(p), (m.get(this.presencia(p)) ?? 0) + 1);
    return m;
  });

  protected readonly lista = computed(
    () => {
      const q = plano(this.busca().trim());
      const [c, e, p, t] = [this.fCola(), this.fEstado(), this.fPapel(), this.fEtiqueta()];
      const xs = this.gente.todas().filter(
        (x) =>
          (!q || plano(`${x.nombre} ${x.correo}`).includes(q)) && (!c.length || x.colas.some((y) => c.includes(y))) && (!p.length || p.includes(x.papel)) &&
          (!t.length || x.etiquetas.some((y) => t.includes(y))) && (!e.length || (!!x.agente && e.includes(this.presencia(x)))),
      );
      const hoy = this.orden() === 'hoy' ? this.hoy() : null;
      return xs.sort((a, b) => (hoy ? (hoy.get(b.clave) ?? 0) - (hoy.get(a.clave) ?? 0) : 0) || a.nombre.localeCompare(b.nombre, 'es'));
    },
    { equal: (a, b) => a.length === b.length && a.every((x, i) => x.clave === b[i].clave && x.nombre === b[i].nombre && x.activa === b[i].activa && x.colas.join() === b[i].colas.join()) },
  );
  protected readonly pagina = computed(() => this.lista().slice(this.n() * PAGINA, (this.n() + 1) * PAGINA));
  protected readonly desde = computed(() => Math.min(this.lista().length, this.n() * PAGINA + 1));
  protected readonly hasta = computed(() => Math.min(this.lista().length, (this.n() + 1) * PAGINA));
  protected readonly todasMarcadas = computed(() => this.pagina().length > 0 && this.pagina().every((p) => this.marcadas().includes(p.clave)));

  protected abre(e: MouseEvent, p: Persona): void {
    if (!(e.target as HTMLElement).closest('a, button')) void this.router.navigate(['/equipo', p.clave]);
  }
  protected marca(clave: string): void {
    this.marcadas.update((xs) => alternar(xs, clave));
  }
  protected marcaTodas(): void {
    const claves = this.pagina().map((p) => p.clave);
    this.marcadas.update((xs) => (this.todasMarcadas() ? xs.filter((x) => !claves.includes(x)) : [...new Set([...xs, ...claves])]));
  }
  protected limpia(): void {
    this.busca.set('');
    for (const f of [this.fCola, this.fEstado, this.fPapel, this.fEtiqueta]) f.set([]);
  }
  private agentesMarcados = () => this.marcadas().filter((c) => !c.startsWith('u')).map(Number);
  protected anadeACola(colaId: number): void {
    const antes = this.mundo.personasDe(colaId);
    const nuevos = this.agentesMarcados().filter((id) => !antes.includes(id));
    this.mundo.ponerPersonas(colaId, [...antes, ...nuevos]);
    this.historial.registra('Equipo', nuevos.length ? `${cuantos(nuevos.length, 'persona añadida', 'personas añadidas')} a ${this.mundo.nombreDeCola(colaId)}` : `Ya estaban en ${this.mundo.nombreDeCola(colaId)}`, nuevos.length ? () => this.mundo.ponerPersonas(colaId, antes) : undefined);
    this.marcadas.set([]);
  }
  protected etiqueta(id: number): void {
    const antes = this.agentesMarcados().map((a) => ({ a, labels: this.mundo.persona(a)?.labels ?? [] }));
    for (const { a, labels } of antes) this.gente.agentes.updateAgent(a, { labels: [...new Set([...labels, id])] });
    this.historial.registra('Equipo', `${cuantos(antes.length, 'persona etiquetada', 'personas etiquetadas')}`, () => antes.forEach(({ a, labels }) => this.gente.agentes.updateAgent(a, { labels })));
    this.marcadas.set([]);
  }
  protected async acceso(p: Persona): Promise<void> {
    if (p.activa && !(await this.confirmar.pide({ titulo: `Quitar el acceso a ${p.nombre}`, texto: 'Se cierra su sesión y deja de recibir conversaciones. Su historial se queda y puedes devolverle el acceso cuando quieras.', accion: 'Quitar el acceso', destructiva: true }))) return;
    const pone = (status: 'active' | 'inactive') => (p.agente ? this.gente.agentes.updateAgent(p.agente.id, { status }) : p.usuario && this.gente.usuarios.updateUser(p.usuario.id, { status }));
    pone(p.activa ? 'inactive' : 'active');
    this.historial.registra('Equipo', p.activa ? `${p.nombre} ya no tiene acceso` : `${p.nombre} vuelve a tener acceso`, () => pone(p.activa ? 'active' : 'inactive'));
  }
}
