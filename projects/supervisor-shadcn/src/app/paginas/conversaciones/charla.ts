import type { Conversacion, Senal } from '@app/core/mundo';

export interface Linea {
  readonly cliente: boolean;
  readonly texto: string;
  readonly t: number;
}
/** Las líneas de una conversación, repartidas por su duración según lo que se tarda en decirlas. */
export function lineasDe(c: Conversacion): readonly Linea[] {
  const abre = c.saliente || c.canal !== 'phone' ? [] : ([['a', `${Number(c.segundo) < 14 * 3600 ? 'Buenos días' : 'Buenas tardes'}, ¿en qué puedo ayudarle?`]] as const);
  const cierra = c.animo === 'mal' ? ([['c', 'Pues espero no tener que volver a llamar.']] as const) : c.animo === 'bien' ? ([['c', 'Muchísimas gracias, muy amable.']] as const) : ([] as const);
  const todas = [...abre, ...c.motivo.dialogo, ...cierra];
  const total = todas.reduce((a, [, t]) => a + t.length + 40, 0);
  let van = 0;
  return todas.map(([v, texto]) => {
    const t = Math.round((van / total) * c.duracion);
    van += texto.length + 40;
    return { cliente: v === 'c', texto, t };
  });
}

/** Cuánto habla cada uno, de cada cien segundos. */
export function repartoDe(lineas: readonly Linea[], duracion: number): { cliente: number; agente: number } {
  const suyo = lineas.reduce((a, l, i) => a + (l.cliente ? (lineas[i + 1]?.t ?? duracion) - l.t : 0), 0);
  const cliente = Math.round((100 * suyo) / Math.max(1, duracion));
  return { cliente, agente: 100 - cliente };
}

const SE_NOTA: Partial<Readonly<Record<Senal, RegExp>>> = {
  enfado: /tercera vez|ya se lo conté|a ver si|nadie|cobrado .* de más|fatal|no me lo han dicho|ausente|ya me lo han dicho|barbaridad|tres averías|tres semanas|consumo|mes entero|estamos a miércoles|eso espero|otro tamaño|volver a llamar/i,
  baja: /de baja|contratado con otros|competencia/i,
};
/** En qué segundo se oye lo que dice la señal. Las que no salen de lo hablado (esperó, repite) no tienen momento. */
export function momentoDeSenal(s: Senal, lineas: readonly Linea[]): number | null {
  const se = SE_NOTA[s];
  if (!se) return null;
  const suyas = lineas.filter((l) => l.cliente);
  return (suyas.find((l) => se.test(l.texto)) ?? (s === 'enfado' ? suyas.at(-1) : undefined))?.t ?? null;
}
