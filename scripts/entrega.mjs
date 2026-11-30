#!/usr/bin/env node
/**
 * ENTREGA DE UNA PANTALLA A DESARROLLO, SACADA DEL PROTOTIPO (sin maqueta de Figma).
 *
 *   node scripts/entrega.mjs <pantalla>            p. ej. `node scripts/entrega.mjs horarios-editor`
 *   SC_SUPERVISOR_URL=http://localhost:4405 …     dónde sirve el prototipo (por defecto, el de los e2e)
 *
 * Por qué existe: desarrollo monta las pantallas con su librería (PrimeNG con el tema `smartcontact-tema`, DD-93), y hasta
 * hoy lo que recibía era el COA, la maqueta de Figma y el prototipo. La maqueta es una copia a mano del prototipo, se
 * desfasa y cuesta rehacerla en cada vuelta. Esto saca lo que la maqueta le daba (cómo se ve cada estado, qué pieza es
 * cada cosa, con qué propiedades, sus textos exactos y sus medidas en variables del tema) DIRECTAMENTE de la pantalla
 * funcionando, así que no puede ir por detrás del código: si un paso del manifiesto ya no llega a su estado, o una regla
 * deja de cumplirse, sale con 1 y no hay entrega.
 *
 * Qué lee:
 *   entregas/<pantalla>.mjs        el manifiesto: los estados (con los pasos para llegar, en palabras y en código), las
 *                                  zonas propias que hay que medir, las reglas que no cambian (cada una con su comprobación)
 *                                  y lo que queda fuera
 *   entregas/equivalencias.mjs     cómo se llama en la librería de desarrollo cada pieza del DS que no es un PrimeNG directo
 *   projects/sc-docs/public/components/_component-api.json   qué PrimeNG lleva dentro cada pieza del DS (generado)
 *   las seis capas de tokens       qué variables `--sc-*` tiene desarrollo (van en `smartcontact-tokens.css` del tema)
 *
 * Qué hace, por estado: abre la ruta con el reloj fijo del manifiesto (lo de «ahora» sale igual siempre), da sus pasos, hace
 * la captura de aceptación a 1440×900 y lee de la pantalla viva, con las herramientas de depuración de Angular (por eso
 * necesita `ng serve`, no un build de producción): cada componente de PrimeNG con las propiedades que lleva puestas, cada
 * texto visible (y los que no se ven: tooltips y nombres para el lector), cada icono, y de cada zona propia las reglas CSS
 * tal como están escritas, con sus `var()` resueltas hasta una variable del tema.
 *
 * Qué escribe (no se commitea): `.cache/entrega/<pantalla>/` con `ficha.json`, las capturas en `estados/`, y lo que pintan
 * `scripts/entrega-pagina.mjs` (la página para personas) y su `ENTREGA.md` (la hoja para el agente de desarrollo); y
 * `.cache/entrega/entrega-<pantalla>.zip` con todo, que es lo que se adjunta al ticket.
 *
 * `SC_PROTOTIPO_REPO` apunta al árbol que sirve el prototipo cuando no es este (otra rama en otro worktree): de él sale la
 * versión que firma la entrega.
 *
 * Con un Chromium distinto del de Playwright (una sesión en la nube), `SC_CHROMIUM=/ruta/al/chrome`.
 */
/* global window, document, getComputedStyle, DOMRect, scrollX, scrollY, NodeFilter -- `leerPantalla` corre en la página */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { chromium } from '@playwright/test';

import { pintar } from './entrega-pagina.mjs';

const ROOT = resolve(import.meta.dirname, '..');
const BASE = (process.env.SC_SUPERVISOR_URL || 'http://localhost:4405').replace(/\/$/, '');
const CAPAS = join(ROOT, 'projects/design-tokens/src/lib/styles/tokens/layers');
const API = join(ROOT, 'projects/sc-docs/public/components/_component-api.json');
const ANCHO = 1440;
const ALTO = 900;

/**
 * Las propiedades de cada componente de PrimeNG que deciden cómo se ve o cómo se comporta. El resto (tabindex, `pt`,
 * z-index, a qué se ancla el panel) es fontanería que su librería ya resuelve igual. `varia` son las que cambian de una
 * instancia a otra (el texto de cada botón): se listan aparte para poder juntar las piezas iguales en una fila.
 */
