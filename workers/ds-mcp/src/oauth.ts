/**
 * La puerta: OAuth 2.1 con registro dinámico y PKCE, que es lo que piden ChatGPT y Claude a un MCP remoto con acceso
 * restringido (ninguno de los dos acepta una clave puesta a mano). Quien conecta ve una página con un solo campo, el
 * CÓDIGO DE ACCESO que le ha dado el equipo; con él, el cliente recibe sus credenciales y no vuelve a preguntar.
 *
 * Sin almacenamiento: cada credencial (el registro del cliente, el código de autorización, el token de acceso y el de
 * renovación) es un JSON firmado con HMAC-SHA-256 con el secreto `FIRMA`. Así no hace falta KV ni base de datos, y:
 *   · cambiar `CODIGO_ACCESO` corta a todos (cada credencial lleva la «generación» del código con que se emitió);
 *   · cambiar `FIRMA` invalida todo lo emitido, registros incluidos.
 * Lo que se pierde sin estado: un código de autorización no se puede gastar UNA sola vez. Lo cubren su vida de cinco
 * minutos y PKCE: sin el `code_verifier`, que nunca sale del cliente, el código no vale nada.
 *
 * Normas: OAuth 2.1 (borrador), RFC 7591 (registro), RFC 7636 (PKCE), RFC 8414 (metadatos del servidor), RFC 9728
 * (metadatos del recurso) y RFC 8707 (`resource`), como las pide la especificación de autorización de MCP.
 */

export interface Limite {
  limit(opciones: { key: string }): Promise<{ success: boolean }>;
}

export interface EnvAuth {
  FIRMA: string;
  CODIGO_ACCESO: string;
  LIMITE_ACCESO?: Limite;
}

/** Lo que lleva dentro una credencial firmada (cada tipo usa los suyos). */
interface Credencial {
  typ?: string;
  exp?: number;
  iat?: number;
  /** cli: sus direcciones de vuelta; cod: la dirección de vuelta */
  r?: unknown;
  /** cli: su nombre */
  n?: unknown;
  /** la generación del código de acceso */
  g?: unknown;
  /** el cliente (hash de su client_id) */
  c?: unknown;
  /** cod: el code_challenge de PKCE */
  ch?: unknown;
  aud?: unknown;
}

const MIN = 60;
const VIDA = { codigo: 5 * MIN, acceso: 60 * MIN, renovacion: 90 * 24 * 60 * MIN };

// ── Firmar y comprobar ─────────────────────────────────────────────────────────────────────────

const enc = new TextEncoder();
const dec = new TextDecoder();

export function b64url(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function deB64url(s: string): Uint8Array<ArrayBuffer> {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));
  const out = new Uint8Array(new ArrayBuffer(b.length));
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out;
}

const claves = new Map<string, Promise<CryptoKey>>();
function clave(secreto: string): Promise<CryptoKey> {
  let k = claves.get(secreto);
  if (!k) {
    k = crypto.subtle.importKey('raw', enc.encode(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign', 'verify']);
    claves.set(secreto, k);
  }
  return k;
}

export async function firmar(datos: Credencial, secreto: string): Promise<string> {
  const cuerpo = b64url(enc.encode(JSON.stringify(datos)));
  const firma = new Uint8Array(await crypto.subtle.sign('HMAC', await clave(secreto), enc.encode(cuerpo)));
  return `${cuerpo}.${b64url(firma)}`;
}

/** El contenido de una credencial si la firma es buena, es del tipo pedido y no ha caducado; si no, null. */
export async function comprobar(token: string, secreto: string, tipo: string): Promise<Credencial | null> {
  const [cuerpo, firma, ...resto] = String(token).split('.');
  if (!cuerpo || !firma || resto.length) return null;
  let ok = false;
  try {
    ok = await crypto.subtle.verify('HMAC', await clave(secreto), deB64url(firma), enc.encode(cuerpo));
  } catch {
    return null;
  }
  if (!ok) return null;
  let datos: Credencial;
  try {
    datos = JSON.parse(dec.decode(deB64url(cuerpo))) as Credencial;
  } catch {
    return null;
  }
  if (datos.typ !== tipo) return null;
  if (typeof datos.exp === 'number' && datos.exp < ahora()) return null;
  return datos;
}

const ahora = () => Math.floor(Date.now() / 1000);

async function sha256(texto: string): Promise<string> {
  return b64url(new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(texto))));
}

