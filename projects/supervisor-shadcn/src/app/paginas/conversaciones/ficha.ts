import { Component, computed, effect, ElementRef, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmBubbleImports } from '@spartan-ng/helm/bubble';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmKbdImports } from '@spartan-ng/helm/kbd';
import { HlmMessageImports } from '@spartan-ng/helm/message';
import { HlmSpinnerImports } from '@spartan-ng/helm/spinner';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';
import { HlmTooltipImports } from '@spartan-ng/helm/tooltip';

import { CanalEtiqueta, Cara, Texto, Vacio } from '@app/comun/piezas';
import { Senales } from '@app/comun/senales';
import { diaRelativo, duracion, euros, hora, num, reloj } from '@app/core/formato';
import { Bandeja } from '@app/core/bandeja';
import { type Apunte, type Conversacion, Mundo, type Senal } from '@app/core/mundo';
import { PRECIO_ANALISIS, PRECIO_MINUTO, ReglasStore } from '@app/core/reglas';

import { lineasDe, momentoDeSenal } from './charla';
import { type Marca, Reproductor } from './reproductor';

@Component({
  selector: 'app-ficha-conversacion',
  imports: [NgIcon, RouterLink, HlmBubbleImports, HlmButton, HlmDropdownMenuImports, HlmKbdImports, HlmMessageImports, HlmSpinnerImports, HlmTextareaImports, HlmTooltipImports, CanalEtiqueta, Cara, Vacio, Senales, Texto, Reproductor],
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  template: `
    @let c = conversacion();
    <header class="bg-background/85 supports-backdrop-filter:bg-background/75 sticky top-0 z-30 flex h-14 shrink-0 items-center gap-1.5 border-b px-4 backdrop-blur-md md:h-13 md:px-6">
      <a hlmBtn variant="ghost" routerLink="/conversaciones" queryParamsHandling="preserve" class="-ms-2.5 gap-1 px-1.5 lg:hidden"><ng-icon name="lucideChevronLeft" class="text-lg" />Conversaciones</a>
      @if (puesto(); as p) {
        <div class="text-muted-foreground -ms-2 flex items-center text-sm tabular-nums max-lg:hidden">
          <button hlmBtn variant="ghost" size="icon" [disabled]="p.n === 1" (click)="anterior.emit()" aria-label="Anterior" [hlmTooltip]="tAnterior"><ng-icon name="lucideChevronLeft" /></button>
          <button hlmBtn variant="ghost" size="icon" [disabled]="p.n === p.de" (click)="siguiente.emit()" aria-label="Siguiente" [hlmTooltip]="tSiguiente"><ng-icon name="lucideChevronRight" /></button>
          <span class="px-1">{{ num(p.n) }} de {{ num(p.de) }}</span>
        </div>
      }
      <div class="ms-auto flex items-center gap-1.5">
        @if (c.perdida) {
          <button hlmBtn [variant]="devuelta() ? 'outline' : 'default'" (click)="devuelve()"><ng-icon [name]="devuelta() ? 'lucideCheck' : 'lucidePhone'" />{{ devuelta() ? 'Devuelta' : 'Devolver la llamada' }}</button>
        } @else {
          <button hlmBtn [variant]="revisada() ? 'outline' : 'default'" (click)="revisa()" [hlmTooltip]="tRevisar"><ng-icon name="lucideCheck" />{{ revisada() ? 'Revisada' : 'Marcar revisada' }}</button>
        }
        <button hlmBtn variant="ghost" size="icon" [hlmDropdownMenuTrigger]="mas" align="end" aria-label="Más acciones"><ng-icon name="lucideEllipsis" /></button>
      </div>
      <ng-template #tAnterior><span class="flex items-center gap-2">Anterior <kbd hlmKbd>K</kbd></span></ng-template>
      <ng-template #tSiguiente><span class="flex items-center gap-2">Siguiente <kbd hlmKbd>J</kbd></span></ng-template>
      <ng-template #tRevisar><span class="flex items-center gap-2">{{ revisada() ? 'Volver a ponerla por revisar' : 'Marcar y pasar a la siguiente' }} <kbd hlmKbd>E</kbd></span></ng-template>
    </header>

    <div class="relative min-h-0 flex-1 md:overflow-y-auto">
      <div class="grid max-w-[72rem] gap-x-12 gap-y-6 px-4 pt-6 pb-12 md:px-6 xl:grid-cols-[minmax(0,1fr)_16rem]">
        <div class="grid min-w-0 content-start gap-5">
          <div>
            <h2 class="truncate text-2xl font-medium tracking-tight">{{ c.cliente.nombre }}</h2>
            <p class="text-muted-foreground mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
              <app-canal [canal]="c.canal" />
              <span>{{ c.motivo.nombre }}</span>
              <span>{{ diaRelativo(c.dia, mundo.hoy()) }} a las {{ hora(c.segundo) }}</span>
              <span>{{ mundo.nombreDeCola(c.colaId).split(',')[0] }}</span>
              @if (!c.saliente && c.espera >= 5) { <span [class.text-destructive]="c.espera > 180 && c.canal === 'phone'">Esperó {{ duracion(c.espera) }}</span> }
            </p>
          </div>

          @if (c.perdida) {
            <app-vacio icono="lucidePhoneMissed" [titulo]="c.porque" [texto]="(c.espera ? 'Esperó ' + duracion(c.espera) + ' en ' : 'A esa hora estaba cerrado el grupo de ') + mundo.nombreDeCola(c.colaId) + '. Por lo que marcó, quería: ' + c.motivo.nombre.toLowerCase() + '.'" />
          } @else {
            @if (analizada()) {
              <section class="grid gap-3">
                <p class="max-w-prose text-base leading-relaxed">{{ c.motivo.resumen }} <span class="font-medium">{{ c.motivo.cierre }}</span></p>
                <app-senales [senales]="c.senales" [momentos]="c.canal === 'phone' ? momentos() : {}" (salta)="salta($event)" class="empty:hidden" />
              </section>
            }
            @if (c.canal === 'phone') {
              <app-reproductor [lineas]="lineas()" [duracion]="c.duracion" [semilla]="c.id" [cliente]="c.cliente.nombre.split(' ')[0]" [agente]="nombreCorto()" [marcas]="marcas()" [(momento)]="momento" />
            }
            @if (transcrita()) {
              <ol #texto class="grid gap-3" aria-label="Transcripción">
                @for (l of lineas(); track $index) {
                  <li class="group/linea grid gap-2">
                  <div hlmMessage [align]="l.cliente ? 'start' : 'end'" class="items-end">
                    <div hlmBubble [variant]="l.cliente ? 'muted' : 'default'" class="max-w-[85%]"><button hlmBubbleContent type="button" class="transition-[background-color,box-shadow] duration-150" [class]="actual() === $index ? 'ring-ring ring-offset-background ring-2 ring-offset-2' : ''" [attr.aria-current]="actual() === $index ? 'true' : null" (click)="salta(l.t)">{{ l.texto }}</button></div>
                    <span class="text-muted-foreground pb-1.5 text-xs tabular-nums">{{ reloj(l.t) }}</span>
                    @if (agente() && apuntando() !== l.t) { <button hlmBtn variant="ghost" size="icon-sm" type="button" class="max-md:hidden transition-opacity duration-150 group-hover/linea:opacity-100 focus-visible:opacity-100 pointer-fine:opacity-0" [attr.aria-label]="'Añadir una nota en el ' + reloj(l.t)" title="Añadir una nota aquí" (click)="apunta(l.t)"><ng-icon name="lucideStickyNote" /></button> }
                  </div>
                  @for (a of apuntesEn(l.t); track $index) {
                    <div class="bg-warning/15 flex max-w-[85%] items-start gap-2 rounded-lg py-2 ps-3 pe-1 text-sm" [class.justify-self-end]="!l.cliente">
                      <ng-icon name="lucideStickyNote" class="text-warning-ink mt-0.5 shrink-0 text-base" /><p class="min-w-0 flex-1"><span class="font-medium">Nota para {{ nombreCorto() }}.</span> {{ a.texto }}</p>
                      <button hlmBtn variant="ghost" size="icon-xs" type="button" aria-label="Quitar la nota" (click)="quitaApunte(a)"><ng-icon name="lucideX" /></button>
                    </div>
                  }
                  @if (apuntando() === l.t) {
                    <form class="bg-background w-full max-w-md rounded-xl border p-2 shadow-md" [class.justify-self-end]="!l.cliente" (submit)="$event.preventDefault(); guardaApunte(l.t)" (keydown.escape)="$event.stopPropagation(); apuntando.set(null)">
                      <textarea #apunte hlmTextarea [(appTexto)]="borrador" rows="2" class="min-h-0 border-0 shadow-none focus-visible:ring-0" [placeholder]="'Qué le dirías a ' + nombreCorto() + ' de este momento'" [attr.aria-label]="'Nota en el ' + reloj(l.t)" (keydown.meta.enter)="guardaApunte(l.t)" (keydown.control.enter)="guardaApunte(l.t)"></textarea>
                      <div class="mt-1 flex items-center justify-end gap-1.5"><span class="text-muted-foreground me-auto ps-3 text-xs tabular-nums">En el {{ reloj(l.t) }}</span><button hlmBtn type="button" variant="ghost" size="sm" (click)="apuntando.set(null)">Cancelar</button><button hlmBtn type="submit" size="sm" [disabled]="!borrador().trim()">Dejar la nota</button></div>
                    </form>
                  }
                  </li>
                }
              </ol>
            } @else {
              <app-vacio icono="lucideFileText" titulo="Sin transcribir" [texto]="'Ninguna automatización transcribe las llamadas de ' + mundo.nombreDeCola(c.colaId) + '.'">
                <div class="flex flex-wrap justify-center gap-2">
                  <button hlmBtn [disabled]="trabajando()" (click)="transcribe()">@if (trabajando()) { <hlm-spinner /> Transcribiendo } @else { Transcribir por {{ precio() }} }</button>
                  <a hlmBtn variant="outline" routerLink="/automatizaciones" [queryParams]="{ cola: c.colaId }">Hacerlo siempre</a>
                </div>
              </app-vacio>
            }
          }
        </div>

        <aside class="grid content-start gap-8 max-xl:mt-4 xl:pt-1">
          @if (agente(); as a) {
            <section>
              <h3 class="mb-2 text-sm font-medium">Le atendió</h3>
              <a [routerLink]="['/equipo', a.id]" class="hover:bg-muted/60 focus-visible:ring-ring/50 -mx-2 flex items-center gap-3 rounded-lg p-2 text-sm outline-none focus-visible:ring-3"><app-cara [nombre]="a.name" /><span class="truncate">{{ a.name }}</span></a>
              @if (escribiendo()) {
                <form class="mt-2" (submit)="$event.preventDefault(); manda()" (keydown.escape)="escribiendo.set(false)">
                  <textarea #notaCampo hlmTextarea [(appTexto)]="nota" rows="3" [placeholder]="'Algo que decirle a ' + a.name.split(' ')[0]" aria-label="Nota para quien atendió"></textarea>
                  <div class="mt-2 flex justify-end gap-1.5"><button hlmBtn type="button" variant="ghost" size="sm" (click)="escribiendo.set(false)">Cancelar</button><button hlmBtn type="submit" size="sm" [disabled]="!nota().trim() || nota() === guardada()">Enviar nota</button></div>
                </form>
              } @else if (guardada(); as g) { <button type="button" class="bg-warning/15 focus-visible:ring-ring/50 mt-2 w-full rounded-lg px-3 py-2 text-left text-sm outline-none focus-visible:ring-3" (click)="escribe()"><span class="font-medium">Tu nota.</span> {{ g }}</button> }
              @else { <button hlmBtn variant="outline" size="sm" class="mt-2" (click)="escribe()"><ng-icon name="lucideStickyNote" />Dejarle una nota</button> }
            </section>
          }
          <section>
            <h3 class="mb-1 text-sm font-medium">{{ otras().length ? 'Otras veces, en siete días' : 'Otras veces' }}</h3>
            <ul class="grid gap-0.5">
              @for (o of otras(); track o.id) {
                <li><a [routerLink]="['/conversaciones', o.id]" queryParamsHandling="preserve" class="hover:bg-muted/60 focus-visible:ring-ring/50 -mx-2 flex items-center gap-3 rounded-lg px-2 py-1.5 text-sm outline-none focus-visible:ring-3">
                  <app-canal [canal]="o.canal" [solo]="true" />
                  <span class="min-w-0 flex-1 truncate">{{ o.perdida ? 'Perdida' : o.motivo.nombre }}</span>
                  <span class="text-muted-foreground text-xs">{{ diaRelativo(o.dia, mundo.hoy()) }}</span>
                </a></li>
              } @empty { <li class="text-muted-foreground text-sm">No ha llamado más en siete días.</li> }
            </ul>
          </section>
        </aside>
      </div>
    </div>

    <ng-template #mas>
      <hlm-dropdown-menu class="w-52">
        <hlm-dropdown-menu-group>
          <button hlmDropdownMenuItem (triggered)="copia()"><ng-icon name="lucideCopy" />Copiar enlace</button>
          <button hlmDropdownMenuItem [disabled]="!transcrita()" (triggered)="descarga()"><ng-icon name="lucideDownload" />Descargar el texto</button>
        </hlm-dropdown-menu-group>
      </hlm-dropdown-menu>
    </ng-template>
  `,
})
export class FichaConversacion {
  readonly conversacion = input.required<Conversacion>();
  /** Qué puesto ocupa en la lista que se está mirando. */
  readonly puesto = input<{ n: number; de: number } | null>(null);
  readonly siguiente = output<void>();
  readonly anterior = output<void>();
  protected readonly mundo = inject(Mundo);
  private readonly bandeja = inject(Bandeja);
  private readonly reglas = inject(ReglasStore);
  private readonly reproductor = viewChild(Reproductor);
  private readonly caja = viewChild<ElementRef<HTMLElement>>('texto');
  protected readonly diaRelativo = diaRelativo;
  protected readonly duracion = duracion;
  protected readonly hora = hora;
  protected readonly reloj = reloj;
  protected readonly num = num;
  protected readonly momento = signal(0);
  protected readonly nota = signal('');
  protected readonly escribiendo = signal(false);
  private readonly notaCampo = viewChild<ElementRef<HTMLTextAreaElement>>('notaCampo');
  protected escribe(): void {
    this.escribiendo.set(true);
    setTimeout(() => this.notaCampo()?.nativeElement.focus());
  }
  protected readonly trabajando = signal(false);

