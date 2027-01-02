import { Component, computed, DestroyRef, effect, inject, input, model, signal, untracked } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { hash } from '@features/simulador/centralita.core.mjs';

import { reloj } from '@app/core/formato';

import { type Linea, repartoDe } from './charla';

const TROZOS = 72;

export interface Marca {
  readonly t: number;
  readonly icono: string;
  readonly clase: string;
  readonly nombre: string;
}

/** La grabación, con una pista para cada uno: se ve quién habla, cuánto y dónde está lo importante. Tocarla lleva a ese momento. */
@Component({
  selector: 'app-reproductor',
  imports: [NgIcon, HlmButton],
  host: { class: 'grid grid-cols-[auto_minmax(0,1fr)] items-center gap-x-4 rounded-xl border p-3 sm:grid-cols-[auto_5rem_minmax(0,1fr)]' },
  template: `
    <button hlmBtn size="icon-lg" class="relative shrink-0 rounded-full" [attr.aria-label]="sonando() ? 'Parar' : 'Escuchar'" (click)="alterna()">
      <ng-icon [name]="sonando() ? 'lucidePause' : 'lucidePlay'" [class.translate-x-px]="!sonando()" />
    </button>
    <dl class="grid gap-1 pt-5 text-xs max-sm:hidden">
      @for (p of pistas(); track p.cliente) { <div class="flex h-7 items-center justify-between gap-2"><dt class="truncate">{{ p.nombre }}</dt><dd class="text-muted-foreground tabular-nums">{{ p.parte }}&nbsp;%</dd></div> }
    </dl>
    <div class="min-w-0">
      <div class="text-muted-foreground relative h-5 text-xs">
        @for (m of puestas(); track $index) { <button type="button" class="focus-visible:ring-ring/50 absolute -top-1 flex size-6 -translate-x-1/2 items-center justify-center rounded-full text-sm outline-none after:absolute after:-inset-2 focus-visible:ring-3" [class]="m.clase" [style.left]="'calc(' + (m.t / duracion()) * 100 + '% + ' + m.corrida + 'px)'" [attr.aria-label]="m.nombre + ', en el ' + reloj(m.t)" [title]="m.nombre" (click)="irA(m.t)"><ng-icon [name]="m.icono" /></button> }
      </div>
      <div class="focus-visible:ring-ring/50 relative grid cursor-pointer gap-1 rounded-md outline-none focus-visible:ring-3" role="slider" tabindex="0" aria-label="Momento de la grabación" aria-valuemin="0" [attr.aria-valuemax]="duracion()" [attr.aria-valuenow]="momento()" [attr.aria-valuetext]="reloj(momento())"
      (click)="salta($event)" (keydown.arrowright)="mueve(1)" (keydown.arrowleft)="mueve(-1)">
        @for (p of pistas(); track p.cliente) {
          <div class="flex h-7 items-center gap-px">
            @for (o of onda(); track $index) { <span class="min-w-0 flex-1 rounded-full" [style.height]="o.cliente === p.cliente ? o.alto + '%' : '1px'" [class]="o.cliente !== p.cliente ? 'bg-border' : o.t <= momento() && momento() > 0 ? p.lleno : p.vacio"></span> }
          </div>
        }
        @if (momento() > 0) { <span class="bg-foreground pointer-events-none absolute -inset-y-1 w-0.5 -translate-x-1/2 rounded-full" [style.left.%]="(momento() / duracion()) * 100"></span> }
      </div>
      <div class="text-muted-foreground mt-1 flex justify-between text-xs tabular-nums"><span>{{ reloj(momento()) }}</span><span>{{ reloj(duracion()) }}</span></div>
    </div>
  `,
})
export class Reproductor {
  readonly lineas = input.required<readonly Linea[]>();
  readonly duracion = input.required<number>();
  readonly semilla = input('');
  readonly cliente = input('Cliente');
  readonly agente = input('Agente');
  readonly marcas = input<readonly Marca[]>([]);
  readonly momento = model(0);
  protected readonly sonando = signal(false);
  protected readonly reloj = reloj;
  private temporizador: ReturnType<typeof setTimeout> | undefined;

  protected readonly onda = computed(() => {
    const lineas = this.lineas();
    const d = this.duracion();
    return Array.from({ length: TROZOS }, (_, i) => {
      const t = (i / TROZOS) * d;
      const k = lineas.findLastIndex((l) => l.t <= t);
      const fin = lineas[k + 1]?.t ?? d;
      const pausa = fin - t < d / TROZOS;
      return { t, cliente: lineas[k]?.cliente ?? false, alto: pausa ? 12 : 28 + (hash(`${this.semilla()} ${i}`) % 68) };
    });
  });

  /** Dos marcas en el mismo segundo van una al lado de la otra. */
  protected readonly puestas = computed(() => this.marcas().map((m, i, xs) => ({ ...m, corrida: 18 * xs.slice(0, i).filter((x) => Math.abs(x.t - m.t) < this.duracion() / 40).length })));
  protected readonly pistas = computed(() => {
    const r = repartoDe(this.lineas(), this.duracion());
    return [
      { cliente: true, nombre: this.cliente(), parte: r.cliente, lleno: 'bg-foreground/75', vacio: 'bg-foreground/25' },
      { cliente: false, nombre: this.agente(), parte: r.agente, lleno: 'bg-primary', vacio: 'bg-primary/35' },
    ];
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => this.para());
    effect(() => {
      this.semilla();
      untracked(() => {
        this.para();
        this.momento.set(0);
      });
    });
  }

  private indice = () => Math.max(0, this.lineas().findLastIndex((l) => l.t <= this.momento()));

  protected alterna(): void {
    if (this.sonando()) this.para();
    else {
      this.sonando.set(true);
      this.dice(this.momento() >= (this.lineas().at(-1)?.t ?? 0) ? 0 : this.indice());
    }
  }
  private para(): void {
    this.sonando.set(false);
    clearTimeout(this.temporizador);
    globalThis.speechSynthesis?.cancel();
  }
  private dice(i: number): void {
    const l = this.lineas()[i];
    if (!l) {
      this.momento.set(this.duracion());
      this.sonando.set(false);
      return;
    }
    this.momento.set(Math.max(1, l.t));
    const sigue = () => this.sonando() && this.dice(i + 1);
    const voces = globalThis.speechSynthesis?.getVoices().filter((v) => v.lang.startsWith('es')) ?? [];
    if (!voces.length) {
      this.temporizador = setTimeout(sigue, 900 + l.texto.length * 38);
      return;
    }
    const frase = new SpeechSynthesisUtterance(l.texto);
    frase.lang = 'es-ES';
    frase.voice = voces.find((v) => v.lang === 'es-ES') ?? voces[0];
    frase.pitch = l.cliente ? 0.8 : 1.15;
    frase.rate = 1.1;
    frase.onend = sigue;
    globalThis.speechSynthesis.speak(frase);
  }
  irA(t: number): void {
    const sonaba = this.sonando();
    this.para();
    this.momento.set(t);
    if (sonaba) {
      this.sonando.set(true);
      this.dice(this.indice());
    }
  }
  protected mueve(pasos: number): void {
    const l = this.lineas();
    this.irA(l[Math.min(l.length - 1, Math.max(0, this.indice() + pasos))]?.t ?? 0);
  }
  protected salta(e: MouseEvent): void {
    const caja = (e.currentTarget as HTMLElement).getBoundingClientRect();
    this.irA(Math.round(((e.clientX - caja.left) / caja.width) * this.duracion()));
  }
}
