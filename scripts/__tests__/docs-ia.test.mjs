// La ficha para agentes de cada componente (`scripts/docs-ia.mjs`): lee todas las fichas de sc-docs, y lee lo que la
// web enseña, no otra cosa. node:test, dentro de `test:unit`.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { SUGERENCIAS_GENERALES } from '../../projects/sc-docs/src/app/shared/ask-ai/sugerencias.core.mjs';
import { decisionesPorSelector, generar, leerFicha, rolesDeColor } from '../docs-ia.mjs';

/** Lo que el asistente puede leer: cada ficha por su nombre (componentes, Fundamentos y la guía «Instalar»). */
let generado = null;
function corpus() {
  generado ??= generar();
  const { fichas, fundamentos, empezar } = generado;
  return { ...generado, porNombre: new Map([empezar, ...fundamentos, ...fichas].map((f) => [f.pagina, f.md])) };
}

const leerJson = (ruta) => JSON.parse(readFileSync(ruta, 'utf8'));

test('leerFicha: una descripción partida en trozos, un snippet en constante y una story sin plantilla', () => {
  const ts = `
    import { LABEL_COLORS } from '@smartcontact-hub/components';
    const X_SNIPPET = \`<sc-cosa label="a" />\`;
    const DESC = 'Primera parte, ' +
      'segunda parte.';
    export class CosaDemoComponent {
      protected readonly pg = viewChild<TemplateRef<StoryContext>>('playground');
      readonly opciones = ['uno', 'dos'] as const;
      protected readonly meta: StoryMeta = {
        tag: 'sc-cosa',
        title: 'Cosa',
        description: 'Una ' + 'cosa.',
        argTypes: [{ name: 'color', control: { kind: 'select', options: [...LABEL_COLORS] } }],
        defaultArgs: { color: 'blue' },
      };
      protected readonly stories = computed<readonly StoryDef[]>(() => {
        const pg = this.pg();
        if (!pg) return [];
        return [
          { name: 'Playground', playground: true, template: pg },
          { name: 'Con constante', template: pg, snippet: X_SNIPPET, description: DESC },
          { name: 'Con this', template: pg, args: { opciones: this.opciones } },
        ];
      });
    }`;
  const { meta, historias } = leerFicha(ts);
  assert.equal(meta.tag, 'sc-cosa');
  assert.equal(meta.description, 'Una cosa.');
  // `LABEL_COLORS` se importa del paquete: se lee del fuente del DS.
  assert.ok(meta.argTypes[0].control.options.length >= 9, 'las opciones de una constante del DS se resuelven');
  assert.deepEqual(historias.map((h) => h.name), ['Playground', 'Con constante', 'Con this']);
  assert.equal(historias[1].snippet, '<sc-cosa label="a" />');
  assert.equal(historias[1].description, 'Primera parte, segunda parte.');
  assert.deepEqual(historias[2].args.opciones, ['uno', 'dos']);
});

test('leerFicha: una ficha que no se deja leer es un error, no una ficha vacía', () => {
  assert.throws(() => leerFicha('export class Nada {}'), /meta/);
  assert.throws(
    () => leerFicha(`export class D { meta = { tag: 'sc-x' }; stories = computed(() => { return []; }); }`),
    /stories/,
  );
});