/** La generación del código de acceso: cambia si cambia el código, sin dejar ver el código. */
async function generacion(env: EnvAuth): Promise<string> {
  return (await firmar({ typ: 'gen', g: env.CODIGO_ACCESO }, env.FIRMA)).split('.')[1].slice(0, 16);
}

/** Compara sin filtrar por el tiempo cuánto se parecen. */
async function igualesSeguro(a: string, b: string): Promise<boolean> {
  const [x, y] = await Promise.all([sha256(a), sha256(b)]);
  let d = x.length ^ y.length;
  for (let i = 0; i < Math.min(x.length, y.length); i++) d |= x.charCodeAt(i) ^ y.charCodeAt(i);
  return d === 0;
}

// ── Respuestas ─────────────────────────────────────────────────────────────────────────────────

export const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
  'Access-Control-Allow-Headers': 'Authorization, Content-Type, Mcp-Protocol-Version, Mcp-Session-Id, Last-Event-ID',
  'Access-Control-Expose-Headers': 'WWW-Authenticate, Mcp-Session-Id',
  'Access-Control-Max-Age': '86400',
};

export function json(cuerpo: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(cuerpo), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', ...CORS, ...extra },
  });
}

const errorOAuth = (error: string, descripcion: string, status = 400) => json({ error, error_description: descripcion }, status);

// ── Metadatos ──────────────────────────────────────────────────────────────────────────────────

export const recurso = (origen: string) => `${origen}/mcp`;

export function metadatosRecurso(origen: string) {
  return {
    resource: recurso(origen),
    authorization_servers: [origen],
    scopes_supported: ['ds'],
    bearer_methods_supported: ['header'],
    resource_name: 'Design System de SmartContact',
  };
}

export function metadatosServidor(origen: string) {
  return {
    issuer: origen,
    authorization_endpoint: `${origen}/authorize`,
    token_endpoint: `${origen}/token`,
    registration_endpoint: `${origen}/register`,
    response_types_supported: ['code'],
    response_modes_supported: ['query'],
    grant_types_supported: ['authorization_code', 'refresh_token'],
    code_challenge_methods_supported: ['S256'],
    token_endpoint_auth_methods_supported: ['none'],
    scopes_supported: ['ds'],
    authorization_response_iss_parameter_supported: true,
  };
}

/** Lo que devuelve `/mcp` sin credencial válida: el 401 que dice dónde están los metadatos (RFC 9728 §5.1). */
export function sinAutorizar(origen: string, conToken: boolean): Response {
  const partes = [`resource_metadata="${origen}/.well-known/oauth-protected-resource"`, 'scope="ds"'];
  if (conToken) partes.unshift('error="invalid_token"');
  return json(
    { jsonrpc: '2.0', id: null, error: { code: -32001, message: 'Hace falta conectar con el código de acceso.' } },
    401,
    { 'WWW-Authenticate': `Bearer ${partes.join(', ')}` },
  );
}

// ── Registro dinámico (RFC 7591) ───────────────────────────────────────────────────────────────

const urlValida = (u: unknown): u is string => {
  if (typeof u !== 'string' || u.length > 500) return false;
  try {
    const url = new URL(u);
    if (url.hash) return false;
    return url.protocol === 'https:' || (url.protocol === 'http:' && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(url.hostname));
  } catch {
    return false;
  }
};

