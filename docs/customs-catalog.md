# Smart Contact UI — Customs Catalog

> Catálogo único de **brand divergences** entre el Design System y la referencia Figma
> `Smart Contact Prime` (PrimeOne UI Kit duplicado para SC).
> Cada entry documenta UN punto donde SC se aparta del Figma de forma **intencionada** —
> con razón y mapping concreto en código.
>
> No es un changelog. No es un audit (eso vive en cada spec doc). Es la lista de
> "decisiones de marca" SC que un consumer (otra app, un contributor nuevo, alguien
> de diseño comparando con Figma) necesita conocer en un solo sitio.
>
> Estándar de calidad: cada token trazable al export del Kit
> (`projects/design-tokens/scripts/kit-export-dtcg.json`, formato DTCG), verificado
> en CI (`npm run verify`).
>
> **Nomenclatura (DD-23, 2026-06-19):** las familias primitivas de color se llaman como en el
> Kit/Figma — `cyan` (antes "soft-blue"), `sky` (antes "electric-blue"), `slate` (antes "gray").
> Donde abajo se lea "electric-blue" / "gray" / "soft-blue" como rol o valor de marca, la familia
> y el token son `sky` / `slate` / `cyan` (`--sc-color-{sky,slate,cyan}-*`).

---

## Categorías de divergencias

1. **Brand colors** — semánticas reasignadas a paleta SC (más oscuro / más vibrante / familia distinta).
2. **Component extensions** — slots / variants / behaviors que SC añade y Figma no modela.
3. **Component overloads** — slots Figma reusados con semántica SC distinta.
4. **Sizes / density** — SC añade variantes que Figma no contempla (sm/lg en algunos componentes).
5. **Gaps conocidos** — piezas del Kit Figma que aún no tienen wrapper en el DS (decisión consciente).
6. **Comportamiento que se aparta de PrimeNG nativo** — §8: lo que ocultamos, animamos o transformamos distinto de primeng.dev, con su origen y su estado. Lo vigila `audit:primeng-coupling` §F.

---

## Checklist anti-divergencia

Antes de añadir cualquier prop / slot / CSS override a un componente del DS, responder estas 4 preguntas en orden:

1. **¿PrimeNG ya lo expone?** Si sí → exponerlo con el mismo nombre de input, mismo evento, mismos templates (`pTemplate` content projection). NO inventar API custom.
2. **¿Hay un token PrimeNG que lo cubra?** Si sí → consumirlo vía el preset modular (`projects/ui-smartcontact/src/lib/theme/sc-preset/`), NO inventar variable nueva.
3. **¿La divergencia es brand-required?** Si sí → entry obligatoria en este catálogo con razón concreta + mapping en código. Si no → no añadir.
4. **¿Al portarlo a otra app bastaría con "import + linkar CSS"?** Si no → revisar.

Sobre Figma SC: pedir el link del componente ANTES de tocar nada. Replicar 1:1 los componentProperties (variants), auto-layout, paddings (incluso decimales), tokens (boundVariables).

---

## 1. Brand colors

### 1.1 Primary navy (todo el sistema)

| Componente | Figma | SC | Mapping en código |
|------------|-------|-----|-------------------|
| Button `severity=primary` | `#3b82f6` (azure-500) | **`--sc-bg-primary`** = `blue-700` (`#1b273d`) | `semantic.primary.color = var(--sc-bg-primary)` (preset `base.ts`) |
| Tabs `active` | azure | navy | `tabs.ts` hereda `primary.color` |
| Select / Datepicker / Input / MultiSelect `focus border` | azure | navy | `formField.focusBorderColor = var(--sc-bg-primary)` |
| Checkbox `checked` (bg + border) | azure | navy | `sc-checkbox.component.scss` checked state `--sc-bg-primary` |
| Modal `header icon` | slate-700 | (puede ser primary tinted) | — |

**Razón**: brand identity SC = navy oscuro, distinto del Aura primary default. Marca corporate consistente en CTAs principales.

**Trade-off**: el focus ring usa `--sc-color-sky-500` (azure vibrante) para que el contraste de accesibilidad no sufra el navy oscuro, con **`--sc-focus-ring-width` = 2px**. **RECONCILIADO al Kit (2026-06-14)**: el Kit (Figma) ahora define el focus ring en electric-blue (`focus/ring/color` → `{sky.500}`) + width 2 → ya **no es divergencia**, es lo que dice la fuente de verdad (antes: navy + width 1). Round-trip: variable cambiada en Figma por MCP → re-export → código.

---

### 1.2 Info → sky de marca

> El Kit y el código nombran esta familia `sky` (`--sc-color-sky-*`, `#1464fe` — azul de marca
> vibrante). NO es el Tailwind sky (`#0ea5e9`) que el PrimeOne/Aura vanilla trae por defecto.

| Componente | Aura vanilla | SC (`sky` de marca) | Mapping |
|------------|-------|-----|---------|
| Button `severity=info` | sky-500 (`#0ea5e9`) | `--sc-color-sky-500` (`#1464fe`) | preset `base.ts` (familia `sky` = marca) |
| Toast `severity=info` icon-bg | Tailwind sky | `sky` de marca | `--sc-toast-info-icon-bg = var(--sc-color-sky-500)` |
| Message / Notification info chrome | sky | `sky` de marca | (idem, vía familia `sky`) |

**Razón**: el sky default de Aura es demasiado suave para el tratamiento de info de la app. El sky de marca da el peso visual que la marca SC necesita para notificaciones sistémicas (Toast info, Message info, Banner info).

---

### 1.3 Warn → yellow · 2026-08-24 — RETIRADA

> **Esto ya NO es una divergencia: es la retirada de una que el Kit resolvió solo.**

Durante meses el warn de marca fue **amber** contra el **orange** del Kit. El sync del Theme
Designer del 24-ago (`e3f84f1`) trajo el Kit a **yellow**, y la decisión fue seguirlo. Ya no hay
nada que divergir.

| Componente | Kit (export 24-ago) | SC | Dónde |
|------------|--------------------|-----|-------|
| Button `severity=warn` | `{yellow.700}` | idem | zona `@sc-gen` de `04-component.css` — la escribe el generador |
| Toast `severity=warn` | `warn.color {yellow.700}` · `background #fefce8f2` · `border {yellow.200}` | idem | `--sc-toast-warn-*` |
| Semánticos `--sc-*-warning` | (el Kit no declara rampa semántica de warning: es nuestra) | familia yellow | `02-semantic.css` · `07-dark.css` |
| Slot `primitive.orange` y `primitive.yellow` | — | los dos → `--sc-color-yellow-*` | preset `base.ts` |

**Por qué las DOS familias apuntan a yellow**: el Kit habla de warn en slots que PrimeNG llama
unas veces `orange` y otras `yellow`. Con solo una remapeada, el tag salía amber en claro y yellow
en oscuro — medido el 24-ago, antes de esto. Y **borrar** el remap tampoco vale: `tag.ts` y
`button.ts` referencian `{orange.N}` y se irían al naranja real de los labels.

**Dos pasos NO se copian literales del Kit, y los dos por contraste medido:**

- `--sc-icon-warning` → **yellow-700**, no yellow-600. El 600 da **2.94:1** sobre blanco y su
  consumidor real es el trazo de `sc-gauge`: elemento gráfico, listón 3:1 (WCAG 1.4.11). El 700
  da 4.92. Es el mismo criterio que ya aplicaba `text-warning` — cuando el paso del Kit no
  cumple, se sube uno.
- `--sc-toast-warn-icon-bg` → **yellow-700**, no yellow-500. Aquí el cuadro de icono es un
  **custom nuestro que el Kit no tiene** (su toast es fondo pálido + glifo oscuro, sin pastilla),
  y lleva glifo **blanco** encima. yellow-500 daría 1.92:1. El 700 es, además, el paso que el
  propio Kit declara legible para warn (`toast.warn.color`).

**Lo que salió a la luz al medir esto** (anterior al sync, no causado por él): de los cinco
cuadros de icono del toast, **tres no llegaban al 3:1 con su glifo blanco** — success `green-500`
2.28, warn `amber-500` 2.15, secondary `slate-500` 2.95. Los tres se mueven al paso que el Kit
declara legible para su severidad (`green-600` 3.30 · `yellow-700` 4.92 · `slate-600` 4.52).
Error (3.76) y violet (4.23) ya cumplían y **no se tocan**: mover un color que pasa sería un
cambio gratuito. Los pasos difieren entre sí porque los tonos tienen luminancias distintas — la
coherencia aquí es "todos superan 3:1", no "todos en el mismo escalón".

**Nota**: `--sc-color-amber-*` sigue existiendo como primitiva — es la paleta de labels de AED
(`--sc-label-amber-*`), que **no pasa por el remap** y conserva su amber. Igual que
`--sc-color-orange-*`.

---

### 1.4 Accent → sky (unificado con info) · 2026-07-18

> **Esto NO es una divergencia nueva: es la RETIRADA de una que nunca se decidió.**

`--sc-text-accent` apuntaba a `cyan-600` desde el andamiaje inicial del DS. No estaba
registrado en este catálogo, no hay ninguna decisión en `DECISIONS.md` que lo justifique,
y el rename **DD-23** (que llevó `info` a la familia `sky` de marca) no revisó el alias.
Resultado: el DS tenía **dos acentos conviviendo**.

| Token | Antes | Ahora | Por qué |
|---|---|---|---|
| `--sc-text-accent` · `--sc-text-link` | `cyan-600` | `sky-600` | Contraste sobre blanco: **3.46:1 → 6.80:1**. El valor anterior estaba **bajo AA** para texto normal. |
| `--sc-text-info` | alias de accent (→ cyan) | alias de accent (→ **sky**) | Antes `--sc-bg-info` era sky y `--sc-text-info` cyan: fondo de una familia con texto de otra. |
| `--sc-bg-accent{,-hover,-active}` | `cyan-500/600/700` | `sky-500/600/700` | Una sola familia de acento. |
| `--sc-border-accent{,-hover,-active}` | `cyan-500/600/700` | `sky-500/600/700` | idem. |
| `--sc-icon-link` · `--sc-icon-accent` | `cyan-600` | `sky-600` | idem (`--sc-icon-info` ya aliasaba a accent). |
| **`--sc-text-on-accent` · `--sc-icon-on-accent`** | `slate-800` / `cyan-800` | **`slate-0` (blanco)** | **Obligatorio**: slate-800 daba 5.89:1 sobre cyan-500, pero sobre sky-500 cae a **2.48:1**. Blanco da 4.90:1. |
| sc-shadow-focus-ring-rgb (retirado el 2026-09-15 con el halo, DD-111) | `cyan-500` | `sky-500` | El **halo** del foco era cyan mientras su **borde** (`--sc-border-focus`) ya era sky: el anillo se veía turquesa alrededor de un borde azul. |

**Barrido asociado**: 38 declaraciones `outline: 2px solid var(--sc-color-cyan-500)` en 31
ficheros (DS + app) hardcodeaban la primitiva para su anillo de foco en vez de consumir
`--sc-border-focus`, que existe exactamente para eso. Verificado que las **38 estaban
dentro de un `:focus-visible`** (cero falsos positivos) antes de migrarlas.

**Sin round-trip con Figma**: el export del Kit **no tiene concepto de `accent`** (0
coincidencias en 3.054 hojas de `kit-export-dtcg.json`); `info` solo existe a nivel de
componente y ya resuelve a `{sky.500}`. Estas líneas viven fuera de toda zona `@sc-gen`,
así que el cambio sobrevive a `npm run tokens:import` y ningún gate lo marca como drift.

**Consecuencia que conviene saber**: por eso mismo, **ningún gate vigila estos tokens**.
`token-parity` §6 solo cruza lo que está en `scripts/color-map.mjs`, y accent no está.

**Actualización 2026-10-17: el TEXTO de accent pasa a violeta.** `--sc-text-accent` sigue a
`--sc-text-violet` (violet-700 en claro, **7.10:1**; violet-400 en oscuro, **6.51:1**), que es
el violeta de `semantic/text/accent` en Figma (Custom: violet/700 claro, violet/400 oscuro). Lo que NO cambia, a propósito:
`--sc-text-link` e `--sc-text-info` (y su icono) siguen en sky, y `--sc-bg-accent` y
`--sc-border-accent` también. `info` dejó de ser alias de accent para no
arrastrar el estado «información» al violeta. **`--sc-icon-accent` sigue a su texto** (los
iconos de color siguen a su texto) y `--sc-icon-info` queda en sky por su cuenta; los usos de
icon-accent que eran enlace o estado (flecha y asa de sc-docs, arco info de `sc-gauge`, spinner
del reproductor) pasaron a `--sc-icon-link` o `--sc-icon-info`, así que no cambian de color. El
icono de la caja «Se cumple si» del rule-builder vive sobre el tinte info y pasa a
`--sc-icon-info` (vuelve a sky). **Coste conocido**: texto de accent violeta junto
a fondos o bordes de accent sky es el desajuste que retiró este apartado; se acepta por decisión
de producto y se revisa si aparece una pantalla que mezcle los dos.

---

### 1.5 Texto secundario → slate-600 (AA) · 2026-07-19

> **Es el mismo movimiento que §1.4, aplicado al token que se le pasó.**

`--sc-text-secondary` valía `slate-500`: **2.95:1 sobre blanco**. Eso no es solo estar
bajo el 4.5 de AA para texto normal — es que **ni siquiera llega al 3:1 de texto grande**,
así que fallaba en sus **178 usos** del supervisor, sin excepción. Es el color del texto
secundario de toda la app: descripciones, etiquetas de campo, cabeceras de tabla.

| Token | Antes | Ahora | Contraste sobre blanco |
|---|---|---|---|
| `--sc-text-secondary` (claro) | `slate-500` | **`slate-600`** | 2.95:1 → **4.52:1** |
| `--sc-text-secondary` (oscuro) | `slate-300` | `slate-300` (sin cambio) | 10.47:1, ya cumplía |

**Por qué diverge del Kit y con qué permiso.** El Kit dice `text.muted.color = {surface.500}`
y `color-map.mjs` lo tenía como `enforce`, o sea 1:1 obligatorio. Su fila pasa a
`kind: 'diverge'` — que es el mecanismo que el propio fichero documenta para esto:
*«para divergir un color a propósito: mover su fila enforce a aquí»*. Ya lo usan otras
siete filas por motivos bastante más leves («un punto más tenue»).

