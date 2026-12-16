// @ts-check
/**
 * Los horarios y los calendarios de festivos de ejemplo. Aparte del almacén para que `scripts/__tests__/horarios.test.mjs`
 * los lea sin cargar Angular.
 *
 * «Postventa» es solo su semana, con el viernes más corto, como lo enseña el editor: el verano y las vísperas de su hoja de
 * 2025 van con los festivos en Calendarios (DD-281). La prueba los añade para comprobar la hoja día a día.
 */

const semana = (laborables, finde = []) => [laborables, laborables, laborables, laborables, laborables, finde, finde];

const anual = (id, date, name) => ({ id, name, date: `2000-${date}`, yearly: true });
const fecha = (id, date, name) => ({ id, name, date, yearly: false });

/** Los festivos de Barcelona: los de fecha fija se repiten; los que cambian cada año van con su año. */
export const FESTIVOS_SEMILLA = [
  {
    id: 1,
    name: 'Festivos Barcelona',
    description: 'Nacionales, de Cataluña y locales de Barcelona',
    status: 'active',
    days: [
      anual(1, '01-01', 'Año Nuevo'),
      anual(2, '01-06', 'Reyes'),
      anual(3, '05-01', 'Día del Trabajo'),
      anual(4, '06-24', 'San Juan'),
      anual(5, '08-15', 'La Asunción'),
      anual(6, '09-11', 'Diada de Cataluña'),
      anual(7, '09-24', 'La Mercè'),
      anual(8, '10-12', 'Fiesta Nacional'),
      anual(9, '11-01', 'Todos los Santos'),
      anual(10, '12-06', 'Día de la Constitución'),
      anual(11, '12-08', 'La Inmaculada'),
      anual(12, '12-25', 'Navidad'),
      anual(13, '12-26', 'San Esteban'),
      fecha(14, '2025-04-18', 'Viernes Santo'),
      fecha(15, '2025-04-21', 'Lunes de Pascua'),
      fecha(16, '2025-06-09', 'Lunes de Pentecostés'),
      fecha(17, '2026-04-03', 'Viernes Santo'),
      fecha(18, '2026-04-06', 'Lunes de Pascua'),
      fecha(19, '2026-05-25', 'Lunes de Pentecostés'),
      fecha(20, '2027-03-26', 'Viernes Santo'),
      fecha(21, '2027-03-29', 'Lunes de Pascua'),
      fecha(22, '2027-05-17', 'Lunes de Pentecostés'),
    ],
  },
  {
    id: 2,
    name: 'Festivos México',
    description: 'Días de descanso obligatorio',
    status: 'active',
    days: [
      anual(1, '01-01', 'Año Nuevo'),
      anual(2, '05-01', 'Día del Trabajo'),
      anual(3, '09-16', 'Día de la Independencia'),
      anual(4, '12-25', 'Navidad'),
    ],
  },
];

const base = { timezone: 'Europe/Madrid', status: 'active', periods: [], specials: [], holidayCalendarIds: [] };

export const HORARIOS_SEMILLA = [
  { ...base, id: 1, name: 'Horario general', description: 'Horario estándar de oficina', week: semana([[540, 1080]]), holidayCalendarIds: [1] },
  { ...base, id: 2, name: 'Turno de mañana', description: 'Turno de mañana para soporte', week: semana([[420, 900]]) },
  { ...base, id: 3, name: 'Turno de tarde', description: 'Turno de tarde para soporte', week: semana([[900, 1380]]) },
  { ...base, id: 4, name: 'Turno de noche', description: 'Cobertura nocturna para emergencias', week: semana([[1380, 420]], [[1380, 420]]) },
  { ...base, id: 5, name: 'Fines de semana', description: 'Cobertura reducida fines de semana', week: semana([], [[600, 840]]) },
  {
    ...base,
    id: 6,
    name: 'Horario LATAM',
    timezone: 'America/Mexico_City',
    // Sus horas son de Ciudad de México, como dice su zona (DD-289). Antes eran 14:00–22:00, las de Madrid escritas con la zona de
    // México: el apaño de cuando un horario no tenía zona, que es justo lo que la zona viene a quitar.
    description: 'Atención a Latinoamérica en hora de Ciudad de México',
    week: semana([[480, 1020]]),
    holidayCalendarIds: [2],
  },
  { ...base, id: 7, name: 'Emergencias 24/7', description: 'Cobertura continua sin interrupciones', week: semana([[0, 1440]], [[0, 1440]]) },
  { ...base, id: 8, name: 'Horario de verano', description: 'Jornada intensiva de verano (julio–agosto)', status: 'inactive', week: semana([[480, 900]]) },
  {
    ...base,
    id: 9,
    name: 'Postventa',
    description: 'Atención de postventa, con el viernes más corto',
    week: [[[540, 1080]], [[540, 1080]], [[540, 1080]], [[540, 1080]], [[540, 900]], [], []],
    holidayCalendarIds: [1],
  },
];
