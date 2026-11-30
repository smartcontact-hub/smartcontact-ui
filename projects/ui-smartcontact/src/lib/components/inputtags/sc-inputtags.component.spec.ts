/*
 * LA LISTA DE ETIQUETAS SE LLAMA COMO EL CAMPO.
 *
 * La raíz de `p-inputtags` es la lista de etiquetas (`role="listbox"`) y PrimeNG la deja sin nombre: el lector
 * anunciaba «lista» a secas antes de llegar al campo de escribir (axe `aria-input-field-name`, en Grupos y en la
 * ficha de entidad de Conversaciones). Estas pruebas fijan que la lista toma el nombre de la etiqueta o de
 * `ariaLabel`, igual que el campo, y que el campo no lo pierde.
 */
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { ScInputTagsComponent } from './sc-inputtags.component';

async function montar(entradas: Record<string, unknown>) {
  const fixture = TestBed.createComponent(ScInputTagsComponent);
  for (const [nombre, valor] of Object.entries(entradas)) {
    fixture.componentRef.setInput(nombre, valor);
  }
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  const host = fixture.nativeElement as HTMLElement;
  return {
    lista: host.querySelector('[role="listbox"]') as HTMLElement,
    campo: host.querySelector('input') as HTMLInputElement,
    rotulo: host.querySelector('label'),
  };
}

describe('sc-inputtags · nombre de la lista de etiquetas', () => {
  beforeEach(() => TestBed.configureTestingModule({}));

  it('con etiqueta: la lista y el campo apuntan a ella', async () => {
    const { lista, campo, rotulo } = await montar({ label: 'Dominios', value: ['empresa.es'] });
    expect(rotulo?.id).toBeTruthy();
    expect(lista.getAttribute('aria-labelledby')).toBe(rotulo!.id);
    expect(campo.getAttribute('aria-labelledby')).toBe(rotulo!.id);
    expect(lista.hasAttribute('aria-label')).toBe(false);
  });

  it('sin etiqueta: la lista toma ariaLabel', async () => {
    const { lista, campo } = await montar({ ariaLabel: 'Destinatarios', value: [] });
    expect(lista.getAttribute('aria-label')).toBe('Destinatarios');
    expect(lista.hasAttribute('aria-labelledby')).toBe(false);
    expect(campo.getAttribute('aria-label')).toBe('Destinatarios');
  });
});
