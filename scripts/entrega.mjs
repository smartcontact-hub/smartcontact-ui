#!/usr/bin/env node
/**
 * ENTREGA DE UNA PANTALLA A DESARROLLO, SACADA DEL PROTOTIPO (sin maqueta de Figma).
 *
 *   node scripts/entrega.mjs <pantalla>            p. ej. `node scripts/entrega.mjs horarios`
 *   SC_SUPERVISOR_URL=http://localhost:4405 …     dónde sirve el prototipo (por defecto, el de los e2e)
 *
 * Por qué existe: desarrollo monta las pantallas con su librería (PrimeNG con el tema que exporta el plugin de Figma, el
 * Theme Designer: DD-88), y hasta hoy lo que recibía era el COA, la maqueta de Figma y el prototipo. La maqueta es una copia a mano del prototipo, se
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
 *   las seis capas de tokens       las variables `--sc-*` de nuestra pantalla (para la lista de limpieza, que es nuestra)
 *   `tema-plugin.zip` (rama tema-zip)  el tema de desarrollo: sus `--p-*`. Cada medida de la hoja va en la que vale lo
 *                                  mismo o, si no hay, con su valor (`SC_TEMA_DESARROLLO` para leer otro zip o carpeta)
 *
 * Qué hace, por estado: abre la ruta con el reloj fijo del manifiesto (lo de «ahora» sale igual siempre), da sus pasos, hace
 * la captura de aceptación a 1440×900 y lee de la pantalla viva, con las herramientas de depuración de Angular (por eso
 * necesita `ng serve`, no un build de producción): cada componente de PrimeNG con las propiedades que lleva puestas, cada
 * texto visible (y los que no se ven: tooltips y nombres para el lector), cada icono, y de cada zona propia las reglas CSS
 * tal como están escritas, con sus `var()` resueltas hasta una variable del tema y dichas con las del tema de desarrollo.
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
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { chromium } from '@playwright/test';

import { limpieza, pintar } from './entrega-pagina.mjs';
import { cssDe, elegirTema, empaquetar } from './tema-plugin-zip.mjs';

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
        // Un tooltip con plantilla (no texto) no tiene texto que copiar: su contenido sale como piezas de la pantalla.
        if (typeof texto !== 'string' || !texto) continue;
        piezas.push({ ds: null, clase: 'Tooltip', props: { ...p, content: texto }, caja: caja(el) });
      }
      if (tag === 'sc-icon') {
        const inst = ng.getComponent(el);
        const n = typeof inst?.name === 'function' ? inst.name() : inst?.name;
        if (typeof n === 'string' && n) iconos.push({ nombre: n, caja: caja(el) });
        continue;
      }
      if (!tag.startsWith('sc-') && !tag.startsWith('p-')) continue;
      if (vistos.has(el)) continue;
      // Lo de dentro de un aviso lo pone el aviso (sus botones salen de sus entradas): cuenta el aviso, no sus partes.
      if (el.parentElement?.closest('sc-alert-modal')) continue;
      // Y lo que una pieza del DS pinta por dentro (la etiqueta de un campo) es parte de esa pieza, no otra pieza.
      const dueño = ng.getOwningComponent?.(el);
      const deQuien = dueño && ng.getHostElement?.(dueño)?.tagName.toLowerCase();
      if (deQuien && deQuien !== tag && deQuien in ds) continue;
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
          const icono = typeof n === 'function' ? n() : n;
          if (typeof icono === 'string' && icono) leidas.icon = icono;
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

/**
 * Lo que vale cada variable del tema en la pantalla, como color o como medida en píxeles, calculado por el navegador
 * (resuelve sus `calc()` y sus cadenas de `var()`). Una variable que no es color deja el color heredado del centinela, y
 * una que no es medida deja el relleno a 0: así se sabe de qué tipo es cada una sin leer su nombre.
 */
