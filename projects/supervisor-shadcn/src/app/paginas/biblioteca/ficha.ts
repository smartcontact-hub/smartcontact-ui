import { Component, computed, effect, inject, input, model, output, signal, untracked } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmCheckboxImports } from '@spartan-ng/helm/checkbox';
import { HlmFieldImports } from '@spartan-ng/helm/field';
import { HlmInputImports } from '@spartan-ng/helm/input';
import { HlmSheetImports } from '@spartan-ng/helm/sheet';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import type { EmailTrigger } from '@features/admin/repositories/state/emails.store';
import type { Festivo } from '@features/admin/repositories/state/horarios.core.mjs';
import type { TipificacionOpcion } from '@features/admin/repositories/state/tipificaciones.core.mjs';

import { Selector, Texto } from '@app/comun/piezas';
import { alternar } from '@app/core/almacen';
import { lista, plano } from '@app/core/formato';

import { COLORES, type Dato, type TipoDeFicha, TiposDeBiblioteca } from './tipos';

interface Contacto { id: number; name: string; phone: string; surname?: string; company?: string }
type Borrador = Record<string, unknown>;
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

/** La ficha de cualquier cosa de la Biblioteca. Los campos los dice su tipo. */
@Component({
  selector: 'app-ficha-biblioteca',
  imports: [NgIcon, HlmButton, HlmCheckboxImports, HlmFieldImports, HlmInputImports, HlmSheetImports, HlmTextareaImports, Selector, Texto],
  template: `
    <hlm-sheet side="right" [state]="abierta() ? 'open' : 'closed'" (stateChanged)="abierta.set($event === 'open')">
      <hlm-sheet-content *hlmSheetPortal="let ctx" class="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg">
        <hlm-sheet-header class="border-b"><h2 hlmSheetTitle class="pe-8">{{ titulo() }}</h2><p hlmSheetDescription [class.sr-only]="!usos()">{{ usos() || tipo().texto }}</p></hlm-sheet-header>
        <form class="relative grid flex-1 content-start gap-6 overflow-y-auto p-4" (submit)="$event.preventDefault()">
          @for (c of tipo().campos; track c.clave) {
            <div hlmField>
              <label hlmFieldLabel [for]="'f-' + c.clave">{{ c.nombre }}</label>
              @switch (c.clase) {
                @case ('texto') { <input hlmInput [id]="'f-' + c.clave" [appTexto]="txt(c.clave)" (appTextoChange)="pon(c.clave, $event)" [placeholder]="c.ejemplo ?? ''" autocomplete="off" /> }
                @case ('largo') { <textarea hlmTextarea rows="4" [id]="'f-' + c.clave" [appTexto]="txt(c.clave)" (appTextoChange)="pon(c.clave, $event)"></textarea> }
                @case ('opcion') { <app-select [id]="'f-' + c.clave" [opciones]="c.opciones?.() ?? []" [valor]="txt(c.clave)" (valorChange)="pon(c.clave, $event)" /> }
                @case ('color') {
                  <div class="flex flex-wrap gap-2" role="radiogroup" [attr.aria-label]="c.nombre">@for (k of colores; track k.id) { <button type="button" role="radio" class="focus-visible:ring-ring/50 grid size-8 place-items-center rounded-full outline-none focus-visible:ring-3" [class]="k.clase" [attr.aria-checked]="txt(c.clave) === k.id" [attr.aria-label]="k.nombre" (click)="pon(c.clave, k.id)">@if (txt(c.clave) === k.id) { <ng-icon name="lucideCheck" class="text-white" /> }</button> }</div>
                }
                @case ('mensaje') {
                  <textarea #m hlmTextarea rows="5" [id]="'f-' + c.clave" [appTexto]="txt(c.clave)" (appTextoChange)="pon(c.clave, $event)"></textarea>
                  <div class="flex flex-wrap items-center gap-1.5"><span class="text-muted-foreground me-1 text-sm">Poner</span>@for (v of variables(); track v.id) { <button hlmBtn type="button" variant="outline" size="sm" class="h-7" (click)="inserta(m, c.clave, v.key)">{{ v.name }}</button> }</div>
                  @if (txt(c.clave).trim()) { <div class="bg-muted/60 mt-3 rounded-lg p-4"><div class="text-muted-foreground mb-2 text-xs">Así lo lee el cliente</div><p class="bg-background w-fit max-w-full rounded-2xl rounded-bl-md border px-3 py-2 text-sm whitespace-pre-line">{{ leido() }}</p></div> }
                }
                @case ('arbol') {
                  <ul class="grid gap-1">
                    @for (n of ramas(); track n.id) {
                      <li class="flex items-center gap-1" [style.padding-left.rem]="n.nivel * 1.5">
                        @if (n.nivel) { <span class="border-border -ms-3 h-4 w-3 -translate-y-1.5 rounded-bl-md border-b border-l" aria-hidden="true"></span> }
                        <input hlmInput class="h-8 flex-1" [appTexto]="n.label" (appTextoChange)="cambiaRama(n.id, $event)" [attr.data-rama]="n.id" [attr.aria-label]="'Opción de nivel ' + (n.nivel + 1)" />
                        <button hlmBtn type="button" variant="ghost" size="icon-sm" [disabled]="n.nivel >= 2" (click)="anadeRama(n.id)" [attr.aria-label]="'Añadir una opción dentro de ' + n.label"><ng-icon name="lucidePlus" /></button>
                        <button hlmBtn type="button" variant="ghost" size="icon-sm" (click)="quitaRama(n.id)" [attr.aria-label]="'Quitar ' + n.label"><ng-icon name="lucideX" /></button>
                      </li>
                    }
                  </ul>
                  <button hlmBtn type="button" variant="outline" size="sm" class="w-fit" (click)="anadeRama(null)"><ng-icon name="lucidePlus" />Añadir opción</button>
                }
                @case ('dias') {
                  @for (mes of meses(); track mes.nombre) {
                    <div><div class="text-muted-foreground mt-1 text-xs first-letter:uppercase">{{ mes.nombre }}</div><ul>@for (d of mes.dias; track d.id) { <li class="flex min-h-9 items-center gap-3 text-sm"><span class="w-5 text-right font-medium tabular-nums">{{ +d.date.slice(8) }}</span><span class="min-w-0 flex-1 truncate">{{ d.name }}</span>@if (!d.yearly) { <span class="text-muted-foreground text-xs">Solo {{ d.date.slice(0, 4) }}</span> }<button hlmBtn type="button" variant="ghost" size="icon-sm" (click)="quitaDia(d.id)" [attr.aria-label]="'Quitar ' + d.name"><ng-icon name="lucideX" /></button></li> }</ul></div>
                  }
                  <div class="bg-muted/60 grid gap-2 rounded-lg p-3"><div class="flex flex-wrap gap-2"><input hlmInput class="bg-background min-w-36 flex-1" [(appTexto)]="dNombre" placeholder="Nombre" aria-label="Nombre del festivo" /><input hlmInput type="date" class="bg-background w-40" [(appTexto)]="dFecha" aria-label="Fecha del festivo" /></div><div class="flex items-center justify-between gap-3"><label class="flex items-center gap-2 text-sm"><hlm-checkbox [checked]="dCada()" (checkedChange)="dCada.set($event === true)" />Cada año</label><button hlmBtn type="button" variant="outline" size="sm" [disabled]="!dNombre().trim() || !dFecha()" (click)="anadeDia()">Añadir</button></div></div>
                }
                @case ('contactos') {
                  <input hlmInput [id]="'f-' + c.clave" [(appTexto)]="busca" placeholder="Buscar por nombre, empresa o teléfono" autocomplete="off" />
                  <ul class="divide-y">@for (x of contactos().visibles; track x.id) { <li class="flex min-h-12 items-center gap-3 py-1.5 text-sm"><div class="min-w-0 flex-1"><div class="truncate font-medium">{{ x.name }} {{ x.surname }}</div>@if (x.company) { <div class="text-muted-foreground truncate">{{ x.company }}</div> }</div><span class="tabular-nums">{{ x.phone }}</span><button hlmBtn type="button" variant="ghost" size="icon-sm" (click)="quitaContacto(x.id)" [attr.aria-label]="'Quitar a ' + x.name"><ng-icon name="lucideX" /></button></li> } @empty { <li class="text-muted-foreground py-3 text-sm">{{ busca() ? 'Nadie con ese nombre' : 'Todavía no hay contactos' }}</li> }</ul>
                  @if (contactos().mas) { <p class="text-muted-foreground text-sm">Y {{ contactos().mas }} más. Busca para llegar a ellos.</p> }
                  <div class="bg-muted/60 flex flex-wrap gap-2 rounded-lg p-3"><input hlmInput class="bg-background min-w-32 flex-1" [(appTexto)]="cNombre" placeholder="Nombre" aria-label="Nombre del contacto" /><input hlmInput class="bg-background w-36" inputmode="tel" [(appTexto)]="cTel" placeholder="Teléfono" aria-label="Teléfono del contacto" /><button hlmBtn type="button" variant="outline" [disabled]="!cNombre().trim() || cTel().trim().length < 3" (click)="anadeContacto()">Añadir</button></div>
                }
                @case ('correos') {
                  <ul class="divide-y rounded-lg border">@for (r of correos(); track r.id) { <li><label class="flex cursor-pointer items-start gap-3 p-3 text-sm"><hlm-checkbox class="mt-0.5" [checked]="r.puesta" (checkedChange)="tocaRegla(r.id)" [aria-label]="r.frase" /><span>{{ r.frase }}</span></label></li> }</ul>
                }
              }
              @if (c.ayuda) { <p hlmFieldDescription>{{ c.ayuda }}</p> }
            </div>
          }
        </form>
        <hlm-sheet-footer class="flex-row border-t">
          @if (dato()) { <button hlmBtn variant="ghost" class="text-destructive me-auto" (click)="elimina.emit()"><ng-icon name="lucideTrash2" />Eliminar</button> }
          <button hlmBtn variant="outline" class="ms-auto" (click)="abierta.set(false)">Cancelar</button>
          <button hlmBtn [disabled]="!valida()" (click)="guarda.emit(b())">{{ dato() ? 'Guardar' : 'Crear' }}</button>
        </hlm-sheet-footer>
      </hlm-sheet-content>
    </hlm-sheet>
  `,
})
export class FichaBiblioteca {
  readonly abierta = model(false);
  readonly tipo = input.required<TipoDeFicha>();
  readonly dato = input<Dato | null>(null);
  readonly guarda = output<Borrador>();
  readonly elimina = output<void>();
  private readonly tipos = inject(TiposDeBiblioteca);
  protected readonly colores = Object.entries(COLORES).map(([id, c]) => ({ id, ...c }));
  protected readonly variables = this.tipos.variables.items;
  protected readonly b = signal<Borrador>({});

