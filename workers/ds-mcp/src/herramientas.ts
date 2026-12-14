/**
 * Las herramientas del MCP: qué se anuncia (nombre, descripción, esquema de entrada) y qué contesta cada una, en texto
 * para un modelo. Todas son de solo lectura y no tocan la red: leen el JSON generado y, `validar`, el código que llega.
 *
 * Las descripciones las lee el modelo del cliente para decidir cuándo llamar a cada una: dicen CUÁNDO, no solo qué.
 */
import { palabras, puntuarComponente, puntuarTexto } from './buscar.ts';
import type { Componente, Datos, Decision } from './tipos.ts';
import { LO_QUE_MIRA, LO_QUE_NO_MIRA, normal, validar, type Indices } from './validar.ts';

export interface Contexto {
  datos: Datos;
  ix: Indices;
}

/** Los argumentos que puede traer una llamada (cada herramienta lee los suyos; llegan sin validar). */
export interface Args {
  consulta?: unknown;
  max?: unknown;
  nombre?: unknown;
  tipo?: unknown;
  grupo?: unknown;
  buscar?: unknown;
  codigo?: unknown;
  fichero?: unknown;
}

export interface Definicion {
  name: string;
  title: string;
  description: string;
  inputSchema: Record<string, unknown>;
  annotations: Record<string, unknown>;
}

const SOLO_LECTURA = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };

