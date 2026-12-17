---
name: actualizar-entrega
description: Lleva un cambio de una pantalla ya entregada a desarrollo a sus tres piezas a la vez (la congelada, la especificación en PDF y la página de COA), sin notificar a nadie. Úsala cuando haya que actualizar una entrega, su COA, su especificación o su congelada.
---

# /actualizar-entrega

Una entrega son tres piezas que se completan: la página de solución en COA (qué hace la pantalla), la especificación
en PDF adjunta a ella (con qué componentes y medidas se construye) y la congelada de `docs/PROTOTIPOS.md` (la pantalla
funcionando). Si hay página de validaciones en COA (cómo se comprueba), es la cuarta. Tu trabajo es que un cambio llegue a las tres y que no se escape nada. Si solo llega a una, desarrollo
tiene dos versiones de la misma pantalla y no sabe a cuál hacer caso.

## Antes de empezar

- **Una sola sesión de principio a fin.** Si otra sesión está tocando la COA, la especificación o la congelada de ese
  ticket, para y dilo: dos a la vez se pisan.
- Ten a mano el ticket, la rama `proto/<ticket>`, la página de COA y el documento de la especificación.
- Apunta qué cambia, en una lista corta. Es lo que vas a llevar a las tres piezas.

## 1. El cambio, en `main`

Fundido y con `npm run ci:verdict` en verde. Lo que no está en `main` no se entrega.

## 2. La congelada avanza

La rama `proto/<ticket>` avanza al commit de `main` que trae el cambio: la congelada anterior es su antepasado, así que
no se reescribe nada. La etiqueta `proto/<TICKET>` se queda donde está: el enlace lo sirve la rama. Comprueba que la URL
congelada enseña el cambio antes de seguir.

## 3. La especificación y su PDF

- Cambia solo lo que cambió. La especificación dice componentes, medidas y el mapa de componentes, con los nombres del
  código (`sc-inputtext`, `p-popover`). Lo que hace la pantalla está en la COA: no se copia, se remite.
- Una tabla «nombre en el prototipo / nombre en el Design System de desarrollo»: su catálogo no tiene todas nuestras
  piezas, y alguna se llama distinto. Para las que no tiene, cómo montarla con PrimeNG.
- Si el cambio se ve, rehaz desde la congelada sus capturas y sus mapas.
- El PDF que se adjunta lleva las fuentes del DS (Inter) incrustadas, ningún título solo al pie de una página, y
  ninguna firma ni enlace interno.
- Lee el PDF entero antes de subirlo, como lo leería desarrollo.

## 4. La COA

Es lo que más cuidado pide. Por orden, y sin saltarse ninguno:

1. **La lista primero.** Escribe qué se quita y qué se pone, bloque a bloque, con el texto exacto. Enséñasela a
   producto y espera su sí escrito. Sin ese sí, la COA no se toca.
2. **En el editor de Confluence**, no por la API: este Confluence da todas las versiones como cambios no menores y
   después no se puede comprobar si se avisó a alguien. Con la misma cuenta, el borrador es uno solo para todas las
   pestañas: antes de editar, compara el editor con lo publicado, y antes de pulsar, mira otra vez el número de versión.
   Una pestaña de editor olvidada cuenta como otra sesión: ciérralas al acabar.
3. **«Notificar a los seguidores», desmarcada.** Viene marcada. Desmárcala, lee `#notifyWatchers` justo antes de pulsar
   (si no está o está marcada, no se publica), haz una captura de la barra de abajo con la casilla desmarcada a la vista
   y enséñala antes de pulsar «Actualizar».
4. **El PDF nuevo, como otra versión del mismo adjunto.** En el editor, «Insertar archivos» lo sube al momento; luego
   «Cancelar», para no insertar nada en la página. El enlace de la página sigue valiendo.
5. **La versión, con una etiqueta genérica** («Refinamientos», «Más detalles»), en el comentario al publicar y en la
   tabla «Control de versiones» de la página. Nunca qué cambió.
6. **Después**, abre la página publicada: los enlaces llevan al adjunto nuevo y todas las imágenes cargan.

Cómo se escribe una COA, para que el cambio no la ensucie:

- Desarrollo la lee como la única versión: nada de «qué cambia respecto a…» ni de versiones anteriores.
- Lo mínimo de enlaces: la congelada y el PDF.
- Nada repetido, ni frases que no dicen qué hacer, ni por qués: solo qué hace la pantalla.
- Sin jerga ni nombres del código: esos van en la especificación.
- Ni IA ni agentes, ni enlaces a herramientas internas.
- Una página nueva no tiene la casilla de no notificar: publicarla avisa a todo el espacio. Se queda en borrador hasta
  que producto diga.

## 5. Que no se escape nada

Antes de dar la entrega por buena, cruza la congelada con la COA:

- Cada texto que enseña la pantalla (sus claves en `projects/supervisor/src/assets/i18n/es.json`) está en la COA, o
  hay un motivo para que no esté. Un tooltip olvidado es el fallo típico.
- Cada gesto que atiende el código (clic, clic derecho, teclas, arrastrar) está en la COA.
- Cada captura de la COA se ve igual que la congelada con los mismos datos.
- Si hay validaciones, cada comportamiento que cambió tiene su caso al día. Siguen en borrador hasta que producto diga:
  una página nueva no tiene la casilla de no notificar.

## 6. La fila

Al final, en `docs/PROTOTIPOS.md`, la fila del ticket suma: «Actualizada el <fecha> (antes `<sha>`, ahora `<sha>`,
#<PR>): <qué cambia>. COA y especificación al día.» Entra en el siguiente PR.

## Qué no se hace

- Tocar la COA sin el sí escrito a la lista.
- Dejar marcada «Notificar a los seguidores».
- Cambiar una pieza y dejar las otras para luego.
- Dos sesiones con la misma entrega.
