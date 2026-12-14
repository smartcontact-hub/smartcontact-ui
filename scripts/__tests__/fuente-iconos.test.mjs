import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { URL } from 'node:url';

import { create as abrirFuente } from 'fontkit';

import { destinosDelDs, FUENTE, fueraDeLaCaja, MANIFIESTO, nombresConstruidos, nombresEnTexto, nombresMaterial, retoques, revisar } from '../fuente-iconos.mjs';

// El catálogo y los alias se leen de los ficheros REALES del paquete de iconos: si cambian de forma y el gate deja de
// leerlos, se queda mudo (verde por no mirar nada).
const leer = (ruta) => readFileSync(new URL(`../../${ruta}`, import.meta.url), 'utf8');
const MATERIAL = nombresMaterial(leer('projects/ui-smartcontact-icons/src/lib/icons/sc-material-symbols.generated.ts'));

test('lee el catálogo de Material del fichero generado', () => {
  assert.ok(MATERIAL.size > 4000, `solo ${MATERIAL.size} nombres`);
  for (const n of ['close', 'more_vert', 'headphones', '123']) assert.ok(MATERIAL.has(n), n);
  assert.ok(!MATERIAL.has('arrow-right'), 'un alias no es un nombre de Material');
});

test('los alias del DS y los PrimeIcons heredados llegan a su nombre de Material', () => {
  const destinos = new Set(destinosDelDs(leer('projects/ui-smartcontact-icons/src/lib/icons/sc-icon.types.ts'), MATERIAL));
  assert.ok(destinos.has('delete'), 'trash → delete');
  assert.ok(destinos.has('arrow_forward'), 'arrow-right → arrow_forward');
  assert.ok(destinos.has('close'), 'pi pi-times → close');
  assert.ok(destinos.has('info'), 'pi pi-info-circle → info');
  for (const d of destinos) assert.ok(MATERIAL.has(d), `${d} no es de Material`);
});

test('ve los nombres entre comillas, en clases de glifo y en datos', () => {
  const html = `<sc-icon name="headphones" /> <sc-button icon="more_vert" /> <span class="sc-icon-font sc-icon-font--search"></span>
    <sc-icon [name]="abierto ? 'expand_less' : 'expand_more'" />`;
  const ts = `const CANALES = { voz: 'call', chat: \`chat\` }; { "icono": "mail" }`;
  assert.deepEqual([...nombresEnTexto(html, MATERIAL)].sort(), ['expand_less', 'expand_more', 'headphones', 'more_vert', 'search']);
  assert.deepEqual([...nombresEnTexto(ts, MATERIAL)].sort(), ['call', 'chat', 'mail']);
});

test('no cuenta lo que no es un nombre: alias, clases de PrimeIcons, palabras sueltas', () => {
  assert.deepEqual([...nombresEnTexto(`'arrow-right' "pi pi-times" 'Cerrar sesión' 'sc-icon-font--sm'`, MATERIAL)], []);
});

test('caza el nombre armado a trozos (lo único que el barrido de literales no ve)', () => {
  const malos = [`const i = 'arrow_' + dir;`, 'const i = `arrow_${dir}`;', 'clase = `sc-icon-font sc-icon-font--arrow_${dir}`;', `[name]="'keyboard_arrow_' + lado"`];
  for (const m of malos) assert.equal(nombresConstruidos(m, MATERIAL).length, 1, m);
});

test('deja pasar un nombre ENTERO en una variable y las claves de traducción', () => {
  const buenos = [
    'return `sc-icon-font sc-icon-font--${iconName}`;', // el DS con el [icon] de sus botones
    'clases.push(`sc-icon-font--${options.size}`);',
    'this.translate.instant(`agents.form.advanced.integracion.iframe_${value}`)',
    'return grupos === 1 ? `${base}_one` : base;',
    "link.download = `credenciales_temporales_${fecha}.csv`;",
  ];
  for (const b of buenos) assert.deepEqual(nombresConstruidos(b, MATERIAL), [], b);
});

const manifiesto = { origen: { paquete: 'x@1', sha256: 'o1' }, sha256: 'r1', iconos: ['close', 'more_vert'] };

test('en verde cuando la fuente lleva todo lo nombrado y casa con su manifiesto y su origen', () => {
  assert.deepEqual(revisar({ necesarios: new Set(['close']), construidos: [], manifiesto, shaRecorte: 'r1', shaOrigen: 'o1' }), []);
});

test('rojo: un icono nombrado que la fuente no lleva', () => {
  const p = revisar({ necesarios: new Set(['close', 'pets']), construidos: [], manifiesto, shaRecorte: 'r1', shaOrigen: 'o1' });
  assert.equal(p.length, 1);
  assert.match(p[0], /pets/);
});

test('rojo: la fuente cambió sin su manifiesto, o la instalada no es la de origen', () => {
  assert.match(revisar({ necesarios: new Set(), construidos: [], manifiesto, shaRecorte: 'otro', shaOrigen: 'o1' })[0], /sha256 distinto/);
  assert.match(revisar({ necesarios: new Set(), construidos: [], manifiesto, shaRecorte: 'r1', shaOrigen: 'otra' })[0], /@fontsource/);
});