export async function registrar(peticion: Request, env: EnvAuth): Promise<Response> {
  let cuerpo: { redirect_uris?: unknown; client_name?: unknown };
  try {
    cuerpo = (await peticion.json()) as { redirect_uris?: unknown; client_name?: unknown };
  } catch {
    return errorOAuth('invalid_client_metadata', 'El cuerpo no es JSON.');
  }
  const uris = cuerpo.redirect_uris;
  if (!Array.isArray(uris) || !uris.length || uris.length > 5 || !uris.every(urlValida)) {
    return errorOAuth('invalid_redirect_uri', 'Hace falta `redirect_uris`: de una a cinco direcciones https (o http a localhost).');
  }
  const nombre = typeof cuerpo.client_name === 'string' ? cuerpo.client_name.slice(0, 80) : null;
  const emitido = ahora();
  const clientId = await firmar({ typ: 'cli', r: uris, n: nombre, iat: emitido }, env.FIRMA);
  return json(
    {
      client_id: clientId,
      client_id_issued_at: emitido,
      client_name: nombre ?? undefined,
      redirect_uris: uris,
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
      scope: 'ds',
    },
    201,
  );
}

// ── Autorizar: la página del código de acceso ──────────────────────────────────────────────────

interface Pedido {
  client_id: string;
  redirect_uri: string;
  state: string;
  code_challenge: string;
  code_challenge_method: string;
  scope: string;
  resource: string;
  response_type: string;
}

const CAMPOS: (keyof Pedido)[] = ['client_id', 'redirect_uri', 'state', 'code_challenge', 'code_challenge_method', 'scope', 'resource', 'response_type'];

function pedidoDe(datos: URLSearchParams | FormData): Pedido {
  const p = {} as Pedido;
  for (const c of CAMPOS) p[c] = String(datos.get(c) ?? '');
  return p;
}

const html = (t: string) => t.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** Una página sola, sin recursos de fuera; los colores son los del DS (slate y el azul de marca), escritos aquí porque
 *  esta página no carga el tema. */
function pagina(titulo: string, cuerpo: string, status = 200): Response {
  const doc = `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex"><title>${html(titulo)}</title>
<style>
  :root { color-scheme: light dark; --fondo: #f7f8fa; --caja: #fff; --texto: #181d26; --apoyo: #5b6474; --borde: #d5dae1; --marca: #1d3a6e; --error: #b42318; }
  @media (prefers-color-scheme: dark) { :root { --fondo: #09090b; --caja: #18181b; --texto: #fafafa; --apoyo: #a1a1aa; --borde: #3f3f46; --marca: #7aa2e3; --error: #f97066; } }
  * { box-sizing: border-box; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: var(--fondo); color: var(--texto); font: 14px/20px Inter, system-ui, -apple-system, "Segoe UI", sans-serif; }
  main { width: min(392px, calc(100vw - 28px)); background: var(--caja); border: 1px solid var(--borde); border-radius: 8px; padding: 28px; }
  h1 { font-size: 18px; line-height: 24px; font-weight: 600; margin: 0 0 7px; }
  p { margin: 0 0 21px; color: var(--apoyo); }
  label { display: block; font-weight: 600; margin-bottom: 7px; }
  input { width: 100%; height: 35px; padding: 0 10.5px; border: 1px solid var(--borde); border-radius: 6px; background: var(--caja); color: var(--texto); font: inherit; }
  input:focus-visible, button:focus-visible { outline: 2px solid var(--marca); outline-offset: 2px; }
  .error { color: var(--error); margin: 7px 0 0; font-size: 12px; line-height: 18px; }
  button { margin-top: 28px; width: 100%; height: 35px; border: 0; border-radius: 6px; background: var(--marca); color: var(--caja); font: inherit; font-weight: 600; cursor: pointer; }
</style></head>
<body><main>${cuerpo}</main></body></html>`;
  return new Response(doc, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Frame-Options': 'DENY',
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'",
      'Referrer-Policy': 'no-referrer',
    },
  });
}

