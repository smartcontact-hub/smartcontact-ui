import { CdkDrag, type CdkDragDrop, CdkDragHandle, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInputGroupImports } from '@spartan-ng/helm/input-group';
import { resolveGroup } from '@features/admin/groups/data/groups-data';
import { GroupsStore } from '@features/admin/groups/state/groups.store';
import type { TipificacionOpcion as Opcion } from '@features/admin/repositories/state/tipificaciones.core.mjs';
import { TipificacionesStore } from '@features/admin/repositories/state/tipificaciones.store';
import { hash } from '@features/simulador/centralita.core.mjs';

import { Barra } from '@app/comun/barra';
import { Filtro } from '@app/comun/filtro';
import { Mas } from '@app/comun/mas';
import { Nombre } from '@app/comun/nombre';
import { Texto, Vacio } from '@app/comun/piezas';
import { cuantos, lista, num, pct, plano } from '@app/core/formato';
import { Historial } from '@app/core/historial';
import { Mundo } from '@app/core/mundo';

import { TiposDeRepositorio } from './tipos';

interface Borrador {
  readonly name: string;
  readonly description: string;
  readonly options: readonly Opcion[];
  readonly grupos: readonly number[];
}
const hojas = (xs: readonly Opcion[], camino: readonly Opcion[] = []): { hoja: Opcion; camino: readonly Opcion[] }[] => xs.flatMap((x) => (x.children.length ? hojas(x.children, [...camino, x]) : [{ hoja: x, camino: [...camino, x] }]));

