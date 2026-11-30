import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

/*
 * Los robots de capturas relanzan `ci` tras subir su commit a una rama, y ese relanzado no puede entrar en bucle (DD-262).
 *
 * Por qué es un test: un push hecho con el token del workflow deja en `ci` una pasada sin un solo job. Del 2026-10-01 al
 * 2026-11-26, 27 commits de `visual-baselines` y `docs-capturas` sobre PR se quedaron así, con el PR sin checks: 8 se
 * relanzaron a mano y el resto esperó al siguiente push. El robot ahora relanza `ci` con `workflow_dispatch`, la única
 * forma de que el token del workflow arranque otra ejecución. Lo que hay que sostener:
 *   · cada `git push` de un robot va seguido de su relanzado, y el relanzado no tumba el job si la rama es vieja;
 *   · `ci` acepta `workflow_dispatch` y no lanza nada él mismo;
 *   · un robot que relanza `ci` solo arranca a mano o por calendario: nada de lo que hace `ci` puede volver a lanzarlo.
 */

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const leer = (nombre) => readFileSync(join(root, '.github/workflows', nombre), 'utf8');
const ROBOTS = ['visual-baselines.yml', 'docs-capturas.yml'];

const sinComentarios = (yml) => yml.split('\n').filter((l) => !/^\s*#/.test(l));

/** Los disparadores de nivel superior de un workflow (`on:`), por nombre. */
export function disparadoresDe(yml) {
  const lineas = yml.split('\n');
  const inicio = lineas.findIndex((l) => /^on:\s*$/.test(l));
  if (inicio < 0) return [];
  const fuera = [];
  for (let i = inicio + 1; i < lineas.length && !/^\S/.test(lineas[i]); i++) {
    const m = /^ {2}([\w-]+):/.exec(lineas[i]);
    if (m) fuera.push(m[1]);
  }
  return fuera;
}

/** Qué le falta a un robot de capturas para relanzar `ci` sin riesgo, en llano. */
export function problemasDelRobot(yml) {
  const problemas = [];
  const codigo = sinComentarios(yml);
  if (!/^ {2}actions:\s*write\s*$/m.test(yml)) problemas.push('sin `actions: write`: no puede relanzar `ci`');
  if (!codigo.some((l) => /gh workflow run ci\.yml --ref "\$1"\s*\\?$/.test(l))) problemas.push('no relanza `ci`');
  if (!codigo.some((l) => /\|\|\s*echo "::warning::/.test(l))) problemas.push('un relanzado fallido tumba el job (falta el `|| echo ::warning::`)');
  codigo.forEach((l, i) => {
    if (!/\bgit push\b/.test(l)) return;
    if (!/relanzar_ci\b/.test(codigo[i + 1] ?? '')) problemas.push(`\`${l.trim()}\` no va seguido de \`relanzar_ci\``);
  });
  const fuera = disparadoresDe(yml).filter((d) => !['workflow_dispatch', 'schedule'].includes(d));
  if (fuera.length) problemas.push(`lo puede arrancar otra cosa que una persona o el calendario (${fuera.join(', ')}): riesgo de bucle`);
  return problemas;
}

/** Qué le falta a `ci` para que lo relancen sin bucle. */
export function problemasDeCi(yml) {
  const problemas = [];
  if (!disparadoresDe(yml).includes('workflow_dispatch')) problemas.push('`ci` no acepta `workflow_dispatch`');
  if (sinComentarios(yml).some((l) => /gh workflow run|\/dispatches\b|repository_dispatch/.test(l))) {
    problemas.push('`ci` lanza otros workflows: un robot podría acabar relanzándose');
  }
  return problemas;
}

const robot = `on:
  workflow_dispatch:
permissions:
  contents: write
  actions: write
jobs:
  a:
    steps:
      - run: |
          relanzar_ci() {
            gh workflow run ci.yml --ref "$1" \\
              || echo "::warning::no pude"
          }
          git push origin "HEAD:\${RAMA}"
          relanzar_ci "\${RAMA}"
`;

test('robot: caza el push sin relanzado, el permiso que falta, el relanzado que tumba el job y el disparador que hace bucle', () => {
  assert.deepEqual(problemasDelRobot(robot), []);
  assert.equal(problemasDelRobot(robot.replace('  actions: write\n', '')).length, 1);
  assert.equal(problemasDelRobot(robot.replace('          relanzar_ci "${RAMA}"\n', '')).length, 1);
  assert.equal(problemasDelRobot(robot.replace(' \\\n              || echo "::warning::no pude"', '')).length, 1);
  assert.match(problemasDelRobot(robot.replace('  workflow_dispatch:\n', '  workflow_dispatch:\n  workflow_run:\n'))[0], /bucle/);
  assert.deepEqual(problemasDeCi('on:\n  workflow_dispatch:\n  push:\njobs:\n'), []);
  assert.equal(problemasDeCi('on:\n  push:\njobs:\n').length, 1);
  assert.equal(problemasDeCi('on:\n  workflow_dispatch:\njobs:\n  a:\n    steps:\n      - run: gh workflow run visual-baselines.yml\n').length, 1);
});

test('robot: `visual-baselines` y `docs-capturas` relanzan `ci` tras cada push, y `ci` no lanza nada', () => {
  for (const nombre of ROBOTS) assert.deepEqual(problemasDelRobot(leer(nombre)), [], nombre);
  assert.deepEqual(problemasDeCi(leer('ci.yml')), []);
  // La sonda mira algo: cada robot tiene dos pushes (a su rama `-sync` y encima de una rama de trabajo).
  for (const nombre of ROBOTS) {
    assert.equal(sinComentarios(leer(nombre)).filter((l) => /\bgit push\b/.test(l)).length, 2, nombre);
  }
});
