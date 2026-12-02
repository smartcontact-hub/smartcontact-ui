/**
 * «Instalar»: cómo llevar el DS a una app Angular, en UN sitio. Lo pintan la página para personas
 * (`/components/instalar`) y la ficha para la IA (`ia/instalar.md`, la escribe `scripts/docs-ia.mjs`), así que las dos
 * dicen siempre lo mismo.
 *
 * Nada de versiones a mano: la versión es la última publicada (`novedades/_novedades.json`, sale del CHANGELOG) y lo
 * que la app tiene que traer, las `peerDependencies` de `@smartcontact-hub/components`. El resto es lo que hace el
 * Supervisor, la app de referencia (`projects/supervisor/src/app/app.config.ts`), con las mismas piezas.
 *
 * Los textos llevan `código` entre comillas invertidas: la página lo pinta como código y la ficha lo deja tal cual.
 */

export const RELEASES = 'https://github.com/smartcontact-hub/smartcontact-ui/releases';

/** Los tres paquetes, en el orden en que se apoyan: los tokens, los iconos y los componentes. */
export const PAQUETES = [
  { nombre: '@smartcontact-hub/styles', fichero: 'styles', que: 'los tokens `--sc-*` y los estilos de texto' },
  { nombre: '@smartcontact-hub/icons', fichero: 'icons', que: '`sc-icon` y su fuente de iconos' },
  { nombre: '@smartcontact-hub/components', fichero: 'components', que: 'los componentes `sc-*` y el tema de PrimeNG' },
];

/** `{ '@angular/core': '^22.0.0', … }` → «`@angular/core` ^22», sin los hermanos del DS (van en el paso 1). */
function requisitos(peers) {
  const nombres = Object.keys(peers ?? {}).filter((n) => !n.startsWith('@smartcontact-hub/'));
  const angular = nombres.filter((n) => n.startsWith('@angular/'));
  const resto = nombres.filter((n) => !n.startsWith('@angular/'));
  const corto = (rango) => String(rango).replace(/\.0\.0$/, '').replace(/\.0$/, '');
  const lista = [];
  if (angular.length) lista.push(`Angular ${corto(peers[angular[0]])}`);
  for (const n of resto) lista.push(`\`${n}\` ${corto(peers[n])}`);
  return lista.length > 1 ? `${lista.slice(0, -1).join(', ')} y ${lista.at(-1)}` : (lista[0] ?? '');
}

/**
 * Los pasos y lo que suele fallar. `version`: la última publicada («1.1.0»). `peers`: las `peerDependencies` del
 * paquete de componentes.
 */
