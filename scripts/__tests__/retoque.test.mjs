import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { MARCA, leerMarca, pidVivo, planDeCierre, retoqueEnCurso } from '../retoque.mjs';

// `npm run retoque` (DD-295): mientras su servidor vive, los ganchos dejan la revisión y la subida para el cierre. Lo
// que se prueba aquí es cuándo está ABIERTO, porque un «abierto» de más deja pasar pantallas sin revisar.

const conMarca = (marca) => {
  const raiz = mkdtempSync(join(tmpdir(), 'retoque-'));
  if (marca !== undefined) {
    mkdirSync(join(raiz, '.cache'), { recursive: true });
    writeFileSync(join(raiz, MARCA), typeof marca === 'string' ? marca : JSON.stringify(marca));
  }
  return raiz;
};
const enRaiz = (raiz, vivo) => retoqueEnCurso(raiz, { raiz: (d) => d, vivo });

test('retoqueEnCurso: abierto solo con marca, sin cerrar y con su servidor vivo', () => {
  const raiz = conMarca({ pid: 4242, puerto: 4300, desde: '2026-12-17T01:00:00Z' });
  try {
    assert.equal(enRaiz(raiz, () => true)?.puerto, 4300);
    assert.equal(enRaiz(raiz, () => false), null, 'ROJO: el servidor murió y la marca quedó en el disco');
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});

test('retoqueEnCurso: sin marca, cerrado o con la marca rota, no hay retoque (lo de siempre manda)', () => {
  for (const marca of [undefined, { pid: 4242, puerto: 4300, cerrado: '2026-12-17T01:30:00Z' }, '{ no es json', 'null']) {
    const raiz = conMarca(marca);
    try {
      assert.equal(enRaiz(raiz, () => true), null, `debía estar cerrado con la marca ${JSON.stringify(marca)}`);
    } finally {
      rmSync(raiz, { recursive: true, force: true });
    }
  }
});

test('leerMarca: la de un retoque de verdad se lee tal cual', () => {
  const raiz = conMarca({ pid: process.pid, puerto: 4301 });
  try {
    assert.deepEqual(leerMarca(raiz), JSON.parse(readFileSync(join(raiz, MARCA), 'utf8')));
    assert.equal(retoqueEnCurso(raiz, { raiz: (d) => d })?.puerto, 4301, 'este mismo proceso está vivo');
  } finally {
    rmSync(raiz, { recursive: true, force: true });
  }
});

test('pidVivo: este proceso sí; un pid que no es un número, no', () => {
  assert.equal(pidVivo(process.pid), true);
  for (const pid of [undefined, null, 0, -1, '4242', 1.5]) assert.equal(pidVivo(pid), false, String(pid));
});

test('planDeCierre: separa pantallas del Supervisor, pruebas y DS; el resto no pide nada propio', () => {
  const plan = planDeCierre([
    'projects/supervisor/src/app/features/admin/repositories/pages/horario-editor-page.component.html',
    'projects/supervisor/src/styles/_forms.scss',
    'projects/supervisor/src/app/features/admin/repositories/pages/horario-editor-page.component.ts',
    'e2e/supervisor/horarios-estres.spec.ts',
    'projects/ui-smartcontact/src/lib/components/section-card/sc-section-card.component.scss',
    'projects/design-tokens/src/lib/styles/tokens/layers/02-semantic.css',
    'docs/DECISIONS.md',
  ]);
  assert.deepEqual(plan.pantallas, [
    'projects/supervisor/src/app/features/admin/repositories/pages/horario-editor-page.component.html',
    'projects/supervisor/src/styles/_forms.scss',
  ]);
  assert.deepEqual(plan.pruebas, ['e2e/supervisor/horarios-estres.spec.ts']);
  assert.equal(plan.ds.length, 2);
});
