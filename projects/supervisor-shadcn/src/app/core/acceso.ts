import { inject, Injectable } from '@angular/core';

import { Confirmar } from './confirmar';
import { type Persona, Gente } from './gente';
import { Historial } from './historial';
import { Mundo } from './mundo';

/** Quitar y devolver el acceso. Si no deja a nadie colgado se hace al momento; si lo deja, antes dice a quién. */
@Injectable({ providedIn: 'root' })
export class Acceso {
  private readonly gente = inject(Gente);
  private readonly mundo = inject(Mundo);
  private readonly confirmar = inject(Confirmar);
  private readonly historial = inject(Historial);

  async cambia(p: Persona): Promise<void> {
    if (p.activa) {
      const hablando = p.agente && this.mundo.equipo().find((e) => e.persona.id === p.agente?.id)?.presencia === 'hablando';
      const activos = new Set(this.mundo.personas().filter((x) => x.status === 'active').map((x) => x.id));
      const sinNadie = p.agente ? p.colas.filter((c) => this.mundo.personasDe(c).every((id) => id === p.agente?.id || !activos.has(id))).map((c) => this.mundo.nombreDeCola(c).split(',')[0]) : [];
      if (hablando || sinNadie.length) {
        const si = await this.confirmar.pide({
          titulo: `Quitar el acceso a ${p.nombre}`,
          texto: [hablando ? 'Ahora mismo habla con un cliente y se cortará.' : '', sinNadie.length ? `${sinNadie.length === 1 ? 'Este grupo se queda' : 'Estos grupos se quedan'} sin nadie.` : ''].filter(Boolean).join(' '),
          afecta: sinNadie, accion: 'Quitar el acceso', destructiva: true,
        });
        if (!si) return;
      }
    }
    const pone = (status: 'active' | 'inactive') => {
      if (p.agente) this.gente.agentes.updateAgent(p.agente.id, { status });
      if (p.usuario) this.gente.usuarios.updateUser(p.usuario.id, { status });
    };
    pone(p.activa ? 'inactive' : 'active');
    this.historial.registra('Equipo', p.activa ? `${p.nombre} ya no tiene acceso` : `${p.nombre} vuelve a tener acceso`, () => pone(p.activa ? 'active' : 'inactive'), p.activa ? 'Su historial se queda' : undefined);
  }
}