export const HERRAMIENTAS: Definicion[] = [
  {
    name: 'guia',
    title: 'Cómo se construye una pantalla',
    description:
      'EMPIEZA AQUÍ antes de generar o revisar cualquier pantalla de SmartContact. Devuelve el flujo de trabajo y las reglas ' +
      'que no se negocian: patrones de pantalla, molde de página, glosario de textos y qué herramienta usar para cada paso.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
    annotations: { title: 'Cómo se construye una pantalla', ...SOLO_LECTURA },
  },
  {
    name: 'buscar_componente',
    title: 'Buscar componente',
    description:
      'Encuentra el componente sc-* del Design System para una necesidad («un desplegable para elegir el grupo», «confirmar ' +
      'que se borra», «tabla con filtros»). Devuelve los mejores candidatos con su selector, cuándo usarlo y cuándo no, ' +
      'cómo importarlo, sus entradas y un ejemplo. Úsalo para CADA pieza antes de escribirla: no inventes componentes ni ' +
      'uses PrimeNG a pelo si existe su sc-*.',
    inputSchema: {
      type: 'object',
      properties: {
        consulta: { type: 'string', description: 'Lo que necesitas, en tus palabras (español o inglés).' },
        max: { type: 'integer', minimum: 1, maximum: 5, description: 'Cuántos candidatos (por defecto 3).' },
      },
      required: ['consulta'],
      additionalProperties: false,
    },
    annotations: { title: 'Buscar componente', ...SOLO_LECTURA },
  },
  {
    name: 'componente',
    title: 'Ficha completa de un componente',
    description:
      'La ficha entera de un componente: todas sus entradas y salidas con tipo y valor por defecto, los valores que admite ' +
      'cada opción, sus ejemplos de código y las decisiones que lo afectan. Úsalo cuando ya sabes qué componente vas a usar.',
    inputSchema: {
      type: 'object',
      properties: { nombre: { type: 'string', description: 'Selector o nombre: «sc-select», «select», «Select».' } },
      required: ['nombre'],
      additionalProperties: false,
    },
    annotations: { title: 'Ficha de un componente', ...SOLO_LECTURA },
  },
  {
    name: 'patron',
    title: 'Patrones y recetas',
    description:
      'Las recetas ya decididas del producto y la guía de textos. Sin nombre, la lista. Con nombre, la receta entera con ' +
      'las decisiones que la sostienen: «barra-de-guardar», «toast», «modales», «dialogo-destructivo», «lo-que-falta», ' +
      '«tooltips», «iconos», «tablas-y-listados», «agrupacion», «textos» (tono, glosario, puntuación)… También acepta una ' +
      'pregunta libre («¿dónde va el resultado de guardar?») y busca en las decisiones.',
    inputSchema: {
      type: 'object',
      properties: { nombre: { type: 'string', description: 'Clave de la receta o pregunta libre. Vacío: la lista.' } },
      additionalProperties: false,
    },
    annotations: { title: 'Patrones y recetas', ...SOLO_LECTURA },
  },
  {
    name: 'plantilla',
    title: 'Plantilla de página',
    description:
      'El molde de página del Supervisor: los arquetipos (lista, editor, editor con resultado, hub, lectura, formulario con ' +
      'índice…), qué los decide y el esqueleto real de una pantalla que lo usa. Sin tipo, la lista y el mapa de composición ' +
      '(barra, título, lienzo, formularios).',
    inputSchema: {
      type: 'object',
      properties: { tipo: { type: 'string', description: '«list», «editor», «resultado», «hub», «reading», «with-panel», «rail».' } },
      additionalProperties: false,
    },
    annotations: { title: 'Plantilla de página', ...SOLO_LECTURA },
  },
  {
    name: 'tokens',
    title: 'Tokens del Design System',
    description:
      'Los tokens --sc-* reales con su uso y su valor en claro y en oscuro: color por rol (superficie, estado, texto, borde, ' +
      'icono), espaciado, radios, tipografía (las 14 clases .sc-text-*) y sombras. Nunca escribas un color, un tamaño de ' +
      'letra ni un espacio con un número: pide aquí el token.',
    inputSchema: {
      type: 'object',
      properties: {
        grupo: {
          type: 'string',
          enum: ['color', 'superficie', 'estado', 'texto', 'borde', 'icono', 'espaciado', 'radio', 'tipografia', 'sombra', 'todos'],
          description: 'Qué familia (por defecto, color).',
        },
        buscar: { type: 'string', description: 'Filtra por palabra: «peligro», «tarjeta», «placeholder»…' },
      },
      additionalProperties: false,
    },
    annotations: { title: 'Tokens', ...SOLO_LECTURA },
  },
  {
    name: 'validar',
    title: 'Validar código',
    description:
      'Revisa código de pantalla (plantilla Angular, SCSS/CSS o un componente .ts con su template y styles) contra el Design ' +
      'System y dice cada fallo con su línea, qué usar en su lugar y de dónde sale la regla: colores a mano, tokens que no ' +
      'existen, PrimeNG a pelo donde hay sc-*, componentes o entradas inventados, iconos, tooltips, tipografía, espaciado y ' +
      'textos. Llámalo SIEMPRE sobre el código final antes de darlo, y corrige hasta que no queden errores.',
    inputSchema: {
      type: 'object',
      properties: {
        codigo: { type: 'string', description: 'El código a revisar.' },
        fichero: { type: 'string', description: 'Opcional: el nombre del fichero (ayuda en algún caso, como app.component.html).' },
      },
      required: ['codigo'],
      additionalProperties: false,
    },
    annotations: { title: 'Validar código', ...SOLO_LECTURA },
  },
];

// ── Utilidades de texto ────────────────────────────────────────────────────────────────────────

const urlFicha = (d: Datos, c: Componente) => (c.ficha ? `${d.sitio}/#/components/${c.ficha}` : null);
const REPO_DOCS = 'https://github.com/smartcontact-hub/smartcontact-ui/blob/main/docs';
const urlDecision = (dd: Decision) =>
  dd.lineaHistorial ? `${REPO_DOCS}/DECISIONS-HISTORIAL.md?plain=1#L${dd.lineaHistorial}` : `${REPO_DOCS}/DECISIONS.md?plain=1#L${dd.linea}`;