function valoresDelTema({ nombres, pares = null, raiz = null }) {
  const CENTINELA = 'rgb(1, 2, 3)';
  const caja = document.createElement('div');
  caja.style.cssText = `position:absolute;visibility:hidden;color:${CENTINELA}`;
  // Las variables de otro tema (el de desarrollo) se cuelgan de la caja con otro nombre: las `--p-*` de esta página son
  // las nuestras y no se pueden mezclar.
  const otro = (s) => s.replace(/--p-/g, '--otro-p-');
  if (pares) for (const [n, v] of pares) caja.style.setProperty(otro(n), otro(v));
  // Y a la raíz para la que está pensado ese tema: sus rem son de otra raíz que la de esta página.
  const raizAntes = document.documentElement.style.fontSize;
  if (raiz) document.documentElement.style.fontSize = `${raiz}px`;
  const p = document.createElement('div');
  caja.append(p);
  document.body.append(caja);
  const out = {};
  for (const n of nombres) {
    const leer = pares ? otro(n) : n;
    p.style.color = `var(${leer})`;
    p.style.paddingLeft = `var(${leer})`;
    const cs = getComputedStyle(p);
    const px = parseFloat(cs.paddingLeft);
    out[n] = { color: cs.color !== CENTINELA ? cs.color : null, px: px > 0 ? px : null };
  }
  document.documentElement.style.fontSize = raizAntes;
  caja.remove();
  return out;
}

/* ── Zonas propias: las reglas tal como están escritas, por el protocolo de DevTools ──────────────────────────────── */

/** Si una regla casada cuenta: escrita por la pantalla o el tema, no la del navegador ni un reset a todo (`*`). */
const cuenta = (r) => {
  if (r.rule.origin !== 'regular') return false;
  const sel = r.rule.selectorList.text;
  if (/(^|[\s,(>])\*/.test(sel) && !/\.[\w-]/.test(sel.replace(/:where\([^)]*\)/g, ''))) return false;
  return !/reset/.test((r.rule.layers ?? []).map((l) => l.text).join('>'));
};
const escritas = (r) => r.rule.style.cssProperties.filter((p) => p.text && !p.disabled && p.parsedOk !== false);

/** Las declaraciones de un nodo, en orden de cascada (la última gana), sin las de reset ni las del navegador. */
const declaraciones = (reglas = [], inline) => {
  const out = [];
  for (const r of reglas) if (cuenta(r)) for (const p of escritas(r)) out.push([p.name, p.value]);
  for (const p of inline?.cssProperties ?? []) if (p.text && !p.disabled) out.push([p.name, p.value]);
  return out;
};