export function guiaInstalar({ version, peers }) {
  const tgz = (p) => `$B/smartcontact-hub-${p.fichero}-$V.tgz`;
  return {
    titulo: 'Instalar',
    version,
    entradilla:
      'Cómo llevar el sistema de diseño a una app Angular: instalar los tres paquetes, arrancar el tema y usar el primer componente.',
    nota: 'Es lo que hace el Supervisor, la app de referencia, con las mismas piezas.',
    pasos: [
      {
        id: 'paquetes',
        titulo: 'Instala los tres paquetes',
        texto:
          'Van siempre juntos y en la misma versión: ' +
          PAQUETES.map((p) => `\`${p.nombre}\` (${p.que})`).join(', ').replace(/, ([^,]*)$/, ' y $1') +
          '. Lo más rápido, sin token, es instalarlos desde los ficheros de la última versión:',
        bloques: [
          {
            lenguaje: 'bash',
            codigo: [`V=${version}`, `B=${RELEASES}/download/v$V`, `npm i ${PAQUETES.map(tgz).join(' \\\n  ')}`].join('\n'),
          },
          {
            antes:
              'Si tu equipo usa GitHub Packages, con un token de lectura (`read:packages`) en el `.npmrc` de la app, que no se sube al repositorio:',
            lenguaje: 'ini',
            fichero: '.npmrc',
            codigo: '@smartcontact-hub:registry=https://npm.pkg.github.com\n//npm.pkg.github.com/:_authToken=${GITHUB_TOKEN}',
          },
          {
            lenguaje: 'bash',
            codigo: `npm i ${PAQUETES.map((p) => `${p.nombre}@${version}`).join(' \\\n  ')}`,
          },
        ],
        despues: `La app tiene que traer ya ${requisitos(peers)}.`,
      },
      {
        id: 'tema',
        titulo: 'Arranca el tema y las traducciones',
        texto:
          '`provideSmartContactUi()` es la única pieza de tema: arranca PrimeNG con el preset de Smart Contact, así que hasta ' +
          'los componentes de PrimeNG sin envolver salen con la marca. `provideTranslateService()` hace falta aunque la app no ' +
          'traduzca nada: muchos componentes leen sus textos de ngx-translate.',
        bloques: [
          {
            lenguaje: 'ts',
            fichero: 'app.config.ts',
            codigo: [
              "import { ApplicationConfig } from '@angular/core';",
              "import { provideTranslateService } from '@ngx-translate/core';",
              "import { provideSmartContactUi } from '@smartcontact-hub/components';",
              '',
              'export const appConfig: ApplicationConfig = {',
              '  providers: [',
              "    provideSmartContactUi({ license: '<la clave de PrimeUI de tu equipo>' }),",
              "    provideTranslateService({ lang: 'es', fallbackLang: 'es' }),",
              '  ],',
              '};',
            ].join('\n'),
          },
        ],
        despues:
          'Sin la clave de licencia de PrimeUI, PrimeNG pinta un aviso rojo fijo en una esquina. Si la app carga sus ' +
          'traducciones con un loader, añade `extend: true`: si no, el loader borra los textos que traen los componentes.',
        segun: {
          titulo: 'Y, según lo que uses, sus servicios en esos mismos `providers`:',
          items: [
            '`...provideScToast()`, para avisos con `ScToastService`, y `<sc-toast />` una vez en el marco de la app.',
            '`...provideScDynamicDialog()`, para abrir `sc-alert-modal` y `sc-custom-modal` con `ScDynamicDialogService`.',
            '`...provideScConfirm()`, para la pregunta junto al botón con `ScConfirmService`, y `<sc-confirmdialog />` una vez.',
          ],
        },
      },
      {
        id: 'estilos',
        titulo: 'Carga los estilos y la letra',
        texto:
          'Los tokens y los iconos son CSS: se importan una vez en los estilos globales. La letra es Inter y el paquete no ' +
          'la trae: instálala con `npm i @fontsource/inter` y carga sus cuatro pesos.',
        bloques: [
          {
            lenguaje: 'scss',
            fichero: 'styles.scss',
            codigo: [
              "@import '@smartcontact-hub/styles/styles/index.css';",
              "@import '@smartcontact-hub/icons/styles/index.css';",
              ...[400, 500, 600, 700].map((peso) => `@import '@fontsource/inter/latin-${peso}.css';`),
            ].join('\n'),
          },
        ],
        despues: 'Para el modo oscuro, la clase `sc-dark` en `<html>`: voltea los tokens y el tema de PrimeNG a la vez.',
      },
      {
        id: 'usar',
        titulo: 'Importa un componente y úsalo',
        texto:
          'Cada componente es standalone: se importa por su nombre desde `@smartcontact-hub/components` y va en el `imports` ' +
          'del componente que lo pinta. El nombre de la clase está en la ficha de cada uno; los iconos, `ScIconComponent`, ' +
          'vienen de `@smartcontact-hub/icons`.',
        bloques: [
          {
            lenguaje: 'ts',
            fichero: 'alta-grupo.component.ts',
            codigo: [
              "import { Component, signal } from '@angular/core';",
              "import { ScButtonComponent, ScInputTextComponent } from '@smartcontact-hub/components';",
              '',
              '@Component({',
              "  selector: 'app-alta-grupo',",
              '  imports: [ScInputTextComponent, ScButtonComponent],',
              '  template: `',
              '    <sc-inputtext label="Nombre del grupo" [(value)]="nombre" fluid />',
              '    <sc-button label="Crear grupo" icon="add" (clicked)="crear()" />',
              '  `,',
              '})',
              'export class AltaGrupoComponent {',
              "  protected readonly nombre = signal('');",
              '',
              '  protected crear(): void {',
              '    // …',
              '  }',
              '}',
            ].join('\n'),
          },
        ],
        despues:
          'Para colores y medidas en el CSS de la app, los tokens `--sc-*` por su rol (`--sc-text-secondary`, ' +
          '`--sc-spacing-1`), nunca un color a mano ni un `--p-*` de PrimeNG.',
      },
    ],
    trampas: [
      {
        sintoma: 'Un aviso rojo fijo en una esquina de la app.',
        arreglo: 'Falta la clave de licencia de PrimeUI: `provideSmartContactUi({ license })`.',
      },
      {
        sintoma: 'La app no arranca y la consola nombra `TranslateService`.',
        arreglo: 'Falta `provideTranslateService()` en `app.config.ts`.',
      },
      {
        sintoma: 'Salen claves como `sc.inlineRenameCell.confirm` en vez del texto.',
        arreglo:
          'El loader de traducciones borró las de los componentes: `extend: true`. Los que reciben claves (`titleKey`, ' +
          '`bodyKey`) necesitan esas claves en el diccionario de la app.',
      },
      {
        sintoma: 'Los iconos salen como palabras: «add», «delete».',
        arreglo: 'Falta `@import` del CSS de `@smartcontact-hub/icons`.',
      },
      {
        sintoma: 'La letra no es la de Figma.',
        arreglo: 'Falta cargar Inter (`@fontsource/inter`).',
      },
      {
        sintoma: 'El modo oscuro deja piezas en claro.',
        arreglo: 'La clase es `sc-dark`, no `dark`, y va en un antepasado de todo (`<html>`).',
      },
    ],
  };
}

