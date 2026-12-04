# Ley SAC · handoff para BI

Monitor de cumplimiento de la Ley SAC (experiencia telefónica) que el Supervisor carga en un **iframe**, en
`Estadísticas › Ley SAC`. Este documento es lo único que necesitáis: no hace falta seguir nuestro código.
Referencia visual: [ui.smart-contact.com](https://ui.smart-contact.com/#/welcome). Implementación de referencia, por si
queréis copiarla, en `projects/supervisor/src/app/features/ley-sac/` (Angular + PrimeNG).

## 1. Quién pone qué

| Lo pone el Supervisor (fuera del iframe) | Lo ponéis vosotros (dentro del iframe) |
| --- | --- |
| Título «Ley SAC» y el botón «Descargar informe» | Filtros, indicadores, gráficas, mapa de calor y tabla |
| El borde de página (28 px) y el scroll | Nada de título, ni CTA, ni margen exterior |
| El tema claro/oscuro | Pintar en el tema que os digan |

Vuestra página empieza pegada al borde del iframe: el Supervisor ya deja el margen.

## 2. El contrato: cuatro mensajes `postMessage`

JSON plano. Es lo único obligatorio.

| Dirección | Mensaje | Cuándo |
| --- | --- | --- |
| BI → Supervisor | `{ "type": "sc-embed:height", "height": 2004 }` | Al cargar y cada vez que cambie el alto del contenido (px enteros) |
| Supervisor → BI | `{ "type": "sc-embed:theme", "mode": "light" \| "dark" }` | Al cargar el iframe y cada vez que el usuario cambie de tema |
| Supervisor → BI | `{ "type": "sc-embed:download" }` | El usuario pulsa «Descargar informe»: descargad el Excel de lo que se ve |
| BI → Supervisor | `{ "type": "sc-embed:definitions", "title": "Definición de indicadores", "items": [{ "term", "description", "note" }] }` | El usuario pulsa «Definición de indicadores»: el Supervisor abre el modal |

```js
// Dentro del iframe (BI)
const root = document.querySelector('#monitor');           // el contenedor de TODO el contenido
const report = () => parent.postMessage({ type: 'sc-embed:height', height: Math.ceil(root.getBoundingClientRect().height) }, '*');
new ResizeObserver(report).observe(root);
window.addEventListener('load', report);                    // ⚠️ ver nota
window.addEventListener('message', (e) => {
  if (e.source !== parent) return;
  if (e.data?.type === 'sc-embed:theme') document.documentElement.classList.toggle('sc-dark', e.data.mode === 'dark');
  if (e.data?.type === 'sc-embed:download') downloadExcel();
});
```

- **Medid el contenedor, no el `document`.** Si `html`/`body` ocupan el 100 % de alto, `scrollHeight` devuelve el alto
  del iframe y nunca crece.
- **Avisad también en `load`.** Chrome congela el render de un iframe sin área o en segundo plano, y entonces el
  `ResizeObserver` no salta (lo medimos).
- **Ningún modal dentro del iframe.** El iframe mide lo que su contenido (unos 2000 px): un modal se centraría en ese
  alto, fuera de la vista, y su fondo no taparía el menú del Supervisor. Pedidlo con `sc-embed:definitions` y lo abre
  el Supervisor, centrado en la pantalla y bloqueándola entera. Los desplegables (`p-select`) sí van dentro: se anclan
  a su campo.
- **El iframe no debe tener scroll propio**: `overflow: hidden` en vuestro contenedor raíz.
- En producción, cambiad el `'*'` por el origen del Supervisor y comprobad `e.origin`.
- Hasta que llega el primer `height`, el Supervisor enseña un esqueleto: cuanto antes lo mandéis, antes se ve.

## 3. Medidas y tipografía

Escala de 14 px: **7 · 14 · 28**. 7 dentro de una pieza (rótulo ↔ cifra), 14 entre piezas hermanas (tarjetas, campos),
28 entre bloques. Fuente **Inter**.

| Uso | Tamaño / interlineado / peso |
| --- | --- |
| Título de bloque | 14 / 20 / 600 |
| Cifra de indicador | 24 / 36 / 600, `font-variant-numeric: tabular-nums` |
| Texto, celdas | 14 / 20 / 400 |
| Rótulos, ejes, notas | 12 / 18 / 400 (600 para la variación) |

Tarjetas y bloques: borde 1 px, radio 8 px, padding 14 px, sin sombra. Celdas del mapa de calor: radio 4 px, alto
28 px, separación 3,5 px.

## 4. Color (tokens)

| Token | Claro | Oscuro | Para qué |
| --- | --- | --- | --- |
| `--sc-bg-canvas` | `#ffffff` | `#09090b` | Fondo de página |
| `--sc-bg-surface` | `#ffffff` | `#18181b` | Tarjetas, bloques, tooltip |
| `--sc-bg-subtle` | `#edf0f5` | `#7db3ff` al 16 % | Mapa de calor vacío |
| `--sc-border-default` | `#dadfe6` | `#3f3f46` | Bordes, rejilla de gráficas |
| `--sc-text-primary` | `#181d26` | `#ffffff` | Texto y cifras |
| `--sc-text-secondary` | `#4f5663` | `#a1a1aa` | Rótulos, ejes, leyendas |
| `--sc-bg-accent` | `#1464fe` | `#1464fe` | Serie 1 (intención), mapa de calor |
| `--sc-bg-violet` | `#8b5cf6` | `#8b5cf6` | Serie 2 (agente) |
| `--sc-border-danger` | `#dc2626` | `#dc2626` | Línea de referencia 95 % |
| `--sc-text-success` | `#15803d` | `#16a34a` | Variación buena |
| `--sc-text-danger` | `#dc2626` | `#f87171` | Variación mala, indicador bajo la norma |

Si cargáis nuestra hoja de tokens no tenéis que copiar ningún valor: usad la variable y el tema oscuro se resuelve solo
con la clase `sc-dark` en `<html>`. Ningún color sin significado: el verde o el rojo dicen «mejor» o «peor», nunca decoran.

Mapa de calor: `color-mix(in srgb, var(--sc-bg-accent) <0–100>%, var(--sc-bg-subtle))`, proporcional a la celda con
más llamadas.

## 5. Piezas (PrimeNG)

| Bloque | Pieza |
| --- | --- |
| Servicio, tipo de cliente, idioma, ejercicio | `p-select` con rótulo encima, 4 columnas |
| Agrupar por (hora, día semana, día mes, mes, año) | `p-selectbutton` fuera de la caja de filtros, justo debajo (28 px por encima, 14 hasta los indicadores); afecta a gráficas y tabla |
| Definición de indicadores | Botón de texto con icono `info`, a la derecha de los filtros → mensaje `sc-embed:definitions` (el modal, de 44rem, lo pinta el Supervisor) |
| 6 indicadores | Tarjeta: rótulo · cifra + sparkline (`p-chart` line, 70×28, sin ejes, por la agrupación elegida) · variación interanual con icono `trending_up/down/flat` + base |
| Actividad del servicio | `p-panel` con 3 filas: icono, rótulo, cifra y `p-progressbar` sin valor |
| Cumplimiento | `p-chart` bar (2 series) + line discontinua en 95 %, eje Y 80–100 % |
| Tiempos medios | `p-chart` line (2 series, `tension: 0.35`, sin puntos), eje Y en mm:ss |
| Mapa de carga | Rejilla CSS 7 días × 12 franjas de 2 h; cada celda enfocable con su cifra como `aria-label` |
| Detalle | `p-table` compacta, números a la derecha, scroll horizontal por debajo de 52rem |

Gráficas: leyenda abajo a la izquierda con punto de 7 px; tooltip en `--sc-bg-surface` con borde; sin rejilla
vertical; como mucho 5 marcas en Y. Iconos: Material Symbols Rounded, nunca emojis.

## 6. Responsive

Se decide por el **ancho del iframe** (container queries), no por la ventana: el sidebar del Supervisor se come el sitio.

| Ancho del iframe | Cambio |
| --- | --- |
| > 1200 px | Indicadores (3×2) y Actividad lado a lado; dos gráficas lado a lado |
| ≤ 1200 px | Actividad baja debajo de los indicadores |
| ≤ 992 px | Filtros e indicadores a 2 columnas; gráficas una debajo de otra |
| ≤ 576 px | Todo a 1 columna; el eje del mapa enseña una franja de cada dos; gráficas a 240 px de alto |

Probado a 1440, 1280, 768 y 375 de ventana (a 375 el iframe mide 239 px y no hay desbordamiento horizontal).

## 7. Indicadores

| Indicador | Fórmula | Formato | Bueno si |
| --- | --- | --- | --- |
| Intención en menos de 3 min | intenciones < 3 min / llamadas recibidas | `91,9 %` | sube |
| Atendidas por agente en menos de 3 min | descuelgues < 3 min / solicitudes de agente | `92,7 %`, en rojo la base si < 95 % | sube |
| Llamadas con consentimiento de grabación | suma de consentimientos | `319.024` | sube |
| Tiempo medio hasta presentar intención | s hasta la intención / intenciones | `00:50` | baja |
| Tiempo medio hasta el descuelgue del agente | s hasta el descuelgue / atendidas | `01:19` | baja |
| Porcentaje que consiente la grabación | consentimientos / solicitudes de consentimiento | `78,1 %` | sube |

Variación: contra el mismo período del año anterior (en el año en curso, YTD contra YTD). Porcentajes en `pp`,
tiempos en `s`. Formato español: coma decimal, punto de millar, espacio antes de `%`.

## 8. Descarga

«Descargar informe» = un `.xlsx` con la tabla de detalle tal como se ve (filtros y agrupación puestos), cabecera en
negrita, nombre `ley-sac_<año>_<agrupación>_<AAAA-MM-DD>.xlsx`. Sin aviso: la descarga es el resultado.