test('generar: las 56 fichas de sc-docs, cada una con sus stories, y el botón como lo enseña la web', () => {
  const { fichas, problemas, entradas } = corpus();
  assert.deepEqual(problemas, []);
  assert.equal(fichas.length, entradas);
  assert.ok(entradas >= 56, `component-pages.ts registra ${entradas} fichas`);
  for (const f of fichas) assert.ok(f.historias > 0, `${f.pagina}: sin stories`);

  const boton = fichas.find((f) => f.pagina === 'button');
  // El código del Playground por defecto es el que serializa la web (`serializeArgs` con el contrato): sin lo que vale
  // su valor por defecto.
  assert.match(boton.md, /```html\n<sc-button label="Guardar cambios" icon="check" iconSize="md" \/>\n```/);
  assert.match(boton.md, /import \{ ScButtonComponent \} from '@smartcontact-hub\/components';/);
  assert.match(boton.md, /## Cuándo se usa\n\nPara una ACCIÓN/);
  assert.match(boton.md, /\?historia=variantes&solo=1/);
  assert.match(boton.md, /\| `ariaLabel` \| entrada \|/);
});

test('decisionesPorSelector: cuenta la DD que cita el selector entre comillas invertidas, de la más nueva a la más vieja', () => {
  const dd = [
    '# Decisiones',
    '## DD-10 · 2026-01-02 — Primera',
    'El `sc-button` cambia de radio.',
    '## DD-12 · 2026-03-04 — Segunda',
    'Se usa `<sc-button label="x">` y `sc-tag`.',
    '## DD-11 · 2026-02-03 — Tercera',
    'Habla de sc-button sin comillas y de `sc-button-group`, que es otro.',
  ].join('\n');
  const r = decisionesPorSelector(dd, ['sc-button', 'sc-tag', 'sc-chip']);
  assert.deepEqual(r['sc-button'].map((d) => d.id), ['DD-12', 'DD-10']);
  assert.deepEqual(r['sc-tag'], [{ id: 'DD-12', fecha: '2026-03-04', titulo: 'Segunda', linea: 4 }]);
  assert.deepEqual(r['sc-chip'], []);
});

// ── «Pregunta a la IA»: cada pregunta sugerida tiene respuesta en lo que el asistente lee ────────────────────────────

test('preguntas sugeridas de la portada: cada una lleva la ficha que la contesta, y esa ficha trae la respuesta', () => {
  const { porNombre } = corpus();
  const es = leerJson('projects/sc-docs/public/assets/i18n/es.json');
  const en = leerJson('projects/sc-docs/public/assets/i18n/en.json');
  const clave = (dic, ruta) => ruta.split('.').reduce((o, k) => o?.[k], dic);
  assert.equal(SUGERENCIAS_GENERALES.length, 3, 'el panel enseña tres preguntas');
  for (const s of SUGERENCIAS_GENERALES) {
    assert.ok(clave(es, s.clave) && clave(en, s.clave), `${s.clave}: sin texto en es o en`);
    const md = porNombre.get(s.ficha);
    assert.ok(md, `${s.clave} manda la ficha «${s.ficha}», que no existe: el asistente no leería nada`);
    for (const r of s.respuesta) assert.ok(md.includes(r), `ia/${s.ficha}.md no dice «${r}»: «${clave(es, s.clave)}» se queda sin respuesta`);
  }
});

test('preguntas sugeridas de cada componente: su ficha dice cómo se usa, qué propiedades tiene y cuándo se usa', () => {
  const { fichas } = corpus();
  for (const f of fichas) {
    // «¿Cómo uso X?»: qué es y al menos un ejemplo de código.
    assert.match(f.md, /## Qué es\n\n\S/, `${f.pagina}: sin «Qué es»`);
    assert.match(f.md, /```html\n<?\S/, `${f.pagina}: sin ningún ejemplo de código`);
    // «¿Cuándo uso X y cuándo otro componente?»
    assert.match(f.md, /## Cuándo se usa\n\n\S/, `${f.pagina}: sin «Cuándo se usa»`);
    // «¿Qué propiedades tiene X?»: su tabla o, si se maneja por un servicio, ese servicio y lo que recibe.
    if (!f.md.includes('## Propiedades')) {
      assert.match(f.md, /## Qué es\n\n[^\n]*Service/, `${f.pagina}: ni tabla de propiedades ni el servicio que lo maneja`);
    }
  }
  // La paleta no tiene propiedades: su ficha dice qué lleva cada comando (antes solo decía «publica comandos»).
  assert.match(fichas.find((f) => f.pagina === 'commandpalette').md, /`ScPaletteCommand` con `id`, `label`/);
});

test('llms.txt: lo esencial de instalar e importar va en el índice, que el asistente lee en TODAS las preguntas', () => {
  const { llms, empezar } = corpus();
  const novedades = leerJson('projects/sc-docs/public/novedades/_novedades.json');
  assert.equal(empezar.version, novedades.versiones[0].version, 'la guía enseña la última versión publicada');
  const resumen = llms.slice(0, llms.indexOf('## Componentes'));
  for (const esencial of ['provideSmartContactUi', "from '@smartcontact-hub/components'", '@smartcontact-hub/styles/styles/index.css', '(ia/instalar.md)']) {
    assert.ok(resumen.includes(esencial), `el índice, antes de la lista de componentes, no dice «${esencial}»`);
  }
  // Los paquetes del paso 1 son los que se publican: su nombre sale del package.json de cada uno.
  for (const dir of ['design-tokens', 'ui-smartcontact-icons', 'ui-smartcontact']) {
    const { name } = leerJson(`projects/${dir}/package.json`);
    assert.ok(empezar.md.includes(`${name}@${empezar.version}`), `ia/instalar.md no instala ${name}@${empezar.version}`);
  }
});

test('rolesDeColor: los roles de texto, borde e icono, con su color en claro, para «¿qué token uso para…?»', () => {
  const css = ':root {\n  --sc-text-secondary: var(--sc-color-slate-700);\n  --sc-icon-accent: var(--sc-text-accent);\n  --sc-bg-surface: var(--sc-color-slate-0);\n}\n.sc-dark {\n  --sc-text-secondary: var(--sc-color-slate-300);\n}';
  const roles = rolesDeColor(css);
  assert.deepEqual(roles.text, [{ token: '--sc-text-secondary', valor: 'slate-700' }], 'el de claro, una vez, y sin los fondos');
  assert.deepEqual(roles.icon, [{ token: '--sc-icon-accent', valor: 'el mismo que `--sc-text-accent`' }]);
  assert.match(corpus().porNombre.get('tokens'), /### Texto\n\n(- .*\n)*- `--sc-text-secondary`: slate-\d+/);
});
