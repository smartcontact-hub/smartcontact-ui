import { CdkDrag, type CdkDragDrop, CdkDragHandle, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { Component, computed, effect, inject, input, signal, untracked } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmSwitchImports } from '@spartan-ng/helm/switch';
import { TemplatesStore } from '@features/admin/templates/state/templates.store';

import { Cabeza } from '@app/comun/cabeza';
import { BarraGuardar } from '@app/comun/guardar';
import { Selector, Texto, Vacio } from '@app/comun/piezas';
import { alternar } from '@app/core/almacen';
import { type Buzon, type CampoDeRegla, CAMPOS, type Correo, Correos, palabras, quienLoCoge, type Regla } from '@app/core/correo';
import { cuantos, diaRelativo, hora, num } from '@app/core/formato';
import { Historial } from '@app/core/historial';
import { Mundo } from '@app/core/mundo';

import { ConectarCorreo } from './conectar';
import { TiposDeRepositorio } from './tipos';

interface Borrador {
  readonly reglas: readonly Regla[];
  readonly resto: string;
}

/** Una cuenta de correo: sus triggers en orden y, al lado, adónde iría con ellos cada correo de esta semana. */
@Component({
  selector: 'app-cuenta-de-correo',
  imports: [CdkDropList, CdkDrag, CdkDragHandle, RouterLink, NgIcon, HlmButton, HlmInputImports, HlmSwitchImports, Cabeza, BarraGuardar, Selector, Texto, Vacio, ConectarCorreo],
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  template: `
    @if (cuenta(); as c) {
      <div class="entra mx-auto w-full max-w-6xl px-4 pt-2 pb-10 md:px-6">
        <app-cabeza [nombre]="c.name" fijo volver="/repositorios/email" volverA="Email" (elimina)="elimina()">
          <span estado class="bg-success mt-1.5 size-2 shrink-0 self-start rounded-full"></span><span estado>Conectada{{ con() }}. Han llegado {{ cuantos(correos().length, 'correo', 'correos') }} esta semana</span>
          <button hlmBtn variant="outline" class="max-sm:size-8 max-sm:px-0" (click)="conexion.set(true)"><ng-icon name="lucideSettings" /><span class="max-sm:sr-only">Datos de correo</span></button>
        </app-cabeza>

        <div class="mt-8 grid items-start gap-x-12 gap-y-10 lg:grid-cols-[minmax(0,1fr)_22rem]">
          <section aria-labelledby="t-trig">
            <h2 id="t-trig" class="text-base font-medium">Triggers</h2>
            <p class="text-muted-foreground mt-1 text-sm">Se miran de arriba abajo y se aplica el primero que se cumple</p>
            <ol class="mt-4 grid gap-2" cdkDropList cdkDropListLockAxis="y" (cdkDropListDropped)="suelta($event)">
              @for (r of b().reglas; track r.id; let i = $index) {
                <li cdkDrag class="arrastre bg-background rounded-xl border transition-[border-color,box-shadow] duration-150" [class]="viendo() === r.id ? 'border-primary/60 ring-primary/15 ring-3' : ''">
                  <div class="relative flex items-center gap-2 p-2 pe-4">
                    <button cdkDragHandle type="button" class="text-muted-foreground hover:bg-muted focus-visible:ring-ring/50 relative z-10 grid h-10 w-7 shrink-0 cursor-grab touch-none place-items-center rounded-md outline-none focus-visible:ring-3 active:cursor-grabbing" [attr.data-asa]="r.id" [attr.aria-label]="'Mover el trigger ' + (i + 1) + '. Arrástralo o usa las flechas'" (keydown.arrowUp)="$event.preventDefault(); mueve(i, i - 1)" (keydown.arrowDown)="$event.preventDefault(); mueve(i, i + 1)"><ng-icon name="lucideGripVertical" /></button>
                    <button type="button" class="focus-visible:after:ring-ring/50 min-w-0 flex-1 py-1.5 text-left text-sm outline-none after:absolute after:inset-0 after:rounded-xl focus-visible:after:ring-3" [attr.aria-expanded]="viendo() === r.id" (click)="viendo.set(viendo() === r.id ? null : r.id)">
                      <span class="text-muted-foreground">Si {{ campo(r) }} dice </span><span class="font-medium">{{ escrito(r) }}</span>
                      <span class="mt-0.5 flex flex-wrap items-center gap-x-1.5"><ng-icon name="lucideArrowRight" class="text-muted-foreground text-sm" /><span class="text-muted-foreground">va a</span> <span class="font-medium">{{ corto(r.target) }}</span>@if (r.templateId) { <span class="text-muted-foreground">y se contesta con «{{ correo.plantilla(r.templateId) }}»</span> }@if (r.copyTo) { <span class="text-muted-foreground">con copia a {{ r.copyTo }}</span> }</span>
                    </button>
                    <span class="w-14 shrink-0 text-right text-sm tabular-nums" [class.text-muted-foreground]="!caen().get(r.id)">{{ num(caen().get(r.id) ?? 0) }}<span class="sr-only"> correos esta semana</span></span>
                  </div>
                  @if (viendo() === r.id) {
                    <div class="grid gap-4 border-t p-4">
                      <div class="flex flex-wrap items-center gap-2 text-sm">
                        Si <app-select class="w-40" etiqueta="Campo" [opciones]="campos" [valor]="$any(r.field)" (valorChange)="pon(r.id, { field: $any($event) })" /> dice
                        <input hlmInput class="min-w-44 flex-1" [appTexto]="r.value" (appTextoChange)="pon(r.id, { value: $event })" placeholder="factura, recibo" aria-label="Palabras" autocomplete="off" [attr.data-palabras]="r.id" />
                      </div>
                      <p class="text-muted-foreground -mt-2 text-sm">Separa con comas si vale cualquiera de varias</p>
                      <div class="flex flex-wrap items-center gap-2 text-sm">va a <app-select class="w-56" etiqueta="Grupo" [opciones]="grupos(r.target)" [valor]="r.target" (valorChange)="pon(r.id, { target: $event ?? '' })" /></div>
                      <div class="divide-y border-t">
                        <label class="flex min-h-12 items-center gap-3 text-sm"><hlm-switch [checked]="r.templateId !== null" (checkedChange)="contesta(r, $event)" /><span class="flex-1">Contestar al momento</span>@if (r.templateId !== null) { <app-select class="w-56" etiqueta="Plantilla" [opciones]="plantillas()" [valor]="r.templateId" (valorChange)="pon(r.id, { templateId: $event })" /> }</label>
                        <label class="flex min-h-12 items-center gap-3 text-sm"><hlm-switch [checked]="copia().includes(r.id)" (checkedChange)="copiar(r)" /><span class="flex-1">Enviar copia</span>@if (copia().includes(r.id)) { <input hlmInput type="email" class="w-56" [appTexto]="r.copyTo" (appTextoChange)="pon(r.id, { copyTo: $event })" placeholder="ana@example.com" aria-label="Destinatario de la copia" /> }</label>
                      </div>
                      <button hlmBtn variant="ghost" size="sm" class="text-destructive w-fit -ms-2" (click)="quita(r.id)"><ng-icon name="lucideTrash2" />Eliminar trigger</button>
                    </div>
                  }
                </li>
              }
            </ol>
            <div class="mt-2 flex flex-wrap items-center gap-2 rounded-xl border border-dashed p-2 pe-4">
              <ng-icon name="lucideLock" class="text-muted-foreground mx-1.5 text-sm" aria-hidden="true" />
              <span class="text-sm">Los demás van a</span>
              <app-select class="w-52" etiqueta="Grupo para los demás" [opciones]="grupos(b().resto)" [valor]="b().resto" (valorChange)="ponResto($event)" />
              <button type="button" class="hover:bg-muted focus-visible:ring-ring/50 ms-auto min-h-8 rounded-md px-2 text-sm tabular-nums outline-none focus-visible:ring-3" [attr.aria-pressed]="viendo() === 0" (click)="viendo.set(viendo() === 0 ? null : 0)">{{ num(caen().get(0) ?? 0) }}<span class="sr-only"> correos esta semana. Verlos</span></button>
            </div>
            <button hlmBtn variant="outline" class="mt-3" (click)="anade('subject', '')"><ng-icon name="lucidePlus" />Nuevo trigger</button>
          </section>

          <section aria-labelledby="t-lleg" class="lg:sticky lg:top-4">
            <div class="flex items-baseline justify-between gap-3"><h2 id="t-lleg" class="text-base font-medium">{{ viendo() === null ? 'Adónde van' : viendo() ? 'Lo que coge este' : 'Los que no coge ninguno' }}</h2>@if (viendo() !== null) { <button hlmBtn variant="link" size="sm" class="h-auto p-0" (click)="viendo.set(null)">Ver todos</button> }</div>
            <p class="text-muted-foreground mt-1 text-sm">{{ cambian() ? 'Con estos cambios, ' + cuantos(cambian(), 'correo habría', 'correos habrían') + ' ido a otro grupo' : 'Los correos de esta semana con estos triggers' }}</p>
            <ul class="mt-3 divide-y border-y">
              @for (x of muestra(); track x.c.id) {
                <li class="group/c relative py-2.5">
                  <div class="flex items-baseline gap-2 text-sm"><button type="button" class="focus-visible:after:ring-ring/50 min-w-0 flex-1 truncate text-left font-medium outline-none after:absolute after:inset-0 after:rounded-md focus-visible:after:ring-3" [attr.aria-expanded]="leyendo() === x.c.id" (click)="leyendo.set(leyendo() === x.c.id ? '' : x.c.id)">{{ x.c.asunto }}</button><span class="text-muted-foreground shrink-0 text-xs tabular-nums">{{ cuando(x.c) }}</span></div>
                  @if (leyendo() === x.c.id) { <p class="text-muted-foreground mt-1 text-sm">{{ x.c.de }}: {{ x.c.texto }}</p> }
                  <div class="mt-1 flex items-center gap-1.5 text-sm"><ng-icon name="lucideArrowRight" class="text-muted-foreground text-xs" aria-hidden="true" />@if (x.antes !== x.ahora) { <s class="text-muted-foreground">{{ corto(x.antes) }}</s><span class="text-primary font-medium">{{ corto(x.ahora) }}</span> } @else { <span class="text-muted-foreground">{{ corto(x.ahora) }}</span> }
                  @if (leyendo() === x.c.id) { <button hlmBtn variant="outline" size="sm" class="relative z-10 ms-auto" (click)="comoEste(x.c)">Trigger para correos así</button> }</div>
                </li>
              } @empty { <li class="text-muted-foreground py-8 text-center text-sm">{{ correos().length ? 'Ninguno esta semana' : 'Todavía no ha llegado ninguno' }}</li> }
            </ul>
            @if (quedan() > 0) { <button hlmBtn variant="ghost" size="sm" class="mt-2 w-full" (click)="tope.set(tope() + 12)">Ver {{ quedan() < 12 ? quedan() : 12 }} más</button> }
          </section>
        </div>
      </div>
      <app-guardar [cambiado]="cambiado()" [valido]="valido()" [texto]="alGuardar()" (guarda)="guarda()" (descarta)="descarta()" />
      <app-conectar-correo [(abierto)]="conexion" [cuenta]="c" />
    } @else {
      <app-vacio class="m-auto" icono="lucideMail" titulo="Esta cuenta ya no existe" texto="Puede que alguien la haya eliminado."><a hlmBtn variant="outline" routerLink="/repositorios/email">Ver las cuentas</a></app-vacio>
    }
  `,
})
export class CuentaDeCorreo {
  readonly id = input.required<string>();
  protected readonly correo = inject(Correos);
  private readonly tipos = inject(TiposDeRepositorio);
  private readonly repoPlantillas = inject(TemplatesStore);
  private readonly mundo = inject(Mundo);
  private readonly historial = inject(Historial);
  private readonly router = inject(Router);
  protected readonly num = num;
  protected readonly cuantos = cuantos;
  protected readonly campos = CAMPOS;
  protected readonly conexion = signal(false);
  protected readonly cuenta = computed(() => this.correo.buzones.items().find((b) => b.id === Number(this.id())) as Buzon | undefined);
  protected readonly con = computed(() => ({ google: ' con Google', microsoft: ' con Microsoft', otro: '' })[this.cuenta()?.proveedor ?? 'otro']);
  protected readonly plantillas = computed(() => this.repoPlantillas.templates().filter((t) => t.type === 'email').map((t) => ({ valor: t.id, texto: t.title })));
  protected corto = (n: string) => n.split(',')[0];
  protected campo = (r: Regla) => CAMPOS.find((c) => c.valor === r.field)?.texto ?? 'el asunto';
  protected escrito = (r: Regla) => palabras(r.value).map((p) => `«${p}»`).join(' o ') || '…';
  protected cuando = (c: Correo) => (c.dia === this.mundo.hoy() ? hora(c.segundo) : diaRelativo(c.dia, this.mundo.hoy()));
  /** Solo los grupos que atienden correo, y el que ya estaba puesto. */
  protected grupos = (puesto: string) => this.mundo.colas().filter((g) => g.channels.includes('email') || g.name === puesto).map((g) => ({ valor: g.name, texto: this.corto(g.name) }));

