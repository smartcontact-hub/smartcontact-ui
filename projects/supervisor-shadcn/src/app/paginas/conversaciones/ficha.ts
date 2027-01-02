import { Component, computed, effect, ElementRef, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NgIcon } from '@ng-icons/core';
import { toast } from '@spartan-ng/brain/sonner';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmDropdownMenuImports } from '@spartan-ng/helm/dropdown-menu';
import { HlmSpinnerImports } from '@spartan-ng/helm/spinner';
import { HlmTextareaImports } from '@spartan-ng/helm/textarea';

import { CanalEtiqueta, Cara, Texto, Vacio } from '@app/comun/piezas';
import { Senales } from '@app/comun/senales';
import { diaRelativo, duracion, euros, hora, reloj } from '@app/core/formato';
import { Bandeja } from '@app/core/bandeja';
import { type Conversacion, Mundo } from '@app/core/mundo';
import { PRECIO_ANALISIS, PRECIO_MINUTO, ReglasStore } from '@app/core/reglas';

import { lineasDe } from './charla';
import { Reproductor } from './reproductor';

@Component({
  selector: 'app-ficha-conversacion',
  imports: [NgIcon, RouterLink, HlmButton, HlmDropdownMenuImports, HlmSpinnerImports, HlmTextareaImports, CanalEtiqueta, Cara, Vacio, Senales, Texto, Reproductor],
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  template: `
    @let c = conversacion();
    <header class="flex flex-wrap items-center gap-x-3 gap-y-2 border-b px-4 py-3 md:px-6">
      <a hlmBtn variant="ghost" size="icon" routerLink="/conversaciones" queryParamsHandling="preserve" class="-ms-2 lg:hidden" aria-label="Volver a la lista"><ng-icon name="lucideArrowLeft" /></a>
      <div class="min-w-0 flex-1">
        <h2 class="text-lg font-medium tracking-tight sm:truncate">{{ c.cliente.nombre }}</h2>
        <p class="text-muted-foreground truncate text-sm">{{ c.motivo.nombre }}</p>
      </div>
      <div class="flex items-center gap-1.5 max-sm:w-full [&>button:first-child]:max-sm:flex-1">
        @if (c.perdida) {
          <button hlmBtn [variant]="devuelta() ? 'outline' : 'default'" (click)="devuelve()"><ng-icon [name]="devuelta() ? 'lucideCheck' : 'lucidePhone'" />{{ devuelta() ? 'Devuelta' : 'Devolver la llamada' }}</button>
        } @else {
          <button hlmBtn [variant]="revisada() ? 'outline' : 'default'" (click)="revisa()"><ng-icon name="lucideCheck" />{{ revisada() ? 'Revisada' : 'Marcar como revisada' }}</button>
        }
        <button hlmBtn variant="ghost" size="icon" [hlmDropdownMenuTrigger]="mas" align="end" aria-label="Más acciones"><ng-icon name="lucideEllipsis" /></button>
      </div>
    </header>

    <div class="min-h-0 flex-1 overflow-y-auto">
      <div class="mx-auto grid max-w-5xl gap-6 px-4 py-5 md:px-6 xl:grid-cols-[minmax(0,1fr)_17rem]">
        <div class="grid min-w-0 content-start gap-5">
          <div class="text-muted-foreground flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
            <app-canal [canal]="c.canal" />
            <span>{{ diaRelativo(c.dia, mundo.hoy()) }} a las {{ hora(c.segundo) }}</span>
            <span>{{ mundo.nombreDeCola(c.colaId) }}</span>
            @if (!c.saliente) { <span [class.text-destructive]="c.espera > 180 && c.canal === 'phone'">{{ c.espera < 5 ? 'Sin espera' : 'Esperó ' + duracion(c.espera) }}</span> }
          </div>

          @if (c.perdida) {
            <app-vacio icono="lucidePhoneMissed" [titulo]="c.porque" [texto]="(c.espera ? 'Esperó ' + duracion(c.espera) + ' en ' : 'A esa hora estaba cerrada la cola de ') + mundo.nombreDeCola(c.colaId) + '. Por lo que marcó, quería: ' + c.motivo.nombre.toLowerCase() + '.'" />
          } @else {
            @if (analizada()) {
              <section class="bg-muted/50 grid gap-3 rounded-xl p-4">
                <app-senales [senales]="c.senales" class="empty:hidden" />
                <p class="text-sm leading-relaxed">{{ c.motivo.resumen }} <span class="font-medium">{{ c.motivo.cierre }}</span></p>
              </section>
            }
            @if (c.canal === 'phone') {
              <app-reproductor [lineas]="lineas()" [duracion]="c.duracion" [semilla]="c.id" [(momento)]="momento" />
            }
            @if (transcrita()) {
              <ol #texto class="grid gap-3" aria-label="Transcripción">
                @for (l of lineas(); track $index) {
                  <li class="group/linea flex items-end gap-2" [class.flex-row-reverse]="!l.cliente">
                    <button type="button" class="focus-visible:ring-ring/50 max-w-[85%] rounded-xl px-4 py-2 text-left text-sm leading-relaxed outline-none transition-[background-color,box-shadow] duration-150 focus-visible:ring-3"
                      [class]="(l.cliente ? 'bg-muted rounded-bl-sm' : 'bg-primary text-primary-foreground rounded-br-sm') + (actual() === $index ? ' ring-ring ring-2 ring-offset-2 ring-offset-background' : '')" [attr.aria-current]="actual() === $index ? 'true' : null" (click)="salta(l.t)">{{ l.texto }}</button>
                    <span class="text-muted-foreground pb-1.5 text-xs tabular-nums">{{ reloj(l.t) }}</span>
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

        <aside class="grid content-start gap-6 max-xl:border-t max-xl:pt-5">
          @if (agente(); as a) {
            <section>
              <h3 class="mb-2 text-sm font-medium">Le atendió</h3>
              <a [routerLink]="['/equipo', a.id]" class="hover:bg-muted/60 focus-visible:ring-ring/50 -mx-2 flex items-center gap-3 rounded-lg p-2 text-sm outline-none focus-visible:ring-3"><app-cara [nombre]="a.name" /><span class="truncate">{{ a.name }}</span></a>
              <textarea hlmTextarea [(appTexto)]="nota" rows="3" class="mt-2" [placeholder]="'Algo que decirle a ' + a.name.split(' ')[0]" aria-label="Nota para quien atendió"></textarea>
              <button hlmBtn variant="outline" size="sm" class="mt-2" [disabled]="!nota().trim() || nota() === guardada()" (click)="manda()">Enviar nota</button>
              @if (guardada()) { <p class="text-muted-foreground mt-2 text-xs">Enviada. La verá al abrir esta conversación.</p> }
            </section>
          }
          <section>
            <h3 class="mb-1 text-sm font-medium">{{ otras().length ? 'Otras veces esta semana' : 'Este cliente' }}</h3>
            <p class="text-muted-foreground mb-2 text-sm">{{ c.cliente.telefono }}</p>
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
  readonly siguiente = output<void>();
  protected readonly mundo = inject(Mundo);
  private readonly bandeja = inject(Bandeja);
  private readonly reglas = inject(ReglasStore);
  private readonly reproductor = viewChild(Reproductor);
  private readonly caja = viewChild<ElementRef<HTMLElement>>('texto');
  protected readonly diaRelativo = diaRelativo;
  protected readonly duracion = duracion;
  protected readonly hora = hora;
  protected readonly reloj = reloj;
  protected readonly momento = signal(0);
  protected readonly nota = signal('');
  protected readonly trabajando = signal(false);

  protected readonly lineas = computed(() => lineasDe(this.conversacion()));
  protected readonly actual = computed(() => (this.momento() > 0 ? this.lineas().findLastIndex((l) => l.t <= this.momento()) : -1));
  protected readonly agente = computed(() => this.mundo.persona(this.conversacion().agenteId));
  protected readonly transcrita = computed(() => this.reglas.transcrita(this.conversacion()));
  protected readonly analizada = computed(() => this.reglas.analizada(this.conversacion()));
  protected readonly revisada = computed(() => this.mundo.revisadas().includes(this.conversacion().id));
  protected readonly devuelta = computed(() => this.mundo.devueltas().includes(this.conversacion().id));
  protected readonly guardada = computed(() => this.mundo.notas()[this.conversacion().id] ?? '');
  protected readonly precio = computed(() => euros((this.conversacion().duracion / 60) * PRECIO_MINUTO + PRECIO_ANALISIS));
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
    const { id } = this.conversacion();
    this.mundo.notas.update((n) => ({ ...n, [id]: this.nota().trim() }));
    toast(`Nota enviada a ${this.agente()?.name}`);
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
