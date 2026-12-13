# MCP del Design System

Un servidor MCP remoto para que un chat (ChatGPT, Claude) construya y revise pantallas con los componentes, tokens y
reglas del Design System de SmartContact sin tener el repo. Es un Worker de Cloudflare, como `workers/sc-docs-ask`, y
no se publica con la doc: se despliega a mano (`scripts/cf-sites.mjs`, `NO_SE_PUBLICA`).

## Qué ofrece

Siete herramientas, todas de solo lectura:

| Herramienta         | Para qué                                                                                                   |
| ------------------- | ---------------------------------------------------------------------------------------------------------- |
| `guia`              | El flujo para construir una pantalla y la barra de calidad. Lo primero que se lee.                         |
| `buscar_componente` | De una necesidad («un desplegable para elegir el grupo») al `sc-*` que toca, con cuándo sí y cuándo no.    |
| `componente`        | La ficha entera de uno: entradas con sus valores, ejemplos, alternativas y las decisiones que lo citan.    |
| `patron`            | Las recetas decididas (barra de guardar, toast, diálogo destructivo…), la guía de textos y las decisiones. |
| `plantilla`         | El esqueleto de página por tipo (lista, editor, ficha, índice…), sacado de una pantalla real.              |
| `tokens`            | Los `--sc-*` de verdad: color por rol en claro y oscuro, espaciado, radios, sombras y text styles.         |
| `validar`           | Revisa un trozo de plantilla, estilos o TypeScript contra las reglas del DS y dice qué poner en su lugar.  |

## De dónde sale

Nada está escrito a mano. `scripts/ds-mcp-datos.mjs` lo lee del repo en cada build de sc-docs (lo llama
`scripts/docs-ia.mjs`) y lo deja en `ia/ds-mcp.json` de la doc publicada: las fichas de los componentes
(`_component-api.json` y los Playground), la tabla «Bifurcaciones al componer» y el «Mapa de composición» de
`AGENTS.md`, `docs/DECISIONS.md`, las capas de tokens, los text styles, los iconos, los arquetipos de
`projects/supervisor/src/styles/_page.scss` con una pantalla real de cada uno, y el glosario contado en las cadenas del
Supervisor. El Worker lee ese JSON de `SITIO` (en `wrangler.jsonc`) y lo guarda cinco minutos, así que publicar la doc
pone el MCP al día sin volver a desplegarlo.

Lo único afinado a mano son los sinónimos de la búsqueda (`src/buscar.ts`) y qué decisiones forman cada receta
(`RECETAS` en `scripts/ds-mcp-datos.mjs`); las recetas citan las decisiones por número y una prueba enrojece si una no
existe.

## La puerta

No está abierto: pide un código de acceso. Va por OAuth 2.1 (es lo que admite ChatGPT para un conector; no admite
claves de API), sin base de datos: registro dinámico de clientes, PKCE S256, y todo lo que emite va firmado con el
secreto `FIRMA`. Al conectar, el chat abre una página que pide el código (`CODIGO_ACCESO`); con el código bueno, el
token dura una hora y se renueva solo durante 90 días.

- **Cambiar el código** deja sin valor todo lo emitido con el anterior: quien lo tuviera tiene que volver a conectar.
- **Frenos**: 60 peticiones por minuto y 5 intentos de código por minuto, por IP.
- El contenido es el del repo y la doc, que ya son públicos; la puerta protege el servidor, no un secreto.

## Publicar

Desde una máquina con `wrangler` dado de alta en la cuenta de Cloudflare:

```bash
cd workers/ds-mcp
npx -y wrangler@4 deploy
openssl rand -base64 48 | npx -y wrangler@4 secret put FIRMA
node -e "console.log(require('node:crypto').randomBytes(12).toString('base64url'))" > .codigo-acceso
npx -y wrangler@4 secret put CODIGO_ACCESO < .codigo-acceso
```

El código queda en `.codigo-acceso` (ignorado por git) para pasárselo a quien vaya a conectarse. Para cambiarlo, se
repiten las dos últimas líneas. La dirección del conector es `https://sc-ds-mcp.<cuenta>.workers.dev/mcp`.

Mientras viva en su rama, `SITIO` apunta a la preview de esa rama; al llevarlo a main, pasa a `https://sc-doc.pages.dev`.

## Conectarlo

**ChatGPT** (modo desarrollador; en Business y Enterprise lo añade un administrador):

1. Ajustes → Aplicaciones (o Plugins) → Añadir → «Add custom MCP server».
2. Nombre «Design System SmartContact», la dirección `…/mcp` y autenticación OAuth. Crear.
3. Se abre la página del código de acceso: pegarlo y pulsar «Conectar».

**Claude**: Ajustes → Conectores → «Añadir conector personalizado» con la misma dirección; al conectar, la misma página.

## Probarlo

Las pruebas unitarias van en `scripts/__tests__/ds-mcp.test.mjs` (dentro de `test:unit`): el contenido sale del repo,
el validador caza lo plantado y deja limpio el editor de Horarios real, y el flujo OAuth entero llega a las herramientas.

De punta a punta, contra un servidor de verdad y con el cliente MCP oficial:

```bash
cd workers/ds-mcp
npm i --no-save @modelcontextprotocol/client@2
node probar.mjs https://sc-ds-mcp.<cuenta>.workers.dev "$(cat .codigo-acceso)" informe.md
```

En local, `npm run dev` con un `.dev.vars` que traiga `FIRMA` y `CODIGO_ACCESO`, y `--var SITIO:<url>` si la doc se sirve
desde otra parte.
