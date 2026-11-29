import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { EXPORT_PATH } from '../paths.mjs';

/*
 * La página Fundamentos → Tipografía de sc-docs escribe a mano sus tablas (Angular no lee el
 * CSS) y se quedó atrás dos veces sin que nada enrojeciera: el Kit publicó el paso 900 (64 / 78)
 * el 2026-09-02 y la página siguió con 8 tamaños, 7 interlineados y el 900 como «snap»; DD-188
 * añadió Title y Subtitle el 2026-10-09 y la página siguió con 12 estilos y el título de página en
 * h3. Esta prueba la ata a sus fuentes: el export del Kit, los snaps de token-gen y las clases de
 * base/typography.css. Las cifras del texto las cuenta la página de estas tablas.
 */

const ROOT = resolve(import.meta.dirname, '../..');
const leer = (rel) => readFileSync(resolve(ROOT, rel), 'utf8');

const PAGINA = 'projects/sc-docs/src/app/pages/foundations-type/foundations-type.component.ts';
const PLANTILLA = 'projects/sc-docs/src/app/pages/foundations-type/foundations-type.component.html';
const CLASES = 'projects/design-tokens/src/lib/styles/base/typography.css';
const PRIMITIVOS = 'projects/design-tokens/src/lib/styles/tokens/layers/01-primitive.css';

/*
 * Ojo: esta prueba NO importa token-gen.mjs. Ese script acaba en process.exit(0) al cargarse, así
 * que un fichero de test que lo importa termina antes de correr un solo test y node --test lo da
 * por bueno. Los snaps se sacan de lo que token-gen escribió: los pasos del CSS que el Kit no trae.
 */

/** El bloque de un `protected readonly <nombre> = [ … ]` de la página. */
export function bloque(ts, nombre) {
  const ini = ts.indexOf(`protected readonly ${nombre}`);
  assert.ok(ini >= 0, `la página ya no declara ${nombre}`);
  // El `[` del valor, no el del tipo (`TypeRow[]`): sin esto se lee un bloque vacío y todo cuadra.
  const abre = ts.indexOf('= [', ini) + 2;
  let nivel = 0;
  for (let i = abre; i < ts.length; i++) {
    if (ts[i] === '[') nivel++;
    if (ts[i] === ']' && --nivel === 0) {
      const texto = ts.slice(abre, i + 1);
      assert.ok(texto.length > 20, `${nombre} se leyó vacío: la prueba no estaría mirando nada`);
      return texto;
    }
  }
  throw new Error(`${nombre} sin cerrar`);
}

/** `{ step: '300', px: 16 }` → Map('300' → 16). */
export function pasos(texto) {
  return new Map([...texto.matchAll(/step:\s*'(\d+)',\s*px:\s*(\d+)/g)].map((m) => [m[1], Number(m[2])]));
}

/** Las filas de `textStyles`: clase, tamaño e interlineado. */
export function estilos(texto) {
  return [...texto.matchAll(/cls:\s*'([\w-]+)'[^}]*?px:\s*(\d+),\s*line:\s*(\d+)/g)].map((m) => ({
    cls: m[1],
    px: Number(m[2]),
    line: Number(m[3]),
  }));
}

/** Las clases `.sc-text-*` que declara base/typography.css. */
export function clasesDeTypography(css) {
  return new Set([...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/\.(sc-text-[a-z0-9-]+)/g)].map((m) => m[1]));
}

/** `{ "300": { "$value": 16 } }` → Map('300' → 16). */
const delKit = (rama) => new Map(Object.entries(rama).map(([paso, v]) => [paso, v.$value]));

const kit = JSON.parse(readFileSync(EXPORT_PATH, 'utf8'))['aura/custom'].primitive.typography;
const ts = leer(PAGINA);

test('la escala de tamaños de la página es la que publica el Kit, paso a paso', () => {
  assert.deepEqual(pasos(bloque(ts, 'sizes')), delKit(kit.font.size));
});

test('los interlineados de la página son los que publica el Kit, paso a paso', () => {
  assert.deepEqual(pasos(bloque(ts, 'lineHeights')), delKit(kit.line.height));
});

test('los pesos de la página son los que publica el Kit', () => {
  const pagina = new Map([...bloque(ts, 'weights').matchAll(/key:\s*'(\w+)'[^}]*value:\s*(\d+)/g)].map((m) => [m[1], Number(m[2])]));
  assert.deepEqual(pagina, delKit(kit.font.weight));
});

test('los snaps que nombra el pie son los pasos del CSS que el Kit no trae', () => {
  const pagina = [...bloque(ts, 'fontSizeSnaps').matchAll(/'(\d+)'/g)].map((m) => m[1]);
  const css = [...leer(PRIMITIVOS).matchAll(/--sc-font-size-(\d+):/g)].map((m) => m[1]);
  assert.ok(css.length > 0, 'no se leyó ningún --sc-font-size-* del CSS');
  assert.deepEqual(pagina, css.filter((paso) => !(paso in kit.font.size)));
});

test('la página enseña cada clase .sc-text-* del DS, ni una más ni una menos', () => {
  const pagina = estilos(bloque(ts, 'textStyles')).map((e) => e.cls);
  assert.deepEqual(new Set(pagina), clasesDeTypography(leer(CLASES)));
  assert.equal(pagina.length, new Set(pagina).size, 'una clase repetida en la tabla');
});

test('cada estilo dice el tamaño y el interlineado que resuelve su clase', async () => {
  // FIGMA_TEXT_STYLES es la tabla que audit:text-styles resuelve contra el CSS, de la clase al píxel.
  const { FIGMA_TEXT_STYLES } = await import('../audit-text-styles.mjs');
  const real = new Map(FIGMA_TEXT_STYLES.map((e) => [e.clase, `${e.size}/${e.lh}`]));
  for (const e of estilos(bloque(ts, 'textStyles'))) {
    assert.equal(`${e.px}/${e.line}`, real.get(e.cls), `${e.cls} en la página`);
  }
});

test('ningún texto de la página escribe a mano cuántos estilos, tamaños o interlineados hay', () => {
  const html = leer(PLANTILLA);
  for (const lang of ['es', 'en']) {
    const t = JSON.parse(leer(`projects/sc-docs/public/assets/i18n/${lang}.json`)).fundamentos.type;
    assert.match(t.lead, /\{\{estilos\}\}/, `${lang}: la entradilla debe contar los estilos de la tabla`);
    assert.match(t.leadNote, /\{\{tamanos\}\}.*\{\{interlineados\}\}/, `${lang}: la nota debe contar tamaños e interlineados`);
    assert.match(t.foot, /\{\{snaps\}\}/, `${lang}: el pie debe nombrar los snaps de la tabla`);
    for (const [clave, texto] of Object.entries({ lead: t.lead, leadNote: t.leadNote, foot: t.foot })) {
      assert.doesNotMatch(texto, /\b(\d+|doce|catorce|twelve|fourteen)\s+(estilos|tamaños|interlineados|text styles|sizes|line heights)\b/i, `${lang}.${clave}`);
    }
  }
  assert.match(html, /translate:\s*\{\s*estilos:\s*textStyles\.length\s*\}/);
  assert.match(html, /tamanos:\s*sizes\.length,\s*interlineados:\s*lineHeights\.length/);
  assert.match(html, /snaps:\s*fontSizeSnaps\.join/);
  assert.doesNotMatch(html, />\s*\d+\s+estilos\s*</, 'la plantilla escribe a mano cuántos estilos hay');
});
