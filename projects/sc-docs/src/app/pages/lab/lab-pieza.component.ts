import { Component, booleanAttribute, computed, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ScIconComponent } from '@smartcontact-hub/icons';

import { ESTADO, fechaCorta, type Pieza } from './galeria';

/**
 * Una pieza del Lab: su pantalla, grande y de verdad, y lo justo para reconocerla.
 *
 * La tarjeta entera abre la pantalla que se está viendo. Cuando hay varias, sus nombres van debajo: pasar por uno
 * enseña su captura y pulsarlo la abre. Lo que no cabe en una línea (por qué, historial, Figma) está en «Detalles».
 */
@Component({
  selector: 'app-lab-pieza',
  imports: [RouterLink, ScIconComponent],
  templateUrl: './lab-pieza.component.html',
  styleUrl: './lab-pieza.component.scss',
  host: {
    '[attr.data-forma]': 'forma()',
  },
})
export class LabPiezaComponent {
  readonly pieza = input.required<Pieza>();
  /** `portada`, a todo el ancho con el texto al lado; `grande`, la primera de un tema; `normal`, el resto. */
  readonly forma = input<'portada' | 'grande' | 'normal'>('normal');
  /** Lo que se ve al entrar se descarga sin esperar. */
  readonly primera = input(false, { transform: booleanAttribute });

  readonly detalles = output<void>();

  protected readonly estado = ESTADO;
  protected readonly fecha = fechaCorta;

  /** La pantalla por la que se pasa; sin ninguna, se ve la primera, que es la que abre la tarjeta. */
  protected readonly mirada = signal<number | null>(null);
  /** La que se enseña, y hasta cuál se ha mirado: las demás capturas no se descargan hasta pasar por ellas. */
  protected readonly vista = computed(() => this.mirada() ?? 0);
  protected readonly pedidas = signal<ReadonlySet<number>>(new Set([0]));
  protected readonly pantalla = computed(() => this.pieza().pantallas[this.vista()] ?? this.pieza().pantallas[0]);
  protected readonly varias = computed(() => this.pieza().pantallas.length > 1);
  /** En la portada hay sitio para las demás pantallas en miniatura, en vez de solo sus nombres. */
  protected readonly enMinis = computed(() => {
    const { pantallas } = this.pieza();
    return this.forma() === 'portada' && pantallas.length > 2 && pantallas.every((s) => s.captura);
  });

  protected mirar(i: number): void {
    this.pedidas.update((s) => (s.has(i) ? s : new Set([...s, i])));
    this.mirada.set(i);
  }
}
