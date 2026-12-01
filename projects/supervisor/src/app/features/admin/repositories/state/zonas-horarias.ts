import { ahoraEn } from './horarios.core.mjs';

/**
 * Las zonas horarias como las lee una persona: el lugar en su idioma y lo que se separa de UTC hoy («Ciudad de México
 * (UTC-6)»), no el nombre técnico («America/Mexico_City»). Las de España, Portugal, Latinoamérica, EE. UU. y la Europa
 * cercana llevan su lugar traducido (`repositories.horarios.zones.<clave>`); las demás, la ciudad del nombre técnico.
 * El nombre largo del navegador no sirve: para México dice «hora central», que también es la de Chicago.
 */
export const ZONAS_CONOCIDAS: Readonly<Record<string, string>> = {
  'Europe/Madrid': 'madrid',
  'Atlantic/Canary': 'canary',
  'Europe/Lisbon': 'lisbon',
  'Atlantic/Azores': 'azores',
  'Europe/London': 'london',
  'Europe/Paris': 'paris',
  'Europe/Berlin': 'berlin',
  'Europe/Rome': 'rome',
  'America/Mexico_City': 'mexico_city',
  'America/Cancun': 'cancun',
  'America/Tijuana': 'tijuana',
  'America/Guatemala': 'guatemala',
  'America/El_Salvador': 'el_salvador',
  'America/Tegucigalpa': 'tegucigalpa',
  'America/Managua': 'managua',
  'America/Costa_Rica': 'costa_rica',
  'America/Panama': 'panama',
  'America/Havana': 'havana',
  'America/Santo_Domingo': 'santo_domingo',
  'America/Puerto_Rico': 'puerto_rico',
  'America/Bogota': 'bogota',
  'America/Lima': 'lima',
  'America/Guayaquil': 'ecuador',
  'America/Caracas': 'caracas',
  'America/La_Paz': 'la_paz',
  'America/Santiago': 'santiago',
  'America/Argentina/Buenos_Aires': 'buenos_aires',
  'America/Asuncion': 'asuncion',
  'America/Montevideo': 'montevideo',
  'America/Sao_Paulo': 'sao_paulo',
  'America/New_York': 'new_york',
  'America/Chicago': 'chicago',
  'America/Denver': 'denver',
  'America/Los_Angeles': 'los_angeles',
};

type Traducir = (clave: string) => string;

/** La zona del navegador de quien mira («aquí»). */
export function zonaDelNavegador(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
}

/** Lo que una zona se separa de UTC en un momento, en minutos (cambia con el horario de verano). */
export function minutosDeDesfase(zona: string, cuando: Date): number {
  const { fecha, minutos } = ahoraEn(zona, cuando);
  const [y, m, d] = fecha.split('-').map(Number);
  const pared = Date.UTC(y, m - 1, d, Math.floor(minutos / 60), minutos % 60);
  const instante = Math.floor(cuando.getTime() / 60_000) * 60_000;
  return Math.round((pared - instante) / 60_000);
}

/** «UTC+1», «UTC-3:30» o «UTC». */
export function desfase(zona: string, cuando: Date): string {
  const total = minutosDeDesfase(zona, cuando);
  if (total === 0) return 'UTC';
  const abs = Math.abs(total);
  const resto = abs % 60;
  return `UTC${total > 0 ? '+' : '-'}${Math.floor(abs / 60)}${resto ? `:${String(resto).padStart(2, '0')}` : ''}`;
}

/** El lugar de una zona en el idioma de la app: el traducido si es conocida; si no, la ciudad del nombre técnico. */
export function lugarDeZona(zona: string, traducir: Traducir): string {
  if (zona === 'UTC') return 'UTC';
  const clave = ZONAS_CONOCIDAS[zona];
  if (clave) return traducir(`repositories.horarios.zones.${clave}`);
  return (zona.split('/').pop() ?? zona).replace(/_/g, ' ');
}

/** «Ciudad de México (UTC-6)»; UTC sola. */
export function etiquetaDeZona(zona: string, traducir: Traducir, cuando: Date): string {
  const lugar = lugarDeZona(zona, traducir);
  return zona === 'UTC' ? lugar : `${lugar} (${desfase(zona, cuando)})`;
}

/** El texto sin tildes ni diéresis, para buscar con o sin ellas. */
export const sinAcentos = (t: string): string => t.normalize('NFD').replace(/[̀-ͯ]/g, '');

/**
 * Las opciones del desplegable de zona: primero las que ya usa la cuenta (la del horario incluida), luego las conocidas y al
 * final el resto, cada tramo por desfase y lugar. Se busca por el lugar (con o sin acentos), por el nombre técnico o por el
 * desfase.
 */
export function opcionesDeZona(
  enUso: readonly string[],
  traducir: Traducir,
  cuando: Date,
): { value: string; label: string; busca: string }[] {
  const todas = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
  const usadas = new Set(enUso.filter(Boolean));
  const conocidas = new Set(Object.keys(ZONAS_CONOCIDAS));
  const tramo = (z: string): number => (usadas.has(z) ? 0 : conocidas.has(z) || z === 'UTC' ? 1 : 2);
  const lista = [...new Set([...usadas, 'UTC', ...Object.keys(ZONAS_CONOCIDAS), ...todas])].map((z) => {
    const label = etiquetaDeZona(z, traducir, cuando);
    return { value: z, label, orden: [tramo(z), minutosDeDesfase(z, cuando)] as const, busca: `${label} ${sinAcentos(label)} ${z.replace(/_/g, ' ')}` };
  });
  lista.sort((a, b) => a.orden[0] - b.orden[0] || a.orden[1] - b.orden[1] || a.label.localeCompare(b.label));
  return lista.map(({ value, label, busca }) => ({ value, label, busca }));
}

/** El instante de una fecha y hora de pared en una zona («2026-12-01», 840 min en Ciudad de México). */
export function instanteEn(zona: string, fecha: string, minutos: number): Date {
  const [y, m, d] = fecha.split('-').map(Number);
  const pared = Date.UTC(y, m - 1, d, Math.floor(minutos / 60), minutos % 60);
  // Dos pasadas: junto al cambio de hora, el desfase de la primera conjetura puede no ser el bueno.
  let t = pared;
  for (let i = 0; i < 2; i++) t = pared - minutosDeDesfase(zona, new Date(t)) * 60_000;
  return new Date(t);
}
