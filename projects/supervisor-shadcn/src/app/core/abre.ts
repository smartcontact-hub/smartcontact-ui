import { type CalendarioDeFestivos, diaDeLaSemana, estadoEn, horaDe, type Horario, resolverDia } from '@features/admin/repositories/state/horarios.core.mjs';

import { diaCorto, diaLargo, sumarDias } from './formato';

const horaCorta = (m: number) => horaDe(m).replace(/^0/, '');

/** Si un horario está abierto en ese minuto y cuándo cambia, dicho con palabras. */
export function comoEsta(h: Horario, hoy: string, minuto: number, festivos: readonly CalendarioDeFestivos[]): { abierto: boolean; texto: string; breve: string } {
  const { abierto, cambia } = estadoEn(h, hoy, minuto, festivos);
  if (!cambia) return { abierto, texto: abierto ? 'Siempre abierto' : 'Cerrado', breve: abierto ? 'Siempre abierto' : 'Cerrado' };
  const cuando = `${cambia.fecha === hoy ? '' : `el ${diaCorto(cambia.fecha)} `}a las ${horaCorta(cambia.minutos)}`;
  const dia = cambia.fecha === hoy ? '' : cambia.fecha === sumarDias(hoy, 1) ? 'mañana ' : `${diaCorto(cambia.fecha).split(' ')[0]} `;
  return { abierto, texto: abierto ? `Abierto ahora, cierra ${cuando}` : `Cerrado ahora, abre ${cuando}`, breve: `${abierto ? 'Cierra' : 'Abre'} ${dia}${dia ? '' : 'a las '}${horaCorta(cambia.minutos)}` };
}

export interface DiaDibujado {
  readonly iso: string;
  readonly n: number;
  /** 0 es lunes. */
  readonly dia: number;
  /** Lo abierto, en tanto por ciento del día. */
  readonly tramos: readonly { desde: number; alto: number; de: string; a: string }[];
  /** Un festivo o un día suelto: su nombre. */
  readonly motivo: string;
  readonly titulo: string;
  /** «vie 1 ene». */
  readonly corto: string;
  readonly mes: string;
  readonly horas: string;
}

/** Los días que vienen con lo que de verdad va a pasar: la semana, las temporadas, los festivos y los días sueltos. */
export function diasQueVienen(h: Horario, desde: string, cuantos: number, festivos: readonly CalendarioDeFestivos[]): readonly DiaDibujado[] {
  return Array.from({ length: cuantos }, (_, i) => {
    const iso = sumarDias(desde, i);
    const d = resolverDia(h, iso, festivos);
    const motivo = d.festivo?.name ?? d.especial?.name ?? '';
    const horas = d.tramos.length ? d.tramos.map(([a, b]) => `${horaCorta(a)} a ${horaCorta(b)}`).join(', ') : 'cerrado';
    return {
      iso, corto: diaCorto(iso), mes: diaCorto(iso).split(' ')[2], horas: horas.charAt(0).toUpperCase() + horas.slice(1), n: Number(iso.slice(8)), dia: diaDeLaSemana(iso), motivo, titulo: `${diaLargo(iso)}: ${motivo ? `${motivo}, ` : ''}${horas}`,
      tramos: d.tramos.map(([a, b]) => ({ desde: (a / 1440) * 100, alto: ((b - a) / 1440) * 100, de: horaCorta(a).replace(':00', ''), a: horaCorta(b).replace(':00', '') })),
    };
  });
}
