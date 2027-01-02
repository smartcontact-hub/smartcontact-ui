/** Los festivos de España que no cambian de día, el Viernes Santo (que se calcula) y el día de cada comunidad. */
export interface Oficial {
  readonly name: string;
  /** «MM-DD», o días desde el Domingo de Pascua. */
  readonly cuando: string | number;
}
const NACIONALES: readonly Oficial[] = [
  { name: 'Año Nuevo', cuando: '01-01' },
  { name: 'Reyes', cuando: '01-06' },
  { name: 'Viernes Santo', cuando: -2 },
  { name: 'Día del Trabajo', cuando: '05-01' },
  { name: 'La Asunción', cuando: '08-15' },
  { name: 'Fiesta Nacional', cuando: '10-12' },
  { name: 'Todos los Santos', cuando: '11-01' },
  { name: 'Día de la Constitución', cuando: '12-06' },
  { name: 'La Inmaculada', cuando: '12-08' },
  { name: 'Navidad', cuando: '12-25' },
];
const COMUNIDADES: Readonly<Record<string, readonly Oficial[]>> = {
  Andalucía: [{ name: 'Día de Andalucía', cuando: '02-28' }, { name: 'Jueves Santo', cuando: -3 }],
  Aragón: [{ name: 'San Jorge', cuando: '04-23' }, { name: 'Jueves Santo', cuando: -3 }],
  Asturias: [{ name: 'Día de Asturias', cuando: '09-08' }, { name: 'Jueves Santo', cuando: -3 }],
  Canarias: [{ name: 'Día de Canarias', cuando: '05-30' }, { name: 'Jueves Santo', cuando: -3 }],
  'Castilla y León': [{ name: 'Día de Castilla y León', cuando: '04-23' }, { name: 'Jueves Santo', cuando: -3 }],
  'Castilla-La Mancha': [{ name: 'Día de Castilla-La Mancha', cuando: '05-31' }, { name: 'Jueves Santo', cuando: -3 }],
  Cataluña: [{ name: 'Lunes de Pascua', cuando: 1 }, { name: 'San Juan', cuando: '06-24' }, { name: 'Diada de Cataluña', cuando: '09-11' }, { name: 'San Esteban', cuando: '12-26' }],
  'Comunidad Valenciana': [{ name: 'Lunes de Pascua', cuando: 1 }, { name: 'Día de la Comunitat Valenciana', cuando: '10-09' }],
  Extremadura: [{ name: 'Día de Extremadura', cuando: '09-08' }, { name: 'Jueves Santo', cuando: -3 }],
  Galicia: [{ name: 'Día de Galicia', cuando: '07-25' }, { name: 'Jueves Santo', cuando: -3 }],
  'Illes Balears': [{ name: 'Día de las Illes Balears', cuando: '03-01' }, { name: 'Jueves Santo', cuando: -3 }, { name: 'Lunes de Pascua', cuando: 1 }],
  'La Rioja': [{ name: 'Día de La Rioja', cuando: '06-09' }, { name: 'Jueves Santo', cuando: -3 }],
  Madrid: [{ name: 'Día de la Comunidad de Madrid', cuando: '05-02' }, { name: 'Jueves Santo', cuando: -3 }],
  Murcia: [{ name: 'Día de la Región de Murcia', cuando: '06-09' }, { name: 'Jueves Santo', cuando: -3 }],
  Navarra: [{ name: 'San Francisco Javier', cuando: '12-03' }, { name: 'Jueves Santo', cuando: -3 }, { name: 'Lunes de Pascua', cuando: 1 }],
  'País Vasco': [{ name: 'Jueves Santo', cuando: -3 }, { name: 'Lunes de Pascua', cuando: 1 }],
};
export const LUGARES: readonly string[] = ['Toda España', ...Object.keys(COMUNIDADES)];

/** Domingo de Pascua, por la regla gregoriana de siempre. */
function pascua(anio: number): number {
  const a = anio % 19;
  const b = Math.floor(anio / 100);
  const c = anio % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return Date.UTC(anio, Math.floor(n / 31) - 1, (n % 31) + 1);
}
export function oficiales(lugar: string, anio: number): readonly { name: string; date: string; yearly: boolean }[] {
  return [...NACIONALES, ...(COMUNIDADES[lugar] ?? [])]
    .map((o) => (typeof o.cuando === 'string' ? { name: o.name, date: `${anio}-${o.cuando}`, yearly: true } : { name: o.name, date: new Date(pascua(anio) + o.cuando * 86_400_000).toISOString().slice(0, 10), yearly: false }))
    .sort((a, b) => a.date.localeCompare(b.date));
}
