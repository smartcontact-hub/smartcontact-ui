import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { revisar, servidoresDe } from '../aviso-legal-llamadas.mjs';

const RAIZ = 'projects/sc-docs/src';
const AVISO = readFileSync(join(RAIZ, 'app/pages/aviso-legal/aviso-legal.component.html'), 'utf8');

function fuentes(dir = RAIZ, acc = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const ruta = join(dir, e.name);
    if (e.isDirectory()) fuentes(ruta, acc);
    else if (/\.(ts|html)$/.test(e.name)) acc.push({ fichero: ruta, texto: readFileSync(ruta, 'utf8') });
  }
  return acc;
}

/* El verde se mide contra el código real: un fixture amable probaría el fixture. Los rojos son las dos derivas que
 * pueden pasar, y la primera ya pasó (2026-11-04): entra una llamada y el aviso no se entera. */

test('el aviso legal cuenta todo lo que sc-docs llama fuera', () => {
  const todas = fuentes();
  assert.ok(todas.length > 100, `esperaba leer el código de sc-docs entero, leí ${todas.length} ficheros`);
  assert.deepEqual(revisar(todas, AVISO), []);
});

test('ve la llamada del asistente en el código real: sin ella, el verde de arriba no mediría nada', () => {
  const vistos = fuentes().flatMap((f) => servidoresDe(f.texto, f.fichero));
  assert.ok(vistos.some((s) => /\.workers\.dev$/.test(s)), 'no encontró el Worker de «Pregunta a la IA»');
});

test('rojo: una llamada a un Worker que el aviso legal no cuenta', () => {
  const codigo = [{ fichero: 'ask.ts', texto: "export const ASK = 'https://sc-docs-ask.ejemplo.workers.dev/ask';" }];
  const fallos = revisar(codigo, '<p>La página no llama a nadie.</p>');
  assert.equal(fallos.length, 1);
  assert.match(fallos[0], /no cuenta «Pregunta a la IA»/);
});

test('rojo: un servidor nuevo que nadie ha clasificado', () => {
  const codigo = [{ fichero: 'medir.ts', texto: "fetch('https://stats.ejemplo.com/collect', { method: 'POST' });" }];
  const fallos = revisar(codigo, AVISO);
  assert.ok(fallos.some((f) => /«stats\.ejemplo\.com» no está en ENLACES ni en LLAMADAS/.test(f)), fallos.join('\n'));
});

test('rojo: el aviso sigue contando un servicio al que el código ya no llama', () => {
  const fallos = revisar([{ fichero: 'a.ts', texto: "const repo = 'https://github.com/x/y';" }], AVISO);
  assert.ok(fallos.some((f) => /ya no llama a ese servicio/.test(f)), fallos.join('\n'));
});

test('una dirección en un comentario no cuenta, ni en TypeScript ni en una plantilla', () => {
  assert.deepEqual(servidoresDe("// https://stats.ejemplo.com\n/* https://otro.ejemplo.com */\nconst a = 1;", 'a.ts'), []);
  assert.deepEqual(servidoresDe('<!-- https://stats.ejemplo.com --><p>hola</p>', 'a.html'), []);
  assert.deepEqual(servidoresDe("const a = 'https://Primeng.dev/button';", 'a.ts'), ['primeng.dev']);
});
