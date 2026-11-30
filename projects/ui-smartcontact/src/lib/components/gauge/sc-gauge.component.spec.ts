/*
 * UN ANILLO SIN NOMBRE ES DECORATIVO, Y LO DICE.
 *
 * `ariaLabel` documenta «decorativo si null», pero el `<svg>` llevaba `role="img"` siempre: sin nombre, el lector
 * anunciaba una imagen muda (axe `svg-img-alt`). El KPI del Panel lo deja sin nombre cuando la tarjeta entera es
 * pulsable y ya lo nombra. Estas pruebas fijan los dos casos.
 */
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { ScGaugeComponent } from './sc-gauge.component';

function montar(entradas: Record<string, unknown>) {
  const fixture = TestBed.createComponent(ScGaugeComponent);
  for (const [nombre, valor] of Object.entries(entradas)) {
    fixture.componentRef.setInput(nombre, valor);
  }
  fixture.detectChanges();
  return (fixture.nativeElement as HTMLElement).querySelector('svg') as SVGElement;
}

describe('sc-gauge · nombre del anillo', () => {
  beforeEach(() => TestBed.configureTestingModule({}));

  it('con ariaLabel es una imagen con nombre', () => {
    const svg = montar({ segments: [{ value: 3, severity: 'success' }], ariaLabel: '3 de 4 atendidas' });
    expect(svg.getAttribute('role')).toBe('img');
    expect(svg.getAttribute('aria-label')).toBe('3 de 4 atendidas');
    expect(svg.hasAttribute('aria-hidden')).toBe(false);
  });

  it('sin ariaLabel se oculta al lector en vez de anunciar una imagen sin nombre', () => {
    const svg = montar({ segments: [{ value: 3, severity: 'success' }] });
    expect(svg.hasAttribute('role')).toBe(false);
    expect(svg.hasAttribute('aria-label')).toBe(false);
    expect(svg.getAttribute('aria-hidden')).toBe('true');
  });
});
