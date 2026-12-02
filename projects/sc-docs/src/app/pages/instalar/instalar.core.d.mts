/** Tipos de la guía «Instalar» (la lógica vive en `instalar.core.mjs`). */

export interface BloqueCodigo {
  /** Una frase que va justo antes de este bloque (otra vía, otro fichero). */
  readonly antes?: string;
  readonly lenguaje: string;
  /** El fichero donde va, si es uno concreto (`app.config.ts`). */
  readonly fichero?: string;
  readonly codigo: string;
}

export interface PasoInstalar {
  readonly id: string;
  readonly titulo: string;
  readonly texto: string;
  readonly bloques: readonly BloqueCodigo[];
  readonly despues?: string;
  readonly segun?: { readonly titulo: string; readonly items: readonly string[] };
}

export interface TrampaInstalar {
  readonly sintoma: string;
  readonly arreglo: string;
}

export interface GuiaInstalar {
  readonly titulo: string;
  /** La última versión publicada («1.1.0»). */
  readonly version: string;
  readonly entradilla: string;
  readonly nota: string;
  readonly pasos: readonly PasoInstalar[];
  readonly trampas: readonly TrampaInstalar[];
}

export const RELEASES: string;
export const PAQUETES: readonly { readonly nombre: string; readonly fichero: string; readonly que: string }[];

export function guiaInstalar(opciones: {
  readonly version: string;
  readonly peers: Readonly<Record<string, string>>;
}): GuiaInstalar;

export function guiaInstalarMd(guia: GuiaInstalar, opciones: { readonly sitio: string; readonly fecha: string }): string;

export function guiaInstalarResumen(guia: GuiaInstalar, version: string): string;
