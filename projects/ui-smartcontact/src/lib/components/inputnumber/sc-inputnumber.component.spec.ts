/*
 * La unidad de un campo numérico tiene que llegar al lector de pantalla.
 *
 * Hasta el 2026-09-13 el sufijo («segundos») era `aria-hidden` y nada lo nombraba: se veía,
 * pero no se oía. Estas pruebas fijan que el campo lo lleva en `aria-describedby`, que
 * convive con el mensaje de ayuda o de error, y que sin sufijo ni mensaje no queda un
 * `aria-describedby` vacío apuntando a nada.
 */
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';

import { ScInputNumberComponent } from './sc-inputnumber.component';

@Component({
  standalone: true,
  imports: [ScInputNumberComponent],
  template: `<p id="fila-ayuda">Cuenta solo las entrantes</p>
    <sc-inputnumber inputId="espera" [suffix]="suffix()" [helperText]="ayuda()" [ariaDescribedBy]="deFuera()" />`,
})
class Host {
  readonly suffix = signal<string | undefined>('segundos');
  readonly ayuda = signal<string | undefined>(undefined);
  readonly deFuera = signal<string | undefined>(undefined);
}

function montar(suffix: string | undefined, ayuda: string | undefined, deFuera?: string) {
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.suffix.set(suffix);
  fixture.componentInstance.ayuda.set(ayuda);
  fixture.componentInstance.deFuera.set(deFuera);
  fixture.detectChanges();
  const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
  const descritoPor = (input.getAttribute('aria-describedby') ?? '')
    .split(' ')
    .filter(Boolean)
    .map((id) => fixture.nativeElement.querySelector(`#${id}`)?.textContent?.trim());
  const sufijo = fixture.nativeElement.querySelector('.sc-inputnumber__suffix') as HTMLElement | null;
  return { input, descritoPor, sufijo };
}

describe('sc-inputnumber · la unidad se oye', () => {
  it('el sufijo describe al campo y no está oculto', () => {
    const { descritoPor, sufijo } = montar('segundos', undefined);
    expect(descritoPor).toEqual(['segundos']);
    expect(sufijo?.getAttribute('aria-hidden')).toBeNull();
  });

  it('con mensaje de ayuda, se oyen los dos: primero la unidad', () => {
    const { descritoPor } = montar('segundos', 'Tras este tiempo se desborda');
    expect(descritoPor).toEqual(['segundos', 'Tras este tiempo se desborda']);
  });

  it('sin sufijo ni mensaje no deja un aria-describedby vacío', () => {
    const { input } = montar(undefined, undefined);
    expect(input.hasAttribute('aria-describedby')).toBe(false);
  });

  it('la ayuda de fuera (`ariaDescribedBy`) se oye después de la unidad y del mensaje (DD-133)', () => {
    const { descritoPor } = montar('segundos', 'Tras este tiempo se desborda', 'fila-ayuda');
    expect(descritoPor).toEqual(['segundos', 'Tras este tiempo se desborda', 'Cuenta solo las entrantes']);
  });
});

@Component({
  standalone: true,
  imports: [ScInputNumberComponent],
  template: `<sc-inputnumber inputId="cola" grouping [(value)]="valor" />`,
})
class HostAgrupado {
  readonly valor = signal<number | null>(1000000);
}

describe('sc-inputnumber · grouping: los miles con punto', () => {
  function montarAgrupado() {
    const fixture = TestBed.createComponent(HostAgrupado);
    fixture.detectChanges();
    const input = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    return { fixture, input };
  }

  it('pinta el valor con punto de miles, en un campo de texto', () => {
    const { input } = montarAgrupado();
    expect(input.value).toBe('1.000.000');
    expect(input.getAttribute('type')).toBe('text');
  });

  it('lo tecleado se lee sin los puntos y se repinta agrupado', () => {
    const { fixture, input } = montarAgrupado();
    input.value = '25000';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.componentInstance.valor()).toBe(25000);
    expect(input.value).toBe('25.000');
  });

  it('vaciado, el valor es null', () => {
    const { fixture, input } = montarAgrupado();
    input.value = '';
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(fixture.componentInstance.valor()).toBeNull();
  });
});
