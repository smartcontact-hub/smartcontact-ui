import { test } from 'node:test';
import assert from 'node:assert/strict';

import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import ts from 'typescript';

/*
 * La regla del filtro «Tipo de solicitud» de CusCare es UNA y la escriben dos apps.
 *
 * El contrato es `docs/cuscare-request-type-match.md` (producto y desarrollo, 2026-10-06): O dentro de
 * cada origen, Y entre orígenes, y sin origen no se filtra. La réplica (`projects/cuscare`) lo sigue
 * desde el 2026-10-07. `projects/cuscare-ds` nació el 2026-10-13 con la regla anterior, la del
 * 2026-10-02 (los dos orígenes con el MISMO tipo, y sin origen «cualquiera»), y se publicó así sin
 * que nada lo dijera: son dos ficheros con el mismo nombre y ninguna prueba los comparaba.
 *
 * Aquí la tabla del contrato pasa por las DOS. Cada app conserva su fichero (no comparten carpeta ni
 * `rootDir`), y lo que no puede volver a pasar es que publiquen reglas distintas.
 */
const RAIZ = resolve(import.meta.dirname, '../..');
const APPS = ['cuscare', 'cuscare-ds'];

/** El `request-type.ts` de la app, transpilado tal cual: sus imports son solo de tipos y desaparecen. */
async function cargar(app) {
  const fuente = readFileSync(join(RAIZ, `projects/${app}/src/app/features/tickets/request-type.ts`), 'utf8');
  const { outputText } = ts.transpileModule(fuente, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  const fichero = join(mkdtempSync(join(tmpdir(), 'sc-request-type-')), `${app}.mjs`);
  writeFileSync(fichero, outputText);
  return import(pathToFileURL(fichero).href);
}

const tags = (ia, agente) => [
  ...ia.map((label) => ({ origin: 'ai', label })),
  ...agente.map((label) => ({ origin: 'agent', label })),
];

for (const app of APPS) {
  test(`${app}: con IA y Agente, la tabla del contrato (cada origen puso ALGUNO, no el mismo)`, async () => {
    const { matchesRequestType } = await cargar(app);
    const f = { origins: ['ai', 'agent'], types: ['Baja', 'Devolución'] };
    const casos = [
      [['Baja', 'Devolución'], ['Spam'], false, 'el agente no puso ninguno de los dos'],
      [['Baja'], ['Baja', 'Devolución'], true, 'los dos pusieron alguno'],
      [['Devolución'], ['Baja'], true, 'el caso de la pizarra: cada uno puso uno, aunque no el mismo'],
      [['Legal'], ['Devolución'], false, 'la IA no puso ninguno de los dos'],
    ];
    for (const [ia, agente, sale, porque] of casos)
      assert.equal(matchesRequestType(tags(ia, agente), f), sale, `IA ${ia} · Agente ${agente}: ${porque}`);
  });

  test(`${app}: con un solo origen, sale lo que puso ese origen, diga lo que diga el otro`, async () => {
    const { matchesRequestType } = await cargar(app);
    const soloIa = { origins: ['ai'], types: ['Baja'] };
    assert.equal(matchesRequestType(tags(['Baja'], ['Spam']), soloIa), true);
    assert.equal(matchesRequestType(tags(['Spam'], ['Baja']), soloIa), false);
    const soloAgente = { origins: ['agent'], types: ['Baja'] };
    assert.equal(matchesRequestType(tags(['Spam'], ['Baja']), soloAgente), true);
    assert.equal(matchesRequestType(tags(['Baja'], ['Spam']), soloAgente), false);
  });

  test(`${app}: «Vacío» cuenta como un tipo más: ese origen no puso ninguno`, async () => {
    const { matchesRequestType, EMPTY_TYPE } = await cargar(app);
    const f = { origins: ['ai'], types: ['Spam', EMPTY_TYPE] };
    assert.equal(matchesRequestType(tags([], ['Baja']), f), true, 'la IA no puso nada');
    assert.equal(matchesRequestType(tags(['Spam'], []), f), true, 'la IA puso Spam');
    assert.equal(matchesRequestType(tags(['Baja'], []), f), false, 'la IA puso otra cosa');
  });

  test(`${app}: sin origen no se filtra, aunque haya tipos marcados`, async () => {
    const { matchesRequestType, isRequestTypeActive } = await cargar(app);
    const f = { origins: [], types: ['Baja'] };
    assert.equal(isRequestTypeActive(f), false, 'unos tipos sin origen no son un filtro');
    assert.equal(matchesRequestType(tags(['Spam'], ['Legal']), f), true, 'y no esconden ningún ticket');
  });

  test(`${app}: sin tipos tampoco`, async () => {
    const { matchesRequestType, isRequestTypeActive } = await cargar(app);
    const f = { origins: ['ai', 'agent'], types: [] };
    assert.equal(isRequestTypeActive(f), false);
    assert.equal(matchesRequestType(tags(['Spam'], ['Legal']), f), true);
  });
}