/** Una tipificación: el árbol en columnas, cuánto se elige cada cosa y, al lado, lo que ve el agente al colgar. */
@Component({
  selector: 'app-tipificacion',
  imports: [CdkDropList, CdkDrag, CdkDragHandle, RouterLink, NgIcon, HlmButton, HlmInputGroupImports, Barra, Filtro, Mas, Nombre, Texto, Vacio],
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  template: `
    @if (guardada()) {
      <app-barra [cambiado]="cambiado()" [valido]="valida()" falta="Hay opciones sin nombre" [aviso]="valida() ? '' : 'Hay opciones sin nombre'" (guarda)="guarda()" (descarta)="descarta()"><app-mas (elimina)="elimina()" /></app-barra>
      <div class="pagina">
        <app-nombre data-apila class="@max-xl:flex-wrap" [nombre]="b().name" (nombreChange)="pon({ name: $event })" [descripcion]="b().description" (descripcionChange)="pon({ description: $event ?? '' })">
          <span estado>{{ total() ? cuantos(total(), 'conversación cerrada', 'conversaciones cerradas') + ' con ella esta semana' : 'Nadie la ha usado esta semana' }}</span>
          <app-filtro nombre="Grupos" [opciones]="grupos()" [valores]="b().grupos" (valoresChange)="pon({ grupos: $any($event) })" />
        </app-nombre>

        <div class="mt-8 grid items-start gap-x-12 gap-y-10 @5xl:grid-cols-[minmax(0,1fr)_20rem]">
          <section aria-label="Opciones" class="min-w-0">
            <div class="grid gap-4 @2xl:grid-cols-3 @2xl:gap-0 @2xl:divide-x">
              @for (c of columnas(); track $index; let n = $index) {
                <div class="min-w-0 @2xl:px-4 @2xl:first:ps-0 @2xl:last:pe-0" [class]="!c ? '@max-2xl:hidden' : ''">
                  <h2 class="text-muted-foreground truncate text-sm">{{ n === 0 ? 'Primer nivel' : c ? 'Dentro de ' + (c.de?.label || 'sin nombre') : n === 1 ? 'Segundo nivel' : 'Tercer nivel' }}</h2>
                  @if (c) {
                    <ul class="mt-2 grid gap-0.5" cdkDropList cdkDropListLockAxis="y" (cdkDropListDropped)="suelta($event, c.de)">
                      @for (o of c.opciones; track o.id; let i = $index) {
                        <li cdkDrag class="arrastre group/o relative flex min-h-10 items-center gap-1 overflow-hidden rounded-lg pe-1" [class]="ruta()[n] === o.id ? 'bg-muted' : 'hover:bg-muted/50'">
                          <span class="bg-primary/12 pointer-events-none absolute inset-y-1 left-0 rounded-r-md transition-[width] duration-300" [style.width.%]="parte(o)" aria-hidden="true"></span>
                          <button cdkDragHandle type="button" class="text-muted-foreground/60 hover:text-foreground focus-visible:ring-ring/50 relative grid h-9 w-6 shrink-0 cursor-grab touch-none place-items-center rounded-md outline-none focus-visible:ring-3" [attr.data-asa]="o.id" [attr.aria-label]="'Mover ' + o.label + '. Arrástrala o usa las flechas'" (keydown.arrowUp)="$event.preventDefault(); mueve(c.de, i, i - 1)" (keydown.arrowDown)="$event.preventDefault(); mueve(c.de, i, i + 1)"><ng-icon name="lucideGripVertical" class="text-sm" /></button>
                          <input class="focus-visible:ring-ring/50 relative h-8 min-w-0 flex-1 rounded-md bg-transparent px-1 text-sm outline-none focus-visible:ring-3" [appTexto]="o.label" (appTextoChange)="nombra(o.id, $event)" (focus)="entra(n, o.id)" [attr.aria-label]="'Opción ' + (i + 1)" autocomplete="off" />
                          <span class="relative shrink-0 text-xs tabular-nums group-focus-within/o:hidden" [class]="usos(o) ? 'text-muted-foreground' : 'text-warning-ink'">{{ usos(o) ? pct(parte(o)) : nueva(o) ? '' : 'Nadie' }}</span>
                          <button hlmBtn variant="ghost" size="icon-xs" class="relative hidden group-focus-within/o:inline-flex group-hover/o:inline-flex" (click)="quita(o)" [attr.aria-label]="'Eliminar ' + o.label"><ng-icon name="lucideX" /></button>
                          @if (n < 2) { <button hlmBtn variant="ghost" size="icon-xs" class="relative" (click)="entra(n, o.id)" [attr.aria-label]="'Ver dentro de ' + o.label" [attr.aria-pressed]="ruta()[n] === o.id"><ng-icon name="lucideChevronRight" [class]="o.children.length ? '' : 'opacity-35'" /></button> }
                        </li>
                      }
                    </ul>
                    <input class="text-muted-foreground placeholder:text-muted-foreground hover:bg-muted/50 focus:bg-muted/50 focus-visible:ring-ring/50 mt-1 h-10 w-full rounded-lg bg-transparent px-3 text-sm outline-none focus-visible:ring-3" [attr.data-nueva]="n" placeholder="Añadir opción" [attr.aria-label]="c.de ? 'Añadir dentro de ' + c.de.label : 'Añadir en el primer nivel'" autocomplete="off" (keydown.enter)="$event.preventDefault(); anade(c.de, $any($event.target))" (blur)="anade(c.de, $any($event.target))" (paste)="pega($event, c.de)" />
                  } @else { <p class="text-muted-foreground/70 mt-4 text-sm">Elige una opción de la izquierda para ver o añadir lo que tiene dentro</p> }
                </div>
              }
            </div>
            <p class="text-muted-foreground mt-6 text-sm">{{ consejo() }}</p>
          </section>

          <section aria-labelledby="t-agente">
            <h2 id="t-agente" class="text-base font-medium">Lo que ve el agente al colgar</h2>
            <div class="mt-3 overflow-hidden rounded-xl border shadow-sm">
              <div class="border-b p-3"><hlm-input-group><hlm-input-group-addon><ng-icon name="lucideSearch" /></hlm-input-group-addon><input hlmInputGroupInput [(appTexto)]="busca" placeholder="Buscar" aria-label="Buscar una opción" autocomplete="off" /></hlm-input-group></div>
              <div class="min-h-72 p-3">
                @if (elegida().length && !busca()) { <button hlmBtn variant="ghost" size="sm" class="mb-1 max-w-full justify-start" (click)="elegida.set(elegida().slice(0, -1))"><ng-icon name="lucideArrowLeft" /><span class="truncate">{{ elegida().at(-1)?.label }}</span></button> }
                @if (hecha(); as h) {
                  <div class="grid justify-items-center gap-2 py-10 text-center text-sm"><ng-icon name="lucideCircleCheck" class="text-success text-3xl" /><div class="font-medium text-balance">{{ h }}</div><div class="text-muted-foreground">Apuntada en {{ cuantos(toques(), 'clic', 'clics') }}</div><button hlmBtn variant="outline" size="sm" class="mt-2" (click)="otraVez()">Otra vez</button></div>
                } @else {
                  <ul class="grid gap-1">@for (o of ofrece(); track o.camino) { <li><button type="button" class="hover:bg-muted focus-visible:ring-ring/50 flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-left text-sm outline-none focus-visible:ring-3" (click)="elige(o.pasos)"><span class="min-w-0 flex-1"><span class="block truncate">{{ o.opcion.label || 'Sin nombre' }}</span>@if (busca()) { <span class="text-muted-foreground block truncate text-xs">{{ o.camino }}</span> }</span>@if (o.opcion.children.length) { <ng-icon name="lucideChevronRight" class="text-muted-foreground" /> }</button></li> } @empty { <li class="text-muted-foreground p-3 text-sm">Nada con ese nombre</li> }</ul>
                }
              </div>
            </div>
          </section>
        </div>
      </div>
    } @else {
      <app-vacio class="m-auto" icono="lucideTags" titulo="Esta tipificación ya no existe" texto="Puede que alguien la haya eliminado."><a hlmBtn variant="outline" routerLink="/repositorios/tipificaciones">Ver las tipificaciones</a></app-vacio>
    }
  `,
})
export class TipificacionPagina {
  readonly id = input.required<string>();
  private readonly store = inject(TipificacionesStore);
  private readonly repoGrupos = inject(GroupsStore);
  private readonly tipos = inject(TiposDeRepositorio);
  private readonly mundo = inject(Mundo);
  private readonly historial = inject(Historial);
  private readonly router = inject(Router);
  protected readonly cuantos = cuantos;
  protected readonly pct = pct;
  protected readonly guardada = computed(() => this.store.items().find((t) => t.id === Number(this.id())));
  protected readonly grupos = computed(() => this.repoGrupos.groups().map((g) => ({ valor: g.id, texto: g.name.split(',')[0] })));
  private readonly original = computed<Borrador>(() => {
    const t = this.guardada();
    return { name: t?.name ?? '', description: t?.description ?? '', options: t?.options ?? [], grupos: this.repoGrupos.groups().filter((g) => { const w = resolveGroup(g).wrapUp; return w.classify && w.typificationId === t?.id; }).map((g) => g.id) };
  });
  protected readonly b = signal<Borrador>({ name: '', description: '', options: [], grupos: [] });
  readonly cambiado = computed(() => !!this.guardada() && JSON.stringify(this.b()) !== JSON.stringify(this.original()));
  readonly valida = computed(() => this.b().name.trim().length > 1 && this.todas().every((o) => o.label.trim()));
  constructor() {
    effect(() => {
      this.id();
      untracked(() => this.descarta());
    });
  }
  protected descarta(): void {
    const o = this.original();
    this.b.set(o);
    this.ruta.set(o.options[0] ? [o.options[0].id, ...(o.options[0].children[0] ? [o.options[0].children[0].id] : [])] : []);
    this.otraVez();
  }
  protected pon(x: Partial<Borrador>): void {
    this.b.update((b) => ({ ...b, ...x }));
  }