export const PROPIEDADES = {
  Button: { ver: ['severity', 'outlined', 'text', 'link', 'size', 'icon', 'iconPos', 'rounded', 'disabled'], varia: ['label'] },
  Tag: { ver: ['severity', 'rounded', 'icon'], varia: ['value'] },
  Badge: { ver: ['severity', 'badgeSize', 'size'], varia: ['value'] },
  Select: { ver: ['filter', 'placeholder', 'filterPlaceholder', 'emptyFilterMessage', 'showClear', 'size', 'checkmark', 'editable', 'disabled'], varia: ['ariaLabel'] },
  DatePicker: { ver: ['timeOnly', 'hourFormat', 'stepMinute', 'showIcon', 'iconDisplay', 'placeholder', 'size', 'selectionMode', 'showButtonBar', 'disabled'], varia: ['ariaLabel'] },
  ToggleSwitch: { ver: ['disabled', 'readonly'], varia: ['ariaLabel'] },
  Message: { ver: ['severity', 'variant', 'icon', 'closable', 'size'], varia: [] },
  InputText: { ver: ['size', 'placeholder', 'disabled', 'invalid'], varia: ['ariaLabel'] },
  Popover: { ver: ['dismissable', 'showCloseIcon'], varia: [] },
  Dialog: { ver: ['modal', 'closable', 'draggable', 'resizable', 'dismissableMask', 'closeOnEscape', 'position'], varia: ['header'] },
  Tooltip: { ver: ['tooltipPosition', 'tooltipEvent', 'showDelay', 'hideDelay'], varia: ['content'] },
  ScAlertModalComponent: { ver: ['variant', 'surface', 'actionLabel', 'secondaryActionLabel', 'tertiaryActionLabel'], varia: ['title', 'message'] },
  ScCustomModalComponent: { ver: ['showCloseButton', 'width'], varia: ['title'] },
};

/** Las propiedades CSS que se cuentan de una zona propia: las que deciden su forma, no las que hereda o resetea. */
export const CSS_QUE_CUENTA = [
  'display', 'flex-direction', 'flex-wrap', 'align-items', 'justify-content', 'gap', 'row-gap', 'column-gap',
  'grid-template-columns', 'grid-template-rows', 'padding', 'padding-block', 'padding-inline', 'padding-top', 'padding-right',
  'padding-bottom', 'padding-left', 'inline-size', 'block-size', 'width', 'height', 'min-inline-size', 'max-inline-size',
  'min-block-size', 'max-block-size', 'border', 'border-top', 'border-bottom', 'border-left', 'border-right', 'border-color',
  'border-width', 'border-style', 'border-radius', 'background', 'background-color', 'color', 'font-size', 'line-height',
  'font-weight', 'font-family', 'letter-spacing', 'box-shadow', 'text-transform', 'white-space', 'overflow',
];

/** Las variables `--sc-*` que tiene desarrollo: las de las seis capas, que viajan en `smartcontact-tokens.css` del tema. */
export function variablesDelTema(capas = CAPAS) {
  const nombres = new Set();
  for (const f of ['01-primitive', '02-semantic', '03-palette', '04-component', '05-extensions', '07-dark']) {
    const css = readFileSync(join(capas, `${f}.css`), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of css.matchAll(/(--sc-[\w-]+)\s*:/g)) nombres.add(m[1]);
  }
  return nombres;
}

/**
 * De cada pieza del DS, qué PrimeNG lleva dentro (del contrato generado) y, si no lleva ninguno o desarrollo la tiene con
 * su propio nombre, lo que dice `entregas/equivalencias.mjs`. Una pieza que no sale en ninguno de los dos es un error:
 * desarrollo no puede montar lo que no sabe cómo se llama en su librería.
 */
export async function equivalencias() {
  const api = JSON.parse(readFileSync(API, 'utf8'));
  const { default: propias } = await import(pathToFileURL(join(ROOT, 'entregas/equivalencias.mjs')).href);
  const out = {};
  for (const c of api.components) {
    out[c.selector] = { primeng: c.primengPrincipal ?? null, kit: c.figma ?? null, estado: c.estado };
  }
  for (const [sel, e] of Object.entries(propias)) out[sel] = { ...(out[sel] ?? {}), ...e };
  return out;
}