function formulario(p: Pedido, cliente: string | null, error: string | null): Response {
  const ocultos = CAMPOS.map((c) => `<input type="hidden" name="${c}" value="${html(p[c])}">`).join('');
  const quien = cliente ? `«${html(cliente)}» quiere` : 'Una aplicación quiere';
  return pagina(
    'Conectar con el Design System',
    `<h1>Conectar con el Design System de SmartContact</h1>
<p>${quien} consultar los componentes, los tokens y las reglas del DS. Escribe el código de acceso que te ha dado el equipo.</p>
<form method="post" action="/authorize">${ocultos}
<label for="codigo">Código de acceso</label>
<input id="codigo" name="codigo" type="password" autocomplete="off" required autofocus${error ? ' aria-invalid="true" aria-describedby="codigo-error"' : ''}>
${error ? `<p id="codigo-error" class="error" role="alert">${html(error)}</p>` : ''}
<button type="submit">Conectar</button>
</form>`,
    error ? 401 : 200,
  );
}

async function clienteDe(p: Pedido, env: EnvAuth): Promise<{ nombre: string | null } | string> {
  const cli = await comprobar(p.client_id, env.FIRMA, 'cli');
  if (!cli) return 'Esta aplicación no está registrada en este servidor (o se registró con otra firma). Vuelve a añadir el conector.';
  if (!Array.isArray(cli.r) || !cli.r.includes(p.redirect_uri)) return 'La dirección de vuelta no es la que registró la aplicación.';
  return { nombre: typeof cli.n === 'string' ? cli.n : null };
}

function volver(p: Pedido, origen: string, params: Record<string, string>): Response {
  const url = new URL(p.redirect_uri);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  if (p.state) url.searchParams.set('state', p.state);
  url.searchParams.set('iss', origen);
  return new Response(null, { status: 302, headers: { Location: url.toString(), 'Cache-Control': 'no-store' } });
}

export async function autorizar(peticion: Request, env: EnvAuth, origen: string): Promise<Response> {
  const esPost = peticion.method === 'POST';
  const datos = esPost ? await peticion.formData() : new URL(peticion.url).searchParams;
  const p = pedidoDe(datos);
  const cliente = await clienteDe(p, env);
  // Sin cliente ni dirección de vuelta fiables no se redirige a ningún sitio: se dice aquí (OAuth 2.1 §4.1.2.1).
  if (typeof cliente === 'string') return pagina('No se puede conectar', `<h1>No se puede conectar</h1><p>${html(cliente)}</p>`, 400);
  if (p.response_type !== 'code') return volver(p, origen, { error: 'unsupported_response_type' });
  if (!p.code_challenge || p.code_challenge_method !== 'S256') {
    return volver(p, origen, { error: 'invalid_request', error_description: 'Hace falta PKCE con S256.' });
  }
  if (p.resource && p.resource !== recurso(origen) && p.resource !== origen) {
    return volver(p, origen, { error: 'invalid_target', error_description: 'Este servidor solo autoriza su propio /mcp.' });
  }
  if (!esPost) return formulario(p, cliente.nombre, null);

  if (env.LIMITE_ACCESO) {
    const { success } = await env.LIMITE_ACCESO.limit({ key: peticion.headers.get('CF-Connecting-IP') ?? 'local' });
    if (!success) return formulario(p, cliente.nombre, 'Demasiados intentos. Espera un minuto y vuelve a probar.');
  }
  const codigo = String((datos as FormData).get('codigo') ?? '');
  if (!(await igualesSeguro(codigo.trim(), env.CODIGO_ACCESO))) {
    return formulario(p, cliente.nombre, 'Ese código no es el de acceso. Pídeselo a quien te pasó la dirección.');
  }
  const code = await firmar(
    {
      typ: 'cod',
      c: await sha256(p.client_id),
      r: p.redirect_uri,
      ch: p.code_challenge,
      aud: recurso(origen),
      g: await generacion(env),
      exp: ahora() + VIDA.codigo,
    },
    env.FIRMA,
  );
  return volver(p, origen, { code });
}

