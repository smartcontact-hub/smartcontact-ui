// @ts-check
const eslint = require('@eslint/js');
const tseslint = require('typescript-eslint');
const angular = require('angular-eslint');

module.exports = tseslint.config(
  {
    // Los patrones de flat-config SIN `**/` están anclados a la raíz del repo: `dist/`
    // tapaba SOLO el dist de arriba. Los worktrees de agente (`.claude/worktrees/<x>/`)
    // construyen su propio `dist/` y eslint entraba a lintar los `.d.ts` GENERADOS de
    // ng-packagr → `npm run preflight` en rojo por código que nadie escribió. Medido el
    // 2026-08-24: 3 errores en `dist/ui-smartcontact-icons/types/*.d.ts` de un worktree.
    ignores: [
      '**/dist/',
      '.claude/',
      'node_modules/',
      '.angular/',
      'playwright-report/',
      'test-results/',
      'code-connect/',
      /* Bundle del original cacheado para el censo de paridad (`.cache/`) y sesiones
       * guardadas (`.auth/`): no es código nuestro. Sin esto, eslint intenta linterar el
       * JS de la app real y reporta 6 errores por reglas que solo existen en SU
       * configuración. */
      '.cache/',
      '.auth/',
      // `public/` son ASSETS que se sirven tal cual, no plantillas de Angular. El bloque
      // de abajo que captura todos los .html les aplicaba el parser de plantillas, que trata
      // la llave como interpolación y revienta con el CSS embebido: Unexpected character
      // "EOF". Los 8 HTML de `explorations/` que ya había pasaban de milagro (menos CSS), no
      // por estar bien encajados. Medido el 2026-09-01 con `interno/validar/index.html`.
      // (Comentario de línea a propósito: el patrón glob lleva una secuencia que cerraría
      // un comentario de bloque antes de tiempo.)
      'projects/*/public/',
    ],
  },
  {
    files: ['**/*.ts'],
    extends: [
      eslint.configs.recommended,
      ...tseslint.configs.recommended,
      ...angular.configs.tsRecommended,
    ],
    processor: angular.processInlineTemplates,
    rules: {
      '@angular-eslint/directive-selector': [
        'error',
        { type: 'attribute', prefix: ['sc', 'app'], style: 'camelCase' },
      ],
      '@angular-eslint/component-selector': [
        'error',
        { type: 'element', prefix: ['sc', 'app'], style: 'kebab-case' },
      ],
      // Convención `_`-prefijo = intencionalmente sin usar (params de firma,
      // destructuring parcial). No oculta unused reales (esos no van con `_`).
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
    },
  },
  {
    // El almacenamiento del navegador, por su única puerta (DD-259): `almacenLocal()` y `almacenDeSesion()`.
    // Con las cookies bloqueadas, LEER `localStorage` lanza `SecurityError`, también en un `typeof`; un acceso
    // suelto fuera de un `try` dejaba el Supervisor en blanco al arrancar. Solo el Supervisor: las réplicas y
    // sc-docs no tienen esa puerta todavía.
    files: ['projects/supervisor/src/**/*.ts'],
    ignores: ['projects/supervisor/src/app/core/utils/almacen.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'localStorage', message: 'Usa almacenLocal() de @core/utils/almacen (DD-259): con las cookies bloqueadas, leerlo lanza.' },
        { name: 'sessionStorage', message: 'Usa almacenDeSesion() de @core/utils/almacen (DD-259): con las cookies bloqueadas, leerlo lanza.' },
      ],
      'no-restricted-syntax': [
        'error',
        {
          // `window.localStorage`, `doc.defaultView?.localStorage` y también `window['localStorage']`.
          selector: 'MemberExpression:matches([property.name=/^(localStorage|sessionStorage)$/], [property.value=/^(localStorage|sessionStorage)$/])',
          message: 'Usa almacenLocal() o almacenDeSesion() de @core/utils/almacen (DD-259): con las cookies bloqueadas, leerlo lanza.',
        },
      ],
    },
  },
  {
    // El Supervisor, el DS y sc-docs, en el Angular de hoy y sin promesas sueltas (DD-279). Todo esto ya se
    // cumple: la regla impide que vuelva lo de antes (decoradores @Input/@Output/@ViewChild/@HostListener,
    // componentes sin OnPush, `constructor(private x: …)`) y que una promesa rechazada se pierda sin que nadie
    // la vea. Lleva tipos (`projectService`) porque las de promesas, señales sin llamar y APIs obsoletas los
    // necesitan. Las réplicas quedan fuera: copian el producto externo tal cual (DD-35).
    files: [
      'projects/supervisor/src/**/*.ts',
      'projects/ui-smartcontact/src/**/*.ts',
      'projects/ui-smartcontact-icons/src/**/*.ts',
      'projects/sc-docs/src/**/*.ts',
    ],
    languageOptions: { parserOptions: { projectService: true, tsconfigRootDir: __dirname } },
    rules: {
      '@angular-eslint/prefer-on-push-component-change-detection': 'error',
      '@angular-eslint/prefer-standalone': 'error',
      '@angular-eslint/prefer-inject': 'error',
      '@angular-eslint/prefer-signals': 'error',
      '@angular-eslint/prefer-output-emitter-ref': 'error',
      '@angular-eslint/prefer-output-readonly': 'error',
      '@angular-eslint/prefer-host-metadata-property': 'error',
      '@angular-eslint/no-uncalled-signals': 'error',
      '@angular-eslint/computed-must-return': 'error',
      '@angular-eslint/no-implicit-take-until-destroyed': 'error',
      '@typescript-eslint/no-floating-promises': 'error',
      '@typescript-eslint/no-misused-promises': 'error',
      '@typescript-eslint/no-deprecated': 'error',
    },
  },
  {
    // shadcn para Angular: su código se copia tal cual en `src/ui`, con sus nombres (`hlm`) y sus alias.
    files: ['projects/supervisor-shadcn/src/ui/**/*.ts'],
    rules: {
      '@angular-eslint/directive-selector': 'off',
      '@angular-eslint/component-selector': 'off',
      '@angular-eslint/no-input-rename': 'off',
    },
  },
  {
    files: ['**/*.html'],
    extends: [...angular.configs.templateRecommended],
    rules: {},
  },
  {
    // Plantillas del Supervisor, el DS y sc-docs: solo el control de flujo nuevo, en su forma corta (DD-279).
    files: [
      'projects/supervisor/src/**/*.html',
      'projects/ui-smartcontact/src/**/*.html',
      'projects/sc-docs/src/**/*.html',
    ],
    rules: {
      '@angular-eslint/template/prefer-control-flow': 'error',
      '@angular-eslint/template/prefer-self-closing-tags': 'error',
      '@angular-eslint/template/prefer-at-empty': 'error',
      '@angular-eslint/template/prefer-at-else': 'error',
      '@angular-eslint/template/no-negated-async': 'error',
    },
  },
  {
    files: ['scripts/**/*.mjs', '**/scripts/**/*.js'],
    extends: [eslint.configs.recommended],
    languageOptions: {
      // `fetch` y `setTimeout` son globales de Node desde hace varias mayores, pero la lista
      // es explícita y se escribió cuando ningún script de aquí salía a la red. Los estrena
      // `record-deploy.mjs`, que sondea los seis sitios publicados.
      globals: {
        process: 'readonly',
        console: 'readonly',
        require: 'readonly',
        module: 'writable',
        __dirname: 'readonly',
        fetch: 'readonly',
        setTimeout: 'readonly',
      },
    },
  },
);