function buscarComponente(d: Datos, nombre: string): Componente | undefined {
  const n = normal(nombre.trim()).replace(/^<|>$/g, '');
  return (
    d.componentes.find((c) => normal(c.selector) === n) ??
    d.componentes.find((c) => normal(c.selector) === `sc-${n}`) ??
    d.componentes.find((c) => normal(c.titulo) === n || c.ficha === n) ??
    d.componentes.find((c) => normal(c.selector).replace(/-/g, '') === `sc${n.replace(/[-\s]/g, '')}`)
  );
}

function filasQueNombran(d: Datos, selector: string) {
  return d.bifurcaciones.filter((f) => `${f.usa} ${f.noUses}`.includes(selector));
}

function decisionesQueNombran(d: Datos, selector: string, max = 4) {
  const re = new RegExp('`<?' + selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[\\s>`]');
  return d.decisiones.filter((x) => re.test(x.titulo) || re.test(x.decision)).slice(0, max);
}

function entradasEnTabla(c: Componente, todas = false) {
  const lista = todas ? c.entradas : c.entradas.filter((e) => e.c !== 'output').slice(0, 14);
  const l = ['| Nombre | Clase | Tipo | Por defecto | Qué hace |', '|---|---|---|---|---|'];
  for (const e of lista) {
    const ops = c.opciones[e.n];
    const tipo = ops ? ops.map((o) => `'${o}'`).join(' \\| ') : e.t.replace(/\|/g, '\\|');
    const clase = e.c === 'output' ? 'salida' : e.c === 'model' ? 'dos sentidos' : 'entrada';
    l.push(`| \`${e.n}\`${e.r ? ' (obligatoria)' : ''} | ${clase} | \`${tipo}\` | ${e.d ? `\`${e.d}\`` : ''} | ${(e.q ?? '').replace(/\|/g, '\\|')} |`);
  }
  if (!todas) {
    const salidas = c.entradas.filter((e) => e.c === 'output').map((e) => `\`(${e.n})\``);
    const quedan = c.entradas.filter((e) => e.c !== 'output').length - lista.length;
    if (salidas.length) l.push('', `Salidas: ${salidas.join(', ')}.`);
    if (quedan > 0) l.push('', `Y ${quedan} entradas más: herramienta \`componente\` con «${c.selector}».`);
  }
  return l.join('\n');
}