// ── Token ──────────────────────────────────────────────────────────────────────────────────────

async function emitir(env: EnvAuth, cliente: string, aud: string): Promise<Response> {
  const g = await generacion(env);
  const [acceso, renovacion] = await Promise.all([
    firmar({ typ: 'acc', c: cliente, aud, g, exp: ahora() + VIDA.acceso }, env.FIRMA),
    firmar({ typ: 'ref', c: cliente, aud, g, exp: ahora() + VIDA.renovacion }, env.FIRMA),
  ]);
  return json({ access_token: acceso, token_type: 'Bearer', expires_in: VIDA.acceso, refresh_token: renovacion, scope: 'ds' }, 200, { Pragma: 'no-cache' });
}

export async function token(peticion: Request, env: EnvAuth, origen: string): Promise<Response> {
  const tipo = peticion.headers.get('Content-Type') ?? '';
  let datos: URLSearchParams;
  try {
    datos = tipo.includes('application/json')
      ? new URLSearchParams(Object.entries((await peticion.json()) as Record<string, string>).map(([k, v]) => [k, String(v)]))
      : new URLSearchParams(await peticion.text());
  } catch {
    return errorOAuth('invalid_request', 'Cuerpo ilegible.');
  }
  const g = await generacion(env);
  const clientId = datos.get('client_id') ?? '';
  if (clientId && !(await comprobar(clientId, env.FIRMA, 'cli'))) return errorOAuth('invalid_client', 'Cliente desconocido.', 401);

  if (datos.get('grant_type') === 'authorization_code') {
    const cod = await comprobar(datos.get('code') ?? '', env.FIRMA, 'cod');
    if (!cod || cod.g !== g) return errorOAuth('invalid_grant', 'El código de autorización no vale o ha caducado.');
    if (!clientId || cod.c !== (await sha256(clientId))) return errorOAuth('invalid_grant', 'El código es de otro cliente.');
    if (cod.r !== datos.get('redirect_uri')) return errorOAuth('invalid_grant', 'La dirección de vuelta no coincide.');
    const verificador = datos.get('code_verifier') ?? '';
    if (!/^[A-Za-z0-9._~-]{43,128}$/.test(verificador) || (await sha256(verificador)) !== cod.ch) {
      return errorOAuth('invalid_grant', 'PKCE: el `code_verifier` no corresponde.');
    }
    const res = datos.get('resource');
    if (res && res !== recurso(origen) && res !== origen) return errorOAuth('invalid_target', 'Este servidor solo emite para su /mcp.');
    return emitir(env, String(cod.c), recurso(origen));
  }
  if (datos.get('grant_type') === 'refresh_token') {
    const ref = await comprobar(datos.get('refresh_token') ?? '', env.FIRMA, 'ref');
    if (!ref || ref.g !== g) return errorOAuth('invalid_grant', 'La renovación no vale: vuelve a conectar con el código de acceso.');
    if (clientId && ref.c !== (await sha256(clientId))) return errorOAuth('invalid_grant', 'La renovación es de otro cliente.');
    return emitir(env, String(ref.c), String(ref.aud));
  }
  return errorOAuth('unsupported_grant_type', 'Solo `authorization_code` y `refresh_token`.');
}

/** ¿Trae la petición a `/mcp` un token de acceso vigente para este recurso? */
export async function autorizado(peticion: Request, env: EnvAuth, origen: string): Promise<boolean | 'sin-token'> {
  const cabecera = peticion.headers.get('Authorization') ?? '';
  const m = /^Bearer\s+(\S+)$/i.exec(cabecera);
  if (!m) return 'sin-token';
  const acc = await comprobar(m[1], env.FIRMA, 'acc');
  return !!acc && acc.g === (await generacion(env)) && acc.aud === recurso(origen);
}
