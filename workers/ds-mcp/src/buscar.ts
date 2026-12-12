/**
 * Búsqueda por palabras, sin índice ni modelo: el contenido cabe en memoria (unos cientos de entradas) y una puntuación
 * por campos basta para que «un desplegable para elegir el grupo» llegue a `sc-select`.
 *
 * SINONIMOS es afinado de la búsqueda, no contenido del DS: cómo llama la gente a una pieza («desplegable», «switch»)
 * frente a cómo se llama en el código. Si una consulta razonable no llega a su componente, la palabra va aquí.
 */
import type { Componente, Datos } from './tipos.ts';
import { normal } from './validar.ts';

const VACIAS = new Set(
  'de la el los las un una unos unas para con en y o que a del al por se su sus lo le les mi me te es son como cual cuando donde quiero necesito hacer poner usar uso algo esto este esta ese esa hay sin mas muy tambien pero si no the a an of for to in with'.split(
    ' ',
  ),
);

export const SINONIMOS: Record<string, string[]> = {
  desplegable: ['select', 'multiselect'],
  dropdown: ['select'],
  combo: ['select'],
  combobox: ['select'],
  switch: ['toggleswitch'],
  interruptor: ['toggleswitch'],
  conmutador: ['toggleswitch'],
  tabla: ['datatable'],
  listado: ['datatable'],
  grid: ['datatable'],
  fecha: ['datepicker'],
  calendario: ['datepicker'],
  hora: ['datepicker'],
  modal: ['custom', 'alert', 'modal'],
  dialogo: ['custom', 'alert', 'modal'],
  popup: ['custom', 'modal', 'popover'],
  confirmacion: ['alert', 'modal', 'confirm'],
  confirmar: ['alert', 'modal', 'confirm'],
  aviso: ['message', 'alert', 'toast'],
  alerta: ['message', 'alert'],
  notificacion: ['toast', 'message'],
  etiqueta: ['tag', 'chip', 'label'],
  pildora: ['tag', 'chip'],
  estado: ['tag'],
  pestana: ['tabs'],
  pestanas: ['tabs'],
  boton: ['button'],
  enlace: ['button', 'link'],
  buscador: ['search'],
  busqueda: ['search'],
  subir: ['fileupload', 'upload'],
  archivo: ['fileupload'],
  fichero: ['fileupload'],
  foto: ['photo', 'avatar'],
  cargando: ['skeleton'],
  carga: ['skeleton'],
  esqueleto: ['skeleton'],
  vacio: ['empty'],
  panel: ['drawer', 'panel'],
  lateral: ['drawer'],
  cajon: ['drawer'],
  separador: ['divider'],
  linea: ['divider'],
  casilla: ['checkbox'],
  check: ['checkbox'],
  radio: ['radiobutton'],
  opciones: ['selectbutton', 'radiobutton', 'option'],
  segmentado: ['selectbutton'],
  texto: ['inputtext', 'textarea'],
  campo: ['inputtext', 'field'],
  input: ['inputtext'],
  numero: ['inputnumber'],
  contrasena: ['password'],
  clave: ['password'],
  progreso: ['progressbar', 'progressspinner'],
  barra: ['progressbar', 'bulk'],
  seccion: ['section', 'subsection'],
  tarjeta: ['card', 'section'],
  caja: ['section', 'card'],
  migas: ['breadcrumb'],
  miga: ['breadcrumb'],
  indice: ['section', 'nav'],
  menu: ['command', 'palette'],
  atajos: ['keyboard', 'shortcuts'],
  medidor: ['gauge'],
  icono: ['icon'],
  masivo: ['bulk'],
  lote: ['bulk'],
  ayuda: ['tooltip'],
  tooltip: ['tooltip'],
  renombrar: ['rename'],
  borrar: ['delete'],
  eliminar: ['delete'],
  etiquetas: ['inputtags', 'tag'],
  varias: ['multiselect'],
  multiple: ['multiselect'],
  resultados: ['empty'],
  nada: ['empty'],
};

/** Palabras de una consulta, normalizadas, sin vacías, con un plural sencillo recortado. */
export function palabras(t: string): string[] {
  const out: string[] = [];
  for (let w of normal(t).split(/[^a-z0-9]+/)) {
    if (!w || VACIAS.has(w)) continue;
    if (w.length > 4 && w.endsWith('es') && !w.endsWith('ces')) w = w.slice(0, -2);
    else if (w.length > 3 && w.endsWith('s')) w = w.slice(0, -1);
    out.push(w);
  }
  return out;
}

/** SINONIMOS con cada clave pasada por `palabras` (la consulta llega así: «opciones» → «opcion»), juntando las que
 * coinciden y sin repetir. */
const SIN: Record<string, string[]> = {};
for (const [k, v] of Object.entries(SINONIMOS)) {
  const r = palabras(k)[0] ?? k;
  SIN[r] = [...new Set([...(SIN[r] ?? []), ...v])];
}

/** Cuántas palabras de la consulta aparecen en el texto (por raíz: «tabla» casa con «tablas»). */
function casa(consulta: string[], texto: string): number {
  if (!texto) return 0;
  const t = ` ${normal(texto).replace(/[^a-z0-9]+/g, ' ')} `;
  let n = 0;
  for (const w of consulta) if (t.includes(` ${w}`)) n++;
  return n;
}

export function puntuarComponente(c: Componente, q: string[], d: Datos): number {
  const expandida = [...q, ...q.flatMap((w) => SIN[w] ?? [])];
  const nombre = `${c.selector} ${c.titulo} ${c.selector.replace(/^sc-/, '').replace(/-/g, '')}`;
  let p = 0;
  p += 6 * casa(expandida, nombre);
  // «casa» va por raíz, así que `select` también casa con `selectbutton` y `multiselect`: el nombre exacto desempata, y
  // el primer sinónimo pesa más que los siguientes (en SINONIMOS van por orden de lo que la gente suele querer decir).
  const compacto = c.selector.replace(/^sc-/, '').replace(/-/g, '');
  for (const w of q) {
    if (w === compacto) p += 6;
    (SIN[w] ?? []).forEach((s, i) => {
      if (s === compacto) p += 6 / (i + 1);
    });
  }
  p += 3 * casa(q, c.cuando ?? '');
  p += 2 * casa(q, c.que ?? '');
  p += 1 * casa(q, c.entradas.map((e) => e.n).join(' '));
  // Las filas de la tabla «Quieres… / Usa» que nombran el componente en «Usa» suman lo que la consulta casa con «Quieres».
  for (const f of d.bifurcaciones) if (f.usa.includes(`\`${c.selector}`) || f.usa.includes(`${c.selector}\``)) p += 3 * casa(q, f.quieres);
  if (c.estado === 'deprecated') p -= 4;
  if (c.estado === 'ready') p += 0.5;
  return p;
}

export function puntuarTexto(q: string[], ...campos: [string, number][]): number {
  return campos.reduce((s, [t, peso]) => s + peso * casa(q, t), 0);
}