  private readonly original = computed<Borrador>(() => {
    const c = this.cuenta();
    const reglas = this.correo.reglas.items();
    return { reglas: (c?.triggerIds ?? []).flatMap((id) => reglas.find((r) => r.id === id) ?? []), resto: c?.defaultTarget ?? '' };
  });
  protected readonly b = signal<Borrador>({ reglas: [], resto: '' });
  /** El trigger abierto; 0 son los que no coge ninguno. */
  protected readonly viendo = signal<number | null>(null);
  protected readonly leyendo = signal('');
  protected readonly tope = signal(8);
  /** Con «Enviar copia» encendido aunque aún no haya dirección. */
  protected readonly copia = signal<readonly number[]>([]);
  readonly cambiado = computed(() => JSON.stringify(this.b()) !== JSON.stringify(this.original()));
  protected readonly valido = computed(() => this.b().reglas.every((r) => palabras(r.value).length && r.target) && !!this.b().resto);

  constructor() {
    effect(() => {
      this.id();
      untracked(() => this.descarta());
    });
    effect(() => {
      this.viendo();
      untracked(() => this.tope.set(8));
    });
  }
  protected descarta(): void {
    this.b.set(this.original());
    this.viendo.set(null);
    this.copia.set(this.original().reglas.filter((r) => r.copyTo).map((r) => r.id));
  }

