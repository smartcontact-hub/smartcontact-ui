import { test } from 'node:test';
import assert from 'node:assert/strict';

import { mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { filas, ramaDe, MARCA_FOTOS } from '../proto-tabla.mjs';
import { plan, destinoDe, seguir } from '../proto-seguir.mjs';

/*
 * Las versiones VIVAS del prototipo siguen a `main` solas (DD-263), y aquí se mide lo que ese
 * robot NO puede hacer nunca: tocar una foto, tocar una etiqueta, reescribir una rama, servir
 * algo que no está en `main` o retroceder. Cada caso con el fallo puesto: un remoto de verdad en
 * una carpeta temporal y la rama colocada donde duele.
 *
 * ⚠️ Todo `git` de aquí va con el entorno LIMPIO de variables `GIT_*`: dentro de un hook de git
 * apuntan al repositorio de verdad, y esto empuja (`pre-push-hook.test.mjs` cuenta cómo se supo).
 */
const SIN_GIT = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith('GIT_')));
const RAIZ = resolve(import.meta.dirname, '../..');

const TABLA = (vivas, fotos) =>
  [
    '# Versiones del prototipo',
    '',
    '## Vivas',
    '',
    '| Ticket | Última foto | App | Etiqueta | URL viva | Qué cubre |',
    '| --- | --- | --- | --- | --- | --- |',
    '<!-- proto:vivas: estas filas avanzan solas -->',
    ...vivas.map((t) => `| ${t} | 2026-11-23 | supervisor | \`proto/${t}\` | [x](https://proto-${t.toLowerCase()}.sc-supervisor.pages.dev) | Algo |`),
    '',
    '## Fotos',
    '',
    '| Ticket | Fecha | App | Etiqueta | URL congelada | Qué cubre |',
    '| --- | --- | --- | --- | --- | --- |',
    MARCA_FOTOS,
    ...fotos.map((t) => `| ${t} | 2026-10-16 | supervisor | \`proto/${t}\` | [x](https://proto-${t.toLowerCase()}.sc-supervisor.pages.dev) | Algo |`),
    '',
  ].join('\n');

// ── la tabla ─────────────────────────────────────────────────────────────────────

test('filas: viva es la que está bajo la marca de vivas; la del tramo de fotos, no', () => {
  const f = filas(TABLA(['SISMAC-1', 'SISMAC-3'], ['SISMAC-2']));
  assert.deepEqual(
    f.map((x) => [x.ticket, x.viva]),
    [['SISMAC-1', true], ['SISMAC-3', true], ['SISMAC-2', false]],
  );
});

test('filas: sin la marca de vivas no hay ninguna viva (una fila no se vuelve viva por descuido)', () => {
  const sinMarca = TABLA(['SISMAC-1'], ['SISMAC-2']).replace(/<!-- proto:vivas.*\n/, '');
  assert.deepEqual(filas(sinMarca).map((x) => x.viva), [false, false]);
});

test('filas: un título corta el tramo de vivas aunque falte la marca de fotos', () => {
  const sinMarcaFotos = TABLA(['SISMAC-1'], ['SISMAC-2']).replace(MARCA_FOTOS + '\n', '');
  assert.deepEqual(filas(sinMarcaFotos).map((x) => [x.ticket, x.viva]), [['SISMAC-1', true], ['SISMAC-2', false]]);
});

test('la tabla del repo: sus filas vivas se leen como vivas, y cada una apunta a su rama', () => {
  const f = filas(readFileSync(join(RAIZ, 'docs/PROTOTIPOS.md'), 'utf8'));
  const vivas = f.filter((x) => x.viva);
  assert.ok(vivas.length >= 1, 'docs/PROTOTIPOS.md no tiene ninguna fila bajo la marca de vivas');
  for (const v of vivas) assert.ok(v.url.includes(ramaDe(v.ticket).replace('/', '-')), `${v.ticket}: la URL no es la de su rama`);
});

// ── el plan, en seco ─────────────────────────────────────────────────────────────

