# @smartcontact-hub/icons

![Angular](https://img.shields.io/badge/Angular-22-DD0031?logo=angular&logoColor=white)
![Material Symbols](https://img.shields.io/badge/Material%20Symbols-Rounded-4285F4?logo=google&logoColor=white)
![License](https://img.shields.io/badge/license-Proprietary-lightgrey)

Librería de iconografía SmartContact: `sc-icon` y la fuente de iconos del DS, Material Symbols con cada glifo ajustado a
su caja (DD-287).

## Qué expone

- `ScIconComponent` con selector `sc-icon`.
- `SC_ICON_CATALOG` con todos los iconos disponibles en `MaterialSymbolsRounded[FILL,GRAD,opsz,wght].codepoints`.
- Helpers `resolveScIconName`, `resolveScIconGlyph` y `resolveScIconClass` para wrappers.
- `SC_ICON_SET` con los iconos que lleva la fuente y, de cada excepción, cuánto se encogió y con qué peso se dibujó.
- CSS global en `@smartcontact-hub/icons/styles/index.css`, con la fuente `styles/fonts/sc-iconos.woff2`.

## Uso en aplicaciones

Instala el paquete junto a `@smartcontact-hub/styles` y `@smartcontact-hub/components` cuando uses componentes con iconos.

```scss
@import '@smartcontact-hub/styles/styles/index.css';
@import '@smartcontact-hub/icons/styles/index.css';
```

```ts
import { Component } from '@angular/core';
import { ScIconComponent } from '@smartcontact-hub/icons';

@Component({
  selector: 'app-icon-example',
  imports: [ScIconComponent],
  template: `<sc-icon name="check" ariaLabel="Completado" />`
})
export class IconExampleComponent {}
```

Los wrappers de `@smartcontact-hub/components` aceptan nombres oficiales de Material Symbols:

```html
<sc-button label="Eliminar" icon="delete"></sc-button>
```

También mantienen alias semánticos SmartContact y compatibilidad legacy con algunas clases `pi pi-*` conocidas.

## Build y exportación

Desde la raíz del workspace:

```powershell
npm run build:icons
npm run export:icons
```

El tarball se genera en `dist/archives/`.

## La fuente de iconos

`styles/fonts/sc-iconos.woff2` sale del molde (`scripts/fuente-iconos.py`, en la raíz del repo): Material Symbols
Outlined con la zona útil llenando la caja, las excepciones encogidas con el trazo igualado, los pesos 400 a 600 y el
«+» redondeado. Lleva solo los iconos que nombran las apps del DS. Un icono nuevo:

```powershell
npm run icons:subset
```

Necesita `python3` con `fonttools` y `brotli`. Commitea la fuente, `sc-iconos.json` y `sc-icon-set.generated.ts`;
`npm run icons:subset:check` (en `verify`) se pone en rojo mientras falten.

## Regenerar catálogo

El catálogo se genera desde:

```text
src/lib/icons/material-symbols-rounded.codepoints
```

Para regenerar TypeScript y CSS:

```powershell
npm run generate:icons
```

El generador actualiza:

- `src/lib/icons/sc-material-symbols.generated.ts`
- `src/lib/styles/material-symbols-icons.generated.css`

No edites esos archivos generados a mano.
