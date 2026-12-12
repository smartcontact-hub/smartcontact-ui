#!/usr/bin/env node
/**
 * Prueba de punta a punta del MCP del DS con un CLIENTE MCP DE VERDAD (`@modelcontextprotocol/client`, el SDK oficial):
 * descubre la autorización, se registra, pasa por la página del código de acceso, cambia el código por un token y llama
 * a las siete herramientas. Después valida el editor de Horarios del Supervisor tal cual (no debe dar ningún error) y
 * una copia con fallos plantados (debe cazarlos todos), y comprueba que la puerta se cierra: sin token, con un token
 * falsificado y con un código de acceso equivocado.
 *
 *   cd workers/ds-mcp
 *   npm i --no-save @modelcontextprotocol/client@2
 *   node probar.mjs <url del servidor> <código de acceso> [informe.md]
 *
 * Sale con 1 si algo falla. El informe (opcional) es lo que se enseña como prueba.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [servidor, codigoAcceso, informe] = process.argv.slice(2);
if (!servidor || !codigoAcceso) {
  console.error('Uso: node probar.mjs <url del servidor> <código de acceso> [informe.md]');
  process.exit(2);
}
let sdk;
try {
  sdk = await import('@modelcontextprotocol/client');
} catch {
  console.error('Falta el cliente MCP: npm i --no-save @modelcontextprotocol/client@2');
  process.exit(2);
}
const { Client, StreamableHTTPClientTransport, UnauthorizedError } = sdk;

const raiz = resolve(import.meta.dirname, '../..');
const base = servidor.replace(/\/$/, '');
const fallos = [];
const notas = [];
const ok = (cond, que) => {
  (cond ? notas : fallos).push(`${cond ? '✔' : '✘'} ${que}`);
  console.log(`${cond ? '✔' : '✘'} ${que}`);
};

// ── 1. La puerta, cerrada ──────────────────────────────────────────────────────────────────────

const sinToken = await fetch(`${base}/mcp`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' });
ok(sinToken.status === 401 && /resource_metadata=/.test(sinToken.headers.get('WWW-Authenticate') ?? ''), `sin token: ${sinToken.status} con WWW-Authenticate que dice dónde autorizar`);
const falso = await fetch(`${base}/mcp`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer eyJ0eXAiOiJhY2MifQ.Zm9v' }, body: '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' });
ok(falso.status === 401, `con un token falsificado: ${falso.status}`);

// ── 2. El cliente oficial, con OAuth ───────────────────────────────────────────────────────────

const VUELTA = 'http://localhost:47913/vuelta';
const guardado = { cliente: undefined, tokens: undefined, verificador: undefined, codigo: undefined };
let paginaVista = null;
let codigoMalo = null;

const proveedor = {
  get redirectUrl() {
    return VUELTA;
  },
  get clientMetadata() {
    return { client_name: 'Prueba del MCP del DS', redirect_uris: [VUELTA], grant_types: ['authorization_code', 'refresh_token'], response_types: ['code'], token_endpoint_auth_method: 'none' };
  },
  clientInformation: () => guardado.cliente,
  saveClientInformation: (c) => void (guardado.cliente = c),
  tokens: () => guardado.tokens,
  saveTokens: (t) => void (guardado.tokens = t),
  saveCodeVerifier: (v) => void (guardado.verificador = v),
  codeVerifier: () => guardado.verificador,
  saveDiscoveryState: (d) => void (guardado.descubierto = d),
  discoveryState: () => guardado.descubierto,
  // Lo que haría una persona en el navegador: abrir la página, escribir el código y pulsar «Conectar».
  async redirectToAuthorization(url) {
    const get = await fetch(url);
    paginaVista = { status: get.status, html: await get.text() };
    const form = new URLSearchParams(url.searchParams);
    form.set('codigo', 'esto-no-es-el-codigo');
    const malo = await fetch(`${base}/authorize`, { method: 'POST', body: form, redirect: 'manual' });
    codigoMalo = { status: malo.status, html: await malo.text() };
    form.set('codigo', codigoAcceso);
    const bueno = await fetch(`${base}/authorize`, { method: 'POST', body: form, redirect: 'manual' });
    const destino = new URL(bueno.headers.get('Location') ?? 'about:blank');
    guardado.codigo = destino.searchParams.get('code');
    guardado.iss = destino.searchParams.get('iss');
    guardado.estado = { status: bueno.status, destino: `${destino.origin}${destino.pathname}`, state: destino.searchParams.get('state') === url.searchParams.get('state') };
  },
};

const client = new Client({ name: 'prueba-ds-mcp', version: '1.0.0' });
let transporte = new StreamableHTTPClientTransport(new URL(`${base}/mcp`), { authProvider: proveedor });
try {
  await client.connect(transporte);
  ok(false, 'el primer intento debía pedir autorización');
} catch (e) {
  ok(e instanceof UnauthorizedError || /unauthori/i.test(String(e)), 'primer intento sin credencial: el cliente arranca OAuth (descubre, se registra y abre la página)');
}
ok(!!guardado.cliente?.client_id, 'registro dinámico: el servidor le da un client_id');
ok(paginaVista?.status === 200 && /Código de acceso/.test(paginaVista.html), 'la página de autorización pide el código de acceso');
ok(codigoMalo?.status === 401 && /no es el de acceso/.test(codigoMalo.html), 'con un código equivocado: 401 y la página lo dice');
ok(guardado.estado?.status === 302 && guardado.estado.destino === VUELTA && guardado.estado.state && !!guardado.codigo, 'con el código bueno: vuelve al cliente con su code y su state');
ok(guardado.iss === base, `la vuelta dice quién la firma (iss, RFC 9207): ${guardado.iss}`);
await transporte.finishAuth(guardado.codigo, guardado.iss ?? undefined);
ok(!!guardado.tokens?.access_token && !!guardado.tokens?.refresh_token, 'PKCE y token: el cliente recibe token de acceso y de renovación');
transporte = new StreamableHTTPClientTransport(new URL(`${base}/mcp`), { authProvider: proveedor });
await client.connect(transporte);
const version = client.getServerVersion();
ok(version?.name === 'smartcontact-ds', `conectado a ${version?.title} (${version?.name} ${version?.version})`);
ok((client.getInstructions?.() ?? '').length > 100, 'el servidor manda sus instrucciones');

// ── 3. Las herramientas ────────────────────────────────────────────────────────────────────────

const { tools } = await client.listTools();
ok(tools.length === 7 && tools.every((t) => t.annotations?.readOnlyHint === true), `${tools.length} herramientas, todas de solo lectura: ${tools.map((t) => t.name).join(', ')}`);
const llamar = async (name, args = {}) => {
  const r = await client.callTool({ name, arguments: args });
  return { texto: r.content.map((c) => c.text).join('\n'), error: r.isError };
};
const muestras = {};
const guia = await llamar('guia');
ok(/Flujo/.test(guia.texto) && /Agrupación por espacio/.test(guia.texto), 'guia: flujo y barra de calidad');
const desplegable = await llamar('buscar_componente', { consulta: 'un desplegable para elegir el grupo' });
muestras.buscar = desplegable.texto.split('\n').slice(0, 14).join('\n');
ok(/^## `<sc-select>`/m.test(desplegable.texto.split('---')[0]), 'buscar_componente «un desplegable para elegir el grupo» → sc-select primero');
const borrar = await llamar('buscar_componente', { consulta: 'confirmar que se borra un grupo' });
ok(/sc-alert-modal|sc-delete-entity-dialog/.test(borrar.texto.split('---')[0]), 'buscar_componente «confirmar que se borra un grupo» → el aviso del DS');
const tabla = await llamar('buscar_componente', { consulta: 'tabla con filtros y paginación' });
ok(/sc-datatable/.test(tabla.texto.split('---')[0]), 'buscar_componente «tabla con filtros y paginación» → sc-datatable');
const boton = await llamar('componente', { nombre: 'button' });
ok(/`variant`/.test(boton.texto) && /'danger'/.test(boton.texto) && /```html/.test(boton.texto), 'componente «button»: entradas con sus valores y ejemplos');
const guardar = await llamar('patron', { nombre: 'barra-de-guardar' });
muestras.patron = guardar.texto.split('\n').slice(0, 12).join('\n');
ok(/Descartar cambios/.test(guardar.texto) && /DD-273/.test(guardar.texto), 'patron «barra-de-guardar»: «Descartar cambios» (DD-273)');
const destructivo = await llamar('patron', { nombre: 'dialogo-destructivo' });
ok(/DD-265/.test(destructivo.texto) && /rojo/i.test(destructivo.texto), 'patron «dialogo-destructivo»: título neutro y el rojo en el botón (DD-265)');
const textos = await llamar('patron', { nombre: 'textos' });
ok(/nunca «Borrar»/.test(textos.texto) && /Descartar cambios/.test(textos.texto), 'patron «textos»: glosario contado («Eliminar», nunca «Borrar») y frases decididas');
const libre = await llamar('patron', { nombre: '¿dónde va el resultado de guardar?' });
ok(/toast/i.test(libre.texto), 'patron con pregunta libre: encuentra la decisión del toast');
const lista = await llamar('plantilla', { tipo: 'lista' });
ok(/page__inner--list/.test(lista.texto) && /```html/.test(lista.texto), 'plantilla «lista»: arquetipo y esqueleto real');
const color = await llamar('tokens', { grupo: 'texto' });
ok(/--sc-text-primary/.test(color.texto) && /#/.test(color.texto), 'tokens «texto»: roles con su valor en claro y oscuro');
const espacio = await llamar('tokens', { grupo: 'espaciado' });
ok(/--sc-spacing-0-5\)` 7 px/.test(espacio.texto) && /--sc-spacing-2\)` 28 px/.test(espacio.texto), 'tokens «espaciado»: la escalera 7 · 14 · 28');

// ── 4. Validar el editor de Horarios ───────────────────────────────────────────────────────────

const dir = join(raiz, 'projects/supervisor/src/app/features/admin/repositories/pages');
const reales = ['horario-editor-page.component.html', 'horario-editor-page.component.scss', 'horario-editor-page.component.ts'];
const resultadosReales = {};
for (const f of reales) {
  const r = await llamar('validar', { codigo: readFileSync(join(dir, f), 'utf8'), fichero: f });
  const errores = Number(/\*\*(\d+) errores?/.exec(r.texto)?.[1] ?? 0);
  resultadosReales[f] = r.texto.split('\n')[0];
  ok(errores === 0, `validar el ${f} real: ${r.texto.split('\n')[0].replace(/\*\*/g, '')}`);
}

/** Los fallos plantados: cada uno, con la regla que lo tiene que cazar. */
const PLANTADOS = [
  ['variant="primary"', 'variant="primario"', 'valor-inexistente', 'un valor que sc-button no tiene'],
  ['<div class="page">', '<div class="page">\n  <p-button label="Borrar horario" severity="danger" (onClick)="discard()" />', 'primeng-a-pelo', 'un botón de PrimeNG a pelo'],
  ['<div class="page">', '<div class="page">\n  <sc-button label="Borrar horario" severity="danger" />', 'entrada-inexistente', 'una entrada inventada (severity)'],
  ['<div class="page">', '<div class="page">\n  <sc-buton label="Guardar Cambios" />', 'componente-inexistente', 'un componente que no existe'],
  ['<div class="page">', '<div class="page">\n  <sc-icon name="calendar_montly" [size]="15" />', 'icono-inexistente', 'un icono que no existe'],
  ['<div class="page">', '<div class="page">\n  <sc-icon name="schedule" [size]="15" />', 'icono-talla', 'un icono fuera de escala'],
  ['<div class="cabecera">', '<div class="cabecera" title="Editar el horario">', 'title-nativo', 'un title del navegador'],
  ['<div class="cabecera__lado">', '<div class="cabecera__lado" pTooltip="Cambia la zona.">', 'tooltip-sin-posicion', 'un tooltip sin posición'],
  ['<div class="page">', '<div class="page">\n  <span>🎉 Guardado</span>', 'emoji', 'un emoji'],
  ['<div class="page">', '<div class="page">\n  <p class="sc-text-caption-regular">Cambios sin guardar</p>', 'texto-retirado', '«Cambios sin guardar» (DD-273)'],
  ['<div class="page">', '<div class="page">\n  <sc-button label="Borrar horario" />', 'glosario', '«Borrar» en vez de «Eliminar»'],
  ['<div class="page">', '<div class="page">\n  <sc-button label="Nuevo Horario" />', 'mayusculas', 'Mayúsculas a la inglesa'],
  ['<div class="page">', '<div class="page">\n  <sc-button label="Confirmar" />', 'boton-generico', 'un botón «Confirmar»'],
  ['<div class="page">', '<div class="page">\n  <h2 class="sc-text-h2-medium">Semana</h2>', 'clase-de-texto-inexistente', 'una clase de texto que no existe'],
];
const PLANTADOS_CSS = [
  [':host {', ':host {\n  color: #181d26;', 'color-a-mano', 'un color a mano (con el token que le toca)'],
  [':host {', ':host {\n  background: var(--sc-color-slate-100);', 'paleta-directa', 'un color de paleta'],
  [':host {', ':host {\n  gap: var(--sc-spacing-7);', 'token-inventado', 'un token que no existe'],
  [':host {', ':host {\n  padding: 12px;', 'espaciado-a-mano', 'un espacio con un número'],
  [':host {', ':host {\n  font-weight: 500;', 'tipografia-a-mano', 'el peso 500'],
  [':host {', ':host {\n  --p-button-primary-background: red;', 'token-primeng', 'un token de PrimeNG'],
  [':host {', ':host {\n  transition: height 200ms;', 'animacion-con-salto', 'una animación que recoloca'],
];
const plantar = (texto, lista) => {
  let t = texto;
  for (const [busca, pon] of lista) {
    if (!t.includes(busca)) throw new Error(`no encuentro «${busca}» para plantar el fallo`);
    t = t.replace(busca, pon);
  }
  return t;
};
const html = plantar(readFileSync(join(dir, reales[0]), 'utf8'), PLANTADOS);
const scss = readFileSync(join(dir, reales[1]), 'utf8');
const conHost = scss.includes(':host {') ? scss : `:host {\n}\n${scss}`;
const css = plantar(conHost, PLANTADOS_CSS);
const vHtml = await llamar('validar', { codigo: html, fichero: 'horario-editor-page.component.html' });
const vCss = await llamar('validar', { codigo: css, fichero: 'horario-editor-page.component.scss' });
let cazados = 0;
for (const [, , regla, que] of PLANTADOS) {
  const si = vHtml.texto.includes(`\`${regla}\``);
  cazados += si ? 1 : 0;
  ok(si, `plantado: ${que} → ${regla}`);
}
for (const [, , regla, que] of PLANTADOS_CSS) {
  const si = vCss.texto.includes(`\`${regla}\``);
  cazados += si ? 1 : 0;
  ok(si, `plantado: ${que} → ${regla}`);
}
ok(/--sc-text-primary/.test(vCss.texto), 'el #181d26 plantado trae su token: --sc-text-primary');
ok(/--sc-spacing-0-5|--sc-spacing-0-75/.test(vCss.texto) || /¿Querías/.test(vCss.texto), 'el token inventado trae su parecido más cercano');
muestras.validarHtml = vHtml.texto.split('\n').slice(0, 24).join('\n');
muestras.validarCss = vCss.texto.split('\n').slice(0, 18).join('\n');