**Esto no es criterio nuevo.** §1.4 subió accent de `cyan-600` a `sky-600` por
exactamente el mismo motivo (3.46:1, bajo AA). Aquí solo se aplica esa misma decisión al
token al que no se le aplicó.

**Límite conocido, y por qué no se va más lejos.** Sobre `--sc-bg-default` (el lienzo
gris) slate-600 da **4.25:1**, aún 0,25 corto. `slate-700` lo arreglaría (6.95:1) pero
queda a un paso de `--sc-text-primary`, y entonces «secundario» deja de significar nada:
se cambiaría un fallo de contraste por uno de jerarquía. La mayor parte del texto
secundario vive dentro de tarjetas (`bg-surface`, blanco), donde sí cumple.

**A diferencia de §1.4, este SÍ está vigilado**: el par sube de `A11Y_INFO` a
`A11Y_GATED` en `token-parity`. Llevaba meses informándose en 2.95:1 sin que nadie
actuara, que es exactamente lo que pasa cuando un defecto solo se avisa.

**Cómo se cierra la divergencia**: que Marta suba `text.muted` en el Kit a un valor que
cumpla AA y se re-exporte. Entonces esta fila vuelve a `enforce` y esta entrada se borra.

---

### 1.6 Las insignias hablan un solo idioma: `--sc-label-*` · 2026-07-19

> **No es una divergencia del Kit: el Kit no modela esta familia.** Es una decisión de
> color del DS que no se puede rastrear a Figma, y por eso vive aquí.

Los 36 tokens `--sc-label-*` (9 colores × `bg`/`text`/`border`/`dot`) son la paleta de
INSIGNIA, curada a mano en `03-palette.css`. Estaban **solo en claro**: `07-dark.css` no
definía ni uno. Como la paleta primitiva `--sc-color-*` tampoco se remapea en oscuro
(cero definiciones), en tema oscuro las insignias heredaban el pastel del claro.

**Qué se veía.** Medido en 28 rutas del supervisor: 10 chips claros en `/admin/labels`,
5 en `/admin/usuarios`, pastillas en las 9 páginas de repositorios, y las etiquetas de
`sc-chip` / `sc-tag` — que son **del DS**, así que el defecto salía de la app y llegaba a
cualquier consumidor. No era ilegible (texto oscuro sobre pastel claro cumple AA dentro
del propio chip) pero rompía el tema: islas blancas sobre lienzo oscuro.

**La forma de los valores oscuros** la copia el bloque `--sc-bg-*-subtle` que ya existía:
fondo `color-mix` translúcido sobre el paso 900 de la familia (así la insignia respira el
lienzo que tenga debajo — tabla, modal o tarjeta) y texto en el paso 300. Medido:
**7.7–9.7:1** en oscuro, **4.8–6.4:1** en claro.

**El corolario, que es lo que de verdad importa a futuro.** Cuatro sitios de la app se
habían hecho su propio vocabulario de insignia (`.rules-status`, `.state-tag`,
`.status-pill[muted]`, `.entity-type-chip`) mezclando paleta cruda con tokens semánticos.
Esa mezcla es la forma exacta en que esto se rompe: **un fondo que no voltea con un texto
que sí voltea**. `.rules-status--inactive` daba **1.40:1** en oscuro — la palabra
"INACTIVA" no se leía. Todos pasan a `--sc-label-*`.

Se probó antes con la rampa `--sc-bg-*-subtle` / `--sc-text-*` y **salió peor**: esa
pareja está calibrada para texto sobre el LIENZO, no dentro de una pastilla, y dejaba
`danger` en 4.41:1 (bajo AA). La familia `label` empareja fondo y texto a propósito
(50/700 en vez de 50/600). Es la razón de que exista como familia aparte.

**Regla operativa**: una insignia usa `--sc-label-<color>-{bg,text,border,dot}`. Nunca
`--sc-color-*` (no voltea) ni `--sc-bg-*` como color de texto (`--sc-bg-primary` es un
relleno, no un color de tinta: usarlo así daba 3.39:1 en `.entity-type-chip`).

**Vigilado por** `e2e/supervisor/theme-contrast.spec.ts` (51 tests: 17 rutas × 2 temas,
más la pregunta de superficies en oscuro). La segunda pregunta —¿se lee el texto?— existe
porque al oscurecer un fondo se puede dejar texto oscuro encima; es la que cazó
`.entity-type-chip`. Y corre también **en claro** porque al arreglar el oscuro salieron
cuatro fallos de AA que llevaban ahí desde siempre: una red que solo mira un tema sugiere
que el otro está comprobado.

**Lo que queda abierto, medido y sin arreglar** (**uno** vive en el spec `CONOCIDOS_CLARO` —
verificado 2026-10-05, con su número, no escondidos; los demás de esta tabla se arreglaron y
salieron de la lista, el último lote el 2026-09-27 en §1.8). Ninguno es CSS de página — todo lo
que dependía de una hoja de página está cerrado:

| Qué | Medido | Por qué no se toca aquí |
|---|---|---|
| ~~`--sc-text-subtle`~~ | ~~2.04:1~~ → **4.52:1** | **Decidido y hecho el 2026-07-19** — ver §1.7. |
| ~~`--sc-text-secondary` sobre `--sc-bg-default`~~ | ~~4.25:1 (y 3.92 sobre slate-100)~~ | **Cerrado el 2026-10-17**: sube a slate-700 con el export de ese día (DD-106) y el principal a slate-900 (DD-188), así que la jerarquía se conserva. |
| Otros textos en slate-600 sobre el lienzo y slate-100 | 4.25:1 y 3.92:1 | Medido el 2026-10-17 al quitar el par de `CONOCIDOS_CLARO`: dos etiquetas de botón de 12 px en `admin/agendas/editar/1` y un texto de 14 px en `conversaciones/reglas/nueva?seccion=alcance`. El par se queda hasta decidir su color. |
| ~~`p-button-danger`~~ | ~~3.76:1~~ → **4.83:1** | **Arreglado el 2026-09-15** — ver §1.8. |
| ~~`p-button-secondary` `outlined`~~ | ~~2.95:1~~ → **4.52:1** | **Arreglado el 2026-09-27** — ver §1.8. |
| ~~`p-button-secondary` `text`~~ | ~~2.95:1~~ → **4.52:1** | **Arreglado el 2026-10-05** — ver §1.11, DD-169. |

---

### 1.7 AA por delante de la jerarquía: `subtle` sube a slate-600 · 2026-07-19

> **Decisión de Rafa, no inferencia.** Se le presentó el dilema medido y eligió:
> subir `text-subtle` a slate-600: el contraste AA va por delante de la jerarquía.

`--sc-text-subtle` valía `slate-400`: **2.04:1 sobre blanco**, en **161 usos** que no son
adorno — descripciones del hub de repositorios, cuerpo de los estados vacíos, hints de
formulario, placeholders. `token-parity` llevaba **meses** informándolo desde `A11Y_INFO`
sin que nadie actuara, que es el mismo patrón que hubo que romper con §1.5.

**Por qué no había un arreglo indoloro.** La rampa de grises sobre las tres superficies
claras de la casa, medida:

| Paso | sobre blanco | sobre `--sc-bg-default` | sobre slate-100 |
|---|---|---|---|
| slate-400 | 2.04 | 1.92 | 1.77 |
| slate-500 | 2.95 | 2.77 | 2.56 |
| **slate-600** | **4.52** | 4.25 | 3.92 |
| slate-700 | 7.38 | 6.95 | 6.40 |

Sobre blanco solo cumplen **dos** pasos, y el 700 ya es `--sc-text-primary`. Así que
cualquier valor que cumpla convierte a `subtle` en `secondary`: **la jerarquía de tres
grises no cabe en AA**. No es una limitación del DS, es aritmética de la rampa.

**Lo que se pierde y dónde se compensa.** En claro `subtle` y `secondary` son ahora el
mismo color. Donde el diseño usaba los tres niveles para distinguir estados hay que
compensar con algo que no sea claridad. Al aplicarlo aparecieron **tres pestañas** cuyo
único feedback de hover era el salto `subtle → secondary` y que se quedaban **mudas**
(`agent-form-page`, `templates-page`, `template-form-panel`): su hover sube a `primary`,
y el estado activo se sigue distinguiendo por subrayado, fondo o peso. Comprobado que el
resto del patrón ya llevaba una segunda señal: en las pestañas de plantillas, activo =
slate-700 **peso 600** contra inactivo = slate-600 **peso 400**.

**El oscuro NO se toca.** Ahí `subtle` es slate-500 y mide ~5.7:1: cumple de sobra. No se
degrada un tema que ya funcionaba solo por simetría. Consecuencia asumida: **el claro
tiene dos niveles de gris y el oscuro tres.**

**Efectos colaterales, verificados uno a uno:**

- **`--sc-icon-subtle` sube también**, a slate-600. Era el mismo `slate-400` y como
  elemento gráfico su listón es el 3:1 de 1.4.11 — que tampoco alcanzaba. Sale de la
  zona `@sc-gen` y sus dos filas de `color-map.mjs` (`form.field.icon.color`,
  `navigation.item.icon.color`) pasan de `enforce` a `diverge`. Sin esto, el texto de un
  hint cumpliría y su icono no.
- **Los placeholders suben con él** (`base.ts` los cuelga de `--sc-text-subtle`). Se
  midió que siguen distinguiéndose del valor escrito: placeholder slate-600 (4.52) contra
  valor `--sc-text-primary` slate-700 (7.38).
- **`--sc-presence-offline` hereda** (`03-palette.css`). Se deja: el punto de "offline"
  pasa a 4.52:1, y como indicador de estado le aplica el 3:1 de 1.4.11 que antes no
  cumplía. Además encaja mejor con sus hermanos, que son hexes saturados.

**Vigilado por**: el par sube de `A11Y_INFO` a `A11Y_GATED` en `token-parity` — y
`A11Y_INFO` **se queda vacía a propósito**, con una nota que explica por qué no debe
volver a llenarse. Más `theme-contrast.spec.ts`, de cuya lista de conocidos sale.

**Cómo se cierra la divergencia**: que el Kit suba `form.field.icon.color` y su gris
auxiliar a valores que cumplan. Entonces las dos filas vuelven a `enforce` y esta entrada
se borra.

**2026-10-17.** El export de ese día trae `form.field.icon.color` y `navigation.item.icon.color` en
`surface.600`, y sus dos filas vuelven a `enforce` contra slate-600. El mismo día `subtle` sube a
**slate-700** con el secundario (DD-106), así que el marcador de campo, que lo lee, también: en
Figma `form/field/placeholder/color` pasa a `surface/700` y su fila de `color-map.mjs` sigue en
`diverge` hasta el próximo export. Y el Kit tiene ya `semantic/text/subtle` (colección Custom), a
slate-700 en claro. El tercer envío de ese día trae el marcador en `surface.700`: su fila pasa a
`enforce` contra `--sc-text-subtle`, que en claro escribe ya el generador. No queda divergencia.

---

### 1.8 Los tres últimos botones bajo AA · 2026-07-19, cerrada el 2026-09-27

> Cierra la lista. **Después de esto no queda ningún fallo de contraste en la app**
> salvo el límite conocido de §1.5.
>
> *(Corregido el 2026-10-05: no cerraba. `button.text.secondary` — el MISMO slate-500 de
> `outlined.secondary`, en otra `appearance` — se quedó fuera porque el Kit los emite como
> dos filas distintas y nadie volvió a buscar hermanos del mismo color. Ver §1.11, DD-169.)*

Los tres venían del **preset o de un token de componente**, no de CSS de página — que es
la razón de que sobrevivieran a toda la limpieza anterior: ninguna hoja de página los
mencionaba.

| Slot | Kit | Ahora | Medido |
|---|---|---|---|
| `button.danger` sólido (fondo) | `red-500` | **`red-600`** | 3.76:1 → **4.83:1** con su texto blanco |
| `button.outlined.secondary` (etiqueta) | `slate-500` | **`slate-600`** | 2.95:1 → **4.52:1** |
| `button.text.danger` (etiqueta) | `red-500` | **`red-600`** | 3.76:1 → **4.83:1** — DD-128, medido el 2026-09-26 |

**`danger` desplaza la rampa entera**, de 500/600/700 a 600/700/800, para conservar el
recorrido reposo → hover → pulsado. Si solo subiera el reposo, reposo y hover
coincidirían y el botón dejaría de responder al ratón. El `focusRing` se queda en
`red-500`: es un anillo, no lleva texto encima, y moverlo cambiaría una señal de foco sin
motivo.

**Se arreglan en sitios distintos, y esa asimetría importa.** `outlined secondary` y
`text danger` van por token (`--sc-cmp-button-outlined-secondary-color` y
`--sc-cmp-button-text-danger-color`, fuera de la zona `@sc-gen` + `EXCLUDE`, igual que
§1.5 y §1.7): los dos SÍ los consume el preset por `var(...)`, comprobado. El `danger`
sólido **no puede** ir por ahí: sus `--sc-cmp-button-danger-*` existen pero corresponden
a otro slot y **no los lee nadie** — lo comprobé cambiándolos y midiendo el píxel, que
seguía en `#ef4444`. Cablear el preset a ellos rompe `cmp-color-rewire`, que exige que
cada `var(--sc-cmp-*)` case con SU slot (`root.danger` pediría
`--sc-cmp-button-root-danger-*`, que no existe en el export). Así que ese va por
referencia de paleta en `sc-preset/button.ts`, documentado ahí.

Esa asimetría es una **deuda del puente Kit↔preset**, no del arreglo: hay tokens de
componente emitidos que ningún preset consume. `cmp-color-rewire` ya vigila el sentido
contrario (hex hardcodeado donde hay token); el sentido "token emitido y mudo" no lo
vigila nadie.

**Cómo se cierra**: que el Kit suba `button.danger.background`,
`button.outlined.secondary.color` y `button.text.danger.color`. Entonces las filas de
`EXCLUDE` y el bloque del preset se borran.

**Cerrada el 2026-10-17.** El export de ese día trajo el Kit a los mismos valores (`docs/figma-pendiente.md`
§12 y §19). Las filas de `EXCLUDE` salieron, los dos valores a mano de `04-component.css` también, y el
`danger` sólido en claro lee `var(--sc-cmp-button-danger-*)`, como ya hacía el oscuro: desde #177
`cmp-color-rewire` acepta los slots de `root`. El generador escribe los mismos colores que había a mano
(comparado línea a línea).

