#!/usr/bin/env node
/**
 * lab:captura · la captura de una versión para su tarjeta en el Lab de sc-docs.
 *
 * El Lab enseña cada versión con su pantalla de verdad. Este script abre la dirección, espera a que termine de pintar y
 * deja la imagen donde la tarjeta la busca (`captura` en `explorations.data.ts` y `horarios.data.ts`):
 *   projects/sc-docs/public/lab/<nombre>.webp   (1280 × 800 a 1,5, en WebP)
 *
 *   npm run lab:captura -- horarios-solucion https://sc-supervisor.pages.dev/admin/horarios
 *   npm run lab:captura -- salir-aviso http://localhost:4300/admin/horarios/editar/1 --clic "Agentes"
 *
 * `--clic` pulsa lo que tenga ese texto antes de capturar, y se puede repetir: para un aviso o una pestaña que no tienen
 * dirección propia. Desde la nube `*.pages.dev` no responde: ahí, contra un build servido en local.
 */
/* global document, Image -- lo que va dentro de `page.evaluate` corre en el navegador */
import { Buffer } from 'node:buffer';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { chromium } from '@playwright/test';

import { navegadorPropio } from './playwright-navegador.mjs';

const SALIDA = resolve(import.meta.dirname, '..', 'projects/sc-docs/public/lab');
export const PANTALLA = { width: 1280, height: 800 };
const ESCALA = 1.5;
const CALIDAD = 0.82;

/** PNG → WebP con el propio navegador: así no hace falta otra dependencia. */
async function aWebp(page, png) {
  const datos = await page.evaluate(
    async ([src, calidad]) => {
      const img = new Image();
      img.src = src;
      await img.decode();
      const lienzo = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
      lienzo.getContext('2d').drawImage(img, 0, 0);
      return lienzo.toDataURL('image/webp', calidad);
    },
    [`data:image/png;base64,${png.toString('base64')}`, CALIDAD],
  );
  return Buffer.from(datos.split(',')[1], 'base64');
}

/** Captura `url` en `<nombre>.webp`. `antes` deja la pantalla como tiene que salir (un aviso abierto, una pestaña). La
 *  imagen mide siempre lo mismo; una pantalla más ancha (16:10) solo sale más pequeña. */
export async function capturar(navegador, { nombre, url, antes, espera = 1200, pantalla = PANTALLA }) {
  const contexto = await navegador.newContext({ viewport: pantalla, deviceScaleFactor: (PANTALLA.width * ESCALA) / pantalla.width, locale: 'es-ES' });
  const page = await contexto.newPage();
  await page.goto(url, { waitUntil: 'load', timeout: 30_000 });
  await page.waitForLoadState('networkidle', { timeout: 8_000 }).catch(() => undefined);
  await page.evaluate(() => document.fonts.ready);
  await antes?.(page);
  await page.waitForTimeout(espera);
  const png = await page.screenshot();
  const hoja = await contexto.newPage();
  const webp = await aWebp(hoja, png);
  mkdirSync(SALIDA, { recursive: true });
  const destino = join(SALIDA, `${nombre}.webp`);
  writeFileSync(destino, webp);
  await contexto.close();
  return { destino, kB: Math.round(webp.length / 1024) };
}

async function main() {
  const args = process.argv.slice(2);
  const clics = [];
  for (let i = args.indexOf('--clic'); i >= 0; i = args.indexOf('--clic')) clics.push(args.splice(i, 2)[1]);
  const [nombre, url] = args;
  if (!nombre || !url || !/^[\w-]+$/.test(nombre)) {
    console.error('USO  npm run lab:captura -- <nombre> <url> [--clic "texto"]…');
    process.exit(1);
  }
  const navegador = await chromium.launch(navegadorPropio().launchOptions);
  try {
    const { destino, kB } = await capturar(navegador, {
      nombre,
      url,
      antes: async (page) => {
        for (const texto of clics) await page.getByText(texto, { exact: false }).first().click();
      },
    });
    console.log(`✔ ${destino} (${kB} kB)`);
  } finally {
    await navegador.close();
  }
}

if (process.argv[1]?.endsWith('lab-captura.mjs')) await main();
