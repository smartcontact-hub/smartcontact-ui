# @smartcontact-hub/components

![Angular](https://img.shields.io/badge/Angular-22-DD0031?logo=angular&logoColor=white)
![PrimeNG](https://img.shields.io/badge/PrimeNG-22-10B981)
![TypeScript](https://img.shields.io/badge/TypeScript-6.0-3178C6?logo=typescript&logoColor=white)
![License](https://img.shields.io/badge/license-Proprietary-lightgrey)

Componentes Angular del Design System Smart Contact: el **preset modular** de
PrimeNG (capa 6 del sistema de tokens), la **frontera de setup**
`provideSmartContactUi()`, y los **wrappers `sc-*`** (botón, datatable, dialog,
formularios, command-palette…).

> ¿Buscas cómo **consumir** el DS en una app (autenticación, setup, los dos modos
> de consumo)? → [`../../docs/consumer-onboarding.md`](../../docs/consumer-onboarding.md).
> Este README es la referencia del **paquete**.

## Qué expone

- **`provideSmartContactUi(options?)`** — la única frontera de tema. Envuelve
  `providePrimeNG` + registra el preset `--sc-*`. Una línea en `app.config.ts` y
  la app queda tematizada con la marca.
- **`scPreset`** (export `default`) — el preset modular, un archivo por componente,
  cada slot → `var(--sc-*)`. Exportado por si necesitas componerlo o inspeccionarlo.
  **No es un `definePreset(Aura, …)`**: es un objeto autónomo (verificado — `definePreset`
  tiene 0 apariciones en `projects/`), así que **lo que no declaramos NO hereda de Aura**.
  El detalle y sus consecuencias, en [`docs/guia-tokens.md`](../../docs/guia-tokens.md).
- **64 componentes `sc-*`** — wrappers de PrimeNG pegados a la marca (`sc-button`,
  `sc-datatable`, `sc-dialog`, `sc-select`, `sc-inputtext`, `sc-multiselect`…) +
  custom de dominio (`sc-empty-state`, `sc-command-palette`,
  `sc-bulk-action-bar`, `sc-keyboard-shortcuts`…). Lista completa y estable en
  [`src/public-api.ts`](src/public-api.ts), un trozo por línea (ver «Trozos», abajo).
- **Servicios** — `ScToastService`, `sc-confirm.service` (`ScConfirmRequest`),
  `ScDynamicDialogService`, `ScCommandPaletteService`, `ScKeyboardShortcutsService`,
  `ScClipboardService`.
- **Tipos** — `button.types`, `badge.types`, `label.types`, `datatable.types`,
  `theme-component.types`.

## Trozos: cada app carga solo lo que usa al entrar

El paquete se publica en un trozo por componente (`@smartcontact-hub/components/button`,
`…/datatable`…), más `core` (tipos y utilidades), `config` (`provideSmartContactUi`), `theme` (`scPreset`)
e `internal` (lo que se comparten los componentes sin ser API). La raíz solo los reúne con `export *`.
Así el bundler deja en la carga inicial lo que la app usa al arrancar, y cada componente viaja con la
pantalla que lo pinta: el JS inicial del Supervisor pasó de 2,83 a 1,60 MB ([DD-266](../../docs/DECISIONS.md)).

- **Se importa de la raíz**, como siempre: `import { ScButtonComponent } from '@smartcontact-hub/components'`.
  Los trozos son cómo viaja el código, no API: `internal` y `field` no están en la raíz.
- **La raíz no lleva código ni `export { x } from`**: con una sola línea así, el bundler la da por usada y
  vuelve a meter todos los trozos en la carga inicial (medido). Lo vigilan los presupuestos de `angular.json`.
- **Un componente nuevo**: su carpeta en `src/lib/components/<nombre>/` con un `index.ts`, un
  `ng-package.json` en `projects/ui-smartcontact/<nombre>/` que apunta a ese `index.ts` (copia el de
  cualquier otro) y su línea `export * from '@smartcontact-hub/components/<nombre>'` en `public-api.ts`.
  Lo que use de otro componente lo importa por su nombre de trozo, nunca por ruta relativa: ng-packagr no
  compila un fichero de otro trozo.

## Setup (en una app consumidora)

`app.config.ts` — una sola frontera de tema:

```ts
import { provideSmartContactUi } from '@smartcontact-hub/components';

export const appConfig: ApplicationConfig = {
  providers: [
    provideSmartContactUi(), // envuelve providePrimeNG + el preset --sc-*
    // …router, animations, http, ngx-translate…
  ],
};
```

`styles.scss` — los tokens + iconos viven en los paquetes hermanos:

```scss
@import '@smartcontact-hub/styles/styles/index.css';
@import '@smartcontact-hub/icons/styles/index.css';
```

Dark mode: añade la clase `.sc-dark` a un ancestro (selector por defecto del preset).

## Usar

Componentes standalone — se importan por nombre:

```ts
import { ScDatatableComponent, ScInputTextComponent } from '@smartcontact-hub/components';
```

```html
<sc-inputtext [(value)]="name" fluid></sc-inputtext>
```

> Varios componentes reciben **claves i18n** (`titleKey`, `bodyKey`…) que resuelve
> `@ngx-translate`, no texto directo. Registra tu diccionario o las claves se
> renderizan crudas. Detalle y resto de gotchas → [`../../docs/consumer-onboarding.md`](../../docs/consumer-onboarding.md#5-gotchas-descubiertos-dogfoodeando-el-supervisor).

## Peer dependencies

Angular `^21`, `primeng ^21`, `@primeuix/themes ^2`, `@ngx-translate/core ^17`,
`rxjs ^7.8`, y los hermanos `@smartcontact-hub/styles` + `@smartcontact-hub/icons`
(**misma versión**, los tres en lockstep).

## Build

Desde la raíz del workspace:

```bash
npm run build:components    # → dist/ui-smartcontact
npm run export:components    # tarball npm en dist/archives/
```

## El preset (capa 6) — dónde vive el bridge a PrimeNG

El puente PrimeNG **no es un CSS**: vive aquí como preset modular en
[`src/lib/theme/sc-preset/`](src/lib/theme/sc-preset) (un archivo por componente +
la base compartida). Cada slot resuelve a `var(--sc-*)`, así que los componentes
PrimeNG consumen la marca de Smart Contact y la fuente de verdad sigue en las 7
capas de [`@smartcontact-hub/styles`](../design-tokens/README.md). Este paquete
**consume** esas capas, no las redefine.

## Referencia viva

- **Catálogo** de componentes renderizados → la app `sc-docs`
  ([`../sc-docs/README.md`](../sc-docs/README.md)).
- **Consumo canónico real** → la app `supervisor`
  ([`../supervisor/README.md`](../supervisor/README.md)), construida solo con `sc-*`.
- **Convenciones** (naming wrapper/custom, migration-safety) → [`../../AGENTS.md`](../../AGENTS.md).
