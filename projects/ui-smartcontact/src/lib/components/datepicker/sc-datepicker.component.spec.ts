/*
 * La ayuda, el error y lo obligatorio de `sc-datepicker` tienen que llegar al `<input>` que recibe el foco, no a la
 * envoltura `<p-datepicker>`: un lector de pantalla anuncia los `aria-*` del elemento enfocado. Hasta que esto se
 * midió, iban en la envoltura (lo mismo que `sc-select` arregló con `pt.label`, DD-133).
 */
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { beforeEach, describe, expect, it } from 'vitest';

import { horaEnUnDia, leerHoraEscrita, ScDatepickerComponent } from './sc-datepicker.component';

@Component({
  imports: [ScDatepickerComponent],
  template: `<sc-datepicker inputId="fecha" label="Fecha" [required]="true" [helperText]="ayuda()" [error]="error()" />`,
})
class Host {
  readonly ayuda = signal<string | undefined>('Día del cierre');
  readonly error = signal<string | undefined>(undefined);
}

beforeEach(() => TestBed.configureTestingModule({ providers: [provideTranslateService({ lang: 'es' })] }));

function montar(ajustes: { error?: string } = {}) {
  const fixture = TestBed.createComponent(Host);
  fixture.componentInstance.error.set(ajustes.error);
  fixture.detectChanges();
  const raiz = fixture.nativeElement as HTMLElement;
  const input = raiz.querySelector<HTMLInputElement>('input#fecha')!;
  return { fixture, raiz, input };
}

describe('sc-datepicker · los aria del campo', () => {
  it('la ayuda describe al <input> enfocable y lo obligatorio se anuncia en él', () => {
    const { raiz, input } = montar();
    expect(input).not.toBeNull();
    const describedby = input.getAttribute('aria-describedby');
    expect(describedby, 'el input enfocable lleva aria-describedby').toBeTruthy();
    expect(raiz.querySelector(`[id="${describedby!}"]`)?.textContent).toContain('Día del cierre');
    expect(input.getAttribute('aria-required')).toBe('true');
  });

  it('con un error, el <input> se marca inválido y el error es lo que lo describe', () => {
    const { raiz, input } = montar({ error: 'Falta la fecha' });
    expect(input.getAttribute('aria-invalid')).toBe('true');
    const describedby = input.getAttribute('aria-describedby');
    expect(raiz.querySelector(`[id="${describedby!}"]`)?.textContent).toContain('Falta la fecha');
  });
});

/* Los dos modos que pasan tal cual al nativo: días sueltos (su valor va en `dates`) y solo la hora. */
@Component({
  imports: [ScDatepickerComponent],
  template: `
    <sc-datepicker inline selectionMode="multiple" ariaLabel="Festivos" [(dates)]="dias" />
    <sc-datepicker inputId="hora" timeOnly ariaLabel="Apertura" [(value)]="hora" />
  `,
})
class HostDeModos {
  readonly dias = signal<readonly Date[] | null>(null);
  readonly hora = signal<Date | null>(new Date(2026, 0, 1, 9, 30));
}

describe('sc-datepicker · días sueltos y solo la hora', () => {
  it('en `multiple`, cada día pulsado entra en `dates` y volver a pulsarlo lo quita', () => {
    const fixture = TestBed.createComponent(HostDeModos);
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    const dias = () => [...raiz.querySelectorAll<HTMLElement>('td:not(.p-datepicker-other-month) .p-datepicker-day')];
    dias()[2].click();
    fixture.detectChanges();
    dias()[4].click();
    fixture.detectChanges();
    expect(fixture.componentInstance.dias()?.map((d) => d.getDate())).toEqual([3, 5]);
    dias()[2].click();
    fixture.detectChanges();
    expect(fixture.componentInstance.dias()?.map((d) => d.getDate())).toEqual([5]);
  });

  it('en línea, el título del mes no cambia a la vista de meses: se navega con las flechas (DD-253)', () => {
    const fixture = TestBed.createComponent(HostDeModos);
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    const titulo = raiz.querySelector<HTMLButtonElement>('.p-datepicker-select-month')!;
    expect(titulo.disabled).toBe(true);
    titulo.click();
    fixture.detectChanges();
    expect(raiz.querySelector('.p-datepicker-month-view')).toBeNull();
    expect(raiz.querySelector('.p-datepicker-day-view')).not.toBeNull();
  });

  it('con `timeOnly`, el campo enseña la hora y lleva su nombre accesible', async () => {
    const fixture = TestBed.createComponent(HostDeModos);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('input#hora')!;
    expect(input.value).toBe('09:30');
    expect(input.getAttribute('aria-label')).toBe('Apertura');
  });
});

