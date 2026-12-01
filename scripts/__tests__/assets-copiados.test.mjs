import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/**
 * UNA CARPETA `assets` QUE EL BUILD NO COPIA SALE ROTA EN PRODUCCIÓN, SIN AVISO.
 *
 * Medido el 2026-11-29: las fichas de Avatar y PhotoUpload de sc-docs pintaban rotas sus ilustraciones de reserva.
 * Los SVG vivían en `projects/sc-docs/src/assets/avatars`, y el build de sc-docs solo copia `public/`: el servidor
 * de desarrollo tampoco los servía, así que nadie lo vio hasta mirar las capturas. Cada aplicación del angular.json
 * declara qué carpetas copia; una `src/assets` con ficheros que no está en esa lista es un recurso que no llega.
 */

const RAIZ = resolve(import.meta.dirname, '../..');

/** Las `src/assets` con ficheros que el build de su aplicación no copia. */
export function assetsSinCopiar(angular, tieneFicheros) {
  const fuera = [];
  for (const [nombre, p] of Object.entries(angular.projects)) {
    const opciones = p.architect?.build?.options;
    if (!opciones || p.projectType === 'library' || !p.sourceRoot) continue;
    const carpeta = `${p.sourceRoot}/assets`;
    if (!tieneFicheros(carpeta)) continue;
    const copia = (opciones.assets ?? []).map((a) => (typeof a === 'string' ? a : a.input).replace(/\/$/, ''));
    if (!copia.includes(carpeta)) fuera.push(`${nombre}: ${carpeta}`);
  }
  return fuera;
}

const tieneFicheros = (rel) => {
  const abs = join(RAIZ, rel);
  if (!existsSync(abs)) return false;
  return readdirSync(abs, { recursive: true, withFileTypes: true }).some((e) => e.isFile());
};

const app = (assets) => ({ projectType: 'application', sourceRoot: 'projects/x/src', architect: { build: { options: { assets } } } });

test('una src/assets con ficheros que el build no copia → rojo, nombrando la aplicación', () => {
  const angular = { projects: { x: app([{ glob: '**/*', input: 'projects/x/public', output: '/' }]) } };
  assert.deepEqual(assetsSinCopiar(angular, () => true), ['x: projects/x/src/assets']);
});

test('copiada, vacía o en una librería → verde', () => {
  const copiada = { projects: { x: app([{ glob: '**/*', input: 'projects/x/src/assets', output: '/assets' }]) } };
  assert.deepEqual(assetsSinCopiar(copiada, () => true), []);
  assert.deepEqual(assetsSinCopiar({ projects: { x: app([]) } }, () => false), []);
  const libreria = { projects: { x: { ...app([]), projectType: 'library' } } };
  assert.deepEqual(assetsSinCopiar(libreria, () => true), []);
});

test('ninguna aplicación del repo tiene una src/assets que su build no copie', () => {
  const angular = JSON.parse(readFileSync(join(RAIZ, 'angular.json'), 'utf8'));
  assert.deepEqual(assetsSinCopiar(angular, tieneFicheros), []);
});