test('plan: cada caso tiene su nombre, y una foto no entra en el plan', () => {
  const registradas = filas(TABLA(['SISMAC-1', 'SISMAC-3', 'SISMAC-4', 'SISMAC-5', 'SISMAC-6'], ['SISMAC-2']));
  const tips = { 'proto/sismac-1': 'A', 'proto/sismac-3': 'C', 'proto/sismac-4': 'D', 'proto/sismac-6': 'X', 'proto/sismac-2': 'A' };
  // Historia: A → B → C(objetivo) → D. X cuelga de A y no está en esa línea.
  const linea = ['A', 'B', 'C', 'D'];
  const esAncestro = (a, b) => linea.includes(a) && linea.includes(b) && linea.indexOf(a) <= linea.indexOf(b);
  const p = plan(registradas, 'C', { shaRemoto: (r) => tips[r] ?? null, esAncestro });
  assert.deepEqual(
    p.map((x) => [x.ticket, x.que]),
    [['SISMAC-1', 'avanza'], ['SISMAC-3', 'al-dia'], ['SISMAC-4', 'adelantada'], ['SISMAC-5', 'falta'], ['SISMAC-6', 'divergente']],
  );
});

test('destinoDe: lo único que se empuja es la rama del ticket, nunca una etiqueta', () => {
  assert.equal(destinoDe('SISMAC-4058'), 'refs/heads/proto/sismac-4058');
  const fuente = readFileSync(join(RAIZ, 'scripts/proto-seguir.mjs'), 'utf8');
  const empujes = fuente.match(/git\('push'[^)]*\)/g) ?? [];
  assert.equal(empujes.length, 1, 'el script tiene que empujar en UN solo sitio');
  assert.doesNotMatch(empujes[0], /force|tags|refs\/tags|\+/, 'ni forzado ni etiquetas');
  assert.match(empujes[0], /a\.destino/, 'y el destino es el de destinoDe');
});

// ── con un remoto de verdad ──────────────────────────────────────────────────────

const git = (cwd, ...args) => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', env: SIN_GIT });
  assert.equal(r.status, 0, `git ${args.join(' ')}:\n${r.stdout}${r.stderr}`);
  return r.stdout.trim();
};

/**
 * Un remoto y su clon: `main` con A → B → C, la tabla en los tres commits, y en el remoto las ramas
 * y las etiquetas de una viva (SISMAC-1) y de una foto (SISMAC-2), todas en A.
 */
function montar({ vivas = ['SISMAC-1'], fotos = ['SISMAC-2'] } = {}) {
  const bare = mkdtempSync(join(tmpdir(), 'sc-vivas-remoto-'));
  const dir = mkdtempSync(join(tmpdir(), 'sc-vivas-'));
  git(bare, 'init', '--bare', '-b', 'main');
  for (const args of [['init', '-b', 'main'], ['config', 'user.email', 'x@y.z'], ['config', 'user.name', 'x'], ['config', 'commit.gpgsign', 'false'], ['remote', 'add', 'origin', bare]])
    git(dir, ...args);
  mkdirSync(join(dir, 'docs'));
  writeFileSync(join(dir, 'docs/PROTOTIPOS.md'), TABLA(vivas, fotos));
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'A');
  const A = git(dir, 'rev-parse', 'HEAD');
  git(dir, 'commit', '-q', '--allow-empty', '-m', 'B');
  const B = git(dir, 'rev-parse', 'HEAD');
  git(dir, 'commit', '-q', '--allow-empty', '-m', 'C');
  const C = git(dir, 'rev-parse', 'HEAD');
  git(dir, 'push', '-q', '--no-verify', 'origin', 'main');
  for (const t of ['SISMAC-1', 'SISMAC-2']) {
    git(dir, 'tag', `proto/${t}`, A);
    git(dir, 'push', '-q', '--no-verify', 'origin', `${A}:refs/heads/${ramaDe(t)}`, `refs/tags/proto/${t}`);
  }
  const remoto = (ref) => git(bare, 'rev-parse', ref);
  return { bare, dir, A, B, C, remoto };
}

test('seguir: la viva avanza al commit de main; la foto y las dos etiquetas no se mueven', () => {
  const { dir, A, C, remoto } = montar();
  const { acciones, fallos } = seguir({ repo: dir, sha: C, push: true });
  assert.deepEqual(fallos, []);
  assert.deepEqual(acciones.map((a) => [a.ticket, a.que]), [['SISMAC-1', 'avanza']]);
  assert.equal(remoto('refs/heads/proto/sismac-1'), C, 'la viva sigue a main');
  assert.equal(remoto('refs/heads/proto/sismac-2'), A, 'la foto no se toca');
  assert.equal(remoto('refs/tags/proto/SISMAC-1'), A, 'la etiqueta de la viva no se mueve');
  assert.equal(remoto('refs/tags/proto/SISMAC-2'), A, 'la de la foto tampoco');
});

