/**
 * El validador: lee un trozo de código (plantilla de Angular, SCSS/CSS o un componente `.ts` con su `template` y sus
 * `styles`) y dice qué rompe del DS, con la línea, qué usar en su lugar y de dónde sale la regla.
 *
 * Por qué aquí y no los gates del repo: los gates (`audit:*`) miran FICHEROS del repo y muchos son trinquetes que
 * cuentan contra un tope; un trozo pegado en un chat no tiene repo ni tope. Aquí van las mismas reglas, escritas para
 * un fragmento suelto, y leen sus listas (tokens, componentes, iconos, glosario) del JSON generado: ninguna lista se
 * repite a mano.
 *
 * Dos gravedades. `error` es lo que el repo no deja entrar (un color a mano, un token que no existe, PrimeNG a pelo
 * donde hay `sc-*`, una entrada que el componente no tiene). `aviso` es lo que casi siempre está mal pero tiene casos
 * legítimos que el fragmento no deja ver (un `<input>` a pelo, un número de espaciado): se dice y se deja decidir.
 *
 * PURO: sin red ni estado. Lo prueba `scripts/__tests__/ds-mcp.test.mjs`.
 */
import type { Componente, Datos } from './tipos.ts';

export type Gravedad = 'error' | 'aviso';

export interface Hallazgo {
  regla: string;
  gravedad: Gravedad;
  linea: number;
  fragmento: string;
  mensaje: string;
  usa?: string;
  fuente: string;
}

/** Las listas del JSON, preparadas una vez por isolate para buscar en ellas. */
export interface Indices {
  tokens: Set<string>;
  hexARoles: Record<string, string[]>;
  espaciado: { token: string; px: number }[];
  radios: { token: string; px: number }[];
  clasesTexto: { clase: string; tamano?: number | string }[];
  nombresClaseTexto: Set<string>;
  primeng: Map<string, { sc: string; usosNativos: number; enLaTabla?: boolean }>;
  selectores: Set<string>;
  directivas: Set<string>;
  componentes: Map<string, Componente>;
  iconos: Set<string>;
  alias: Record<string, string>;
  tallas: Set<string>;
  conceptos: Map<string, string>;
  noSeDice: Map<string, { dice: string; usos: number }>;
}

export function indices(d: Datos): Indices {
  const noSeDice = new Map<string, { dice: string; usos: number }>();
  for (const g of d.textos.glosario) {
    const dice = g.dice[0];
    if (!dice) continue;
    for (const w of g.noDice) noSeDice.set(normal(w), { dice, usos: g.usos[dice] ?? 0 });
  }
  return {
    tokens: new Set(d.tokens.todos),
    hexARoles: d.tokens.hexARoles,
    espaciado: d.tokens.espaciado.filter((t): t is { token: string; valor: string; px: number } => typeof t.px === 'number'),
    radios: d.tokens.radios.filter((t): t is { token: string; valor: string; px: number } => typeof t.px === 'number'),
    clasesTexto: d.tokens.texto,
    nombresClaseTexto: new Set(d.tokens.texto.map((t) => t.clase)),
    primeng: new Map(Object.entries(d.validador.primeng).map(([k, v]) => [k.replace(/-/g, ''), v])),
    selectores: new Set([...d.validador.selectoresDs, ...d.validador.selectoresApp]),
    directivas: new Set(d.validador.directivas),
    componentes: new Map(d.componentes.map((c) => [c.selector, c])),
    iconos: new Set(d.iconos.nombres),
    alias: d.iconos.alias,
    tallas: new Set([...d.iconos.tallas.map(String), ...d.iconos.tallasConNombre]),
    conceptos: new Map(d.iconos.conceptos.map((c) => [normal(c.concepto), c.icono])),
    noSeDice,
  };
}

// ── Utilidades ─────────────────────────────────────────────────────────────────────────────────

