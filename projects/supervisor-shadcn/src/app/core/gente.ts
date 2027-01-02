import { computed, inject, Injectable } from '@angular/core';
import type { Agent } from '@features/admin/agents/data/agents-data';
import { AgentsStore } from '@features/admin/agents/state/agents.store';
import { LabelsStore } from '@features/admin/labels/state/labels.store';
import type { User } from '@features/admin/users/data/users-data';
import { UsersStore } from '@features/admin/users/state/users.store';

import { Mundo } from './mundo';

/** Qué puede hacer cada uno. Hoy son dos listas (usuarios y agentes) con permisos sueltos; aquí, una persona y un papel. */
export type Papel = 'atiende' | 'consulta' | 'supervisa' | 'administra';
export const PAPELES: Readonly<Record<Papel, { nombre: string; ayuda: string }>> = {
  atiende: { nombre: 'Atiende', ayuda: 'Habla con clientes. No entra en el panel.' },
  consulta: { nombre: 'Consulta', ayuda: 'Ve conversaciones y análisis. No cambia nada.' },
  supervisa: { nombre: 'Supervisa', ayuda: 'Mueve gente entre grupos, escucha llamadas y cambia horarios.' },
  administra: { nombre: 'Administra', ayuda: 'Todo lo anterior, más dar de alta y quitar accesos.' },
};
const DE_USUARIO: Readonly<Record<string, Papel>> = { superadmin: 'administra', admin: 'administra', supervisorOnline: 'supervisa', supervisorOffline: 'consulta' };

export interface Persona {
  readonly clave: string;
  readonly nombre: string;
  readonly correo: string;
  readonly papel: Papel;
  readonly activa: boolean;
  readonly colas: readonly number[];
  readonly etiquetas: readonly number[];
  readonly agente: Agent | null;
  readonly usuario: User | null;
}

@Injectable({ providedIn: 'root' })
export class Gente {
  private readonly mundo = inject(Mundo);
  readonly agentes = inject(AgentsStore);
  readonly usuarios = inject(UsersStore);
  readonly etiquetas = inject(LabelsStore);

  /** Quien está en las dos listas con el mismo correo es una sola persona. */
  readonly todas = computed<readonly Persona[]>(() => {
    const panel = new Map(this.usuarios.users().map((u) => [u.email.toLowerCase(), u]));
    const papel = (u: User) => DE_USUARIO[u.type] ?? 'consulta';
    const atienden = this.agentes.agents().map((a): Persona => {
      const usuario = panel.get((a.email ?? '').toLowerCase()) ?? null;
      if (usuario) panel.delete(usuario.email.toLowerCase());
      return { clave: String(a.id), nombre: a.name, correo: a.email ?? '', papel: usuario ? papel(usuario) : 'atiende', activa: a.status === 'active', colas: this.mundo.colasDe(a.id), etiquetas: a.labels ?? [], agente: a, usuario };
    });
    return [...atienden, ...[...panel.values()].map((u): Persona => ({ clave: `u${u.id}`, nombre: u.name, correo: u.email, papel: papel(u), activa: u.status === 'active', colas: [], etiquetas: [], agente: null, usuario: u }))];
  });
  persona = (clave: string): Persona | null => this.todas().find((p) => p.clave === clave) ?? null;
  static tipoDe = (p: Papel): User['type'] => (p === 'administra' ? 'superadmin' : p === 'supervisa' ? 'supervisorOnline' : 'supervisorOffline') as User['type'];
}
