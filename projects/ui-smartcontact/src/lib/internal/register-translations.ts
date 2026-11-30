import type { TranslateService, TranslationObject } from '@ngx-translate/core';

/** Los diccionarios que ya se han registrado en cada `TranslateService` (uno por app, o uno por inyector si hay más). */
const registrados = new WeakMap<TranslateService, WeakSet<object>>();

/**
 * Registra el copy fijo de un componente del DS (sus textos por idioma) UNA vez por `TranslateService`.
 *
 * Antes cada instancia lo registraba en su constructor. Cada `setTranslation` fusiona el diccionario entero del idioma
 * (`mergeDeep` de ngx-translate) y emite `onTranslationChange`, y cada pipe `translate` de la app se marca para
 * revisar: una fila nueva de una lista virtual hacía eso tres veces (`es`, `en`, `pt`). Medido el 2026-11-29 en
 * `admin/agentes` con la CPU a 4x: un 10 % del tiempo del scroll se iba ahí, casi todo desde `sc-group-popover`.
 *
 * Requiere lo que ya piden las apps del repo: con un loader, `extend: true` en `provideTranslateService`, para que la
 * carga del JSON de la app FUSIONE sobre lo registrado en vez de reemplazarlo.
 */
export function registerScTranslations(
  translate: TranslateService,
  dictionaries: Readonly<Record<string, TranslationObject>>,
): void {
  let hechos = registrados.get(translate);
  if (!hechos) {
    hechos = new WeakSet();
    registrados.set(translate, hechos);
  }
  if (hechos.has(dictionaries)) return;
  hechos.add(dictionaries);
  for (const [language, dict] of Object.entries(dictionaries)) {
    translate.setTranslation(language, dict, true);
  }
}
