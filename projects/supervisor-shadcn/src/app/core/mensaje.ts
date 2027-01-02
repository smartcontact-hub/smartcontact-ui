/** El formato de los mensajes, el mismo que WhatsApp: *negrita*, _cursiva_, ~tachado~ y {variable}. Se guarda como texto. */
export type Marca = 'negrita' | 'cursiva' | 'tachado';
export interface Trozo {
  readonly t: string;
  readonly marcas: readonly Marca[];
}

const SIGNOS: readonly (readonly [Marca, string])[] = [['negrita', '*'], ['cursiva', '_'], ['tachado', '~']];
const MARCADO = /(?<![\p{L}\p{N}])([*_~])(?=\S)((?:(?!\1)[^\n])+)(?<=\S)\1(?![\p{L}\p{N}])/u;
export const VARIABLE = /\{[^{}\s]+\}/g;

/** Del texto guardado a trozos con su formato. */
export function trozos(texto: string, marcas: readonly Marca[] = []): readonly Trozo[] {
  const m = MARCADO.exec(texto);
  if (!m) return texto ? [{ t: texto, marcas }] : [];
  const marca = SIGNOS.find(([, s]) => s === m[1])![0];
  return [...trozos(texto.slice(0, m.index), marcas), ...trozos(m[2], [...marcas, marca]), ...trozos(texto.slice(m.index + m[0].length), marcas)];
}

/** Y de vuelta. Los espacios del borde salen fuera de la marca: con ellos dentro, WhatsApp enseñaría los asteriscos. */
export function aTexto(xs: readonly Trozo[], signos = SIGNOS): string {
  if (!signos.length) return xs.map((x) => x.t).join('');
  const [[marca, signo], ...resto] = signos;
  let salida = '';
  for (let i = 0; i < xs.length; ) {
    const con = xs[i].marcas.includes(marca);
    let j = i;
    while (j < xs.length && xs[j].marcas.includes(marca) === con) j++;
    const dentro = aTexto(xs.slice(i, j), resto);
    salida += con && dentro.trim() ? dentro.replace(/^(\s*)([\s\S]*?)(\s*)$/, `$1${signo}$2${signo}$3`) : dentro;
    i = j;
  }
  return salida;
}

/** Solo lo que se lee, sin signos de formato. */
export const sinMarcas = (texto: string) => trozos(texto).map((x) => x.t).join('');
