import { Injectable, signal, type Signal } from '@angular/core';

import { createVersionedStorage } from '@core/services/local-store.factory';

/** Lo de Contact Center › General que leen otras pantallas. */
export interface ContactCenterGeneral {
  /** «Visualizar agentes de forma aleatoria»: con lo que nace un agente nuevo (DD-285). */
  readonly verAgentesAleatorio: boolean;
}

const DE_FABRICA: ContactCenterGeneral = { verAgentesAleatorio: true };

/**
 * Lo que guarda Contact Center › General (`/config/aed/servicio`) y leen otras pantallas: hoy, el orden aleatorio con
 * el que nace un agente (DD-285). Vive con los agentes, como `AgentDefaultsStore`, que escribe Contact Center › Agentes.
 * Lo demás de General sigue sin guardarse.
 */
@Injectable({ providedIn: 'root' })
export class ContactCenterGeneralStore {
  private readonly storage = createVersionedStorage<ContactCenterGeneral>({
    storageKey: 'sc-contact-center-general',
    versionKey: 'sc-contact-center-general-v',
    currentVersion: 1,
    defaults: [DE_FABRICA],
  });

  private readonly state = signal<ContactCenterGeneral>({ ...DE_FABRICA, ...this.storage.read()[0] });

  readonly valores: Signal<ContactCenterGeneral> = this.state.asReadonly();

  save(next: ContactCenterGeneral): void {
    this.state.set(next);
    this.storage.write([next]);
  }
}