/** Dónde vale una variable para un nodo: en sus propias reglas y, si no, en las de sus antepasados, como la cascada. */
const buscador = (m) => {
  const listas = [declaraciones(m.matchedCSSRules, m.inlineStyle), ...(m.inherited ?? []).map((h) => declaraciones(h.matchedCSSRules, h.inlineStyle))];
  return (nombre) => {
    for (const lista of listas) {
      const d = lista.findLast(([n]) => n === nombre);
      if (d) return d[1];
    }
    return null;
  };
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

/**
 * Las familias del tema que sirven a cada propiedad, de la más semántica a la primitiva: un color de texto se busca
 * antes entre `--sc-text-*` que en la paleta, y un radio solo entre los radios.
 */
const FAMILIAS = [
  [/^color$/, ['--sc-text-', '--sc-icon-', '--sc-color-']],
  [/^background(-color)?$/, ['--sc-bg-', '--sc-color-']],
  [/^(border(-\w+)?-color|outline-color|border(-(top|right|bottom|left))?|outline)$/, ['--sc-border-', '--sc-color-']],
  [/radius/, ['--sc-radius-']],
  [/^(padding|margin|gap|row-gap|column-gap|inset)/, ['--sc-spacing-']],
  [/^(min-|max-)?(inline-size|block-size|width|height)$/, ['--sc-spacing-', '--sc-scale-']],
  [/^line-height$/, ['--sc-line-height-']],
  [/^font-size$/, ['--sc-font-size-']],
  [/^outline-width$/, ['--sc-focus-ring-width']],
  [/^border(-\w+)?-width$/, ['--sc-border-width']],
];

/**
 * Las mismas familias en el tema de desarrollo, que es el export del plugin de Figma (DD-88): solo variables `--p-*` de
 * PrimeNG, semánticas antes que la paleta. No tiene escala de espaciado ni de tamaños: esas medidas van con su valor.
 */
const PALETA = /^--p-[a-z]+-(?:0|50|[1-9]00|950)$/;
export const FAMILIAS_DESARROLLO = [
  [/^color$/, ['--p-text-', '--p-primary-', PALETA]],
  [/^background(-color)?$/, ['--p-content-background', '--p-surface-', '--p-primary-', '--p-highlight-', PALETA]],
  [/^(border(-\w+)?-color|outline-color|border(-(top|right|bottom|left))?|outline)$/, ['--p-content-border-color', '--p-form-field-border-color', '--p-focus-ring-color', '--p-surface-', '--p-primary-', PALETA]],
  [/radius/, ['--p-border-radius-', '--p-content-border-radius']],
  [/^line-height$/, ['--p-typography-line-height-']],
  [/^font-size$/, ['--p-typography-font-size-']],
  [/^outline-width$/, ['--p-focus-ring-width']],
];
const enFamilia = (familias, n) => familias.findIndex((f) => (typeof f === 'string' ? n.startsWith(f) : f.test(n)));

/** Un color calculado (`rgb()`, `rgba()`, `oklch()`, `oklab()`, `color(srgb …)`) en OKLab, con su alfa; null si no es uno. */
export function aOklab(css) {
  const num = (v, escala = 1) => (v.endsWith('%') ? parseFloat(v) / 100 : parseFloat(v) / escala);
  const alfa = (v) => (v === undefined ? 1 : num(v));
  let m = css.trim().match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  let rgb = m && [num(m[1], 255), num(m[2], 255), num(m[3], 255), alfa(m[4])];
  if (!rgb) {
    m = css.trim().match(/^color\(srgb\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\s*\)$/);
    rgb = m && [+m[1], +m[2], +m[3], alfa(m[4])];
  }
  if (rgb) {
    const [r, g, b] = rgb.slice(0, 3).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const mm = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    return {
      L: 0.2104542553 * l + 0.793617785 * mm - 0.0040720468 * s,
      a: 1.9779984951 * l - 2.428592205 * mm + 0.4505937099 * s,
      b: 0.0259040371 * l + 0.7827717662 * mm - 0.808675766 * s,
      alfa: rgb[3],
    };
  }
  m = css.trim().match(/^ok(lch|lab)\(\s*([\d.]+%?)\s+(-?[\d.]+%?)\s+(-?[\d.]+|none)(?:\s*\/\s*([\d.]+%?))?\s*\)$/);
  if (!m) return null;
  const L = num(m[2]);
  if (m[1] === 'lab') return { L, a: parseFloat(m[3]), b: parseFloat(m[4]), alfa: alfa(m[5]) };
  const C = parseFloat(m[3]);
  const h = m[4] === 'none' ? 0 : (parseFloat(m[4]) * Math.PI) / 180;
  return { L, a: C * Math.cos(h), b: C * Math.sin(h), alfa: alfa(m[5]) };
}

/**
 * La variable del tema que más se parece a un valor escrito a mano, para limpiarlo antes de entregar. `calculado` es lo
 * que pinta el navegador; `valores`, lo que vale cada variable del tema en esa misma pantalla (`valoresDelTema`);
 * `escrito`, la regla tal como está (un degradado solo se compara por el color de debajo).
 *
 * `igual` solo cuando vale lo mismo (ΔE OKLab < 0,002, el redondeo de un hex; o una décima de píxel): entonces el cambio
 * es mecánico y a desarrollo se le dice esa variable. Si no hay igual, gana la más parecida, pero en los colores la
 * familia semántica (`--sc-text-*` para un texto) se prefiere a la paleta mientras no se aleje más de 0,02 por familia:
 * a quien limpia le sirve más `--sc-text-disabled` que el azul de la paleta que casualmente queda más cerca.
 * Devuelve null si la propiedad no tiene familia (una sombra) y `{ variable: null }` si nada se parece.
 */
/**
 * La propiedad física que una lógica mueve en esta escritura (de izquierda a derecha y de arriba abajo): `max-block-size`
 * es `max-height`, `padding-inline-start` es `padding-left`… Dos reglas que escriben las dos se pisan entre sí.
 */
const LADOS = { 'block-start': 'top', 'block-end': 'bottom', 'inline-start': 'left', 'inline-end': 'right' };
export function fisica(nombre) {
  const tam = nombre.match(/^(min-|max-)?(block|inline)-size$/);
  if (tam) return `${tam[1] ?? ''}${tam[2] === 'block' ? 'height' : 'width'}`;
  const lado = nombre.match(/^(margin|padding|inset|border)-((?:block|inline)-(?:start|end))(-.+)?$/);
  if (lado) return lado[1] === 'inset' ? LADOS[lado[2]] : `${lado[1]}-${LADOS[lado[2]]}${lado[3] ?? ''}`;
  const esquina = nombre.match(/^border-(start|end)-(start|end)-radius$/);
  if (esquina) return `border-${esquina[1] === 'start' ? 'top' : 'bottom'}-${esquina[2] === 'start' ? 'left' : 'right'}-radius`;
  return nombre;
}

export function masCercana(propiedad, calculado, valores, escrito = '', tabla = FAMILIAS) {
  const familias = tabla.find(([re]) => re.test(propiedad))?.[1];
  if (!familias) return null;
  // Un borde abreviado con el color ya en variable: lo único suelto es el grosor, y se busca entre los grosores del tema (el
  // del anillo de foco, en `outline`). Se lee de lo escrito: una regla de `:focus` no se ve en la captura.
  const grosor = /^(border(-(top|right|bottom|left))?|outline)$/.test(propiedad) && /var\(--sc-[\w-]+\)/.test(escrito) ? escrito.match(/(?:^|\s)([\d.]+px)(?=\s|$)/) : null;
  if (grosor) {
    const px = parseFloat(grosor[1]);
    const anchos = tabla.find(([re]) => re.test(propiedad === 'outline' ? 'outline-width' : 'border-width'))?.[1] ?? [];
    const igual = Object.entries(valores).find(([n, v]) => enFamilia(anchos, n) >= 0 && v.px != null && Math.abs(v.px - px) < 0.1);
    if (!igual) return { variable: null };
    return { variable: igual[0], css: escrito.replace(grosor[1], `var(${igual[0]})`), igual: true, diferencia: '0px' };
  }
  if (!calculado) return null;
  const texto = calculado.trim();
  // Un borde abreviado se limpia por su color: el grosor y el estilo se quedan como están.
  const colorDentro = /^(border|outline)/.test(propiedad) && !/color/.test(propiedad) ? texto.match(/(rgba?|oklch|oklab|color)\([^)]*\)/) : null;
  if (colorDentro) {
    const p = masCercana('border-color', colorDentro[0], valores, '', tabla);
    return p?.variable ? { ...p, css: texto.replace(colorDentro[0], p.css) } : p;
  }
  // Varias medidas (un relleno de dos lados): cada una con la suya; el 0 se queda en 0.
  const partes = texto.split(/\s+/);
  if (partes.length > 1 && partes.every((x) => /^-?[\d.]+px$/.test(x))) {
    const una = partes.map((x) => (parseFloat(x) === 0 ? { variable: '0', css: '0', igual: true, diferencia: '0px' } : masCercana(propiedad, x, valores, '', tabla)));
    if (una.some((u) => !u?.variable)) return { variable: null };
    return {
      variable: una.map((u) => u.variable).join(' '),
      css: una.map((u) => u.css).join(' '),
      igual: una.every((u) => u.igual),
      diferencia: una.map((u) => u.diferencia).join(' · '),
    };
  }
  const color = aOklab(texto);
  const px = /^-?[\d.]+px$/.test(texto) ? parseFloat(texto) : null;
  if (!color && px === null) return null;
  const IGUAL = color ? 0.002 : 0.1;
  // Un radio de píldora (999px) es el mismo que cualquier otro radio enorme: los dos redondean del todo.
  const pildora = /radius/.test(propiedad) && Math.abs(px) >= 100;
  const familia = (n) => enFamilia(familias, n);
  // La clave de orden: primero las que valen lo mismo; luego la distancia, con el sesgo semántico en los colores; a igual
  // distancia, la familia más semántica y el nombre con palabra (`--sc-radius-md`) sobre el de número (`--sc-radius-200`).
  const clave = (n, d) => [d < IGUAL ? 0 : 1, d + (color ? 0.02 * familia(n) : 0), familia(n), /-\d[\d-]*$/.test(n) ? 1 : 0, n.length];
  const antes = (a, b) => {
    for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 1e-9) return a[i] < b[i];
    return false;
  };
  let mejor = null;
  for (const [nombre, v] of Object.entries(valores)) {
    if (familia(nombre) < 0) continue;
    let d;
    if (color) {
      const c = v.color && aOklab(v.color);
      if (!c || Math.abs(c.alfa - color.alfa) > 0.05) continue;
      d = Math.hypot(c.L - color.L, c.a - color.a, c.b - color.b);
    } else {
      if (v.px == null) continue;
      d = pildora && v.px >= 100 ? 0 : Math.abs(v.px - Math.abs(px));
    }
    const k = clave(nombre, d);
    if (!mejor || antes(k, mejor.k)) mejor = { nombre, d, k };
  }
  // Más allá de esto ya no es «parecida»: un ancho de 480px no se arregla con uno de 350px, se decide.
  if (!mejor || mejor.d > (color ? 0.08 : Math.max(2, Math.abs(px) * 0.1))) return { variable: null };
  const diferencia = color ? `ΔE ${mejor.d.toFixed(3)}` : `${+mejor.d.toFixed(2)}px`;
  const css = px < 0 ? `calc(-1 * var(${mejor.nombre}))` : `var(${mejor.nombre})`;
  if (/gradient\(|url\(/.test(escrito)) return { variable: mejor.nombre, css, igual: false, diferencia: `${diferencia}, solo el color de debajo` };
  return { variable: mejor.nombre, css, igual: mejor.d < IGUAL, diferencia };
}

/**
 * Una regla de una zona, dicha con lo que tiene desarrollo: la variable `--p-*` de su tema que vale exactamente lo mismo
 * o, si no hay, el valor tal como se ve en la pantalla. Lo que no es una medida ni un color (`flex`, `center`, `0`) se
 * queda como está escrito: es igual en cualquier tema.
 */
export function enDesarrollo(propiedad, valor, calculado, valoresDev) {
  if (!/var\(--/.test(valor) && !suelto(valor)) return { css: valor, variable: false };
  const p = calculado ? masCercana(propiedad, calculado, valoresDev, '', FAMILIAS_DESARROLLO) : null;
  if (p?.variable && p.igual) return { css: p.css, variable: true };
  return { css: String(calculado ?? valor).replace(/(\d+\.\d{3,})px/g, (_, x) => `${+Number(x).toFixed(2)}px`), variable: false };
}

/**
 * EL TEMA DE DESARROLLO: el export del plugin de Figma (Theme Designer) que reciben en el zip (DD-88), no nuestro tema.
 * Sale de `tema-plugin.zip` en la rama `tema-zip` (o de `SC_TEMA_DESARROLLO`: ese zip o una carpeta con `ts/index.ts`).
 * Devuelve sus variables en claro tal como las genera PrimeNG (`pares`, para resolverlas en la página) y las que sirven
 * para nombrar una medida (`candidatas`: las comunes, no las de un componente concreto).
 */
export async function temaDeDesarrollo() {
  // Fuera del repo: sus `.ts` dentro del árbol los tomaría por código nuestro sin type-checkear (gate de cobertura).
  const dir = mkdtempSync(join(tmpdir(), 'tema-desarrollo-'));
  let origen = process.env.SC_TEMA_DESARROLLO ?? null;
  let carpeta = origen && statSync(origen).isDirectory() ? origen : dir;
  if (carpeta === dir) {
    let zip = origen;
    if (!zip) {
      try {
        execFileSync('git', ['fetch', '-q', 'origin', '+refs/heads/tema-zip:refs/remotes/origin/tema-zip'], { cwd: ROOT, stdio: 'ignore' });
      } catch {
        /* sin red: vale la copia que ya haya */
      }
      zip = join(dir, 'tema-plugin.zip');
      writeFileSync(zip, execFileSync('git', ['show', 'origin/tema-zip:tema-plugin.zip'], { cwd: ROOT, maxBuffer: 1 << 28 }));
      origen = '`tema-plugin.zip` de la rama `tema-zip`';
    }
    execFileSync('unzip', ['-qo', zip, '-d', dir]);
  }
  const m = existsSync(join(carpeta, 'manifiesto.json')) ? JSON.parse(readFileSync(join(carpeta, 'manifiesto.json'), 'utf8')) : {};
  const { comun, componentes } = await cssDe(await empaquetar(join(carpeta, 'ts/index.ts')));
  rmSync(dir, { recursive: true, force: true });
  const claro = (mapa) => [...mapa].filter(([k]) => k.startsWith('claro|')).map(([k, v]) => [k.slice('claro|'.length), elegirTema(v, 'claro')]);
  return {
    origen: m.plugin ? `${origen}, export ${m.plugin} del plugin` : origen,
    raiz: m.comprobaciones?.raizPx ?? null,
    pares: [...claro(comun), ...claro(componentes)],
    candidatas: claro(comun).map(([n]) => n),
  };
}

async function medirZona(cdp, raiz, selector, tema) {
  const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: raiz, selector });
  if (!nodeIds.length) return null;
  const nodeId = nodeIds[0];
  const m = await cdp.send('CSS.getMatchedStylesForNode', { nodeId });
  const propias = declaraciones(m.matchedCSSRules, m.inlineStyle);
  const buscar = buscador(m);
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

/**
 * El barrido: TODO valor escrito a mano en las reglas de la pantalla, no solo en las zonas del manifiesto. Recorre los
 * elementos con clase que pinta la pantalla (no lo que pintan por dentro las piezas del DS o de PrimeNG) y, de cada
 * regla casada, lo que tras resolver sus `var()` sigue siendo un color o una medida suelta. Los estilos en línea no
 * cuentan: son posiciones que la pantalla calcula de los datos (dónde empieza una franja), no valores de diseño.
 * Es para la lista de limpieza: el selector dice dónde está en el código del prototipo.
 */
async function barrer(cdp, page, raiz, tema, ds) {
  await page.evaluate((etiquetas) => {
    const piezas = new Set(etiquetas);
    // De quién es cada elemento lo dice Angular: el componente en cuya plantilla está escrito. Lo que una pantalla
    // proyecta dentro de una pieza del DS (el cuerpo de una tarjeta) sigue siendo de la pantalla; lo que la pieza pinta
    // por dentro es de la librería, y lo que pinta PrimeNG, de PrimeNG.
    const dePantalla = (el) => {
      const dueño = window.ng.getOwningComponent(el);
      const tag = dueño && window.ng.getHostElement(dueño)?.tagName.toLowerCase();
      return !!tag && !piezas.has(tag) && !tag.startsWith('p-');
    };
    const raices = ['main', '.p-dialog', '.p-popover'].flatMap((s) => [...document.querySelectorAll(s)]).filter((el, i, a) => !a.some((o, j) => j !== i && o.contains(el)));
    const visitar = (el) => {
      const r = el.getBoundingClientRect();
      if (!r.width && !r.height && getComputedStyle(el).display !== 'contents') return;
      if (el.classList.length && dePantalla(el)) el.setAttribute('data-sc-barrido', '');
      for (const h of el.children) visitar(h);
    };
    raices.forEach(visitar);
  }, Object.keys(ds));
  const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: raiz, selector: '[data-sc-barrido]' });
  const out = [];
  for (const nodeId of nodeIds) {
    const m = await cdp.send('CSS.getMatchedStylesForNode', { nodeId }).catch(() => null);
    if (!m) continue;
    const buscar = buscador(m);
    const reglas = (m.matchedCSSRules ?? []).filter(cuenta);
    // Quién gana cada propiedad: la última regla que la declara, o el estilo en línea si la lleva. `max-block-size` y
    // `max-height` son la misma (en esta escritura): la que se escribe después pisa a la otra.
    const enLinea = new Set((m.inlineStyle?.cssProperties ?? []).filter((p) => p.text).map((p) => fisica(p.name)));
    const gana = (r, nombre) => !enLinea.has(fisica(nombre)) && reglas.findLast((x) => escritas(x).some((p) => fisica(p.name) === fisica(nombre))) === r;
    let calculado = null;
    for (const r of reglas) {
      const selector = r.rule.selectorList.text.replace(/\[_ng(content|host)-[\w-]+\]/g, '').replace(/\s+/g, ' ').trim();
      // Una regla que solo nombra clases del DS o de PrimeNG (o ninguna clase: estilos globales de la aplicación) es de
      // la librería o del marco, no de esta pantalla.
      const clases = selector.match(/\.[\w-]+/g) ?? [];
      if (!clases.length || clases.every((c) => /^\.(sc|p)-/.test(c))) continue;
      for (const p of escritas(r)) {
        if (p.name.startsWith('--')) continue;
        const valor = resolverVar(p.value, buscar, tema).replace(/\s+/g, ' ').trim();
        if (!suelto(valor)) continue;
        let visto = null;
        if (gana(r, p.name)) {
          if (!calculado) {
            const { computedStyle } = await cdp.send('CSS.getComputedStyleForNode', { nodeId });
            calculado = Object.fromEntries(computedStyle.map((c) => [c.name, c.value]));
          }
          visto = calculadoDe(p.name, calculado);
        }
        out.push({ selector, propiedad: p.name, valor, calculado: visto, pisada: !visto });
      }
    }
  }
  await page.evaluate(() => document.querySelectorAll('[data-sc-barrido]').forEach((el) => el.removeAttribute('data-sc-barrido')));
  return out;
}

