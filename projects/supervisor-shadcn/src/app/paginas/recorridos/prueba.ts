import { Component, computed, DestroyRef, effect, ElementRef, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { HlmToggle } from '@spartan-ng/helm/toggle';

import { type Opcion, Selector } from '@app/comun/piezas';
import { duracion, hora, sumarDias } from '@app/core/formato';
import { Mundo } from '@app/core/mundo';
import { type Nodo, type Recorrido, RecorridosStore, type Salida } from '@app/core/recorridos';

interface Linea {
  readonly quien: 'centralita' | 'cliente' | 'nota' | 'fin' | 'error';
  readonly texto: string;
}
const ESPERA = 650;
const DATO: Readonly<Record<string, string>> = { DNI: 'Cero, cero, uno, dos, tres…', Pedido: 'Cuatro, cero, dos, uno, ocho', Línea: 'El de casa', Foto: 'Te la mando', Día: 'El jueves por la mañana' };

/** Llamar sin llamar: se elige cuándo y se va contestando. El dibujo enseña por dónde va. */
@Component({
  selector: 'app-prueba',
  imports: [NgIcon, HlmButton, HlmToggle, Selector],
  host: { class: 'flex min-h-0 flex-1 flex-col' },
  template: `
    <div class="flex items-center gap-2 border-b p-3">
      <app-select class="flex-1" [opciones]="momentos()" [(valor)]="momento" etiqueta="Cuándo llama" />
      <button hlmToggle variant="outline" [(state)]="voz" aria-label="Oír la centralita"><ng-icon name="lucideVolume2" /></button>
      <button hlmBtn variant="outline" size="icon" (click)="empieza()" aria-label="Empezar de nuevo"><ng-icon name="lucideRotateCcw" /></button>
    </div>
    <div #hilo class="relative flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto p-4" aria-live="polite">
      @for (l of lineas(); track $index) {
        @switch (l.quien) {
          @case ('centralita') { <div class="entra bg-muted max-w-[88%] self-start rounded-xl rounded-bl-sm px-3 py-2 text-sm">{{ l.texto }}</div> }
          @case ('cliente') { <div class="entra bg-primary text-primary-foreground max-w-[88%] self-end rounded-xl rounded-br-sm px-3 py-2 text-sm">{{ l.texto }}</div> }
          @case ('nota') { <div class="entra text-muted-foreground flex items-center gap-1.5 self-center py-1 text-center text-xs"><ng-icon name="lucideClock" />{{ l.texto }}</div> }
          @case ('fin') { <div class="entra bg-success/10 text-success-ink mt-2 rounded-lg p-3 text-sm">{{ l.texto }}</div> }
          @case ('error') { <div class="entra bg-destructive/10 text-destructive mt-2 flex items-start gap-2 rounded-lg p-3 text-sm"><ng-icon name="lucidePhoneOff" class="mt-0.5 text-base" />{{ l.texto }}</div> }
        }
      }
    </div>
    <div class="grid gap-2 border-t p-3">
      @if (respuestas().length) {
        <p class="text-muted-foreground text-xs">Contesta como si fueras el cliente</p>
        <div class="flex flex-wrap gap-1.5">
          @for (r of respuestas(); track r.texto) { <button hlmBtn variant="outline" size="sm" (click)="responde(r.texto, r.salida)">@if (r.tecla) { <span class="text-muted-foreground tabular-nums">{{ r.tecla }}</span> }{{ r.texto }}</button> }
        </div>
      } @else if (acabada()) {
        <button hlmBtn variant="outline" (click)="empieza()"><ng-icon name="lucideRotateCcw" />Llamar otra vez</button>
      } @else { <p class="text-muted-foreground py-1.5 text-sm">Sonando…</p> }
    </div>
  `,
})
export class Prueba {
  readonly recorrido = input.required<Recorrido>();
  readonly raiz = input.required<Nodo>();
  readonly camino = output<readonly string[]>();
  private readonly mundo = inject(Mundo);
  private readonly store = inject(RecorridosStore);
  private readonly hilo = viewChild<ElementRef<HTMLElement>>('hilo');
  protected readonly voz = signal<'on' | 'off'>('off');
  protected readonly momento = signal<string | null>('ahora');
  protected readonly lineas = signal<readonly Linea[]>([]);
  protected readonly acabada = signal(false);
  private readonly parado = signal<Nodo | null>(null);
  private pasos: string[] = [];
  private reloj: ReturnType<typeof setTimeout> | undefined;

  protected readonly momentos = computed<readonly Opcion[]>(() => [
    { valor: 'ahora', texto: 'Llama ahora' },
    { valor: 'noche', texto: 'Esta noche, 22:30' },
    { valor: 'domingo', texto: 'El domingo, 11:00' },
    { valor: 'festivo', texto: 'El día de Reyes, 10:00' },
  ]);
  private cuando(): { dia: string; minutos: number; texto: string } {
    const hoy = this.mundo.hoy();
    switch (this.momento()) {
      case 'noche': return { dia: hoy, minutos: 1350, texto: 'Son las 22:30' };
      case 'domingo': {
        let d = hoy;
        while (new Date(`${d}T12:00:00Z`).getUTCDay()) d = sumarDias(d, 1);
        return { dia: d, minutos: 660, texto: 'Es domingo, 11:00' };
      }
      case 'festivo': return { dia: `${Number(hoy.slice(0, 4)) + (hoy.slice(5) > '01-06' ? 1 : 0)}-01-06`, minutos: 600, texto: 'Es festivo, 10:00' };
      default: return { dia: hoy, minutos: Math.floor(this.mundo.segundo() / 60), texto: `Son las ${hora(this.mundo.segundo())}` };
    }
  }

  protected readonly respuestas = computed(() => {
    const n = this.parado();
    if (!n) return [];
    if (n.tipo === 'pregunta') return [{ texto: DATO[n.datos?.[0] ?? ''] ?? 'Aquí lo tengo', salida: n.salidas[0], tecla: '' }];
    const escrito = this.recorrido().canal !== 'phone';
    return n.salidas.map((s) => ({ texto: s.nombre, salida: s, tecla: escrito ? '' : (s.tecla ?? '') }));
  });

  constructor() {
    effect(() => {
      this.momento();
      untracked(() => this.empieza());
    });
    effect(() => {
      this.lineas();
      requestAnimationFrame(() => {
        const el = this.hilo()?.nativeElement;
        el?.scrollTo({ top: el.scrollHeight, behavior: 'smooth' });
      });
    });
    inject(DestroyRef).onDestroy(() => this.calla());
  }
  private calla(): void {
    clearTimeout(this.reloj);
    globalThis.speechSynthesis?.cancel();
  }
  protected empieza(): void {
    this.calla();
    this.lineas.set([]);
    this.acabada.set(false);
    this.parado.set(null);
    this.pasos = [];
    this.pisa(this.raiz());
  }
  private di(quien: Linea['quien'], texto: string): void {
    this.lineas.update((xs) => [...xs, { quien, texto }]);
    if (quien === 'centralita' && this.voz() === 'on') globalThis.speechSynthesis?.speak(Object.assign(new SpeechSynthesisUtterance(texto), { lang: 'es-ES' }));
  }
  private luego(n: Nodo | null): void {
    this.reloj = setTimeout(() => this.pisa(n), ESPERA);
  }
  private acaba(quien: 'fin' | 'error', texto: string): void {
    this.di(quien, texto);
    this.acabada.set(true);
  }
  private pisa(n: Nodo | null): void {
    if (!n) return this.acaba('error', 'Aquí se corta la llamada, sin explicarle nada al cliente.');
    this.pasos = [...this.pasos, n.id];
    this.camino.emit(this.pasos);
    switch (n.tipo) {
      case 'mensaje':
        if (n.texto) this.di('centralita', n.texto);
        return this.luego(n.salidas[0]?.nodo ?? null);
      case 'horario': {
        const { dia, minutos, texto } = this.cuando();
        const abierto = this.store.abierto(n.horarioId, dia, minutos);
        this.di('nota', `${texto}. ${abierto ? 'Abierto' : 'Cerrado'}`);
        return this.luego(n.salidas[abierto ? 0 : 1]?.nodo ?? null);
      }
      case 'opciones':
      case 'pregunta':
        this.di(n.texto ? 'centralita' : 'nota', n.texto || n.nombre);
        this.parado.set(n);
        return;
      case 'cola': {
        if (n.texto) this.di('centralita', n.texto);
        const e = this.mundo.estadoDeColas().find((x) => x.cola.id === n.colaId);
        const nombre = this.mundo.nombreDeCola(n.colaId ?? 0);
        if (!e?.enTurno) return this.acaba('error', `Llega a ${nombre}, pero nadie atiende ese grupo.`);
        const espera = this.mundo.resumen({ grupos: [e.cola.id] })?.espera ?? 0;
        return this.acaba('fin', `Llega a ${nombre}. Hoy allí se espera ${duracion(espera)} de media. Ha tardado ${this.pasos.length} pasos en llegar a una persona.`);
      }
      case 'desvio':
        return this.acaba('fin', `Se desvía al ${n.telefono || 'teléfono que falta por poner'}.`);
      case 'fin':
        if (n.texto) this.di('centralita', n.texto);
        return this.acaba('fin', 'Termina sin hablar con nadie.');
    }
  }
  protected responde(texto: string, s: Salida | undefined): void {
    this.parado.set(null);
    this.di('cliente', texto);
    this.luego(s?.nodo ?? null);
  }
}