  /** La misma conversación llega con otro objeto cada vez que termina alguna: lo que se está escribiendo solo se cierra si cambia cuál es. */
  private readonly cual = computed(() => this.conversacion().id);
  protected readonly lineas = computed(() => lineasDe(this.conversacion()));
  protected readonly actual = computed(() => (this.momento() > 0 ? this.lineas().findLastIndex((l) => l.t <= this.momento()) : -1));
  protected readonly agente = computed(() => this.mundo.persona(this.conversacion().agenteId));
  protected readonly transcrita = computed(() => this.reglas.transcrita(this.conversacion()));
  protected readonly analizada = computed(() => this.reglas.analizada(this.conversacion()));
  protected readonly revisada = computed(() => this.mundo.revisadas().includes(this.conversacion().id));
  protected readonly devuelta = computed(() => this.mundo.devueltas().includes(this.conversacion().id));
  protected readonly guardada = computed(() => this.mundo.notas()[this.conversacion().id] ?? '');
  protected readonly precio = computed(() => euros((this.conversacion().duracion / 60) * PRECIO_MINUTO + PRECIO_ANALISIS));
  protected readonly nombreCorto = computed(() => this.agente()?.name.split(' ')[0] ?? '');

  // ─── Lo importante, en su segundo ───
  protected readonly momentos = computed<Partial<Record<Senal, number>>>(() => {
    const lineas = this.lineas();
    return Object.fromEntries(this.conversacion().senales.flatMap((s) => {
      const t = momentoDeSenal(s, lineas);
      return t == null ? [] : [[s, t]];
    }));
  });
  protected readonly apuntes = computed(() => this.mundo.apuntes()[this.conversacion().id] ?? []);
  protected apuntesEn = (t: number) => this.apuntes().filter((a) => a.t === t);
  protected readonly marcas = computed<readonly Marca[]>(() => {
    const m = this.analizada() ? this.momentos() : {};
    return [
      ...(m.enfado == null ? [] : [{ t: m.enfado, icono: 'lucideFrown', clase: 'text-destructive', nombre: 'Se enfada' }]),
      ...(m.baja == null || m.baja === m.enfado ? [] : [{ t: m.baja, icono: 'lucideDoorOpen', clase: 'text-destructive', nombre: 'Dice que se va' }]),
      ...this.apuntes().map((a) => ({ t: a.t, icono: 'lucideStickyNote', clase: 'text-warning-ink', nombre: a.texto })),
    ];
  });
  protected readonly apuntando = signal<number | null>(null);
  protected readonly borrador = signal('');
  private readonly apunte = viewChild<ElementRef<HTMLTextAreaElement>>('apunte');
  protected apunta(t: number): void {
    this.borrador.set('');
    this.apuntando.set(t);
    setTimeout(() => this.apunte()?.nativeElement.focus());
  }
  private cambiaApuntes(f: (xs: readonly Apunte[]) => readonly Apunte[]): void {
    const { id } = this.conversacion();
    this.mundo.apuntes.update((m) => ({ ...m, [id]: f(m[id] ?? []) }));
  }
  protected guardaApunte(t: number): void {
    const texto = this.borrador().trim();
    if (!texto) return;
    this.cambiaApuntes((xs) => [...xs, { t, texto }]);
    this.apuntando.set(null);
  }
  protected quitaApunte(a: Apunte): void {
    this.cambiaApuntes((xs) => xs.filter((x) => x !== a));
  }

