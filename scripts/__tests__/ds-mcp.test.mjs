// El MCP del Design System (`workers/ds-mcp/`): lo que sirve sale del repo (`scripts/ds-mcp-datos.mjs`) y el validador
// caza lo que dice cazar sin marcar la pantalla real del editor de Horarios. node:test, dentro de `test:unit`; importa
// el TypeScript del Worker tal cual (Node 22 quita los tipos).
/* global Request, Response */
import assert from 'node:assert/strict';
import { Buffer } from 'node:buffer';
import { webcrypto as crypto } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import test from 'node:test';
import { URL, URLSearchParams } from 'node:url';
import { TextEncoder } from 'node:util';

import { generar } from '../docs-ia.mjs';
import { aPx, datosMcp, RECETAS } from '../ds-mcp-datos.mjs';
import { ejecutar, HERRAMIENTAS } from '../../workers/ds-mcp/src/herramientas.ts';
import { indices, validar } from '../../workers/ds-mcp/src/validar.ts';
import worker from '../../workers/ds-mcp/src/index.ts';

let cacheDatos = null;
function datos() {
  cacheDatos ??= datosMcp(generar().fichas, '2026-12-12');
  return cacheDatos;
}
const ctx = () => ({ datos: datos(), ix: indices(datos()) });
const reglas = (codigo, fichero = '') => validar(codigo, indices(datos()), fichero).map((h) => `${h.gravedad}:${h.regla}`);

test('aPx: rem, px y la escala en calc() a píxeles', () => {
  assert.equal(aPx('0.875rem'), 14);
  assert.equal(aPx('calc(64 / 16 * 1rem)'), 64);
  assert.equal(aPx('7px'), 7);
});

test('datos: cada receta cita decisiones que existen y filas de la tabla de bifurcaciones', () => {
  const d = datos();
  const ids = new Set(d.decisiones.map((x) => x.id));
  assert.ok(d.decisiones.length > 250, `solo ${d.decisiones.length} decisiones`);
  assert.equal(d.recetas.length, RECETAS.length);
  for (const r of d.recetas) {
    assert.ok(r.dd.length > 0, `la receta «${r.clave}» no cita ninguna decisión`);
    for (const dd of r.dd) assert.ok(ids.has(dd), `la receta «${r.clave}» cita ${dd}, que no está en DECISIONS.md`);
  }
  // No todas tienen fila propia en la tabla (el toast no la tiene), pero si casi ninguna casa, el regex o la tabla cambió.
  const conFilas = d.recetas.filter((r) => r.filas.length > 0).length;
  assert.ok(conFilas >= d.recetas.length - 2, `solo ${conFilas} de ${d.recetas.length} recetas casan con la tabla de bifurcaciones`);
  assert.ok(d.bifurcaciones.length > 30 && d.bifurcaciones.every((f) => f.quieres && f.usa));
});

test('datos: componentes con contrato, arquetipos de página, text styles y PrimeNG envuelto', () => {
  const d = datos();
  assert.ok(d.componentes.length > 60);
  const boton = d.componentes.find((c) => c.selector === 'sc-button');
  assert.ok(boton.entradas.some((e) => e.n === 'variant'));
  const arquetipos = d.plantillas.arquetipos.map((a) => a.nombre);
  for (const a of ['editor', 'list', 'resultado', 'hub', 'reading', 'with-panel', 'rail']) assert.ok(arquetipos.includes(a), `falta el arquetipo ${a}`);
  assert.equal(d.tokens.texto.length, 14);
  assert.ok(d.tokens.texto.every((t) => t.peso === '400' || t.peso === '600'));
  assert.equal(d.validador.primeng.button.sc, 'sc-button');
  assert.equal(d.validador.primeng.dialog.sc, 'sc-custom-modal');
  const eliminar = d.textos.glosario.find((g) => g.dice.includes('Eliminar'));
  assert.ok(eliminar.noDice.includes('Borrar'));
});

test('validar: la pantalla real del editor de Horarios sale sin errores', () => {
  const dir = 'projects/supervisor/src/app/features/admin/repositories/pages';
  for (const f of ['horario-editor-page.component.html', 'horario-editor-page.component.scss', 'horario-editor-page.component.ts']) {
    const errores = validar(readFileSync(join(dir, f), 'utf8'), indices(datos()), f).filter((h) => h.gravedad === 'error');
    assert.deepEqual(errores, [], `${f}: ${errores.map((h) => `${h.regla} L${h.linea}`).join(', ')}`);
  }
});