  protected readonly correos = computed(() => this.correo.de(Number(this.id())));
  private readonly repartidos = computed(() => {
    const [b, o] = [this.b(), this.original()];
    return this.correos().map((c) => {
      const r = quienLoCoge(c, b.reglas);
      return { c, regla: r?.id ?? 0, ahora: r?.target ?? b.resto, antes: quienLoCoge(c, o.reglas)?.target ?? o.resto };
    });
  });
  protected readonly caen = computed(() => {
    const m = new Map<number, number>();
    for (const x of this.repartidos()) m.set(x.regla, (m.get(x.regla) ?? 0) + 1);
    return m;
  });
  protected readonly cambian = computed(() => this.repartidos().filter((x) => x.antes !== x.ahora).length);
  /** Primero los que cambian de sitio, que es lo que hay que mirar. */
  private readonly visibles = computed(() => {
    const v = this.viendo();
    const xs = v === null ? this.repartidos() : this.repartidos().filter((x) => x.regla === v);
    return this.cambian() ? [...xs.filter((x) => x.antes !== x.ahora), ...xs.filter((x) => x.antes === x.ahora)] : xs;
  });
  protected readonly muestra = computed(() => this.visibles().slice(0, this.tope()));
  protected readonly quedan = computed(() => this.visibles().length - this.muestra().length);

