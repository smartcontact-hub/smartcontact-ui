import type { Conversacion } from '@app/core/mundo';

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
