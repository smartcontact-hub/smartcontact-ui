import { Injectable } from '@angular/core';

/** El simulador importa un servicio que traduce sus avisos. Aquí los avisos se escriben en cada pantalla. */
@Injectable({ providedIn: 'root' })
export class TranslateService {
  instant(clave: string, _valores?: unknown): string {
    return clave;
  }
}
