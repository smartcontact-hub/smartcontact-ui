import { Injectable, signal } from '@angular/core';

/** Qué fila se abrió la última vez: su nombre viaja hasta el título de la ficha y, al volver, regresa a su sitio. */
@Injectable({ providedIn: 'root' })
export class Viaje {
  readonly a = signal('');
}