/* El mes con el que abre, sin marcar nada (DD-254): un diálogo que añade fechas abre en el mes que ya se miraba. */
@Component({
  imports: [ScDatepickerComponent],
  // Como el diálogo de fechas especiales: lo que emite, a una lista, y vacía si no hay nada (`$event ?? []`).
  template: `<sc-datepicker inline selectionMode="multiple" ariaLabel="Fechas" [defaultDate]="junio" [dates]="dias()" (datesChange)="dias.set($event ?? [])" />`,
})
class HostConMesInicial {
  readonly junio = new Date(2030, 5, 15);
  readonly dias = signal<readonly Date[] | null>([]);
}

describe('sc-datepicker · el mes con el que abre (DD-254)', () => {
  async function montarConMes() {
    const fixture = TestBed.createComponent(HostConMesInicial);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    const mes = () => `${raiz.querySelector('.p-datepicker-select-month')?.textContent?.trim()} ${raiz.querySelector('.p-datepicker-select-year')?.textContent?.trim()}`;
    return { fixture, raiz, mes };
  }

  it('con la lista vacía, abre en el mes de `defaultDate` y sin ningún día marcado', async () => {
    const { fixture, raiz, mes } = await montarConMes();
    expect(mes()).toBe('June 2030');
    expect(raiz.querySelectorAll('.p-datepicker-day-selected')).toHaveLength(0);
    expect(fixture.componentInstance.dias()).toEqual([]);
  });

  it('desmarcar el último día no lo mueve de mes', async () => {
    const { fixture, raiz, mes } = await montarConMes();
    for (let i = 0; i < 2; i++) {
      raiz.querySelector<HTMLButtonElement>('.p-datepicker-next-button')!.click();
      fixture.detectChanges();
    }
    const antes = mes();
    const dia = () => raiz.querySelectorAll<HTMLElement>('td:not(.p-datepicker-other-month) .p-datepicker-day')[9];
    dia().click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.componentInstance.dias()?.map((d) => d.getDate())).toEqual([10]);
    dia().click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.componentInstance.dias()).toEqual([]);
    expect(mes()).toBe(antes);
  });
});

