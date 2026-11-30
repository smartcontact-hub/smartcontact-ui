import type { RequestOrigin, RequestTag } from '../../data/seed';

/**
 * Estado del filtro «Request type» (Figma «Para desarrollo / Recorrido y reglas del filtro», 2404:35544):
 *   · `origins` → orígenes encendidos: ninguno (de inicio), IA, Agente o los dos. Sin ninguno, no se filtra.
 *   · `types`   → UNA lista de tipos para los dos orígenes. Vacía = sin filtro.
 */
export interface RequestTypeFilter {
  readonly origins: readonly RequestOrigin[];
  readonly types: readonly string[];
}

export const ORIGINS: readonly RequestOrigin[] = ['ai', 'agent'];
export const ORIGIN_LABEL: Readonly<Record<RequestOrigin, string>> = { ai: 'AI', agent: 'Agent' };

/** «Vacío»: el origen no puso ningún tipo; cuenta como un tipo más. */
export const EMPTY_TYPE = 'Empty';

export const DEFAULT_REQUEST_TYPE_FILTER: RequestTypeFilter = { origins: [], types: [] };

/**
 * El filtro solo actúa con algún origen encendido Y algún tipo marcado: sin origen no se filtra. Es la regla de
 * `docs/cuscare-request-type-match.md` (2026-10-06), la misma que sigue `projects/cuscare`.
 */
export const isRequestTypeActive = (f: RequestTypeFilter | undefined): boolean =>
  !!f && f.origins.length > 0 && f.types.length > 0;

/** ¿Ese origen puso ese tipo? «Vacío» = ese origen no puso ninguno. */
function hasType(tags: readonly RequestTag[], origin: RequestOrigin, type: string): boolean {
  const from = tags.filter((t) => t.origin === origin);
  return type === EMPTY_TYPE ? from.length === 0 : from.some((t) => t.label === type);
}

/**
 * ¿El ticket pasa el filtro? Cada origen encendido tiene que haber puesto ALGUNO de los tipos marcados, no
 * necesariamente el mismo: O dentro de cada origen, Y entre orígenes.
 *   · solo IA      → la IA puso alguno de los tipos, diga lo que diga el agente;
 *   · solo Agente  → lo mismo con el agente;
 *   · los dos      → la IA puso alguno Y el agente puso alguno. IA Refund con Agente Unsubscription sale;
 *                    IA Refund con Agente Spam, no.
 *
 * La tabla del contrato pasa por esta función y por la de `projects/cuscare` en
 * `scripts/__tests__/cuscare-request-type.test.mjs`: las dos apps publican la misma regla.
 */
export function matchesRequestType(tags: readonly RequestTag[], f: RequestTypeFilter | undefined): boolean {
  if (!f || !isRequestTypeActive(f)) return true;
  return f.origins.every((o) => f.types.some((type) => hasType(tags, o, type)));
}