/** Minúsculas y sin tildes, para comparar palabras. */
export function normal(t: string): string {
  return t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

export function distancia(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[n];
}

/** Los `n` nombres más parecidos a `x` (por distancia de edición, y que compartan el primer tramo si lo hay). */
export function parecidos(x: string, candidatos: Iterable<string>, n = 3): string[] {
  const tramo = x.split('-').slice(0, 3).join('-');
  const lista = [...candidatos].map((c) => ({ c, d: distancia(x, c) - (c.startsWith(tramo) ? 2 : 0) }));
  return lista
    .filter((e) => e.d <= Math.max(3, Math.floor(x.length / 3)))
    .sort((a, b) => a.d - b.d)
    .slice(0, n)
    .map((e) => e.c);
}

/**
 * Tapa los comentarios con espacios (conservando los saltos de línea, para que los números de línea sigan valiendo):
 * lo que hay en un comentario no es interfaz ni estilo. El `//` solo cuenta como comentario fuera de una url.
 */
export function sinComentarios(codigo: string): string {
  const tapar = (m: string) => m.replace(/[^\n]/g, ' ');
  return codigo
    .replace(/<!--[\s\S]*?-->/g, tapar)
    .replace(/\/\*[\s\S]*?\*\//g, tapar)
    .replace(/(^|[^:'"`\\\w/])\/\/[^\n]*/g, (m, antes: string) => antes + tapar(m.slice(antes.length)));
}

const lineaDe = (texto: string, i: number) => texto.slice(0, i).split('\n').length;
const recorte = (s: string, max = 90) => {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
};

/** ¿Está la posición `i` dentro de una etiqueta abierta (`<div …|`) y fuera de comillas? Ahí un `#x` es una referencia. */
function enEtiquetaSinComillas(texto: string, i: number): boolean {
  const abre = texto.lastIndexOf('<', i);
  const cierra = texto.lastIndexOf('>', i);
  if (abre < 0 || abre < cierra || !/[a-zA-Z]/.test(texto[abre + 1] ?? '')) return false;
  const tramo = texto.slice(abre, i);
  return (tramo.match(/"/g)?.length ?? 0) % 2 === 0 && (tramo.match(/'/g)?.length ?? 0) % 2 === 0;
}

/** Una etiqueta de apertura con sus atributos: `<sc-button variant="primary" [label]="x">`. */
interface Etiqueta {
  nombre: string;
  inicio: number;
  texto: string;
  atributos: { nombre: string; crudo: string; valor: string | null; literal: boolean; inicio: number }[];
}

/** Las etiquetas de apertura de una plantilla, con sus atributos (tolera `>` dentro de comillas). */
export function etiquetas(texto: string): Etiqueta[] {
  const out: Etiqueta[] = [];
  const re = /<([a-zA-Z][\w-]*)((?:\s+(?:[^\s"'>=/]+)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+))?)*)\s*\/?>/g;
  for (const m of texto.matchAll(re)) {
    const atributos: Etiqueta['atributos'] = [];
    const base = (m.index ?? 0) + 1 + m[1].length;
    for (const a of m[2].matchAll(/([^\s"'>=/]+)(?:\s*=\s*("([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
      const crudo = a[1];
      const nombre = crudo.replace(/^\[\(|\)\]$|^\[|\]$|^\(|\)$|^bind-|^on-/g, '');
      const valor = a[3] ?? a[4] ?? a[5] ?? null;
      const enlazado = crudo.startsWith('[') || crudo.startsWith('(') || crudo.startsWith('*');
      // `[x]="'texto'"` también es un literal.
      const literalEnlazado = enlazado && valor !== null && /^\s*'[^']*'\s*$/.test(valor);
      atributos.push({
        nombre,
        crudo,
        valor: literalEnlazado ? valor!.trim().slice(1, -1) : valor,
        literal: (!enlazado && valor !== null) || literalEnlazado,
        inicio: base + (a.index ?? 0),
      });
    }
    out.push({ nombre: m[1], inicio: m.index ?? 0, texto: m[0], atributos });
  }
  return out;
}

/** Atributos que no son entradas de un componente: los del HTML, los de Angular y las directivas que se le ponen encima. */
const ATRIBUTOS_LIBRES =
  /^(class|style|id|role|tabindex|title|slot|hidden|lang|dir|ngClass|ngStyle|ngModel|ngModelChange|ngModelOptions|formControl|formControlName|formGroup|formGroupName|formArrayName|ngProjectAs|ngSkipHydration|ngNonBindable|ngTemplateOutlet|ngTemplateOutletContext|aria-.*|data-.*|attr\..*|class\..*|style\..*|i18n.*|cdk.*|p[A-Z].*|tooltip.*|showDelay|hideDelay|appendTo|autoHide|life|sc[A-Z].*|animate\..*|#.*|\*.*|@.*|let-.*)$/;
/** Eventos del DOM: `(click)` en un componente llega por burbujeo aunque no sea una salida suya. */
const EVENTOS_DOM =
  /^(click|dblclick|contextmenu|keydown|keyup|keypress|keydown\..*|keyup\..*|focus|blur|focusin|focusout|input|change|submit|reset|mouse.*|pointer.*|touch.*|wheel|scroll|drag.*|drop|copy|cut|paste|animationend|transitionend|load|error)$/;

// ── Reglas ─────────────────────────────────────────────────────────────────────────────────────

const F = {
  color: 'Patrón «Color funcional» · AGENTS.md §Token Strategy',
  tokens: 'AGENTS.md §Core Principles 1 «Never invent tokens»',
  paleta: 'AGENTS.md, Bifurcaciones «Un color que signifique algo»',
  preset: 'CLAUDE.md: `--p-*` solo existe dentro de `sc-preset`',
  primeng: 'AGENTS.md §Component Strategy · DD-113',
  modales: 'DD-241 · audit:modales',
  tooltips: 'DD-254 · DD-212 · audit:tooltips',
  iconos: 'DD-200 · audit:icons',
  cajaIcono: 'DD-286 · DD-287',
  tipografia: 'Patrón «Tipografía por clase» · DD-55 · audit:text-styles',
  espaciado: 'Patrón «Agrupación por espacio» (7 · 14 · 28) · DD-123 · audit:css-literals',
  carga: 'Patrón «Estados de carga»',
  saltos: 'Patrón «Sin saltos» · audit:screen-hygiene',
  emoji: 'Patrón «Iconografía consistente» · audit:screen-hygiene',
  copy: 'Patrón «Copy sin relleno» · DD-217',
  guardar: 'DD-273',
  glosario: 'Glosario contado en el es.json del Supervisor',
  lienzo: 'DD-45 · DD-34',
  acoplamiento: 'audit:primeng-coupling',
  componentes: 'Fichas de sc-docs (`_component-api.json`)',
};

const DECLARACION = /(?<![\w-])([a-z-]+)\s*:\s*([^;{}\n]+?)\s*(?:;|(?=\n)|(?=}))/g;

/** Un selector que apunta a un icono: `sc-icon`, su clase o la fuente de Material. También lo usa `icons:subset:check`. */
export const SELECTOR_ICONO = /(?:^|[\s>+~,(])(?:sc-icon|\.sc-icon[\w-]*|\.material-symbols[\w-]*|\.material-icons[\w-]*|mat-icon)(?![\w-])/;

/**
 * Lo que se escribe para que un glifo «llene» su caja o se vea centrado a ojo: escalarlo, moverlo unos píxeles o tirar
 * de él con un margen negativo. Centrar con `translate(-50%)` o colocarlo con `top`/`left` es maquetar, no retocar.
 */
/** Una longitud distinta de cero en px, em o rem: lo que mueve un glifo unos píxeles (un `-50%` centra, no mueve). */
const DESPLAZA = /(?:^|[\s(,])-?(?:\d*\.\d*[1-9]\d*|[1-9]\d*(?:\.\d+)?)(?:px|em|rem)\b/;

export function retocaElGlifo(prop: string, valor: string): boolean {
  if (prop === 'scale') return !/^(none|1)$/.test(valor);
  if (prop === 'translate') return DESPLAZA.test(valor);
  if (prop === 'transform') return /\bscale[XYZ3d]*\(|\bmatrix(3d)?\(/i.test(valor) || (/\btranslate/i.test(valor) && DESPLAZA.test(valor));
  return /^margin(-(top|right|bottom|left|inline|block)(-(start|end))?)?$/.test(prop) && /(^|\s)-\s*(\d|\.\d|var\(|calc\()/.test(valor);
}

function retoqueDeIcono(fragmento: string): Omit<Hallazgo, 'linea'> {
  return {
    regla: 'icono-retocado',
    gravedad: 'aviso',
    fragmento,
    mensaje: 'Retoca un icono a ojo (lo escala, lo mueve o tira de él con un margen negativo) para corregir el aire de su glifo. En el DS se mide la caja, no el dibujo, y cada icono viene ya construido para su caja en la fuente del DS.',
    usa: 'El icono en su caja de la escala (`size`, o `size="inherit"` junto a un texto) y centrado. Si un glifo concreto se ve mal en su caja, se arregla en la fuente del DS (el molde de `npm run icons:subset`), no en la pantalla.',
    fuente: F.cajaIcono,
  };
}

function reglasDeEstilo(t: string, ix: Indices, add: (h: Omit<Hallazgo, 'linea'>, i: number) => void) {
  // Colores a mano: hex.
  for (const m of t.matchAll(/#([0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})(?![\w-])/g)) {
    const i = m.index ?? 0;
    const antes = t[i - 1] ?? ' ';
    if (/[\w&/[]/.test(antes) || enEtiquetaSinComillas(t, i)) continue;
    const hex = m[0].toLowerCase();
    const largo = hex.length === 4 || hex.length === 5 ? `#${[...hex.slice(1, 4)].map((c) => c + c).join('')}` : hex.slice(0, 7);
    const roles = ix.hexARoles[largo];
    add(
      {
        regla: 'color-a-mano',
        gravedad: 'error',
        fragmento: m[0],
        mensaje: 'Color escrito a mano. En el DS cada color sale de un token `--sc-*` que dice para qué es, y voltea solo en oscuro.',
        usa: roles
          ? `Ese color es, en claro, ${roles.slice(0, 4).map((r) => `\`${r}\``).join(', ')}: elige el que diga el ROL (texto, fondo, borde, icono), no el que case de color.`
          : 'El token semántico de ese significado (`tokens` con el grupo que toque: superficie, estado, texto, borde, icono).',
        fuente: F.color,
      },
      i,
    );
  }
  // Colores a mano: funciones.
  for (const m of t.matchAll(/\b(rgba?|hsla?|oklch|oklab|hwb|lab|lch)\(\s*[\d.]/g)) {
    add({ regla: 'color-a-mano', gravedad: 'error', fragmento: recorte(t.slice(m.index ?? 0, (m.index ?? 0) + 30), 30), mensaje: 'Color escrito a mano con una función de color.', usa: 'Un token `--sc-*` semántico.', fuente: F.color }, m.index ?? 0);
  }
  // Tokens de PrimeNG.
  for (const m of t.matchAll(/--p-[a-z0-9-]+/g)) {
    add({ regla: 'token-primeng', gravedad: 'error', fragmento: m[0], mensaje: '`--p-*` es la capa interna de PrimeNG: solo se escribe dentro del preset del DS. Fuera, deja de seguir al tema.', usa: 'El `--sc-*` equivalente (herramienta `tokens`). Si el componente tiene que verse distinto, se mueve su token en el preset, no en la pantalla.', fuente: F.preset }, m.index ?? 0);
  }
  // Tokens del DS que no existen (usados) o que se declaran nuevos.
  for (const m of t.matchAll(/var\(\s*(--sc-[a-z0-9-]+)(?![$\w{-])/g)) {
    const nombre = m[1];
    const i = (m.index ?? 0) + m[0].indexOf(nombre);
    if (!ix.tokens.has(nombre)) {
      const p = parecidos(nombre, ix.tokens);
      add({ regla: 'token-inventado', gravedad: 'error', fragmento: nombre, mensaje: `\`${nombre}\` no existe en el DS: no se inventan tokens, todo valor sale del Kit.`, usa: p.length ? `¿Querías ${p.map((x) => `\`${x}\``).join(' o ')}?` : 'Busca el rol con la herramienta `tokens`.', fuente: F.tokens }, i);
    } else if (/^--sc-color-[a-z]+-\d+$/.test(nombre)) {
      add({ regla: 'paleta-directa', gravedad: 'error', fragmento: nombre, mensaje: `\`${nombre}\` es un color de PALETA: no voltea en oscuro y no dice para qué es.`, usa: 'El token semántico de ese significado (`--sc-bg-*`, `--sc-text-*`, `--sc-border-*`, `--sc-icon-*`).', fuente: F.paleta }, i);
    } else if (/^--sc-scale-/.test(nombre)) {
      add({ regla: 'escala-directa', gravedad: 'aviso', fragmento: nombre, mensaje: 'La escala `--sc-scale-*` es el peldaño primitivo; pantallas y componentes consumen su alias.', usa: `\`${nombre.replace('--sc-scale-', '--sc-spacing-')}\``, fuente: 'CLAUDE.md «Escala»' }, i);
    }
  }
  for (const m of t.matchAll(/(?<![\w-])(--sc-[a-z0-9-]+)\s*:/g)) {
    if (!ix.tokens.has(m[1])) {
      add({ regla: 'token-inventado', gravedad: 'error', fragmento: m[1], mensaje: `Declara un token nuevo, \`${m[1]}\`: en el DS no se inventan tokens; si falta uno, falta en el Kit de Figma.`, usa: 'Un token que ya exista (herramienta `tokens`), o una variable local sin el prefijo `--sc-`.', fuente: F.tokens }, m.index ?? 0);
    }
  }

  // Declaraciones: tipografía, espaciado, radios, colores con nombre, movimiento.
  for (const m of t.matchAll(DECLARACION)) {
    const prop = m[1];
    const valor = m[2].trim();
    const i = m.index ?? 0;
    const frag = recorte(`${prop}: ${valor}`);
    const sinVar = valor.replace(/var\([^)]*\)/g, '');
    if (/^(color|background|background-color|border(-(top|right|bottom|left))?(-color)?|outline(-color)?|fill|stroke|box-shadow|text-decoration-color|caret-color|accent-color)$/.test(prop)) {
      // Sin comillas: `color: 'orange'` en un objeto de TypeScript es un dato (el nombre de un tono), no CSS.
      const nombre = /^['"`]/.test(valor) ? null : /\b(red|blue|green|white|black|gray|grey|orange|yellow|purple|pink|navy|teal|silver|maroon|olive|lime|aqua|fuchsia)\b/i.exec(sinVar);
      if (nombre) add({ regla: 'color-a-mano', gravedad: 'error', fragmento: frag, mensaje: `Color por su nombre («${nombre[1]}»).`, usa: 'Un token `--sc-*` semántico.', fuente: F.color }, i);
    }
    if (prop === 'font-weight' && /^\d+$/.test(valor)) {
      if (valor === '500') add({ regla: 'tipografia-a-mano', gravedad: 'error', fragmento: frag, mensaje: 'El peso 500 no existe en el DS: los text styles son regular (400) y semibold (600).', usa: 'Una clase `.sc-text-*-regular` o `-semibold`.', fuente: F.tipografia }, i);
      else add({ regla: 'tipografia-a-mano', gravedad: 'aviso', fragmento: frag, mensaje: 'Peso de letra a mano.', usa: 'La clase `.sc-text-*` del text style (o `var(--sc-font-weight-*)` dentro de un componente).', fuente: F.tipografia }, i);
    }
    if (/^(font-size|line-height|letter-spacing)$/.test(prop) && /\d/.test(sinVar) && !/^(0|normal|inherit|1lh)$/.test(valor)) {
      const px = medidaEnPx(sinVar.trim());
      const clase = prop === 'font-size' && px !== null ? ix.clasesTexto.find((c) => c.tamano === px) : undefined;
      add({ regla: 'tipografia-a-mano', gravedad: 'aviso', fragmento: frag, mensaje: `\`${prop}\` con un número: el texto de pantalla lleva una de las 14 clases \`.sc-text-*\` (los text styles del Figma).`, usa: clase ? `\`.${clase.clase.replace(/-(regular|semibold)$/, '-regular')}\` o su \`-semibold\` (${px} px)` : 'Una clase `.sc-text-*` (herramienta `tokens`, grupo `tipografia`).', fuente: F.tipografia }, i);
    }
    if (/^(padding|margin|gap|row-gap|column-gap)(-(top|right|bottom|left|inline|block)(-(start|end))?)?$/.test(prop)) {
      for (const v of sinVar.split(/[\s,()]+/)) {
        const px = medidaEnPx(v);
        if (px === null || px === 0) continue;
        const token = ix.espaciado.find((e) => e.px === Math.abs(px));
        add({ regla: 'espaciado-a-mano', gravedad: 'aviso', fragmento: frag, mensaje: `Espacio escrito con un número (${v}).`, usa: token ? `\`var(${token.token})\` (${token.px} px)` : `Fuera de la escala 14-base. Los peldaños: ${ix.espaciado.filter((e) => e.px > 0 && e.px <= 42).map((e) => e.px).join(', ')} px (\`--sc-spacing-*\`); entre grupos, el doble que dentro (7 · 14 · 28).`, fuente: F.espaciado }, i);
        break;
      }
    }
    if (/^border(-(top|bottom)-(left|right))?-radius$/.test(prop)) {
      const v = sinVar.trim().split(/\s+/)[0];
      const px = medidaEnPx(v);
      if (px !== null && px !== 0 && !/%$/.test(v)) {
        const token = ix.radios.find((e) => e.px === px);
        add({ regla: 'radio-a-mano', gravedad: 'aviso', fragmento: frag, mensaje: 'Radio de esquina con un número.', usa: token ? `\`var(${token.token})\`` : `Un \`--sc-radius-*\` (${ix.radios.map((r) => `${r.token.replace('--sc-radius-', '')} ${r.px}`).join(', ')}).`, fuente: F.tokens }, i);
      }
    }
    if (/^(transition|transition-property|animation-name)$/.test(prop) && /\b(all|top|left|right|bottom|width|height|max-height|max-width|margin|padding)\b/.test(valor)) {
      add({ regla: 'animacion-con-salto', gravedad: 'aviso', fragmento: frag, mensaje: 'Anima una propiedad que recoloca la página (o `all`).', usa: 'Anima solo `transform` y `opacity`.', fuente: F.saltos }, i);
    }
  }
  // Un icono retocado a ojo para corregir el aire de su glifo: se mide la caja, no el dibujo (DD-286, DD-287).
  for (const m of t.matchAll(/([^{};]*)\{([^{}]*)\}/g)) {
    // Con `:hover` o `:focus` es un gesto (la flecha que se adelanta al pasar el ratón), no un retoque del glifo.
    if (!SELECTOR_ICONO.test(m[1]) || /:(hover|focus|focus-visible|focus-within|active)\b/.test(m[1])) continue;
    const base = (m.index ?? 0) + m[1].length + 1;
    for (const d of m[2].matchAll(DECLARACION)) {
      if (retocaElGlifo(d[1], d[2].trim())) add(retoqueDeIcono(recorte(`${d[1]}: ${d[2].trim()}`)), base + (d.index ?? 0));
    }
  }
  // :host que pinta su lienzo con el suelo del shell.
  for (const m of t.matchAll(/:host\s*\{[^}]*background(?:-color)?\s*:\s*var\(--sc-bg-default\)/g)) {
    add({ regla: 'lienzo', gravedad: 'aviso', fragmento: ':host { background: var(--sc-bg-default) }', mensaje: '`--sc-bg-default` es el suelo del shell y el relleno de los campos, no el lienzo de una página.', usa: '`--sc-bg-canvas` en el `:host` de la página.', fuente: F.lienzo }, m.index ?? 0);
  }
  // Clases internas de PrimeNG en los selectores.
  for (const m of t.matchAll(/(::ng-deep)|(?<![\w-])\.p-[a-z][\w-]*(?=[\s,{:.>+~[)])/g)) {
    add({ regla: 'internos-primeng', gravedad: 'aviso', fragmento: m[0], mensaje: m[1] ? '`::ng-deep` atraviesa la encapsulación para tocar las tripas de otro componente.' : `\`${m[0]}\` es una clase interna de PrimeNG, no su API: una subida la renombra y la pantalla cambia sin que falle nada.`, usa: 'El token del componente (en el preset) o una entrada suya (`pt`, `styleClass`) si la tiene.', fuente: F.acoplamiento }, m.index ?? 0);
  }
}

function medidaEnPx(v: string): number | null {
  const m = /^(-?[\d.]+)(px|rem|em)$/.exec(v.trim());
  if (!m) return null;
  return Math.round(Number(m[1]) * (m[2] === 'px' ? 1 : 16) * 100) / 100;
}

/** Los textos de pantalla literales de una plantilla: atributos que se leen y nodos de texto. */
function textosDeLaPlantilla(t: string, es: Etiqueta[]) {
  const out: { texto: string; i: number; tipo: 'nombra' | 'ayuda' | 'boton' | 'texto'; etiqueta?: string }[] = [];
  for (const e of es) {
    for (const a of e.atributos) {
      if (!a.literal || !a.valor || !/\p{L}/u.test(a.valor)) continue;
      if (/^(label|header|title|titulo|heading|pTooltip|ariaLabel|aria-label|placeholder|emptyMessage|acceptLabel|rejectLabel|confirmLabel|cancelLabel|subtitle)$/.test(a.nombre)) {
        out.push({ texto: a.valor, i: a.inicio, tipo: e.nombre === 'sc-button' && a.nombre === 'label' ? 'boton' : 'nombra', etiqueta: e.nombre });
      } else if (/^(helperText|description|descripcion|message)$/.test(a.nombre)) {
        out.push({ texto: a.valor, i: a.inicio, tipo: 'ayuda', etiqueta: e.nombre });
      }
    }
  }
  for (const m of t.matchAll(/>([^<>{}]*\p{L}[^<>{}]*)</gu)) {
    const texto = m[1].trim();
    if (!texto || /[;=]|\b(const|let|return|function|import)\b/.test(texto)) continue;
    const abre = t.lastIndexOf('<', m.index ?? 0);
    const etiqueta = /^<([\w-]+)/.exec(t.slice(abre))?.[1];
    out.push({ texto, i: (m.index ?? 0) + 1, tipo: etiqueta === 'button' || etiqueta === 'sc-button' ? 'boton' : 'texto', etiqueta });
  }
  return out;
}

function reglasDePlantilla(t: string, ix: Indices, add: (h: Omit<Hallazgo, 'linea'>, i: number) => void, fichero: string) {
  const es = etiquetas(t);
  const propios = new Set([...t.matchAll(/selector:\s*['"]([^'"]+)['"]/g)].map((m) => m[1]));

  for (const e of es) {
    const n = e.nombre;
    const atr = (x: string) => e.atributos.find((a) => a.nombre === x);
    // PrimeNG a pelo donde el DS tiene su pieza.
    const pTag = /^p-([\w-]+)$/.exec(n);
    if (pTag) {
      const nativo = pTag[1].toLowerCase().replace(/-/g, '');
      const s = ix.primeng.get(nativo);
      if (s) {
        const vale = s.usosNativos > 0 || s.enLaTabla;
        add({ regla: 'primeng-a-pelo', gravedad: vale ? 'aviso' : 'error', fragmento: `<${n}>`, mensaje: `\`<${n}>\` de PrimeNG a pelo: el DS ya lo trae como \`<${s.sc}>\`, con sus tokens, tallas y accesibilidad.${vale ? ' Hay casos en que el nativo es lo decidido (tabla «Quieres… / Usa», DD-113): si es uno de esos, dilo en un comentario.' : ''}`, usa: `\`<${s.sc}>\` (herramienta \`componente\` con «${s.sc}»)`, fuente: F.primeng }, e.inicio);
      }
      if (nativo === 'confirmdialog') add({ regla: 'modal-retirado', gravedad: 'error', fragmento: `<${n}>`, mensaje: 'El confirm centrado se retiró.', usa: '`sc-alert-modal` (aviso o pregunta con una acción) o `ScConfirmService.request({ …, target })` para una frase junto a lo pulsado.', fuente: F.modales }, e.inicio);
    }
    for (const a of e.atributos) {
      const d = /^p([A-Z]\w+)$/.exec(a.nombre);
      if (!d || a.nombre === 'pTooltip' || a.nombre === 'pTemplate') continue;
      const s = ix.primeng.get(d[1].toLowerCase());
      if (s) add({ regla: 'primeng-a-pelo', gravedad: s.usosNativos > 0 || s.enLaTabla ? 'aviso' : 'error', fragmento: a.nombre, mensaje: `La directiva \`${a.nombre}\` de PrimeNG a pelo: el DS ya la trae como \`<${s.sc}>\`.`, usa: `\`<${s.sc}>\``, fuente: F.primeng }, a.inicio);
    }
    // Componentes sc-* que no existen, retirados, o con entradas que no tienen.
    if (/^sc-/.test(n)) {
      const c = ix.componentes.get(n);
      if (!ix.selectores.has(n) && !propios.has(n)) {
        const p = parecidos(n, ix.selectores);
        add({ regla: 'componente-inexistente', gravedad: 'error', fragmento: `<${n}>`, mensaje: `\`<${n}>\` no existe ni en el DS ni en el Supervisor.`, usa: p.length ? `¿Querías ${p.map((x) => `\`<${x}>\``).join(' o ')}? (herramienta \`buscar_componente\`)` : 'Busca la pieza con `buscar_componente`.', fuente: F.componentes }, e.inicio);
      } else if (c?.retirado && !(n === 'sc-confirmdialog' && /app\.component\.(html|ts)$/.test(fichero))) {
        add({ regla: 'componente-retirado', gravedad: 'error', fragmento: `<${n}>`, mensaje: `\`<${n}>\` está retirado. ${c.retirado}`, fuente: F.modales }, e.inicio);
      }
      if (c && c.entradas.length) {
        const nombres = new Set(c.entradas.map((x) => x.n));
        for (const a of e.atributos) {
          const esSalida = a.crudo.startsWith('(') && !a.crudo.startsWith('[(');
          if (ATRIBUTOS_LIBRES.test(a.nombre) || ATRIBUTOS_LIBRES.test(a.crudo) || ix.directivas.has(a.nombre)) continue;
          if (esSalida && EVENTOS_DOM.test(a.nombre)) continue;
          if (a.nombre.endsWith('Change') && nombres.has(a.nombre.slice(0, -6))) continue;
          if (!nombres.has(a.nombre)) {
            const p = parecidos(a.nombre, nombres, 2);
            // Un atributo suelto, sin valor ni enlace, puede ser la ranura de un `<ng-content select="[x]">` de otro
            // componente: se avisa, no se corta.
            const suelto = a.valor === null && /^[a-z]/i.test(a.crudo);
            add({ regla: 'entrada-inexistente', gravedad: suelto ? 'aviso' : 'error', fragmento: a.crudo, mensaje: `\`<${n}>\` no tiene ${esSalida ? 'la salida' : 'la entrada'} \`${a.nombre}\`.`, usa: p.length ? `¿Querías \`${p.join('` o `')}\`? Sus ${esSalida ? 'salidas' : 'entradas'}: ${c.entradas.filter((x) => (x.c === 'output') === esSalida).map((x) => x.n).slice(0, 16).join(', ')}.` : `Sus ${esSalida ? 'salidas' : 'entradas'}: ${c.entradas.filter((x) => (x.c === 'output') === esSalida).map((x) => x.n).slice(0, 16).join(', ')}.`, fuente: F.componentes }, a.inicio);
            continue;
          }
          const ops = c.opciones[a.nombre];
          if (a.literal && a.valor !== null && ops && !ops.includes(a.valor) && !/^(true|false)$/.test(a.valor)) {
            add({ regla: 'valor-inexistente', gravedad: 'error', fragmento: `${a.crudo}="${a.valor}"`, mensaje: `\`${a.nombre}="${a.valor}"\` no es un valor de \`<${n}>\`.`, usa: `Uno de: ${ops.map((o) => `\`${o}\``).join(', ')}.`, fuente: F.componentes }, a.inicio);
          }
        }
      }
    }
    if (n === 'sc-dialog') continue;
    // title del navegador.
    const title = e.atributos.find((a) => /^(title|attr\.title)$/.test(a.nombre));
    if (title) {
      // En un elemento del HTML; en un `sc-*` solo si es del DS y no tiene esa entrada (los del Supervisor sí la tienen).
      const c = ix.componentes.get(n);
      const html = !n.includes('-');
      if (html || (c && !c.entradas.some((x) => x.n === 'title'))) add({ regla: 'title-nativo', gravedad: 'error', fragmento: title.crudo, mensaje: 'El `title` del navegador tarda, no se ve con teclado ni en táctil y no sigue al tema.', usa: '`pTooltip` con `tooltipPosition` (en un `sc-button` de solo icono, su `ariaLabel`: el tooltip sale solo).', fuente: F.tooltips }, title.inicio);
    }
    // Tooltips.
    const tip = atr('pTooltip');
    if (tip) {
      const pos = atr('tooltipPosition');
      if (!pos) add({ regla: 'tooltip-sin-posicion', gravedad: 'aviso', fragmento: 'pTooltip', mensaje: 'El tooltip no dice dónde sale: el de PrimeNG va a la derecha por defecto, que casi nunca es lo buscado.', usa: '`tooltipPosition="top"` (`"bottom"` en la barra superior).', fuente: F.tooltips }, tip.inicio);
      else if (pos.valor === 'left') add({ regla: 'tooltip-a-la-izquierda', gravedad: 'error', fragmento: 'tooltipPosition="left"', mensaje: 'A la izquierda tapa lo que se acaba de leer.', usa: '`top` (o `bottom` en la barra superior; `right` solo junto a una lista lateral).', fuente: F.tooltips }, pos.inicio);
    }
    // Iconos.
    if (n === 'sc-icon') {
      const nombre = atr('name');
      if (nombre?.literal && nombre.valor && !ix.iconos.has(nombre.valor) && !ix.alias[nombre.valor]) {
        add({ regla: 'icono-inexistente', gravedad: 'error', fragmento: `name="${nombre.valor}"`, mensaje: `«${nombre.valor}» no es un icono de Material Symbols ni un alias del DS: se pintaría como palabra.`, usa: (() => { const p = parecidos(nombre.valor, ix.iconos); return p.length ? `¿${p.map((x) => `\`${x}\``).join(', ')}?` : 'Un nombre de Material Symbols (fonts.google.com/icons).'; })(), fuente: F.iconos }, nombre.inicio);
      }
      for (const a of e.atributos) {
        const valor = a.valor?.trim() ?? '';
        const atado = /^style\.([a-z-]+)(?:\.([a-z%]+))?$/.exec(a.nombre);
        let retocado = false;
        if (a.nombre === 'style') retocado = [...`${valor};`.matchAll(DECLARACION)].some((d) => retocaElGlifo(d[1], d[2].trim()));
        else if (atado) {
          const [, prop, unidad] = atado;
          const numero = /^-?\d*\.?\d+$/.test(valor);
          // Atado a una expresión no se sabe el valor: escalar o mover el icono ya es el retoque (girarlo, no).
          if (prop === 'scale' || prop === 'translate') retocado = !/^'?(none|1|0)'?$/.test(valor);
          else if (prop === 'transform') retocado = a.literal ? retocaElGlifo(prop, valor) : /scale|translate|matrix/i.test(valor);
          else if (a.literal || numero) retocado = retocaElGlifo(prop, numero && unidad ? `${valor}${unidad}` : valor);
        }
        if (retocado) add(retoqueDeIcono(recorte(a.valor === null ? a.crudo : `${a.crudo}="${a.valor}"`)), a.inicio);
      }
      const talla = atr('size');
      if (talla?.valor && /^\d+$/.test(talla.valor.trim()) && !ix.tallas.has(talla.valor.trim())) {
        add({ regla: 'icono-talla', gravedad: 'error', fragmento: `${talla.crudo}="${talla.valor}"`, mensaje: `Talla de icono fuera de la escala (${talla.valor}).`, usa: `Una de: ${[...ix.tallas].join(', ')}.`, fuente: F.iconos }, talla.inicio);
      }
    }
    if (n === 'sc-button') {
      const icono = atr('icon');
      const label = atr('label');
      if (icono?.literal && icono.valor && !ix.iconos.has(icono.valor) && !ix.alias[icono.valor] && !/^pi /.test(icono.valor)) {
        add({ regla: 'icono-inexistente', gravedad: 'error', fragmento: `icon="${icono.valor}"`, mensaje: `«${icono.valor}» no es un icono de Material Symbols ni un alias del DS.`, fuente: F.iconos }, icono.inicio);
      }
      if (icono?.literal && label?.literal && label.valor) {
        const primera = normal(label.valor.split(/\s+/)[0]);
        const esperado = ix.conceptos.get(primera);
        if (esperado && esperado !== icono.valor && ix.alias[icono.valor ?? ''] !== esperado) {
          add({ regla: 'icono-de-otro-concepto', gravedad: 'aviso', fragmento: `icon="${icono.valor}" label="${label.valor}"`, mensaje: `«${label.valor}» tiene su icono en el DS: un concepto, un icono.`, usa: `\`${esperado}\` (SC_ICONS.${primera})`, fuente: F.iconos }, icono.inicio);
        }
      }
    }
    // Carga con spinner.
    if (/^(sc-progressspinner|p-progress-?spinner)$/i.test(n)) {
      add({ regla: 'carga-con-spinner', gravedad: 'aviso', fragmento: `<${n}>`, mensaje: 'Un spinner mientras llegan datos deja la página vacía y luego salta.', usa: '`<sc-skeleton>` con la forma del contenido, en su hueco (en una tabla, `[skeleton]` de `sc-datatable`). Un spinner vale para una acción en curso, no para cargar.', fuente: F.carga }, e.inicio);
    }
    // Imágenes sin hueco reservado.
    if (/^(img|iframe)$/.test(n)) {
      const tiene = (x: string) => e.atributos.some((a) => a.nombre === x || a.nombre === `attr.${x}`);
      if (!(tiene('width') && tiene('height')) && !/aspect-ratio/.test(e.texto)) {
        add({ regla: 'imagen-sin-dimensiones', gravedad: 'aviso', fragmento: recorte(e.texto, 60), mensaje: 'Sin `width` y `height` (ni `aspect-ratio`), la página salta al cargar la imagen.', usa: 'Sus dimensiones o un `aspect-ratio`.', fuente: F.saltos }, e.inicio);
      }
    }
    // Controles nativos donde el DS tiene su pieza.
    const nativo: Record<string, string> = { button: 'sc-button', select: 'sc-select', textarea: 'sc-textarea', hr: 'sc-divider' };
    let sc = nativo[n];
    if (n === 'input') {
      const tipo = atr('type')?.valor ?? 'text';
      sc = ({ text: 'sc-inputtext', email: 'sc-inputtext', search: 'sc-search', number: 'sc-inputnumber', password: 'sc-password', checkbox: 'sc-checkbox', radio: 'sc-radiobutton', date: 'sc-datepicker', time: 'sc-datepicker' } as Record<string, string>)[tipo];
    }
    if (sc) {
      add({ regla: 'control-nativo', gravedad: 'aviso', fragmento: `<${n}>`, mensaje: `\`<${n}>\` a pelo: el DS tiene \`<${sc}>\` con su etiqueta, ayuda, error, tallas y foco.`, usa: `\`<${sc}>\`. Si el nativo es a propósito (un título que se edita en su sitio, como el de Horarios), deja el porqué en un comentario.`, fuente: F.primeng }, e.inicio);
    }
    // .sc-text-* encima de un componente.
    const clase = atr('class');
    if (clase?.valor) {
      for (const k of clase.valor.split(/\s+/)) {
        if (/^sc-text-/.test(k) && !ix.nombresClaseTexto.has(k)) {
          add({ regla: 'clase-de-texto-inexistente', gravedad: 'error', fragmento: k, mensaje: `\`.${k}\` no es uno de los 14 text styles.`, usa: `Uno de: ${[...ix.nombresClaseTexto].map((x) => `\`.${x}\``).join(', ')}.`, fuente: F.tipografia }, clase.inicio);
        } else if (/^sc-text-/.test(k) && /^sc-/.test(n)) {
          add({ regla: 'clase-de-texto-en-componente', gravedad: 'aviso', fragmento: `<${n} class="${k}">`, mensaje: 'Una `.sc-text-*` encima de un componente del DS lo desconecta del tema (va sin capa y gana siempre).', usa: 'Si su texto tiene que verse distinto, se mueve su token.', fuente: F.tipografia }, clase.inicio);
        }
      }
    }
  }

  // Confirm de PrimeNG y servicios de modal retirados (en el .ts o en la plantilla).
  for (const m of t.matchAll(/\bConfirmationService\b/g)) {
    add({ regla: 'modal-retirado', gravedad: 'error', fragmento: 'ConfirmationService', mensaje: 'El confirm de PrimeNG a pelo no se usa.', usa: '`sc-alert-modal` (por `ScDynamicDialogService` o `injectAlertModal()`), o `ScConfirmService.request({ …, target })` para una frase junto a lo pulsado.', fuente: F.modales }, m.index ?? 0);
  }
  for (const m of t.matchAll(/\bScConfirmService\b[\s\S]{0,200}?\.(request|choose)\(/g)) {
    const i = (m.index ?? 0) + m[0].length;
    const llamada = t.slice(i, i + 500);
    const fin = llamada.indexOf(')');
    if (!/\btarget\b/.test(llamada.slice(0, fin < 0 ? 500 : Math.max(fin, 300)))) {
      add({ regla: 'confirm-sin-target', gravedad: 'error', fragmento: `.${m[1]}(…)`, mensaje: 'Sin `target` sale el confirm centrado, que se retiró.', usa: 'Pásale `target` (lo que se pulsó), o usa `sc-alert-modal` para una pregunta con su propio modal.', fuente: F.modales }, i);
    }
  }

  // Emojis.
  for (const m of t.matchAll(/[\u{1F000}-\u{1FAFF}]/gu)) {
    add({ regla: 'emoji', gravedad: 'error', fragmento: m[0], mensaje: 'Emoji en la interfaz: rompe el único idioma visual de iconos.', usa: '`<sc-icon name="…">` (Material Symbols). Qué icono dice cada cosa: herramienta `patron` con «iconos».', fuente: F.emoji }, m.index ?? 0);
  }

  // Textos.
  for (const x of textosDeLaPlantilla(t, es)) {
    const s = x.texto.trim();
    const primera = s.split(/\s+/)[0] ?? '';
    const ns = ix.noSeDice.get(normal(primera.replace(/[^\p{L}]/gu, '')));
    if (ns) add({ regla: 'glosario', gravedad: 'aviso', fragmento: s, mensaje: `«${primera}»: en el producto se dice «${ns.dice}» (${ns.usos} textos del Supervisor), nunca «${primera}».`, usa: `«${s.replace(primera, ns.dice)}»`, fuente: F.glosario }, x.i);
    if (/cambios sin guardar/i.test(s)) add({ regla: 'texto-retirado', gravedad: 'error', fragmento: s, mensaje: '«Cambios sin guardar» se quitó de los editores: ya lo dice «Descartar cambios», que solo sale con cambios.', usa: 'Nada: el botón «Descartar cambios» al aparecer.', fuente: F.guardar }, x.i);
    if (x.tipo === 'boton' && /^deshacer$/i.test(s)) add({ regla: 'barra-de-guardar', gravedad: 'aviso', fragmento: s, mensaje: 'En la barra de un editor, el botón que vuelve a lo guardado se llama «Descartar cambios». «Deshacer» es solo el del toast y el de la barra de lote (deshacen una acción ya hecha).', usa: '«Descartar cambios»', fuente: F.guardar }, x.i);
    if (x.tipo === 'boton' && /^(confirmar|aceptar|ok|vale|s[ií])$/i.test(s)) add({ regla: 'boton-generico', gravedad: 'aviso', fragmento: s, mensaje: `Un botón «${s}» no dice qué pasa. Una confirmación pregunta qué y a quién, y su botón repite el verbo.`, usa: 'El verbo de la acción: «Eliminar», «Descartar», «Guardar»…', fuente: F.copy }, x.i);
    if ((x.tipo === 'nombra' || x.tipo === 'boton') && /[^.]\.$/.test(s) && s.split(/\s+/).length <= 12) add({ regla: 'punto-final', gravedad: 'aviso', fragmento: s, mensaje: 'Lo que nombra (títulos, botones, tooltips, etiquetas) va sin punto final.', usa: `«${s.slice(0, -1)}»`, fuente: F.copy }, x.i);
    if (x.tipo === 'ayuda' && /\p{L}$/u.test(s) && s.split(/\s+/).length >= 3) add({ regla: 'punto-final', gravedad: 'aviso', fragmento: s, mensaje: 'La ayuda bajo un campo es una frase: acaba en punto.', usa: `«${s}.»`, fuente: F.copy }, x.i);
    const palabras = s.split(/\s+/).filter((w) => /^\p{L}/u.test(w));
    if (palabras.length >= 2 && palabras.length <= 8 && palabras.filter((w) => w.length > 3).length >= 2 && palabras.filter((w) => w.length > 3).every((w) => /^\p{Lu}\p{Ll}/u.test(w))) {
      add({ regla: 'mayusculas', gravedad: 'aviso', fragmento: s, mensaje: 'En español, mayúscula solo al principio (y en los nombres propios); «Nuevo Horario» es calco del inglés.', usa: `«${palabras[0]} ${s.slice(s.indexOf(palabras[1])).replace(/(^|\s)(\p{Lu})(\p{Ll})/gu, (_, e, a, b) => e + a.toLowerCase() + b)}»`, fuente: F.copy }, x.i);
    }
  }
}

/** Valida un fragmento. Devuelve los hallazgos ordenados (errores primero, por línea). */
export function validar(codigo: string, ix: Indices, fichero = ''): Hallazgo[] {
  const t = sinComentarios(codigo);
  const hallazgos: Hallazgo[] = [];
  const vistos = new Set<string>();
  const add = (h: Omit<Hallazgo, 'linea'>, i: number) => {
    const linea = lineaDe(t, i);
    const clave = `${h.regla}|${linea}|${h.fragmento}`;
    if (vistos.has(clave)) return;
    vistos.add(clave);
    hallazgos.push({ ...h, linea });
  };
  reglasDeEstilo(t, ix, add);
  reglasDePlantilla(t, ix, add, fichero);
  return hallazgos.sort((a, b) => (a.gravedad === b.gravedad ? a.linea - b.linea : a.gravedad === 'error' ? -1 : 1));
}

/** Lo que el validador mira, para decirlo junto al resultado: un «sin errores» no dice nada si no se sabe de qué. */
export const LO_QUE_MIRA =
  'colores y tokens (a mano, inventados, de paleta, de PrimeNG), PrimeNG a pelo donde hay `sc-*`, componentes que no ' +
  'existen o están retirados, entradas y valores de cada `sc-*`, iconos (nombre, talla, concepto), tooltips, `title`, ' +
  'tipografía, espaciado y radios con números, movimiento que recoloca, imágenes sin hueco, controles nativos, emojis, ' +
  'confirmaciones y textos (glosario, punto final, mayúsculas, «Descartar cambios»)';

export const LO_QUE_NO_MIRA =
  'el contraste real en pantalla, el orden de lectura y de foco, si la composición tiene sentido para la tarea, y los ' +
  'textos que llegan por traducción (`| translate`)';
