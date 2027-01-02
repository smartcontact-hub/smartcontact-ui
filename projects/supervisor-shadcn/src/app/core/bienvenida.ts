import { inject, Injectable, signal } from '@angular/core';
import { Router } from '@angular/router';

/** La bienvenida por pasos: sale sola la primera vez y se puede volver a pedir desde Ajustes. */
@Injectable({ providedIn: 'root' })
export class VerBienvenida {
  private readonly router = inject(Router);
  readonly abierta = signal(false);
  async otraVez(): Promise<void> {
    await this.router.navigateByUrl('/');
    setTimeout(() => this.abierta.set(true), 300);
  }
}
