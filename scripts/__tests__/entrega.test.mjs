// Las piezas puras de la entrega a desarrollo (scripts/entrega.mjs y scripts/entrega-pagina.mjs): lo que decide qué
// variable se nombra, qué valor sale marcado como suelto, qué parte de un texto es dato y cómo se juntan las piezas.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { aOklab, calculadoDe, conDatos, enDesarrollo, fisica, literalCalculado, masCercana, resolverVar, suelto, variablesDelTema } from '../entrega.mjs';
import { enSuTema, fragmento, hoja, limpieza, piezasJuntas, textosJuntos } from '../entrega-pagina.mjs';

const tema = new Set(['--sc-spacing-1', '--sc-border-default', '--sc-radius-400']);

test('resolverVar: llega hasta la variable del tema y sustituye las de la pantalla', () => {
  const declarado = { '--s-2': 'var(--sc-spacing-1)', '--tp-borde': 'var(--sc-border-default)', '--tp-suelto': '6px' };
  const buscar = (n) => declarado[n] ?? null;
  assert.equal(resolverVar('var(--s-2) var(--s-2)', buscar, tema), 'var(--sc-spacing-1) var(--sc-spacing-1)');
  assert.equal(resolverVar('1px solid var(--tp-borde)', buscar, tema), '1px solid var(--sc-border-default)');
  assert.equal(resolverVar('var(--tp-suelto)', buscar, tema), '6px');
  assert.equal(resolverVar('var(--p-button-padding-x)', buscar, tema), 'var(--p-button-padding-x)');
  assert.equal(resolverVar('var(--nadie, 4px)', buscar, tema), '4px');
});

test('suelto: marca el color o la medida escritos a mano, no la raya de 1px ni el 0 ni el porcentaje', () => {
  assert.equal(suelto('#16834a'), true);
  assert.equal(suelto('0.375rem'), true);
  assert.equal(suelto('color-mix(in oklch, #8b5cf6 15%, #ffffff)'), true);
  assert.equal(suelto('1px solid var(--sc-border-default)'), false);
  assert.equal(suelto('var(--sc-spacing-1)'), false);
  assert.equal(suelto('calc(100% + 2 * var(--sc-spacing-1))'), false);
  assert.equal(suelto('0'), false);
  assert.equal(suelto('81.8182%'), false);
});

test('calculadoDe: las abreviadas salen de sus lados', () => {
  const c = { 'padding-top': '7px', 'padding-right': '14px', 'padding-bottom': '7px', 'padding-left': '14px', 'row-gap': '7px', 'column-gap': '21px', 'border-top-left-radius': '12px' };
  assert.equal(calculadoDe('padding', c), '7px 14px');
  assert.equal(calculadoDe('gap', c), '7px 21px');
  assert.equal(calculadoDe('border-radius', c), '12px');
});

test('conDatos: lo que sale de los datos va entre ‹ ›; lo que es todo dato no es un texto de la pantalla', () => {
  const datos = ['Postventa', 'Reclamaciones', /\b[LMXJVSD](?:–[LMXJVSD])?\b(?=\s|$|,)/];
  assert.deepEqual(conDatos('Aplicado en 3 sitios', datos), { plantilla: 'Aplicado en ‹3› sitios' });
  assert.deepEqual(conDatos('Cambiar el nombre: Postventa', datos), { plantilla: 'Cambiar el nombre: ‹Postventa›' });
  assert.equal(conDatos('L–J 9:00–18:00', datos).tipo, 'dato');
  assert.equal(conDatos('Postventa', datos).tipo, 'dato');
  assert.deepEqual(conDatos('Guardar', datos), { plantilla: 'Guardar' });
});

test('variablesDelTema: lee las seis capas que viajan en el tema de desarrollo', () => {
  const v = variablesDelTema();
  assert.ok(v.size > 500, `solo ${v.size} variables`);
  assert.ok(v.has('--sc-border-default'));
  assert.ok([...v].every((n) => n.startsWith('--sc-')));
});

test('fragmento: la etiqueta de PrimeNG con lo que lleva puesto, sin lo que vale por defecto', () => {
  const eq = { 'sc-button': { primeng: 'button' } };
  const p = { ds: 'sc-button', clase: 'Button' };
  assert.equal(fragmento(p, eq, { severity: 'secondary', text: true, outlined: false, iconPos: 'left', label: 'Añadir pausa' }), '<p-button severity="secondary" [text]="true" label="Añadir pausa" />');
  assert.equal(fragmento({ ds: null, clase: 'Tooltip' }, eq, { content: 'Cerrar', tooltipPosition: 'top' }), 'pTooltip="Cerrar" tooltipPosition="top"');
  assert.match(fragmento({ ds: 'sc-alert-modal', clase: 'ScAlertModalComponent' }, {}, { variant: 'warning', title: '¿Descartar cambios?' }), /^ScDynamicDialogService\.open\(ScAlertModalComponent, \{ inputValues: \{ variant: 'warning', title: '¿Descartar cambios\?' \} \}\)$/);
});

