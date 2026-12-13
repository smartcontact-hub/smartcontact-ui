/**
 * CÓMO SE MUEVE UNO POR LAS SECCIONES DE UNA FICHA (DD-280): la sección a la vista, el enlace de cada fila del índice,
 * «Atrás» y «Siguiente» del alta, ir a un campo desde el resumen, y el punto rojo y los marcadores del índice. Lo mismo
 * en las cuatro fichas con índice (agente, grupo, usuario y tipificación), que hasta DD-280 lo llevaban copiado, y las
 * copias ya diferían en la forma. Cada ficha pone solo lo suyo: sus secciones en la dirección y qué se dice en rojo al
 * dejar una sección en el alta.
 *
 *   protected readonly nav = navegacionDeFicha({
 *     alta: this.alta,
 *     esAlta: () => this.mode() !== 'edit',
 *     seccion: () => this.seccion(),
 *     slugs: { general: GENERAL, distribucion: DISTRIBUCION },
 *     avisos: () => this.avisos(),
 *     alDejar: (dejada) => …,
 *   });
 *
 * Dos modos, como el índice (DD-122, DD-143): en el alta y al duplicar, la sección abierta vive en `alta` y cambiarla no
 * toca la dirección (Atrás sale del alta); al editar, cada sección es la misma página con `?seccion=`, y cada fila del
 * índice es un enlace. La primera sección es la de aterrizaje y va sin parámetro.
 *
 * Se crea en el contexto de inyección de la ficha (un campo): toma de ahí el router, la ruta y el inyector.
 */
import { computed, inject, Injector, type Signal } from '@angular/core';
import { ActivatedRoute, type Params, type UrlTree } from '@angular/router';

import { SectionLinksService } from '@core/services';

import { llegarAAncla, llegarASeccion, type AvisoDeFicha, type SeccionesAlta } from './alta-secciones';

type Marcador = 'pendiente' | 'nuevo' | 'actual' | 'hecha' | 'error';

export interface NavegacionDeFicha {
  /** La sección a la vista: en el alta, la abierta; al editar, la de la dirección (la primera, sin parámetro). */
  readonly activa: Signal<string>;
  /** El punto rojo del índice: las secciones con un aviso a la vista; en el alta, las que se dejaron con algo por hacer (DD-222). */
  readonly conError: Signal<ReadonlySet<string>>;
  /** El marcador de cada sección, solo en el alta: sin revisar, en curso, completa y en rojo. Al editar, ninguno. */
  readonly marcadores: Signal<ReadonlyMap<string, Marcador> | null>;
  /** Lo que va en el `href` de la fila del índice: Cmd+clic abre esa sección en otra pestaña (DD-122). */
  href(id: string): string;
  /** La sección en la dirección, para abrir la edición en ella tras crear: nada para la primera. */
  parametros(id: string): Params;
  /** Ir a otra sección. Dice si llegó: al editar, cuando acaba la navegación; en el alta, en el acto. */
  ir(id: string): Promise<boolean>;
  /** «Siguiente» y «Atrás» del alta: la sección de al lado, arriba y con el foco en su título (DD-143). */
  siguiente(): void;
  anterior(): void;
  /** Lleva a un campo (o, sin ancla, al título de su sección): a su sección, y en ella al sitio, con el foco (DD-146). */
  irACampo(seccion: string, ancla: string | null): void;
}

export function navegacionDeFicha(opts: {
  readonly alta: SeccionesAlta;
  /** Alta o duplicado: la sección abierta no va en la dirección. */
  readonly esAlta: () => boolean;
  /** `?seccion=` de la dirección (el input que rellena `withComponentInputBinding`). */
  readonly seccion: () => string | undefined;
  /** Cada sección en la dirección: palabra → id. La primera es la de aterrizaje. */
  readonly slugs: Readonly<Record<string, string>>;
  /** Palabras de antes que siguen llevando a su sección (un enlace guardado). */
  readonly antiguos?: Readonly<Record<string, string>>;
  /** Los avisos a la vista al editar: dan el punto rojo del índice. */
  readonly avisos: () => readonly AvisoDeFicha[];
  /** En el alta, al dejar la sección `dejada` por otra: lo que desde ahora se dice en rojo (DD-222 §6). */
  readonly alDejar?: (dejada: string) => void;
}): NavegacionDeFicha {
  const enlaces = inject(SectionLinksService);
  const route = inject(ActivatedRoute);
  const injector = inject(Injector);

  const entradas = Object.entries(opts.slugs);
  const primera = entradas[0]?.[1] ?? '';
  const slugDe = (id: string): string | null => entradas.find(([, v]) => v === id)?.[0] ?? null;
  const url = (id: string): UrlTree => enlaces.section(route, id === primera ? null : slugDe(id));

  const activa = computed<string>(() => {
    if (opts.esAlta()) return opts.alta.abierta();
    const slug = opts.seccion() ?? '';
    return opts.slugs[slug] ?? opts.antiguos?.[slug] ?? primera;
  });

  const ir = (id: string): Promise<boolean> => {
    if (!opts.esAlta()) return enlaces.go(url(id));
    const dejada = opts.alta.abierta();
    if (id !== dejada) opts.alDejar?.(dejada);
    opts.alta.abrir(id);
    return Promise.resolve(true);
  };

  const alLado = (id: string | null): void => {
    if (!id) return;
    void ir(id);
    llegarASeccion(id, injector);
  };

  return {
    activa,
    conError: computed(() =>
      opts.esAlta()
        ? new Set([...opts.alta.estados()].filter(([, estado]) => estado === 'error').map(([id]) => id))
        : new Set(opts.avisos().map((a) => a.seccion)),
    ),
    marcadores: computed(() => (opts.esAlta() ? opts.alta.estados() : null)),
    href: (id) => enlaces.href(url(id)),
    parametros: (id) => {
      const slug = id === primera ? null : slugDe(id);
      return slug ? { seccion: slug } : {};
    },
    ir,
    siguiente: () => alLado(opts.alta.siguiente()),
    anterior: () => alLado(opts.alta.anterior()),
    irACampo(seccion, ancla) {
      const llegar = () => (ancla ? llegarAAncla(ancla, injector) : llegarASeccion(seccion, injector));
      if (activa() === seccion) {
        llegar();
        return;
      }
      // Al editar se espera a la navegación: antes, el sitio aún no está pintado.
      void ir(seccion).then((llego) => {
        if (llego && activa() === seccion) llegar();
      });
    },
  };
}
