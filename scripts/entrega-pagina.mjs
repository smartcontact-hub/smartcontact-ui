/**
 * PINTA UNA ENTREGA: de `ficha.json` (lo que `scripts/entrega.mjs` leyó del prototipo) salen dos cosas.
 *
 *   ENTREGA.md   la hoja para el agente de desarrollo: piezas en PrimeNG con sus propiedades, textos exactos, medidas de
 *                las zonas propias en las variables de SU tema (el export del plugin de Figma) o con su valor, reglas
 *                comprobadas y cómo aceptar la pantalla contra las capturas
 *   index.html   la misma entrega para personas: cada estado con su captura, y al pasar por una pieza, un texto o una
 *                zona, se señala en la captura (lo que daba el modo de inspección de Figma)
 *
 * Va aparte de la captura para poder repintar sin volver a abrir el navegador: `node scripts/entrega-pagina.mjs <carpeta>`.
 * Todo lo que nombra es de PrimeNG, de su tema o del Kit: nada que solo exista en este repo (AGENTS.md §«Voz del código»),
 * porque lo lee quien no ve nuestro código. Por eso la hoja no dice `--sc-*` ni `.sc-text-*`: su tema no los trae.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** Propiedades que no dicen nada: el valor por defecto de PrimeNG o fontanería de este repo. */
const callada = (k, v, props) =>
  v === false ||
  /Key$/.test(k) ||
  (k === 'iconPos' && v === 'left') ||
  (k === 'iconDisplay' && v === 'input') ||
  (k === 'selectionMode' && v === 'single') ||
  (k === 'stepMinute' && v === 1) ||
  (k === 'surface' && v === 'card') ||
  (k === 'headingLevel' && v === 2) ||
  (k === 'showHeader' && v === true) ||
  (['filterPlaceholder', 'emptyFilterMessage'].includes(k) && !props.filter);

/** Qué propiedades cambian de una instancia a otra: no cuentan para juntar piezas iguales. */
const VARIA = new Set(['label', 'value', 'ariaLabel', 'content', 'title', 'message', 'header', 'checked', 'placeholder']);

/** Cómo se llama una pieza para quien la monta: el componente de PrimeNG, o el nombre que dice la tabla de equivalencias. */
export function nombreDe(p, eq) {
  if (p.clase === 'Tooltip') return 'Tooltip';
  const e = p.ds ? eq[p.ds] : null;
  if (e?.nombre) return e.nombre;
  return p.clase.replace(/^_/, '').replace(/Component$/, '');
}

/** El fragmento que un agente de desarrollo copiaría: la etiqueta de PrimeNG con lo que lleva puesto. */
export function fragmento(p, eq, props) {
  const attrs = Object.entries(props)
    .filter(([k, v]) => !callada(k, v, props))
    .map(([k, v]) => (typeof v === 'string' ? `${k}="${v}"` : `[${k}]="${v}"`));
  if (p.clase === 'Tooltip') return `pTooltip="${props.content ?? ''}"${attrs.filter((a) => !a.startsWith('content')).map((a) => ` ${a}`).join('')}`;
  const e = p.ds ? eq[p.ds] : null;
  if (/modal/.test(p.ds ?? '')) {
    const clase = p.ds.replace(/^sc-/, '').replace(/(^|-)(\w)/g, (_, __, c) => c.toUpperCase());
    const ent = Object.entries(props).filter(([k, v]) => !callada(k, v, props)).map(([k, v]) => `${k}: ${typeof v === 'string' ? `'${v}'` : v}`);
    return `ScDynamicDialogService.open(Sc${clase}Component, { inputValues: { ${ent.join(', ')} } })`;
  }
  if (e?.nombre && !e.primeng) return null;
  const tag = `p-${p.clase.toLowerCase()}`;
  return `<${tag}${attrs.map((a) => ` ${a}`).join('')} />`;
}

/** Las piezas de todos los estados, juntas cuando son la misma pieza con las mismas propiedades. */
export function piezasJuntas(ficha) {
  const grupos = new Map();
  for (const e of ficha.estados) {
    for (const p of e.piezas) {
      const fijas = Object.fromEntries(Object.entries(p.props).filter(([k, v]) => !VARIA.has(k) && !callada(k, v, p.props)));
      const clave = JSON.stringify([p.ds, p.clase, fijas]);
      const g = grupos.get(clave) ?? { ds: p.ds, clase: p.clase, fijas, valores: new Set(), estados: new Set(), maximo: 0, ejemplo: p };
      for (const k of ['label', 'value', 'content', 'title']) if (p.props[k] != null && p.props[k] !== '') g.valores.add(String(p.props[k]));
      g.estados.add(e.id);
      grupos.set(clave, g);
    }
    for (const g of grupos.values()) {
      const n = e.piezas.filter((p) => JSON.stringify([p.ds, p.clase]) === JSON.stringify([g.ds, g.clase]) && JSON.stringify(Object.fromEntries(Object.entries(p.props).filter(([k, v]) => !VARIA.has(k) && !callada(k, v, p.props)))) === JSON.stringify(g.fijas)).length;
      g.maximo = Math.max(g.maximo, n);
    }
  }
  return [...grupos.values()].map((g) => ({ ...g, valores: [...g.valores], estados: [...g.estados] }));
}

