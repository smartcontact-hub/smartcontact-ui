import { Component, computed, DestroyRef, effect, inject, input, model, signal, untracked } from '@angular/core';
import { NgIcon } from '@ng-icons/core';
import { HlmButton } from '@spartan-ng/helm/button';
import { hash } from '@features/simulador/centralita.core.mjs';

import { reloj } from '@app/core/formato';

import type { Linea } from './charla';

const TROZOS = 72;

/** La grabación: la onda dice quién habla, y tocarla lleva a ese momento. El navegador lee las líneas en voz alta. */
@Component({
  selector: 'app-reproductor',
  imports: [NgIcon, HlmButton],
  host: { class: 'flex items-center gap-3 rounded-xl border p-2 pe-4' },
  template: `
    <button hlmBtn size="icon-lg" class="relative shrink-0 rounded-full" [attr.aria-label]="sonando() ? 'Parar' : 'Escuchar'" (click)="alterna()">
      <ng-icon [name]="sonando() ? 'lucidePause' : 'lucidePlay'" [class.translate-x-px]="!sonando()" />
    </button>
    <div class="relative flex h-10 min-w-0 flex-1 cursor-pointer items-center gap-px" role="slider" tabindex="0" aria-label="Momento de la grabación" aria-valuemin="0" [attr.aria-valuemax]="duracion()" [attr.aria-valuenow]="momento()" [attr.aria-valuetext]="reloj(momento())"
      (click)="salta($event)" (keydown.arrowright)="mueve(1)" (keydown.arrowleft)="mueve(-1)">
      @for (o of onda(); track $index) {
        <span class="min-w-0 flex-1 rounded-full" [style.height.%]="o.alto" [class]="o.t <= momento() && momento() > 0 ? (o.cliente ? 'bg-canal-telefono' : 'bg-foreground') : o.cliente ? 'bg-canal-telefono/35' : 'bg-foreground/20'"></span>
      }
    </div>
    <span class="text-muted-foreground shrink-0 text-xs tabular-nums">{{ reloj(momento()) }} / {{ reloj(duracion()) }}</span>
  `,
})
export class Reproductor {
  readonly lineas = input.required<readonly Linea[]>();
  readonly duracion = input.required<number>();
  readonly semilla = input('');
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
