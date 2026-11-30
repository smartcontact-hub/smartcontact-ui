/*
 * UNA PESTAÑA NO APUNTA A UN PANEL QUE NO EXISTE.
 *
 * `sc-tabs` no pinta paneles: el cuerpo lo pinta quien la usa, debajo. Pero `p-tab` escribe siempre
 * `aria-controls="<id>_tabpanel_<valor>"`, y ese id no está en la página: un lector que lo siga no llega a nada (axe
 * `aria-valid-attr-value`). Estas pruebas fijan que la pestaña va sin él y que lo demás de PrimeNG sigue en su sitio.
 */
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ScTabsComponent } from './sc-tabs.component';

async function montar() {
  const fixture = TestBed.createComponent(ScTabsComponent);
  fixture.componentRef.setInput('ariaLabel', 'Canal');
  fixture.componentRef.setInput('tabs', [
    { value: 'chat', label: 'Chat' },
    { value: 'email', label: 'Email' },
  ]);
  fixture.componentRef.setInput('value', 'chat');
  fixture.detectChanges();
  await fixture.whenStable();
  fixture.detectChanges();
  return fixture;
}

describe('sc-tabs · pestañas sin panel', () => {
  // jsdom no tiene ResizeObserver y `p-tablist` lo usa para la raya que se desliza.
  beforeEach(() => {
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} });
    TestBed.configureTestingModule({});
  });

  it('ninguna pestaña lleva aria-controls', async () => {
    const fixture = await montar();
    const tabs = [...(fixture.nativeElement as HTMLElement).querySelectorAll('[role="tab"]')];
    expect(tabs.length).toBe(2);
    for (const tab of tabs) expect(tab.hasAttribute('aria-controls')).toBe(false);
  });

  it('al cambiar de pestaña tampoco vuelve, y la elegida sigue marcada', async () => {
    const fixture = await montar();
    fixture.componentRef.setInput('value', 'email');
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const tabs = [...(fixture.nativeElement as HTMLElement).querySelectorAll('[role="tab"]')];
    expect(tabs.map(t => t.getAttribute('aria-selected'))).toEqual(['false', 'true']);
    for (const tab of tabs) expect(tab.hasAttribute('aria-controls')).toBe(false);
  });

  it('la tira conserva su nombre', async () => {
    const fixture = await montar();
    const tira = (fixture.nativeElement as HTMLElement).querySelector('[role="tablist"]');
    expect(tira?.getAttribute('aria-label')).toBe('Canal');
  });
});
