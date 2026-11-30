/**
 * ENTREGA · HORARIOS, EL EDITOR DE UN HORARIO (cierre de Horarios, fase 1 de calendarios en la migración de Voice).
 *
 * El manifiesto solo dice lo que no se puede leer de la pantalla: a qué estados hay que llegar y cómo, qué zonas son
 * propias de esta pantalla (no hay pieza de PrimeNG que las haga) y qué reglas no cambian. Todo lo demás (piezas,
 * propiedades, textos, iconos, medidas) lo lee `scripts/entrega.mjs` del prototipo funcionando.
 *
 * Cada paso va dos veces a propósito: `di` es lo que lee desarrollo y `haz` lo que ejecuta la máquina. Si la pantalla
 * cambia y el paso ya no llega, la entrega no sale: así el texto no puede quedarse viejo.
 *
 * Piloto: el prototipo es la vista previa de la rama experimental de Horarios, que se mueve. En una entrega de verdad,
 * `prototipo` es la URL congelada del ticket (`npm run proto`, docs/PROTOTIPOS.md) y `congelada: true`.
 */
import { expect } from '@playwright/test';

const POSTVENTA = '/lab/tiempo/horario/editar/9';
const barra = (page) => page.getByRole('banner');

const anadirPausaLunes = {
  di: 'En el lunes, pulsa «Añadir pausa».',
  haz: (page) => page.getByRole('button', { name: /^Añadir una pausa/ }).first().click(),
};

