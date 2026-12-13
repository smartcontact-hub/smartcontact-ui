# Ley SAC · requerimientos para BI

Monitor de cumplimiento de la Ley SAC (atención telefónica) que el Supervisor muestra en `Supervisión › Estadísticas ›
Ley SAC`. BI construye y sirve el monitor y el Supervisor lo carga en un **iframe**. Para construirlo basta con este
documento: no hace falta usar nuestro código.

- **Verlo funcionando:** [sc-supervisor.pages.dev/ley-sac](https://sc-supervisor.pages.dev/ley-sac). El monitor suelto,
  sin el Supervisor alrededor, está en `/embed/ley-sac`.
- **Referencia de estilo:** [ui.smart-contact.com](https://ui.smart-contact.com/#/welcome).
- **Implementación de referencia** (Angular y PrimeNG, por si queréis copiarla):
  `projects/supervisor/src/app/features/ley-sac/`.

Notación: **R** son los requerimientos, **CA** los criterios de aceptación. «Debe» es obligatorio y «puede» es opcional.

---

## 1. Objetivo y alcance

**Objetivo.** Que un supervisor vea de un vistazo si el servicio telefónico cumple la Ley SAC y sepa dónde y cuándo
falla, filtrando por servicio, tipo de cliente, idioma y ejercicio.

| Dentro del alcance (BI) | Fuera del alcance (lo hace el Supervisor) |
| --- | --- |
| Filtros, indicadores, actividad, gráficas, mapa de carga y tabla de detalle | Título de la página, breadcrumb y botón «Descargar informe» |
| Generar el Excel cuando el Supervisor lo pida | Margen exterior de la página y scroll |
| Pintar en claro u oscuro, según el tema que reciba | Elegir el tema |
| Pedir que se abra el modal de definiciones | Pintar ese modal |

---

## 2. Integración en el Supervisor

**R-1. El contenido arranca pegado al borde del iframe**: sin título, sin botón de descarga y sin margen exterior. El
Supervisor ya deja el borde de 28 px.

**R-2. Sin scroll propio.** El iframe crece hasta el alto de su contenido, y quien hace scroll es la página del
Supervisor. Contenedor raíz con `overflow: hidden`.

**R-3. Ningún modal dentro del iframe.** El iframe mide lo que mide su contenido (unos 2000 px). Un modal dentro se
centraría en ese alto, fuera de la vista, y su fondo no taparía el menú del Supervisor. Los modales los pide el
monitor y los abre el Supervisor (R-7). Los desplegables sí van dentro, porque se anclan a su campo.

### Contrato `postMessage`

Cuatro mensajes en JSON plano. Es lo único que el monitor está obligado a respetar.

| # | Dirección | Mensaje | Cuándo |
| --- | --- | --- | --- |
| R-4 | BI → Supervisor | `{ "type": "sc-embed:height", "height": 2004 }` | Al cargar y cada vez que cambie el alto del contenido (en px enteros) |
| R-5 | Supervisor → BI | `{ "type": "sc-embed:theme", "mode": "light" \| "dark" }` | Al cargar el iframe y cada vez que el usuario cambie de tema |
| R-6 | Supervisor → BI | `{ "type": "sc-embed:download" }` | El usuario pulsa «Descargar informe» (ver §7) |
| R-7 | BI → Supervisor | `{ "type": "sc-embed:definitions", "title": "…", "items": [{ "term", "description", "note" }] }` | El usuario pulsa «Definición de indicadores» |

```js
// Dentro del iframe (BI)
const root = document.querySelector('#monitor');           // el contenedor de TODO el contenido
const report = () => parent.postMessage({ type: 'sc-embed:height', height: Math.ceil(root.getBoundingClientRect().height) }, '*');
new ResizeObserver(report).observe(root);
window.addEventListener('load', report);
window.addEventListener('message', (e) => {
  if (e.source !== parent) return;
  if (e.data?.type === 'sc-embed:theme') document.documentElement.classList.toggle('sc-dark', e.data.mode === 'dark');
  if (e.data?.type === 'sc-embed:download') downloadExcel();
});
```

Tres cosas que se rompen si no se hacen así (lo medimos):

- **Medid el contenedor, no el `document`.** Si `html` y `body` ocupan el 100 % del alto, `scrollHeight` devuelve el
  alto del iframe y nunca crece.
- **Avisad también en `load`.** Chrome deja de pintar un iframe sin área o en segundo plano, y entonces el
  `ResizeObserver` no salta.
- **En producción**, cambiad el `'*'` por el origen del Supervisor y comprobad `e.origin`.

**CA-1.** Con el monitor dentro del Supervisor solo hay una barra de scroll, la de la página, a cualquier ancho.
**CA-2.** El esqueleto de carga del Supervisor desaparece en cuanto llega el primer `height`.
**CA-3.** Si el usuario cambia de tema con el monitor abierto, este cambia sin recargar.
**CA-4.** El modal de definiciones sale centrado en la pantalla, sin hacer scroll, y su fondo tapa toda la pantalla,
sidebar incluido.

---

## 3. Contenido, de arriba abajo

### 3.1 Filtros

**R-8.** Una caja con cuatro desplegables en fila, cada uno con su rótulo encima. Recalculan todo el monitor.

| Filtro | Opciones | Por defecto |
| --- | --- | --- |
| Servicio | Todos los servicios, y uno por cada servicio | Todos los servicios |
| Tipo de cliente | Todos, Vulnerable, No vulnerable | Todos |
| Idioma | Todos los idiomas, Castellano, Catalán, Euskera, Gallego, Valenciano | Todos los idiomas |
| Ejercicio | Del año en curso hacia atrás; el actual se rotula «2026 (en curso)» | El año en curso |

**R-9.** A la derecha de los filtros va el botón de texto «Definición de indicadores», con icono `info`. Lanza R-7 con
los seis indicadores de §4: `term` = nombre, `description` = fórmula y `note` = base.

### 3.2 Agrupar por

**R-10.** Un selector segmentado, «Agrupar por», con las opciones **Hora · Día semana · Día mes · Mes · Año**. Va
fuera de la caja de filtros, justo debajo: 28 px por encima y 14 px hasta los indicadores. Por defecto, Hora.

**R-11.** «Agrupar por» cambia las gráficas, la línea pequeña de cada indicador y la tabla de detalle. **No cambia**
las cifras grandes de los indicadores ni el mapa de carga.

### 3.3 Indicadores

**R-12.** Seis tarjetas en una rejilla de 3 × 2. Cada una lleva:

- el nombre del indicador;
- la cifra del período filtrado;
- a su derecha, una línea pequeña con la evolución según «Agrupar por», sin ejes;
- debajo, la variación frente al mismo período del año anterior (con icono de flecha que sube, baja o queda plana) y
  la base del indicador.

**R-13. Color de la variación.** Verde si la variación es buena y rojo si es mala, según la columna «Bueno si» de §4.
Gris si la diferencia es menor de 0,05. El color nunca va solo: lo acompañan el icono y el signo.

**R-14. Umbral de la ley: 95 %.** «Intención en menos de 3 min» y «Atendidas por agente en menos de 3 min» son los
dos indicadores que dicen si se cumple la Ley SAC. Si cualquiera de los dos queda por debajo del 95 %:

- la **cifra** va en rojo (`--sc-text-danger`);
- el **borde de la tarjeta** va en rojo (`--sc-border-danger`);
- la base cede su sitio a lo que falta, en rojo, con icono `error` y el texto «−3,1 pp para el 95 %» (95 menos la
  cifra, con coma decimal);
- la **variación interanual pasa a gris** mientras dure el incumplimiento, para que no compita con el aviso.

El rojo nunca va solo: el icono y el texto lo dicen también a quien no distingue el color y al lector de pantalla. Con
el 95 % o más, todo vuelve a su aspecto normal: cifra y borde normales, la base y la variación con su color.

**CA-9.** Con un indicador por debajo del 95 % se ven a la vez la cifra roja, el borde rojo y «−X,X pp para el 95 %»,
y la variación en gris. Con el 95 % o más, nada de eso aparece.

### 3.4 Actividad del servicio

**R-15.** A la derecha de los indicadores va un bloque con tres filas: Llamadas recibidas, Intenciones presentadas y
Solicitudes de agente. Cada fila lleva icono, rótulo, cifra y una barra de progreso sin texto, proporcional a las
llamadas recibidas.

### 3.5 Gráficas

**R-16. Cumplimiento por {agrupación}.** Gráfica de barras con dos series, «Intención < 3 min» y «Agente < 3 min», y
una línea discontinua roja en el 95 % («Referencia 95 %»). Eje Y del 80 % al 100 %.

**R-17. Tiempos medios de respuesta.** Gráfica de líneas con dos series, «Presentación de intención» y «Descuelgue del
agente». Líneas suavizadas, sin puntos. Eje Y en mm:ss, desde 0.

**R-18.** En las dos gráficas:

- la leyenda va abajo a la izquierda, con un punto de 7 px;
- el tooltip agrupa todas las series de la misma posición;
- sin rejilla vertical;
- como mucho 5 marcas en el eje Y.

### 3.6 Mapa de carga horaria

**R-19.** Rejilla de 7 días (de lunes a domingo) por 12 franjas de 2 h (de 00 h a 22 h), con las llamadas del período
filtrado. La intensidad de cada celda es proporcional a la celda con más llamadas. Debajo, la leyenda «Menos ▭ Más».

**R-20.** Cada celda se puede enfocar con el teclado. Su tooltip y su nombre accesible dicen «Lun, 08h–10h: 12.345
llamadas».

### 3.7 Detalle por {agrupación}

**R-21.** Tabla compacta con una fila por período y las columnas: Período, Llamadas, Intención < 3 min, Agente < 3
min, T. intención, T. agente, Consienten y % consienten. Los números van alineados a la derecha. Por debajo de
52rem de ancho, la tabla hace scroll horizontal.

**CA-5.** Al cambiar cualquier filtro se actualizan los indicadores, la actividad, las gráficas, el mapa y la tabla.
**CA-6.** Al cambiar «Agrupar por» cambian las gráficas, las líneas pequeñas y la tabla, y no cambian las cifras
grandes ni el mapa.

---

## 4. Indicadores: definición

| Indicador | Fórmula | Base | Formato | Bueno si |
| --- | --- | --- | --- | --- |
| Intención en menos de 3 min | intenciones < 3 min / llamadas recibidas | Sobre llamadas recibidas | `91,9 %` | sube; umbral 95 % (R-14) |
| Atendidas por agente en menos de 3 min | descuelgues < 3 min / solicitudes de agente | Sobre solicitudes de agente | `92,7 %` | sube; umbral 95 % (R-14) |
| Llamadas con consentimiento de grabación | suma de consentimientos aceptados | Total de consentimientos | `319.024` | sube |
| Tiempo medio hasta presentar intención | segundos hasta la intención / intenciones | Desde el inicio de la llamada | `00:50` | baja |
| Tiempo medio hasta el descuelgue del agente | segundos hasta el descuelgue / llamadas atendidas | Desde la solicitud de agente | `01:19` | baja |
| Porcentaje que consiente la grabación | consentimientos / solicitudes de consentimiento | De llamadas con solicitud | `78,1 %` | sube |

**R-22. Variación.** Se compara con el mismo período del año anterior; en el año en curso, lo que va de año contra
el mismo tramo del anterior. Los porcentajes se expresan en `pp` y los tiempos en `s`.

**R-23. Formato.** En español: coma decimal, punto de millar y espacio antes de `%`. Los tiempos van en mm:ss. Sin
dato se muestra «—».

---

## 5. Estilo

Usad nuestros tokens (`--sc-*`) en lugar de valores sueltos. El tema oscuro sale solo con la clase `sc-dark` en
`<html>`.

**R-24. Espaciado: escala 7 · 14 · 28.** 7 px dentro de una pieza (rótulo con cifra), 14 px entre piezas hermanas
(tarjetas, campos) y 28 px entre bloques.

**R-25. Tipografía: Inter.**

| Uso | Tamaño / interlineado / peso |
| --- | --- |
| Título de bloque | 14 / 20 / 600 |
| Cifra de indicador | 24 / 36 / 600, con `font-variant-numeric: tabular-nums` |
| Texto y celdas | 14 / 20 / 400 |
| Rótulos, ejes y notas | 12 / 18 / 400 (600 en la variación) |

**R-26. Superficies.** El fondo de página es blanco, sin gris entre bloques. Tarjetas y bloques llevan borde de 1 px,
radio de 8 px y padding de 14 px, sin sombra. Las celdas del mapa: radio de 4 px, 28 px de alto y 3,5 px de
separación.

**R-27. Color.** Ningún color decora: el verde y el rojo dicen «mejor» y «peor».

| Token | Claro | Oscuro | Uso |
| --- | --- | --- | --- |
| `--sc-bg-canvas` | `#ffffff` | `#09090b` | Fondo de página |
| `--sc-bg-surface` | `#ffffff` | `#18181b` | Tarjetas, bloques y tooltip |
| `--sc-bg-subtle` | `#edf0f5` | `#7db3ff` al 16 % | Celda vacía del mapa |
| `--sc-border-default` | `#dadfe6` | `#3f3f46` | Bordes y rejilla de las gráficas |
| `--sc-text-primary` | `#181d26` | `#ffffff` | Texto y cifras |
| `--sc-text-secondary` | `#4f5663` | `#a1a1aa` | Rótulos, ejes y leyendas |
| `--sc-bg-accent` | `#1464fe` | `#1464fe` | Serie 1 (intención), líneas pequeñas y mapa |
| `--sc-bg-violet` | `#8b5cf6` | `#8b5cf6` | Serie 2 (agente) |
| `--sc-border-danger` | `#dc2626` | `#dc2626` | Línea del 95 % y borde de una tarjeta por debajo del 95 % |
| `--sc-text-success` | `#15803d` | `#16a34a` | Variación buena |
| `--sc-text-danger` | `#dc2626` | `#f87171` | Variación mala; cifra y aviso de un indicador por debajo del 95 % |

Mapa de calor: `color-mix(in srgb, var(--sc-bg-accent) <0–100>%, var(--sc-bg-subtle))`.

**R-28. Piezas e iconos.** Componentes de PrimeNG: `p-select`, `p-selectbutton`, `p-chart` (Chart.js),
`p-progressbar` y `p-table`. Iconos de Material Symbols Rounded; nunca emojis.

---

## 6. Responsive

**R-29.** El diseño responde al **ancho del iframe** (container queries), no al de la ventana, porque el sidebar del
Supervisor ocupa parte del espacio.

| Ancho del iframe | Cambio |
| --- | --- |
| > 1200 px | Indicadores (3 × 2) y Actividad lado a lado; las dos gráficas lado a lado |
| ≤ 1200 px | Actividad pasa debajo de los indicadores |
| ≤ 992 px | Filtros e indicadores a 2 columnas; las gráficas, una debajo de otra |
| ≤ 576 px | Todo a 1 columna; el eje del mapa muestra una franja de cada dos; gráficas de 240 px de alto |

**CA-7.** Sin desbordamiento horizontal (salvo el de la tabla) a 1440, 1280, 768 y 375 px de ventana. A 375 el iframe
mide 239 px.

---

## 7. Descarga

**R-30.** Al recibir `sc-embed:download`, el monitor descarga un `.xlsx` con la tabla de detalle tal como se ve, con
los filtros y la agrupación aplicados y la cabecera en negrita. Nombre del fichero:
`ley-sac_<año>_<agrupación>_<AAAA-MM-DD>.xlsx`. No muestra aviso: la descarga es el resultado.

**CA-8.** Con «Mes» y 2025 elegidos, el fichero se llama `ley-sac_2025_month_<hoy>.xlsx` y tiene una fila por mes.

---

## 8. Carga y accesibilidad

**R-31.** Mandad el primer `height` en cuanto haya contenido, que es cuando el Supervisor quita su esqueleto. Mientras
cargan los datos, mostrad un esqueleto con la forma de lo que viene; nunca un spinner centrado.

**R-32.** Cada región lleva nombre accesible (Filtros, Indicadores y actividad, Gráficas, Mapa de carga) y cada
gráfica tiene su `aria-label`. Las variaciones dicen al lector de pantalla «frente al mismo período del año anterior».
El contraste del texto cumple AA en los dos temas.