/** Los textos de todos los estados, una vez cada uno, con dónde salen. Los datos del ejemplo (horas, números) no son textos. */
export function textosJuntos(ficha) {
  const out = new Map();
  for (const e of ficha.estados) {
    for (const t of e.textos) {
      if (t.tipo === 'dato') continue;
      const texto = t.plantilla ?? t.texto;
      const clave = `${t.tipo}|${texto}`;
      const g = out.get(clave) ?? { texto, tipo: t.tipo, estados: [] };
      if (!g.estados.includes(e.id)) g.estados.push(e.id);
      out.set(clave, g);
    }
  }
  return [...out.values()];
}

/** Cada zona propia, medida en el primer estado en que sale. */
/** El estilo de texto por su nombre en el Kit (`sc-text-caption-semibold` → «caption semibold»). */
export const estiloDelKit = (clase) => clase.replace(/^sc-text-/, '').replace(/-/g, ' ');

/** Cuántas medidas de las zonas van en una variable del tema de desarrollo, de cuántas que son medida o color. */
export function enSuTema(ficha) {
  const medidas = zonasJuntas(ficha).flatMap((z) => z.reglas).filter((r) => r.desarrollo && (r.suelto || /var\(--/.test(r.valor)));
  return { conVariable: medidas.filter((r) => r.desarrollo.variable).length, total: medidas.length };
}

export function zonasJuntas(ficha) {
  const out = new Map();
  for (const e of ficha.estados) for (const z of e.zonas) if (!out.has(z.nombre)) out.set(z.nombre, { ...z, estado: e.id });
  return [...out.values()];
}

const fecha = (iso) => new Date(iso).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/Madrid' });
const reloj = (iso, zona) =>
  new Date(iso).toLocaleString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', timeZone: zona });
const celda = (s) => String(s).replace(/\|/g, '\\|').replace(/\n/g, ' ');

/* ── La hoja para el agente ───────────────────────────────────────────────────────────────────────────────────────── */

export function hoja(ficha) {
  const eq = ficha.equivalencias;
  const piezas = piezasJuntas(ficha);
  const textos = textosJuntos(ficha);
  const zonas = zonasJuntas(ficha);
  const num = (ids) => (ids.length === ficha.estados.length ? 'todos' : ids.map((id) => ficha.estados.findIndex((e) => e.id === id) + 1).join(', '));
  const L = [];
  L.push(`# Entrega · ${ficha.titulo}`, '');
  L.push(
    `> Hoja para el agente que monta esta pantalla. Sale del prototipo funcionando (${fecha(ficha.generada)}, versión \`${ficha.commit}\`): ` +
      'cada pieza, texto y medida de aquí se leyó de la pantalla, no se escribió a mano.',
    '',
  );
  if (!ficha.congelada) L.push('> **Piloto.** El enlace del prototipo es una vista previa que todavía cambia. En una entrega real es la versión congelada del ticket.', '');
  L.push('## Cómo usar esta hoja', '');
  const td = ficha.temaDesarrollo ?? {};
  L.push('1. Monta la pantalla con vuestra librería: **PrimeNG con vuestro tema, el que exporta el plugin de Figma (Theme Designer)**. Cada pieza dice qué componente es y qué propiedades lleva.');
  L.push(
    `2. Las medidas de las zonas propias van con la variable \`--p-*\` de vuestro tema que vale exactamente lo mismo; si no hay ninguna, con su valor, tal cual. No inventes ni redondees.${td.origen ? ` (Comparado con ${td.origen}.)` : ''}` +
      (td.raizTema ? ` Los px son los del Kit. Vuestro tema está pensado para una raíz de ${td.raizTema} px: con otra raíz, sus variables en rem cambian de tamaño y los px de esta hoja no.` : ''),
  );
  L.push(`3. Antes de dar la pantalla por buena, llega a cada estado por sus pasos, en una ventana de ${ficha.ventana.ancho}×${ficha.ventana.alto}, y compárala con su captura de \`estados/\`. Lo que no coincida, se arregla o se pregunta en el ticket.`);
  L.push('4. Las reglas de «Reglas que no cambian» se comprobaron una a una en el prototipo. Tienen que cumplirse igual.', '');
  L.push('## Qué es', '', ficha.queEs, '');
  L.push('## Prototipo', '');
  L.push(`- Enlace: ${ficha.prototipo}`);
  if (ficha.ahora) L.push(`- Las capturas se hicieron con el reloj fijo en el ${reloj(ficha.ahora, ficha.zona)} (${ficha.zona}): lo que depende de la hora («Ahora», el día de hoy) sale así.`);
  L.push('');

  L.push(`## Estados (${ficha.estados.length})`, '');
  ficha.estados.forEach((e, i) => {
    L.push(`### ${i + 1}. ${e.titulo}`, '');
    L.push(`- **Cuándo:** ${e.cuando}`);
    L.push(`- **Captura de aceptación:** \`${e.captura}\``);
    L.push(`- **Cómo llegar:** abre \`${e.ruta}\` en el prototipo${e.pasos.length ? '.' : ', sin tocar nada.'}`);
    e.pasos.forEach((p, j) => L.push(`  ${j + 1}. ${p}`));
    L.push('');
  });

  L.push('## Piezas', '');
  L.push('Juntas cuando son la misma pieza con las mismas propiedades. «Textos» son los rótulos de cada instancia; «Estados», los números de arriba.', '');
  L.push('| Pieza | Así, en vuestra librería | Textos | En los estados |', '| --- | --- | --- | --- |');
  for (const g of piezas) {
    const nombre = nombreDe(g, eq);
    const frag = fragmento(g, eq, { ...g.fijas, ...(g.clase === 'Tooltip' ? { content: '…' } : {}) });
    const como = frag ? `\`${frag}\`` : celda(eq[g.ds]?.como ?? '');
    const n = g.maximo > 1 ? ` ×${g.maximo}` : '';
    L.push(`| ${celda(nombre)}${n} | ${como} | ${celda(g.valores.map((v) => `«${v}»`).join(', ') || '—')} | ${num(g.estados)} |`);
  }
  L.push('');
  const propias = Object.entries(eq).filter(([, e]) => e?.como);
  if (propias.length) {
    L.push('Piezas que no son un PrimeNG directo:', '');
    for (const [, e] of propias) L.push(`- **${e.nombre}.** ${e.como}`);
    L.push('');
  }
  const iconos = [...new Set(ficha.estados.flatMap((e) => e.iconos.map((i) => i.nombre)))].sort();
  if (iconos.length) L.push(`**Iconos** (Smart Contact Icons, por su nombre): ${iconos.map((i) => `\`${i}\``).join(', ')}.`, '');

  L.push('## Textos exactos', '');
  L.push('Se copian tal cual, también las mayúsculas y la puntuación. Lo que va entre ‹ › sale de los datos (nombres, horas, cifras): la parte fija es el resto.', '');
  const porTipo = Map.groupBy(textos, (t) => t.tipo);
  const ORDEN = ['título', 'botón', 'etiqueta', 'etiqueta de campo', 'texto', 'ayuda', 'placeholder', 'tooltip', 'título del modal', 'modal', 'botón del modal', 'aviso', 'miga', 'nombre para el lector'];
  for (const tipo of [...ORDEN, ...[...porTipo.keys()].filter((k) => !ORDEN.includes(k))]) {
    const lista = porTipo.get(tipo);
    if (!lista?.length) continue;
    L.push(`**${tipo[0].toUpperCase()}${tipo.slice(1)}${tipo === 'nombre para el lector' ? ' (aria-label)' : ''}**`, '');
    for (const t of lista) L.push(`- «${t.texto}»${t.estados.length < ficha.estados.length ? ` · estados ${num(t.estados)}` : ''}`);
    L.push('');
  }

  L.push('## Medidas de las zonas propias', '');
  L.push('Lo que no hace ninguna pieza de PrimeNG y hay que montar a mano. Cada regla, con la variable de vuestro tema que vale lo mismo o con su valor.', '');
  for (const z of zonas) {
    L.push(`### ${z.nombre}${z.ancho ? ` · ${Math.round(z.ancho)} × ${Math.round(z.alto)} px` : ''}`, '');
    if (z.nota) L.push(z.nota, '');
    if (z.estiloDeTexto) L.push(`- Estilo de texto del Kit: ${estiloDelKit(z.estiloDeTexto)}`);
    for (const r of z.reglas) L.push(`- \`${r.propiedad}: ${(r.desarrollo ?? { css: r.valor }).css}\``);
    L.push('');
  }

  L.push('## Reglas que no cambian', '');
  ficha.reglas.forEach((r, i) => L.push(`${i + 1}. ${r.texto} *(comprobada en el prototipo, desde el estado ${num([r.estado])})*`));
  L.push('');
  if (ficha.fueraDeAlcance.length) {
    L.push('## Fuera de esta entrega', '');
    for (const f of ficha.fueraDeAlcance) L.push(`- ${f}`);
    L.push('');
  }
  return `${L.join('\n').replace(/\n{3,}/g, '\n\n').trim()}\n`;
}

