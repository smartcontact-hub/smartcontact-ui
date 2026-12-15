#!/usr/bin/env node
/**
 * ds-mcp · LO QUE SABE EL MCP DEL DESIGN SYSTEM, sacado del repo en cada build de sc-docs.
 *
 * Por qué existe: el DS ya está escrito para agentes (las fichas de `docs-ia.mjs`, los patrones, la tabla «Quieres… /
 * Usa / No uses» de AGENTS.md, las decisiones), pero solo llega a un agente que trabaja DENTRO del repo o que instala el
 * paquete. Un agente de fuera (un chat con un conector MCP) no lo ve, y los gates que hacen cumplir las reglas solo
 * miran ficheros del repo, no un trozo de código pegado. El Worker de `workers/ds-mcp/` sirve esto como herramientas
 * (buscar un componente, un patrón, los tokens, validar código) y lee este JSON de la doc publicada, como lee
 * «Pregunta a la IA» sus fichas: nunca va por detrás del código y publicar la doc lo pone al día sin tocar el Worker.
 *
 * Qué escribe (no se commitea: sale en cada build, junto a las fichas):
 *   projects/sc-docs/public/ia/ds-mcp.json
 *
 * De dónde sale cada parte, sin copiar nada a mano:
 *   componentes   `_component-api.json` (contrato, estado, cuándo, qué envuelve) + las fichas `ia/<ficha>.md` (qué es,
 *                 importar, opciones del Playground y el código de sus stories)
 *   bifurcaciones AGENTS.md, la tabla «Bifurcaciones al componer»
 *   patrones      la página Fundamentos → Patrones (`es.json` de sc-docs)
 *   decisiones    docs/DECISIONS-HISTORIAL.md: cada DD con su «Decisión» y, si la hay, su enmienda; y de
 *                 docs/DECISIONS.md (lo que manda hoy, DD-288) el índice temático y la línea de cada DD
 *   recetas       RECETAS, abajo: QUÉ decisiones y filas forman cada receta (la elección es editorial; el texto, del repo)
 *   textos        el patrón de copy, las frases que ya decidió una DD, y el glosario CONTADO en el `es.json` del
 *                 Supervisor (qué verbo se usa y cuál nunca)
 *   plantillas    los arquetipos de `_page.scss` del Supervisor, el «Mapa de composición» de AGENTS.md y, por cada
 *                 arquetipo, la plantilla real más corta que lo declara
 *   tokens        las capas de `design-tokens` resueltas a su valor en claro y en oscuro, con el rol de
 *                 `_semantic-docs.json`; la escala de espaciado, los radios y las 14 clases `.sc-text-*`
 *   iconos        `sc-icon-meanings.ts` (concepto → icono, reservados), las tallas y los nombres de Material
 *   validador     lo que necesitan las reglas de `workers/ds-mcp/src/validar.ts`: todos los tokens, los selectores del
 *                 DS y del Supervisor, y qué nativo de PrimeNG tiene su `sc-*` (y cuántas veces lo usa el Supervisor
 *                 a pelo, que decide si avisar o cortar)
 *
 *   node scripts/ds-mcp-datos.mjs          # genera las fichas (docs-ia) y escribe ia/ds-mcp.json
 *   (docs-ia.mjs lo llama solo al escribir la web)
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const SITIO = 'https://sc-doc.pages.dev';
const leer = (r) => readFileSync(join(root, r), 'utf8');
const leerJson = (r) => JSON.parse(leer(r));

/** Texto en una línea, sin markdown de énfasis y recortado a `max` con «…». */
export function enUnaLinea(t, max = Infinity) {
  const s = String(t ?? '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s*\n\s*/g, ' ')
    .replace(/\*\*/g, '')
    .trim();
  return s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s;
}

// ── Tokens ─────────────────────────────────────────────────────────────────────────────────────

const CAPAS = 'projects/design-tokens/src/lib/styles/tokens/layers';
const sinComentariosCss = (t) => t.replace(/\/\*[\s\S]*?\*\//g, '');

/** `--sc-x: valor;` de un CSS, en orden (la última gana). */
export function declaraciones(css) {
  const mapa = new Map();
  for (const m of sinComentariosCss(css).matchAll(/(--sc-[a-z0-9-]+)\s*:\s*([^;}]+);/g)) mapa.set(m[1], m[2].trim());
  return mapa;
}

/** Sigue los `var(--sc-…)` hasta un valor final. Lo que no se resuelve se queda como está. */
export function resolver(valor, ...mapas) {
  let v = valor;
  for (let i = 0; i < 12 && /var\(--sc-/.test(v); i++) {
    v = v.replace(/var\((--sc-[a-z0-9-]+)(?:\s*,\s*([^()]+))?\)/g, (todo, nombre, respaldo) => {
      for (const m of mapas) if (m.has(nombre)) return m.get(nombre);
      return respaldo?.trim() ?? todo;
    });
  }
  return v.trim();
}

/** `0.875rem` → 14; `12px` → 12; lo demás, null. La escala del DS está en rem sobre 16 px. */
export function aPx(valor) {
  const calc = /^calc\(\s*(-?[\d.]+)\s*\/\s*16\s*\*\s*1rem\s*\)$/.exec(String(valor).trim());
  if (calc) return Number(calc[1]);
  const m = /^(-?[\d.]+)(rem|px)$/.exec(String(valor).trim());
  if (!m) return valor === '0' ? 0 : null;
  const n = Number(m[1]) * (m[2] === 'rem' ? 16 : 1);
  return Math.round(n * 100) / 100;
}

/** Hex de 3, 4, 6 u 8 cifras a 6 en minúscula (el alfa se descarta: basta para casar un color con su token). */
export function hexNormal(h) {
  let s = h.replace('#', '').toLowerCase();
  if (s.length === 3 || s.length === 4) s = [...s.slice(0, 3)].map((c) => c + c).join('');
  return s.length >= 6 ? `#${s.slice(0, 6)}` : null;
}

function datosTokens() {
  const ficheros = readdirSync(join(root, CAPAS)).filter((f) => f.endsWith('.css')).sort();
  const claro = new Map();
  const oscuro = new Map();
  for (const f of ficheros) {
    const decl = declaraciones(leer(join(CAPAS, f)));
    for (const [k, v] of decl) (f.startsWith('07-') ? oscuro : claro).set(k, v);
  }
  const enClaro = (n) => resolver(claro.get(n) ?? `var(${n})`, claro);
  const enOscuro = (n) => resolver(oscuro.get(n) ?? claro.get(n) ?? `var(${n})`, oscuro, claro);

  const docs = leerJson('projects/sc-docs/public/tokens/_semantic-docs.json');
  const semanticos = [
    ...docs.tokens.map((t) => ({ token: `--${t.token}`, grupo: t.familia, uso: t.uso, no: t.no ?? null, dd: t.dd ?? null })),
    ...['text', 'border', 'icon'].flatMap((tipo) =>
      docs.roles[tipo].map((r) => ({ token: r.token, grupo: { text: 'texto', border: 'borde', icon: 'icono' }[tipo], uso: r.rol, no: null, dd: null })),
    ),
  ].map((t) => ({ ...t, claro: enClaro(t.token), oscuro: enOscuro(t.token) }));

  const porPrefijo = (prefijo) =>
    [...claro.keys()].filter((k) => k.startsWith(prefijo)).map((k) => ({ token: k, valor: enClaro(k), px: aPx(enClaro(k)) }));
  const espaciado = porPrefijo('--sc-spacing-').filter((t) => !t.token.includes('-neg-'));
  const radios = porPrefijo('--sc-radius-').filter((t) => /--sc-radius-(none|xs|sm|md|lg|xl|2xl|full)$/.test(t.token));
  const sombras = [...claro.keys()]
    .filter((k) => /^--sc-(shadow|elevation)-/.test(k))
    .map((k) => ({ token: k, valor: enUnaLinea(enClaro(k), 160) }));

  // Las 14 clases de texto, con lo que valen de verdad (la cadena clase → rol → peldaño, resuelta).
  const tipo = sinComentariosCss(leer('projects/design-tokens/src/lib/styles/base/typography.css'));
  const texto = [];
  for (const bloque of tipo.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const clases = [...bloque[1].matchAll(/\.(sc-text-[a-z0-9-]+)/g)].map((m) => m[1]);
    for (const c of clases) {
      let e = texto.find((x) => x.clase === c);
      if (!e) texto.push((e = { clase: c }));
      for (const d of bloque[2].matchAll(/(font-size|line-height|font-weight)\s*:\s*([^;]+);/g)) {
        const v = resolver(d[2].trim(), claro);
        e[{ 'font-size': 'tamano', 'line-height': 'interlineado', 'font-weight': 'peso' }[d[1]]] = aPx(v) ?? v;
      }
    }
  }

  // Un hex a mano → qué rol tiene ese mismo color en claro (para sugerir el token en vez del número).
  const hexARoles = {};
  for (const t of semanticos) {
    const h = /^#[0-9a-f]{3,8}$/i.test(t.claro) ? hexNormal(t.claro) : null;
    if (h) (hexARoles[h] ??= []).push(t.token);
  }

  // Además de los de las capas, las propiedades que un componente del DS LEE con respaldo (`var(--sc-option-cards-gap,
  // …)`): son su API de estilo, y quien las fija en su pantalla no se está inventando un token.
  const ganchos = ficherosBajo('projects/ui-smartcontact/src/lib', ['.scss', '.css', '.ts']).flatMap((r) =>
    [...leer(r).matchAll(/var\(\s*(--sc-[a-z0-9-]+)\s*,/g)].map((m) => m[1]),
  );
  const todos = [...new Set([...claro.keys(), ...oscuro.keys(), ...ganchos])].sort();
  return { semanticos, espaciado, radios, sombras, texto: texto.filter((t) => t.tamano !== undefined), hexARoles, todos };
}

// ── Componentes ────────────────────────────────────────────────────────────────────────────────

/** Una sección `## Título` de una ficha, hasta la siguiente `## `. */
export function seccion(md, titulo) {
  const i = md.indexOf(`\n## ${titulo}\n`);
  if (i < 0) return '';
  const resto = md.slice(i + titulo.length + 5);
  const fin = resto.search(/\n## /);
  return (fin < 0 ? resto : resto.slice(0, fin)).trim();
}

/** Las stories de una ficha: título y su primer bloque de código. */
export function stories(md) {
  const sec = seccion(md, 'Stories');
  return [...sec.matchAll(/^### (.+)\n([\s\S]*?)(?=^### |(?![\s\S]))/gm)].map((m) => {
    const codigo = /```(?:html|ts)?\n([\s\S]*?)```/.exec(m[2]);
    return { titulo: m[1].trim(), codigo: codigo ? codigo[1].trim() : null };
  });
}

/** Las opciones cerradas del Playground: `- \`variant\` (primary | secondary): …` → { variant: [primary, secondary] }. */
export function opcionesDelPlayground(md) {
  const opciones = {};
  for (const m of seccion(md, 'Stories').matchAll(/^- `([\w.]+)` \(([^)]*\|[^)]*)\)/gm)) {
    opciones[m[1]] = m[2].split('|').map((s) => s.trim()).filter(Boolean);
  }
  return opciones;
}

const MAX_CODIGO = 900;

function datosComponentes(fichas) {
  const api = leerJson('projects/sc-docs/public/components/_component-api.json');
  const porTag = new Map(fichas.map((f) => [f.tag, f]));
  return api.components.map((c) => {
    const f = porTag.get(c.selector);
    const md = f?.md ?? '';
    const importar = /```ts\n([\s\S]*?)```/.exec(seccion(md, 'Importar'))?.[1].trim() ?? null;
    const ejemplos = stories(md)
      .filter((s) => s.codigo)
      .slice(0, 4)
      .map((s) => ({ titulo: s.titulo, codigo: s.codigo.length > MAX_CODIGO ? `${s.codigo.slice(0, MAX_CODIGO)}\n<!-- … sigue en la ficha -->` : s.codigo }));
    return {
      selector: c.selector,
      titulo: f?.titulo ?? c.name,
      ficha: f?.pagina ?? null,
      estado: c.estado,
      retirado: c.retirado ?? null,
      cuando: c.cuando ?? null,
      que: enUnaLinea(seccion(md, 'Qué es'), 600) || null,
      importar,
      envuelve: c.primengPrincipal ?? null,
      alternativas: c.relaciones?.alternativas ?? [],
      usosSupervisor: c.usosSupervisor ?? 0,
      entradas: (c.contrato ?? []).map((p) => ({
        n: p.nombre,
        c: p.clase,
        t: p.tipo,
        d: p.porDefecto ?? null,
        r: p.requerido || undefined,
        q: enUnaLinea(p.descripcion ?? p.nativo?.descripcion ?? '', 260) || null,
      })),
      opciones: opcionesDelPlayground(md),
      ejemplos,
    };
  });
}

// ── Reglas escritas: bifurcaciones, patrones, decisiones ──────────────────────────────────────

/** Celdas de una fila de tabla markdown, sin partir por `\|` escapado. */
const celdas = (fila) =>
  fila
    .replace(/\\\|/g, '\uE000')
    .split('|')
    .slice(1, -1)
    .map((c) => c.replace(/\uE000/g, '|').trim());

/** La tabla «Quieres… / Usa / No uses / Lo sostiene» de AGENTS.md. */
export function bifurcaciones(agents) {
  const i = agents.indexOf('**Bifurcaciones al componer**');
  if (i < 0) throw new Error('AGENTS.md ya no tiene la tabla «Bifurcaciones al componer»');
  const filas = [];
  for (const linea of agents.slice(i).split('\n').slice(1)) {
    if (!linea.startsWith('|')) {
      if (filas.length) break;
      continue;
    }
    const [quieres, usa, noUses, sostiene] = celdas(linea);
    if (!quieres || quieres === 'Quieres…' || /^-+$/.test(quieres)) continue;
    filas.push({ quieres, usa, noUses, sostiene });
  }
  return filas;
}

/** El «Mapa de composición» de AGENTS.md: cada viñeta, con su nombre. */
export function mapaDeComposicion(agents) {
  const i = agents.indexOf('**Mapa de composición**');
  const fin = agents.indexOf('**Bifurcaciones al componer**');
  if (i < 0 || fin < 0) return [];
  return [...agents.slice(i, fin).matchAll(/^- \*\*([^*]+)\*\*:?\s*([\s\S]*?)(?=^- \*\*|(?![\s\S]))/gm)].map((m) => ({
    pieza: m[1].replace(/:$/, '').trim(),
    regla: enUnaLinea(m[2], 900),
  }));
}

function datosPatrones() {
  const es = leerJson('projects/sc-docs/public/assets/i18n/es.json');
  const p = es.fundamentos.patterns;
  const rutas = Object.fromEntries(
    [...leer('projects/sc-docs/src/app/pages/patrones/patrones-datos.ts').matchAll(/clave: '(\w+)'[^}]*ruta: '([\w-]+)'/g)].map((m) => [m[1], m[2]]),
  );
  return Object.entries(p.principles).map(([clave, pr]) => ({
    clave,
    titulo: pr.title,
    aplica: enUnaLinea(pr.apply),
    evita: enUnaLinea(pr.avoid),
    yaLoTienes: enUnaLinea(pr.have),
    url: `${SITIO}/#/fundamentos/patrones${rutas[clave] ? `/${rutas[clave]}` : ''}`,
  }));
}

const MAX_DECISION = 2200;

/** Cada DD: título, fecha, su «Decisión» (recortada) y la nota de enmienda o sustitución si la lleva. */
/**
 * Cada DD del historial (`md`). `lineaHistorial` es la línea de su entrada entera; `linea`, la de su fila en lo que manda
 * hoy (`vigentes`, DD-288), que es a donde enlazaba el Worker antes de leer `lineaHistorial`: un Worker sin volver a
 * desplegar sigue llevando a la decisión, aunque sea a su línea y no a su entrada.
 */
export function decisiones(md, vigentes = '') {
  const filaDe = lineasEnVigentes(vigentes);
  const cabeceras = [...md.matchAll(/^## (DD-\d+) · (\d{4}-\d{2}-\d{2}) — (.+)$/gm)];
  return cabeceras.map((m, i) => {
    const texto = md.slice(m.index, cabeceras[i + 1]?.index ?? md.length);
    const enmienda = /^> \*\*(?:Enmendada|Sustituida|Retirada|Corregida)[^\n]*(?:\n>[^\n]*)*/m.exec(texto)?.[0];
    const dec = /\*\*Decisión\*\*\s*·\s*([\s\S]*?)(?=\n\*\*(?:Razón|Descartadas|Consecuencias)\*\*|\n---|(?![\s\S]))/.exec(texto)?.[1] ?? '';
    const decision = dec.trim();
    return {
      id: m[1],
      fecha: m[2],
      titulo: m[3].trim(),
      enmienda: enmienda ? enUnaLinea(enmienda.replace(/^>\s?/gm, ''), 400) : null,
      decision: decision.length > MAX_DECISION ? `${decision.slice(0, MAX_DECISION).trimEnd()}…` : decision,
      linea: filaDe.get(m[1]) ?? 1,
      lineaHistorial: md.slice(0, m.index).split('\n').length,
    };
  });
}

/** `DD-N → línea` de su fila en `DECISIONS.md`: la última celda en el índice, la primera en «El resto». */
function lineasEnVigentes(md) {
  const filas = new Map();
  md.split('\n').forEach((l, i) => {
    if (!l.startsWith('|')) return;
    const c = celdas(l);
    const suya = c.length === 2 ? c[1] : /^DD-\d+$/.test(c[0]) ? c[0] : '';
    for (const d of suya.matchAll(/DD-\d+/g)) if (!filas.has(d[0])) filas.set(d[0], i + 1);
  });
  return filas;
}

/** El índice temático de DECISIONS.md: «tema → DD». */
export function indiceTematico(md) {
  const i = md.indexOf('**Índice temático');
  if (i < 0) return [];
  const filas = [];
  for (const linea of md.slice(i).split('\n')) {
    const l = linea.replace(/^>\s?/, '');
    if (!l.startsWith('|')) {
      if (filas.length) break;
      continue;
    }
    const c = celdas(l);
    if (c.length < 2 || c[0] === 'Tema' || /^-+$/.test(c[0])) continue;
    filas.push({ tema: c[0], dd: [...c[1].matchAll(/DD-\d+/g)].map((m) => m[0]) });
  }
  return filas;
}

/**
 * Las recetas que se piden por nombre. La ELECCIÓN de qué decisiones y filas forman cada una es lo único escrito aquí;
 * el texto sale del historial de decisiones, de AGENTS.md y de los patrones en cada build. Una DD que desaparece lo dice el test.
 */
export const RECETAS = [
  {
    clave: 'barra-de-guardar',
    titulo: 'La barra de guardar de un editor',
    resumen: 'Qué botones lleva la barra de arriba de un editor, cuándo salen y dónde se cuenta el resultado.',
    dd: ['DD-273', 'DD-277', 'DD-260', 'DD-219'],
    filas: /guardar|lo que le falta|barra/i,
  },
  {
    clave: 'toast',
    titulo: 'El resultado de una acción (toast)',
    resumen: 'Cuándo se cuenta algo en un toast y cuándo junto a lo que se hizo.',
    dd: ['DD-211', 'DD-196', 'DD-284'],
    filas: /toast|resultado/i,
  },
  {
    clave: 'modales',
    titulo: 'Modales, avisos y confirmaciones',
    resumen: 'Qué pieza usar para avisar, confirmar o enseñar contenido propio, y cómo se escribe una confirmación.',
    dd: ['DD-241', 'DD-265', 'DD-205'],
    filas: /modal|confirm|aviso|diálogo/i,
  },
  {
    clave: 'dialogo-destructivo',
    titulo: 'Confirmar algo que borra',
    resumen: 'Título neutro que pregunta qué y a quién, el rojo solo en el botón que borra, y el botón repite el verbo.',
    dd: ['DD-265', 'DD-241', 'DD-217'],
    filas: /borra|eliminar|confirm/i,
  },
  {
    clave: 'lo-que-falta',
    titulo: 'Campos obligatorios y lo que falta',
    resumen: 'El aviso en gris desde el principio, en rojo al dejar el campo vacío, y el botón apagado con su motivo.',
    dd: ['DD-219', 'DD-217', 'DD-235'],
    filas: /falta|obligatori|campo/i,
  },
  {
    clave: 'tooltips',
    titulo: 'Tooltips',
    resumen: 'pTooltip del Kit (nunca title), dónde sale y cómo se escribe.',
    dd: ['DD-254', 'DD-212', 'DD-200'],
    filas: /tooltip|ratón/i,
  },
  {
    clave: 'iconos',
    titulo: 'Iconos',
    resumen: 'Un icono por concepto, los reservados, el botón de solo icono y la caja: se mide la caja, y cada icono viene construido para ella.',
    dd: ['DD-200', 'DD-240', 'DD-286', 'DD-287'],
    filas: /icono/i,
  },
  {
    clave: 'tablas-y-listados',
    titulo: 'Tablas y listados',
    resumen: 'La tabla que llega al pie, ordenar, columnas, exportar y la barra de las tablas de asignar.',
    dd: ['DD-160', 'DD-284', 'DD-274', 'DD-243'],
    filas: /tabla|lista|columna|celda/i,
  },
  {
    clave: 'agrupacion',
    titulo: 'Espaciado y agrupación 7 · 14 · 28',
    resumen: 'Lo que va junto se separa menos que lo que no.',
    dd: ['DD-123'],
    filas: /separar|espacio|agrup/i,
  },
  {
    clave: 'pestanas-y-segmentados',
    titulo: 'Pestañas, botones segmentados y nativos de PrimeNG',
    resumen: 'Cuándo el nativo de primeng.dev tal cual, adaptado con tokens.',
    dd: ['DD-113'],
    filas: /pestaña|selectbutton|nativo|primeng/i,
  },
  {
    clave: 'titulo-de-pagina',
    titulo: 'El título y la identidad de una página',
    resumen: 'El breadcrumb da la identidad; con índice lateral, el título va dentro de su sección.',
    dd: ['DD-57', 'DD-33', 'DD-53'],
    filas: /título|identidad|breadcrumb/i,
  },
];

// ── Textos ─────────────────────────────────────────────────────────────────────────────────────

/**
 * Familias de palabras que dicen lo mismo. Cuál se usa lo CUENTA el `es.json` del Supervisor (primera palabra de cada
 * texto): la que nunca sale (o sale una vez) frente a una hermana que sale cinco o más es «no se dice».
 */
export const SINONIMOS = [
  ['Eliminar', 'Borrar', 'Suprimir'],
  ['Guardar', 'Salvar'],
  ['Añadir', 'Agregar'],
  ['Editar', 'Modificar'],
  ['Duplicar', 'Clonar'],
  ['Restablecer', 'Resetear', 'Reiniciar'],
  ['Asignar', 'Vincular'],
];

/** Todos los textos de un árbol de traducciones. */
export function textosDe(arbol) {
  const out = [];
  (function andar(o) {
    for (const v of Object.values(o)) {
      if (typeof v === 'string') out.push(v);
      else if (v && typeof v === 'object') andar(v);
    }
  })(arbol);
  return out;
}

export function glosario(textos, familias = SINONIMOS) {
  const cuenta = (w) => textos.filter((t) => new RegExp(`^${w}(?![\\p{L}])`, 'iu').test(t.trim())).length;
  return familias.map((familia) => {
    const usos = Object.fromEntries(familia.map((w) => [w, cuenta(w)]));
    const max = Math.max(...Object.values(usos));
    const dice = familia.filter((w) => usos[w] >= 5 || (usos[w] === max && max > 0));
    const noDice = max >= 5 ? familia.filter((w) => usos[w] <= 1) : [];
    return { dice, noDice, usos };
  });
}

function datosTextos(listaDecisiones) {
  const es = leerJson('projects/supervisor/src/assets/i18n/es.json');
  const textos = textosDe(es);
  // Frases decididas: lo que un título de DD pone entre comillas latinas es un texto de pantalla que se decidió.
  const frases = [];
  for (const d of listaDecisiones) {
    for (const m of d.titulo.matchAll(/«([^»]{2,60})»/g)) frases.push({ frase: m[1], dd: d.id, titulo: d.titulo });
  }
  const comunes = Object.entries(es.common ?? {})
    .filter(([, v]) => typeof v === 'string' && v.length <= 40 && !/[{}]/.test(v))
    .map(([clave, texto]) => ({ clave: `common.${clave}`, texto }));
  return { glosario: glosario(textos), frases, comunes, contados: textos.length };
}

// ── Plantillas de página ───────────────────────────────────────────────────────────────────────

const SUP = 'projects/supervisor/src';

function ficherosBajo(dir, ext) {
  const out = [];
  for (const e of readdirSync(join(root, dir), { withFileTypes: true })) {
    const r = join(dir, e.name);
    if (e.isDirectory()) out.push(...ficherosBajo(r, ext));
    else if (ext.some((x) => e.name.endsWith(x)) && !e.name.endsWith('.spec.ts')) out.push(r);
  }
  return out;
}

/** Los arquetipos de `.page__inner` con la primera frase de su comentario. */
export function arquetipos(scss) {
  const i = scss.indexOf('.page__inner {');
  const cuerpo = scss.slice(i);
  const limpio = (c) => enUnaLinea(c.replace(/^\s*\*\s?/gm, ''));
  const primeraFrase = (c) => limpio(c).split(/(?<=\.)\s/)[0];
  // El molde por defecto (editor) lleva su comentario dentro de la regla base, el que empieza por «Editor:».
  const ed = /\/\*\s*(Editor:(?:(?!\*\/)[\s\S])*)\*\//.exec(cuerpo);
  const out = [{ clase: 'page__inner', nombre: 'editor', que: ed ? limpio(ed[1]) : 'Editor: formulario con controles.' }];
  // Cada `&--nombre {` con el comentario que lo precede (sin cruzar otro `*/`).
  for (const m of cuerpo.matchAll(/\/\*((?:(?!\*\/)[\s\S])*)\*\/\s*&--([a-z-]+)\s*\{/g)) {
    out.push({ clase: `page__inner--${m[2]}`, nombre: m[2], que: primeraFrase(m[1]) });
  }
  return out;
}

function datosPlantillas(agents) {
  const tipos = arquetipos(leer(`${SUP}/styles/_page.scss`));
  const plantillas = ficherosBajo(`${SUP}/app/features`, ['.html']).map((r) => ({ r, t: leer(r) }));
  for (const a of tipos) {
    const re = a.nombre === 'editor' ? /class="page__inner"/ : new RegExp(`page__inner--${a.nombre}\\b`);
    const usan = plantillas.filter((p) => re.test(p.t)).sort((x, y) => x.t.length - y.t.length);
    a.pantallas = usan.length;
    const ej = usan[0];
    if (ej) {
      const lineas = ej.t.split('\n');
      a.ejemplo = { fichero: ej.r, lineas: lineas.length, codigo: lineas.slice(0, 60).join('\n') + (lineas.length > 60 ? '\n<!-- … -->' : '') };
    }
  }
  return { arquetipos: tipos, mapa: mapaDeComposicion(agents) };
}

// ── Iconos ─────────────────────────────────────────────────────────────────────────────────────

function datosIconos() {
  const dir = 'projects/ui-smartcontact-icons/src/lib/icons';
  const fuente = leer(`${dir}/sc-icon-meanings.ts`);
  const bloque = (nombre) => fuente.slice(fuente.indexOf(`export const ${nombre}`)).split('} as const')[0];
  const conceptos = [...bloque('SC_ICONS').matchAll(/^\s+(\w+): '([\w]+)',?$/gm)].map((m) => ({ concepto: m[1], icono: m[2] }));
  const reservados = [
    ...bloque('SC_ICON_RESERVADOS').matchAll(/^\s+(\w+): \{ significa: '([^']*)', noSignifica: '([^']*)'.*?(?:enSuLugar: '(\w+)')?\s*\},?$/gm),
  ].map((m) => ({ icono: m[1], significa: m[2], noSignifica: m[3], enSuLugar: m[4] ?? null }));
  const tallas = [...leer(`${dir}/sc-icon-sizes.ts`).matchAll(/SC_ICON_SIZE_\w+ = (\d+);/g)].map((m) => Number(m[1]));
  const nombres = leer(`${dir}/material-symbols-rounded.codepoints`)
    .split('\n')
    .map((l) => l.split(' ')[0])
    .filter(Boolean);
  const tipos = leer(`${dir}/sc-icon.types.ts`);
  const aliasBloque = tipos.slice(tipos.indexOf('SC_ICON_ALIAS_MAP = {')).split('} as const')[0];
  const alias = Object.fromEntries([...aliasBloque.matchAll(/^\s+'?([\w-]+)'?: '(\w+)',?$/gm)].map((m) => [m[1], m[2]]));
  const tallasConNombre = /ScIconSize = ([^;]+);/.exec(tipos)?.[1].match(/'(\w+)'/g)?.map((s) => s.slice(1, -1)) ?? [];
  return { conceptos, reservados, tallas: [...new Set(tallas)].sort((a, b) => a - b), tallasConNombre, alias, nombres };
}

// ── Lo que necesita el validador ───────────────────────────────────────────────────────────────

/** `toggleswitch` → los nombres con que se escribe a pelo: `<p-toggleswitch>`, `<p-toggle-switch>`, `pToggleSwitch`… */
const normal = (s) => s.toLowerCase().replace(/[-_]/g, '');

function datosValidador(componentes) {
  const api = leerJson('projects/sc-docs/public/components/_component-api.json');
  const envueltos = new Set(api.catalogoPrimeng.filter((c) => c.envuelto).map((c) => c.componente));
  // Qué `sc-*` sustituye a cada nativo: el que lo envuelve como pieza principal, vigente, y si hay varios el de su nombre.
  // Solo cuando el `sc-*` ES el nativo con nuestra capa (se llama como él: `sc-select` ↔ `select`, `sc-password` ↔
  // `inputpassword`); un compuesto que usa un nativo por dentro (`sc-column-selector` y su `popover`) no lo sustituye.
  const sustituto = {};
  for (const c of componentes) {
    if (!c.envuelve || c.envuelve === 'tooltip' || !envueltos.has(c.envuelve)) continue;
    const nombre = normal(c.selector);
    if (nombre !== `sc${c.envuelve}` && nombre !== `sc${c.envuelve.replace(/^input/, '')}`) continue;
    const actual = sustituto[c.envuelve];
    if (!actual || (actual.estado === 'deprecated' && c.estado !== 'deprecated')) sustituto[c.envuelve] = { sc: c.selector, estado: c.estado, retirado: c.retirado };
  }
  // Un retirado sustituye a su nativo por el que dice su nota (sc-dialog → sc-custom-modal).
  for (const [nativo, s] of Object.entries(sustituto)) {
    if (s.estado === 'deprecated') {
      const otro = /`(sc-[a-z-]+)`/.exec(s.retirado ?? '')?.[1];
      if (otro) sustituto[nativo] = { sc: otro, estado: 'ready', retirado: null };
    }
  }
  // Cuántas veces escribe el Supervisor cada nativo a pelo: si lo hace, es que hay un caso en que vale (DD-113) y el
  // validador avisa en vez de cortar.
  // Sin el Lab (`features/lab/`, maquetas de prueba), sin las piezas compartidas que ENVUELVEN un nativo (como hace el
  // DS: `sc-link-button` sobre `pButton`) y sin los comentarios.
  const codigo = ficherosBajo(`${SUP}/app`, ['.html', '.ts'])
    .filter((r) => !r.includes('/features/lab/') && !r.includes('/shared/components/'))
    .map((r) => leer(r).replace(/<!--[\s\S]*?-->|\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, ''))
    .join('\n');
  // Y si la tabla «Quieres… / Usa» manda usar el nativo para algún caso (`p-tabs`, el `p-progress-spinner` de un KPI).
  const usaEnTabla = bifurcaciones(leer('AGENTS.md')).map((f) => f.usa).join('\n');
  const primeng = {};
  for (const [nativo, s] of Object.entries(sustituto)) {
    const re = new RegExp(`<p-${nativo.split('').join('-?')}[\\s>/]|\\bp${nativo.split('').join('')}\\b`, 'gi');
    const enTabla = new RegExp(`\\bp-${nativo.split('').join('-?')}\\b`, 'i').test(usaEnTabla);
    primeng[nativo] = { sc: s.sc, usosNativos: (codigo.match(re) ?? []).length, enLaTabla: enTabla || undefined };
  }
  const selectoresApp = [
    ...new Set(
      ficherosBajo(`${SUP}/app`, ['.ts'])
        .flatMap((r) => [...leer(r).matchAll(/selector:\s*'([^']+)'/g)].map((m) => m[1]))
        .flatMap((s) => s.split(',').map((x) => x.trim())),
    ),
  ].sort();
  const selectoresDs = [
    ...new Set(
      ficherosBajo('projects/ui-smartcontact/src/lib', ['.ts'])
        .flatMap((r) => [...leer(r).matchAll(/selector:\s*'([^']+)'/g)].map((m) => m[1]))
        .flatMap((s) => s.split(',').map((x) => x.trim())),
    ),
    'sc-icon',
  ].sort();
  // Las directivas de atributo (`[scLlegaAlPie]`, `div[scFactRow]`): su nombre puede ir en cualquier etiqueta.
  const directivas = [...new Set([...selectoresDs, ...selectoresApp].flatMap((s) => [...s.matchAll(/\[([\w-]+)\]/g)].map((m) => m[1])))].sort();
  return { primeng, selectoresDs, selectoresApp, directivas };
}

// ── Todo junto ─────────────────────────────────────────────────────────────────────────────────

export function datosMcp(fichas, fecha = new Date().toISOString().slice(0, 10)) {
  const agents = leer('AGENTS.md');
  const ddMd = leer('docs/DECISIONS.md');
  const lista = decisiones(leer('docs/DECISIONS-HISTORIAL.md'), ddMd);
  const ids = new Set(lista.map((d) => d.id));
  const filas = bifurcaciones(agents);
  const componentes = datosComponentes(fichas);
  const recetas = RECETAS.map((r) => {
    const faltan = r.dd.filter((d) => !ids.has(d));
    if (faltan.length) throw new Error(`la receta «${r.clave}» cita ${faltan.join(', ')}, que ya no está en DECISIONS-HISTORIAL.md`);
    return { clave: r.clave, titulo: r.titulo, resumen: r.resumen, dd: r.dd, filas: filas.flatMap((f, i) => (r.filas.test(f.quieres) ? [i] : [])) };
  });
  const package_ = leerJson('projects/ui-smartcontact/package.json');
  return {
    generado: fecha,
    version: package_.version,
    paquete: package_.name,
    sitio: SITIO,
    componentes,
    bifurcaciones: filas,
    patrones: datosPatrones(),
    recetas,
    decisiones: lista,
    indice: indiceTematico(ddMd),
    textos: datosTextos(lista),
    plantillas: datosPlantillas(agents),
    tokens: datosTokens(),
    iconos: datosIconos(),
    validador: datosValidador(componentes),
  };
}

/** Escribe `ia/ds-mcp.json` bajo `dirBase` (la carpeta pública de sc-docs). */
export function escribirDatosMcp(dirBase, fichas, fecha) {
  const datos = datosMcp(fichas, fecha);
  writeFileSync(join(dirBase, 'ia/ds-mcp.json'), JSON.stringify(datos) + '\n');
  return datos;
}

if (process.argv[1] && process.argv[1].endsWith('ds-mcp-datos.mjs')) {
  const { generar } = await import('./docs-ia.mjs');
  const r = generar();
  const dir = join(root, 'projects/sc-docs/public');
  if (!existsSync(join(dir, 'ia'))) throw new Error('falta projects/sc-docs/public/ia: corre antes `npm run docs:ia`');
  const datos = escribirDatosMcp(dir, r.fichas, r.fecha);
  const peso = statSync(join(dir, 'ia/ds-mcp.json')).size;
  console.log(
    `✔ ds-mcp — ${datos.componentes.length} componentes, ${datos.decisiones.length} decisiones, ${datos.recetas.length} recetas, ` +
      `${datos.tokens.todos.length} tokens, ${Math.round(peso / 1024)} kB en ${relative(root, join(dir, 'ia/ds-mcp.json'))}`,
  );
}
