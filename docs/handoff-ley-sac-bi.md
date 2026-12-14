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
Los números no se reutilizan: un requerimiento que sale queda como «Retirado», con su motivo.

### Cambios del 2026-12-14 (revisión con posventa y BI)

1. **«Agrupar por» baja** a justo encima de las gráficas (§3.5). Arriba quedan los indicadores, la actividad y el mapa de
   carga, que no cambian con él. La línea pequeña de cada indicador va siempre por meses del ejercicio (R-11, R-12).
2. **Fuera la comparación con el ejercicio anterior** (R-13 y R-22 retirados): no hay datos con qué compararla. Se queda
   lo que falta para el 95 % (R-14).
3. **«Exportar» va en el panel de la tabla de detalle**, dentro del monitor (R-21, R-30). El Supervisor ya no tiene
   «Descargar informe» y el mensaje `sc-embed:download` desaparece (R-6 retirado).
4. **Las definiciones van en un tooltip junto a cada indicador** (R-9). Sin modal ni mensaje `sc-embed:definitions`
   (R-7 retirado): el contrato queda en dos mensajes.
5. **El salto de la actividad pasa a 1207 px** de iframe, lo que mide el más estrecho del Supervisor de producción (§6).

---

## 1. Objetivo y alcance

**Objetivo.** Que un supervisor vea de un vistazo si el servicio telefónico cumple la Ley SAC y sepa dónde y cuándo
falla, filtrando por servicio, tipo de cliente, idioma y ejercicio.

| Dentro del alcance (BI) | Fuera del alcance (lo hace el Supervisor) |
| --- | --- |
| Filtros, indicadores, actividad, mapa de carga, gráficas y tabla de detalle | Título de la página y breadcrumb |
| Exportar la tabla de detalle a Excel, desde su panel | Margen exterior de la página y scroll |
| Las definiciones de los indicadores, en su tooltip | Elegir el tema |
| Pintar en claro u oscuro, según el tema que reciba | |

---

## 2. Integración en el Supervisor

**R-1. El contenido arranca pegado al borde del iframe**: sin título y sin margen exterior. El Supervisor ya deja el
borde de 28 px.

**R-2. Sin scroll propio.** El iframe crece hasta el alto de su contenido, y quien hace scroll es la página del
Supervisor. Contenedor raíz con `overflow: hidden`.

**R-3. Ningún modal dentro del iframe.** El iframe mide lo que mide su contenido (unos 2000 px). Un modal dentro se
centraría en ese alto, fuera de la vista, y su fondo no taparía el menú del Supervisor. Lo que se abre va anclado a lo
que lo abre: los desplegables a su campo y las definiciones a su indicador (R-9).

### Contrato `postMessage`

Dos mensajes en JSON plano. Es lo único que el monitor está obligado a respetar.

| # | Dirección | Mensaje | Cuándo |
| --- | --- | --- | --- |
| R-4 | BI → Supervisor | `{ "type": "sc-embed:height", "height": 2004 }` | Al cargar y cada vez que cambie el alto del contenido (en px enteros) |
| R-5 | Supervisor → BI | `{ "type": "sc-embed:theme", "mode": "light" \| "dark" }` | Al cargar el iframe y cada vez que el usuario cambie de tema |

**R-6. Retirado (2026-12-14).** Era `sc-embed:download`: exportar va ahora dentro del monitor, junto a su tabla (R-30).

**R-7. Retirado (2026-12-14).** Era `sc-embed:definitions`, el modal de definiciones abierto por el Supervisor. Las
definiciones van en un tooltip junto a cada indicador (R-9), que no necesita al Supervisor. Más adelante podríamos
volver a pedir al Supervisor capas que se alineen con su cabecera; hoy no hace falta.