  // ─── El árbol, en columnas ───
  protected readonly ruta = signal<readonly string[]>([]);
  private readonly todas = computed(() => { const s: Opcion[] = []; const baja = (xs: readonly Opcion[]) => xs.forEach((x) => { s.push(x); baja(x.children); }); baja(this.b().options); return s; });
  protected readonly columnas = computed<readonly ({ de: Opcion | null; opciones: readonly Opcion[] } | null)[]>(() => {
    const uno = this.b().options.find((o) => o.id === this.ruta()[0]);
    const dos = uno?.children.find((o) => o.id === this.ruta()[1]);
    return [{ de: null, opciones: this.b().options }, uno ? { de: uno, opciones: uno.children } : null, dos ? { de: dos, opciones: dos.children } : null];
  });
  protected entra(n: number, id: string): void {
    if (n < 2 && this.ruta()[n] !== id) this.ruta.update((r) => [...r.slice(0, n), id]);
  }
  /** Rehace las hijas de una opción (o el primer nivel si no hay madre). */
  private hijas(de: Opcion | null, f: (xs: readonly Opcion[]) => readonly Opcion[]): void {
    const va = (xs: readonly Opcion[]): Opcion[] => xs.map((x) => (x.id === de?.id ? { ...x, children: [...f(x.children)] } : { ...x, children: va(x.children) }));
    this.pon({ options: de ? va(this.b().options) : f(this.b().options) });
  }
  protected nombra(id: string, label: string): void {
    const va = (xs: readonly Opcion[]): Opcion[] => xs.map((x) => (x.id === id ? { ...x, label } : { ...x, children: va(x.children) }));
    this.pon({ options: va(this.b().options) });
  }
  protected quita(o: Opcion): void {
    const va = (xs: readonly Opcion[]): Opcion[] => xs.filter((x) => x.id !== o.id).map((x) => ({ ...x, children: va(x.children) }));
    this.pon({ options: va(this.b().options) });
    this.ruta.update((r) => (r.includes(o.id) ? r.slice(0, r.indexOf(o.id)) : r));
  }
  private n = 0;
  private crea = (label: string): Opcion => ({ id: `n${Date.now().toString(36)}${++this.n}`, label, children: [] });
  protected anade(de: Opcion | null, campo: HTMLInputElement): void {
    const t = campo.value.trim();
    campo.value = '';
    if (t) this.hijas(de, (xs) => [...xs, this.crea(t)]);
  }
  /** Pegar una lista de golpe: cada línea, una opción. */
  protected pega(e: ClipboardEvent, de: Opcion | null): void {
    const lineas = (e.clipboardData?.getData('text') ?? '').split(/\r?\n/).map((x) => x.trim()).filter(Boolean);
    if (lineas.length < 2) return;
    e.preventDefault();
    this.hijas(de, (xs) => [...xs, ...lineas.map(this.crea)]);
  }
  protected suelta(e: CdkDragDrop<unknown>, de: Opcion | null): void {
    this.coloca(de, e.previousIndex, e.currentIndex);
  }
  protected mueve(de: Opcion | null, i: number, a: number): void {
    const xs = de ? de.children : this.b().options;
    if (a < 0 || a >= xs.length) return;
    const id = xs[i].id;
    this.coloca(de, i, a);
    setTimeout(() => document.querySelector<HTMLElement>(`[data-asa="${id}"]`)?.focus());
  }
  private coloca(de: Opcion | null, i: number, a: number): void {
    this.hijas(de, (xs) => { const ys = [...xs]; moveItemInArray(ys, i, a); return ys; });
  }

