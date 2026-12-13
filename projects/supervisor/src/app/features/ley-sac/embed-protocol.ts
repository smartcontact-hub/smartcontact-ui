/**
 * El contrato entre el Supervisor (la página que aloja) y el monitor de BI (lo que va dentro del iframe). Cuatro mensajes
 * por `postMessage`, en JSON plano: es lo único que BI tiene que respetar, use el código que use. Detalle en
 * `docs/handoff-ley-sac-bi.md`.
 *
 *   monitor → Supervisor   { type: 'sc-embed:height', height }   alto del contenido en px, cada vez que cambia
 *   Supervisor → monitor   { type: 'sc-embed:theme', mode }      'light' | 'dark'
 *   Supervisor → monitor   { type: 'sc-embed:download' }         el CTA «Descargar informe» de la cabecera
 *   monitor → Supervisor   { type: 'sc-embed:definitions', title, items }   abre el modal en el Supervisor: centrado en
 *                          la pantalla y bloqueándola entera (un modal dentro del iframe se centraría en su alto)
 */
export interface ScEmbedDefinition {
  readonly term: string;
  readonly description: string;
  readonly note?: string;
}

export type ScEmbedMessage =
  | { readonly type: 'sc-embed:height'; readonly height: number }
  | { readonly type: 'sc-embed:theme'; readonly mode: 'light' | 'dark' }
  | { readonly type: 'sc-embed:download' }
  | { readonly type: 'sc-embed:definitions'; readonly title: string; readonly items: readonly ScEmbedDefinition[] };

export const isScEmbedMessage = (data: unknown): data is ScEmbedMessage =>
  typeof data === 'object' && data !== null && typeof (data as { type?: unknown }).type === 'string' &&
  (data as { type: string }).type.startsWith('sc-embed:');