```js
// Dentro del iframe (BI)
const root = document.querySelector('#monitor');           // el contenedor de TODO el contenido
const report = () => parent.postMessage({ type: 'sc-embed:height', height: Math.ceil(root.getBoundingClientRect().height) }, '*');
new ResizeObserver(report).observe(root);
window.addEventListener('load', report);
window.addEventListener('message', (e) => {
  if (e.source !== parent) return;
  if (e.data?.type === 'sc-embed:theme') document.documentElement.classList.toggle('sc-dark', e.data.mode === 'dark');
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
**CA-4.** El tooltip de la definición de un indicador sale pegado a su icono, con el ratón y con el teclado, sin que la
página haga scroll.

---

## 3. Contenido, de arriba abajo

Dos zonas. Arriba, lo del ejercicio entero: filtros, indicadores, actividad y mapa de carga. Debajo de «Agrupar por»,
lo que se agrupa: las dos gráficas y la tabla de detalle. Así «Agrupar por» queda encima de lo que cambia y de nada
más.

### 3.1 Filtros

**R-8.** Una caja con cuatro desplegables en fila, cada uno con su rótulo encima. Recalculan todo el monitor. Las fechas
las manda solo «Ejercicio»: la agrupación (§3.5) no filtra, reparte.

| Filtro | Opciones | Por defecto |
| --- | --- | --- |
| Servicio | Todos los servicios, y uno por cada servicio | Todos los servicios |
| Tipo de cliente | Todos, Vulnerable, No vulnerable | Todos |
| Idioma | Todos los idiomas, Castellano, Catalán, Euskera, Gallego, Valenciano | Todos los idiomas |
| Ejercicio | Del año en curso hacia atrás; el actual se rotula «2026 (en curso)» | El año en curso |

### 3.2 Indicadores

**R-12.** Seis tarjetas en una rejilla de 3 × 2. Cada una lleva:

- el nombre del indicador, con un icono `info` detrás (R-9);
- la cifra del ejercicio filtrado;
- a su derecha, una línea pequeña con su evolución **por meses del ejercicio**, sin ejes (R-11);
- debajo, la base del indicador.

En una fila de tarjetas, los nombres, las cifras y las bases van alineados aunque un nombre parta en dos líneas
(`grid-template-rows: subgrid`, o filas de alto igual).

**R-9. Definiciones.** El icono `info` va unido a la última palabra del nombre (si el nombre parte, el icono no baja
solo). Al pasar el ratón o al enfocarlo con el teclado, un tooltip arriba dice la fórmula del indicador
(columna «Fórmula» de §4). Nombre accesible: «Cómo se calcula: » y la fórmula. Sin botón «Definición de indicadores» y
sin modal.

**R-13. Retirado (2026-12-14).** Era el color de la variación interanual: no hay datos del ejercicio anterior con qué
compararla (R-22).

**R-14. Umbral de la ley: 95 %.** «Intención en menos de 3 min» y «Atendidas por agente en menos de 3 min» son los
dos indicadores que dicen si se cumple la Ley SAC. Si cualquiera de los dos queda por debajo del 95 %:

- la **cifra** va en rojo (`--sc-text-danger`);
- el **borde de la tarjeta** va en rojo (`--sc-border-danger`);
- la base cede su sitio a lo que falta, en rojo, con icono `error` y el texto «−3,1 pp para el 95 %» (95 menos la
  cifra, con coma decimal).

El rojo nunca va solo: el icono y el texto lo dicen también a quien no distingue el color y al lector de pantalla. Con
el 95 % o más, todo vuelve a su aspecto normal: cifra y borde normales, y la base en su sitio.

**CA-9.** Con un indicador por debajo del 95 % se ven a la vez la cifra roja, el borde rojo y «−X,X pp para el 95 %».
Con el 95 % o más, nada de eso aparece.

### 3.3 Actividad del servicio

**R-15.** A la derecha de los indicadores va un bloque con tres filas: Llamadas recibidas, Intenciones presentadas y
Solicitudes de agente. Cada fila lleva icono, rótulo, cifra y una barra de progreso sin texto, proporcional a las
llamadas recibidas.

### 3.4 Mapa de carga horaria

**R-19.** Rejilla de 7 días (de lunes a domingo) por 12 franjas de 2 h (de 00 h a 22 h), con las llamadas del ejercicio
filtrado. La intensidad de cada celda es proporcional a la celda con más llamadas. Debajo, la leyenda «Menos ▭ Más».

**R-20.** Cada celda se puede enfocar con el teclado. Su tooltip y su nombre accesible dicen «Lun, 08h–10h: 12.345
llamadas».

### 3.5 Agrupar por

**R-10.** Un selector segmentado, «Agrupar por», con las opciones **Hora · Día semana · Día mes · Mes · Año**. Va
debajo del mapa de carga y justo encima de las gráficas: 28 px por encima (separa las dos zonas) y 14 px hasta las
gráficas. Por defecto, Hora.

**R-11.** «Agrupar por» cambia las dos gráficas y la tabla de detalle, y nada más: ni las cifras de los indicadores, ni
su línea pequeña (va siempre por meses), ni la actividad, ni el mapa de carga. En la línea pequeña de un recuento
(«Llamadas con consentimiento de grabación»), cada punto es la media diaria del mes: si no, el mes en curso, a medias,
y febrero parecerían caídas.

### 3.6 Gráficas

**R-16. Cumplimiento por {agrupación}.** Gráfica de barras con dos series, «Intención < 3 min» y «Agente < 3 min», y
una línea discontinua roja en el 95 % («Referencia 95 %»). Eje Y del 80 % al 100 %.

**R-17. Tiempos medios de respuesta.** Gráfica de líneas con dos series, «Presentación de intención» y «Descuelgue del
agente». Líneas suavizadas, sin puntos. Eje Y en mm:ss, desde 0.

**R-18.** En las dos gráficas:

- la leyenda va abajo a la izquierda, con un punto de 7 px;
- el tooltip agrupa todas las series de la misma posición;
- sin rejilla vertical;
- como mucho 5 marcas en el eje Y.

### 3.7 Detalle por {agrupación}

**R-21.** Tabla compacta con una fila por período y las columnas: Período, Llamadas, Intención < 3 min, Agente < 3
min, T. intención, T. agente, Consienten y % consienten. Los números van alineados a la derecha. Por debajo de
52rem de ancho, la tabla hace scroll horizontal. En la cabecera de su panel, a la derecha del título, el botón de
texto «Exportar» con icono `download` (R-30): junto a la tabla que descarga, para que no parezca que baja el monitor
entero.

**CA-5.** Al cambiar cualquier filtro se actualizan los indicadores, la actividad, el mapa, las gráficas y la tabla.
**CA-6.** Al cambiar «Agrupar por» cambian las gráficas y la tabla, y no cambian las cifras de los indicadores, sus
líneas pequeñas, la actividad ni el mapa.

---

## 4. Indicadores: definición

| Indicador | Fórmula (tooltip, R-9) | Base | Formato | Umbral |
| --- | --- | --- | --- | --- |
| Intención en menos de 3 min | Intenciones en < 3 min / llamadas recibidas | Sobre llamadas recibidas | `91,9 %` | 95 % (R-14) |
| Atendidas por agente en menos de 3 min | Descuelgues en < 3 min / solicitudes de agente | Sobre solicitudes de agente | `92,7 %` | 95 % (R-14) |
| Llamadas con consentimiento de grabación | Suma de consentimientos aceptados | Total de consentimientos | `319.024` | — |
| Tiempo medio hasta presentar intención | Segundos hasta la intención / intenciones | Desde el inicio de la llamada | `00:50` | — |
| Tiempo medio hasta el descuelgue del agente | Segundos hasta el descuelgue / llamadas atendidas | Desde la solicitud de agente | `01:19` | — |
| Porcentaje que consiente la grabación | Consentimientos / solicitudes de consentimiento | De llamadas con solicitud | `78,1 %` | — |

**R-22. Retirado (2026-12-14).** Era la variación frente al mismo período del año anterior: no hay datos del ejercicio
anterior con qué hacerla.

**Más adelante, cuando se pida (no ahora):** los dos tiempos medios frente a los 3 minutos de la ley, con un aviso como
el de R-14 («tanto por encima de los 3 min»).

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
| Rótulos, ejes y notas | 12 / 18 / 400 (600 en el aviso del 95 %) |

**R-26. Superficies.** El fondo de página es blanco, sin gris entre bloques. Tarjetas y bloques llevan borde de 1 px,
radio de 8 px y padding de 14 px, sin sombra. Las celdas del mapa: radio de 4 px, 28 px de alto y 3,5 px de
separación.

**R-27. Color.** Ningún color decora: el rojo dice que un indicador no llega al umbral de la ley.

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
| `--sc-text-danger` | `#dc2626` | `#f87171` | Cifra y aviso de un indicador por debajo del 95 % |

