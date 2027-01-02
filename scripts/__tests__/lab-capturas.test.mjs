import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

/**
 * CADA TARJETA DEL LAB ENSEÑA SU PANTALLA. La captura se cita por su nombre (`captura: '…'`) y vive en
 * `projects/sc-docs/public/lab/<nombre>.webp`: si se cambia uno y no el otro, la tarjeta sale en blanco y el build no
 * dice nada. Y al revés, una captura que ya no cita nadie es peso que se publica para nada.
 */

const RAIZ = resolve(import.meta.dirname, '../..');
const DATOS = join(RAIZ, 'projects/sc-docs/src/app/pages/lab');
const CAPTURAS = join(RAIZ, 'projects/sc-docs/public/lab');

const citadas = (texto) => [...texto.matchAll(/\bcaptura: '([^']+)'/g)].map((m) => m[1]);

/** Lo que falta en la carpeta y lo que sobra. */
export function descuadre(nombres, ficheros) {
  const hay = new Set(ficheros.map((f) => f.replace(/\.webp$/, '')));
  const cita = new Set(nombres);
  return { faltan: [...cita].filter((n) => !hay.has(n)), sobran: [...hay].filter((n) => !cita.has(n)) };
}

test('una captura citada que no está, y una que no cita nadie → rojo, con su nombre', () => {
  const datos = citadas("{ href: '/a', captura: 'uno' }, { captura: 'dos' }");
  assert.deepEqual(descuadre(datos, ['uno.webp', 'tres.webp']), { faltan: ['dos'], sobran: ['tres'] });
});

/**
 * El `id` de una pieza es su dirección (`/lab?ver=<id>`) y la clave de la búsqueda: con dos iguales, el enlace de una
 * abre la otra y las dos se buscan por el texto de la última.
 */
const piezas = (texto) => [...texto.matchAll(/\bid: '([^']+)',\s*tema:/g)].map((m) => m[1]);
const repetidos = (ids) => ids.filter((id, i) => ids.indexOf(id) !== i);

test('dos piezas con el mismo id → rojo, aunque estén en ficheros distintos', () => {
  const ids = piezas("{ id: 'uno', tema: 'a' }, { id: 'dos',\n tema: 'a' }, { id: 'uno', tema: 'b' }, { id: 'uno', titulo: '' }");
  assert.deepEqual(repetidos(ids), ['uno']);
});

test('cada pieza del Lab tiene su propio id', () => {
  const datos = readdirSync(DATOS).filter((f) => f.endsWith('.ts'));
  const ids = datos.flatMap((f) => piezas(readFileSync(join(DATOS, f), 'utf8')));
  assert.ok(ids.length > 30, 'no se han encontrado las piezas: ¿ha cambiado la forma de escribirlas?');
  assert.deepEqual(repetidos(ids), []);
});

test('las capturas del Lab son las que citan sus datos, ni una más ni una menos', () => {
  const datos = readdirSync(DATOS).filter((f) => f.endsWith('.ts'));
  const nombres = datos.flatMap((f) => citadas(readFileSync(join(DATOS, f), 'utf8')));
  assert.ok(nombres.length > 30, 'no se han encontrado las citas: ¿ha cambiado la forma de escribirlas?');
  assert.deepEqual(descuadre(nombres, readdirSync(CAPTURAS)), { faltan: [], sobran: [] });
});