/**
 * Lo que pinta un valor escrito con literales, sin preguntar al navegador: `#f0f0f3` → `rgb(240, 240, 243)`, `0.5rem 1rem`
 * → `8px 16px`. Para las declaraciones que otra regla pisa, cuyo valor calculado es el de la otra. null si no es literal.
 */
export function literalCalculado(valor) {
  const v = valor.trim();
  const hex = v.match(/^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i)?.[1];
  if (hex) {
    const h = hex.length <= 4 ? [...hex].map((c) => c + c).join('') : hex;
    const [r, g, b, a] = [0, 2, 4, 6].map((i) => parseInt(h.slice(i, i + 2) || 'ff', 16));
    return a === 255 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${+(a / 255).toFixed(3)})`;
  }
  if (/^(rgba?|oklch|oklab)\([^()]*\)$/.test(v)) return v;
  const partes = v.split(/\s+/);
  if (partes.every((x) => /^-?[\d.]+(px|rem)$|^0$/.test(x))) return partes.map((x) => `${x.endsWith('rem') ? parseFloat(x) * 16 : parseFloat(x)}px`).join(' ');
  return null;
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
  let valores = null;
  let valoresDev = null;
  let raizPx = null;
  const dev = await temaDeDesarrollo();
  const hallazgos = new Map();
  try {
    for (const estado of m.estados) {
      const { ctx, page, errores } = await abrir(browser, m, estado, 2);
      valores ??= await page.evaluate(valoresDelTema, { nombres: [...tema] });
      valoresDev ??= await page.evaluate(valoresDelTema, { nombres: dev.candidatas, pares: dev.pares, raiz: dev.raiz });
      raizPx ??= await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).fontSize));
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
        if (!medida) continue;
        for (const r of medida.reglas) {
          if (r.suelto) r.propuesta = masCercana(r.propiedad, r.calculado, valores, r.valor);
          r.desarrollo = enDesarrollo(r.propiedad, r.valor, r.calculado, valoresDev);
        }
        zonas.push({ nombre: z.nombre, nota: z.nota ?? null, ...medida });
      }
      for (const h of await barrer(cdp, page, root.nodeId, tema, ds)) {
        const clave = `${h.selector}|${h.propiedad}|${h.valor}`;
        const comoSeVe = literalCalculado(h.valor) ?? h.calculado;
        const previo = hallazgos.get(clave);
        // Una declaración pisada en un estado puede ganar en otro: se guarda la vez que se ve.
        if (!previo || (previo.pisada && !h.pisada)) hallazgos.set(clave, { ...h, estado: estado.id, propuesta: masCercana(h.propiedad, comoSeVe, valores, h.valor) });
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
      // Con qué tema de desarrollo se tradujeron las medidas, y la raíz de la página y la del tema (rem → px).
      temaDesarrollo: { origen: dev.origen, raizTema: dev.raiz, raizPagina: raizPx },
      fueraDeAlcance: m.fueraDeAlcance ?? [],
      equivalencias: Object.fromEntries(
        [...new Set(estados.flatMap((e) => e.piezas.map((p) => p.ds).filter(Boolean)))].sort().map((s) => [s, ds[s]]),
      ),
      estados,
      reglas,
    };
    writeFileSync(join(salida, 'ficha.json'), `${JSON.stringify(ficha, null, 2)}\n`);
    pintar(ficha, salida);
    // La lista de limpieza es nuestra, no de desarrollo: va fuera de la carpeta que se comprime.
    const aLimpiar = join(ROOT, '.cache/entrega', `limpieza-${id}.md`);
    writeFileSync(aLimpiar, limpieza(ficha, [...hallazgos.values()]));
    // Lo que se adjunta al ticket, como ya se adjunta su tema: desarrollo lo abre sin acceso a nada nuestro.
    const zip = join(ROOT, '.cache/entrega', `entrega-${id}.zip`);
    rmSync(zip, { force: true });
    execFileSync('zip', ['-qr', zip, '.'], { cwd: salida });
    return { salida, ficha, zip, aLimpiar };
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
    .then(({ salida, ficha, zip, aLimpiar }) => {
      console.log(`\n✔ Entrega «${ficha.titulo}»: ${ficha.estados.length} estados, ${ficha.reglas.length} reglas comprobadas → ${salida}\n  Para el ticket: ${zip}`);
      console.log(`  Antes de entregar: ${readFileSync(aLimpiar, 'utf8').match(/^\*\*(.+?)\*\*/m)?.[1] ?? 'sin valores escritos a mano'} → ${aLimpiar}`);
    })
    .catch((e) => {
      console.error(`\n✖ ${e.message}`);
      process.exit(1);
    });
}