test('piezasJuntas y textosJuntos: una fila por pieza igual y un texto una vez, fuera los datos', () => {
  const ficha = {
    estados: [
      { id: 'a', piezas: [{ ds: 'sc-button', clase: 'Button', props: { severity: 'secondary', label: 'Uno' } }, { ds: 'sc-button', clase: 'Button', props: { severity: 'secondary', label: 'Dos' } }], textos: [{ texto: 'Guardar', tipo: 'botón' }, { texto: '9:00', tipo: 'dato' }] },
      { id: 'b', piezas: [{ ds: 'sc-button', clase: 'Button', props: { severity: 'primary', label: 'Uno' } }], textos: [{ texto: 'Guardar', tipo: 'botón' }] },
    ],
  };
  const g = piezasJuntas(ficha);
  assert.equal(g.length, 2);
  assert.deepEqual(g[0].valores, ['Uno', 'Dos']);
  assert.equal(g[0].maximo, 2);
  const t = textosJuntos(ficha);
  assert.deepEqual(t, [{ texto: 'Guardar', tipo: 'botón', estados: ['a', 'b'] }]);
});

test('aOklab: rgb, oklch y color(srgb) caen en el mismo sitio; lo que no es un color, null', () => {
  const blanco = aOklab('rgb(255, 255, 255)');
  assert.ok(Math.abs(blanco.L - 1) < 1e-3 && Math.abs(blanco.a) < 1e-3);
  const verde = aOklab('rgb(22, 131, 74)');
  const mismo = aOklab('color(srgb 0.0862745 0.513725 0.290196)');
  assert.ok(Math.hypot(verde.L - mismo.L, verde.a - mismo.a, verde.b - mismo.b) < 1e-3);
  assert.equal(aOklab('oklch(0.5 0.1 150 / 0.4)').alfa, 0.4);
  assert.equal(aOklab('12px'), null);
});

test('masCercana: la variable igual, la parecida o ninguna; la familia semántica y el nombre con palabra ganan', () => {
  const valores = {
    '--sc-radius-sm': { color: null, px: 6 },
    '--sc-radius-200': { color: null, px: 6 },
    '--sc-spacing-0-5': { color: null, px: 7 },
    '--sc-color-green-700': { color: 'rgb(22, 131, 74)', px: null },
    '--sc-bg-success': { color: 'rgb(22, 131, 74)', px: null },
    '--sc-bg-subtle': { color: 'rgb(242, 242, 245)', px: null },
    '--sc-text-subtle': { color: 'rgb(110, 115, 135)', px: null },
  };
  assert.deepEqual(masCercana('border-radius', '6px', valores), { variable: '--sc-radius-sm', css: 'var(--sc-radius-sm)', igual: true, diferencia: '0px' });
  assert.deepEqual(masCercana('background', 'rgb(22, 131, 74)', valores), { variable: '--sc-bg-success', css: 'var(--sc-bg-success)', igual: true, diferencia: 'ΔE 0.000' });
  const gris = masCercana('background', 'rgb(240, 240, 243)', valores);
  assert.equal(gris.variable, '--sc-bg-subtle');
  assert.equal(gris.igual, false);
  assert.match(masCercana('background', 'rgb(22, 131, 74)', valores, 'repeating-linear-gradient(135deg, red 0 1px), #16834a').diferencia, /solo el color de debajo/);
  // Un texto gris: la paleta queda más cerca, pero el texto semántico gana mientras no se aleje más de 0,02 por familia.
  const masValores = { ...valores, '--sc-color-blue-300': { color: 'rgb(121, 142, 171)', px: null }, '--sc-text-disabled': { color: 'rgb(143, 151, 163)', px: null } };
  assert.equal(masCercana('color', 'rgb(133, 138, 158)', masValores).variable, '--sc-text-disabled');
  // …salvo que la paleta valga exactamente lo mismo: eso es un cambio mecánico.
  assert.equal(masCercana('color', 'rgb(121, 142, 171)', masValores).variable, '--sc-color-blue-300');
  assert.deepEqual(masCercana('color', 'rgb(255, 0, 0)', valores), { variable: null });
  assert.equal(masCercana('padding', '6px', valores).variable, '--sc-spacing-0-5');
  assert.equal(masCercana('box-shadow', 'rgb(0, 0, 0) 0px 1px 2px', valores), null);
});