function cabeceraComponente(d: Datos, c: Componente) {
  const l = [`## \`<${c.selector}>\` · ${c.titulo}`, ''];
  if (c.retirado) l.push(`**RETIRADO.** ${c.retirado}`, '');
  l.push(`- **Estado**: ${c.estado === 'ready' ? 'listo' : c.estado === 'experimental' ? 'experimental (en uso, la API puede moverse)' : c.estado}`);
  if (c.cuando) l.push(`- **Cuándo**: ${c.cuando}`);
  if (c.que) l.push(`- **Qué es**: ${c.que}`);
  if (c.alternativas.length) l.push(`- **Alternativas**: ${c.alternativas.map((a) => `\`${a}\``).join(', ')}`);
  const filas = filasQueNombran(d, c.selector);
  for (const f of filas.slice(0, 4)) l.push(`- **Para «${f.quieres}»** usa ${f.usa}. No: ${f.noUses}. (${f.sostiene})`);
  if (c.importar) l.push('', '```ts', c.importar, '```');
  const url = urlFicha(d, c);
  if (url) l.push('', `Ficha con ejemplos vivos: ${url}`);
  return l.join('\n');
}

// ── Las herramientas ───────────────────────────────────────────────────────────────────────────

function guia({ datos: d }: Contexto) {
  const l = [
    `# Design System de SmartContact (${d.paquete} ${d.version}, generado el ${d.generado})`,
    '',
    'Angular con PrimeNG debajo: las pantallas se componen con los componentes `sc-*` del DS, los colores y medidas salen ' +
      'de tokens `--sc-*` y el texto de pantalla lleva una de las 14 clases `.sc-text-*`. Lo usan supervisores, agentes y ' +
      'el equipo de posventa de un contact center: escritorio primero (mínimo 1024), denso donde se escanea, con aire donde ' +
      'se rellena.',
    '',
    '## Flujo',
    '',
    '1. **Molde**: `plantilla` para el arquetipo de página (lista, editor, hub…) y su esqueleto real.',
    '2. **Piezas**: `buscar_componente` para cada necesidad y `componente` para su API entera. Nunca un `sc-*` inventado, ' +
      'ni una entrada que no esté en su ficha, ni PrimeNG a pelo si existe su `sc-*`.',
    '3. **Comportamiento**: `patron` para lo ya decidido (barra de guardar, toasts, modales, lo que falta, tablas) y ' +
      '`patron` con «textos» para el tono y el glosario.',
    '4. **Estilo**: `tokens` para color, espacio, radio y tipografía. Ni un hex, ni un px de espaciado, ni un `font-size`.',
    '5. **Validar**: `validar` sobre el código final; corrige y vuelve a validar hasta que no quede ningún error.',
    '',
    '## La barra de calidad (patrones)',
    '',
    ...d.patrones.map((p) => `- **${p.titulo}.** ${p.aplica} Evita: ${p.evita}`),
    '',
    '## Composición',
    '',
    ...d.plantillas.mapa.map((m) => `- **${m.pieza}**: ${m.regla}`),
    '',
    '## Textos',
    '',
    ...d.textos.glosario.filter((g) => g.noDice.length).map((g) => `- Se dice «${g.dice.join('» / «')}», nunca «${g.noDice.join('» ni «')}».`),
    '- Lo que nombra (títulos, botones, tooltips) va sin punto final; la ayuda bajo un campo, con punto.',
    '- Una confirmación pregunta qué y a quién («¿Eliminar el grupo «Ventas»?») y su botón repite el verbo, nunca «Confirmar».',
    '- Mayúscula solo al principio. Sin subtítulos de relleno.',
    '',
    `Las reglas salen del repositorio (fichas de sc-docs, AGENTS.md y ${d.decisiones.length} decisiones) y se regeneran con cada publicación de la doc: ${d.sitio}`,
  ];
  return l.join('\n');
}

function buscarComponenteTool({ datos: d }: Contexto, args: Args) {
  const consulta = String(args.consulta ?? '').trim();
  if (!consulta) return { texto: 'Falta `consulta`: di qué necesitas («elegir una opción de una lista larga»).', error: true };
  const max = Math.min(5, Math.max(1, Number(args.max) || 3));
  const q = palabras(consulta);
  const exacto = buscarComponente(d, consulta);
  const puntuados = d.componentes
    .map((c) => ({ c, p: puntuarComponente(c, q, d) + (c === exacto ? 100 : 0) }))
    .filter((x) => x.p > 0)
    .sort((a, b) => b.p - a.p)
    .slice(0, max);
  if (!puntuados.length) {
    return {
      texto:
        `Nada del DS casa con «${consulta}». Prueba con otras palabras (qué hace la pieza, no cómo se ve) o pide la lista: ` +
        `${d.componentes.filter((c) => c.estado !== 'deprecated').map((c) => `\`${c.selector}\``).join(', ')}.`,
    };
  }
  const l = [`# Componentes para «${consulta}»`, ''];
  for (const { c } of puntuados) {
    l.push(cabeceraComponente(d, c), '', entradasEnTabla(c));
    const ej = c.ejemplos.find((e) => e.titulo !== 'Playground') ?? c.ejemplos[0];
    if (ej) l.push('', `Ejemplo («${ej.titulo}»):`, '', '```html', ej.codigo, '```');
    l.push('', '---', '');
  }
  return { texto: l.join('\n') };
}