test('rojo: sin manifiesto, y un nombre armado a trozos aunque todo lo demás esté bien', () => {
  assert.match(revisar({ necesarios: new Set(), construidos: [], manifiesto: null }).at(-1), /no está generada/);
  const p = revisar({ necesarios: new Set(), construidos: [{ ruta: 'a.ts', linea: 3, trozo: "'arrow_' +" }], manifiesto, shaRecorte: 'r1', shaOrigen: 'o1' });
  assert.match(p[0], /^a\.ts:3 .*a trozos/);
});

test('rojo: la Rounded instalada no es de la que salió el «+»', () => {
  const conRedondo = { ...manifiesto, redondo: { paquete: 'r@1', sha256: 'd1' } };
  assert.deepEqual(revisar({ necesarios: new Set(), construidos: [], manifiesto: conRedondo, shaRecorte: 'r1', shaOrigen: 'o1', shaRedondo: 'd1' }), []);
  assert.match(revisar({ necesarios: new Set(), construidos: [], manifiesto: conRedondo, shaRecorte: 'r1', shaOrigen: 'o1', shaRedondo: 'otra' })[0], /Rounded/);
});

/* DD-287: la fuente REAL del DS, medida con fontkit (no con la herramienta que la generó). */
const fuenteReal = abrirFuente(readFileSync(new URL(`../../${FUENTE}`, import.meta.url)));
const setReal = JSON.parse(leer(MANIFIESTO)).iconos;

test('la fuente del DS: cada icono en su caja, un glifo por nombre y el «+» redondeado', () => {
  assert.ok(setReal.length > 300, `solo ${setReal.length} iconos`);
  assert.deepEqual(fueraDeLaCaja(fuenteReal, setReal), []);
});

test('rojo: un glifo que sale de su caja, un nombre que no es glifo y un «+» de rectas', () => {
  const glifo = (bbox, comandos = ['moveTo', 'quadraticCurveTo', 'closePath']) => ({ path: { bbox, commands: comandos.map((command) => ({ command })) } });
  const glifos = [glifo({ minX: 0, minY: 0, maxX: 960, maxY: 960 }), glifo({ minX: -20, minY: 100, maxX: 980, maxY: 800 }), glifo({ minX: 200, minY: 200, maxX: 760, maxY: 760 }, ['moveTo', 'lineTo', 'closePath'])];
  const falsa = {
    numGlyphs: glifos.length,
    getGlyph: (id) => glifos[id],
    glyphForCodePoint: () => null,
    layout: (n) => ({ glyphs: { circle: [{ id: 0 }], groups: [{ id: 1 }], add: [{ id: 2, ...glifos[2] }] }[n] ?? [{ id: 0 }, { id: 0 }] }),
  };
  const p = fueraDeLaCaja(falsa, ['circle', 'groups', 'add', 'pets']);
  assert.equal(p.length, 3, p.join('\n'));
  assert.match(p.find((x) => x.startsWith('«pets»')), /palabra/);
  assert.match(p.find((x) => x.startsWith('groups')), /sale 0\.29 px/);
  assert.match(p.find((x) => x.includes('«+»')), /rectas/);
});

test('caza el retoque de un icono en una hoja de estilos (DD-286, DD-287)', () => {
  const malas = [
    'sc-icon { scale: 1.2; }',
    '.fila .sc-icon { transform: translateY(1px); }',
    '.boton sc-icon { margin-inline-start: -2px; }',
    '.titulo sc-icon { font-variation-settings: "wght" 600; }',
    '.x .sc-icon-font::before { transform: scale(1.1) }',
  ];
  for (const m of malas) assert.equal(retoques([{ ruta: 'projects/supervisor/src/a.scss', texto: m }]).length, 1, m);
});

test('deja la talla, el color, el giro, lo que se mueve al pasar y los ejes en el paquete de iconos', () => {
  const buenas = [
    'sc-icon { font-size: var(--sc-icon-size); color: var(--sc-icon-subtle); }',
    '.cargando sc-icon { transform: rotate(90deg); }',
    '.enlace:hover sc-icon { transform: translateX(2px); }',
    '.caja { scale: 1.2; }',
    '/* sc-icon { scale: 2 } */ .otra { color: red; }',
  ];
  for (const b of buenas) assert.deepEqual(retoques([{ ruta: 'projects/supervisor/src/a.scss', texto: b }]), [], b);
  assert.deepEqual(retoques([{ ruta: 'projects/ui-smartcontact-icons/src/lib/styles/x.css', texto: ".sc-icon { font-variation-settings: 'FILL' 0; }" }]), []);
  assert.equal(retoques([{ ruta: 'projects/ui-smartcontact-icons/src/lib/styles/x.css', texto: '.sc-icon { scale: calc(24 / 18); }' }]).length, 1);
});
