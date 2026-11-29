# Versiones del prototipo: vivas y fotos

> **Esto es lo que se enlaza desde Jira y Confluence. La URL de producción, no.**
>
> Los seis sitios sirven `main`, así que su URL enseña siempre lo último, de todo. Un enlace a esa
> URL dentro de un ticket no dice de qué ticket es ni de qué fecha, y envejece solo.
>
> Cada fila de abajo es el enlace de un ticket, y es de una de dos clases:
>
> - **Viva.** El ticket se sigue revisando. Su enlace no cambia y enseña lo último fundido en
>   `main`, sin que nadie lo ponga al día (DD-263).
> - **Foto.** El ticket está entregado. Una etiqueta git que apunta a un commit exacto, y una URL
>   que sirve ese build y solo ese, para siempre (DD-56).

## Vivas: siguen a `main` solas

Tras cada fusión a `main` con el CI en verde, [`proto-seguir.yml`](../.github/workflows/proto-seguir.yml)
avanza a ese commit la rama `proto/<ticket>` de cada fila de esta tabla. Cloudflare publica su
preview como con cualquier push, y unos minutos después el enlace enseña lo recién fundido. Nadie
abre un PR ni mueve nada a mano.

Para saber qué commit está sirviendo un enlace, su `build.json`: por ejemplo
`https://proto-sismac-4058.sc-supervisor.pages.dev/build.json`.

Lo que el robot no hace nunca, y lo prueba `scripts/__tests__/proto-seguir.test.mjs` con el fallo
puesto:

- **No toca una foto.** Solo las filas de esta tabla.
- **No toca una etiqueta.** La etiqueta de una viva se queda en su última foto (la fecha de la
  segunda columna) y solo la mueve una persona, al entregar.
- **No fuerza.** Si una rama tiene commits que no están en `main`, se planta, lo dice y sale en
  rojo. En una rama `proto/*` no se commitea.
- **No sirve nada que no esté en `main`** ni que no haya pasado su CI.

Si hace falta sin esperar a otra fusión: en GitHub, *Actions* → `proto-seguir` → *Run workflow*.
Lleva las vivas al último commit de `main` con el CI en verde.

| Ticket | Última foto | App | Etiqueta | URL viva | Qué cubre |
| --- | --- | --- | --- | --- | --- |
<!-- proto:vivas · la rama de estas filas avanza sola a main (DD-263). Sacar una fila de aquí la deja quieta. -->
| SISMAC-4058 | 2026-11-23 | supervisor | `proto/SISMAC-4058` | [proto-sismac-4058.sc-supervisor.pages.dev](https://proto-sismac-4058.sc-supervisor.pages.dev) | Grupos: alta y edición (DD-206). El mismo build trae agentes, tablas y Repositorios. |
| SISMAC-4062 | 2026-11-23 | supervisor | `proto/SISMAC-4062` | [proto-sismac-4062.sc-supervisor.pages.dev](https://proto-sismac-4062.sc-supervisor.pages.dev) | Agentes: alta y edición (DD-209). El mismo build trae grupos, tablas y Repositorios. |
| SISMAC-4064 | 2026-11-23 | supervisor | `proto/SISMAC-4064` | [proto-sismac-4064.sc-supervisor.pages.dev](https://proto-sismac-4064.sc-supervisor.pages.dev) | Repositorios y las tablas comunes (DD-210). El mismo build trae grupos y agentes. |

Hasta el 2026-11-23 estas tres se pusieron al día a mano, y cada fila llevaba la cuenta de sus
puestas al día (20, 21 y 18). Esa cuenta está en el historial de este fichero.

## Fotos: versiones congeladas

Con el trabajo ya mergeado en `main`, un comando:

```
npm run proto
```

Pregunta tres cosas (qué ticket, qué sitio, qué cubre), enseña lo que va a hacer y pide un sí.
No hay flags que aprenderse: esto se usa una vez cada entrega.

Lo que hace con ese sí: la etiqueta `proto/SISMAC-3780`, la rama `proto/sismac-3780` desde ella,
la fila de abajo, y —si dices que sí a la segunda pregunta— publica las dos referencias. Un par
de minutos después responde `https://proto-sismac-3780.sc-supervisor.pages.dev`, y **ésa** es la
que se pega en Jira y en Confluence.

Publicar es inmediato: el hook de pre-push reconoce que un push de `proto/*` sube punteros a un
commit que ya está en `main` (o sea, que ya pasó su preflight y su CI) y no repite la cadena. Lo
comprueba, no se fía: si el commit no está en `main`, corre el gate entero como con cualquier otro
push.

La tabla queda como cambio sin guardar: entra en el siguiente PR.

**La rama de una foto no se toca nunca más.** No se rebasa, no se actualiza y no se mergea: por eso
no da conflictos ni hay que mantenerla. Si algún día estorba, se borra y la etiqueta sigue ahí,
que es el registro que de verdad importa. **Y una foto no se pone al día:** si el ticket vuelve a
revisarse, su fila pasa a la tabla de vivas.

| Ticket | Fecha | App | Etiqueta | URL congelada | Qué cubre |
| --- | --- | --- | --- | --- | --- |
<!-- proto:freeze inserta aquí, más reciente primero -->

`npm run proto:check` corre en `verify` y no deja que estas tablas mientan: cada fila necesita su
etiqueta, y cada etiqueta `proto/*` su fila. Dice además cuáles son vivas y cuáles fotos.

## De viva a foto, y de foto a viva

Convertir una en la otra es mover su fila de tabla, en un PR. El robot lee la tabla del commit de
`main` al que avanza, así que el cambio vale desde esa misma fusión.

- **De viva a foto, al entregar el ticket.** La fila baja a la tabla de fotos, con la fecha de la
  entrega. Desde ahí su rama se queda donde está. Falta mover la etiqueta a ese commit, y eso lo
  hace una persona desde su máquina:

  ```
  git fetch origin
  git tag -f proto/SISMAC-4058 origin/proto/sismac-4058
  git push --force origin refs/tags/proto/SISMAC-4058
  ```

- **De foto a viva, si el ticket se reabre.** La fila sube a la tabla de vivas. Desde la siguiente
  fusión su rama sigue a `main`. Vale porque una foto se congela desde `main`: su commit es
  antepasado de lo que venga y avanzar no reescribe nada.

## Qué NO se hace

- **Apuntar el proyecto de Cloudflare a una rama de feature.** El sitio se queda huérfano en
  cuanto esa rama se borra al mergear. Pasó con `feat/cuscare` y otra vez con `agent-mini`. La
  *production branch* de los seis proyectos se queda en `main`.
- **Poner al día una versión a mano.** Una viva avanza sola y una foto no avanza. El término medio
  costó 20 PR en cinco semanas, y entre uno y el siguiente el enlace enseñaba algo ya superado.
- **Commitear en una rama `proto/*`.** Solo lleva commits de `main`. Con uno propio el robot deja
  de avanzarla, porque no reescribe.
- **Borrar la etiqueta al cerrar el ticket.** La etiqueta pesa nada y es lo único que sobrevive a
  cualquier limpieza de ramas.
