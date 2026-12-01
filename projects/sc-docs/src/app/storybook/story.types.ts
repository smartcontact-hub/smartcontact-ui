import { TemplateRef } from '@angular/core';

/**
 * Modelo del motor «Storybook-like» de sc-docs.
 *
 * Patrón de render: cada story se declara como un `<ng-template>` en el demo (con la
 * API real del componente DS) y el motor pinta canvas/knobs/código alrededor. NO se usa
 * `NgComponentOutlet` a propósito: `sc-select`/`sc-multiselect` proyectan `pTemplate`
 * (content-projection) y `sc-datatable` usa `model()` + `cellTemplate`, que el outlet de
 * componente no soporta sin un adaptador por componente. El template, en cambio, se
 * escribe con bindings nativos y un knob sólo muta `args` → el contexto del outlet
 * re-bindea, instantáneo y OnPush-friendly.
 */

/** Bag de argumentos de una story (knobs). Claves = inputs del componente. */
export type ScArgs = Record<string, unknown>;

/** Contexto que recibe el `<ng-template>` de la story: `let-args` (=$implicit) o `let-a="args"`. */
export interface StoryContext {
  $implicit: ScArgs;
  args: ScArgs;
}

/** Tipo de control (knob) para un arg. Determina el widget en StoryControls + la serialización. */
export type ArgControl =
  | { readonly kind: 'select'; readonly options: readonly (string | number)[] }
  | { readonly kind: 'boolean' }
  | { readonly kind: 'text' }
  | { readonly kind: 'number'; readonly min?: number; readonly max?: number; readonly step?: number }
  | { readonly kind: 'color' };

/** Definición de un arg controlable: nombre del input + cómo editarlo + cómo serializarlo. */
export interface ArgType {
  /** Nombre del input del componente (clave en `args`). */
  readonly name: string;
  /** Etiqueta legible (default: `name`). */
  readonly label?: string;
  readonly control: ArgControl;
  /** Descripción corta (tooltip/ayuda). */
  readonly description?: string;
  /**
   * Cómo se emite en el snippet: `attr` → `name="v"`; `prop` → `[name]="v"` (binding);
   * `slot` → contenido proyectado (hijo), no atributo. Default: string→attr, resto→prop.
   */
  readonly emit?: 'attr' | 'prop' | 'slot';
}

/** Meta del componente: identidad + knobs por defecto + tabla de props. */
export interface StoryMeta {
  /**
   * Selector del componente DS tal como lo declara (`sc-button`, `div[scFactRow]`): con él se buscan su contrato y su
   * «cuándo», y se escribe el código del Playground. `audit:doc-snippets` exige que sea un selector del contrato.
   */
  readonly tag: string;
  /** Título legible (default: `tag`). */
  readonly title?: string;
  readonly description?: string;
  /** Knobs del Playground. */
  readonly argTypes: readonly ArgType[];
  /** Args iniciales del Playground (default por arg). */
  readonly defaultArgs: ScArgs;
  /**
   * «Todas las combinaciones» pinta como hueco las que devuelvan `true`: las que el componente acepta pero el Kit no
   * tiene (el `plain` relleno del botón). Sin ella, se pintan todas.
   */
  readonly combinacionImposible?: (args: ScArgs) => boolean;
}

/** Lo que recibe un `controlsTemplate` a medida: los args en vivo de la story y cómo mutarlos. */
export interface StoryControlsContext {
  readonly args: ScArgs;
  setArg(name: string, value: unknown): void;
}

/** Una story concreta: un `<ng-template>` + sus args + (opcional) un snippet a medida. */
export interface StoryDef {
  /** Nombre de la story, p.ej. `Playground`, `Variantes`. */
  readonly name: string;
  /** El `<ng-template>` declarado en el demo (vía `viewChild`). */
  readonly template: TemplateRef<StoryContext>;
  /**
   * Args de ESTA story. El Playground usa `meta.defaultArgs` y deja editar; las demás
   * stories suelen fijar args (ejemplos) y mostrar su código.
   */
  readonly args?: ScArgs;
  /** ¿Es el Playground (knobs en vivo)? Sólo una story debería serlo. */
  readonly playground?: boolean;
  /**
   * Texto corto bajo el título de la story: para lo que el lienzo no enseña a simple vista
   * (un comportamiento, por qué se aparta de primeng.dev). Opcional.
   */
  readonly description?: string;
  /**
   * Snippet a medida (override). Si se omite, se serializa desde `meta.tag` + args.
   * Necesario para stories con proyección/templates (datatable, select con pTemplate), y para
   * toda story que pinta otra plantilla que la del Playground (`audit:doc-snippets`, regla e).
   */
  readonly snippet?: string;
  /**
   * Panel de Controles a medida para ESTA story, en vez del genérico `<app-story-controls>`
   * (grid plano de knobs). Para cuando una página necesita agrupar o relabelar sus knobs para
   * una audiencia no-dev (DataTable). Las demás páginas no lo pasan: sin este campo, el motor
   * sigue pintando el panel genérico, sin cambios.
   */
  readonly controlsTemplate?: TemplateRef<{ $implicit: StoryControlsContext }>;
}
