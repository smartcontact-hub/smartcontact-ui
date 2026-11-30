import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

/*
 * `ci` cancela la pasada vieja de un PR cuando llega un push nuevo, y NUNCA una de `main` (DD-261).
 *
 * Por qué es un test: en las 325 pasadas de PR del 2026-10-20 al 2026-11-26, 38 seguían corriendo cuando ya había
 * otra sobre un commit más nuevo del mismo PR, y 25 de ellas acabaron en rojo sobre un commit que ya nadie miraba.
 * El arreglo es una línea de `concurrency`, y dos variantes que parecen iguales rompen `main`:
 *   · `cancel-in-progress: true` a secas cancela la pasada de un push a `main` cuando llega el siguiente, y ese
 *     commit se queda sin veredicto;
 *   · un grupo por rama (`github.ref`) en `main`, aun sin cancelar, deja como mucho una pasada en espera: con tres
 *     pushes seguidos GitHub descarta la del medio. Por eso el grupo de `main` es el commit.
 * Y un job con `if: always()` corre también en la pasada cancelada: deja un rojo en el commit viejo.
 */

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ciYml = readFileSync(join(root, '.github/workflows/ci.yml'), 'utf8');

/** El bloque `concurrency:` de nivel superior: su grupo y su `cancel-in-progress`, tal cual. */
export function concurrenciaDe(yml) {
  const m = /^concurrency:\s*\n((?: {2}.*\n?)+)/m.exec(yml);
  if (!m) return null;
  const campo = (nombre) => new RegExp(`^ {2}${nombre}:\\s*(.+?)\\s*$`, 'm').exec(m[1])?.[1] ?? null;
  return { grupo: campo('group'), cancela: campo('cancel-in-progress') };
}

/** Jobs cuyo `if:` lleva `always()`: corren también cuando la pasada se cancela. */
export function jobsQueCorrenAlCancelar(yml) {
  const fuera = [];
  let job = null;
  for (const linea of yml.split('\n')) {
    const j = /^ {2}([\w-]+):\s*$/.exec(linea);
    if (j) job = j[1];
    const si = /^ {4}if:\s*(.+)$/.exec(linea);
    if (job && si && /\balways\(\)/.test(si[1])) fuera.push(job);
  }
  return fuera;
}

/** Qué está mal en la concurrencia de `ci`, en llano. Vacío si cancela solo en PR y `main` nunca comparte grupo. */
export function problemasDeConcurrencia(yml) {
  const c = concurrenciaDe(yml);
  if (!c) return ['sin `concurrency`: las pasadas viejas de un PR siguen corriendo'];
  const problemas = [];
  if (!/github\.event\.pull_request\.number/.test(c.grupo ?? '')) problemas.push('el grupo no es el número del PR');
  if (!/\|\|\s*github\.sha\b/.test(c.grupo ?? '')) problemas.push('fuera de un PR, el grupo no es el commit');
  if (!/^\$\{\{\s*github\.event_name\s*==\s*'pull_request'\s*\}\}$/.test(c.cancela ?? '')) {
    problemas.push('`cancel-in-progress` no se limita a los PR');
  }
  for (const job of jobsQueCorrenAlCancelar(yml)) problemas.push(`${job}: \`if: always()\` corre en la pasada cancelada`);
  return problemas;
}

const bien = `on: push
concurrency:
  group: ci-\${{ github.event.pull_request.number || github.sha }}
  cancel-in-progress: \${{ github.event_name == 'pull_request' }}
jobs:
  e2e:
    if: \${{ !cancelled() }}
`;

test('concurrencia: caza las variantes que cancelan o descartan pasadas de main', () => {
  assert.deepEqual(problemasDeConcurrencia(bien), []);
  assert.deepEqual(problemasDeConcurrencia('on: push\njobs:\n  e2e:\n'), ['sin `concurrency`: las pasadas viejas de un PR siguen corriendo']);
  const siempre = bien.replace("${{ github.event_name == 'pull_request' }}", 'true');
  assert.deepEqual(problemasDeConcurrencia(siempre), ['`cancel-in-progress` no se limita a los PR']);
  const porRama = bien.replace('ci-${{ github.event.pull_request.number || github.sha }}', 'ci-${{ github.ref }}');
  assert.deepEqual(problemasDeConcurrencia(porRama), ['el grupo no es el número del PR', 'fuera de un PR, el grupo no es el commit']);
  const prPorRama = bien.replace('|| github.sha', '|| github.ref');
  assert.deepEqual(problemasDeConcurrencia(prPorRama), ['fuera de un PR, el grupo no es el commit']);
  const agregador = bien.replace('!cancelled()', 'always() && true');
  assert.deepEqual(problemasDeConcurrencia(agregador), ['e2e: `if: always()` corre en la pasada cancelada']);
});

test('concurrencia: `ci` cancela la pasada vieja solo en PR, y ningún job corre en una pasada cancelada', () => {
  assert.deepEqual(problemasDeConcurrencia(ciYml), []);
  // La sonda mira algo: el agregador del Supervisor existe y tiene su `if`.
  assert.match(ciYml, /^ {2}e2e-supervisor:\s*\n(?: {4}.*\n)*? {4}if: \$\{\{ !cancelled\(\)/m);
});