/* ── En la página (se serializa: nada de cierres sobre el módulo) ─────────────────────────────────────────────────── */

/**
 * Lo que se lee de la pantalla viva en un estado: piezas, textos e iconos, con su caja (para señalarlos en la captura).
 * `ds` es el conjunto de piezas del DS con el PrimeNG que llevan dentro; `props` las propiedades que cuentan.
 */
function leerPantalla({ ds, props }) {
  const ng = window.ng;
  if (!ng?.getComponent) throw new Error('Sin las herramientas de depuración de Angular: sirve el prototipo con `ng serve`.');
  const ZONAS = ['main', 'header.top-bar', '.p-dialog', '.p-popover', '.p-tooltip', '.p-toast', '.p-overlay-mask'];
  const raices = ZONAS.flatMap((s) => [...document.querySelectorAll(s)]).filter((el, i, a) => !a.some((o, j) => j !== i && o.contains(el)));
  // En la barra de arriba solo cuenta lo de la pantalla: sus acciones y el último paso de la miga (el nombre).
  const fuera = (el) => !!el.closest('.top-bar') && !el.closest('.top-bar__actions, [data-topbar-actions], .p-breadcrumb-list > li:last-child, .top-bar__right') && !el.closest('.p-button');
  // Un componente con `display: contents` no tiene caja propia: la suya es la de sus hijos.
  const rect = (el) => {
    const r = el.getBoundingClientRect();
    if ((r.width >= 1 && r.height >= 1) || getComputedStyle(el).display !== 'contents') return r;
    const hijos = [...el.children].map(rect).filter((x) => x.width >= 1 && x.height >= 1);
    if (!hijos.length) return r;
    const x = Math.min(...hijos.map((h) => h.left));
    const y = Math.min(...hijos.map((h) => h.top));
    return new DOMRect(x, y, Math.max(...hijos.map((h) => h.right)) - x, Math.max(...hijos.map((h) => h.bottom)) - y);
  };
  const visible = (el) => {
    const r = rect(el);
    if (r.width < 1 || r.height < 1) return false;
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return false;
    }
    return true;
  };
  const caja = (el) => {
    const r = rect(el);
    return { x: Math.round(r.x + scrollX), y: Math.round(r.y + scrollY), w: Math.round(r.width), h: Math.round(r.height) };
  };
  const leer = (inst, lista) => {
    const meta = ng.getDirectiveMetadata?.(inst);
    const alias = meta?.inputs ?? {};
    const out = {};
    for (const [prop, nombre] of Object.entries(alias)) {
      const clave = typeof nombre === 'string' ? nombre : (nombre?.alias ?? prop);
      if (lista && !lista.includes(clave) && !lista.includes(prop)) continue;
      let v = inst[prop];
      if (typeof v === 'function' && v.length === 0) {
        try { v = v(); } catch { continue; }
      }
      if (v === undefined || v === null || v === '' || typeof v === 'function' || typeof v === 'object') continue;
      out[clave] = v;
    }
    return out;
  };

  const piezas = [];
  const iconos = [];
  const vistos = new Set();
  for (const raiz of raices) {
    for (const el of [raiz, ...raiz.querySelectorAll('*')]) {
      if (fuera(el) || !visible(el)) continue;
      const tag = el.tagName.toLowerCase();
      // Los tooltips de PrimeNG son una directiva sobre otro elemento: su texto no se ve hasta pasar por encima.
      for (const d of ng.getDirectives?.(el) ?? []) {
        if (d?.constructor?.name !== 'Tooltip') continue;
        const p = leer(d, [...props.Tooltip.ver, ...props.Tooltip.varia, 'pTooltip']);
        const texto = typeof d.content === 'string' ? d.content : typeof p.pTooltip === 'string' ? p.pTooltip : (d.getOption?.('tooltipLabel') ?? '');
        if (!texto) continue;
        piezas.push({ ds: null, clase: 'Tooltip', props: { ...p, content: texto }, caja: caja(el) });
      }
      if (tag === 'sc-icon') {
        const inst = ng.getComponent(el);
        const n = typeof inst?.name === 'function' ? inst.name() : inst?.name;
        if (n) iconos.push({ nombre: n, caja: caja(el) });
        continue;
      }
      if (!tag.startsWith('sc-') && !tag.startsWith('p-')) continue;
      if (vistos.has(el)) continue;
      // Lo de dentro de un aviso lo pone el aviso (sus botones salen de sus entradas): cuenta el aviso, no sus partes.
      if (el.parentElement?.closest('sc-alert-modal')) continue;
      const inst = ng.getComponent(el);
      if (!inst) continue;
      const clase = inst.constructor?.name?.replace(/\d+$/, '') ?? tag;
      if (tag.startsWith('sc-')) {
        if (!(tag in ds)) continue; // los componentes de la propia pantalla se miden como zonas, no son piezas
        const principal = ds[tag]?.primeng;
        let dentro = principal ? el.querySelector(`p-${principal}`) : null;
        // Los modales del DS se pintan dentro de un Dialog: el que cuenta es el propio (desarrollo tiene el mismo).
        if (/Modal/.test(clase)) dentro = null;
        if (tag === 'sc-custom-modal' && el.closest('sc-alert-modal')) continue;
        if (dentro) vistos.add(dentro);
        const pInst = dentro ? ng.getComponent(dentro) : null;
        const pClase = pInst?.constructor?.name?.replace(/\d+$/, '') ?? null;
        const lista = props[pClase ?? clase];
        const leidas = pInst ? leer(pInst, lista ? [...lista.ver, ...lista.varia] : null) : leer(inst, lista ? [...lista.ver, ...lista.varia] : null);
        if (pClase === 'ToggleSwitch') leidas.checked = !!dentro.querySelector('input')?.checked;
        if (pClase === 'Button' && !leidas.label) {
          const ic = el.querySelector('sc-icon');
          const n = ic ? ng.getComponent(ic)?.name : null;
          if (n) leidas.icon = typeof n === 'function' ? n() : n;
          const b = el.querySelector('button');
          if (b?.getAttribute('aria-label')) leidas.ariaLabel = b.getAttribute('aria-label');
        }
        piezas.push({ ds: tag, clase: pClase ?? clase, props: leidas, caja: caja(el) });
      } else {
        const lista = props[clase];
        if (!lista) continue; // un p-* que no es pieza (overlay, máscara)
        if (el.closest('sc-select, sc-datepicker, sc-button, sc-tag, sc-badge, sc-message, sc-toggleswitch, sc-inputtext')) continue;
        piezas.push({ ds: null, clase, props: leer(inst, [...lista.ver, ...lista.varia]), caja: caja(el) });
      }
    }
  }

  // Los textos: cada bloque con texto visible, una vez, con lo que es. Lo de dentro de un icono es su ligadura, no texto.
  const BLOQUE = 'button, a, label, h1, h2, h3, h4, h5, h6, p, li, th, td, [role=status], [role=note], [role=alert], .p-tag, .p-badge, .p-message-text, .p-dialog-title, .p-tooltip-text, .p-toast-summary, .p-toast-detail, .p-breadcrumb-item-label, .p-select-label, span';
  const tipo = (el) => {
    if (el.closest('.p-tooltip')) return 'tooltip';
    if (el.closest('.top-bar') && !el.closest('.p-button')) return 'miga';
    if (el.closest('.p-toast')) return 'aviso';
    if (el.closest('.p-dialog') && el.matches('h1, h2, h3, .p-dialog-title, [class*=title]')) return 'título del modal';
    if (el.closest('.p-dialog') && el.closest('button')) return 'botón del modal';
    if (el.closest('.p-dialog')) return 'modal';
    if (el.closest('button, a, [role=button]')) return 'botón';
    if (el.matches('h1, h2, h3, h4, h5, h6') || el.closest('h1, h2, h3, h4, h5, h6')) return 'título';
    if (el.closest('.p-tag, .p-badge')) return 'etiqueta';
    if (el.closest('.p-message, [role=alert], [role=status], [role=note]')) return 'ayuda';
    if (el.closest('label')) return 'etiqueta de campo';
    if (el.closest('.top-bar')) return 'miga';
    return 'texto';
  };
  const textos = [];
  const usados = new Set();
  for (const raiz of raices) {
    const walker = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      if (!n.nodeValue.trim()) continue;
      const padre = n.parentElement;
      if (!padre || padre.closest('sc-icon, .material-symbols-outlined, script, style') || fuera(padre) || !visible(padre)) continue;
      let bloque = padre.closest(BLOQUE) ?? padre;
      // El bloque de fuera manda: «Aplicado en 3 sitios» es un texto, no «Aplicado en» y «3 sitios».
      for (let e = bloque.parentElement; e && e !== raiz.parentElement; e = e.parentElement) if (e.matches(BLOQUE) && e.matches(':not(span)')) bloque = e;
      if (usados.has(bloque) || [...usados].some((u) => u.contains(bloque))) continue;
      usados.add(bloque);
      // Texto a texto, con un espacio entre elementos distintos: «Reclamaciones» y «Web Chat» van en dos spans pegados.
      const trozos = [];
      const w2 = document.createTreeWalker(bloque, NodeFilter.SHOW_TEXT);
      for (let t = w2.nextNode(); t; t = w2.nextNode()) {
        if (!t.nodeValue.trim() || t.parentElement.closest('sc-icon, .material-symbols-outlined')) continue;
        if (!visible(t.parentElement)) continue;
        trozos.push(t.nodeValue);
      }
      const texto = trozos.join(' ').replace(/\s+/g, ' ').replace(/\s+([,.;:)])/g, '$1').trim();
      if (!texto) continue;
      textos.push({ texto, tipo: tipo(bloque), caja: caja(bloque) });
    }
    // Lo que solo oye el lector de pantalla: botones e iconos con nombre y sin texto a la vista.
    for (const el of raiz.querySelectorAll('[aria-label]')) {
      if (fuera(el) || !visible(el) || el.closest('[class*=dropdown], .p-datepicker-panel')) continue;
      const nombre = el.getAttribute('aria-label').trim();
      const aLaVista = el.textContent.replace(/\s+/g, ' ').trim();
      if (!nombre || aLaVista.includes(nombre)) continue;
      textos.push({ texto: nombre, tipo: 'nombre para el lector', caja: caja(el) });
    }
    for (const el of raiz.querySelectorAll('input[placeholder]')) {
      if (!visible(el) || el.value) continue;
      textos.push({ texto: el.getAttribute('placeholder'), tipo: 'placeholder', caja: caja(el) });
    }
  }
  return { piezas, textos, iconos, alto: document.documentElement.scrollHeight };
}