  // ─── Cuánto se usa cada opción ───
  private readonly cerradas = computed(() => {
    const ids = new Set(this.original().grupos);
    return this.mundo.conversaciones().filter((c) => !c.perdida && ids.has(c.colaId)).length;
  });
  protected readonly total = this.cerradas;
  /** Reparto de ejemplo: cada hoja tiene siempre el mismo peso, y unas pocas no las elige nadie. */
  private readonly cuenta = computed(() => {
    const m = new Map<string, number>();
    const xs = hojas(this.original().options);
    // Una opción recién creada lleva la n de su id: aún no la ha podido elegir nadie.
    const pesos = xs.map(({ hoja }) => { if (hoja.id.startsWith('n')) return -1; const h = hash(`uso ${this.id()} ${hoja.label}`) % 100; return h < 12 ? 0 : h * h; });
    const suma = pesos.reduce((a, x) => a + Math.max(0, x), 0) || 1;
    xs.forEach(({ camino }, i) => { if (pesos[i] < 0) return; const n = Math.round((this.cerradas() * pesos[i]) / suma); for (const p of camino) m.set(p.id, (m.get(p.id) ?? 0) + n); });
    return m;
  });
  protected usos = (o: Opcion): number => this.cuenta().get(o.id) ?? 0;
  protected nueva = (o: Opcion): boolean => !this.cuenta().has(o.id) || !this.cerradas();
  protected parte = (o: Opcion): number => (this.usos(o) / Math.max(1, this.cerradas())) * 100;
  protected readonly consejo = computed(() => {
    const todas = hojas(this.b().options);
    const nadie = todas.filter(({ hoja }) => this.cuenta().get(hoja.id) === 0 && this.cerradas()).map(({ hoja }) => `«${hoja.label}»`);
    if (!nadie.length) return `${cuantos(todas.length, 'opción', 'opciones')} en total.`;
    return `${num(todas.length)} opciones en total. ${nadie.length > 4 ? `${nadie.length} no las ha elegido nadie esta semana` : `Nadie ha elegido ${lista(nadie)} esta semana`}`;
  });