  // ─── Cambiar los triggers ───
  protected pon(id: number, x: Partial<Regla>): void {
    this.b.update((b) => ({ ...b, reglas: b.reglas.map((r) => (r.id === id ? { ...r, ...x } : r)) }));
  }
  protected ponResto(g: string | null): void {
    if (g) this.b.update((b) => ({ ...b, resto: g }));
  }
  protected contesta(r: Regla, si: boolean): void {
    this.pon(r.id, { templateId: si ? (this.plantillas()[0]?.valor ?? null) : null });
  }
  protected copiar(r: Regla): void {
    if (this.copia().includes(r.id)) this.pon(r.id, { copyTo: '' });
    this.copia.update((xs) => alternar(xs, r.id));
  }
  protected quita(id: number): void {
    this.viendo.set(null);
    this.b.update((b) => ({ ...b, reglas: b.reglas.filter((r) => r.id !== id) }));
  }
  protected suelta(e: CdkDragDrop<unknown>): void {
    this.coloca(e.previousIndex, e.currentIndex);
  }
  protected mueve(de: number, a: number): void {
    const id = this.b().reglas[de]?.id;
    if (a < 0 || a >= this.b().reglas.length) return;
    this.coloca(de, a);
    setTimeout(() => document.querySelector<HTMLElement>(`[data-asa="${id}"]`)?.focus());
  }
  private coloca(de: number, a: number): void {
    this.b.update((b) => {
      const reglas = [...b.reglas];
      moveItemInArray(reglas, de, a);
      return { ...b, reglas };
    });
  }
  protected anade(field: CampoDeRegla, value: string, target = this.b().resto): void {
    const ahora = new Date(this.mundo.sim.ahora().ms).toISOString().slice(0, 19);
    // Con número negativo hasta que se guarda: el definitivo lo pone el repositorio.
    const id = Math.min(0, ...this.b().reglas.map((r) => r.id)) - 1;
    const r: Regla = { id, name: '', description: '', label: '', createdAt: ahora, modifiedAt: ahora, field, operator: 'contains', value, action: 'transfer', target, templateId: null, copyTo: '' };
    this.b.update((b) => ({ ...b, reglas: value ? [r, ...b.reglas] : [...b.reglas, r] }));
    this.viendo.set(id);
    setTimeout(() => document.querySelector<HTMLInputElement>(`[data-palabras="${id}"]`)?.focus());
  }
  /** Parte de la palabra más larga del asunto, que suele ser la que lo distingue. */
  protected comoEste(c: Correo): void {
    const palabra = c.asunto.toLowerCase().split(/[^\p{L}\d]+/u).sort((a, b) => b.length - a.length)[0] ?? '';
    this.leyendo.set('');
    this.anade('subject', palabra);
  }

