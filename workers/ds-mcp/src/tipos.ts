/**
 * La forma de `ia/ds-mcp.json`, el contenido que genera `scripts/ds-mcp-datos.mjs` en cada build de sc-docs. Si el
 * generador cambia un campo, este fichero es el que lo dice al type-check.
 */

export interface Entrada {
  /** nombre */
  n: string;
  /** clase: `input`, `model` u `output` */
  c: string;
  /** tipo */
  t: string;
  /** por defecto */
  d: string | null;
  /** requerida */
  r?: boolean;
  /** qué hace */
  q: string | null;
}

export interface Componente {
  selector: string;
  titulo: string;
  ficha: string | null;
  estado: string;
  retirado: string | null;
  cuando: string | null;
  que: string | null;
  importar: string | null;
  envuelve: string | null;
  alternativas: string[];
  usosSupervisor: number;
  entradas: Entrada[];
  opciones: Record<string, string[]>;
  ejemplos: { titulo: string; codigo: string }[];
}

export interface Bifurcacion {
  quieres: string;
  usa: string;
  noUses: string;
  sostiene: string;
}

export interface Patron {
  clave: string;
  titulo: string;
  aplica: string;
  evita: string;
  yaLoTienes: string;
  url: string;
}

export interface Receta {
  clave: string;
  titulo: string;
  resumen: string;
  dd: string[];
  /** Índices en `bifurcaciones`. */
  filas: number[];
}

export interface Decision {
  id: string;
  fecha: string;
  titulo: string;
  enmienda: string | null;
  decision: string;
  /** Su fila en `docs/DECISIONS.md`, lo que manda hoy. */
  linea: number;
  /** Su entrada entera en `docs/DECISIONS-HISTORIAL.md` (DD-288); falta en los datos de antes de partir el registro. */
  lineaHistorial?: number;
}

export interface Arquetipo {
  clase: string;
  nombre: string;
  que: string;
  pantallas?: number;
  ejemplo?: { fichero: string; lineas: number; codigo: string };
}

export interface TokenSemantico {
  token: string;
  grupo: string;
  uso: string;
  no: string | null;
  dd: string | null;
  claro: string;
  oscuro: string;
}

export interface TokenMedida {
  token: string;
  valor: string;
  px: number | null;
}

export interface ClaseTexto {
  clase: string;
  tamano?: number | string;
  interlineado?: number | string;
  peso?: number | string;
}

export interface Datos {
  generado: string;
  version: string;
  paquete: string;
  sitio: string;
  componentes: Componente[];
  bifurcaciones: Bifurcacion[];
  patrones: Patron[];
  recetas: Receta[];
  decisiones: Decision[];
  indice: { tema: string; dd: string[] }[];
  textos: {
    glosario: { dice: string[]; noDice: string[]; usos: Record<string, number> }[];
    frases: { frase: string; dd: string; titulo: string }[];
    comunes: { clave: string; texto: string }[];
    contados: number;
  };
  plantillas: { arquetipos: Arquetipo[]; mapa: { pieza: string; regla: string }[] };
  tokens: {
    semanticos: TokenSemantico[];
    espaciado: TokenMedida[];
    radios: TokenMedida[];
    sombras: { token: string; valor: string }[];
    texto: ClaseTexto[];
    hexARoles: Record<string, string[]>;
    todos: string[];
  };
  iconos: {
    conceptos: { concepto: string; icono: string }[];
    reservados: { icono: string; significa: string; noSignifica: string; enSuLugar: string | null }[];
    tallas: number[];
    tallasConNombre: string[];
    alias: Record<string, string>;
    nombres: string[];
  };
  validador: {
    primeng: Record<string, { sc: string; usosNativos: number; enLaTabla?: boolean }>;
    selectoresDs: string[];
    selectoresApp: string[];
    directivas: string[];
  };
}