function componenteTool({ datos: d }: Contexto, args: Args) {
  const nombre = String(args.nombre ?? '');
  const c = buscarComponente(d, nombre);
  if (!c) return { texto: `No hay ningún componente «${nombre}» en el DS. Usa \`buscar_componente\` con lo que necesitas.`, error: true };
  const l = [cabeceraComponente(d, c), '', '### Entradas y salidas', '', entradasEnTabla(c, true)];
  if (c.ejemplos.length) {
    l.push('', '### Ejemplos');
    for (const e of c.ejemplos) l.push('', `**${e.titulo}**`, '', '```html', e.codigo, '```');
  }
  const dds = decisionesQueNombran(d, c.selector);
  if (dds.length) {
    l.push('', '### Decisiones que lo afectan (de la más nueva)');
    for (const x of dds) l.push(`- **${x.id}** (${x.fecha}) ${x.titulo}${x.enmienda ? ` _(${x.enmienda})_` : ''}`);
  }
  return { texto: l.join('\n') };
}

function decisionEnTexto(x: Decision, completa = true) {
  const l = [`### ${x.id} · ${x.fecha} — ${x.titulo}`];
  if (x.enmienda) l.push('', `> ${x.enmienda}`);
  if (completa && x.decision) l.push('', x.decision);
  l.push('', urlDecision(x));
  return l.join('\n');
}

function textos({ datos: d }: Contexto) {
  const copy = d.patrones.find((p) => p.clave === 'copy');
  const l = ['# Textos de pantalla', ''];
  if (copy) l.push(`**${copy.titulo}.** ${copy.aplica}`, '', `Evita: ${copy.evita}`, '', copy.yaLoTienes, '');
  l.push(`## Glosario (contado en ${d.textos.contados} textos del Supervisor)`, '');
  for (const g of d.textos.glosario) {
    const usos = Object.entries(g.usos).map(([w, n]) => `${w} ${n}`).join(', ');
    l.push(`- Se dice **${g.dice.join(' / ') || '—'}**${g.noDice.length ? `, nunca ${g.noDice.map((w) => `«${w}»`).join(' ni ')}` : ''} (${usos}).`);
  }
  l.push('', '## Etiquetas comunes (clave de traducción → texto)', '');
  l.push(d.textos.comunes.map((c) => `\`${c.clave}\` «${c.texto}»`).join(' · '));
  l.push('', '## Frases que ya decidió una decisión', '');
  const vistas = new Set<string>();
  for (const f of d.textos.frases) {
    if (vistas.has(f.frase)) continue;
    vistas.add(f.frase);
    l.push(`- «${f.frase}» — ${f.dd}: ${f.titulo}`);
  }
  l.push('', 'Las pantallas se escriben con claves de traducción (`\'clave\' | translate`) en español, inglés, francés y portugués; un prototipo puede llevar el texto en español directamente.');
  return l.join('\n');
}