  // ─── Probarla ───
  protected readonly busca = signal('');
  protected readonly elegida = signal<readonly Opcion[]>([]);
  protected readonly toques = signal(0);
  protected otraVez(): void {
    this.elegida.set([]);
    this.toques.set(0);
    this.busca.set('');
  }
  private readonly dentro = computed(() => this.elegida().reduce<readonly Opcion[]>((xs, p) => xs.find((x) => x.id === p.id)?.children ?? [], this.b().options));
  protected readonly hecha = computed(() => (this.elegida().length && !this.dentro().length ? this.elegida().map((x) => x.label).join(' › ') : ''));
  protected readonly ofrece = computed(() => {
    const q = plano(this.busca().trim());
    if (q) return hojas(this.b().options).filter(({ camino }) => plano(camino.map((c) => c.label).join(' ')).includes(q)).slice(0, 8).map(({ hoja, camino }) => ({ opcion: hoja, pasos: camino, camino: camino.map((c) => c.label).join(' › ') }));
    return this.dentro().map((o) => ({ opcion: o, pasos: [...this.elegida(), o], camino: o.id }));
  });
  protected elige(pasos: readonly Opcion[]): void {
    this.toques.update((n) => n + 1);
    this.elegida.set(pasos);
    this.busca.set('');
  }

  // ─── Guardar ───
  guarda(): void {
    const t = this.guardada();
    if (!t || !this.valida()) return;
    const [antes, b] = [this.original(), this.b()];
    const aplica = (x: Borrador) => {
      this.store.updateItem(t.id, { name: x.name.trim(), description: x.description.trim(), options: x.options as Opcion[] });
      for (const g of this.repoGrupos.groups()) {
        const w = resolveGroup(g).wrapUp;
        const [tenia, toca] = [w.classify && w.typificationId === t.id, x.grupos.includes(g.id)];
        if (tenia !== toca) this.repoGrupos.updateGroup(g.id, { wrapUp: { ...w, classify: toca, typificationId: toca ? t.id : null } });
      }
      this.b.set(this.original());
    };
    aplica(b);
    this.historial.registra('Repositorios', `Cambió la tipificación ${b.name.trim()}`, () => aplica(antes));
  }
  protected async elimina(): Promise<void> {
    if (await this.tipos.elimina('tipificaciones', Number(this.id()))) void this.router.navigate(['/repositorios/tipificaciones']);
  }
}
