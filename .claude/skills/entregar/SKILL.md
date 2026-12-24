---
name: entregar
description: Prepara la entrega de una pantalla a desarrollo sacada del prototipo, sin maqueta de Figma — capturas de aceptación por estado, piezas en PrimeNG con sus propiedades, textos exactos, medidas en las variables de su tema y reglas comprobadas, en una página y una hoja para su agente. Úsala cuando pidan entregar, pasar a desarrollo, preparar el handoff o la documentación para desarrollo de una pantalla.
---

# /entregar

Tu trabajo es que desarrollo reciba de una pantalla todo lo que antes le daba la maqueta de Figma, pero leído del
prototipo funcionando, así que no puede ir por detrás del código. Desarrollo monta con **su librería: PrimeNG con el tema
que exporta el plugin de Figma** (el Theme Designer, `tema-plugin.zip` de la rama `tema-zip`: DD-88 les da a elegir
entre los dos zips y usan este, confirmado por producto el 2026-12-01), no con
`@smartcontact-hub/components` ni con nuestro `smartcontact-tema`. Ese tema solo trae variables `--p-*`: ni `--sc-*`, ni
`.sc-text-*`, ni escala de espaciado, ni el CSS global de nuestro preset. Por eso la hoja dice cada medida con la `--p-*`
que vale exactamente lo mismo en su tema o, si no hay, con su valor.

## Lo que ya existe (no lo reconstruyas)

- **El generador** · `scripts/entrega.mjs` (`npm run entrega -- <pantalla>`): abre cada estado con el reloj fijo, hace la
  captura de aceptación a 1440×900 y lee de la pantalla viva, con las herramientas de depuración de Angular, cada
  PrimeNG con sus propiedades, los textos (también tooltips y nombres para el lector), los iconos y las reglas CSS de las
  zonas propias con sus `var()` resueltas y dichas en el tema de desarrollo (lo lee de la rama `tema-zip`, u otro con
  `SC_TEMA_DESARROLLO`). Falla si un paso ya no llega, si una regla no se cumple o si una pieza del DS no tiene equivalencia.
- **La página y la hoja** · `scripts/entrega-pagina.mjs`: `index.html` (para personas, con inspector sobre la captura) y
  `ENTREGA.md` (para el agente de desarrollo). Repintar sin capturar: `node scripts/entrega-pagina.mjs .cache/entrega/<pantalla>`.
- **Las equivalencias** · `entregas/equivalencias.mjs`: solo lo que el contrato generado no dice (los modales que
  desarrollo tiene con el mismo nombre, las piezas sin PrimeNG dentro).
- **Un manifiesto de ejemplo** · `entregas/horarios.mjs` (el editor de Horarios: estados con globos, zonas propias del
  mapa y reglas que se ponen en rojo con el fallo puesto).

## Pasos

1. **Sirve el prototipo en desarrollo** (`npx ng serve supervisor --port 4405`, desde el árbol de la rama que se entrega).
   Hace falta `ng serve`: un build de producción no trae las herramientas de depuración de Angular. Si sirve otro
   worktree, `SC_PROTOTIPO_REPO=<ese árbol>` para que la entrega firme su versión.
2. **Escribe el manifiesto** `entregas/<pantalla>.mjs`, copiando la forma del de Horarios:
   - `estados`: cada uno con su ruta y sus `pasos`, cada paso dos veces, `di` (lo que lee desarrollo) y `haz` (lo que
     ejecuta la máquina). Cubre lo que se ve distinto: sin tocar, con cambios, cada modal, vacío, el error que bloquea.
   - `zonas`: lo que no hace ninguna pieza de PrimeNG (cajas propias, barras, marcas), por su selector.
   - `reglas`: lo que no puede cambiar, cada una con su `comprobar` (Playwright `expect`). Pruébala en rojo una vez:
     córrela en un estado donde no se cumple (o con el fallo puesto en la página) y mira que falla por lo que dice. Una
     sonda que pasa en los dos casos no mide nada: la de «globo pegado» pasaba con la barra de otro día hasta que se le
     pidió que el globo no tapara lo pulsado.
   - `datosDelEjemplo`: nombres de la semilla y patrones que en los textos son datos (salen entre ‹ ›).
   - `ahora`, `fueraDeAlcance`, `queEs`.
3. **Genera**: `SC_CHROMIUM=… npm run entrega -- <pantalla>` (en la nube, `SC_CHROMIUM=/opt/pw-browsers/chromium`).
4. **Lee la lista de limpieza** antes de nada: `.cache/entrega/limpieza-<pantalla>.md` (no va en el zip). El generador
   barre TODAS las reglas de la pantalla, no solo las zonas, y saca cada color o medida escrita a mano (que no sale del
   Kit, así que a desarrollo le llega como valor suelto), con la `--sc-*` que la sustituye: si vale lo mismo, el cambio es
   mecánico; si solo se parece, se decide; si no hay nada, variable nueva en el Kit o se queda a sabiendas. Lo normal es
   limpiarla en el prototipo y volver a generar.
5. **Congela el prototipo** con el trabajo ya en `main` (`npm run proto`, docs/PROTOTIPOS.md), pon su URL en `prototipo`
   con `congelada: true` y vuelve a generar: la entrega apunta a un build que no cambia.
6. **Entrega**: el zip `.cache/entrega/entrega-<pantalla>.zip` va adjunto al ticket, como ya va el tema, y el enlace del
   prototipo congelado en la tabla del COA. No hay más canal con desarrollo que esa tabla: nada de mensajes ni de
   acuerdos aparte.

## Reglas

- **Lo lee quien no ve este repo**: en `di`, `texto`, `como` y `queEs`, solo nombres de PrimeNG, del Kit o de su tema
  (`--p-*`). Nunca un componente, fichero, variable (`--sc-*`, `.sc-text-*`) o DD que solo existe aquí.
- **Datos de ejemplo realistas y neutros**: nada de «prueba», «test», agentes ni IA en lo que sale en las capturas.
- **La entrega no se escribe a mano**: si falta algo en la hoja, se arregla el generador o el manifiesto, no el `.md`.
- **No es la validación**: la validación de lo que monte desarrollo sigue en su propio flujo; estas capturas y reglas son
  la vara con la que se mide.
