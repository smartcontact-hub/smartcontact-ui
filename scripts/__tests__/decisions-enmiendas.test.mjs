import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  enmiendasSinAviso,
  explicar,
  ddsSinLinea,
  explicarSinLinea,
  fueraDeSitio,
  explicarFueraDeSitio,
  VIGENTES,
  HISTORIAL,
} from '../decisions-enmiendas.mjs';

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

const leer = (f) => readFileSync(join(root, f), 'utf8');

test('el registro real: cada decisión enmendada lo avisa bajo su título', () => {
  const texto = [VIGENTES, HISTORIAL].map(leer).join('\n');
  assert.deepEqual(enmiendasSinAviso(texto).map(explicar), []);
});

test('el registro real: cada decisión del historial tiene su línea en lo que manda hoy (DD-288)', () => {
  assert.deepEqual(ddsSinLinea(leer(HISTORIAL), leer(VIGENTES)).map(explicarSinLinea), []);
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

test('el registro real: lo que manda hoy no lleva entradas enteras ni filas que apunten a nada', () => {
  assert.deepEqual(explicarFueraDeSitio(fueraDeSitio(leer(HISTORIAL), leer(VIGENTES))), []);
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

// DD-288: el registro, en dos ficheros. Lo que manda hoy lleva el índice (sin cita) y «El resto», una fila por DD.
const VIG = [
  '# Lo que manda hoy',
  '',
  '| Tema | DD |',
  '|---|---|',
  '| Otra forma (enmienda DD-10 §2) | DD-20 |',
  '',
  '| DD | Fecha | Qué decide | Después |',
  '|---|---|---|---|',
  '| DD-10 | 2026-11-01 | Algo viejo que corrige DD-5 | DD-20 |',
  '',
].join('\n');
const HIST = ['# Historial', '', '## DD-20 · 2026-11-02 — Algo nuevo', '', '## DD-10 · 2026-11-01 — Algo viejo', '', '## DD-10·b · 2026-11-01 — Apéndice', ''].join('\n');

test('índice sin cita: su fila declara la enmienda igual que con `> ` delante', () => {
  assert.deepEqual(enmiendasSinAviso(`${VIG}\n${HIST}`), [{ de: 20, a: 10 }]);
});

test('una fila de «El resto» no declara enmiendas: ni su título ni su «Después» cuentan como índice', () => {
  // DD-10 «corrige DD-5» en su fila: DD-5 no está en el historial de prueba, pero si la fila contara, la relación
  // 20→10 de su «Después» sí saldría. Sin la fila del índice, nada.
  const sinIndice = VIG.replace('| Otra forma (enmienda DD-10 §2) | DD-20 |', '| Otra forma | DD-20 |');
  assert.deepEqual(enmiendasSinAviso(`${sinIndice}\n${HIST}`), []);
});

test('ddsSinLinea: verde si cada DD del historial tiene su fila; los apéndices no cuentan', () => {
  assert.deepEqual(ddsSinLinea(HIST, VIG), []);
});

test('ddsSinLinea: rojo si una DD solo entra al historial', () => {
  const sinFila = VIG.replace(/^\| DD-10 \|.*\n/m, '');
  assert.deepEqual(ddsSinLinea(HIST, sinFila), [10]);
  assert.match(explicarSinLinea(10), /DD-10 está en docs\/DECISIONS-HISTORIAL\.md y no tiene su línea aquí/);
});

test('ddsSinLinea: nombrarla en un tema o en «Después» no es su línea', () => {
  const soloNombrada = VIG.replace(/^\| DD-10 \|.*\n/m, '').replace('| Otra forma (enmienda DD-10 §2) | DD-20 |', '| Otra forma (enmienda DD-10 §2) | DD-20 |\n| DD-30 | 2026-11-03 | Otra | DD-10 |');
  assert.deepEqual(ddsSinLinea(HIST, soloNombrada), [10]);
});

test('fueraDeSitio: verde con cada entrada en el historial y cada fila con su entrada', () => {
  assert.deepEqual(fueraDeSitio(HIST, VIG), { entradas: [], huerfanas: [] });
});

test('fueraDeSitio: rojo si una decisión se escribe entera en lo que manda hoy, aunque tenga su fila', () => {
  // La costumbre de antes de DD-288: la entrada arriba del todo. ddsSinLinea no la ve (no está en el historial).
  const conEntrada = VIG.replace('# Lo que manda hoy\n', '# Lo que manda hoy\n\n## DD-30 · 2026-11-03 — Algo más nuevo\n\n**Contexto** · Cuerpo.\n').concat('| DD-30 | 2026-11-03 | Algo más nuevo | |\n');
  assert.deepEqual(ddsSinLinea(HIST, conEntrada), []);
  const r = fueraDeSitio(HIST, conEntrada);
  assert.deepEqual(r.entradas, [30]);
  assert.match(explicarFueraDeSitio(r)[0], /DD-30 está escrita entera aquí: la entrada va en docs\/DECISIONS-HISTORIAL\.md/);
});

test('fueraDeSitio: rojo si una fila apunta a una DD que el historial no tiene', () => {
  const conErrata = VIG.concat('| DD-31 | 2026-11-03 | Número mal escrito | |\n');
  assert.deepEqual(fueraDeSitio(HIST, conErrata).huerfanas, [31]);
  assert.match(explicarFueraDeSitio(fueraDeSitio(HIST, conErrata))[0], /la fila de DD-31 apunta a una decisión que docs\/DECISIONS-HISTORIAL\.md no tiene/);
});
