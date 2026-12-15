/** Tipos de las fichas que no son de un componente (la lista vive en `fichas.core.mjs`). */
export const RUTA_DE_FICHA: Readonly<Record<string, string>>;
export function rutaDeFicha(ficha: string): string;
export function tieneHistorias(ficha: string): boolean;