/* La hora escrita a mano (DD-278): se lee como se dice y, si no es una hora, se queda escrita y se dice cómo escribirla. */
describe('sc-datepicker · la hora escrita a mano (DD-278)', () => {
  it.each([
    ['8', 8, 0],
    ['08', 8, 0],
    ['20', 20, 0],
    ['830', 8, 30],
    ['0830', 8, 30],
    ['2030', 20, 30],
    ['8:30', 8, 30],
    ['8.30', 8, 30],
    ['8,30', 8, 30],
    ['8h', 8, 0],
    ['8h30', 8, 30],
    ['20 h', 20, 0],
    ['8 30', 8, 30],
    ['8:', 8, 0],
    ['8:3', 8, 3],
    ['23:59', 23, 59],
    ['24:00', 24, 0],
    ['24', 24, 0],
    ['0', 0, 0],
    ['20 : 30 h', 20, 30],
    ['08    h    30', 8, 30],
  ])('«%s» es %i:%i', (texto, horas, minutos) => {
    expect(leerHoraEscrita(texto)).toEqual({ horas, minutos });
  });

  it.each(['25', '25:00', '24:30', '8:60', '860', 'ocho', '8:30:00', '12345', ':30', ''])('«%s» no es una hora', (texto) => {
    expect(leerHoraEscrita(texto)).toBeNull();
  });

  it('el día en que se adelanta el reloj, una hora de las que se saltan no se mueve sola (DD-289)', () => {
    // Las pruebas corren en Node: su zona se cambia con TZ. En Santiago de Chile, el 6 de septiembre de 2026 se pasa de las
    // 23:59 del sábado a la 1:00 del domingo; «0:30» de ese domingo no existe y `setHours` lo dejaba en 01:30.
    const proceso = (globalThis as { process?: { env: Record<string, string | undefined> } }).process;
    expect(proceso).toBeDefined();
    const antes = proceso!.env['TZ'];
    proceso!.env['TZ'] = 'America/Santiago';
    try {
      const domingo = horaEnUnDia(new Date(2026, 8, 6, 12, 0), 0, 30);
      expect([domingo.getHours(), domingo.getMinutes()]).toEqual([0, 30]);
      // Un día normal se queda en su día.
      const martes = horaEnUnDia(new Date(2026, 8, 8, 12, 0), 0, 30);
      expect([martes.getDate(), martes.getHours(), martes.getMinutes()]).toEqual([8, 0, 30]);
    } finally {
      if (antes === undefined) delete proceso!.env['TZ'];
      else proceso!.env['TZ'] = antes;
    }
  });

  it('un texto largo con muchos espacios se lee sin pararse', () => {
    // Con las expresiones solas, 50.000 espacios entre una cifra y una letra costaban unos 4 s; ahora, milésimas. El tope
    // de 250 ms deja margen de sobra a una máquina cargada.
    const inicio = performance.now();
    expect(leerHoraEscrita('8' + ' '.repeat(50_000) + 'x')).toBeNull();
    expect(leerHoraEscrita('8' + ' '.repeat(50_000) + '30')).toEqual({ horas: 8, minutos: 30 });
    expect(performance.now() - inicio).toBeLessThan(250);
  });

  async function montarHora() {
    const fixture = TestBed.createComponent(HostDeModos);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    const input = raiz.querySelector<HTMLInputElement>('input#hora')!;
    const escribir = async (texto: string, salida: 'blur' | 'Enter' = 'blur') => {
      input.value = texto;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      if (salida === 'blur') input.dispatchEvent(new FocusEvent('blur'));
      else input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    return { fixture, raiz, input, escribir };
  }

  it('«830» al salir del campo es las 08:30, en el valor y en el campo', async () => {
    const { fixture, input, escribir } = await montarHora();
    await escribir('830');
    expect(input.value).toBe('08:30');
    const hora = fixture.componentInstance.hora();
    expect([hora?.getHours(), hora?.getMinutes()]).toEqual([8, 30]);
  });

  it('«20» con Intro es las 20:00', async () => {
    const { fixture, input, escribir } = await montarHora();
    await escribir('20', 'Enter');
    expect(input.value).toBe('20:00');
    expect(fixture.componentInstance.hora()?.getHours()).toBe(20);
  });

  it('«24:00» es el final del día: se guarda como 00:00', async () => {
    const { fixture, escribir } = await montarHora();
    await escribir('24:00');
    const hora = fixture.componentInstance.hora();
    expect([hora?.getHours(), hora?.getMinutes()]).toEqual([0, 0]);
  });

  it('lo que no es una hora se queda escrito, en rojo y con cómo escribirla; el valor no cambia', async () => {
    const { fixture, raiz, input, escribir } = await montarHora();
    await escribir('25:00');
    expect(input.value).toBe('25:00');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    const describedby = input.getAttribute('aria-describedby');
    expect(raiz.querySelector(`[id="${describedby!}"]`)?.textContent).toContain('Escribe la hora como 08:30');
    const hora = fixture.componentInstance.hora();
    expect([hora?.getHours(), hora?.getMinutes()]).toEqual([9, 30]);

    await escribir('8.30');
    expect(input.value).toBe('08:30');
    expect(input.getAttribute('aria-invalid')).toBeNull();
  });

  it('arreglar algo rechazado con la misma hora que había también se emite: quien enseñó el aviso lo quita', async () => {
    const { fixture, escribir } = await montarHora();
    const antes = fixture.componentInstance.hora();
    await escribir('ocho');
    expect(fixture.componentInstance.hora()).toBe(antes);
    await escribir('930');
    const despues = fixture.componentInstance.hora();
    expect(despues).not.toBe(antes);
    expect([despues?.getHours(), despues?.getMinutes()]).toEqual([9, 30]);
  });

  it('el campo de hora vacío enseña «hh:mm», no la forma de una fecha', async () => {
    const { fixture, input } = await montarHora();
    fixture.componentInstance.hora.set(null);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(input.getAttribute('placeholder')).toBe('hh:mm');
  });

  it('entrar en el campo de hora no abre el panel de horas y minutos', async () => {
    const { fixture, input } = await montarHora();
    input.dispatchEvent(new FocusEvent('focus'));
    input.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(document.querySelector('.p-datepicker-time-picker')).toBeNull();
  });
});

/* Dónde se dice cómo escribir la hora (DD-278): debajo, con etiqueta; sin ella (una hora dentro de una fila), solo al
 * lector de pantalla y por `timeRejected`, para que quien usa el campo lo enseñe donde le quepa. */
@Component({
  imports: [ScDatepickerComponent],
  template: `
    <sc-datepicker inputId="con" label="Apertura" timeOnly />
    <sc-datepicker inputId="sin" ariaLabel="Cierre" timeOnly (timeRejected)="rechazos.push($event)" />
  `,
})
class HostDeAvisos {
  readonly rechazos: string[] = [];
}

describe('sc-datepicker · dónde se dice cómo escribir la hora (DD-278)', () => {
  async function rechazar(id: string) {
    const fixture = TestBed.createComponent(HostDeAvisos);
    fixture.detectChanges();
    await fixture.whenStable();
    const raiz = fixture.nativeElement as HTMLElement;
    const input = raiz.querySelector<HTMLInputElement>(`input#${id}`)!;
    input.value = 'ocho';
    input.dispatchEvent(new FocusEvent('blur'));
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const aviso = raiz.querySelector(`[id="${input.getAttribute('aria-describedby')!}"]`);
    return { fixture, aviso };
  }

  it('con etiqueta, el aviso se ve debajo del campo', async () => {
    const { aviso } = await rechazar('con');
    expect(aviso?.textContent).toContain('Escribe la hora como 08:30');
    expect(aviso?.closest('.sc-datepicker__sr')).toBeNull();
  });

  it('sin etiqueta, el aviso es solo para el lector y el texto rechazado sale por `timeRejected`', async () => {
    const { fixture, aviso } = await rechazar('sin');
    expect(aviso?.textContent).toContain('Escribe la hora como 08:30');
    expect(aviso?.closest('.sc-datepicker__sr')).not.toBeNull();
    expect(fixture.componentInstance.rechazos).toEqual(['ocho']);
  });
});

@Component({
  imports: [ScDatepickerComponent],
  template: `<sc-datepicker
    selectionMode="range"
    presetsPosition="start"
    [inline]="true"
    [presets]="atajos"
    [range]="rango()"
    (rangeChange)="rango.set($event)"
  />`,
})
class HostDeAtajosEnColumna {
  readonly atajos = [
    { label: 'Primera semana', resolve: () => [new Date(2026, 11, 1), new Date(2026, 11, 7)] as const },
    { label: 'Diciembre', resolve: () => [new Date(2026, 11, 1), new Date(2026, 11, 31)] as const },
  ];
  readonly rango = signal<readonly (Date | null)[] | null>([new Date(2026, 11, 1), new Date(2026, 11, 31)]);
}

describe('sc-datepicker · atajos en columna (`presetsPosition="start"`)', () => {
  function montarColumna() {
    const fixture = TestBed.createComponent(HostDeAtajosEnColumna);
    fixture.detectChanges();
    const raiz = fixture.nativeElement as HTMLElement;
    const atajo = (texto: string) =>
      [...raiz.querySelectorAll<HTMLButtonElement>('.sc-datepicker__preset')].find((b) => b.textContent?.trim() === texto)!;
    const marcados = () =>
      [...raiz.querySelectorAll('.sc-datepicker__preset[aria-pressed="true"]')].map((b) => b.textContent?.trim());
    return { fixture, raiz, atajo, marcados };
  }

  it('van en una columna a la izquierda del calendario, sin «Limpiar», y en un grupo con nombre', () => {
    const { raiz } = montarColumna();
    const panel = raiz.querySelector('.sc-datepicker__panel--presets-start')!;
    expect(panel).not.toBeNull();
    expect(panel.querySelector('.sc-datepicker__bar--start [role="group"]')?.getAttribute('aria-label')).toBe('Atajos');
    expect(panel.querySelector('.sc-datepicker__calendars')).not.toBeNull();
    expect(raiz.querySelector('.sc-datepicker__presets-clear')).toBeNull();
  });

  it('el atajo que da lo elegido va marcado, y al pulsar otro el rango cambia y la marca le sigue', () => {
    const { fixture, atajo, marcados } = montarColumna();
    expect(marcados()).toEqual(['Diciembre']);
    atajo('Primera semana').click();
    fixture.detectChanges();
    expect(fixture.componentInstance.rango()?.map((d) => d?.getDate())).toEqual([1, 7]);
    expect(marcados()).toEqual(['Primera semana']);
  });

  it('un rango que no da ningún atajo, o a medias, no marca ninguno', () => {
    const { fixture, marcados } = montarColumna();
    fixture.componentInstance.rango.set([new Date(2026, 11, 2), new Date(2026, 11, 9)]);
    fixture.detectChanges();
    expect(marcados()).toEqual([]);
    fixture.componentInstance.rango.set([new Date(2026, 11, 1), null]);
    fixture.detectChanges();
    expect(marcados()).toEqual([]);
  });
});