### 1.9 `--sc-border-subtle` existía solo en claro · 2026-07-22

En oscuro valía `slate-900`, que es **exactamente** `--sc-bg-surface`: **1.00:1** contra la
superficie que bordea. No era un filo discreto, era un filo que no se pintaba — y lo consumen
**56 sitios** entre el DS, sc-docs, agent y el supervisor (cabeceras de card, pies de panel,
separadores de la paleta de comandos, el selector de columnas). Medio tema sin ellos.

| | claro | oscuro (antes) | oscuro (ahora) |
|---|---|---|---|
| `--sc-border-subtle` | `#eceff3` · **1.153:1** | `slate-900` · **1.000:1** | `#212731` · **1.126:1** |
| `--sc-border-default` | `#dadfe6` · 1.339:1 | `#2f3642` · 1.390:1 | igual |

**Por qué un `color-mix` y no un escalón.** La relación en claro es `surface`(slate-0) →
`subtle`(slate-100). La rampa **no tiene un `slate-850`** con el que repetir ese salto desde
`slate-900`, y usar `slate-800` lo igualaría a `border-default` (1.39:1): un token llamado
*subtle* dejaría de serlo. Se mezcla al 40% para clavar la MISMA sutileza que en claro. El
`color-mix` es el idioma que ya usan en `07-dark.css` las etiquetas y los mensajes.

**La referencia lo evita de raíz.** Snow UI resuelve bordes y rellenos con **alfa del color de
texto** —10% en los dos temas— y por eso su oscuro no necesita tabla propia. Nuestro sistema
mapea roles a primitivas POR TEMA, así que la equivalencia hay que escribirla a mano; es el
mismo modo de fallo que dejó seis colores de texto sin valor oscuro (§1.5).

**Qué lo vigila**: **`npm run audit:border-surfaces`** (`scripts/check-border-surfaces.mjs`), en
la cadena `verify`. Comprueba que ningún `--sc-border-*` resuelve, **en su tema**, a menos de
1.02:1 de `--sc-bg-surface` o `--sc-bg-default` — hoy, 104 pares en verde. `theme-contrast.spec.ts`
no lo cubre: mide texto sobre fondo, no bordes contra su lienzo.
*(Corregido el 2026-08-13. Esta sección decía «nada específico todavía… queda anotado, no hecho»
**mientras el guardián ya existía y corría** — y es peor de lo que parece: cuando falla, el propio
script manda leer esta sección (`check-border-surfaces.mjs:206`). El desarrollador llegaba aquí a
que le dijeran que el gate que le acababa de fallar no estaba construido.)*

---

### 1.10 La opción no elegida de `SelectButton` bajo AA · 2026-09-14

`SelectButton` entró en uso con las vistas rápidas de Conversaciones («Todas · Sin transcribir ·
Fallidas») y `theme-contrast` lo cazó en el CI: el texto de la opción no elegida no llegaba a AA.

| Slot | Kit | Ahora | Medido sobre su carril (`surface.100`) |
|---|---|---|---|
| `togglebutton.color` (claro) | `surface.500` | **`surface.700`** | 2,56:1 → **6,40:1** |
| `togglebutton.hover.color` (claro) | `surface.700` | **`surface.900`** | sube un paso para que el hover se siga notando |

`surface.600` no basta (3,92:1). En oscuro ya cumplía.

**Por qué va por referencia de paleta y no por token (cuando se escribió).** Los slots SÍ existen generados
(`--sc-cmp-togglebutton-color`, `-hover-color`… en `04-component.css`), pero el preset no los puede
leer todavía: `cmp-color-rewire` espera que el slot `root.color` del preset lea un token con un nivel
`root` en el nombre, y el Kit no tiene ese nivel, así que cablearlos rompe el guard. Hasta que se arregle ese mapeo, va por
referencia de paleta en `sc-preset/togglebutton.ts`, como el `danger` sólido de §1.8.