  // ─── Guardar ───
  protected readonly alGuardar = computed(() => (this.valido() ? (this.cambian() ? `${cuantos(this.cambian(), 'correo', 'correos')} de esta semana ${this.cambian() === 1 ? 'habría ido' : 'habrían ido'} a otro grupo` : 'Cambios sin guardar') : 'A un trigger le falta qué buscar'));
  protected guarda(): void {
    const c = this.cuenta();
    if (!c || !this.valido()) return;
    const [antes, b] = [this.original(), this.b()];
    const ids = b.reglas.map((r) => {
      const { id, ...datos } = { ...r, name: r.name || palabras(r.value)[0], action: r.templateId ? ('self_reply' as const) : r.copyTo ? ('send_copy' as const) : ('transfer' as const) };
      if (id < 0) return this.correo.reglas.addItem(datos).id;
      this.correo.reglas.updateItem(id, datos);
      return id;
    });
    this.correo.buzones.updateItem(c.id, { triggerIds: ids, defaultTarget: b.resto });
    this.descarta();
    this.historial.registra('Repositorios', `Cambió los triggers de ${c.name}`, () => {
      for (const r of antes.reglas) this.correo.reglas.updateItem(r.id, r);
      this.correo.buzones.updateItem(c.id, { triggerIds: antes.reglas.map((r) => r.id), defaultTarget: antes.resto });
      this.descarta();
    });
  }
  protected async elimina(): Promise<void> {
    if (await this.tipos.elimina('email', Number(this.id()))) void this.router.navigate(['/repositorios/email']);
  }
}