function patronTool(ctx: Contexto, args: Args) {
  const { datos: d } = ctx;
  const nombre = String(args.nombre ?? '').trim();
  if (!nombre) {
    const l = ['# Patrones y recetas', '', '## Recetas (pídelas por su clave)', ''];
    for (const r of d.recetas) l.push(`- \`${r.clave}\`: ${r.titulo}. ${r.resumen}`);
    l.push('- `textos`: tono, glosario contado, puntuación y frases ya decididas.');
    l.push('', '## Patrones de pantalla (la barra de calidad)', '');
    for (const p of d.patrones) l.push(`- \`${p.clave}\`: ${p.titulo}`);
    l.push('', `También puedes preguntar en libre: se busca en ${d.indice.length} temas del índice y ${d.decisiones.length} decisiones.`);
    return { texto: l.join('\n') };
  }
  const n = normal(nombre).replace(/\s+/g, '-');
  if (/^(texto|textos|copy|copys|tono|glosario|microcopy|redaccion)$/.test(n)) return { texto: textos(ctx) };
  const receta = d.recetas.find((r) => r.clave === n || normal(r.titulo) === normal(nombre));
  if (receta) {
    const l = [`# ${receta.titulo}`, '', receta.resumen, ''];
    const filas = receta.filas.map((i) => d.bifurcaciones[i]);
    if (filas.length) {
      l.push('## Qué usar', '');
      for (const f of filas) l.push(`- **${f.quieres}** → ${f.usa}. No: ${f.noUses}. (${f.sostiene})`);
      l.push('');
    }
    l.push('## Lo decidido', '');
    for (const id of receta.dd) {
      const x = d.decisiones.find((y) => y.id === id);
      if (x) l.push(decisionEnTexto(x), '');
    }
    return { texto: l.join('\n') };
  }
  const patron = d.patrones.find((p) => p.clave === n || normal(p.titulo) === normal(nombre));
  if (patron) return { texto: [`# ${patron.titulo}`, '', `**Aplica.** ${patron.aplica}`, '', `**Evita.** ${patron.evita}`, '', `**Ya lo tienes.** ${patron.yaLoTienes}`, '', patron.url].join('\n') };

  // Pregunta libre: patrones, filas de la tabla, temas del índice y decisiones.
  const q = palabras(nombre);
  const pats = d.patrones.map((p) => ({ p, s: puntuarTexto(q, [p.titulo, 3], [p.aplica, 2], [p.evita, 1]) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s).slice(0, 2);
  const filas = d.bifurcaciones.map((f) => ({ f, s: puntuarTexto(q, [f.quieres, 3], [f.usa, 1]) })).filter((x) => x.s > 1).sort((a, b) => b.s - a.s).slice(0, 5);
  const porDd = new Map<string, number>();
  for (const t of d.indice) {
    const s = puntuarTexto(q, [t.tema, 2]);
    if (s > 1) for (const id of t.dd) porDd.set(id, (porDd.get(id) ?? 0) + s);
  }
  for (const x of d.decisiones) {
    const s = puntuarTexto(q, [x.titulo, 3], [x.decision, 1]);
    if (s > 1) porDd.set(x.id, (porDd.get(x.id) ?? 0) + s);
  }
  const dds = [...porDd.entries()].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([id]) => d.decisiones.find((x) => x.id === id)).filter((x): x is Decision => !!x);
  if (!pats.length && !filas.length && !dds.length) {
    return { texto: `Nada decidido casa con «${nombre}». Pide la lista con \`patron\` sin nombre.` };
  }
  const l = [`# Lo decidido sobre «${nombre}»`, ''];
  for (const { p } of pats) l.push(`**${p.titulo}.** ${p.aplica} Evita: ${p.evita}`, '');
  if (filas.length) {
    l.push('## Qué usar', '');
    for (const { f } of filas) l.push(`- **${f.quieres}** → ${f.usa}. No: ${f.noUses}. (${f.sostiene})`);
    l.push('');
  }
  if (dds.length) {
    l.push('## Decisiones', '');
    dds.forEach((x, i) => l.push(decisionEnTexto(x, i < 2), ''));
  }
  return { texto: l.join('\n') };
}

function plantillaTool({ datos: d }: Contexto, args: Args) {
  const tipo = normal(String(args.tipo ?? '').trim()).replace(/^page__inner--?/, '');
  const arq = d.plantillas.arquetipos;
  if (!tipo) {
    const l = ['# Plantillas de página', '', 'Cada página declara su arquetipo en la plantilla (`<div class="page__inner page__inner--list">`): el ancho deja de ser un número suelto y pasa a ser una afirmación sobre el tipo de página.', ''];
    for (const a of arq) l.push(`- \`${a.nombre}\` (\`.${a.clase}\`): ${a.que}${a.pantallas ? ` ${a.pantallas} pantallas lo usan.` : ''}`);
    l.push('', '## Mapa de composición', '');
    for (const m of d.plantillas.mapa) l.push(`- **${m.pieza}**: ${m.regla}`);
    return { texto: l.join('\n') };
  }
  const alias: Record<string, string> = { lista: 'list', listado: 'list', formulario: 'editor', ficha: 'rail', ajustes: 'rail', lectura: 'reading', panel: 'with-panel', 'con-panel': 'with-panel', indice: 'rail' };
  const a = arq.find((x) => x.nombre === tipo || x.nombre === alias[tipo]);
  if (!a) return { texto: `No hay arquetipo «${tipo}». Los que hay: ${arq.map((x) => `\`${x.nombre}\``).join(', ')}.`, error: true };
  const l = [`# Plantilla «${a.nombre}» (\`.${a.clase}\`)`, '', a.que, ''];
  if (a.ejemplo) {
    l.push(`La pantalla real más corta que lo usa: \`${a.ejemplo.fichero}\` (${a.ejemplo.lineas} líneas). Su principio:`, '', '```html', a.ejemplo.codigo, '```', '');
  }
  l.push('## Lo que rodea a toda página', '');
  for (const m of d.plantillas.mapa) l.push(`- **${m.pieza}**: ${m.regla}`);
  return { texto: l.join('\n') };
}