/* ── La página para personas ──────────────────────────────────────────────────────────────────────────────────────── */

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function pagina(ficha) {
  const eq = ficha.equivalencias;
  const piezas = piezasJuntas(ficha);
  const suTema = enSuTema(ficha);
  // Lo que la página necesita, ya traducido a palabras de desarrollo: así el script del navegador solo pinta.
  const datos = {
    ventana: ficha.ventana,
    estados: ficha.estados.map((e) => ({
      id: e.id,
      titulo: e.titulo,
      cuando: e.cuando,
      ruta: e.ruta,
      pasos: e.pasos,
      captura: e.captura,
      alto: e.alto,
      piezas: e.piezas.map((p) => ({ nombre: nombreDe(p, eq), frag: fragmento(p, eq, p.props), caja: p.caja })),
      textos: e.textos.filter((t) => t.tipo !== 'dato').map((t) => ({ texto: t.plantilla ?? t.texto, tipo: t.tipo, caja: t.caja })),
      zonas: e.zonas.map((z) => ({
        nombre: z.nombre,
        nota: z.nota,
        estilo: z.estiloDeTexto ? estiloDelKit(z.estiloDeTexto) : null,
        ancho: z.ancho,
        alto: z.alto,
        reglas: z.reglas.map((r) => ({ propiedad: r.propiedad, css: (r.desarrollo ?? { css: r.valor }).css, variable: !!r.desarrollo?.variable })),
        caja: z.caja,
      })),
    })),
  };
  const meta = [
    `Generada el ${fecha(ficha.generada)}`,
    `versión ${ficha.commit}`,
    `ventana de ${ficha.ventana.ancho} × ${ficha.ventana.alto}`,
    ficha.ahora ? `reloj fijo: ${reloj(ficha.ahora, ficha.zona)}` : null,
  ].filter(Boolean);
  const cifras = [
    [ficha.estados.length, 'estados'],
    [piezas.length, 'piezas distintas'],
    [textosJuntos(ficha).length, 'textos exactos'],
    [ficha.reglas.length, 'reglas comprobadas'],
    [suTema.conVariable, `de ${suTema.total} medidas propias, en variables de su tema`],
  ];
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="claude:viewport-fit-sides" content="cover">
<title>Entrega de ${esc(ficha.titulo.split('·')[0].trim())}</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
/* VOICE work: una hoja de especificación para quien monta la pantalla, densa y ordenada
   IDEA el modo de inspección de una herramienta de diseño, pero sobre la pantalla funcionando
   PICTURE la captura de cada estado, grande, con cada pieza, texto o zona señalada al pasar por su fila
   COLOUR blanco, tinta casi negra, el azul del DS para lo elegido y un magenta de inspección para señalar
   TYPE Inter (la letra del DS) en todo
   LAYOUT portátil: cabecera con cifras, tira de estados, captura (2/3) + inspector (1/3); móvil: todo en una columna */
:root{color-scheme:light dark;--bg:light-dark(#ffffff,#0e1116);--panel:light-dark(#f6f7f9,#161a21);--ink:light-dark(#111827,#e7e9ee);--muted:light-dark(#4f5663,#a3a9b6);--line:light-dark(#e3e6eb,#2a303a);--accent:light-dark(#2457d6,#7aa2ff);--accent-soft:light-dark(#e9efff,#1c2740);--mark:light-dark(#d6127e,#ff5fb0);--ok:light-dark(#16834a,#4fd08a);--warn:light-dark(#9a5b00,#f0b44c)}
:root[data-theme=light]{color-scheme:light}
:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--ink);font:15px/1.55 Inter,system-ui,-apple-system,"Segoe UI",sans-serif;overflow-x:clip;-webkit-font-smoothing:antialiased}
.band{padding-block:clamp(20px,3vw,36px);padding-left:max(4vw,16px,env(safe-area-inset-left,0px));padding-right:max(4vw,16px,env(safe-area-inset-right,0px))}
.wrap{max-width:1480px;margin:0 auto}
h1{font-size:clamp(28px,2.6vw,36px);line-height:1.08;letter-spacing:-.02em;margin:0 0 6px;font-weight:700}
h2{font-size:20px;letter-spacing:-.01em;margin:0 0 12px;font-weight:600}
.lede{color:var(--muted);margin:0;max-width:96ch}
.cab{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:20px 32px;align-items:end}
.meta{color:var(--muted);font-size:13px;margin-top:10px;display:flex;flex-wrap:wrap;gap:4px 14px}
.acciones{display:flex;gap:8px;flex-wrap:wrap}
.btn{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 14px;border-radius:8px;border:1px solid var(--line);color:var(--ink);text-decoration:none;font-weight:500;font-size:14px;background:var(--bg);transition-property:background-color,border-color;transition-duration:150ms}
.btn:hover{border-color:var(--muted)}
.btn:active{scale:.96}
.btn--p{background:var(--ink);color:var(--bg);border-color:var(--ink)}
.cifras{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:1px;background:var(--line);border:1px solid var(--line);border-radius:12px;overflow:hidden;margin-top:18px}
.cifra{background:var(--bg);padding:10px 16px;display:flex;align-items:baseline;gap:8px}
.cifra b{font-size:24px;line-height:1.1;font-variant-numeric:tabular-nums;letter-spacing:-.02em}
.cifra span{color:var(--muted);font-size:13px}
.cifra--warn b{color:var(--warn)}
.piloto{margin-top:14px;padding:8px 14px;border-radius:10px;background:var(--accent-soft);font-size:14px}
.tira{display:flex;flex-wrap:wrap;gap:6px;padding:2px 0 12px}
.est{display:inline-flex;align-items:center;gap:8px;height:36px;padding:0 12px 0 6px;border:1px solid var(--line);background:var(--bg);border-radius:18px;cursor:pointer;color:var(--ink);font:inherit;font-size:14px;font-weight:500;white-space:nowrap;transition-property:border-color,background-color;transition-duration:150ms}
.est:hover{border-color:var(--muted)}
.est:active{scale:.96}
.est small{display:grid;place-items:center;width:24px;height:24px;border-radius:12px;background:var(--panel);color:var(--muted);font-size:12px;font-weight:600;font-variant-numeric:tabular-nums}
.est[aria-pressed=true]{border-color:var(--accent);background:var(--accent-soft)}
.est[aria-pressed=true] small{background:var(--accent);color:var(--bg)}
.vista{display:grid;grid-template-columns:minmax(0,2.55fr) minmax(0,1fr);gap:20px;align-items:start}
.real{display:inline-block;margin-top:8px;font-size:13px;color:var(--muted)}
.lienzo{position:relative;border-radius:10px;overflow:hidden;outline:1px solid light-dark(oklch(0 0 0/.1),oklch(1 0 0/.1));outline-offset:-1px;background:var(--panel)}
.lienzo img{display:block;width:100%;height:auto}
.caja{position:absolute;border:2px solid var(--mark);border-radius:3px;background:color-mix(in oklch,var(--mark) 10%,transparent);pointer-events:none;opacity:0;transition-property:opacity;transition-duration:120ms}
.caja.on{opacity:1}
.caja b{position:absolute;left:-2px;bottom:100%;margin-bottom:3px;background:var(--mark);color:#fff;font-size:12px;font-weight:600;padding:1px 6px;border-radius:4px;white-space:nowrap}
.insp{position:sticky;top:12px;border:1px solid var(--line);border-radius:12px;background:var(--bg);display:flex;flex-direction:column;max-height:calc(100svh - 24px)}
.insp__cab{padding:14px 16px 10px;border-bottom:1px solid var(--line)}
.insp__cab h3{margin:0 0 4px;font-size:16px}
.insp__cab p{margin:0;color:var(--muted);font-size:13px}
.pasos{margin:8px 0 0;padding-left:20px;font-size:13px}
.pasos code,.ruta{font-size:12px;background:var(--panel);padding:1px 5px;border-radius:4px}
.tabs{display:flex;gap:2px;padding:6px 8px 0;border-bottom:1px solid var(--line)}
.tab{border:0;background:none;color:var(--muted);font:inherit;font-size:13px;font-weight:500;padding:8px 10px;border-bottom:2px solid transparent;cursor:pointer}
.tab[aria-selected=true]{color:var(--ink);border-bottom-color:var(--accent)}
.lista{overflow:auto;padding:6px}
.fila{display:block;width:100%;text-align:left;border:0;background:none;font:inherit;color:var(--ink);padding:8px 10px;border-radius:8px;cursor:default}
.fila:hover,.fila.on{background:var(--panel)}
.fila b{font-weight:600;font-size:13px}
.fila i{font-style:normal;color:var(--muted);font-size:12px;margin-left:6px}
.fila code{display:block;margin-top:3px;font:12px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace;color:var(--muted);overflow-wrap:anywhere}
.fila .t{font-size:14px}
.regla{font:12px/1.5 ui-monospace,SFMono-Regular,Menlo,monospace;overflow-wrap:anywhere;color:var(--muted)}
.regla em{font-style:normal;color:var(--warn);font-family:Inter,system-ui,sans-serif;font-weight:500}
.regla .es{color:var(--ok)}
.dos{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1fr);gap:20px 40px}
.reglas{margin:0;padding:0;list-style:none;counter-reset:r}
.reglas li{position:relative;padding:10px 0 10px 34px;border-top:1px solid var(--line);counter-increment:r}
.reglas li::before{content:"✓";position:absolute;left:4px;top:10px;width:20px;height:20px;border-radius:50%;background:color-mix(in oklch,var(--ok) 14%,transparent);color:var(--ok);font-size:12px;font-weight:700;display:grid;place-items:center}
.reglas small{display:block;color:var(--muted);font-size:12px}
.scroll{overflow-x:auto}
table{border-collapse:collapse;width:100%;font-size:13px}
th,td{text-align:left;padding:8px 10px;border-top:1px solid var(--line);vertical-align:top}
th{font-weight:600;color:var(--muted);border-top:0}
td code{font:12px/1.45 ui-monospace,SFMono-Regular,Menlo,monospace;overflow-wrap:anywhere}
.fuera{margin:0;padding-left:18px;color:var(--muted)}
.pie{color:var(--muted);font-size:13px;border-top:1px solid var(--line)}
@media(max-width:980px){.vista,.dos{grid-template-columns:minmax(0,1fr)}.insp{position:static;max-height:none}.cab{grid-template-columns:minmax(0,1fr)}}
@media(max-width:600px){table{font-size:13px}th,td{padding:6px 4px}.cifras{grid-template-columns:repeat(2,minmax(0,1fr))}.cifra:last-child{grid-column:1/-1}.tira{flex-wrap:nowrap;overflow-x:auto}}
</style>
</head>
<body>
<header class="band"><div class="wrap">
  <div class="cab">
    <div>
      <h1>${esc(ficha.titulo)}</h1>
      <p class="lede">${esc(ficha.queEs)}</p>
      <div class="meta">${meta.map((m) => `<span>${esc(m)}</span>`).join('')}</div>
    </div>
    <div class="acciones">
      <a class="btn" href="${esc(ficha.prototipo)}">Abrir el prototipo</a>
      <a class="btn btn--p" href="ENTREGA.md">Hoja para tu agente</a>
    </div>
  </div>
  ${ficha.congelada ? '' : '<p class="piloto"><b>Piloto.</b> El prototipo enlazado es una vista previa que todavía cambia. En una entrega real, el enlace es la versión congelada del ticket.</p>'}
  <div class="cifras">${cifras.map(([n, t]) => `<div class="cifra${t.includes('sin variable') && n ? ' cifra--warn' : ''}"><b>${n}</b><span>${t}</span></div>`).join('')}</div>
</div></header>

<main class="band" style="padding-top:0"><div class="wrap">
  <nav class="tira" aria-label="Estados" id="tira"></nav>
  <div class="vista">
    <div><figure class="lienzo" id="lienzo" style="margin:0"><img id="captura" alt=""></figure><a class="real" id="real" href="#">Abrir la captura a tamaño real</a></div>
    <aside class="insp" aria-label="Inspector">
      <div class="insp__cab" id="cabEstado"></div>
      <div class="tabs" role="tablist" id="tabs"></div>
      <div class="lista" id="lista" role="tabpanel"></div>
    </aside>
  </div>
</div></main>

<section class="band"><div class="wrap dos">
  <div>
    <h2>Reglas que no cambian</h2>
    <ol class="reglas">${ficha.reglas.map((r) => `<li>${esc(r.texto)}<small>Comprobada en el prototipo · ${esc(ficha.estados.find((e) => e.id === r.estado)?.titulo ?? r.estado)}</small></li>`).join('')}</ol>
  </div>
  <div>
    <h2>Fuera de esta entrega</h2>
    <ul class="fuera">${ficha.fueraDeAlcance.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
  </div>
</div></section>

<section class="band"><div class="wrap">
  <h2>Cada pieza, en vuestra librería</h2>
  <div class="scroll"><table>
    <thead><tr><th>Pieza</th><th>Así, en PrimeNG con el tema</th><th>Textos</th><th>Estados</th></tr></thead>
    <tbody>${piezas
      .map((g) => {
        const frag = fragmento(g, eq, { ...g.fijas, ...(g.clase === 'Tooltip' ? { content: '…' } : {}) });
        return `<tr><td><b>${esc(nombreDe(g, eq))}</b>${g.maximo > 1 ? ` ×${g.maximo}` : ''}</td><td>${frag ? `<code>${esc(frag)}</code>` : esc(eq[g.ds]?.como ?? '')}</td><td>${esc(g.valores.map((v) => `«${v}»`).join(', ') || '—')}</td><td>${g.estados.length}</td></tr>`;
      })
      .join('')}</tbody>
  </table></div>
</div></section>

<footer class="band pie"><div class="wrap">Sale del prototipo funcionando: si la pantalla cambia, se vuelve a generar y esta página cambia con ella. La hoja <a href="ENTREGA.md">ENTREGA.md</a> dice lo mismo, para el agente de desarrollo.</div></footer>

<script type="application/json" id="datos">${JSON.stringify(datos).replace(/</g, '\\u003c')}</script>
<script>
{
  const D = JSON.parse(document.getElementById('datos').textContent);
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
  const TABS = [['piezas', 'Piezas'], ['textos', 'Textos'], ['zonas', 'Medidas']];
  let actual = 0;
  let tab = 'piezas';
  const leerHash = () => {
    const i = D.estados.findIndex((e) => '#' + e.id === location.hash);
    if (i >= 0) actual = i;
  };

  const tira = () => {
    $('tira').innerHTML = D.estados
      .map((e, i) => '<button class="est" aria-pressed="' + (i === actual) + '" data-i="' + i + '"><small>' + (i + 1) + '</small>' + esc(e.titulo) + '</button>')
      .join('');
  };

  const cajas = () => {
    const e = D.estados[actual];
    const lista = tab === 'piezas' ? e.piezas : tab === 'textos' ? e.textos : e.zonas;
    const fig = $('lienzo');
    fig.querySelectorAll('.caja').forEach((c) => c.remove());
    lista.forEach((x, i) => {
      if (!x.caja) return;
      const c = document.createElement('div');
      c.className = 'caja';
      c.dataset.i = i;
      c.style.left = (x.caja.x / D.ventana.ancho) * 100 + '%';
      c.style.top = (x.caja.y / D.ventana.alto) * 100 + '%';
      c.style.width = (x.caja.w / D.ventana.ancho) * 100 + '%';
      c.style.height = (x.caja.h / D.ventana.alto) * 100 + '%';
      const b = document.createElement('b');
      b.textContent = x.nombre || x.tipo;
      c.append(b);
      fig.append(c);
    });
  };

  const filas = () => {
    const e = D.estados[actual];
    let html = '';
    if (tab === 'piezas') html = e.piezas.map((p, i) => '<div class="fila" data-i="' + i + '"><b>' + esc(p.nombre) + '</b>' + (p.frag ? '<code>' + esc(p.frag) + '</code>' : '') + '</div>').join('');
    if (tab === 'textos') html = e.textos.map((t, i) => '<div class="fila" data-i="' + i + '"><span class="t">' + esc(t.texto) + '</span><i>' + esc(t.tipo) + '</i></div>').join('');
    if (tab === 'zonas')
      html = e.zonas
        .map((z, i) => '<div class="fila" data-i="' + i + '"><b>' + esc(z.nombre) + '</b><i>' + Math.round(z.ancho) + ' × ' + Math.round(z.alto) + ' px</i>' + (z.estilo ? '<div class="regla">texto del Kit: ' + esc(z.estilo) + '</div>' : '') + z.reglas.map((r) => '<div class="regla">' + esc(r.propiedad) + ': ' + (r.variable ? '<span class="es">' + esc(r.css) + '</span>' : esc(r.css)) + '</div>').join('') + '</div>')
        .join('');
    $('lista').innerHTML = html || '<div class="fila">Nada en este estado.</div>';
  };

  const pintar = () => {
    const e = D.estados[actual];
    $('captura').src = e.captura;
    $('real').href = e.captura;
    $('captura').alt = 'Captura del estado «' + e.titulo + '»';
    $('lienzo').style.aspectRatio = D.ventana.ancho + ' / ' + D.ventana.alto;
    $('cabEstado').innerHTML =
      '<h3>' + (actual + 1) + '. ' + esc(e.titulo) + '</h3><p>' + esc(e.cuando) + '</p>' +
      '<ol class="pasos"><li>Abre <span class="ruta">' + esc(e.ruta) + '</span></li>' + e.pasos.map((p) => '<li>' + esc(p) + '</li>').join('') + '</ol>';
    $('tabs').innerHTML = TABS.map(([k, t]) => '<button class="tab" role="tab" aria-selected="' + (k === tab) + '" data-tab="' + k + '">' + t + ' <span style="opacity:.6">' + (k === 'zonas' ? e.zonas.length : e[k].length) + '</span></button>').join('');
    tira();
    filas();
    cajas();
  };

  const marcar = (i, on) => {
    const c = $('lienzo').querySelector('.caja[data-i="' + i + '"]');
    if (c) c.classList.toggle('on', on);
    const f = $('lista').querySelector('.fila[data-i="' + i + '"]');
    if (f) f.classList.toggle('on', on);
  };

  $('tira').addEventListener('click', (ev) => {
    const b = ev.target.closest('.est');
    if (!b) return;
    actual = Number(b.dataset.i);
    history.replaceState(null, '', '#' + D.estados[actual].id);
    pintar();
  });
  $('tabs').addEventListener('click', (ev) => {
    const b = ev.target.closest('.tab');
    if (!b) return;
    tab = b.dataset.tab;
    pintar();
  });
  $('lista').addEventListener('mouseover', (ev) => {
    const f = ev.target.closest('.fila[data-i]');
    $('lienzo').querySelectorAll('.caja.on').forEach((c) => c.classList.remove('on'));
    $('lista').querySelectorAll('.fila.on').forEach((c) => c.classList.remove('on'));
    if (f) marcar(f.dataset.i, true);
  });
  $('lista').addEventListener('mouseleave', () => {
    $('lienzo').querySelectorAll('.caja.on').forEach((c) => c.classList.remove('on'));
    $('lista').querySelectorAll('.fila.on').forEach((c) => c.classList.remove('on'));
  });
  window.addEventListener('hashchange', () => { leerHash(); pintar(); });
  leerHash();
  pintar();
}
</script>
</body>
</html>
`;
}

/* ── La lista de limpieza (nuestra, no va en el zip) ──────────────────────────────────────────────────────────────── */

/**
 * Cada valor escrito a mano en las reglas de la pantalla (el barrido de `scripts/entrega.mjs`), una vez, con lo que lo
 * sustituye: el cambio mecánico (vale lo mismo), el que hay que decidir (lo más parecido no es igual) y lo que no tiene
 * lo que no tiene sustituto en el tema (variable nueva en el Kit, o se queda a sabiendas). Agrupado por regla, que es donde se
 * arregla en el código del prototipo.
 */
export function limpieza(ficha, hallazgos = []) {
  const iguales = hallazgos.filter((h) => h.propuesta?.igual);
  const parecidos = hallazgos.filter((h) => h.propuesta?.variable && !h.propuesta.igual);
  const ninguno = hallazgos.filter((h) => !h.propuesta?.variable);
  const fila = (...c) => `| ${c.map(celda).join(' | ')} |`;
  const cod = (x) => `\`${x}\``;
  const porRegla = (lista) => [...lista].sort((a, b) => a.selector.localeCompare(b.selector) || a.propiedad.localeCompare(b.propiedad));
  const L = [`# Limpieza antes de entregar · ${ficha.titulo}`, ''];
  L.push(
    `Valores escritos a mano en las reglas de la pantalla (versión ${cod(ficha.commit)}, ${fecha(ficha.generada)}), en los ${ficha.estados.length} estados de la entrega. ` +
      'No salen del Kit: ni nuestro tema ni el de desarrollo los tienen, y a desarrollo le llegan como valores sueltos. Esta lista es para quien trabaja la pantalla: no va en el zip.',
    '',
  );
  L.push(`**${hallazgos.length} valores**: ${iguales.length} con la variable ya en el tema, ${parecidos.length} con una parecida y ${ninguno.length} sin sustituto.`, '');
  if (iguales.length) {
    L.push(`## Ya existe la variable: cambio mecánico (${iguales.length})`, '');
    L.push(fila('Regla', 'Propiedad', 'Escrito', 'Cámbialo por'), fila('---', '---', '---', '---'));
    for (const h of porRegla(iguales)) L.push(fila(cod(h.selector), h.propiedad, cod(h.valor), cod(h.propuesta.css)));
    L.push('');
  }
  if (parecidos.length) {
    L.push(`## Hay una parecida: decide si vale (${parecidos.length})`, '');
    L.push(fila('Regla', 'Propiedad', 'Escrito', 'Se ve', 'Lo más cercano', 'Diferencia'), fila('---', '---', '---', '---', '---', '---'));
    for (const h of porRegla(parecidos)) L.push(fila(cod(h.selector), h.propiedad, cod(h.valor), h.calculado ? cod(h.calculado) : 'la pisa otra regla', cod(h.propuesta.css), h.propuesta.diferencia));
    L.push('');
  }
  if (ninguno.length) {
    L.push(`## Sin sustituto en el tema: variable nueva en el Kit, o se queda a sabiendas (${ninguno.length})`, '');
    L.push(fila('Regla', 'Propiedad', 'Escrito'), fila('---', '---', '---'));
    for (const h of porRegla(ninguno)) L.push(fila(cod(h.selector), h.propiedad, cod(h.valor)));
    L.push('');
  }
  return `${L.join('\n').trim()}\n`;
}

export function pintar(ficha, salida) {
  writeFileSync(join(salida, 'ENTREGA.md'), hoja(ficha));
  writeFileSync(join(salida, 'index.html'), pagina(ficha));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const carpeta = resolve(process.argv[2] ?? '.');
  pintar(JSON.parse(readFileSync(join(carpeta, 'ficha.json'), 'utf8')), carpeta);
  console.log(`✔ ENTREGA.md e index.html repintados en ${carpeta}`);
}