  constructor() {
    effect(() => {
      if (!this.abierta()) return;
      untracked(() => {
        this.b.set({ ...(this.dato() ?? this.tipo().vacio) });
        this.busca.set('');
      });
    });
  }
  private readonly claveDelNombre = computed(() => this.tipo().campos[0].clave);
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

  protected readonly leido = computed(() => this.variables().reduce((t, v) => t.replaceAll(v.key, v.key === '{cliente}' ? 'Marta Mora' : v.key === '{agente}' ? 'Óscar' : v.key === '{ref}' ? '40218' : v.defaultValue || v.name.toLowerCase()), this.txt('body')));
  protected inserta(campo: HTMLTextAreaElement, clave: string, que: string): void {
    const [a, z] = [campo.selectionStart, campo.selectionEnd];
    const t = this.txt(clave);
    this.pon(clave, t.slice(0, a) + que + t.slice(z));
    setTimeout(() => { campo.focus(); campo.setSelectionRange(a + que.length, a + que.length); });
  }

  // ─── Opciones en árbol ───
  private readonly arbol = computed(() => (this.b()['options'] ?? []) as readonly TipificacionOpcion[]);
  protected readonly ramas = computed(() => {
    const salida: { id: string; label: string; nivel: number }[] = [];
    const baja = (xs: readonly TipificacionOpcion[], nivel: number) => { for (const x of xs) { salida.push({ id: x.id, label: x.label, nivel }); baja(x.children, nivel + 1); } };
    baja(this.arbol(), 0);
    return salida;
  });
  private mapa(f: (x: TipificacionOpcion) => TipificacionOpcion | null): void {
    const va = (xs: readonly TipificacionOpcion[]): TipificacionOpcion[] => xs.flatMap((x) => { const y = f(x); return y ? [{ ...y, children: va(y.children) }] : []; });
    this.pon('options', va(this.arbol()));
  }
  protected cambiaRama(id: string, label: string): void {
    this.mapa((x) => (x.id === id ? { ...x, label } : x));
  }
  protected quitaRama(id: string): void {
    this.mapa((x) => (x.id === id ? null : x));
  }
  protected anadeRama(dentro: string | null): void {
    const nueva: TipificacionOpcion = { id: `n${Date.now().toString(36)}`, label: '', children: [] };
    if (dentro) this.mapa((x) => (x.id === dentro ? { ...x, children: [...x.children, nueva] } : x));
    else this.pon('options', [...this.arbol(), nueva]);
    setTimeout(() => document.querySelector<HTMLInputElement>(`[data-rama="${nueva.id}"]`)?.focus());
  }