export default {
  id: 'horarios-editor',
  titulo: 'Horarios · editor de un horario',
  ticket: null,
  prototipo: 'https://claude-horarios-cierre.sc-supervisor.pages.dev',
  congelada: false,
  // Martes 1 de diciembre de 2026, 10:30 en Madrid: «Ahora» sale abierto y las capturas no dependen de cuándo se generan.
  ahora: '2026-12-01T10:30:00+01:00',
  zona: 'Europe/Madrid',
  queEs:
    'La ficha de un horario: la semana tipo que luego usan los servicios, los grupos de chat y los calendarios. ' +
    'Arriba, quién es (nombre, descripción, sus horas por grupos de días), lo de ahora y la zona horaria; ' +
    'debajo, dónde se aplica; y la semana, día a día, con la barra de 24 horas y las horas escritas al lado.',
  fueraDeAlcance: [
    'La lista de horarios: esta entrega es solo el editor.',
    'Periodos, festivos y días especiales: van en el calendario, fuera de la fase 1.',
  ],
  // Lo que viene de los datos del ejemplo: en los textos sale entre ‹ › para que se vea qué parte es fija.
  datosDelEjemplo: [
    'Postventa',
    'Atención de postventa: viernes corto, verano y vísperas',
    'WhatsApp Reclamaciones',
    'Canal del grupo Reclamaciones',
    'Calendario Postventa',
    'Periodo por defecto',
    'Reclamaciones',
    'Web Chat',
    'Europe/Madrid',
    /\b[LMXJVSD](?:–[LMXJVSD])?\b(?=\s|$|,)/,
    /\b(?:Lunes|Martes|Miércoles|Jueves|Viernes|Sábado|Domingo)\b(?=,)/,
    /\b(?:lunes|martes)\b(?=[?:])/,
    /\bM, X y J\b/,
  ],

  estados: [
    {
      id: 'en-uso',
      titulo: 'Un horario que ya se usa',
      cuando: 'Al abrir un horario aplicado en varios sitios, antes de tocar nada.',
      ruta: POSTVENTA,
    },
    {
      id: 'con-cambios',
      titulo: 'Con cambios sin guardar',
      cuando: 'En cuanto se cambia algo: aparecen «Cambios sin guardar» y «Deshacer», y «Guardar» se enciende.',
      ruta: POSTVENTA,
      pasos: [anadirPausaLunes],
    },
    {
      id: 'barra-elegida',
      titulo: 'Una franja elegida',
      cuando: 'Al pulsar una barra: queda elegida y se puede quitar (⌫) o partir con una pausa.',
      ruta: POSTVENTA,
      pasos: [{ di: 'Pulsa la barra del lunes.', haz: (page) => page.getByRole('button', { name: 'Lunes, de 9:00 a 18:00' }).click() }],
    },
    {
      id: 'guardar-en-uso',
      titulo: 'Guardar un horario que se usa',
      cuando: 'Al guardar un horario aplicado en sitios: avisa de dónde cambia y ofrece guardarlo como copia.',
      ruta: POSTVENTA,
      pasos: [anadirPausaLunes, { di: 'Pulsa «Guardar».', haz: (page) => barra(page).getByRole('button', { name: 'Guardar' }).click() }],
    },
    {
      id: 'salir-sin-guardar',
      titulo: 'Salir con cambios sin guardar',
      cuando: 'Al irse con cambios por la miga de pan o el menú: pregunta antes de perderlos.',
      ruta: POSTVENTA,
      pasos: [anadirPausaLunes, { di: 'Pulsa «Horarios» en la miga de pan.', haz: (page) => barra(page).getByRole('link', { name: 'Horarios' }).click() }],
    },
    {
      id: 'nuevo',
      titulo: 'Un horario nuevo',
      cuando: 'Al crear: el nombre empieza abierto y elegido, y «Crear horario» espera a que tenga nombre.',
      ruta: '/lab/tiempo/horario/crear',
    },
  ],

  // Lo que no es una pieza de PrimeNG y hay que montar a mano: se mide con sus reglas tal como están escritas.
  zonas: [
    { nombre: 'Lienzo', selector: '.tp-lienzo', nota: 'El marco de la pantalla bajo la barra de arriba.' },
    { nombre: 'Cabecera', selector: '.tp-cierre__cabeza' },
    { nombre: 'Nombre del horario', selector: '.tp-cierre__nombre' },
    { nombre: 'Descripción', selector: '.tp-cierre__desc' },
    { nombre: 'Horas por grupos de días', selector: '.tp-cierre__resumen', nota: 'Dos líneas como mucho; lo que no cabe va en «+N» con el resto en su tooltip.' },
    { nombre: 'Lo de ahora', selector: '.tp-cierre__ahora' },
    { nombre: 'Aplicado en', selector: '.tp-cierre__aplicado', nota: 'Una línea de sitios; los que no caben, en «+N».' },
    { nombre: 'Un sitio donde se aplica', selector: '.tp-cierre__usa' },
    { nombre: 'Marca del tipo de sitio', selector: '.tp-mark' },
    { nombre: 'Semana habitual (caja)', selector: '.section-card' },
    { nombre: 'Fila de un día', selector: '.tp-dias__fila' },
    { nombre: 'Pista de 24 horas', selector: '.tp-dias__pista' },
    { nombre: 'Franja (barra)', selector: '.tp-sem__barra' },
    { nombre: 'Día cerrado', selector: '.tp-dias__cerrado' },
  ],

  reglas: [
    {
      texto: '«Guardar» está apagado mientras no hay cambios; con el primer cambio se enciende y aparece «Deshacer».',
      estado: 'en-uso',
      comprobar: async (page) => {
        await expect(barra(page).getByRole('button', { name: 'Guardar' })).toBeDisabled();
        await anadirPausaLunes.haz(page);
        await expect(barra(page).getByRole('button', { name: 'Guardar' })).toBeEnabled();
        await expect(barra(page).getByRole('button', { name: 'Deshacer' })).toBeVisible();
      },
    },
    {
      texto: '«Añadir pausa» parte la franja en dos con una hora de pausa en medio: de 9:00 a 18:00 quedan 9:00–14:00 y 15:00–18:00.',
      estado: 'en-uso',
      comprobar: async (page) => {
        await anadirPausaLunes.haz(page);
        await expect(page.getByRole('button', { name: 'Lunes, de 9:00 a 14:00' })).toBeVisible();
        await expect(page.getByRole('button', { name: 'Lunes, de 15:00 a 18:00' })).toBeVisible();
      },
    },
    {
      texto: 'Guardar un horario que se aplica en sitios pide confirmación, dice cuáles y ofrece «Guardar como copia».',
      estado: 'guardar-en-uso',
      comprobar: async (page) => {
        const aviso = page.getByRole('alertdialog', { name: '¿Guardar los cambios en 3 sitios?' });
        await expect(aviso).toContainText('Se aplica en Reclamaciones, WhatsApp Reclamaciones y Calendario Postventa');
        await expect(aviso.getByRole('button', { name: 'Guardar como copia' })).toBeVisible();
      },
    },
    {
      texto: 'Irse con cambios sin guardar pregunta antes; nunca se pierden en silencio.',
      estado: 'salir-sin-guardar',
      comprobar: async (page) => {
        await expect(page.getByRole('alertdialog', { name: /cambios/i })).toBeVisible();
        await expect(page).toHaveURL(/horario\/editar\/9/);
      },
    },
    {
      texto: 'Un día apagado se lee «Cerrado» y no tiene horas.',
      estado: 'en-uso',
      comprobar: async (page) => {
        await expect(page.getByRole('switch', { name: 'Sábado' })).not.toBeChecked();
        await expect(page.getByRole('combobox', { name: /^Sábado/ })).toHaveCount(0);
      },
    },
    {
      texto: '«Ahora» se calcula en la zona horaria del horario: el martes a las 10:30 en Madrid, «Abierto» y cuándo cierra.',
      estado: 'en-uso',
      comprobar: async (page) => {
        await expect(page.locator('main')).toContainText(/Ahora\s*Abierto/);
      },
    },
    {
      texto: 'Un horario nuevo no se crea sin nombre: «Crear horario» está apagado y su tooltip dice por qué.',
      estado: 'nuevo',
      comprobar: async (page) => {
        await expect(barra(page).getByRole('button', { name: /^Crear/ })).toBeDisabled();
      },
    },
  ],
};