Mapa de calor: `color-mix(in srgb, var(--sc-bg-accent) <0–100>%, var(--sc-bg-subtle))`.

**R-28. Piezas e iconos.** Componentes de PrimeNG: `p-select`, `p-selectbutton`, `p-chart` (Chart.js),
`p-progressbar`, `p-table` y `pTooltip`. Iconos de Material Symbols Rounded; nunca emojis.

---

## 6. Responsive

**R-29.** El diseño responde al **ancho del iframe** (container queries), no al de la ventana, porque el sidebar del
Supervisor ocupa parte del espacio.

| Ancho del iframe | Cambio |
| --- | --- |
| > 1207 px | Indicadores (3 × 2) y Actividad lado a lado; las dos gráficas lado a lado |
| ≤ 1207 px | Actividad pasa debajo de los indicadores |
| ≤ 992 px | Filtros e indicadores a 2 columnas; las gráficas, una debajo de otra |
| ≤ 576 px | Todo a 1 columna; el eje del mapa muestra una franja de cada dos; gráficas de 240 px de alto |

1207 px es lo que mide el iframe más estrecho del Supervisor de producción, así que a esa resolución la actividad ya va
debajo. Cuando el iframe esté montado, BI puede ajustar a su criterio cómo crecen o bajan los contenedores en las
resoluciones que se usan de verdad, y lo repasamos juntos.

