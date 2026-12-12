/**
 * MCP del Design System de SmartContact: un servidor MCP remoto para que un chat (ChatGPT, Claude) genere y revise UI
 * con los componentes, tokens y reglas del DS, sin acceso al repo.
 *
 *   /mcp                                       el servidor MCP (con token)
 *   /.well-known/oauth-protected-resource      quién autoriza (RFC 9728)
 *   /.well-known/oauth-authorization-server    cómo se autoriza (RFC 8414)
 *   /register · /authorize · /token            OAuth con el código de acceso (ver `oauth.ts`)
 *   /                                          una página que dice qué es y cómo se conecta
 *
 * El contenido no viaja en el Worker: lo LEE de la doc publicada (`<SITIO>/ia/ds-mcp.json`, que escribe
 * `scripts/ds-mcp-datos.mjs` en cada build de sc-docs) y lo guarda unos minutos. Publicar la doc lo pone al día.
 */
import type { Contexto } from './herramientas.ts';
import { manejarMcp } from './mcp.ts';
import { autorizado, autorizar, CORS, json, metadatosRecurso, metadatosServidor, registrar, sinAutorizar, token, type EnvAuth, type Limite } from './oauth.ts';
import type { Datos } from './tipos.ts';
import { indices } from './validar.ts';

interface Env extends EnvAuth {
  /** De dónde lee el contenido: la doc publicada (o la preview de su rama). */
  SITIO: string;
  LIMITE?: Limite;
}

const FRESCO_MS = 5 * 60 * 1000;
let cache: { ctx: Contexto; hasta: number; sitio: string } | null = null;

async function contexto(env: Env): Promise<Contexto> {
  if (cache && cache.sitio === env.SITIO && cache.hasta > Date.now()) return cache.ctx;
  try {
    const r = await fetch(`${env.SITIO.replace(/\/$/, '')}/ia/ds-mcp.json`, { headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error(`la doc respondió ${r.status}`);
    const datos = (await r.json()) as Datos;
    if (!Array.isArray(datos.componentes) || !datos.tokens) throw new Error('el JSON no tiene la forma esperada');
    cache = { ctx: { datos, ix: indices(datos) }, hasta: Date.now() + FRESCO_MS, sitio: env.SITIO };
    return cache.ctx;
  } catch (e) {
    // Con la doc caída, mejor lo de hace un rato que nada.
    if (cache && cache.sitio === env.SITIO) return cache.ctx;
    throw e;
  }
}

function portada(origen: string): Response {
  const texto = [
    'Design System de SmartContact · servidor MCP',
    '',
    `Dirección del conector: ${origen}/mcp`,
    'Autenticación: OAuth (pide el código de acceso al conectar).',
    '',
    'Herramientas: guia, buscar_componente, componente, patron, plantilla, tokens, validar.',
  ].join('\n');
  return new Response(texto, { headers: { 'Content-Type': 'text/plain; charset=utf-8', ...CORS } });
}

export default {
  async fetch(peticion: Request, env: Env): Promise<Response> {
    const url = new URL(peticion.url);
    const origen = url.origin;
    const ruta = url.pathname.replace(/\/+$/, '') || '/';
    if (peticion.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });

    if (!env.FIRMA || !env.CODIGO_ACCESO) {
      return json({ error: 'server_error', error_description: 'Faltan los secretos FIRMA y CODIGO_ACCESO (wrangler secret put).' }, 503);
    }

    if (ruta.startsWith('/.well-known/oauth-protected-resource')) return json(metadatosRecurso(origen));
    if (ruta.startsWith('/.well-known/oauth-authorization-server') || ruta.startsWith('/.well-known/openid-configuration')) {
      return json(metadatosServidor(origen));
    }

    // Freno por IP para todo lo que hace trabajo.
    if (env.LIMITE && ['/register', '/token', '/mcp'].includes(ruta)) {
      const { success } = await env.LIMITE.limit({ key: peticion.headers.get('CF-Connecting-IP') ?? 'local' });
      if (!success) return json({ error: 'demasiadas', error_description: 'Demasiadas peticiones: espera un minuto.' }, 429, { 'Retry-After': '60' });
    }

    if (ruta === '/register' && peticion.method === 'POST') return registrar(peticion, env);
    if (ruta === '/authorize' && (peticion.method === 'GET' || peticion.method === 'POST')) return autorizar(peticion, env, origen);
    if (ruta === '/token' && peticion.method === 'POST') return token(peticion, env, origen);

    if (ruta === '/mcp') {
      const ok = await autorizado(peticion, env, origen);
      if (ok !== true) return sinAutorizar(origen, ok === false);
      return manejarMcp(peticion, () => contexto(env));
    }

    if (ruta === '/' && peticion.method === 'GET') return portada(origen);
    return json({ error: 'no-encontrado' }, 404);
  },
};