/** La guía en Markdown, para la ficha de la IA (`ia/instalar.md`) y para quien la lea en texto. */
export function guiaInstalarMd(guia, { sitio, fecha }) {
  const l = [
    `# ${guia.titulo}`,
    '',
    `> ${guia.entradilla} Versión publicada: ${guia.version}. ${guia.nota}`,
    '',
    `Generado el ${fecha} por \`scripts/docs-ia.mjs\` de la misma fuente que la página. En la web: ${sitio}/#/components/instalar`,
    '',
  ];
  guia.pasos.forEach((p, i) => {
    l.push(`## ${i + 1}. ${p.titulo}`, '', p.texto, '');
    for (const b of p.bloques) {
      if (b.antes) l.push(b.antes, '');
      if (b.fichero) l.push(`\`${b.fichero}\`:`, '');
      l.push('```' + b.lenguaje, b.codigo, '```', '');
    }
    if (p.despues) l.push(p.despues, '');
    if (p.segun) l.push(p.segun.titulo, '', ...p.segun.items.map((t) => `- ${t}`), '');
  });
  l.push('## Si algo no sale', '');
  for (const t of guia.trampas) l.push(`- ${t.sintoma} ${t.arreglo}`);
  l.push('');
  return l.join('\n');
}

/** Lo esencial en cuatro líneas, para el índice `llms.txt`: el asistente lo lee en TODAS las preguntas. */
export function guiaInstalarResumen(guia, version) {
  return [
    `Para usarlo en una app Angular (la guía entera, con el código, en [Instalar](ia/instalar.md)):`,
    '',
    `1. Instala los tres paquetes en la misma versión (${version}): ${PAQUETES.map((p) => `\`${p.nombre}\``).join(', ')}. Sin token, desde los ficheros de la release: ${RELEASES}/tag/v${version}`,
    "2. En `app.config.ts`, `provideSmartContactUi({ license })` (el tema) y `provideTranslateService()` (los textos de los componentes).",
    "3. En `styles.scss`, `@import '@smartcontact-hub/styles/styles/index.css';`, `@import '@smartcontact-hub/icons/styles/index.css';` y la letra Inter (`@fontsource/inter`).",
    "4. Cada componente es standalone: `import { ScButtonComponent } from '@smartcontact-hub/components';` y al `imports` del componente que lo pinta. El nombre de la clase está en la sección «Importar» de cada ficha.",
  ].join('\n');
}