// El glosario es aviso, no error: sale de contar lo que dice el Supervisor, no de una decisión escrita.
test('validar: caza lo plantado en una plantilla', () => {
  const casos = [
    ['<sc-button label="Guardar" variant="primario" />', 'error:valor-inexistente'],
    ['<p-button label="Guardar" />', 'error:primeng-a-pelo'],
    ['<sc-button label="Guardar" severity="danger" />', 'error:entrada-inexistente'],
    ['<sc-buton label="Guardar" />', 'error:componente-inexistente'],
    ['<sc-icon name="calendar_montly" />', 'error:icono-inexistente'],
    ['<sc-icon name="schedule" [size]="15" />', 'error:icono-talla'],
    ['<div title="Editar">x</div>', 'error:title-nativo'],
    ['<span>🎉 Hecho</span>', 'error:emoji'],
    ['<p class="sc-text-caption-regular">Cambios sin guardar</p>', 'error:texto-retirado'],
    ['<sc-button label="Borrar grupo" />', 'aviso:glosario'],
    ['<h2 class="sc-text-h2-medium">Semana</h2>', 'error:clase-de-texto-inexistente'],
  ];
  for (const [codigo, regla] of casos) assert.ok(reglas(codigo).includes(regla), `${codigo} → esperaba ${regla}, salió ${reglas(codigo).join(', ') || 'nada'}`);
});

test('validar: caza lo plantado en estilos, con el token que le toca', () => {
  const casos = [
    [':host { color: #181d26; }', 'error:color-a-mano'],
    [':host { background: var(--sc-color-slate-100); }', 'error:paleta-directa'],
    [':host { gap: var(--sc-spacing-7); }', 'error:token-inventado'],
    [':host { font-weight: 500; }', 'error:tipografia-a-mano'],
    [':host { --p-button-primary-background: red; }', 'error:token-primeng'],
    ['.acciones sc-icon { scale: 1.2; }', 'aviso:icono-retocado'],
    ['.fila {\n  .material-symbols-rounded { margin-top: -2px; }\n}', 'aviso:icono-retocado'],
    ['<sc-icon name="close" style="transform: translateY(1px)" />', 'aviso:icono-retocado'],
    ['<sc-icon name="edit" [style.margin-top.px]="-2" />', 'aviso:icono-retocado'],
  ];
  for (const [codigo, regla] of casos) assert.ok(reglas(codigo).includes(regla), `${codigo} → esperaba ${regla}, salió ${reglas(codigo).join(', ') || 'nada'}`);
  const hex = validar(':host { color: #181d26; }', indices(datos()))[0];
  assert.match(hex.usa, /--sc-text-primary/);
});

test('validar: lo que el DS da por bueno no se marca', () => {
  const limpio = `
    <div class="page"><div class="page__inner">
      <sc-button label="Guardar" variant="primary" />
      <sc-icon name="schedule" [size]="16" aria-hidden="true" />
      <p class="sc-text-body-regular">{{ 'x' | translate }}</p>
    </div></div>
    <style>:host { background: var(--sc-bg-canvas); gap: var(--sc-spacing-1); color: var(--sc-text-primary); }</style>`;
  assert.deepEqual(reglas(limpio).filter((r) => r.startsWith('error:')), []);
  // Un color en un dato de TS entre comillas no es un color pintado a mano.
  assert.deepEqual(reglas(`const c = { color: 'orange' };`, 'x.ts'), []);
  // Girar un icono o centrarlo en su campo es maquetar, no retocar el aire de su glifo (DD-286).
  const maquetar = `
    <sc-icon name="expand_more" [style.transform]="abierto ? 'rotate(180deg)' : null" />
    <style>.campo sc-icon { position: absolute; top: 50%; translate: 0 -50%; margin-inline-start: var(--sc-spacing-0-5); }
    a:hover sc-icon { transform: translateX(2px); }</style>`;
  assert.ok(!reglas(maquetar).includes('aviso:icono-retocado'), reglas(maquetar).join(', '));
});

