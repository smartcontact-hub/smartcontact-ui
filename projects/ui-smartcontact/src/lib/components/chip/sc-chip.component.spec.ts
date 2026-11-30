/*
 * EL ✕ DE UNA ETIQUETA SE ANUNCIA, Y CON EL NOMBRE QUE LE DA QUIEN LA USA.
 *
 * En la variante por defecto el ✕ es el `<svg role="button">` de `p-chip`. PrimeNG 22 lo pinta con el icono
 * `times-circle`, que se marca `aria-hidden="true"`: el tabulador llega a él, pero el lector de pantalla no dice
 * nada. Y su nombre era el texto traducido de PrimeNG, no el `removeAriaLabel` que pasan el Panel («Quitar filtro»),
 * Conversaciones y Numeración especial. Estas pruebas fijan las dos cosas en las dos variantes.
 */
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { ScChipComponent } from './sc-chip.component';

async function montar(entradas: Record<string, unknown>) {
  const fixture = TestBed.createComponent(ScChipComponent);
  for (const [nombre, valor] of Object.entries(entradas)) {
    fixture.componentRef.setInput(nombre, valor);
  }
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture;
}

function quitar(fixture: { nativeElement: unknown }): Element {
  const host = fixture.nativeElement as HTMLElement;
  const el = host.querySelector('[role="button"], button');
  if (!el) throw new Error('sin botón de quitar');
  return el;
}

describe('sc-chip · el botón de quitar', () => {
  beforeEach(() => TestBed.configureTestingModule({}));

  it('variante por defecto: no queda oculto al lector y lleva el nombre del consumidor', async () => {
    const fixture = await montar({ label: 'Cola: Ventas', removable: true, removeAriaLabel: 'Quitar filtro' });
    const boton = quitar(fixture);
    expect(boton.getAttribute('tabindex')).toBe('0');
    expect(boton.closest('[aria-hidden="true"]')).toBeNull();
    expect(boton.getAttribute('aria-label')).toBe('Quitar filtro');
  });

  it('variante por defecto: el nombre sigue al consumidor si cambia', async () => {
    const fixture = await montar({ label: 'Cola: Ventas', removable: true, removeAriaLabel: 'Quitar filtro' });
    fixture.componentRef.setInput('removeAriaLabel', 'Quitar Cola: Ventas');
    fixture.detectChanges();
    await fixture.whenStable();
    expect(quitar(fixture).getAttribute('aria-label')).toBe('Quitar Cola: Ventas');
  });

  it('variante por defecto: si se vuelve removible después de pintarse, tampoco queda oculto', async () => {
    const fixture = await montar({ label: 'Cola: Ventas', removeAriaLabel: 'Quitar filtro' });
    fixture.componentRef.setInput('removable', true);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(quitar(fixture).closest('[aria-hidden="true"]')).toBeNull();
  });

  it('variante label: el botón propio sigue igual', async () => {
    const fixture = await montar({ label: 'Urgente', variant: 'label', removable: true, removeAriaLabel: 'Quitar' });
    const boton = quitar(fixture);
    expect(boton.tagName).toBe('BUTTON');
    expect(boton.getAttribute('aria-label')).toBe('Quitar');
  });
});
