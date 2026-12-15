/**
 * El protocolo: MCP sobre HTTP «streamable», en su forma sin estado. Cada POST a `/mcp` trae un mensaje JSON-RPC (o un
 * lote, como admitía la versión 2025-03-26) y se contesta con JSON, sin flujo SSE: la especificación deja elegir JSON
 * cuando la respuesta es una sola y no hay nada que empujar después. Sin sesión (`Mcp-Session-Id`): ninguna herramienta
 * guarda nada entre llamadas.
 *
 * Versiones: la que pide el cliente si es una de las nuestras; si no, la más nueva (lo que manda la especificación).
 */
import { ejecutar, HERRAMIENTAS, INSTRUCCIONES, type Args, type Contexto } from './herramientas.ts';
import { json } from './oauth.ts';

export const VERSIONES = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
export const SERVIDOR = { name: 'smartcontact-ds', title: 'Design System de SmartContact', version: '1.0.0' };

interface Mensaje {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: { protocolVersion?: unknown; name?: unknown; arguments?: unknown };
}

const resultado = (id: Mensaje['id'], result: unknown) => ({ jsonrpc: '2.0', id, result });
const fallo = (id: Mensaje['id'], code: number, message: string) => ({ jsonrpc: '2.0', id: id ?? null, error: { code, message } });

/** Contesta un mensaje. `null` si es una notificación (no lleva respuesta). */
export async function contestar(m: Mensaje, contexto: () => Promise<Contexto>): Promise<object | null> {
  if (!m || typeof m !== 'object' || m.jsonrpc !== '2.0') return fallo(null, -32600, 'No es un mensaje JSON-RPC 2.0.');
  // Una respuesta del cliente (a una petición nuestra, que no hacemos) o una notificación: nada que contestar.
  if (typeof m.method !== 'string') return null;
  const esNotificacion = m.id === undefined;
  if (esNotificacion) return null;
  const params = m.params ?? {};
  switch (m.method) {
    case 'initialize': {
      const pedida = String(params.protocolVersion ?? '');
      return resultado(m.id, {
        protocolVersion: VERSIONES.includes(pedida) ? pedida : VERSIONES[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: SERVIDOR,
        instructions: INSTRUCCIONES,
      });
    }
    case 'ping':
      return resultado(m.id, {});
    case 'tools/list':
      return resultado(m.id, { tools: HERRAMIENTAS });
    case 'tools/call': {
      const nombre = String(params.name ?? '');
      if (!HERRAMIENTAS.some((h) => h.name === nombre)) return fallo(m.id, -32602, `Herramienta desconocida: ${nombre}`);
      const args = (params.arguments && typeof params.arguments === 'object' ? params.arguments : {}) as Args;
      let ctx: Contexto;
      try {
        ctx = await contexto();
      } catch (e) {
        return resultado(m.id, { content: [{ type: 'text', text: `No se pudo leer el contenido del DS publicado: ${(e as Error).message}. Prueba en un minuto.` }], isError: true });
      }
      const r = ejecutar(nombre, args, ctx);
      return resultado(m.id, { content: [{ type: 'text', text: r.texto }], isError: r.error ?? false });
    }
    case 'resources/list':
      return resultado(m.id, { resources: [] });
    case 'resources/templates/list':
      return resultado(m.id, { resourceTemplates: [] });
    case 'prompts/list':
      return resultado(m.id, { prompts: [] });
    default:
      return fallo(m.id, -32601, `Método no disponible: ${m.method}`);
  }
}

export async function manejarMcp(peticion: Request, contexto: () => Promise<Contexto>): Promise<Response> {
  // Sin flujo de servidor a cliente: GET (abrir SSE) y DELETE (cerrar sesión) no aplican.
  if (peticion.method !== 'POST') return json(fallo(null, -32000, 'Solo POST.'), 405, { Allow: 'POST' });
  let cuerpo: unknown;
  try {
    cuerpo = await peticion.json();
  } catch {
    return json(fallo(null, -32700, 'JSON ilegible.'), 400);
  }
  if (Array.isArray(cuerpo)) {
    if (!cuerpo.length) return json(fallo(null, -32600, 'Lote vacío.'), 400);
    const respuestas = (await Promise.all(cuerpo.map((m) => contestar(m as Mensaje, contexto)))).filter((r) => r !== null);
    return respuestas.length ? json(respuestas) : new Response(null, { status: 202 });
  }
  const r = await contestar(cuerpo as Mensaje, contexto);
  return r ? json(r) : new Response(null, { status: 202 });
}
