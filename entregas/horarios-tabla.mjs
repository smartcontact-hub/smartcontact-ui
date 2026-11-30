/**
 * ENTREGA · HORARIOS EN LA PANTALLA REAL (la lista y el editor con el mapa de la semana, en Administración › Repositorios).
 *
 * Borrador: la interacción del mapa todavía se está cerrando, así que este manifiesto solo llega a los estados que ya
 * se ven estables y no fija reglas. Sirve para sacar la lista de limpieza (los valores escritos a mano de la pantalla)
 * mientras se cierra, y es la base de la entrega cuando se dé por cerrada: entonces se añaden las zonas propias del mapa
 * y las reglas que no cambian, como en `horarios-editor.mjs`.
 */
export default {
  id: 'horarios-tabla',
  titulo: 'Horarios · lista y editor',
  ticket: null,
  prototipo: 'https://claude-horarios-tabla.sc-supervisor.pages.dev',
  congelada: false,
  ahora: '2026-12-01T10:30:00+01:00',
  zona: 'Europe/Madrid',
  queEs:
    'Los horarios de la cuenta: la lista con la semana de cada uno resumida, y la ficha de un horario, con su nombre, ' +
    'su zona horaria y la semana en un mapa de 24 horas, con las horas escritas al lado de cada día.',
  fueraDeAlcance: [
    'Borrador: faltan las zonas propias del mapa y las reglas que no cambian, que se fijan al cerrar la interacción.',
    'Festivos y días especiales: van en el calendario, fuera de la fase 1.',
  ],
  datosDelEjemplo: [
    'Postventa',
    'Atención de postventa: viernes corto, verano y vísperas',
    '24/7 Emergencias',
    'Fines de Semana',
    'Horario General',
    'Horario LATAM',
    'Horario Verano',
    'Turno Mañana',
    'Turno Noche',
    'Turno Tarde',
    'Europe/Madrid',
    'America/Mexico_City',
    /\b[LMXJVSD](?:–[LMXJVSD])?\b(?=\s|$|,)/,
  ],

  estados: [
    {
      id: 'lista',
      titulo: 'La lista de horarios',
      cuando: 'Al entrar en Horarios.',
      ruta: '/admin/horarios',
      pasos: [],
    },
    {
      id: 'editor',
      titulo: 'Un horario, sin tocar',
      cuando: 'Al abrir un horario de la lista.',
      ruta: '/admin/horarios',
      pasos: [{ di: 'En la lista, pulsa «Postventa».', haz: (page) => page.getByText('Postventa', { exact: true }).click() }],
    },
    {
      id: 'franja-nueva',
      titulo: 'Con una franja nueva el sábado',
      cuando: 'Al añadir una franja a un día cerrado.',
      ruta: '/admin/horarios',
      pasos: [
        { di: 'En la lista, pulsa «Postventa».', haz: (page) => page.getByText('Postventa', { exact: true }).click() },
        // Los cinco primeros «Añadir franja» son de lunes a viernes; el sexto, del sábado.
        { di: 'En el sábado, pulsa «Añadir franja».', haz: (page) => page.getByRole('button', { name: 'Añadir franja' }).nth(5).click() },
      ],
    },
    {
      id: 'nuevo',
      titulo: 'Un horario nuevo',
      cuando: 'Al pulsar «Nuevo horario» en la lista.',
      ruta: '/admin/horarios',
      pasos: [{ di: 'En la barra de arriba, pulsa «Nuevo horario».', haz: (page) => page.getByRole('button', { name: 'Nuevo horario' }).click() }],
    },
  ],

  zonas: [],
  reglas: [],
};