test('seguir: sin --push dice lo que haría y no mueve nada', () => {
  const { dir, A, C, remoto } = montar();
  const { acciones, fallos } = seguir({ repo: dir, sha: C });
  assert.deepEqual(fallos, []);
  assert.deepEqual(acciones.map((a) => a.que), ['avanza']);
  assert.equal(remoto('refs/heads/proto/sismac-1'), A);
});

test('seguir: una rama con commits propios no se reescribe, y sale en rojo', () => {
  const { dir, A, C, remoto } = montar();
  // Alguien commitea encima de la rama viva, fuera de main.
  git(dir, 'checkout', '-q', '-b', 'encima', A);
  git(dir, 'commit', '-q', '--allow-empty', '-m', 'encima de la viva');
  const X = git(dir, 'rev-parse', 'HEAD');
  git(dir, 'push', '-q', '--no-verify', 'origin', `${X}:refs/heads/proto/sismac-1`);
  git(dir, 'checkout', '-q', 'main');

  const { acciones, fallos } = seguir({ repo: dir, sha: C, push: true });
  assert.deepEqual(acciones.map((a) => a.que), ['divergente']);
  assert.equal(fallos.length, 1);
  assert.match(fallos[0], /proto\/sismac-1.*no se reescribe/);
  assert.equal(remoto('refs/heads/proto/sismac-1'), X, 'sus commits siguen ahí');
});

test('seguir: un commit que no está en main no se sirve', () => {
  const { dir, A, remoto } = montar();
  git(dir, 'checkout', '-q', '-b', 'trabajo');
  git(dir, 'commit', '-q', '--allow-empty', '-m', 'sin fundir');
  const W = git(dir, 'rev-parse', 'HEAD');
  git(dir, 'push', '-q', '--no-verify', 'origin', 'trabajo');

  const { acciones, fallos } = seguir({ repo: dir, sha: W, push: true });
  assert.deepEqual(acciones, []);
  assert.match(fallos[0], /no está en main/);
  assert.equal(remoto('refs/heads/proto/sismac-1'), A);
});

test('seguir: si otra pasada ya la dejó más adelante, no retrocede', () => {
  const { dir, B, C, remoto } = montar();
  git(dir, 'push', '-q', '--no-verify', 'origin', `${C}:refs/heads/proto/sismac-1`);
  const { acciones, fallos } = seguir({ repo: dir, sha: B, push: true });
  assert.deepEqual(fallos, []);
  assert.deepEqual(acciones.map((a) => a.que), ['adelantada']);
  assert.equal(remoto('refs/heads/proto/sismac-1'), C);
});

test('seguir: una fila viva sin rama en el remoto sale en rojo (su URL no sirve nada)', () => {
  const { dir, C } = montar({ vivas: ['SISMAC-1', 'SISMAC-9'] });
  const { acciones, fallos } = seguir({ repo: dir, sha: C, push: true });
  assert.deepEqual(acciones.map((a) => [a.ticket, a.que]), [['SISMAC-1', 'avanza'], ['SISMAC-9', 'falta']]);
  assert.match(fallos[0], /proto\/sismac-9.*no existe/);
});

// ── el workflow ──────────────────────────────────────────────────────────────────

test('proto-seguir.yml: solo tras el ci de main en verde, de este repo, y sin más permiso que empujar ramas', () => {
  const yml = readFileSync(join(RAIZ, '.github/workflows/proto-seguir.yml'), 'utf8');
  const ci = readFileSync(join(RAIZ, '.github/workflows/ci.yml'), 'utf8');
  const nombreCi = /^name:\s*(\S+)\s*$/m.exec(ci)[1];
  // Con otro nombre no da error: no dispara nunca, en silencio.
  assert.match(yml, new RegExp(`workflows:\\s*\\['${nombreCi}'\\]`), 'el workflow_run tiene que nombrar al ci EXACTO');
  for (const condicion of [
    "github.event.workflow_run.conclusion == 'success'",
    "github.event.workflow_run.event == 'push'",
    "github.event.workflow_run.head_branch == 'main'",
    'github.event.workflow_run.head_repository.full_name == github.repository',
  ])
    assert.ok(yml.includes(condicion), `falta la condición: ${condicion}`);
  const sinComentarios = yml.split('\n').filter((l) => !/^\s*#/.test(l)).join('\n');
  assert.doesNotMatch(sinComentarios, /--force|--tags|refs\/tags/, 'ni forzar ni etiquetas');
  assert.match(sinComentarios, /permissions:\n {2}contents: write\n {2}actions: read\n/, 'los permisos, los justos');
  assert.match(sinComentarios, /node scripts\/proto-seguir\.mjs "\$SHA" --push/);
});