/* ── Zonas propias: las reglas tal como están escritas, por el protocolo de DevTools ──────────────────────────────── */

/** Las declaraciones de un nodo, en orden de cascada (la última gana), sin las de reset ni las del navegador. */
const declaraciones = (reglas = [], inline) => {
  const out = [];
  for (const r of reglas) {
    if (r.rule.origin !== 'regular') continue;
    const sel = r.rule.selectorList.text;
    if (/(^|[\s,(>])\*/.test(sel) && !/\.[\w-]/.test(sel.replace(/:where\([^)]*\)/g, ''))) continue;
    const capas = (r.rule.layers ?? []).map((l) => l.text).join('>');
    if (/reset/.test(capas)) continue;
    for (const p of r.rule.style.cssProperties) if (p.text && !p.disabled && p.parsedOk !== false) out.push([p.name, p.value]);
  }
  for (const p of inline?.cssProperties ?? []) if (p.text && !p.disabled) out.push([p.name, p.value]);
  return out;
};

/**
 * Resuelve los `var()` de un valor hasta una variable que tiene desarrollo (`--sc-*` del tema o `--p-*` de PrimeNG) o un
 * literal. Las variables de la propia pantalla (`--tp-*`, `--s-2`) no existen fuera de este repo: se sustituyen por lo
 * que valen, buscando su declaración en el nodo y, si no, en sus antepasados, como hace la cascada.
 */
