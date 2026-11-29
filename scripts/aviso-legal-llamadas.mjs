/**
 * AVISO LEGAL · lo que sc-docs llama fuera de sí misma, contado en su aviso legal.
 *
 * El aviso legal (`projects/sc-docs/src/app/pages/aviso-legal/`) afirma qué sale del navegador de quien lee. Es texto
 * legal y lo sostenía una frase en un comentario: «quien añada una llamada, lo actualiza». No bastó: el 2026-11-04
 * entró «Pregunta a la IA», que envía la pregunta a un Worker, y la página siguió diciendo 25 días que nada salía del
 * navegador.
 *
 * Qué mira: cada dirección absoluta (`https://…`) escrita en el código de sc-docs. Su servidor tiene que ser de una
 * familia conocida, y son dos:
 *   · ENLACE: solo se abre si quien lee lo pulsa (el repositorio, un preview, Figma, primeng.dev). No es una llamada.
 *   · LLAMADA: la página habla con él por su cuenta. El aviso legal tiene que contarlo con las palabras de `dice`.
 * Un servidor que no es de ninguna pone rojo: hay que decidir cuál es, y si es una llamada, escribirla en el aviso.
 *
 * Lo que no ve: una dirección montada a trozos (`'https://' + host`) o leída de un fichero. Para eso sigue valiendo el
 * comentario de la página; esto caza el caso que ya pasó.
 *
 * PURO respecto al texto: las funciones reciben el contenido y no leen disco. Lo prueba
 * `scripts/__tests__/aviso-legal.test.mjs`, contra el código real y con el fallo puesto.
 */

/** Servidores que solo se abren al pulsar un enlace, o que no son un servidor (el espacio de nombres de SVG). */
export const ENLACES = [
  /^github\.com$/,
  /(^|\.)pages\.dev$/,
  /^www\.figma\.com$/,
  /^primeng\.dev$/,
  /^www\.w3\.org$/,
  // El asistente en local (`npm run dev` del Worker) y un dominio de muestra en un ejemplo de Textarea.
  /^localhost$/,
  /^chat\.smartcontact\.es$/,
];

/** Servidores con los que la página habla sola, y lo que el aviso legal tiene que decir de cada uno. */
export const LLAMADAS = [
  { servidor: /\.workers\.dev$/, que: '«Pregunta a la IA»', dice: ['Pregunta a la IA', 'Cloudflare', 'modelo de IA'] },
];

/** El código sin comentarios: una dirección citada en un comentario no es una llamada ni un enlace. */
export function sinComentarios(texto, fichero) {
  if (/\.html$/.test(fichero)) return texto.replace(/<!--[\s\S]*?-->/g, '');
  return texto.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
}

/** Los servidores de las direcciones absolutas de un fichero. */
export function servidoresDe(texto, fichero) {
  return [...new Set([...sinComentarios(texto, fichero).matchAll(/https?:\/\/([a-zA-Z0-9.-]+)/g)].map((m) => m[1].toLowerCase()))];
}

/**
 * @param {{ fichero: string, texto: string }[]} fuentes el código de sc-docs
 * @param {string} aviso la plantilla del aviso legal
 * @returns {string[]} lo que falla, una línea por fallo; vacío si todo cuadra
 */
export function revisar(fuentes, aviso) {
  const fallos = [];
  const llamadasVistas = new Set();
  for (const { fichero, texto } of fuentes) {
    for (const servidor of servidoresDe(texto, fichero)) {
      if (ENLACES.some((re) => re.test(servidor))) continue;
      const llamada = LLAMADAS.find((l) => l.servidor.test(servidor));
      if (llamada) {
        llamadasVistas.add(llamada);
        continue;
      }
      fallos.push(
        `${fichero}: «${servidor}» no está en ENLACES ni en LLAMADAS (scripts/aviso-legal-llamadas.mjs). ` +
          'Si la página lo llama por su cuenta, va a LLAMADAS y el aviso legal lo cuenta; si solo es un enlace, a ENLACES.',
      );
    }
  }
  for (const llamada of LLAMADAS) {
    const faltan = llamada.dice.filter((frase) => !aviso.includes(frase));
    if (llamadasVistas.has(llamada) && faltan.length) {
      fallos.push(`el aviso legal no cuenta ${llamada.que}: le falta decir ${faltan.map((f) => `«${f}»`).join(', ')}.`);
    }
    if (!llamadasVistas.has(llamada) && llamada.dice.every((frase) => aviso.includes(frase))) {
      fallos.push(`el aviso legal cuenta ${llamada.que}, pero el código ya no llama a ese servicio: quita su bloque y su fila de LLAMADAS.`);
    }
  }
  return fallos;
}