**Cómo se cierra**: que el Kit suba `togglebutton.color` en claro (`docs/figma-pendiente.md` §8). El guard ya acepta los slots de `root` (#177), así que entonces el
preset lee `var(--sc-cmp-togglebutton-*)` y el bloque a mano se borra.

**Cerrada el 2026-10-17**: el export de ese día dice `surface.700` y `surface.900`. Las dos filas salieron de
`EXCLUDE` y el preset lee `var(--sc-cmp-togglebutton-color)` y `-hover-color`, con el mismo valor.

---

### 1.11 El cuarto botón bajo AA: `secondary text` es el mismo slate-500 que `outlined`, en otra fila del Kit · 2026-10-05

§1.8 cerró tres botones y dio la lista por completa. Medido al investigar un informe sobre «Añadir alternativa (O)»
(el constructor de condiciones de una regla, DD-169): `sc-button variant="secondary" appearance="text"` también
mide **2.95:1** — EXACTAMENTE el mismo número que `outlined.secondary` en §1.8, porque es el mismo `slate-500` de
origen. §1.8 no lo tocó porque no es el mismo slot: el Kit exporta `button.outlined.secondary.color` y
`button.text.secondary.color` como dos filas independientes, así que arreglar una no arregla la otra aunque
compartan color y aunque las dos acaben en el mismo `slate-600`.

| Slot | Kit | Ahora | Medido |
|---|---|---|---|
| `button.text.secondary` (etiqueta e icono) | `slate-500` | **`slate-600`** | 2.95:1 → **4.52:1** |

**Va por el mismo mecanismo que §1.8**: `--sc-cmp-button-text-secondary-color` fuera de la zona `@sc-gen` + su slot
en `EXCLUDE` (`cmp-color-map.mjs`), valor a mano en `04-component.css`. El preset ya lo consumía por token
(`var(--sc-cmp-button-text-secondary-color)`, `sc-preset/button.ts`), sin cambios ahí.

**La lección, no solo el arreglo.** Un color reparado en un slot no está reparado en sus hermanos — `outlined` y
`text` son la misma `appearance` family mentalmente, pero el Kit los modela por separado, y "ya lo arreglé" se
verificó por slot, no por color. Al cerrar un fallo de contraste de botón, conviene `grep` el MISMO hex/token en
el resto de `sc-preset/button.ts` antes de dar la familia por sana.

**Vigilado por**: `theme-contrast.spec.ts`, ruta `conversaciones/reglas/nueva?seccion=alcance` (la única de las
~35 apariciones del slot que lleva ETIQUETA visible y está en una ruta cubierta — ver DD-169 para el resto del
inventario, incluida la laguna de los icono-solo en la sonda).

**Cómo se cierra**: que el Kit suba `button.text.secondary.color`. Entonces la fila de `EXCLUDE` y el bloque a
mano se borran.

### 1.12 Dos textos bajo AA suben un escalón, y el título de los avisos deja el tono · 2026-11-29

Medido el 2026-11-29 con axe sobre cada story de sc-docs, en los dos temas (DD-265). Los dos colores llevan el valor del
Kit tal cual y se leen a diario en el Supervisor: el «Cancelar» de los avisos y diálogos y el «Aplicar» de la edición en
lote, y el aviso de que algo salió bien.

| Slot | Kit | Ahora | Medido |
|---|---|---|---|
| `button.secondary.color` (claro) | `slate-600` | **`slate-700`** | 3.92:1 → **6.40:1** sobre slate-100 |
| `message.success.color` · `.simple.color` · `.outlined.color` (claro) | `green-600` | **`green-700`** | 3.16 / 3.30 → **4.80 / 5.02** |

**Mismo mecanismo que §1.11**: los cuatro slots en `EXCLUDE` (`cmp-color-map.mjs`) y su valor a mano fuera de la zona
`@sc-gen`, en `04-component.css`. El preset ya los leía por token; sin cambios ahí.

**Solo el texto.** Fondo, borde, foco y estados siguen al Kit. El hover del secundario sigue en slate-700: lo distingue
el fondo (slate-200), como antes.

**El título del Alert modal ya no toma el tono** en la superficie teñida: va en el color del modal, como el mensaje y
como en la superficie blanca. El tono queda en el icono, el fondo, el borde y el botón de la acción. Es un cambio del
componente, no de un token: el maestro del Kit ataba el título al color de la variante (`custommodal/<variante>/color`),
y el título rojo del error medía **4.45:1** (3.99 en oscuro). El Supervisor no lo notaba: todos sus avisos van en blanca
desde DD-242, donde el título ya era neutro y el rojo solo está en «Eliminar».

**Fuera, a propósito**: el summary de color del toast (la plantilla de PrimeNG lo pinta en `toast.<severidad>.color`,
3.16 y 4.45; el Supervisor usa la suya, `_sc-toast.scss`, con el título en slate-800 y la severidad solo en el icono) y el
texto del message `error` relleno (red-600 sobre su fondo, 4.45), que ninguna app usa: el Supervisor solo usa `error`
`outlined`, a 4.83. Los dos siguen en los conocidos de `severities-contrast.spec.ts`.

**Vigilado por**: `severities-contrast.spec.ts` (demos de `button` y `message`, los dos temas) y `theme-contrast.spec.ts`
(rutas del Supervisor).

**Cómo se cierra**: el fichero del Kit ya los sube desde el 2026-11-29; falta publicarlo y exportarlo
(`docs/figma-pendiente.md` §73). Con el export, salen de `EXCLUDE` y el bloque a mano se borra.

## 2. Component extensions (el DS añade lo que Figma no modela)

### 2.1 Toast action button (undo pattern)

- **Figma**: el toast tiene icon + summary + detail + close. NO hay slot para botón de acción.
- **SC**: slot opcional vía `data.undoEntryId` en `MessageService.add()`. Si presente, el template renderiza un botón "Deshacer" entre el body y el close X.
- **Visual**: botón outlined neutral por defecto (`sc-toast__action`), o solid primary con `data-action="solid"` o `.sc-toast__action--solid` para acciones high-stakes.
- **Implementación**: template del `<p-toast>` en la app consumidora + estilos en el partial `_sc-toast.scss` del DS (`&__action`, `&__action--solid`).
- **Para qué**: undo pattern post-acción destructiva ("Agente eliminado · Deshacer"). UX crítica SC.

**Decisión consciente: botón texto, NO countdown circular** (evaluado y descartado). El patrón countdown circular (Notion / Linear / Twitter) genera urgencia visual innecesaria en herramientas enterprise + falla en accesibilidad (28×28px < 44×44 WCAG 2.1 AA touch target, el screen-reader solo oye un aria-label sin tiempo) + falacia común "urgencia visual = menos errores" (en realidad induce click-en-pánico). La urgencia debe ser **proporcional al riesgo**: acciones de bajo riesgo (toast undo) usan texto sin presión visual; acciones destructivas reales (eliminar agente, re-transcribir, restaurar fábrica) usan modal con confirmación type-CONFIRMAR — NO toast.

Para el caso futuro de backend real: el grace period del undo vive **server-side** (soft commit con timestamp + reversal en N segundos), no en la UI. La urgencia visual NO afecta data integrity — eso lo cubren mecanismos de locking optimista (ETags, version numbers) cuando exista DB.

### 2.2 Toast icon-square chrome

- **Figma**: el icono va "pelado" (svg sin background).
- **SC**: el icono va dentro de un cuadrado coloreado (severity-icon-bg). Glifo blanco sobre fill colored.
- **Implementación**: bloque `.sc-toast__icon` en el partial — `width/height` = `--sc-toast-icon-size`, `background` por severity vía descendant selectors.
- **Para qué**: peso visual + glifo invertido (white-on-color) lee más limpio que glifo severity-color sobre background semi-transparente.

### 2.3 Checkbox indeterminate state ('some')

- **Figma**: el checkbox modela Selected=True/False (binary). NO hay variant para indeterminate.
- **SC**: tercer state `'some'` para el patrón "select all" del header de tabla con selección parcial.
- **Visual**: mismo bg/border que `'all'` (checked, navy primary) + barra horizontal blanca en lugar del ✓.
- **Implementación**: `checkbox.scss` `.tri-checkbox__input:indeterminate + .tri-checkbox__box`. El width de la barra escala con size (8 / 10 / 12 px de diseño).
- **Para qué**: bulk-select de tablas (header row marca todo / nada / mixto según children).

### 2.4 Modal body slot stacking

- **Figma**: el body es un free slot sin layout opinionado.
- **SC**: el body es `display: flex; flex-direction: column; gap: var(--sc-spacing-1-125)` por defecto. Los hijos directos quedan apilados con gap 16px (de diseño) automático.
- **Implementación**: `sc-dialog.component.scss` `.sc-modal__body`.
- **Para qué**: el caso 95% de uso del modal es forms verticales (2-5 inputs). Sin gap por defecto, cada consumer reinventaba un wrapper. Ahora `<sc-inputtext>`, `<sc-select>` etc. proyectados directamente quedan separados.

### 2.5 Modal `[bodyless]` mode

- **Figma**: el body siempre existe.
- **SC**: prop `[bodyless]="true"` colapsa el modal a header + footer pegados (sin body band visual). Para confirm dialogs donde la descripción cabe en subtitle.
- **Implementación**: template de `<sc-dialog>` + scss `.sc-dialog--bodyless`.
- **Para qué**: confirm dialogs (delete, discard, leave page) son el 60% de los usos de modal.

### 2.6 `<sc-icon>` — único proveedor de iconos (Material Symbols)

- **Figma**: el Kit Pro pinta iconos con PrimeIcons / la librería `Smart-Contact-Icons` (10.610 glifos a SCALE). No modela un "componente icono" con API.
- **SC**: `<sc-icon>` (paquete `@smartcontact-hub/icons`) es la **única** API de icono del DS. Renderiza un glifo de la variable font **Material Symbols Outlined** por ligadura de texto (`{{ name() }}`), no SVG. Migración Lucide→Material cerrada (DD-9): ya **no queda `lucide-angular`** en el código.
  - **API**: `name` (string snake_case Material, p.ej. `delete`, `progress_activity`, requerido) · `size` (number px de diseño, default `--sc-icon-size`; alimenta el eje `opsz`) · `fill` (bool, eje FILL 0→1) · `weight` (number, eje wght 100→700) · `spin` (bool — gira el glifo en bucle para spinners; keyframe + `prefers-reduced-motion` encapsulados en el componente).
  - **Spinner**: el patrón `Loader2` de Lucide se reemplaza por `<sc-icon name="progress_activity" [spin]="true">`. Sin dependencia de animación en el consumer.
  - **Ejes variables**: `font-variation-settings` computado expone `FILL / wght / GRAD / opsz`. Font cargada en el `index.html` de cada app consumidora (rango `opsz 20..48, wght 100..700, FILL 0..1, GRAD -50..200`, `display=block`).
  - **Escala de tamaño**: el `size` numérico consume la escala TS `SC_ICON_SIZE_*` (mirror de `--sc-icon-size-*`). Nota DD-13: `--sc-icon-size-*` está hoy en el *stream de tipo* (redondo, rem), ver §4.2.
- **Excepción — iconos de marca**: glifos sin equivalente Material (p.ej. **GitHub**) se resuelven con un `<svg>` inline `fill="currentColor"` en el consumer, NO con `<sc-icon>`.
  - **Dentro de un `sc-button`** (2026-09-23): el SVG va en `<ng-template #scButtonIcon>`, que el botón pasa a PrimeNG como su plantilla `icon`; así toma la forma de solo icono y la talla del resto. El SVG mide `1em` y trae la geometría de la librería Smart-Contact Icons (ya ampliada 24/18). Primer caso: «documento con análisis» en la toolbar del reproductor del Supervisor. `iconOnly` de PrimeNG no sirve para esto: en 22.1 no pone la clase `p-button-icon-only` (medido).
- **Para qué**: un solo proveedor de iconos (Material) = un solo eje de escala, theming por `color`/variación, y cero dependencias SVG en bundle. Alineado con la librería `Smart-Contact-Icons` del Kit Pro (mismo set Material).
- **Escalas Material (gotcha)**: Material Outlined se ve ~1.6× más grande que PrimeIcons al mismo px ("a sangre"); al portar tamaños viejos, bajar a ~60-65% del px. En Figma, un glifo Material que "se esquina" = ponerlo a SCALE.

### 2.7 Variante `[flush]` — lenguaje visual low-chrome (flush)

- **Contexto**: dirección visual definida por diseño (low-chrome / flush, validada en Figma `12277-4185`): **bajo chrome** — el dato es el héroe, la jerarquía la lleva el espacio + la tipografía, no las cajas. Las superficies van **a sangre** (flush) sobre la página en vez de en cards con borde/sombra.
- **SC**: input opt-in `[flush]` (default `false`) en:
  - **`<sc-section-card>`**: quita fondo/borde/sombra/radio de la card + el padding lateral del header/body → el contenido alinea con la página. La cabecera (título + hint) se mantiene.
  - **`<sc-form-section-nav>`**: ⚠️ **cambió el 2026-09-14 (DD-100)**. Ya no es un panel gris con el icono en su chip: se ve como el índice de Contact Center (marco Figma `393:12565`, «sc-form-section-nav (pure-sc)»): sin panel ni borde, icono desnudo a 20, etiqueta `Body/body-regular`, activo con `--sc-bg-hover` y semibold. **El label sigue envolviendo, no se recorta** (DD-52), vigilado por `e2e/supervisor/form-section-nav-legibility.spec.ts`. La generación anterior (`12277:4818`) queda sustituida; la librería del DS no tiene componente de índice (`figma-pendiente.md` §5).
- **Tokens**: el diseño se hizo en **rejilla de 8** (8/12/16/24/48) pero **NO se crea escala nueva** — se snapea a la escala base-14 del Kit Pro (16px de diseño exacto = `--sc-spacing-1-143`; 8→7, 12→12,25, 24→24,5; diferencias ≤1px imperceptibles). Único literal: altura de fila 48px (dimensión de componente, no token de spacing). **NO forkear a un 8-grid paralelo** (rompería el 1:1 con el Kit Pro · `migration-safety.md`); la nomenclatura 8-point (`--sc-space-*`, `--sc-spacing-100`…) está además **prohibida por `tokens:guard`**.
- **Chips de canal** (tabla de asignación de grupos): on-state = pill claro neutro (`bg-secondary-subtle` + borde sólido + texto primario + ✓); off-state = dashed transparente + muted + ＋. El "activo" se lee por relleno sólido vs dashed, no por color fuerte.
- **Estado de adopción** (histórico, reconciliado):
  - **`<sc-form-section-nav> [flush]`** → **EN USO en las cinco pantallas con índice desde DD-122** (2026-09-27): fichas de agente, grupo y usuario, constructor de reglas y Contact Center, este con su rótulo encima (`titleKey`). Cada fila es un enlace a su sección (una ruta o `?seccion=`), con el aspecto del índice de Contact Center desde DD-100; la referencia común es la maqueta de Contact Center (`393:12565`), no editar-agente `12277:4185`. Las fichas de agente y usuario fueron con pestañas del 2026-09-22 al 2026-09-27.
  - **`<sc-section-card> [flush]`** → **0 consumidores (reservado)**. La sección que lo motivó (Grupos asignados) acabó siendo panel propio `<sc-group-assignment-table>` (imita el p-card del Figma, sin section-card), así que el flush de section-card quedó sin adoptar. Identity/Permisos/Avanzado siguen carded en los 3 forms (consistente). **Trigger de adopción**: que la referencia muestre esas secciones en flush. Mantenido por ser camino documentado de una dirección activa, NO borrado (evita churn re-add).
- **⚠️ Verificación obligatoria al aplicar una variante de bajo-chrome (lección aprendida)**: antes de cerrar un `[flush]`/low-chrome, **confirmar dato↔dato** contra el nodo Figma con `get_metadata` + `get_design_context` (autolayout, medidas, **fills y variables**, no solo el layout). Quitar un fondo/borde/sombra lee como "1:1" desde la estructura pero puede ser una **regresión visual silenciosa**: el índice perdió su panel `gray-50` porque el flush se interpretó como "a sangre" sin contrastar el fill real del nodo (`get_design_context` lo da: `bg-[var(--gray/50)]`, radio 6, padding 16). **Acceder al file elemento a elemento es exacto; comparar capturas a ojo NO** — la captura solo sirve como smoke de "renderiza".

### 2.8 DataTable — celdas SC por composición, sin tocar mains

- **Contexto**: la tabla de Agentes (y futuras tablas) necesita columnas que el Kit Pro **no modela** en su celda. Estudio cruzado código PrimeNG (`primeng.org/table`) ↔ Figma SC: el Kit Pro `datatable` (`374:16034`) es un **componente monolítico** (4 booleanos: Show Header/Footer/Header-Cells/Footer-Cells, sin eje de variante). El contenido de celda vive en `datatable-content` (set **`4295:53254`**), eje `Type` = `Text · Checkbox · Tag · Rating · Image · Row Toggle Button · RadioButton`. La página `❖ DataTable` tiene 9 ejemplos (Basic, Small, Large, Grid Lines, Striped Rows, Sort, Column Group, Selection, Row Expansion) — **NO hay el ejemplo Customers/Filter** (avatar+nombre+flag) ni ningún "avatar-cell" en Parts.

- **Mapping columnas Agentes** (reuso vs composición SC):

  | Columna | Solución | Origen |
  |---|---|---|
  | Checkbox | `Type=Checkbox` | reuso Kit Pro |
  | Extensión "122 · WEBRTC" | `Type=Text` (override texto, bicolor) | reuso Kit Pro |
  | Tipo (chip) | `Type=Tag` · `Show Icon=false` · `Severity=Secondary` | reuso Kit Pro |
  | Estado (Disponible/Baño/No disponible) | `Type=Tag` · `Severity=Success/Warn/Danger` | reuso Kit Pro |
  | Acciones (⋮) / ver-transcripción | swap contenido → `button` Icon Only (set `12381:22723`), icono por `Left Icon` | reuso Kit Pro |
  | **Nombre (avatar+nombre)** | **composición SC** `sc/agente-nombre` = `avatar` (set `12422:26385`) + texto | composición |
  | **Canales (phone/chat/mail)** | **composición SC** `sc/agente-canales` = iconos `phone/chat/mail` | composición |

- **Decisión de diseño — Estado = tag de color**: se descarta el dot+texto del prototipo legacy; el `Severity` del Tag del Kit Pro (Success/Warn/Danger) cubre el estado sin componente nuevo.

- **Las 2 composiciones SC** (`sc/agente-nombre`, `sc/agente-canales`) viven en la página **`Flujos`** (NO en `❖ DataTable`), **instancian** primitivos del Kit Pro (no los forkean), y se meten en la celda vía **instance-swap** del `datatable-content`. La celda sigue siendo `datatable-body-cell` real (enlazada) — no hay nodos *detached*.

- **Unidad reusable = la FILA** (`fila-agente`, componente SC = 7 `datatable-body-cell` reales + las 2 composiciones + el `button` kebab). **NO se componetiza la tabla entera** (los datos son dinámicos = bucle en código). El `datatable` del Kit Pro queda **intacto**.

- **Mirror en código — 0 componentes, 0 tokens**: cada `<td>` inline-compone primitivos PrimeNG (`<p-avatar>` + `<span>`, `<i class="pi pi-*">`, `<p-tag [severity]>`, `<p-button icon>`). PrimeNG no tiene "cell component" — el `<td>` admite cualquier cosa. Las composiciones SC de Figma son **helpers de autoría sin counterpart de código** (existen solo para no recomponer en cada fila al maquetar en Figma).

- **Tokens nuevos: 0.** El chrome usa el namespace `datatable/*` del Kit Pro (ya mapeado a `--sc-*`); las composiciones reusan los tokens de los primitivos. La collection Variables **`Custom` (`9193:39727`) sigue con política "NO bootstrap hasta ≥5 entries"** (la tipografía DD-13 la estrenó después con sus primitivos).

- **Mains `❖` tocados: 0.** Regla de oro migration-safe: nunca editar páginas `❖` ni variables del Kit Pro, nunca crear token; solo **instanciar + componer en `Flujos`**. Una migración de PrimeNG/Kit Pro no puede romper lo que solo *instancia* primitivos (el cambio fluye por la instancia hacia abajo).

- **Theming dark — toda adición SC debe VINCULAR fills a variables del Kit Pro, NO hardcodear** (gotcha que cerró el bug "Dark textos invisibles"): el dark de Figma cambia por **modo de variable** (collections `Component Color Scheme` `7225:3443` + `Semantic Color Scheme` `9112:23777` → modo Dark sobre el frame). Lo que tenga fill hardcoded (texto negro, fondos blancos) NO cambia → invisible en dark. Bindings correctos: texto del nombre → `datatable/row/color` (`9713:69676`), fondo de la fila/componente → `datatable/row/background` (`9713:69675`), fondo de cabecera → `datatable/header/cell/background` (`9713:69660`), iconos de canal (Vector) → `datatable/row/color`. En el datatable real el fondo vive en la **fila** (`datatable-row`), no en las celdas (transparentes). Así la fila SC tematiza light/dark igual que el Kit Pro. (En código, el dark se activa por el selector **`.sc-dark`**, default de `provideSmartContactUi`.)

- **Estado**: prototipo Figma montado en `Flujos` (`fila-agente` + tabla 12 filas, light+dark OK). Pendiente: llevar el `<td>` template al código de la app (`<p-table>` de la pantalla Agentes).

### 2.9 IftaLabel — label dentro del campo en sc-select / sc-inputtext / sc-multiselect

- **Figma**: `❖ IftaLabel` (node `7462:106725`) — *In-Field Top Aligned*: el label se fija arriba-dentro del campo y el valor baja. El Kit lo usa en los selects/inputs de config Grupos. Distinto de `❖ FloatLabel` (`7421:322901`, el label flota al focus).
- **SC**: input opt-in **`[iftaLabel]`** en `<sc-select>`, `<sc-inputtext>` y `<sc-multiselect>`. Cuando está activo, el label-encima se oculta y se renderiza dentro del `.sc-*__field` (relative), con el valor empujado hacia abajo.
- **Tokens** (del export; decimales = px de diseño exactos): `iftalabel/input/padding/top 21` · `/bottom 7` · label `iftalabel/font/size 10.5` · `/weight 400` · color **`--sc-text-subtle`** en `(x 10.5, top 7)`.
- **Opt-in**: `default false`; los campos con label-encima del resto de la app no cambian. **Sin tokens nuevos.** En uso: selects/inputs de config Grupos + "Tipo de descuelgue" de General.
- **Pendiente**: extender a `<sc-inputnumber>` cuando un diseño lo pida.
- **`<sc-multiselect>` options primitivas**: el wrapper soporta `options: string[]` directos (`hasPrimitiveOptions` + `resolvedOptionLabel/Value`, portado de `<sc-select>`) — arregló los multiselect de Grupos que renderizaban vacíos.

### 2.10 Divider — `<sc-divider>` (wrapper de `<p-divider>`; reuso 1:1 del Kit Pro)

- **Estado**: `<sc-divider>` (wrapper fino de `<p-divider>`). Antes era `<hr class="divider">` in-page. **NO es divergencia de marca** — es reuso 1:1 del `❖ divider` del Kit Pro (Kit node `302:11810`, ejes `Type`/`Content`/`Align`/`Direction`).
- **Por qué wrapper de PrimeNG** (minimal customization, DD-5): `<p-divider>` ya aporta todas las variantes del Kit (layout horizontal/vertical · type solid/dashed/dotted · align · proyección de contenido). No reinventamos HTML; solo cableamos los tokens vía el preset (`divider.ts`): margin 14 / content-padding 7 (escala 14-base; Aura usa 16/8 → divergencia consciente), borde gray-200, content `--sc-text-secondary` sobre `--sc-bg-surface`. Light+dark salen solos por los semánticos. Los 10 valores de sizing los vigila `tokens:parity` (1:1 con el export).
- **Consumer actual**: pantallas de config Contact Center, todas **horizontal-solid sin contenido**. vertical/dashed/contenido quedan disponibles 1:1 para cuando un diseño los pida (sin código extra: ya los da `<p-divider>`).
- **Spacing 1:1**: el divider aporta su propio margin 14/14 (token Kit). El `.settings-card__body` baja su `gap` a 8.75 (`--sc-spacing-0-625`) **solo cuando contiene un divider** (`:has(> sc-divider)`), para que la separación total quede 1:1 con el Figma de referencia. Las cards sin divider conservan el gap de 16.
- **Color**: borde `--sc-border-default` (gray-200, `#dadfe6`), 1:1 con `divider/border/color` del Kit.

### 2.11 Estados de agente — 3 tags fijos + chips editables

- **Contexto**: la celda/ficha de estado de agente en config Contact Center distingue **estados sistémicos fijos** (no editables) de **estados editables** que el usuario añade/quita.
- **3 tags fijos** (`<p-tag>` del Kit Pro, no removibles):
  - **Disponible** → `severity="success"` (verde).
  - **No disponible** → `severity="danger"` (rojo).
  - **Administrativo** → **granate**: fondo `red-800` + texto `red-100`. Tono sólido más oscuro, deliberadamente distinto del danger estándar para separar "estado administrativo" de "no disponible". **Sin token nuevo** — reusa `--sc-color-red-800` / `--sc-color-red-100` ya presentes en primitive; el master del Kit queda intacto (el granate vive solo en prototipo Figma + código).
- **Chips editables**: estados custom como **chips removibles con ×** (re-añadibles), **separados visualmente** de los tags fijos para que se lea la diferencia "sistémico vs editable".
- **Por qué aquí**: es reasignación de severidad/visual en UI de config (no componente nuevo del DS), pero al introducir un tratamiento de color propio (granate) DD-7 pide registrarlo.

### 2.12 Breadcrumb — el tramo ACTUAL en color pleno + peso medio (folded al maestro 2026-08-31)

- **Estado**: `<sc-breadcrumb>` (wrapper fino de `<p-breadcrumb>`, del `❖ Breadcrumb` del Kit, node `185:6637`). El aspecto base sale del preset ya tokenizado, 1:1 con Figma.
- **El tratamiento**: el DS marca el **último tramo (la página actual) en `--sc-text-primary` Y `--sc-font-weight-medium`**; los tramos padre van en gris muted, peso normal. PrimeNG pinta todos los tramos iguales, y esto es el "aquí estás" que **la guía UX pide**. *(Aquí ponía que PrimeNG añade `aria-current`: su guía lo dice, pero PrimeNG Angular no lo hace. Medido el 2026-09-14: `null` en sc-docs y en el Supervisor.)* **Por qué color + PESO y no solo color** (2026-08-31): el color solo era un único paso de la rampa (slate-700 actual vs slate-600 padres) → demasiado sutil de un vistazo; el peso no se escapa. Decisión de Rafa: saber en qué página estás es tan básico que no puede fallar ni obligar a adivinar.
- **Cómo, sin acoplamiento**: el componente añade `labelStyle` (estilo EN LÍNEA) al último item del modelo → gana al color del preset sin una regla CSS, sin `::ng-deep` y **sin tocar internos `.p-*`** (el `audit:primeng-coupling` sigue en 36). Verificado en la fuente de PrimeNG (`primeng-breadcrumb.mjs`) que la plantilla bindea `[style]="menuitem.labelStyle"` sobre el `<span>` del label, así que el estilo entra de verdad.
- **Gate (no puede regresar en silencio)**: `sc-breadcrumb` está en `e2e/component-structure` — su `outerHTML` renderizado queda CONGELADO en el baseline, incluido el `style` del tramo actual. Si una regresión lo quita, o PrimeNG deja de pintarlo, el snapshot cambia y el gate lo caza. Es la garantía mecánica del "aquí estás".
- **NO es el título de página**: el breadcrumb hace wayfinding; el título de pantalla, cuando haga falta, es cosa aparte. Esto **revierte** el "breadcrumb-en-negrita-como-título" del S59, que mezclaba dos trabajos.
- **Tramo pulsable: manita y subrayado al pasar el ratón** (2026-09-14, DD-103, decisión de Rafa). `sc-breadcrumb` pone la clase `sc-breadcrumb-item--link` en cada tramo con `routerLink`, `url` o `command` que no sea el último, y el tema (`sc-preset/css.ts`) le da `cursor: pointer` y subrayado en hover (solo con ratón). PrimeNG no pide la manita en su miga y el navegador solo la pone en un `<a>` con dirección, así que un tramo con solo `command` salía con cursor de texto. **Divergencia con Figma hasta que el maestro la dibuje**: `docs/figma-pendiente.md` ficha 6.
- **Ya NO es divergencia**: el tratamiento del tramo actual se **lleva al componente maestro de Figma** (2026-08-31, decisión de Rafa: Figma se alinea con el código). Antes vivía solo como frame-ejemplo `Current state · propuesta` (node `13890:157`) junto al maestro; al incorporarlo al maestro pasa a ser 1:1 código↔Figma.

---

## 3. Component overloads (slots reusados con semántica SC)

### 3.1 Toast `severity='secondary'` → violet (no slate)

- **Figma**: `Severity=Secondary` muestra slate-100 bg / slate-600 text — un "neutral notice" gris.
- **SC**: overload — `severity='secondary'` en `MessageService.add()` mapea a **violeta** (no slate).
- **Por qué**: la app usa `severity='secondary'` para "neutral notices" tipo `Borrador creado`, `Renombrado`. El slate de Figma queda demasiado apagado para esa categoría; violet da presencia sin sentirse celebratorio (como green success) ni urgente (como info azul).
- **Implementación**: tokens `--sc-toast-violet-*` (separados de `--sc-toast-secondary-*` que también existen pero sin uso). El selector `&[data-severity='secondary']` en el partial apunta a violet.
- **Si diseño** quiere un slate real para algún caso, se puede añadir un mapping nuevo `severity='contrast'` → slate sin afectar el violet.

---

## 4. Sizes / density (SC añade variantes off-Figma)

### 4.1 Input / Select / MultiSelect / Datepicker / Checkbox — sizes `sm` / `lg`

- **Figma**: Input + Select + MultiSelect tienen Sizes Small / Normal / Large explícitas (con px de diseño decimales 12.25 / 14 / 15.75 font, 8.75/5.25 / 10.5/7 / 12.25/8.75 padding).
- **Datepicker / Checkbox**: Figma SOLO modela densidad Normal — no hay variants Small / Large.
- **SC añade** `sm` y `lg` por consistencia de familia con el resto. Mismo escalado proporcional. Si diseño en algún momento define densidades específicas para datepicker o checkbox, ajustar.
- **Implementación**:
  - Input: `sc-inputtext.component.scss` `--sm/--lg` con valores Figma exactos (vía tokens `--sc-spacing-*`).
  - Select / MultiSelect: idem en `.p-select-label / .p-multiselect-label`.
  - Datepicker: `sc-datepicker.component.scss` (extiende formField vía `[size]`).
  - Checkbox: `checkbox.scss` `&--sm / &--lg` con box de 14/21 px de diseño.

### 4.3 Form field font-size base (md) = 14 — fix fuga `1rem` de PrimeNG

- **Síntoma**: los inputs leían "enormes" (texto 16px). Raíz (verificada en `@primeuix/styles`): PrimeNG **hardcodea** `.p-inputtext { font-size: 1rem }` / `.p-select-label { font-size: 1rem }` y el export del Kit Pro **NO define un `form.field.font.size` base** (solo los sm/lg). Resultado: el md caía al `1rem` (16px) de Aura, fuera de la rampa del Kit. Prueba de la fuga: `lg` era más pequeño que `md`, absurdo.
- **Por qué no se arregla en el preset**: `formField.fontSize` NO es un token consumido por el CSS base de PrimeNG (el `1rem` está a pelo en `.p-inputtext`/`.p-select-label`). Ponerlo en el preset sería no-op. La referencia de densidad de form confirma 14.
- **SC fija** el base a `var(--sc-font-size-200)` (14 de diseño) en el SCSS de cada wrapper, con selector host-prefijado para ganar a `.p-*` (misma cuenta de clases): `inputtext`, `select`, `multiselect`, `datepicker`, `inputnumber`, `search`, `inputgroup`. Viaja con el componente a cualquier app.
- **Guardarraíl**: `tokens:guard` (**Dura 4**) prohíbe campos PrimeNG crudos en plantillas de app (fuera de los wrappers) — si no, reintroducen el `1rem` en silencio.
- **Inspiración**: forms de referencia de diseño (14 valores, 12 labels/helpers, semibold-14 títulos, cards flat). Adoptado **densidad + flat** (label encima, NO el inset-label de esa referencia).

### 4.4 Dialog footer gap — divergencia consciente del Figma

`--sc-dialog-footer-gap` 7 (Figma `dialog/footer/gap: 7`) → **10.5** (`--sc-spacing-0-75`). Con botones `size="small"` content-width el 7 leía apelotonado (feedback de diseño). Token limpio de escala. **Propagar a Figma en el próximo sync del Kit.** Footers de modal usan `<p-button size="small">` (la regla muerta `min-width: 128px` que apuntaba a `.btn` se eliminó).

### 4.2 Primitive layer — ✅ Kit Pro 1:1 estructural + naming

**Refactor estructural** (histórico): primitive layer reorganizada para reflejar el Kit Pro tal cual. Una sola escala primitive numérica (`--sc-scale-*`) servía a spacing, padding, font-size, line-height, icon-size (igual que `aura/primitive.scale` en Kit Pro). Border-radius tiene escala dedicada (Kit Pro `aura/primitive.border.radius`).

> **Actualización (DD-13 + "rem centralizado"):**
> - `--sc-font-size-*`, `--sc-line-height-*` e `--sc-icon-size-*` se **desacoplaron** de `--sc-scale` → son **redondos en rem**, su propio *stream de tipo* (espejo del Kit oficial, naming step). **`--sc-icon-size-*` = divergencia consciente**: sin contrapartida en Figma (el Kit solo tiene `icon/size` base + iconos por componente), redondo y atado al stream de tipo para que un icono junto a texto-16 mida 16, no 15.75.
> - La propia escala `--sc-scale-*` se **emite en REM** (px de diseño /16) por el generador único DTCG (`tokens:gen` sobre `kit-export-dtcg.json`): un solo punto de conversión. El naming sigue la ley `v/14` sobre el px de diseño (5.25 → `--sc-scale-0-375`); el px de diseño va en comentario.
> - Los componentes consumen el **alias semántico `--sc-spacing-*`** (v/14), no la primitiva; la nomenclatura 8-point (`--sc-space-*`, `--sc-spacing-100`…) está **prohibida por el guard**.

| Primitive | Kit Pro origen | Notas |
|---|---|---|
| `--sc-scale-*` (34 valores: 24 positivos + 10 negativos) | `aura/primitive.scale.*` | Escala numérica única — naming base 14, emitida en rem |
| `--sc-radius-{none/xs/sm/md/lg/xl}` | `aura/primitive.border.radius.*` | Escala dedicada border-radius |
| `--sc-color-{paleta}-*` (24 paletas) | `aura/primitive.{slate/blue/...}.*` | Colores primitive |
| `--sc-font-family-*`, `--sc-font-weight-*` | (Kit Pro semantic) | Tipográficos primitive |

**Tokens semantic-derived (alias de primitive)** — preservan la API pública:

- `--sc-spacing-*` → `var(--sc-scale-*)` con sufijo idéntico (`--sc-spacing-0-25` = `var(--sc-scale-0-25)`) — **el alias de consumo de los componentes**
- `--sc-font-size-*` / `--sc-line-height-*` / `--sc-icon-size-*` → stream de tipo (redondo, rem; ya NO alias de `--sc-scale`, ver DD-13)
- `--sc-radius-{0/50/100/200/300/400/500}` → `var(--sc-radius-{none/xs/sm/md/lg/xl/2xl})` (legacy numérico preservado)

**Beneficios del refactor estructural**:

1. **Single source of truth numérico**: cambiar un paso de la escala propaga automáticamente a padding/gap sin tocar consumers.
2. **Mapping mecánico Kit Pro ↔ código**: cuando el export referencia `{scale.0-875}`, el código lo expone como `--sc-scale-0-875` literal — sin traducción.
3. **Cero divergencia naming**: diseño y desarrollo hablan el mismo idioma.
4. **API pública preservada**: los 1127+ consumers de `--sc-spacing-*` siguen funcionando sin sweep cross-app.

**Política**:
- Tokens primitive → SOLO matching exact con Kit Pro Variables (categoría + sufijo).
- Tokens semantic → naming propio libre (`--sc-text-primary`, `--sc-bg-elevated`, `--sc-shadow-card`) — son decisiones de marca SC.
- Tokens custom (no en Kit Pro) → entry en customs-catalog + collection "Custom" en Figma Variables (acción de diseño).

**Tokens "Custom column" Figma** (a mantener fuera del primitive layer canónico Kit Pro):

| Token | Razón |
|---|---|
| `--sc-color-blue-*` (5 steps) | Brand primary SC (vs azure Aura) — §1.1 |
| `--sc-color-sky-*` (5 steps) | Brand info SC (vs sky Aura) — §1.2 |
| `--sc-shadow-card`, `--sc-shadow-dialog` | Brand chrome SC — §2.x |
| `--sc-z-{sticky-form-header,bulk-action-bar,modal-backdrop,...}` | Pool overlay SC (no en Kit Pro) — §5.8 |
| `--sc-font-family-mono` | System mono stack (no exportado por Kit Pro) — §5.8 |
| `--sc-toast-undo-*` | Extension pattern undo SC — §2.1 |
| `--sc-radius-2xl` (16), `--sc-radius-full` (9999) | Steps custom SC fuera de la escala Kit Pro |
| `--sc-focus-ring-width` (2px) | RECONCILIADO al Kit 2026-06-14: el Kit ahora define sky-500 + width 2 → ya no diverge — §1.1 |

Diseño formaliza estos en la collection "Custom" al vincular el Kit Pro con Variables.

---

### 4.2.legacy Spacing scale — historial (referencia, no acción)

**Histórico**:
- Fase inicial: `--sc-spacing-*` usaba escala aditiva entera (4/8/12/16/24/32…); los sub-pixel paddings de Figma (5.25/8.75/10.5/12.25/15.75/17.5) se escribían raw decimal con comment "off-scale".
- Después: escala → decimal multiplicativa (3.5/7/10.5/12.25/14/15.75/21/24.5/...) base 14, alineada con PrimeOne 4.0, manteniendo el naming numérico antiguo.
- Finalmente: naming renombrado 1:1 con Kit Pro Variables (`--sc-spacing-{0-25/0-5/.../5}`) + 10 tokens missing añadidos (escala completa Kit Pro). Cero divergencia naming código ↔ export. (El naming numérico 8-point antiguo —`--sc-spacing-100`…— queda **prohibido por el guard**.)

**Principio**: el sufijo del token ES el multiplicador (× base 14 en px de diseño). `scale.0-25` en Kit Pro = `--sc-spacing-0-25` = 3.5 de diseño. Sin mapping mental, sin traducción. Cuando diseño exporta el JSON, el matching string→token es mecánico. (El valor se emite en rem: 3.5/16 = 0.21875rem, con el px de diseño en comentario.)

**Tabla referencia completa** (valores en px de diseño):

| Kit Pro Variables | Token | Valor (diseño) | Notas |
|---|---|---|---|
| `scale.0` | `--sc-spacing-0` | 0 | reset |
| `scale.0-125` | `--sc-spacing-0-125` | 1.75 | focus ring offset |
| `scale.0-25` | `--sc-spacing-0-25` | 3.5 | gap tight |
| `scale.0-375` | `--sc-spacing-0-375` | 5.25 | padding sm vertical |
| `scale.0-5` | `--sc-spacing-0-5` | 7 | gap default |
| `scale.0-625` | `--sc-spacing-0-625` | 8.75 | padding sm horizontal |
| `scale.0-75` | `--sc-spacing-0-75` | 10.5 | padding md vertical |
| `scale.0-875` | `--sc-spacing-0-875` | 12.25 | padding md horizontal |
| `scale.1` | `--sc-spacing-1` | 14 | base unit |
| `scale.1-125` | `--sc-spacing-1-125` | 15.75 | padding lg horizontal |
| `scale.1-143` | `--sc-spacing-1-143` | 16 | step de 16 exacto |
| `scale.1-25` | `--sc-spacing-1-25` | 17.5 | checkbox size, dialog padding |
| `scale.1-5` | `--sc-spacing-1-5` | 21 | gap medium, checkbox lg size |
| `scale.1-625` | `--sc-spacing-1-625` | 22.75 | |
| `scale.1-75` | `--sc-spacing-1-75` | 24.5 | section gap |
| `scale.2` | `--sc-spacing-2` | 28 | |
| `scale.2-25` | `--sc-spacing-2-25` | 31.5 | hero spacing |
| `scale.2-5` | `--sc-spacing-2-5` | 35 | |
| `scale.2-75` | `--sc-spacing-2-75` | 38.5 | hero gap |
| `scale.3` | `--sc-spacing-3` | 42 | |
| `scale.4` | `--sc-spacing-4` | 56 | hero block |
| `scale.5` | `--sc-spacing-5` | 70 | hero block lg |

**Resultado verificable**: 0 hits literal raw decimal en los wrappers (inputtext, multiselect, select, search, inputgroup, checkbox). Sweep cross-app: ~1127 hits migrados del naming antiguo al naming Kit Pro 1:1.

**Política**: NUNCA añadir tokens `--sc-spacing-*` sin matching `scale.*` en Kit Pro Variables. Si Figma evoluciona la escala, el mapping sigue automático.

**Ley formal de la escala**: el nombre del token = `valor de diseño / 14` (base 14), con `.`→`-` y negativos prefijo `neg-`. Radius = escala aparte, NO 14-base. `npm run tokens:gen` deriva el set canónico `--sc-scale-*` **y `--sc-radius-*`** del export DTCG, emite los valores en **rem** (px de diseño /16, conversión centralizada) y verifica que el código cumple la ley (incluida la de nombres, que `tokens:parity` no valida); `npm run tokens:import` los reescribe in-place desde el export. Corre en `npm run verify`.

**Métricas de componente = referencias, no px**: el preset modular no fija paddings/sizes con literales (`'10.5px'`) sino con `var(--sc-scale-*)` / `var(--sc-radius-*)` / `var(--sc-font-size-*)` — todas caen exactas en la escala generada del export; `base.ts` no contiene ningún hex. Así un re-export del Kit propaga a los componentes sin teclear nada. `tokens:parity` cruza valor↔valor (**53 checks**, medido 2026-08-13) y `npm run audit:theme-scale` vigila que el preset no se salga de la escala.

**Color de marca vigilado**: `tokens:parity` resuelve los `--sc-*` a hex y cruza **77 colores** (light+dark; medido 2026-11-02: 76 `enforce` + 1 `diverge`) contra el export: rampa primary (color/hover/active/contrast) + surface↔gray + texto/content/formField/navigation/list/overlay. La única divergencia consciente va allow-listada en la lista `diverge` de `scripts/color-map.mjs` — **1 fila**: `overlay.select.background` (`--sc-bg-elevated` frente a surface-0 del Kit). *(Corregido 2026-08-13: esta frase listaba «info=electric-blue, warn=amber, nav-activo gray-700», y ninguna de las tres está en `color-map.mjs`; `navigation.item.active.background` sí existe, pero como **enforce**, no como divergencia.)* Cerró el punto ciego que dejó pasar el drift de `primary-hover`.

**Rampa de texto alineada al Kit**: texto cuerpo `--sc-text-primary` gray-800→**gray-700** (export textColor), secundario `--sc-text-secondary` gray-600→**slate-600** (`02-semantic.css:57`; el doc decía gray-500 y se contradecía con §1.5). El Kit es más plano (2 niveles); se mantienen `subtle`/`disabled` más finos a propósito.

**Borde de input — divergencia consciente**: el Kit usa gray-300 para el borde de form-field (un punto más definido que content/overlay gray-200). Se deja en `--sc-border-default` (gray-200, = content/overlay): 1 paso, imperceptible, y **sin crear token nuevo** (decisión de diseño: no mintar aliases que no estén ya en el preset/export). Allow-listado en parity.

**Auditoría de componentes — métricas heredan correctamente**: una auditoría solo-lectura cruzó el **default de Aura** (lo que PrimeNG renderiza sin override) contra el **export SC Prime**, resolviendo refs `{…}` + rem + aplanando camelCase→dot. Resultado: de 976 métricas numéricas, **655 coinciden** y **0 drift accionable** en componentes no pinados — confirma con datos que SC Prime ES PrimeNG limpio en sizing, así que **heredar Aura es correcto** (no hay que pinar los 81 componentes). Única divergencia conocida: `accordionHeaderFocusRingOffset` (Aura -1 inset vs SC 2; accordion no usado → no se pina, allow-list). Caveat: ~320 claves del export sin equivalente en Aura (SC-specific o naming divergente) no se cruzan — sin default Aura que filtre, bajo riesgo; reconciliar naming es follow-up. La marca (color) ya la cubre parity (**38** enforce).

**Reconciliación pendiente**: `scale.1-25` (17.5) y `scale.2-5` (35) figuran arriba como Kit Pro Variables, pero el export actual puede no traerlos (`tokens:parity` los lista como code-only). Al próximo re-export del Kit: o diseño los añade, o se marcan SC-custom explícito.

---

## 5. Gaps conocidos

Componentes del Kit Figma SC que **NO** tienen wrapper todavía. Decisión consciente: añadir solo cuando aparezca primer caso real de uso.

### 5.1 `sc-inputgroup` — ✅ Resuelto (Figma `❖ InputGroup` node 6738:22644)

- **Figma SC**: 8 variants `Left × Right × SecondLeft × SecondRight` para addons laterales del input (icon, button, prefix/suffix con border merge).
- **PrimeNG**: `<p-inputgroup>` + `<p-inputgroup-addon>` cubren esto.
- **Resolución**: wrapper Extended. API minimal (`size`, `fluid`). Tokens fluyen vía `formField.*` sin overrides propios.
- **Tallas (2026-09-15, DD-113)**: PrimeNG no tiene tallas de grupo. `size="sm|lg"` mueve en el tema (`sc-preset/css.ts`) las variables hoja del campo y del addon, y el grupo queda como `sc-inputtext` de su talla. Hasta ese día lo hacían reglas sobre `.p-inputgroup-addon`, clase que PrimeNG 22 ya no pone: casaban con 0 elementos.
- **Decisión arquitectónica**: NO se re-empaqueta `<p-inputgroup-addon>` como `<sc-inputgroup-addon>` — los addons son 100% PrimeNG sin overrides, un wrapper añadiría boilerplate sin valor (minimal customization, DD-5). El consumer importa `InputGroupAddonModule` directo. Patrón consistente con `<sc-dialog>` que permite `<p-button>` por dentro.
- **NO confundir con search**: `<sc-search>` usa `<p-iconfield>` (icon overlay decorativo dentro del input, sin border merge). `<sc-inputgroup>` usa `<p-inputgroup>` (addons con border merge). Semánticas distintas.

### 5.2 `sc-selectbutton` — ✅ Resuelto el 2026-09-15 (Figma `❖ SelectButton` node 6738:46433, DD-113)

- **Figma SC**: 24 variants `Select (First/Second/Third/Fourth/Multiple) × OptionAmount (2/3/4) × Multiple (true/false) × Invalid (true/false)`.
- **PrimeNG**: `<p-selectbutton>` (componente distinto a `<p-select>`).
- **Composición**: el `❖ SelectButton` Figma **NO** referencia `❖ Button` — son nodes independientes. Si diseño vincula los 2 en el Kit, este wrapper hereda automáticamente.
- **Resolución**: wrapper Extended sobre `<p-selectbutton>`. Añade `ariaLabelledBy` por la entrada (un `[attr.aria-labelledby]` lo pisa PrimeNG), `ariaLabel`, tallas `sm/md/lg` y el reenvío de `#item`. El texto de cada opción es su nombre accesible: traducido y único.
- **Consumidores**: vistas rápidas de Conversaciones, tema e idioma de Sistema, canal del panel de Plantillas.
- **Cuándo NO**: para cambiar de colección (se vacían búsqueda y selección) van pestañas `p-tabs` (Plantillas, monitores del Dashboard).

### 5.3 `sc-tag` — ~~gap~~ **YA EXISTE** (Figma `❖ Tag` node 6738:55116)

> ✅ **Construido y publicado** (verificado 2026-08-13): `projects/ui-smartcontact/src/lib/components/tag/`,
> exportado en `public-api.ts`, clasificado EXTENDED en `docs/inventory.md`. Esta sección lo daba
> por gap y por eso decía «sería un componente nuevo» — se conserva por su spec de Figma y por la
> distinción con `sc-chip`, que sigue siendo válida.

- **Figma SC**: 4 variants `Basic / Severity (Primary/Secondary/Success/Info/Warn/Danger/Contrast) / Pill / Icon`. NO removible, fondo lleno de color (vs `❖ Chip` que es outline + removible).
- **PrimeNG**: `<p-tag>`.
- **Relación con `sc-chip`**: NO confundir. `sc-chip` es lo removible (outline + botón ×); `sc-tag` es la etiqueta de solo lectura (estado de un ticket, severity). *(Antes decía `sc-label-chip`, retirado — su racional está en DD-8.)*
- **Cuándo crear**: primer caso de tag visual (severity de algo, estado lleno color).

### 5.5 `sc-search` — componente nuevo (Figma `❖ Search` node 11861:55210)

- **Estado**: ✅ creado, con galería de demos y consumers reales migrados (toolbars de list-pages + picker-search en forms). Tipo `extended`.
- **Composición**: `<p-iconfield iconPosition="left">` + `<p-inputicon>` + `<input pInputText type="search">` + clear button (×) + opcional kbd hint (⌘K, /). El componente añade chrome funcional encima del IconField nativo PrimeNG (clear automático cuando hay value, focus API pública).
- **Por qué NO se usa `<p-inputgroup>` aquí**: IconField es overlay decorativo dentro del input (correcto para search). InputGroup es addon con border merge (para botones de acción). Semánticas distintas — no intercambiables.
- **Figma**: página `❖ Search` (node 11861:55210) creada por diseño; variants (Size sm/md/lg × HasHint × Filled × Disabled) compuestos por el equipo.

### 5.4 Reclasificación: `sc-checkbox`

- **No es gap** (el componente existe), pero estaba mal etiquetado.
- **Auditoría confirmó**: NO importa `primeng/*`, usa `<input type="checkbox">` nativo + CSS custom para los 3 estados. Es **pure-sc**, no extended.
- **Acción**: tracker de componentes actualizado. Sin impacto runtime.

### 5.6 `sc-toggle-button` — gap (Figma `❖ ToggleButton` node 6738:46435)

- **Figma SC**: button con estado pressed/unpressed. Diferente de `❖ ToggleSwitch` (que es el switch-style; ese ya está cubierto por `<sc-toggleswitch>`).
- **PrimeNG**: `<p-togglebutton>`.
- **Cuándo crear**: primer caso real — segmented toggle de un single estado. No hay caso hoy.

### 5.8 `--sc-font-family-mono` — primitive nuevo SC

- **Tipo de divergencia**: token primitivo añadido al catálogo SC; PrimeNG/Aura **NO expone** equivalente (`--p-font-family-*` no incluye monospace).
- **Razón concreta**: time labels de players de audio + gate input "CONFIRMAR" del retranscription modal usan tabular monospace. Antes cada consumer hardcodeaba `ui-monospace, monospace` como fallback inline — desalineación garantizada.
- **Valor**: system mono stack — `ui-monospace, 'SF Mono', 'Menlo', 'Consolas', 'Liberation Mono', monospace`. No mapea a font custom; es la heurística cross-OS estándar.
- **Definición en código**: `projects/design-tokens/src/lib/styles/tokens/layers/01-primitive.css` (junto a `--sc-font-family-primary` / `--sc-font-family-secondary`).
- **Consumers actuales**: players de audio (time + label-meta) + modal de confirmación de retranscripción (gate label + gate input).
- **🟡 Pendiente Figma SC**: añadir variable `font-family-mono` a la collection Variables SC con el mismo stack. Sin export → entry "Custom" en Figma SC que diseño no podrá referenciar al construir specs. **Acción Diseño**: importar token vía plugin de Variables cuando toque resync.
- **✅ Decisión de diseño (Opción A)**: mantener system stack (no adoptar fuente mono custom como JetBrains/IBM Plex/Geist). Razón: cero webfont weight, look nativo en cada OS, los usos (time labels, gate input "CONFIRMAR", ID labels) son contextos invisible-a-ojo donde la diferencia entre system mono y custom no aporta valor de marca. Reabrir si surge razón concreta (branding tech-fuerte / consistencia con doc pública).
- **Cuándo borrar**: nunca (es primitive permanente). Si diseño decide custom font, solo cambia el valor del primitive — los consumers no se enteran.

### 5.7 Refactors de consistencia (pure-sc → Extended)

- **No son divergencias** — al revés, son **alineaciones con PrimeNG** que reducen el custom innecesario. Se documentan como reseña para futuros contributors:
  - `sc-toggleswitch`: era CSS sobre `<input type="checkbox">`; ahora wrapper de `<p-toggleswitch>`. Misma API pública, los 21 consumers no se enteraron.
  - `sc-bulk-edit-menu`: internamente usa `<sc-select>` × 2 (era `<select>` HTML nativo).
- **Declines documentados**: `inline-rename-cell` y `label-chip` evaluados — declinados con justificación. El `<sc-inputtext>` rompería la metáfora "flat cell" de rename-cell; el modelo `LabelColor` de label-chip no encaja con `<p-tag>` ni `<p-chip>`.
- **Política**: prioridad clara — **minimizar custom sobre PrimeNG**. Antes de cualquier nuevo pure-sc, las 4 preguntas del checklist §«Checklist anti-divergencia» son obligatorias.

### 5.8 Convenciones implícitas duration + shadow (cerrado sin token)

**Un audit detectó**: 50+ hits literales de `transition: X 200ms ease` (canonical) + drift menores (140/160/180/220ms) y 5 hits `box-shadow` divergentes fuera del set de tokens `--sc-shadow-*`. Tentación natural: cocinar escala `--sc-duration-*` y/o token `--sc-shadow-card`.

**Decisión (NO crear tokens)**:

Motivación de la decisión, no del valor:

1. **Migration safety**: cada primitive nuevo `--sc-*` SIN equivalente en Figma Variables se vuelve carga futura — un día PrimeNG 22 / un import de Variables pasarán por encima y la "convención implícita" queda como deuda invisible.
2. **DD-7** (toda primitive nueva → entry customs-catalog + plan Figma): durations no se exportan en Figma Variables como categoría de primer nivel; intentar tokenizar es modelo prematuro.
3. **Práctica de industria**: los design systems de referencia no exponen duration tokens semantic-named (`fast/base/slow`); cuando los tokenizan usan una escala numérica (`duration-75/100/150/200/300/500/700/1000`) que es literal-mapping disfrazado. La buena práctica converge a "literal + convención documentada" sobre "token semántico".

**Convención canonical** (drift normalizado en sweep):

| Caso | Duración | Easing | Hits |
|---|---|---|---|
| State transitions (background, border, opacity primary) | `200ms` | `ease` / `var(--sc-easing-default)` | ~25 |
| Hover micro-interactions (color, transform scale) | `150ms` | `ease` / `ease-out` | ~10 |
| Focus rings (box-shadow grow) | `100-120ms` | `ease` / `cubic-bezier elastic` | ~9 |
| Instant feedback (active state, tap) | `60-80ms` | `linear` / `ease-in` | ~3 |
| Emphasis (modal slide-in) | `300ms` | `cubic-bezier(0.16, 1, 0.3, 1)` | ~1 |

**Drift normalizado**: 220→200ms, 140→150ms, 160→150ms en 5 hits → escala convergente. `180ms` mantenido como caso especial (elastic ring, `cubic-bezier(0.16, 1, 0.3, 1)` necesita timing más lento para el bounce — intencional).

**Convención shadows** (5 hits divergentes del audit):

1. Sticky footer con `box-shadow: 0 -4px 12px rgb(0 0 0 / 0.04)` — TOP-inverse Y (sombra hacia arriba). Patrón **único** en codebase. NO tokenizable. Mantener inline con comment; tokenizar cuando aparezca 2º consumer.
2. Drops de drag-hover en filas de tabla (12px / 16px blur con 12% / 18% opacity). Diferentes por **intensidad semántica** (suggestion sutil vs active drop). NO consolidar a token; son 2 contextos drag-hover con presencia distinta. Documentar inline.
3. Keyframe focus-ring animation (`0 0 0 0 currentColor` → `0 0 0 4px currentColor 0%`) — animación load-bearing, no shadow estática. NO aplica al audit.
4. Hover thumbnail scoped a la app de demos (no DS core). NO aplica.

**Decisión consolidada**: los tokens `--sc-shadow-*` existentes (xs/sm/card/dropdown/popover/dialog/toast) cubren el 95% canonical. Los hits divergentes son **casos legítimos únicos** donde documentar inline supera a tokenizar.

**Cuándo reabrir**:

- **Durations**: si diseño exporta una categoría `duration` en Figma SC Kit Pro (no existe hoy). Trigger formal Figma → token mapping mecánico.
- **Shadows**: si el patrón `0 -4px 12px ...` aparece en 2º consumer → crear `--sc-shadow-sm` y mover ambos.

**Decisiones abiertas para diseño**:

- Decision A: ¿hay apetito para definir escala duration en Figma SC Variables (instant / fast / base / slow / emphasis)? Beneficio: source-of-truth visible en kit. Coste: mantenimiento + sync con consumers.
- Decision B: ¿hay apetito para tokens shadow "sticky-footer-top" + "drag-hover" si aparecen 2+ consumers respectivos? Mismo coste-beneficio que A.

Sin decisión activa, el statu-quo (literales + convención documentada) es la opción más mantenible para un proyecto de este tamaño.

**Convención z-index local stacking** (12 hits de audit):

El DS expone tokens globales `--sc-z-*` para el **pool de overlays compartidos** (dropdown 1000, sticky 1020, sticky-form-header 1030, fixed 1040, bulk-action-bar 1050, sidebar 1055, modal-backdrop 1060). Sin embargo, hay hits literales `z-index: N` con `N ∈ [1, 5]` que NO son candidatos a token global.

| Pattern | Valor | Justificación |
|---|---|---|
| Sticky table header thead | `5` | Stacking local DENTRO del `<table>` container con `position: relative`. Z=5 > z=0 default = thead encima de rows scrolleadas. `var(--sc-z-sticky) = 1020` sería overkill (z global afectaría composición fuera del table). |
| Drop drag-hover row indicator | `4` | Stacking local dentro de drag-drop list, capa ↑ que filas hermanas pero ↓ que sticky header del padre. |
| Shell layer ordering | `1-2` | Stacking local dentro de panel/section container para resolver overlap sutil (scrim sobre body, hero sobre decorative). |

**Decisión**: NO tokenizar `z-index: 1-5`. Son **stacking context LOCAL** confinados a un contenedor `position: relative` ancestor. Convertir a token global sería contradictorio — promovería el valor al pool overlay 1000+ y rompería la composición.

**Cuándo aplica `--sc-z-*` global**: cuando el elemento sale del flujo normal y compite con overlays de OTROS componentes/features (modal vs dropdown vs toast).

**Cuándo aplica `z-index: 1-5` literal**: cuando el elemento solo necesita orden DENTRO de su contenedor padre. El valor literal es self-evident en contexto y NO contamina el pool global.

**Reabrir**: si aparece confusión cross-feature ("¿por qué este z=5 no domina ese dropdown?") → probablemente es un caso que SÍ necesita pool global. Re-evaluar.

### 5.9 Preset-native tokens — `formField`, `overlay color`, `text.hover`

Un audit cruzó la capa `semantic.*` del código vs Kit Pro Variables (`aura/semantic.form.field.*`, `aura/semantic.overlay.*`, `aura/semantic.text.*`, `aura/semantic.surface.*`, `aura/semantic.focus.ring.*`, `aura/semantic.disabled.opacity`) buscando desalineaciones tipo las de spacing/radius.

**Resultado**:

| Categoría Kit Pro | Cobertura en código | Naming 1:1 | Estructura 1:1 | Acción |
|---|---|---|---|---|
| `surface.{0-950}` (12 stops) | `--sc-color-slate-*` mapping vía `colorScheme.light.surface` | ✅ | ✅ | OK — sin cambios |
| `focus.ring.*` | sky-500 + width 2 (reconciliado 2026-06-14) | ✅ | En el Kit, ya no diverge | §1.1 |
| `disabled.opacity` | N/A en Kit Pro | N/A | Custom legítimo (defensive 0.6) | Documentado en el preset |
| `form.field.*` (11 paths) | Vive en el preset (`base.ts` colorScheme.light.formField, 10/11 paths) | ❌ camelCase TS vs JSON nested | ⚠️ Subset, no expone CSS `--sc-form-field-*` | **Documentar como preset-native** ↓ |
| `overlay.{select,popover,modal}.{background,color,border}` | Geometría (radius/shadow) en CSS; colores en el preset colorScheme | ⚠️ parcial | ⚠️ Color tokens no expuestos como CSS | **Documentar como preset-native** ↓ |
| `text.{color, hover.color, hover.muted.color, muted.color}` | 19+ semantic roles propios (primary, secondary, subtle, accent, success, danger, etc.) **SIN** `text.hover.*` | ⚠️ parcial | ⚠️ extendido; falta `text.hover.*` | **Postergar** (sin consumer real, DD-4) |

**Decisión (NO tokenizar `--sc-form-field-*`, `--sc-overlay-*-color`, `--sc-text-hover-*`)**:

Motivación:

1. **DD-5 minimal customization**: el preset modular ES el bridge a PrimeNG. Los tokens PrimeNG-internal (`formField`, `overlay color`) viven en TS porque PrimeNG consume el preset, no CSS variables directas. Crear `--sc-form-field-*` en `02-semantic.css` y luego inyectarlas en el preset sería **wrap-around redundante** sin consumer real.
2. **Migration safety**: cada token `--sc-*` nuevo SIN matching en Figma Variables es carga futura. Kit Pro NO expone `form.field` / `overlay color` como variables flat — viven nested. Crear el CSS shadow sería divergencia naming contraria a la política Kit Pro 1:1.
3. **DD-4 trigger real**: ningún consumer consume `formField` o `overlay color` directamente como CSS variable. Todo el wiring va por preset → `--p-formField-*` → componente PrimeNG. Tokenizar sería trabajo en vacío.

**Política implícita establecida**: los tokens **PrimeNG-internal** (`formField`, `overlay color`, `disabled.opacity`) son **preset-native**. Viven en el colorScheme del preset (TS), NO se duplican como CSS variables `--sc-*`.

Los tokens **brand-visible** (paletas, spacing, radius, scale, surface, shadows propios) sí viven en las capas CSS (`01-primitive.css` … `05-extensions.css`) y son consumibles desde el SCSS de componentes.

**Cuándo reabrir**:

- **`form.field` / `overlay color`**: si aparece un consumer que necesite `var(--sc-form-field-background)` directo en SCSS (no vía componente PrimeNG). Hoy 0 consumers — promover sería prematuro.
- **`text.hover`**: si Kit Pro formaliza `text.hover.*` como variable flat exportable Y aparece consumer que pida hover de texto tokenizado. Hoy hover se maneja inline en SCSS de componentes.
- **PrimeNG 22+ migration**: si el shape de `formField` cambia upstream, evaluar si conviene tokenizar como CSS shadow para aislar del cambio.

**Acción**: NO crear tokens nuevos. Esta entry documenta la decisión.

### 5.10 Modal legacy custom — descartado a favor del Kit Pro Dialog

> **Enmendada por DD-241 (2026-10-29).** El modal a medida vuelve, como `sc-custom-modal`: es la carcasa que usan los devs en
> ui.smart-contact.com, con su API, y `sc-dialog` se retira. Lo de abajo queda como historia del primer descarte.

**Origen**: el DS antiguo de Smart Contact tenía un **Modal custom** pre-existente a la adopción del Kit Pro PrimeOne. Audit vía Figma MCP confirmó su estructura:

| Pieza | Legacy custom | Kit Pro Dialog (`6738:50209`) |
|---|---|---|
| `Header` prop text | ✅ | ✅ |
| `Subheader` prop text separado | ✅ default "Subheader" | ❌ (Kit Pro usa `Content` TEXT) |
| Body como SLOT apilable | ✅ tipo SLOT real | ❌ (Kit Pro usa `Content` TEXT, no slot) |
| `Show icon` + `Swap icon` (INSTANCE_SWAP) | ✅ icon-swap = drag handle visible | ❌ |
| Dividers hairline header/body/foot | ✅ visibles | ❌ NO los pinta |
| `Show Footer` / `Closable` / `Show 1st-2nd Button` toggles | ❌ no individuales | ✅ todos |
| `[Confirm Dialog] Show Icon` boolean | ❌ | ✅ |
| Border color | `#D3D5DA` aprox | `#DBDFE6` aprox |
| Drop shadow | 1 layer y:16 b:40 sp:-8 alpha:0.12 | 2 layers y:8 b:10 + y:20 b:25 alpha:0.10 |
| Corner radius | (no medido) | 12 = `--sc-radius-xl` |

**Decisión** (audit cruzado): **adoptar el Kit Pro Dialog como canónico**. Descartar el legacy custom completo. Razones:

1. **El Kit Pro tampoco tiene drag handle ni dividers** — el descarte de esos 2 elementos visuales en `<sc-dialog>` resulta estar **alineado con el Kit Pro nuevo**, no era arbitrario. El legacy custom representaba una iteración anterior del DS.
2. **Toggles individuales del Kit Pro** (`Show Footer`, `Closable`, `1st/2nd Button`) son mejor API que el legacy custom (que tenía todo on/off). `<sc-dialog>` ya replica parte vía `[closable]`, `[hasFooter]`; el footer projected resuelve el caso "cuántos botones" sin toggles individuales.
3. **Shadow del Kit Pro** (double layer y:8 + y:20) es más refinado que el legacy single layer.

**Lo que SÍ preserva `<sc-dialog>` del legacy** (y mejora vs Kit Pro):
- `Subheader` como prop separado (`[subtitle]`) — el Kit Pro tiene `Content` TEXT, perdiendo la semántica title+subtitle.
- Body como SLOT real apilable (`<ng-content>` con `gap: var(--sc-spacing-1-125)`) — el Kit Pro lo modela como `Content` TEXT. El DS recupera el modelo legacy aquí.

**Mapping final 3 wrappers PrimeNG ↔ Kit Pro**:

- `<sc-dialog>` → `<p-dialog>` → Kit Pro `❖ Dialog` (`6738:50209`) ✅
- `<sc-confirmdialog>` → `<p-confirmdialog>` → Kit Pro `❖ ConfirmDialog` (`6738:50207`) ✅
- **gap reservado** → `<p-confirmpopup>` → Kit Pro `❖ ConfirmPopup` (`6738:50208`) — sin trigger consumer real, common-in-SaaS reservado.

### 5.11 `--sc-bg-canvas` — el token semántico de lienzo (RESUELTO, DD-45)

> **RESUELTO (2026-08-31, DD-45).** El token `--sc-bg-canvas` existe desde el 2026-08-25 (blanco en
> light / zinc-950 en dark (gray-950 hasta DD-79), definido en `02-semantic.css`) y **el shell del supervisor
> (`app-shell.component.scss`) ya lo consume como suelo** — un único token, sin override por tema. Lo de
> abajo describe el estado ANTERIOR (cuando el lienzo se resolvía con `--sc-bg-surface`/`--sc-bg-default`
> por tema); se conserva como historia del porqué.

- **El gap (histórico)**: no existía un token semántico único para el **lienzo de página** (blanco en light / zinc-950 en dark (gray-950 hasta DD-79)). La jerarquía de color de config (§6) resolvía el lienzo con un override por tema en el shell: `:host` = `--sc-bg-surface` (blanco light) y `:host-context(.sc-dark)` = `--sc-bg-default` (gray-950 dark) — `.sc-dark` es el darkModeSelector por defecto de `provideSmartContactUi`.
- **Por qué era gap**: el workaround funcionaba pero acoplaba la jerarquía de color a dos tokens distintos según tema en vez de a un único `--sc-bg-canvas` semántico.
- **Fix limpio**: cuando diseño añada la variable a la collection Custom de Figma, promover vía el import de Variables. Hoy 1 solo consumidor (config) → prematuro mintarlo.

---

## 6. Jerarquía de color de config Contact Center

> Réplica 1:1 del Figma de config. Documenta **qué color lleva cada superficie**
> de la pantalla de config y por qué. Es el hogar canónico de esta jerarquía.

> ⚠️ **DESACTUALIZADO en dos puntos (S22) — léelo antes de usar esta tabla.**
>
> 1. **La fila «Bandeja» ya no existe en el código**: la retiró **DD-34** (medía
>    1.06:1 en claro y 1.00:1 en oscuro, o sea que no separaba nada). El `padding`
>    de `.page__inner` se quedó; el fondo y el radius, no.
> 2. **El «1:1» no se pudo verificar.** Buscando esa bandeja en el fichero del Kit
>    (`khNq9dJKNi13pNllrqm6dx`) **no aparece**: ni por nombre, ni por propiedad —
>    escaneados **118.347 nodos de todas las páginas** filtrando por relleno
>    `slate-50` + radius ≥ 8 + ancho > 500, resultado **cero**. Lo que sí hay es
>    el constructor de reglas (`13593:5401`), y ahí el gris es el **lienzo de
>    página**, sin radius.
>
> No sé cuál de las tres es la causa —que viviera en otro fichero, que se rehiciera
> después, o que la descripción fuera interpretación y no medición— y no me la
> invento. Queda anotado para que nadie vuelva a construir encima de ella: DD-34
> ya lo hizo y heredó un nodo inexistente y unos atributos que no eran.

| Superficie | Selector | Light | Dark | Forma |
|---|---|---|---|---|
| **Lienzo de página** | shell (`app-shell`) | `--sc-bg-canvas` (blanco) | `--sc-bg-canvas` (gray-950) | DD-45 · un solo token, sin override por tema |
| **Bandeja** (contenedor interior gris) | `.page__inner` | `--sc-bg-default` (gray-50) | gray-950 | radius 12 · padding 16 · gap 28 |
| **Cards de sección** | `.settings-card` | surface (blanco) | surface | radius 8 · padding 16 · borde sutil · **sin sombra** |
| **Índice** (rail de navegación) | `sc-form-section-nav [flush]` | sin fondo (el lienzo); el activo en `--sc-bg-hover` | idem | sin panel ni borde; item de radio 12 · fijo arriba (DD-100; una sola pieza en toda la app desde DD-122) |
| **Divisor** | `<sc-divider>` | `--sc-border-default` (gray-200, `#dadfe6`) | idem | antes `--sc-border-subtle` (gray-100) — ver §2.10 |

**Lectura de la jerarquía**: lienzo blanco → bandeja gris recogida (radius 12) → cards de sección blancas a sangre dentro de la bandeja, con borde sutil y sin sombra (chrome bajo) → índice gris recogido alineado al tope. *(Desde el 2026-09-14 el índice ya no es gris: solo se pinta el item activo, DD-100.)* El divisor sube a gray-200 para definir la separación contra los grises de la bandeja/índice sin meter sombra.

**Sin tokens nuevos** salvo el gap `--sc-bg-canvas` (§5.11, diferido).

---

## 7. Tipografía — punteros

El **cinturón tipográfico** está cerrado (tokenización de 367 literales `font-size` → `--sc-font-size-*`, cobertura 48%→100% accionable; guard **"Dura 5"** bloquea `font-size` literal nuevo, sin excepciones de token — pero las apps RÉPLICA (`agent`, `cuscare`) están exentas de las reglas 5-7 por DD-35/DD-37; el hero 88px pasó a `--sc-font-size-900`). NO es divergencia de marca, así que su contenido vive en sus hogares canónicos:

- **Racional / blindaje** (por qué un update de PrimeNG no borra los tipos: viven en `--sc-*` + el bridge del preset, no en PrimeNG; único riesgo = slot `--p-*` renombrado → drift detectable por `npm run tokens:type-parity`; **NO** vincular `--sc-font-*` a la escala PrimeNG) → `migration-safety.md` + DD-11 en `DECISIONS.md`.
- **Escala tipográfica** (redonda 12/14/16/18/20/24/32, desacoplada de `--sc-scale`, rem root-16, line-heights por regla, 2 pesos, naming de text styles = tokens de código) → **DD-13** en `DECISIONS.md`. Es la decisión que circula por el mecanismo de DD-11.
- **Rampa de CONTENIDO (h1–h4, body-1/2/3, subtitle, caption) = divergencia consciente**: PrimeNG no tiene tipografía de contenido (solo `form.field` para inputs; el resto hereda del root del `<html>` — issue PrimeUIX #192 abierto). Es hueco upstream, **no deuda del DS** → la aporta el sistema, con naming de **barra** (`typography/heading/h1`, `typography/body/body-1`) en la capa expuesta, separado de los tokens atados a `form.field` (que sí espejan PrimeNG). Regla de naming **por capa**: la capa **expuesta** (App, lo que el componente consume → `--app-font-size`) usa barra/jerarquía espejo del dot-path de PrimeNG; el **primitivo de escala** va plano (`typography/font-size/14`, nombre=valor, interno). Evidencia y validación contra PrimeNG → DD-13 (Anexo "Validación contra PrimeNG").
- **Tooling** → `npm run tokens:type-parity` (read-only) + `npm run tokens:guard` (**Dura 5**), ambos dentro de `npm run verify`.

**Line-heights**: decididos en DD-13 (por regla) e implementados con la escala redonda.

---

## 8. Comportamiento que se aparta de PrimeNG nativo

Regla (DD-113): un componente de primeng.dev entra tal cual, con su comportamiento y su movimiento. Lo que aquí
se aparta está a la vista para poder revisarlo: cada fila es una regla que oculta, anima o transforma una pieza de
PrimeNG. `audit:primeng-coupling` §F no deja entrar una nueva sin su permiso en `COMPORTAMIENTO_PERMITIDO`, y
exige que cada permiso tenga su fila aquí (el selector entre comillas invertidas, tal cual).

**Estado**: `se queda` (decidido, con motivo vigente) · `a revisar` (decisión vieja que choca con la regla del
nativo; se mide y se decide con Rafa).

| Selector | Qué hace distinto de primeng.dev | Origen | Estado |
|---|---|---|---|
| `.p-component.p-button` | Transiciones de 150 ms ease-out (primeng.dev: 200 ms) | better-ui, elegida por Rafa (ver 8.1) | se queda |
| `.p-component.p-button:active` | Al pulsar, el botón se encoge al 96 % y vuelve suave al soltar (primeng.dev: no se mueve) | better-ui, elegida por Rafa (ver 8.1) | se queda |
| `.p-component.p-button:disabled, .p-component.p-button[aria-disabled="true"]` | Un botón deshabilitado no se encoge | El mismo gesto, 8.1 | sigue a 8.1 |
| `.p-component.p-button:disabled:active, .p-component.p-button[aria-disabled="true"]:active` | Ídem, al pulsarlo | El mismo gesto, 8.1 | sigue a 8.1 |
| `sc-datatable .p-datatable-header:empty` | Oculta la cabecera de la tabla cuando no se proyecta nada | `emptyCaptionCss` (css.ts), 2026-09-13 | se queda: PrimeNG deja una franja en blanco |
| `.p-datatable-tbody > tr` | Transición del hover de fila en la tabla-lista | `listBehaviorCss` (css.ts), DD-66 | se queda: solo en filas que hacen algo |
| `:host ::ng-deep .p-toast .p-toast-message-icon, :host ::ng-deep .p-toast .p-toast-close-button` | Oculta el icono y la X de PrimeNG en el toast del Supervisor | Plataforma (la X doble se arregló en su PR #9; el icono, sin rastrear) | se queda: el toast pinta los suyos |
| `.resumen__ring-value` (la clase que `[pt]="{ value: … }"` pone al «N%» de `p-progress-spinner`) | Oculta el «N%» del anillo del resumen de las fichas | El ejemplo «Preview» de ProgressSpinner en primeng.dev lo oculta igual; DD-126 | se queda: a 42 px no se lee y la cifra grande ya lo dice |
| `.sc-multiselect--icon-only .p-multiselect-label-container` | Oculta el texto del control compacto manteniendo el alto nativo; icono y nombre accesible conservan su función | DD-153, F | se queda: libera espacio en la barra sin reemplazar el selector |
| `sc-datatable.sc-datatable--overflow-right .sc-datatable__frozen-right-edge, sc-datatable.sc-datatable--overflow-left .sc-datatable__frozen-left-edge` | Sombra de las columnas fijas solo mientras ocultan contenido desplazable; desaparece al llegar al borde | DD-153, F | se queda: indica contenido detrás de la acción fija |
| `.sc-fileupload .p-fileupload-file-thumbnail:is([src=''], :not([src]))` | Oculta la miniatura de un archivo que no es imagen (PrimeNG pinta un `<img>` roto, sin `src` o con él vacío, con el nombre en su `alt`); la de una imagen sigue | Los audios de la ficha de grupo, revisión del 2026-10-15 | se queda: primeng.dev solo enseña imágenes y no tiene el caso |

### 8.1 El botón que se encoge al pulsarlo · se queda, con la receta de better-ui (2026-09-15)

- **Qué hace**: al pulsar, `transform: scale(0.96)` con transición de 150 ms ease-out, así que al soltar vuelve
  suave; color, borde, contorno y sombra con la misma transición. Con movimiento reducido, nada de eso.
  primeng.dev no se mueve y usa 200 ms: es un desvío del nativo decidido a propósito.
- **Cómo se decidió**: Rafa probó seis formas de pulsar en un playground local de `sc-docs` (no se subió; guardado fuera del repo, en
  `~/Documents/Claude/2026-09 tabs-toolbar-divider/lab-botones/`), sobre
  el `sc-button` real en tres tallas, seis variantes, tres tipografías, cámara lenta y un clic que navega: el
  nativo, la de entonces (98 % sin transición y 100 ms), better-ui (96 %, 150 ms), ui-ux-pro-max (95 %, 200 ms),
  taste-skill (baja 1 px, 300 ms) y solo color a 100 ms. Eligió better-ui, la que percibió como la más premium de las seis.
- **De dónde venía**: de la app de la plataforma, el 2026-05-06 (PR #9, decisión #21 de
  `smart-contact-platform/apps/supervisor/docs/DECISIONS.md`), para arreglar un clic que «se sentía borroso»: el
  fundido del hover seguía corriendo mientras la página navegaba. Aquel arreglo era 98 % con transición cero; DD-66
  (2026-09-10) lo subió al tema para que viajara.
- **Figma**: pendiente, `figma-pendiente.md` §13 (la interacción *While pressing* del botón).
- **Cómo se revisa si vuelve a salir**: el mismo playground (se monta en `sc-docs` con esos tres ficheros y una ruta), y
  actualizar esta fila, `COMPORTAMIENTO_PERMITIDO` y la DD.

---

## Cómo añadir una divergencia nueva a este catálogo

1. Detéctala en un audit (comparación elemento a elemento contra el nodo Figma).
2. Decisión conjunta con diseño: ¿se documenta como divergencia intencionada o se alinea a Figma?
3. Si divergencia → añadir entry aquí + en el spec doc del componente afectado (sección "Divergencias documentadas").
4. Si alineación → arreglar el código + actualizar el parity de Figma en el inventario de componentes.

---

## Para consumers no-Angular de los tokens (p. ej. apps React)

Las divergencias del catálogo **NO** se transmiten automáticamente a otros stacks. Una app no-Angular hereda los tokens (`--sc-color-*`, `--sc-spacing-*`, etc. vía `@smartcontact-hub/styles`) pero su capa de componentes tiene que decidir conscientemente cuál usar.

Recomendación:

- Brand colors (Primary navy / Info sky / Warn amber): consumir vía `--sc-color-*` → alineado automáticamente.
- Component extensions (toast undo button, modal stacking, checkbox tri-state): implementar equivalentes si se necesitan. No es responsabilidad del DS forzar el patrón.
- Component overloads (severity='secondary'→violet): cada API decide si expone el slot violet o no.

---

Última actualización: 2026-08-24 (sesión de consolidación: §1.3 retirada — el warn sigue al
Theme Designer; §1.1 y §2.9 dejan de citar hexes fijos y remiten al token).

> **Los hexes fijos se van a propósito.** Dos de las tres correcciones de esta pasada eran el
> MISMO fallo: un valor escrito a mano que se quedó atrás cuando el token cambió. §1.1 decía
> `#344a70` (blue-500) cuando `--sc-bg-primary` resuelve a blue-700 `#1b273d`, y §2.9 decía
> `#8f97a3` (slate-500), el valor PREVIO al cambio de contraste AA del 2026-07-19 — el que
> ordena el propio §1.7 de este documento. Citar el nombre del token en vez del hex no es
> pereza: es lo único que no se desincroniza.

(Adaptación al repo unificado: rutas, export DTCG, preset modular, escala en rem, focus-ring 2px
reconciliado al Kit.)
