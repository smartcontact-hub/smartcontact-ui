/**
 * ENTREGA · HORARIOS, EL EDITOR DE UN HORARIO (Administración › Repositorios › Horarios; fase 1 de calendarios en la
 * migración de Voice). La solución que se entrega: el editor de la semana en un mapa de 24 horas (DD-271), con el nombre y
 * la descripción escritos en el título (DD-272).
 *
 * El manifiesto solo dice lo que no se puede leer de la pantalla: a qué estados hay que llegar y cómo, qué zonas son
 * propias de esta pantalla (no hay pieza de PrimeNG que las haga) y qué reglas no cambian. Todo lo demás (piezas,
 * propiedades, textos, iconos, medidas) lo lee `scripts/entrega.mjs` del prototipo funcionando.
 *
 * Cada paso va dos veces a propósito: `di` es lo que lee desarrollo y `haz` lo que ejecuta la máquina. Si la pantalla
 * cambia y el paso ya no llega, la entrega no sale: así el texto no puede quedarse viejo.
 *
 * Se genera desde main. En la entrega de verdad, `prototipo` es la URL congelada del ticket (`npm run proto`,
 * docs/PROTOTIPOS.md) y `congelada: true`.
 */
import { expect } from '@playwright/test';

const POSTVENTA = '/admin/horarios/editar/9';
// Un horario en otra zona que la de quien mira (Ciudad de México, visto desde Madrid): DD-289.
const LATAM = '/admin/horarios/editar/6';
const zonaHoraria = (page) => page.getByRole('combobox', { name: 'Zona horaria' });
const barra = (page) => page.getByRole('banner');
const guardar = (page) => barra(page).getByRole('button', { name: 'Guardar', exact: true });

const masSabado = {
  di: 'En el sábado, pulsa «+» (Añadir franja el sábado).',
  haz: (page) => page.getByRole('button', { name: 'Añadir franja el sábado' }).click(),
};
// Con el globo de las horas abierto, la barra de arriba queda debajo: se cierra como lo cierra cualquiera.
const cerrarGlobo = { di: 'Cierra el globo de las horas (Esc).', haz: (page) => page.keyboard.press('Escape') };
const barraDelLunes = (page) => page.getByRole('group', { name: /^lunes:/ }).getByRole('button', { name: '9:00–18:00' });
// El globo entero (con su borde y su flecha), no solo lo de dentro: es lo que tiene que quedar pegado.
const globoDeHoras = (page) => page.locator('.p-popover').filter({ has: page.locator('.editor') });

