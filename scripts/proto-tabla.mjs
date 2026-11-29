/*
 * LA TABLA DE `docs/PROTOTIPOS.md`, LEÍDA · una sola lectura para quien congela y para quien avanza.
 * ===================================================================================================
 *
 * La tabla tiene dos clases de fila (DD-263):
 *
 *   - FOTO. Etiqueta, rama que no se toca y URL que sirve ese build para siempre (DD-56). Es lo que
 *     deja `npm run proto`.
 *   - VIVA. La misma etiqueta y la misma URL, pero su rama avanza sola a `main` con cada fusión en
 *     verde (`proto-seguir.mjs`). Es para el ticket que producto sigue revisando: el enlace no
 *     cambia y enseña siempre lo último fundido.
 *
 * Qué fila es de cuál lo dice el SITIO donde está, no una celda: las vivas van debajo de la marca
 * `<!-- proto:vivas …`, y dejan de serlo en el siguiente título o en la marca donde inserta
 * `proto-freeze.mjs`. Así convertir una en la otra es mover la fila, y la tabla que se lee en
 * GitHub dice lo mismo que la que lee el robot.
 *
 * Vive aparte de `proto-freeze.mjs` porque ese fichero ES su línea de comandos: importarlo lo
 * ejecuta. Aquí no hay más que funciones.
 */

/** Empieza el tramo de filas vivas. Se compara por el arranque de la línea. */
export const MARCA_VIVAS = '<!-- proto:vivas';
/** Donde `proto-freeze.mjs` inserta cada foto nueva, la más reciente primero. */
export const MARCA_FOTOS = '<!-- proto:freeze inserta aquí, más reciente primero -->';

/**
 * Filas de la tabla, parseadas. Una fila es
 * `| TICKET | fecha | app | `proto/TICKET` | URL | qué cubre |`
 * y `viva` dice si su rama sigue a `main`.
 */
export function filas(md) {
  const out = [];
  let viva = false;
  for (const linea of md.split('\n')) {
    if (linea.startsWith(MARCA_VIVAS)) {
      viva = true;
      continue;
    }
    if (linea.startsWith(MARCA_FOTOS) || /^#{1,6} /.test(linea)) {
      viva = false;
      continue;
    }
    const m = /^\|\s*([A-Z][A-Z0-9]*-\d+)\s*\|/.exec(linea);
    if (!m) continue;
    const celdas = linea.split('|').slice(1, -1).map((c) => c.trim());
    out.push({
      ticket: celdas[0],
      fecha: celdas[1],
      app: celdas[2],
      etiqueta: (celdas[3] || '').replace(/`/g, ''),
      url: (celdas[4] || '').replace(/^\[.*\]\(|\)$/g, ''),
      que: celdas[5],
      viva,
      linea,
    });
  }
  return out;
}

/** El nombre de rama que Cloudflare convierte en subdominio: minúsculas y sin `/`. */
export const ramaDe = (ticket) => 'proto/' + ticket.toLowerCase();
