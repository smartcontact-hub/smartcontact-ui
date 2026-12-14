/**
 * El contrato entre el Supervisor (la página que aloja) y el monitor de BI (lo que va dentro del iframe). Dos mensajes
 * por `postMessage`, en JSON plano: es lo único que BI tiene que respetar, use el código que use. Detalle en
 * `docs/handoff-ley-sac-bi.md`.
 *
 *   monitor → Supervisor   { type: 'sc-embed:height', height }   alto del contenido en px, cada vez que cambia
 *   Supervisor → monitor   { type: 'sc-embed:theme', mode }      'light' | 'dark'
 *
 * Exportar y las definiciones de los indicadores viven dentro del monitor, anclados a lo suyo (el botón en el panel de
 * la tabla, un tooltip junto a cada indicador): no necesitan al Supervisor (DD-290).
 */
export type ScEmbedMessage =
  | { readonly type: 'sc-embed:height'; readonly height: number }
  | { readonly type: 'sc-embed:theme'; readonly mode: 'light' | 'dark' };

export const isScEmbedMessage = (data: unknown): data is ScEmbedMessage =>
  typeof data === 'object' && data !== null && typeof (data as { type?: unknown }).type === 'string' &&
  (data as { type: string }).type.startsWith('sc-embed:');