// ── 5. Renovar ─────────────────────────────────────────────────────────────────────────────────

const meta = await (await fetch(`${base}/.well-known/oauth-authorization-server`)).json();
const renovado = await fetch(meta.token_endpoint, {
  method: 'POST',
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
  body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: guardado.tokens.refresh_token, client_id: guardado.cliente.client_id }),
});
const nuevo = await renovado.json();
ok(renovado.status === 200 && !!nuevo.access_token, 'renovar con el refresh_token: token nuevo sin volver a pedir el código');

await client.close();
const total = PLANTADOS.length + PLANTADOS_CSS.length;
console.log(`\n${fallos.length ? '✘' : '✔'} ${notas.length} comprobaciones bien, ${fallos.length} mal · fallos plantados cazados: ${cazados} de ${total}`);

if (informe) {
  const md = [
    `# Prueba del MCP del Design System`,
    '',
    `Servidor: \`${base}/mcp\` · cliente: \`@modelcontextprotocol/client\` (SDK oficial) · ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`,
    '',
    `**${notas.length} comprobaciones bien, ${fallos.length} mal. Fallos plantados en el editor de Horarios cazados: ${cazados} de ${total}.**`,
    '',
    '## Comprobaciones',
    '',
    ...fallos,
    ...notas,
    '',
    '## El editor de Horarios real, validado',
    '',
    ...Object.entries(resultadosReales).map(([f, r]) => `- \`${f}\`: ${r.replace(/\*\*/g, '')}`),
    '',
    '## Muestra: `buscar_componente` «un desplegable para elegir el grupo»',
    '',
    '```markdown',
    muestras.buscar,
    '```',
    '',
    '## Muestra: `patron` «barra-de-guardar»',
    '',
    '```markdown',
    muestras.patron,
    '```',
    '',
    '## Muestra: `validar` con los fallos plantados (plantilla)',
    '',
    '```markdown',
    muestras.validarHtml,
    '```',
    '',
    '## Muestra: `validar` con los fallos plantados (estilos)',
    '',
    '```markdown',
    muestras.validarCss,
    '```',
    '',
  ].join('\n');
  writeFileSync(informe, md);
  console.log(`Informe: ${informe}`);
}
process.exit(fallos.length ? 1 : 0);
