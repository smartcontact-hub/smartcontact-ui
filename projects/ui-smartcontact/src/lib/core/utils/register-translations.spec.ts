/*
 * EL COPY FIJO DE UN COMPONENTE SE REGISTRA UNA VEZ, NO EN CADA INSTANCIA.
 *
 * Cada `setTranslation` fusiona el diccionario entero del idioma y emite `onTranslationChange`, que marca para revisar
 * cada pipe `translate` de la app. Registrarlo en cada instancia lo pagaba una fila nueva de una lista virtual: medido el
 * 2026-11-29 en `admin/agentes` con la CPU a 4x, un 10 % del tiempo del scroll. Estas pruebas fijan que la segunda
 * instancia no vuelve a registrarlo y que otro `TranslateService` (otra app, otra prueba) sí lo recibe.
 */
import { TestBed } from '@angular/core/testing';
import { TranslateModule, TranslateService, type TranslationObject } from '@ngx-translate/core';
import { beforeEach, describe, expect, it } from 'vitest';

import { ScGroupPopoverComponent } from '../../components/group-popover/sc-group-popover.component';
import { registerScTranslations } from './register-translations';

const DICCIONARIO: Record<string, TranslationObject> = {
  es: { sc: { prueba: { hola: 'Hola' } } },
  en: { sc: { prueba: { hola: 'Hello' } } },
};

/** Cuántas veces avisa el servicio de que cambió un diccionario: lo que paga cada pipe `translate` de la app. */
function contarAvisos(translate: TranslateService): () => number {
  let n = 0;
  translate.onTranslationChange.subscribe(() => n++);
  return () => n;
}

describe('registerScTranslations', () => {
  beforeEach(() => TestBed.configureTestingModule({ imports: [TranslateModule.forRoot()] }));

  it('registra cada idioma la primera vez y no vuelve a hacerlo con el mismo diccionario', () => {
    const translate = TestBed.inject(TranslateService);
    const avisos = contarAvisos(translate);
    registerScTranslations(translate, DICCIONARIO);
    expect(avisos()).toBe(2);
    registerScTranslations(translate, DICCIONARIO);
    registerScTranslations(translate, DICCIONARIO);
    expect(avisos()).toBe(2);
    translate.use('en');
    expect(translate.instant('sc.prueba.hola')).toBe('Hello');
  });

  it('otro TranslateService recibe el diccionario aunque el primero ya lo tenga', () => {
    registerScTranslations(TestBed.inject(TranslateService), DICCIONARIO);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ imports: [TranslateModule.forRoot()] });
    const otro = TestBed.inject(TranslateService);
    otro.use('es');
    registerScTranslations(otro, DICCIONARIO);
    expect(otro.instant('sc.prueba.hola')).toBe('Hola');
  });

  it('la segunda fila con sc-group-popover no vuelve a fusionar su diccionario', () => {
    const translate = TestBed.inject(TranslateService);
    translate.use('es');
    const avisos = contarAvisos(translate);
    TestBed.createComponent(ScGroupPopoverComponent);
    const primera = avisos();
    expect(primera).toBeGreaterThan(0);
    TestBed.createComponent(ScGroupPopoverComponent);
    TestBed.createComponent(ScGroupPopoverComponent);
    expect(avisos()).toBe(primera);
  });
});