export default {
  id: 'horarios',
  titulo: 'Horarios · editor de un horario',
  ticket: 'SISMAC-4455',
  // La congelada del ticket (docs/PROTOTIPOS.md), que avanza con main sin cambiar de enlace.
  prototipo: 'https://proto-sismac-4455.sc-supervisor.pages.dev',
  congelada: true,
  // Martes 1 de diciembre de 2026, 10:30 en Madrid: la raya de «ahora» sale en el martes y las capturas no dependen de
  // cuándo se generan.
  ahora: '2026-12-01T10:30:00+01:00',
  zona: 'Europe/Madrid',
  queEs:
    'La ficha de un horario: la semana tipo que luego usan los grupos de chat, los servicios y los calendarios. Arriba, ' +
    'el nombre y la descripción escritos en el título, y a su lado la zona horaria y dónde se aplica. Debajo, la semana ' +
    'en un mapa de 24 horas: se arrastra sobre un día para abrir una franja, se estira por sus bordes y un clic en ella ' +
    'abre sus horas exactas. A la derecha de cada día, «+» y «Repetir en…».',
  fueraDeAlcance: [
    'Festivos y días especiales: van en el calendario, fuera de la fase 1.',
    'Arrastrar sobre el mapa (abrir, mover y estirar franjas con el ratón): se ve en el prototipo; las capturas enseñan dónde acaba cada gesto.',
  ],
  // Lo que viene de los datos del ejemplo: en los textos sale entre ‹ › para que se vea qué parte es fija.
  datosDelEjemplo: [
    'Postventa',
    'Atención de postventa: viernes corto, verano y vísperas',
    'Reclamaciones',
    'Madrid (UTC+1)',
    'Europe/Madrid',
    'Ciudad de México (UTC-6)',
    'Atención a Latinoamérica en hora de Ciudad de México',
    /\b(?:Isla de Pascua|Coyhaique|Punta Arenas|Santiago de Chile) \(UTC-\d\)/,
    /\b\d+ calendarios\b/,
    /\b1 grupo\b/,
    /\b(?:24\/7 Emergencias|Fines de Semana|Horario General|Horario LATAM|Horario Verano|Turno Mañana|Turno Noche|Turno Tarde)\b/,
  ],

  estados: [
    {
      id: 'lista',
      titulo: 'La lista de horarios',
      cuando: 'Al entrar en Horarios, desde Repositorios.',
      ruta: '/admin/horarios',
    },
    {
      id: 'editor',
      titulo: 'Un horario que ya se usa, sin tocar',
      cuando: 'Al abrir un horario de la lista. «Guardar» espera al primer cambio.',
      ruta: POSTVENTA,
    },
    {
      id: 'franja-nueva',
      titulo: 'Una franja nueva en un día cerrado',
      cuando: 'Al pulsar «+» en un día sin franjas: pone de 9:00 a 18:00 y abre sus horas, pegadas a la barra.',
      ruta: POSTVENTA,
      pasos: [masSabado],
    },
    {
      id: 'horas-franja',
      titulo: 'Las horas de una franja',
      cuando: 'Al pulsar una barra: sus horas, para escribirlas, la papelera y «Partir a las …» donde se pulsó.',
      ruta: POSTVENTA,
      pasos: [{ di: 'Pulsa la barra del lunes, en su mitad.', haz: (page) => barraDelLunes(page).click() }],
    },
    {
      id: 'repetir',
      titulo: 'Repetir un día en otros',
      cuando: 'Al pulsar «Repetir en…» a la derecha de un día: se marcan los días y sus horas se cambian por las de ese día.',
      ruta: POSTVENTA,
      pasos: [{ di: 'A la derecha del lunes, pulsa «Repetir en…».', haz: (page) => page.getByRole('button', { name: 'Repetir el lunes en otros días' }).click() }],
    },
    {
      id: 'aplicado-en',
      titulo: 'Dónde se aplica',
      cuando: 'Al pulsar uno de los sitios de «Aplicado en»: la lista entera, pegada a él.',
      ruta: POSTVENTA,
      pasos: [{ di: 'En «Aplicado en», pulsa «Reclamaciones».', haz: (page) => page.getByRole('button', { name: /Reclamaciones/ }).click() }],
    },
    {
      id: 'guardar-en-uso',
      titulo: 'Guardar un horario que se usa',
      cuando: 'Al guardar un horario aplicado en sitios: dice en cuántos cambia y ofrece guardarlo como copia.',
      ruta: POSTVENTA,
      pasos: [masSabado, cerrarGlobo, { di: 'Pulsa «Guardar».', haz: (page) => guardar(page).click() }],
    },
    {
      id: 'salir-sin-guardar',
      titulo: 'Salir con cambios sin guardar',
      cuando: 'Al irse con cambios por la miga de pan o el menú: pregunta antes de perderlos.',
      ruta: POSTVENTA,
      pasos: [masSabado, cerrarGlobo, { di: 'Pulsa «Horarios» en la miga de pan.', haz: (page) => barra(page).getByRole('link', { name: 'Horarios' }).click() }],
    },
    {
      id: 'otra-zona',
      titulo: 'Un horario en otra zona que la tuya',
      cuando: 'Al abrir un horario cuya zona no es la de quien mira: debajo de la zona, la hora que es allí y la diferencia; «Hoy» y la raya de ahora son los de allí.',
      ruta: LATAM,
    },
    {
      id: 'buscar-zona',
      titulo: 'Buscar la zona por país',
      cuando: 'Al escribir un país en el buscador de la zona: salen todas sus zonas, no solo la capital.',
      ruta: LATAM,
      pasos: [
        { di: 'Pulsa el desplegable «Zona horaria».', haz: (page) => zonaHoraria(page).click() },
        { di: 'Escribe «Chile» en su buscador.', haz: (page) => page.locator('.p-select-overlay input').fill('Chile') },
      ],
    },
    {
      id: 'nuevo',
      titulo: 'Un horario nuevo',
      cuando: 'Al pulsar «Nuevo horario» en la lista: el nombre espera con el cursor y la semana vacía dice cómo se dibuja.',
      ruta: '/admin/horarios',
      pasos: [{ di: 'En la barra de arriba, pulsa «Nuevo horario».', haz: (page) => barra(page).getByRole('button', { name: 'Nuevo horario' }).click() }],
    },
  ],

  // Lo que no es una pieza de PrimeNG y hay que montar a mano: se mide con sus reglas tal como están escritas.
  zonas: [
    { nombre: 'Cabecera', selector: '.cabecera', nota: 'Título a la izquierda; zona y «Aplicado en» a la derecha. Con poco ancho, debajo del título.' },
    { nombre: 'Nombre en el título', selector: '.titulo__nombre', nota: 'El nombre se escribe en el propio título (sin campo «Nombre»); el lápiz lleva al campo y no es una parada más del tabulador.' },
    { nombre: 'Descripción en el subtítulo', selector: '.editable--sub', nota: 'Vacía, dice «Añade una descripción».' },
    { nombre: 'Zona horaria y «Aplicado en»', selector: '.cabecera__lado', nota: 'Rótulo y valor en dos columnas: los rótulos alineados y los valores empezando en el mismo sitio. Sin usos (un horario nuevo), solo la zona. La zona se busca por ciudad o por país.' },
    { nombre: 'Hora de allí', selector: '.zona__reloj', estados: ['otra-zona'], nota: 'Solo si la zona del horario no es la de quien mira (hoy, la de su navegador): «Ahora allí: 3:30 (7 h menos que tú)», con el día delante si allí es otro. Se pone al día cada minuto.' },
    { nombre: 'Un sitio donde se aplica', selector: '.aplicado__uso', nota: 'Un botón por tipo de sitio, con su icono y su número; al pasar el ratón, sus primeros nombres; al pulsarlo, la lista entera.' },
    { nombre: 'Lista de sitios (globo)', selector: '.usos', estados: ['aplicado-en'], nota: 'Con muchos sitios, buscador arriba y la lista se desplaza dentro del globo.' },
    { nombre: 'Mapa de la semana', selector: '.sv__rejilla' },
    { nombre: 'Escala de horas', selector: '.sv__ejes', nota: 'Siempre de 0 a 24, haya las franjas que haya.' },
    { nombre: 'Fila de un día', selector: '.fila' },
    { nombre: 'Letra del día', selector: '.fila__letra', nota: 'La de hoy lleva el tooltip «Hoy»; si la zona del horario no es la tuya, «Hoy en Ciudad de México».' },
    { nombre: 'Línea de 24 horas', selector: '.pista', nota: 'Se aprieta en un hueco y se arrastra, sin soltar, hasta donde se quiera: al soltar queda una franja.' },
    { nombre: 'Franja (barra)', selector: '.barra.barra--movible', nota: 'Sus horas escritas dentro si caben; si no, en su tooltip. Se mueve arrastrándola y se estira por sus bordes.' },
    { nombre: 'Raya de ahora', selector: '.ahora', nota: 'Solo en el día de hoy, a la hora de la zona del horario; su tooltip dice la hora, y el sitio si no es tu zona («Hora actual en Ciudad de México: 3:30»). No se interpone: apretar encima abre una franja.' },
    { nombre: '«+» y «Repetir en…» de un día', selector: '.fila__acciones', nota: 'Los mismos en todos los días y en la misma columna. Se ven en la fila bajo el ratón o con el foco, con su sitio reservado (nada salta); con la semana vacía, siempre.' },
    { nombre: 'Horas de una franja (globo)', selector: '.editor', estados: ['franja-nueva', 'horas-franja'], nota: 'Pegado a la barra. La papelera, más separada de la hora de fin que el resto. «Partir a las …» solo si caben dos trozos y la pausa.' },
    { nombre: 'Repetir en… (globo)', selector: '.copia', estados: ['repetir'], nota: '«Repetir» apagado hasta marcar un día, con el motivo en su tooltip.' },
    { nombre: 'Cómo se dibuja (semana vacía)', selector: '.sv__ayuda', estados: ['nuevo'], nota: 'Solo con la semana vacía: con franjas, el mapa se explica solo.' },
  ],

  reglas: [
    {
      texto: '«Guardar» está apagado mientras no hay cambios; con el primer cambio se enciende y aparece «Descartar cambios», que deshace todo de una vez.',
      estado: 'editor',
      comprobar: async (page) => {
        await expect(guardar(page)).toBeDisabled();
        await expect(barra(page).getByRole('button', { name: 'Descartar cambios' })).toHaveCount(0);
        await masSabado.haz(page);
        await cerrarGlobo.haz(page);
        await expect(guardar(page)).toBeEnabled();
        await barra(page).getByRole('button', { name: 'Descartar cambios' }).click();
        await expect(page.getByRole('group', { name: 'sábado: Cerrado' })).toBeVisible();
        await expect(guardar(page)).toBeDisabled();
      },
    },
    {
      texto: '«+» en un día cerrado pone una franja de 9:00 a 18:00 y abre sus horas pegadas a la barra.',
      estado: 'editor',
      comprobar: async (page) => {
        await masSabado.haz(page);
        await expect(page.getByRole('group', { name: 'sábado: 9:00–18:00' })).toBeVisible();
        const nueva = page.getByRole('group', { name: /^sábado:/ }).getByRole('button', { name: '9:00–18:00' });
        await expect(globoDeHoras(page)).toBeVisible();
        await pegados(nueva, globoDeHoras(page));
      },
    },
    {
      texto: 'Los globos salen pegados a lo que se pulsó (la barra, el día, el sitio), nunca en un borde de la pantalla.',
      estado: 'horas-franja',
      comprobar: async (page) => {
        await pegados(barraDelLunes(page), globoDeHoras(page));
      },
    },
    {
      texto: '«Repetir en…» está apagado hasta marcar un día; al repetir, las horas de esos días se cambian por las del día elegido, tal cual.',
      estado: 'repetir',
      comprobar: async (page) => {
        const globo = page.locator('.copia');
        await expect(globo.getByRole('button', { name: 'Repetir', exact: true })).toBeDisabled();
        await globo.getByText('Sábado', { exact: true }).click();
        await globo.getByRole('button', { name: 'Repetir', exact: true }).click();
        await expect(page.getByRole('group', { name: 'sábado: 9:00–18:00' })).toBeVisible();
      },
    },
    {
      texto: 'Guardar un horario que se aplica en sitios pide confirmación, dice en cuántos cambia y ofrece «Guardar como copia».',
      estado: 'guardar-en-uso',
      comprobar: async (page) => {
        const aviso = page.getByRole('alertdialog', { name: '¿Lo cambias en los 5 sitios?' });
        await expect(aviso).toContainText('Lo usan 1 grupo y 4 calendarios');
        await expect(aviso.getByRole('button', { name: 'Guardar como copia' })).toBeVisible();
      },
    },
    {
      texto: 'Irse con cambios sin guardar pregunta antes; nunca se pierden en silencio, y mientras tanto no se sale de la ficha.',
      estado: 'salir-sin-guardar',
      comprobar: async (page) => {
        await expect(page.getByRole('alertdialog', { name: '¿Descartar cambios?' })).toBeVisible();
        await expect(page).toHaveURL(/horarios\/editar\/9$/);
      },
    },
    {
      texto: 'La escala va siempre de 0 a 24, también con la semana vacía.',
      estado: 'nuevo',
      comprobar: async (page) => {
        await expect(page.locator('.sv__marca').first()).toHaveText('0');
        await expect(page.locator('.sv__marca').last()).toHaveText('24');
      },
    },
    {
      texto: 'La raya de ahora sale solo en el día de hoy y a la hora de la zona del horario: el martes a las 10:30 en Madrid.',
      estado: 'editor',
      comprobar: async (page) => {
        await expect(page.locator('.ahora')).toHaveCount(1);
        await expect(page.locator('.fila--hoy .ahora')).toHaveCount(1);
        const izq = await page.locator('.ahora').evaluate((el) => parseFloat(el.style.left));
        expect(izq).toBeCloseTo((10.5 / 24) * 100, 1);
      },
    },
    {
      texto: 'Con la zona del horario igual que la tuya no sale la hora de allí: cada dato, una vez.',
      estado: 'editor',
      comprobar: async (page) => {
        await expect(page.locator('.zona__reloj')).toHaveCount(0);
      },
    },
    {
      texto: 'Con otra zona, debajo sale la hora de allí y la diferencia con la tuya, y la raya de ahora va a la hora de allí: el martes a las 3:30 en Ciudad de México cuando en Madrid son las 10:30.',
      estado: 'otra-zona',
      comprobar: async (page) => {
        await expect(page.locator('.zona__reloj')).toHaveText('Ahora allí: 3:30 (7 h menos que tú)');
        await expect(page.locator('.fila--hoy .ahora')).toHaveCount(1);
        const izq = await page.locator('.ahora').evaluate((el) => parseFloat(el.style.left));
        expect(izq).toBeCloseTo((3.5 / 24) * 100, 1);
      },
    },
    {
      texto: 'Buscar un país da todas sus zonas: «Chile» da Santiago de Chile, Punta Arenas, Coyhaique e Isla de Pascua.',
      estado: 'buscar-zona',
      comprobar: async (page) => {
        const opciones = page.locator('.p-select-overlay [role="option"]');
        await expect(opciones).toHaveCount(4);
        for (const zona of ['Santiago de Chile', 'Punta Arenas', 'Coyhaique', 'Isla de Pascua']) {
          await expect(opciones.filter({ hasText: zona })).toHaveCount(1);
        }
      },
    },
    {
      texto: 'Un horario nuevo no se crea sin nombre: el cursor espera en el nombre y «Crear horario» está apagado.',
      estado: 'nuevo',
      comprobar: async (page) => {
        await expect(page.getByRole('textbox', { name: 'Nombre' })).toBeFocused();
        await expect(barra(page).getByRole('button', { name: 'Crear horario' })).toBeDisabled();
      },
    },
  ],
};

/**
 * Un globo «pegado» a lo que lo abrió: justo encima o justo debajo (entre 0 y 24 px), sin taparlo, y solapado en
 * horizontal. Un globo que tapa lo que se pulsó tampoco vale: es lo que pasa cuando sale lejos y cae sobre otra fila.
 */
export async function pegados(origen, globo) {
  const a = await origen.boundingBox();
  const b = await globo.boundingBox();
  expect(a && b, 'el origen y el globo se ven').toBeTruthy();
  const hueco = Math.max(b.y - (a.y + a.height), a.y - (b.y + b.height));
  const solapan = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  expect(hueco, `el globo tapa lo que se pulsó (${hueco.toFixed(0)} px)`).toBeGreaterThanOrEqual(-1);
  expect(hueco, `hueco vertical entre lo que se pulsó y el globo: ${hueco.toFixed(0)} px`).toBeLessThan(24);
  expect(solapan, 'el globo queda encima o debajo de lo que se pulsó').toBeGreaterThan(0);
}