export function resolverVar(valor, buscar, tema, profundidad = 0) {
  if (profundidad > 12) return valor;
  return valor.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*((?:[^()]|\([^()]*\))*))?\)/g, (todo, nombre, respaldo) => {
    if (tema.has(nombre) || nombre.startsWith('--p-')) return `var(${nombre})`;
    const dicho = buscar(nombre);
    if (dicho != null) return resolverVar(dicho, buscar, tema, profundidad + 1);
    if (respaldo != null) return resolverVar(respaldo.trim(), buscar, tema, profundidad + 1);
    return todo;
  });
}

/**
 * Lo que es dato del ejemplo dentro de un texto, entre ‹ ›: nombres de la semilla, horas y cifras. Así desarrollo ve qué
 * parte es fija («Aplicado en ‹3› sitios») y qué parte sale de sus datos. Un texto que es todo dato no es un texto de la
 * pantalla: sale como `dato` y no entra en la lista de textos exactos.
 */
export function conDatos(texto, datos) {
  let plantilla = texto;
  const marcas = [];
  const guardar = (m) => {
    marcas.push(m);
    return `\uE000${marcas.length - 1}\uE001`;
  };
  for (const d of [...datos].sort((a, b) => String(b).length - String(a).length)) {
    const re = d instanceof RegExp ? new RegExp(d.source, d.flags.includes('g') ? d.flags : `${d.flags}g`) : new RegExp(d.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
    plantilla = plantilla.replace(re, guardar);
  }
  plantilla = plantilla.replace(/\b\d{1,2}:\d{2}\b|(?<![\w\uE000])\d+(?![\w\uE001])/g, guardar);
  const soloDato = !plantilla.replace(/\uE000\d+\uE001/g, '').replace(/[\s,.;:–\-—h()y·+]/g, '');
  plantilla = plantilla.replace(/\uE000(\d+)\uE001/g, (_, i) => `‹${marcas[Number(i)]}›`);
  return soloDato ? { tipo: 'dato', plantilla } : { plantilla };
}

/** El valor calculado de una propiedad, también de las abreviadas (`padding`, `gap`, `border`), que el navegador no da. */
export function calculadoDe(n, c) {
  const cuatro = (a, b, d, e) => (a === d && b === e ? (a === b ? a : `${a} ${b}`) : `${a} ${b} ${d} ${e}`);
  const lados = (pre, post = '') => cuatro(c[`${pre}-top${post}`], c[`${pre}-right${post}`], c[`${pre}-bottom${post}`], c[`${pre}-left${post}`]);
  switch (n) {
    case 'gap': return c['row-gap'] === c['column-gap'] ? c['row-gap'] : `${c['row-gap']} ${c['column-gap']}`;
    case 'padding': return lados('padding');
    case 'padding-block': return `${c['padding-top']} ${c['padding-bottom']}`;
    case 'padding-inline': return `${c['padding-left']} ${c['padding-right']}`;
    case 'border': case 'border-width': return `${c['border-top-width']} ${c['border-top-style']} ${c['border-top-color']}`;
    case 'border-color': return c['border-top-color'];
    case 'border-radius': return c['border-top-left-radius'];
    case 'background': return c['background-color'];
    case 'inline-size': return c.width;
    case 'block-size': return c.height;
    case 'min-inline-size': return c['min-width'];
    case 'max-inline-size': return c['max-width'];
    case 'min-block-size': return c['min-height'];
    case 'max-block-size': return c['max-height'];
    default: return c[n] ?? null;
  }
}

/**
 * Un valor de diseño escrito a mano, sin variable del tema detrás: un color, o una medida que no es 0 ni un porcentaje.
 * Desarrollo lo copiaría tal cual y se quedaría fuera del tema; aquí sale marcado para decidir antes de entregar.
 */
export function suelto(valor) {
  // Una raya de 1px es una raya, no una medida que haya que sacar del tema.
  const sinVar = valor.replace(/var\([^()]*(?:\([^()]*\)[^()]*)*\)/g, '').replace(/(^|\s)1px(?=\s|$)/g, ' ');
  return /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(|oklch\(|color-mix\(/i.test(sinVar) || /(^|[\s(,])(?!0(?:\.0+)?(?:px|rem)\b)\d*\.?\d+(px|rem|em)\b/.test(sinVar);
}

async function medirZona(cdp, raiz, selector, tema) {
  const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: raiz, selector });
  if (!nodeIds.length) return null;
  const nodeId = nodeIds[0];
  const m = await cdp.send('CSS.getMatchedStylesForNode', { nodeId });
  const propias = declaraciones(m.matchedCSSRules, m.inlineStyle);
  const antepasados = (m.inherited ?? []).map((h) => declaraciones(h.matchedCSSRules, h.inlineStyle));
  const buscar = (nombre) => {
    for (const lista of [propias, ...antepasados]) {
      const d = lista.findLast(([n]) => n === nombre);
      if (d) return d[1];
    }
    return null;
  };
  const { computedStyle } = await cdp.send('CSS.getComputedStyleForNode', { nodeId });
  const calculado = Object.fromEntries(computedStyle.map((c) => [c.name, c.value]));
  const reglas = {};
  for (const [n, v] of propias) if (CSS_QUE_CUENTA.includes(n)) reglas[n] = v;
  const out = [];
  for (const [n, v] of Object.entries(reglas)) {
    const escrito = resolverVar(v, buscar, tema);
    out.push({ propiedad: n, valor: escrito, calculado: calculadoDe(n, calculado), suelto: suelto(escrito) });
  }
  const { model } = await cdp.send('DOM.getBoxModel', { nodeId }).catch(() => ({ model: null }));
  const { attributes = [] } = await cdp.send('DOM.getAttributes', { nodeId });
  const clase = attributes[attributes.indexOf('class') + 1] ?? '';
  const estiloDeTexto = clase.split(/\s+/).find((c) => /^sc-text-/.test(c)) ?? null;
  const b = model?.border;
  const caja = b ? { x: Math.round(b[0]), y: Math.round(b[1]), w: Math.round(b[2] - b[0]), h: Math.round(b[5] - b[1]) } : null;
  return { reglas: out, ancho: model?.width ?? null, alto: model?.height ?? null, estiloDeTexto, caja };
}

/* ── Orquesta ─────────────────────────────────────────────────────────────────────────────────────────────────────── */

const navegador = () => chromium.launch(process.env.SC_CHROMIUM ? { executablePath: process.env.SC_CHROMIUM } : {});

/** Un contexto limpio por estado (nada de lo tocado en otro se cuela) con el reloj del manifiesto. */
async function abrir(browser, m, estado, escala = 1) {
  const ctx = await browser.newContext({ viewport: { width: ANCHO, height: ALTO }, deviceScaleFactor: escala, locale: 'es-ES', timezoneId: m.zona ?? 'Europe/Madrid' });
  if (m.ahora) await ctx.clock.setFixedTime(new Date(m.ahora));
  const page = await ctx.newPage();
  const errores = [];
  page.on('pageerror', (e) => errores.push(e.message));
  await page.goto(`${BASE}${estado.ruta}`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.mouse.move(ANCHO - 2, ALTO - 2);
  for (const paso of estado.pasos ?? []) {
    try {
      await paso.haz(page);
    } catch (e) {
      throw new Error(`«${estado.id}»: el paso «${paso.di}» ya no llega (${e.message.split('\n')[0]}). Actualiza el manifiesto.`);
    }
  }
  await page.waitForTimeout(estado.espera ?? 400);
  return { ctx, page, errores };
}

export async function capturar(id) {
  const { default: m } = await import(pathToFileURL(join(ROOT, 'entregas', `${id}.mjs`)).href);
  const tema = variablesDelTema();
  const ds = await equivalencias();
  const salida = join(ROOT, '.cache/entrega', id);
  rmSync(salida, { recursive: true, force: true });
  mkdirSync(join(salida, 'estados'), { recursive: true });

  const browser = await navegador();
  const estados = [];
  try {
    for (const estado of m.estados) {
      const { ctx, page, errores } = await abrir(browser, m, estado, 2);
      const leido = await page.evaluate(leerPantalla, { ds, props: PROPIEDADES });
      for (const t of leido.textos) Object.assign(t, conDatos(t.texto, m.datosDelEjemplo ?? []));
      const sinPieza = [...new Set(leido.piezas.filter((p) => p.ds && !ds[p.ds]?.primeng && !ds[p.ds]?.nombre).map((p) => p.ds))];
      if (sinPieza.length) throw new Error(`«${estado.id}»: ${sinPieza.join(', ')} sin equivalencia. Añádela a entregas/equivalencias.mjs.`);
      await page.screenshot({ path: join(salida, 'estados', `${estado.id}.png`), fullPage: !!estado.paginaEntera });
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('DOM.enable');
      await cdp.send('CSS.enable');
      const { root } = await cdp.send('DOM.getDocument', { depth: 0 });
      const zonas = [];
      for (const z of m.zonas ?? []) {
        if (z.estados && !z.estados.includes(estado.id)) continue;
        const medida = await medirZona(cdp, root.nodeId, z.selector, tema);
        if (medida) zonas.push({ nombre: z.nombre, nota: z.nota ?? null, ...medida });
      }
      if (errores.length) throw new Error(`«${estado.id}»: la pantalla lanzó errores: ${errores.join(' | ')}`);
      estados.push({ id: estado.id, titulo: estado.titulo, cuando: estado.cuando, ruta: estado.ruta, pasos: (estado.pasos ?? []).map((p) => p.di), captura: `estados/${estado.id}.png`, ...leido, zonas });
      await ctx.close();
      console.log(`  ✓ ${estado.id}: ${leido.piezas.length} piezas, ${leido.textos.length} textos, ${zonas.length} zonas`);
    }

    // Una zona del manifiesto que no sale en ningún estado se ha ido de la pantalla: la hoja mentiría.
    for (const z of m.zonas ?? []) {
      if (!estados.some((e) => e.zonas.some((x) => x.nombre === z.nombre))) throw new Error(`La zona «${z.nombre}» (${z.selector}) no sale en ningún estado.`);
    }

    // Las reglas que no cambian, comprobadas en el prototipo. Si una falla, la entrega no sale.
    const reglas = [];
    for (const r of m.reglas ?? []) {
      const estado = m.estados.find((e) => e.id === r.estado);
      const { ctx, page } = await abrir(browser, m, estado);
      try {
        await r.comprobar(page);
      } catch (e) {
        throw new Error(`La regla «${r.texto}» no se cumple en el prototipo: ${e.message.split('\n')[0]}`);
      } finally {
        await ctx.close();
      }
      reglas.push({ texto: r.texto, estado: r.estado, comprobada: true });
      console.log(`  ✓ regla: ${r.texto.slice(0, 80)}`);
    }

    const commit = execFileSync('git', ['rev-parse', '--short=8', 'HEAD'], { cwd: process.env.SC_PROTOTIPO_REPO ?? ROOT, encoding: 'utf8' }).trim();
    const ficha = {
      id: m.id,
      titulo: m.titulo,
      ticket: m.ticket ?? null,
      queEs: m.queEs,
      prototipo: m.prototipo,
      congelada: !!m.congelada,
      ahora: m.ahora ?? null,
      zona: m.zona ?? 'Europe/Madrid',
      generada: new Date().toISOString(),
      commit,
      ventana: { ancho: ANCHO, alto: ALTO },
      fueraDeAlcance: m.fueraDeAlcance ?? [],
      equivalencias: Object.fromEntries(
        [...new Set(estados.flatMap((e) => e.piezas.map((p) => p.ds).filter(Boolean)))].sort().map((s) => [s, ds[s]]),
      ),
      estados,
      reglas,
    };
    writeFileSync(join(salida, 'ficha.json'), `${JSON.stringify(ficha, null, 2)}\n`);
    pintar(ficha, salida);
    // Lo que se adjunta al ticket, como ya se adjunta el tema (DD-93): desarrollo lo abre sin acceso a nada nuestro.
    const zip = join(ROOT, '.cache/entrega', `entrega-${id}.zip`);
    rmSync(zip, { force: true });
    execFileSync('zip', ['-qr', zip, '.'], { cwd: salida });
    return { salida, ficha, zip };
  } finally {
    await browser.close();
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const id = process.argv[2];
  if (!id) {
    console.error('Uso: node scripts/entrega.mjs <pantalla>   (un manifiesto de entregas/)');
    process.exit(2);
  }
  capturar(id)
    .then(({ salida, ficha, zip }) => console.log(`\n✔ Entrega «${ficha.titulo}»: ${ficha.estados.length} estados, ${ficha.reglas.length} reglas comprobadas → ${salida}\n  Para el ticket: ${zip}`))
    .catch((e) => {
      console.error(`\n✖ ${e.message}`);
      process.exit(1);
    });
}