test('limpieza: cada valor en su grupo, por regla', () => {
  const h1 = { selector: '.marca', propiedad: 'border-radius', valor: '0.375rem', calculado: '6px', propuesta: { variable: '--sc-radius-md', css: 'var(--sc-radius-md)', igual: true } };
  const h2 = { selector: '.pista', propiedad: 'background', valor: '#f0f0f3', calculado: 'rgb(240, 240, 243)', propuesta: { variable: '--sc-bg-subtle', css: 'var(--sc-bg-subtle)', igual: false, diferencia: 'ΔE 0.006' } };
  const h3 = { selector: '.cerrado', propiedad: 'color', valor: '#858a9e', calculado: 'rgb(133, 138, 158)', propuesta: { variable: null } };
  const md = limpieza({ titulo: 'Editor', commit: 'abc', generada: '2026-11-30T10:00:00Z', estados: [{}, {}] }, [h1, h2, h3]);
  assert.match(md, /\*\*3 valores\*\*: 1 con la variable ya en el tema, 1 con una parecida y 1 sin sustituto/);
  assert.match(md, /\| `\.marca` \| border-radius \| `0\.375rem` \| `var\(--sc-radius-md\)` \|/);
});

test('enDesarrollo: la --p-* de su tema que vale lo mismo, o el valor tal como se ve; lo que no es medida, tal cual', () => {
  const dev = {
    '--p-text-muted-color': { color: 'rgb(79, 86, 99)', px: null },
    '--p-gray-600': { color: 'rgb(79, 86, 99)', px: null },
    '--p-border-radius-md': { color: null, px: 6 },
    '--p-typography-font-size-100': { color: null, px: 12 },
    '--p-focus-ring-width': { color: null, px: 2 },
    '--p-content-border-color': { color: 'rgb(229, 231, 235)', px: null },
  };
  // Igual en el semántico y en la paleta: gana el semántico.
  assert.deepEqual(enDesarrollo('color', 'var(--sc-text-secondary)', 'rgb(79, 86, 99)', dev), { css: 'var(--p-text-muted-color)', variable: true });
  assert.deepEqual(enDesarrollo('border-radius', 'var(--sc-radius-md)', '6px', dev), { css: 'var(--p-border-radius-md)', variable: true });
  assert.deepEqual(enDesarrollo('font-size', 'var(--sc-font-size-caption)', '12px', dev), { css: 'var(--p-typography-font-size-100)', variable: true });
  assert.deepEqual(enDesarrollo('border-bottom', '1px solid var(--sc-border-default)', '1px solid rgb(229, 231, 235)', dev), { css: '1px solid var(--p-content-border-color)', variable: true });
  // Sin escala de espaciado en su tema: el valor. Uno parecido no vale: el valor.
  assert.deepEqual(enDesarrollo('gap', 'var(--sc-spacing-0-25)', '3.5px', dev), { css: '3.5px', variable: false });
  assert.deepEqual(enDesarrollo('padding', '0 var(--sc-spacing-0-25)', '0px 3.5px', dev), { css: '0px 3.5px', variable: false });
  assert.deepEqual(enDesarrollo('border-radius', 'var(--sc-radius-sm)', '5.25px', dev), { css: '5.25px', variable: false });
  assert.deepEqual(enDesarrollo('max-height', 'var(--sc-spacing-25)', '349.9999998px', dev), { css: '350px', variable: false });
  assert.deepEqual(enDesarrollo('inline-size', 'calc(100% / 3)', '398.6666667px', dev), { css: 'calc(100% / 3)', variable: false });
  assert.deepEqual(enDesarrollo('display', 'flex', 'flex', dev), { css: 'flex', variable: false });
});