const GRUPOS_COLOR: Record<string, string[]> = {
  superficie: ['superficie'],
  estado: ['estado', 'info', 'éxito', 'aviso', 'peligro', 'violeta', 'acento', 'marca', 'secundario', 'utilidad'],
  texto: ['texto'],
  borde: ['borde'],
  icono: ['icono'],
};

function tokensTool({ datos: d }: Contexto, args: Args) {
  const grupo = String(args.grupo ?? 'color');
  const q = palabras(String(args.buscar ?? ''));
  const filtra = <T,>(xs: T[], texto: (x: T) => string) => (q.length ? xs.filter((x) => puntuarTexto(q, [texto(x), 1]) > 0) : xs);
  const l: string[] = [];
  const tk = d.tokens;
  if (['color', 'superficie', 'estado', 'texto', 'borde', 'icono', 'todos'].includes(grupo)) {
    const familias = grupo === 'color' || grupo === 'todos' ? null : GRUPOS_COLOR[grupo];
    const lista = filtra(tk.semanticos.filter((t) => !familias || familias.includes(t.grupo)), (t) => `${t.token} ${t.uso} ${t.no ?? ''} ${t.grupo}`);
    l.push('# Color por rol', '', 'Pide el ROL, nunca un color de paleta (`--sc-color-*`): el rol voltea solo en oscuro.', '', '| Token | Grupo | Para qué | Claro | Oscuro |', '|---|---|---|---|---|');
    for (const t of lista) l.push(`| \`${t.token}\` | ${t.grupo} | ${t.uso}${t.no ? ` ${t.no}` : ''}${t.dd ? ` (${t.dd})` : ''} | ${t.claro} | ${t.oscuro} |`);
    l.push('');
  }
  if (grupo === 'espaciado' || grupo === 'todos') {
    l.push('# Espaciado', '', 'Una escala 14-base (en rem). Lo que va junto se separa menos: 7 entre etiqueta y control, 14 entre hermanos, 28 entre grupos.', '');
    l.push(filtra(tk.espaciado, (t) => t.token).map((t) => `\`var(${t.token})\` ${t.px} px`).join(' · '), '');
  }
  if (grupo === 'radio' || grupo === 'todos') {
    l.push('# Radios', '', filtra(tk.radios, (t) => t.token).map((t) => `\`var(${t.token})\` ${t.px} px`).join(' · '), '');
  }
  if (grupo === 'tipografia' || grupo === 'todos') {
    l.push('# Tipografía: las 14 clases', '', 'El texto de la página lleva una de estas clases; nunca `font-size` ni `font-weight` sueltos (el peso 500 no existe). Dentro de un `sc-*` no se pone: se mueve su token.', '', '| Clase | Tamaño | Interlineado | Peso |', '|---|---|---|---|');
    for (const t of filtra(tk.texto, (t) => t.clase)) l.push(`| \`.${t.clase}\` | ${t.tamano} px | ${t.interlineado} px | ${t.peso} |`);
    l.push('');
  }
  if (grupo === 'sombra' || grupo === 'todos') {
    l.push('# Sombras', '', ...filtra(tk.sombras, (t) => t.token).map((t) => `- \`${t.token}\`: ${t.valor}`), '');
  }
  if (!l.length) return { texto: `Grupo desconocido «${grupo}».`, error: true };
  return { texto: l.join('\n') };
}

