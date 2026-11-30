// Las piezas puras de la entrega a desarrollo (scripts/entrega.mjs y scripts/entrega-pagina.mjs): lo que decide qué
// variable se nombra, qué valor sale marcado como suelto, qué parte de un texto es dato y cómo se juntan las piezas.
import assert from 'node:assert/strict';
import { test } from 'node:test';

import { calculadoDe, conDatos, resolverVar, suelto, variablesDelTema } from '../entrega.mjs';
import { fragmento, piezasJuntas, textosJuntos } from '../entrega-pagina.mjs';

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