test('hoja: habla en su tema (--p-* o valores), nunca en --sc-* ni en clases .sc-text-*', () => {
  const regla = (valor, desarrollo) => ({ propiedad: 'color', valor, calculado: 'rgb(79, 86, 99)', suelto: false, desarrollo });
  const ficha = {
    titulo: 'Editor', commit: 'abc', generada: '2026-12-01T10:00:00Z', congelada: false, prototipo: 'https://x', queEs: 'Una ficha.',
    ventana: { ancho: 1440, alto: 900 }, ahora: null, zona: 'Europe/Madrid', equivalencias: {}, reglas: [], fueraDeAlcance: [],
    temaDesarrollo: { origen: 'el zip del plugin', raizTema: 14, raizPagina: 14 },
    estados: [{ id: 'a', titulo: 'A', cuando: 'Siempre.', ruta: '/a', pasos: [], captura: 'estados/a.png', piezas: [], textos: [], iconos: [],
      zonas: [{ nombre: 'Caja', nota: null, estiloDeTexto: 'sc-text-caption-semibold', ancho: 10, alto: 10, caja: null,
        reglas: [regla('var(--sc-text-secondary)', { css: 'var(--p-text-muted-color)', variable: true }), { ...regla('var(--sc-spacing-1)', { css: '14px', variable: false }), propiedad: 'gap' }] }] }],
  };
  const md = hoja(ficha);
  assert.doesNotMatch(md, /--sc-|\.sc-text-|smartcontact-tema/);
  assert.match(md, /`color: var\(--p-text-muted-color\)`/);
  assert.match(md, /`gap: 14px`/);
  assert.match(md, /Estilo de texto del Kit: caption semibold/);
  assert.deepEqual(enSuTema(ficha), { conVariable: 1, total: 2 });
});

test('masCercana: dos medidas, cada una con la suya; un borde abreviado, por su color', () => {
  const valores = { '--sc-spacing-0-5': { px: 7 }, '--sc-spacing-1': { px: 14 }, '--sc-border-default': { color: 'rgb(229, 231, 235)' } };
  assert.deepEqual(masCercana('padding', '7px 14px', valores), { variable: '--sc-spacing-0-5 --sc-spacing-1', css: 'var(--sc-spacing-0-5) var(--sc-spacing-1)', igual: true, diferencia: '0px · 0px' });
  assert.equal(masCercana('padding', '0px 14px', valores).css, '0 var(--sc-spacing-1)');
  assert.equal(masCercana('border-bottom', '1px solid rgb(229, 231, 235)', valores).css, '1px solid var(--sc-border-default)');
  // Un cuarto de píxel no es el mismo valor; una píldora sí es la píldora del tema.
  assert.equal(masCercana('inline-size', '2px', { '--sc-spacing-0-125': { px: 1.75 } }).igual, false);
  assert.equal(masCercana('border-radius', '999px', { '--sc-radius-full': { px: 9999 } }).igual, true);
  assert.deepEqual(masCercana('max-width', '480px', { '--sc-spacing-25': { px: 350 } }), { variable: null });
});

test('masCercana: un borde abreviado con el color ya en variable se limpia por su grosor, leído de lo escrito', () => {
  const valores = { '--sc-focus-ring-width': { px: 2 }, '--sc-border-focus': { color: 'rgb(37, 99, 235)' } };
  // Sin calculado: una regla de `:focus` no se ve en la captura, pero lo escrito basta.
  assert.deepEqual(masCercana('outline', null, valores, '2px solid var(--sc-border-focus)'), {
    variable: '--sc-focus-ring-width',
    css: 'var(--sc-focus-ring-width) solid var(--sc-border-focus)',
    igual: true,
    diferencia: '0px',
  });
  assert.deepEqual(masCercana('outline', null, valores, '3px solid var(--sc-border-focus)'), { variable: null });
  // Un borde no es el anillo de foco: sin grosores de borde en el tema, no hay sustituto.
  assert.deepEqual(masCercana('border-bottom', null, valores, '2px solid var(--sc-border-focus)'), { variable: null });
});

test('fisica: la propiedad lógica y la física que mueve son la misma', () => {
  assert.equal(fisica('max-block-size'), 'max-height');
  assert.equal(fisica('inline-size'), 'width');
  assert.equal(fisica('padding-inline-start'), 'padding-left');
  assert.equal(fisica('margin-block-end'), 'margin-bottom');
  assert.equal(fisica('inset-inline-end'), 'right');
  assert.equal(fisica('border-block-start-color'), 'border-top-color');
  assert.equal(fisica('border-start-end-radius'), 'border-top-right-radius');
  assert.equal(fisica('max-height'), 'max-height');
});

test('literalCalculado: hex, rem y px como los pinta el navegador; lo demás, null', () => {
  assert.equal(literalCalculado('#f0f0f3'), 'rgb(240, 240, 243)');
  assert.equal(literalCalculado('#fff'), 'rgb(255, 255, 255)');
  assert.equal(literalCalculado('0.5rem 1rem'), '8px 16px');
  assert.equal(literalCalculado('color-mix(in oklch, #8b5cf6 15%, #ffffff)'), null);
  assert.equal(literalCalculado('1 1 18rem'), null);
});