function validarTool(ctx: Contexto, args: Args) {
  const codigo = String(args.codigo ?? '');
  if (!codigo.trim()) return { texto: 'Falta `codigo`.', error: true };
  if (codigo.length > 200_000) return { texto: 'El código pasa de 200 000 caracteres: valídalo por ficheros.', error: true };
  const hallazgos = validar(codigo, ctx.ix, String(args.fichero ?? ''));
  const errores = hallazgos.filter((h) => h.gravedad === 'error');
  const avisos = hallazgos.filter((h) => h.gravedad === 'aviso');
  const lineas = codigo.split('\n').length;
  const l = [
    errores.length || avisos.length
      ? `**${errores.length} ${errores.length === 1 ? 'error' : 'errores'} y ${avisos.length} ${avisos.length === 1 ? 'aviso' : 'avisos'}** en ${lineas} líneas.${errores.length ? ' Corrige los errores y vuelve a validar.' : ''}`
      : `**Sin errores ni avisos** en ${lineas} líneas.`,
    '',
  ];
  const MAX = 60;
  const pinta = (titulo: string, hs: typeof hallazgos) => {
    if (!hs.length) return;
    l.push(`## ${titulo}`, '');
    hs.slice(0, MAX).forEach((h, i) => {
      l.push(`${i + 1}. **L${h.linea}** · \`${h.regla}\` · \`${h.fragmento.replace(/`/g, "'")}\``, `   ${h.mensaje}${h.usa ? ` **Usa:** ${h.usa}` : ''} _(${h.fuente})_`);
    });
    if (hs.length > MAX) l.push(`…y ${hs.length - MAX} más del mismo tipo.`);
    l.push('');
  };
  pinta('Errores', errores);
  pinta('Avisos', avisos);
  l.push(`Mira: ${LO_QUE_MIRA}.`, '', `No puede ver: ${LO_QUE_NO_MIRA}.`);
  return { texto: l.join('\n') };
}

export function ejecutar(nombre: string, args: Args, ctx: Contexto): { texto: string; error?: boolean } {
  switch (nombre) {
    case 'guia':
      return { texto: guia(ctx) };
    case 'buscar_componente':
      return buscarComponenteTool(ctx, args);
    case 'componente':
      return componenteTool(ctx, args);
    case 'patron':
      return patronTool(ctx, args);
    case 'plantilla':
      return plantillaTool(ctx, args);
    case 'tokens':
      return tokensTool(ctx, args);
    case 'validar':
      return validarTool(ctx, args);
    default:
      return { texto: `No hay ninguna herramienta «${nombre}».`, error: true };
  }
}

/** Las instrucciones del servidor (lo primero que lee el cliente; las 512 primeras letras se sostienen solas). */
export const INSTRUCCIONES =
  'Design System de SmartContact (Angular + PrimeNG; componentes sc-*, tokens --sc-*). Para crear o revisar UI: 1) llama ' +
  'a `guia`; 2) `plantilla` para el molde de página; 3) `buscar_componente` y `componente` para cada pieza (nunca ' +
  'inventes un sc-* ni una entrada, ni uses PrimeNG a pelo si hay sc-*); 4) `tokens` para color, espacio y letra (ni un ' +
  'hex ni un px); 5) `validar` el código final y corrige hasta 0 errores. Textos en español, sin relleno.\n\n' +
  '`patron` trae lo ya decidido en el producto (barra de guardar, toasts, modales, campos obligatorios, tablas, textos). ' +
  'Todo sale del repositorio del DS y se regenera con cada publicación de su documentación.';