  protected readonly otras = computed(() => {
    const c = this.conversacion();
    return this.bandeja.todas().filter((x) => x.cliente.id === c.cliente.id && x.id !== c.id).slice(0, 6);
  });

  constructor() {
    effect(() => {
      const nota = this.guardada();
      untracked(() => this.nota.set(nota));
    });
    effect(() => {
      this.cual();
      untracked(() => {
        this.apuntando.set(null);
        this.escribiendo.set(false);
      });
    });
    effect(() => {
      const i = this.actual();
      if (i >= 0) this.caja()?.nativeElement.children[i]?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    });
  }

  protected salta(t: number): void {
    this.reproductor()?.irA(Math.max(1, t));
  }
  revisa(): void {
    const { id } = this.conversacion();
    const ya = this.revisada();
    // Antes de marcarla: en «Por revisar» desaparece de la lista y ya no se sabría cuál va después.
    if (!ya) this.siguiente.emit();
    this.mundo.revisadas.update((xs) => (ya ? xs.filter((x) => x !== id) : [...xs, id]));
    if (!ya) toast('Revisada', { action: { label: 'Deshacer', onClick: () => this.mundo.revisadas.update((xs) => xs.filter((x) => x !== id)) } });
  }
  protected devuelve(): void {
    const { id } = this.conversacion();
    this.mundo.devueltas.update((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]));
  }
  protected manda(): void {
    if (!this.escribiendo()) return;
    const { id } = this.conversacion();
    this.mundo.notas.update((n) => ({ ...n, [id]: this.nota().trim() }));
    this.escribiendo.set(false);
    toast(`Nota enviada a ${this.agente()?.name}`, { description: 'La verá al abrir esta conversación' });
  }
  protected transcribe(): void {
    const { id } = this.conversacion();
    this.trabajando.set(true);
    setTimeout(() => {
      this.reglas.aMano.update((xs) => [...xs, id]);
      this.trabajando.set(false);
    }, 1800);
  }
  protected copia(): void {
    void navigator.clipboard?.writeText(location.href);
    toast('Enlace copiado');
  }
  protected descarga(): void {
    const c = this.conversacion();
    const quien = (l: { cliente: boolean }) => (l.cliente ? c.cliente.nombre : this.mundo.nombreDe(c.agenteId));
    const url = URL.createObjectURL(new Blob([this.lineas().map((l) => `${reloj(l.t)}  ${quien(l)}: ${l.texto}`).join('\n')], { type: 'text/plain' }));
    Object.assign(document.createElement('a'), { href: url, download: `conversacion-${c.id}.txt` }).click();
    URL.revokeObjectURL(url);
  }
}
