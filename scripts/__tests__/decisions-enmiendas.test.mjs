import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { enmiendasSinAviso, explicar } from '../decisions-enmiendas.mjs';

// El gate se prueba EN VERDE con el registro real y EN ROJO con el caso que dejó 31 decisiones mudas
// hasta el 2026-11-29: la entrada nueva declara la enmienda en el índice y la vieja no lo avisa
// (LEARNINGS #2: un gate que solo se ha visto pasar no prueba que sepa fallar).

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

const registro = ({ indice, avisoEn10 = '', titulo20 = 'Algo nuevo' }) =>
  [
    '# Decisiones',
    '',
    '> | Tema | Decisión |',
    '> | --- | --- |',
    `> | ${indice} | DD-20 |`,
    '> | El primer tema | DD-10 |',
    '',
    `## DD-20 · 2026-11-02 — ${titulo20}`,
    '',
    '**Contexto** · Cuerpo.',
    '',
    '## DD-10 · 2026-11-01 — Algo viejo',
    '',
    ...(avisoEn10 ? [avisoEn10, ''] : []),
    '**Contexto** · Cuerpo que menciona DD-20 más abajo, lo que no cuenta como aviso.',
    '',
  ].join('\n');

test('el registro real: cada decisión enmendada lo avisa bajo su título', () => {
  const texto = readFileSync(join(root, 'docs', 'DECISIONS.md'), 'utf8');
  assert.deepEqual(enmiendasSinAviso(texto).map(explicar), []);
});

test('rojo: el índice declara la enmienda y la vieja no lo avisa', () => {
  const faltan = enmiendasSinAviso(registro({ indice: 'Otra forma (enmienda DD-10 §2)' }));
  assert.deepEqual(faltan, [{ de: 20, a: 10 }]);
  assert.match(explicar(faltan[0]), /DD-10 no lo avisa bajo su título/);
});

test('rojo: «sustituye DD-N», sin «a», y en el título de la entrada nueva', () => {
  assert.deepEqual(enmiendasSinAviso(registro({ indice: 'Otra forma (sustituye DD-10)' })), [{ de: 20, a: 10 }]);
  assert.deepEqual(
    enmiendasSinAviso(registro({ indice: 'Otra forma', titulo20: 'Lo nuevo, que revierte DD-10' })),
    [{ de: 20, a: 10 }],
  );
});

test('verde: el aviso bajo el título nombra a la que enmienda, en cualquier línea del bloque de cita', () => {
  const aviso = '> **Enmendada después** · §2 por DD-20 (2026-11-02). Lo vigente es lo que dice esa entrada.';
  assert.deepEqual(enmiendasSinAviso(registro({ indice: 'Otra forma (enmienda DD-10 §2)', avisoEn10: aviso })), []);
  const largo = '> **§4 enmendado por DD-15**: otra cosa.\n>\n> **Enmendada después** · DD-20 (2026-11-02).';
  assert.deepEqual(enmiendasSinAviso(registro({ indice: 'Otra forma (enmienda DD-10)', avisoEn10: largo })), []);
});

test('no cuenta: una mención a una decisión posterior, ni citar sin verbo de cambio', () => {
  assert.deepEqual(enmiendasSinAviso(registro({ indice: 'Sigue a DD-10 y la completa' })), []);
  assert.deepEqual(enmiendasSinAviso(registro({ indice: 'Lo nuevo (enmienda DD-30)' })), []);
});
