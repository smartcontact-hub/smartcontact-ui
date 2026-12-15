import { ahoraEn, desfaseEn, diferenciaDeRelojes, horaDe } from './horarios.core.mjs';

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
  'America/Punta_Arenas': 'punta_arenas',
  'America/Coyhaique': 'coyhaique',
  'Pacific/Easter': 'easter',
  'America/Argentina/Buenos_Aires': 'buenos_aires',
  'America/Asuncion': 'asuncion',
  'America/Montevideo': 'montevideo',
  'America/Sao_Paulo': 'sao_paulo',
  'America/New_York': 'new_york',
  'America/Chicago': 'chicago',
  'America/Denver': 'denver',
  'America/Los_Angeles': 'los_angeles',
};

type Traducir = (clave: string, params?: Record<string, string>) => string;

/** Lo que una zona se separa de UTC en un momento, en minutos (cambia con el horario de verano). */
export const minutosDeDesfase = (zona: string, cuando: Date): number => desfaseEn(zona, cuando);

/**
 * La zona de quien mira (DD-289): hoy, la de su navegador. Es el único sitio que la decide, para que el día que la persona
 * tenga la suya en sus ajustes (evolutivo pedido por posventa) baste con cambiar esto.
 */
export function zonaDeQuienMira(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/**
 * Los países donde se busca una zona por su país («Chile» encuentra Santiago, Punta Arenas y Coyhaique): España, Portugal,
 * Latinoamérica (lo primero que sale fuera) y los vecinos. Qué zonas tiene cada uno lo dice el navegador, como la lista de
 * zonas: si un país estrena zona, sale sin tocar nada.
 */
const PAISES = 'ES PT AD FR IT DE GB IE MA MX GT BZ SV HN NI CR PA CU DO PR HT JM CO VE EC PE BO CL AR UY PY BR GY SR US CA'.split(' ');
let paisesDeZonas: { idioma: string; mapa: Map<string, string[]> } | null = null;

/** Los países de una zona en el idioma de la app; vacío si el navegador no lo sabe decir. */
function paisesDe(zona: string, idioma: string): readonly string[] {
  if (paisesDeZonas?.idioma !== idioma) {
    const mapa = new Map<string, string[]>();
    try {
      const nombres = new Intl.DisplayNames([idioma], { type: 'region' });
      for (const pais of PAISES) {
        const lugar = new Intl.Locale(`und-${pais}`) as Intl.Locale & { getTimeZones?: () => string[]; timeZones?: string[] };
        const nombre = nombres.of(pais) ?? pais;
        for (const z of lugar.getTimeZones?.() ?? lugar.timeZones ?? []) mapa.set(z, [...(mapa.get(z) ?? []), nombre]);
      }
    } catch {
      /* Un navegador sin estos datos busca como antes: por el lugar y el nombre técnico. */
    }
    paisesDeZonas = { idioma, mapa };
  }
  return paisesDeZonas.mapa.get(zona) ?? [];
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

/** «7 h», «5 h 30 min», «30 min»: lo que va de un reloj a otro. */
function cuantoTexto(minutos: number): string {
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return h === 0 ? `${m} min` : m === 0 ? `${h} h` : `${h} h ${m} min`;
}

/** La hora como la escribe el mapa de la semana: «5:00», «17:30». */
const horaCorta = (minutos: number): string => horaDe(minutos).replace(/^0(?=\d:)/, '');

/**
 * Lo que dice junto a la zona de un horario cuando su reloj no marca lo mismo que el de quien mira (DD-289): «Ahora allí:
 * 5:00 (7 h menos que tú)» y, si allí ya es otro día, cuál. Es la cuenta que hacía posventa a mano con cada servicio de otro
 * país. `null` cuando los dos relojes marcan lo mismo (Madrid y París, o Santiago y Buenos Aires en diciembre): no hace falta.
 */
export function relojDeAlli(zona: string, cuando: Date, traducir: Traducir, idioma: string, deQuienMira = zonaDeQuienMira()): string | null {
  const diferencia = diferenciaDeRelojes(zona, deQuienMira, cuando);
  if (diferencia === 0) return null;
  const alli = ahoraEn(zona, cuando);
  const aqui = ahoraEn(deQuienMira, cuando);
  const time = horaCorta(alli.minutos);
  const diff = traducir(diferencia > 0 ? 'repositories.horarios.zone_ahead' : 'repositories.horarios.zone_behind', { diff: cuantoTexto(Math.abs(diferencia)) });
  if (alli.fecha === aqui.fecha) return traducir('repositories.horarios.zone_now', { time, diff });
  const day = new Intl.DateTimeFormat(idioma, { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${alli.fecha}T12:00:00Z`));
  return traducir('repositories.horarios.zone_now_day', { time, day, diff });
}

/** El lugar de una zona si su reloj no marca lo mismo que el de quien mira, para decir de qué hora se habla; si marca lo mismo, `null`. */
export function lugarSiEsOtroReloj(zona: string, cuando: Date, traducir: Traducir, deQuienMira = zonaDeQuienMira()): string | null {
  return diferenciaDeRelojes(zona, deQuienMira, cuando) === 0 ? null : lugarDeZona(zona, traducir);
}

/** El texto sin tildes ni diéresis, para buscar con o sin ellas. */
export const sinAcentos = (t: string): string => t.normalize('NFD').replace(/[̀-ͯ]/g, '');

/**
 * Las opciones del desplegable de zona: primero las que ya usa la cuenta (la del horario incluida), luego las conocidas y al
 * final el resto, cada tramo por desfase y lugar. Se busca por el lugar (con o sin acentos), por el nombre técnico, por el
 * desfase o por el país (DD-289).
 */
export function opcionesDeZona(
  enUso: readonly string[],
  traducir: Traducir,
  cuando: Date,
  idioma = 'es',
): { value: string; label: string; busca: string }[] {
  const todas = typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [];
  const usadas = new Set(enUso.filter(Boolean));
  const conocidas = new Set(Object.keys(ZONAS_CONOCIDAS));
  const tramo = (z: string): number => (usadas.has(z) ? 0 : conocidas.has(z) || z === 'UTC' ? 1 : 2);
  const lista = [...new Set([...usadas, 'UTC', ...Object.keys(ZONAS_CONOCIDAS), ...todas])].map((z) => {
    const label = etiquetaDeZona(z, traducir, cuando);
    const paises = paisesDe(z, idioma).join(' ');
    const busca = `${label} ${sinAcentos(label)} ${z.replace(/_/g, ' ')} ${paises} ${sinAcentos(paises)}`;
    return { value: z, label, orden: [tramo(z), minutosDeDesfase(z, cuando)] as const, busca };
  });
  lista.sort((a, b) => a.orden[0] - b.orden[0] || a.orden[1] - b.orden[1] || a.label.localeCompare(b.label));
  return lista.map(({ value, label, busca }) => ({ value, label, busca }));
}