  // ─── Festivos ───
  protected readonly dNombre = signal('');
  protected readonly dFecha = signal('');
  protected readonly dCada = signal(true);
  private readonly dias = computed(() => (this.b()['days'] ?? []) as readonly Festivo[]);
  protected readonly meses = computed(() => MESES.map((nombre, i) => ({ nombre, dias: this.dias().filter((d) => Number(d.date.slice(5, 7)) === i + 1).sort((a, b) => a.date.slice(5).localeCompare(b.date.slice(5))) })).filter((m) => m.dias.length));
  protected anadeDia(): void {
    this.pon('days', [...this.dias(), { id: Math.max(0, ...this.dias().map((d) => d.id)) + 1, name: this.dNombre().trim(), date: this.dFecha(), yearly: this.dCada() }]);
    this.dNombre.set('');
    this.dFecha.set('');
  }
  protected quitaDia(id: number): void {
    this.pon('days', this.dias().filter((d) => d.id !== id));
  }

  // ─── Contactos ───
  protected readonly busca = signal('');
  protected readonly cNombre = signal('');
  protected readonly cTel = signal('');
  private readonly todos = computed(() => (this.b()['contacts'] ?? []) as readonly Contacto[]);
  protected readonly contactos = computed(() => {
    const q = plano(this.busca().trim());
    const xs = q ? this.todos().filter((c) => plano(`${c.name} ${c.surname ?? ''} ${c.company ?? ''} ${c.phone} ${c.phone.replace(/\s/g, '')}`).includes(q)) : this.todos();
    return { visibles: xs.slice(0, 20), mas: Math.max(0, xs.length - 20) };
  });
  protected anadeContacto(): void {
    this.pon('contacts', [{ id: Math.max(0, ...this.todos().map((c) => c.id)) + 1, name: this.cNombre().trim(), phone: this.cTel().trim() }, ...this.todos()]);
    this.cNombre.set('');
    this.cTel.set('');
  }
  protected quitaContacto(id: number): void {
    this.pon('contacts', this.todos().filter((c) => c.id !== id));
  }

  // ─── Reglas de un buzón ───
  protected readonly correos = computed(() => this.tipos.reglasDeCorreo.items().map((r) => ({ id: r.id, puesta: ((this.b()['triggerIds'] ?? []) as readonly number[]).includes(r.id), frase: this.frase(r) })));
  private frase(r: EmailTrigger): string {
    const campo = { subject: 'el asunto', body: 'el texto', from: 'quien escribe', to: 'el destino', date: 'la fecha', time: 'la hora' }[r.field];
    const hace = r.action === 'self_reply' ? 'se contesta al momento' : r.action === 'send_copy' ? `se manda copia a ${r.copyTo}` : r.action === 'queue' ? 'se queda a la espera' : `va a ${r.target}`;
    return `Si ${campo} ${r.operator === 'contains' ? 'dice' : 'es'} «${r.value}», ${hace}`;
  }
  protected tocaRegla(id: number): void {
    this.pon('triggerIds', alternar((this.b()['triggerIds'] ?? []) as readonly number[], id));
  }
}