**CA-7.** Sin desbordamiento horizontal (salvo el de la tabla) a 1440, 1280, 768 y 375 px de ventana. A 375 el iframe
mide 239 px.

---

## 7. Descarga

**R-30.** Al pulsar «Exportar» en el panel del detalle (R-21), el monitor descarga un `.xlsx` con esa tabla tal como se
ve, con los filtros y la agrupación aplicados y la cabecera en negrita. Nombre del fichero:
`ley-sac_<año>_<agrupación>_<AAAA-MM-DD>.xlsx`. No muestra aviso: la descarga es el resultado, y un aviso dentro del
iframe saldría arriba del monitor, lejos del botón.

**CA-8.** Con «Mes» y 2025 elegidos, el fichero se llama `ley-sac_2025_month_<hoy>.xlsx` y tiene una fila por mes.

---

## 8. Carga y accesibilidad

**R-31.** Mandad el primer `height` en cuanto haya contenido, que es cuando el Supervisor quita su esqueleto. Mientras
cargan los datos, mostrad un esqueleto con la forma de lo que viene; nunca un spinner centrado.

**R-32.** Cada región lleva nombre accesible (Filtros, Indicadores y actividad, Gráficas, Mapa de carga) y cada
gráfica tiene su `aria-label`. El icono de cada definición se enfoca con el teclado y su tooltip sale también con el
foco (R-9). El contraste del texto cumple AA en los dos temas.
