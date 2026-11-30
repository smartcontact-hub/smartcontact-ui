# Frente · CusCare con el DS — hand-off

> **Volátil.** Lo reescribe la sesión que trabaja ESTE frente, y **solo este fichero**.
> **Sello:** 2026-10-13 · HEAD `86ac19bf` — primer tramo (listado de Tickets, inicio de sesión) listo para publicar.

`projects/cuscare-ds` es CusCare hecha con los componentes `sc-*` y los tokens `--sc-*`. Es independiente de
`projects/cuscare` (la réplica sin DS, que se conserva tal cual como referencia): otro proyecto de Cloudflare
(`sc-cuscare-ds`), otra url, y un cambio aquí no reconstruye la réplica ni al revés (`scripts/cf-sites.mjs`).

## ✅ 2026-11-29 · Medida contra el Supervisor y contra la réplica: qué la separa hoy

**Sello:** medido en `main` (`764b533d`). De la app no cambia nada: lo único que entra es que
`audit:primeng-coupling` la mira como al Supervisor.

**Lo que entra.** Un SCSS de esta app que se meta dentro de un componente del DS pone rojo (lista estricta, tope 0).
La lista se escribió el 2026-09-08 y esta app nació después, así que no figuraba ni como estricta ni como exenta.
Hoy tiene 0. Con un fallo plantado el gate sale con 1; con el gate anterior, el mismo fallo pasaba.

**Lo que se midió y queda por decidir.** Del 2 al 4 no se ha tocado nada: cambia lo que se ve, o es de producto.

1. ~~**El filtro «Request type» aplicaba la regla del 2026-10-02, que se sustituyó el 2026-10-06**~~ → **hecho**:
   sigue la regla vigente ([contrato](../cuscare-request-type-match.md)), la misma que `projects/cuscare`. Pedía
   que los dos orígenes pusieran el mismo tipo, enseñaba «Match» y, sin origen, filtraba por cualquiera; un ticket
   con IA Refund y Agente Withdrawal Right salía en la réplica y aquí no. Está en «Hecho», abajo.
2. **Color.** `tokens:guard` (regla 8) daría 13 avisos si mirase esta carpeta: 12 usos de `--sc-color-slate-*` como
   fondo o borde, que no cambian en oscuro, y una reserva en `tickets-page.component.scss:15`. Esa regla solo mira el
   Supervisor y los componentes del DS.
3. **Copias que ya se han separado.** `shared/list-page` salió del `list-page` del Supervisor, que desde el
   2026-10-13 lleva 19 commits que aquí no han entrado: el globo de columnas es ya `sc-column-toggle` (DD-257) y
   aquí sigue hecho en la página. `data/seed.ts` comparte 211 de sus 335 líneas de código con el de
   `projects/cuscare`. `_reset.scss`, `_layers.scss` y `fonts.css` siguen idénticos a los del Supervisor.
4. **Qué la vigila.** De los gates de pantalla: `audit:tooltips`, la regla de plantillas de `audit:screen-hygiene`,
   `tokens:guard` de la 1 a la 7 y, desde hoy, `audit:primeng-coupling`. `audit:interpunct` daría 1 (el `<title>`).
   `audit:text-styles`, `audit:page-anatomy`, `audit:screen-vocabulary` y `audit:css-literals` no la miran.

## Regla de trabajo

Los cambios van **solo dentro de `projects/cuscare-ds`**, con piezas de PrimeNG. No se toca el DS compartido
(`ui-smartcontact`) ni el Supervisor sin permiso. La lógica es la de producción; el aspecto, el del DS, con los
tamaños del Supervisor (14 px, 32,5 px de alto).

## Hecho

- Barra lateral propia (4 entradas, se abre al pasar el ratón), inicio de sesión con formas en movimiento y cuenta
  de demostración ficticia (`src/app/data/demo-credentials.ts`).
- Listado de Tickets: 19 columnas ordenables, filtros por columna (selección, múltiple, texto, fechas, ID y
  Productos con opción + texto, tipo de solicitud), gestor de columnas, selección, exportación a CSV.
- El filtro «Request type» sigue la regla vigente ([contrato](../cuscare-request-type-match.md), 2026-10-06), la
  misma que `projects/cuscare`: alguno de los tipos por cada origen encendido, sin «Match» en las opciones, y sin
  origen no se filtra (la lista espera desactivada). `scripts/__tests__/cuscare-request-type.test.mjs` pasa la
  tabla del contrato por las dos apps.
- Auditoría Figma ↔ producción para desarrollo (documento de Claude, enlazado desde el equipo).

## Pendiente

- Reembolso en espera de la lógica de producto; datos de ejemplo inventados.
- Sin comprobación real de credenciales ni doble factor; sin guarda de acceso ni «Log out».
- Panel de control, búsqueda y «Manage MO in error» son páginas vacías.
- `list-page` y la barra lateral son copias locales; subirlas al DS exige permiso (toca el Supervisor).
- ~~Crear en Cloudflare Pages el proyecto `sc-cuscare-ds`~~: hecho. El registro de despliegues la da por
  verificada en sc-cuscare-ds.pages.dev (2026-11-26, `764b533d`).