test('herramientas: todas de solo lectura y las búsquedas llegan a su pieza', () => {
  assert.ok(HERRAMIENTAS.every((h) => h.annotations.readOnlyHint === true && h.annotations.destructiveHint === false));
  const primero = (consulta) => /## `<([^>]+)>`/.exec(ejecutar('buscar_componente', { consulta }, ctx()).texto)?.[1];
  assert.equal(primero('un desplegable para elegir el grupo'), 'sc-select');
  assert.equal(primero('tabla con filtros y paginación'), 'sc-datatable');
  assert.equal(primero('mostrar que no hay resultados'), 'sc-empty-state');
  assert.match(ejecutar('patron', { nombre: 'barra-de-guardar' }, ctx()).texto, /Descartar cambios/);
  assert.match(ejecutar('patron', { nombre: 'textos' }, ctx()).texto, /nunca «Borrar»/);
});

test('Worker: sin token no hay MCP, y con el código de acceso el flujo OAuth entero llega a las herramientas', async () => {
  const env = { FIRMA: 'firma-de-prueba-'.repeat(3), CODIGO_ACCESO: 'codigo-de-prueba', SITIO: 'https://doc.example' };
  const fetchReal = globalThis.fetch;
  globalThis.fetch = async (url) => {
    assert.equal(String(url), 'https://doc.example/ia/ds-mcp.json');
    return new Response(JSON.stringify(datos()), { headers: { 'Content-Type': 'application/json' } });
  };
  try {
    const base = 'https://mcp.example';
    const pedir = (ruta, init) => worker.fetch(new Request(`${base}${ruta}`, init), env);
    const lista = { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' }, body: '{"jsonrpc":"2.0","id":1,"method":"tools/list"}' };

    const sin = await pedir('/mcp', lista);
    assert.equal(sin.status, 401);
    assert.match(sin.headers.get('WWW-Authenticate'), /resource_metadata="https:\/\/mcp\.example\/\.well-known\/oauth-protected-resource"/);

    const vuelta = 'https://chatgpt.com/connector_platform_oauth_redirect';
    const reg = await (await pedir('/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ redirect_uris: [vuelta], client_name: 'x' }) })).json();
    const verificador = 'v'.repeat(50);
    const reto = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verificador))).toString('base64url');
    const form = new URLSearchParams({ response_type: 'code', client_id: reg.client_id, redirect_uri: vuelta, code_challenge: reto, code_challenge_method: 'S256', state: 'e1', resource: `${base}/mcp` });

    form.set('codigo', 'otro');
    assert.equal((await pedir('/authorize', { method: 'POST', body: form })).status, 401);
    form.set('codigo', env.CODIGO_ACCESO);
    const ok = await pedir('/authorize', { method: 'POST', body: form });
    assert.equal(ok.status, 302);
    const destino = new URL(ok.headers.get('Location'));
    assert.equal(destino.searchParams.get('state'), 'e1');
    assert.equal(destino.searchParams.get('iss'), base);

    const canje = (verif) =>
      pedir('/token', { method: 'POST', body: new URLSearchParams({ grant_type: 'authorization_code', code: destino.searchParams.get('code'), redirect_uri: vuelta, client_id: reg.client_id, code_verifier: verif, resource: `${base}/mcp` }) });
    assert.equal((await canje('w'.repeat(50))).status, 400, 'un verificador PKCE que no casa no da token');
    const tokens = await (await canje(verificador)).json();
    assert.ok(tokens.access_token && tokens.refresh_token);

    const con = await pedir('/mcp', { ...lista, headers: { ...lista.headers, Authorization: `Bearer ${tokens.access_token}` } });
    assert.equal(con.status, 200);
    const { result } = await con.json();
    assert.deepEqual(
      result.tools.map((t) => t.name),
      HERRAMIENTAS.map((h) => h.name),
    );

    // Cambiar el código de acceso deja sin valor todo lo emitido con el anterior.
    const otraVez = await worker.fetch(new Request(`${base}/mcp`, { ...lista, headers: { ...lista.headers, Authorization: `Bearer ${tokens.access_token}` } }), { ...env, CODIGO_ACCESO: 'codigo-nuevo' });
    assert.equal(otraVez.status, 401);
  } finally {
    globalThis.fetch = fetchReal;
  }
});
