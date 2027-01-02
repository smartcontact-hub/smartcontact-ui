import { Component, input, linkedSignal, model } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ScCustomModalComponent } from '@smartcontact-hub/components';
import { ScIconComponent } from '@smartcontact-hub/icons';

import { ESTADO, fechaCorta, type Pieza } from './galeria';

/**
 * El detalle de una pieza: la captura entera, todas sus pantallas y lo que la tarjeta no cuenta (en qué quedó, qué se
 * toca, de dónde sale, las versiones de antes). Tiene dirección propia (`/lab?ver=<id>`), para mandarla.
 */
@Component({
  selector: 'app-lab-detalle',
  imports: [RouterLink, ScCustomModalComponent, ScIconComponent],
  templateUrl: './lab-detalle.component.html',
  styleUrl: './lab-detalle.component.scss',
})
export class LabDetalleComponent {
  readonly visible = model(false);
  readonly pieza = input<Pieza | null>(null);

  protected readonly estado = ESTADO;
  protected readonly fecha = fechaCorta;
  /** Vuelve a la primera al cambiar de pieza. */
  protected readonly vista = linkedSignal({ source: this.pieza, computation: () => 0 });
}
