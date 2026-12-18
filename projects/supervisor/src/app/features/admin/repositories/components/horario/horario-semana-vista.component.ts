import { afterNextRender, ChangeDetectorRef, Component, computed, DestroyRef, effect, ElementRef, inject, input, output, signal, untracked, viewChild } from '@angular/core';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import type { MenuItem } from 'primeng/api';
import { type Menu, MenuModule } from 'primeng/menu';
import { type Popover, PopoverModule } from 'primeng/popover';
import { TooltipModule } from 'primeng/tooltip';
import { ScIconComponent } from '@smartcontact-hub/icons';
import {
  ScButtonComponent,
  ScConfirmService,
  ScDatepickerComponent,
  ScSelectButtonComponent,
} from '@smartcontact-hub/components';

import { AnimateOnChangeDirective } from '@core/directives/animate-on-change.directive';

import { LanguageService } from '@core/services/language.service';
import { injectLangChange } from '@core/utils/lang-change';

import { duracionCorta } from '../../state/horario-duracion';
import { ahoraEn, cruzaMedianoche, diaDeLaSemana, type Franja, FRANJA_MINIMA, FRANJAS_POR_DIA, MINUTOS_DEL_DIA, type Semana, sumarDias } from '../../state/horarios.core.mjs';
import { lugarSiEsOtroReloj } from '../../state/zonas-horarias';

/**
 * Lo que se deja a cada lado del texto de un tramo, en rem: el medio borde que se agarra (su muesca) y un respiro. Primero el texto
 * entero; si no cabe, el corto («15–18»); si tampoco, ninguno. Si no va entero, el tramo es «justo» y sus horas salen en su tooltip.
 */
const RESERVA = 0.5;
/**
 * Lo que pide de más, a cada lado del texto, la × de quitar un tramo (DD-294), en rem: su respiro, su icono y lo que la separa
 * del borde que se agarra. Va a la derecha de las horas, nunca pegada al borde (estirarse corto la borraba, DD-271) ni en un
 * tramo estrecho (caía donde se pulsa para abrir sus horas): sin este sitio, no sale, y se quita con Supr, el globo o el clic derecho.
 */
const QUITAR = 2.5;
/**
 * Con texto elegido en la página (al arrastrar desde el globo de horas se elige sin querer lo que hay detrás, días del mapa
 * incluidos), apretar encima hacía que el navegador arrastrara ese texto: cancelaba el gesto y no salía la franja, hasta dos veces
 * seguidas. Cada gesto en el mapa empieza sin texto elegido.
 */
function sinTextoElegido(): void {
  const seleccion = typeof window === 'undefined' ? null : window.getSelection();
  if (seleccion && !seleccion.isCollapsed) seleccion.removeAllRanges();
}

/** Las horas que se ven: el día entero, siempre (ver la cabecera de la clase), y sus extremos en minutos. */
const ESCALA = { ini: 0, fin: 24 } as const;
const MIN_VISTO = ESCALA.ini * 60;
const MAX_VISTO = ESCALA.fin * 60;
/** Lo que se ajusta al mover el borde de un tramo, en minutos. */
const PASO = 15;
/** El hueco que se elige al apretar (como en un calendario de equipo): media hora. */
const HUECO = 30;
/** Lo que tiene que moverse el ratón (en px) para que apretar un tramo pase a arrastrarlo: menos es un clic que lo elige. */
const UMBRAL = 4;
const aFecha = (iso: string): Date => new Date(`${iso}T12:00:00`);
const dosCifras = (n: number): string => String(n).padStart(2, '0');
const horaTexto = (m: number): string => `${Math.floor(m / 60)}:${dosCifras(m % 60)}`;
const rangoTexto = (a: number, b: number): string => `${horaTexto(a)}–${horaTexto(b)}`;
/** La hora sin «:00» cuando es en punto («15», «15:30»): lo que cabe en un tramo estrecho. */
const horaCorta = (m: number): string => (m % 60 === 0 ? String(Math.floor(m / 60)) : horaTexto(m));
const rangoCorto = (a: number, b: number): string => `${horaCorta(a)}–${horaCorta(b)}`;
const limitar = (n: number, min: number, max: number): number => Math.min(max, Math.max(min, n));
const mayuscula = (t: string): string => t.charAt(0).toUpperCase() + t.slice(1);
const aHora = (m: number): Date => new Date(2000, 0, 1, Math.floor((m % MINUTOS_DEL_DIA) / 60), m % 60);
const iguales = (a: Franja, b: Franja): boolean => a[0] === b[0] && a[1] === b[1];

/** La pausa de «Añadir pausa»: una hora. */
const PAUSA = 60;

/**
 * Dónde cae la pausa de una franja: una hora en medio, en punto si se puede (9–18 → libre de 13 a 14), dejando al menos media hora
 * a cada lado. `null` si la franja no da para tanto.
 */
const pausaEn = ([a, b]: Franja): Franja | null => {
  if (b - a < PAUSA + 2 * HUECO) return null;
  const ini = limitar(Math.round(((a + b) / 2 - PAUSA / 2) / 60) * 60, a + HUECO, b - HUECO - PAUSA);
  return [ini, ini + PAUSA];
};

/**
 * La pausa al partir una franja en un punto (la raya que sale al pasar el ratón por ella): la primera parte acaba ahí y la
 * segunda empieza una hora después (media si no cabe), con al menos media hora a cada lado. `null` si ahí no se puede partir.
 */
const corteEn = ([a, b]: Franja, punto: number): Franja | null => {
  if (punto - a < HUECO) return null;
  for (const pausa of [PAUSA, HUECO]) if (b - (punto + pausa) >= HUECO) return [punto, punto + pausa];
  return null;
};

/** Lo que dura una franja nueva del «+», lo que se separa de la de al lado y lo mínimo que se crea, en minutos. */
const NUEVA_DURA = 120;
const NUEVA_SEPARA = 60;
const NUEVA_MINIMO = 30;

/** De lunes (0) a viernes (4), sin el día dado: los destinos de «De lunes a viernes» al copiar ese día. */
const laborablesSin = (dia: number): number[] => [0, 1, 2, 3, 4].filter((i) => i !== dia);

/**
 * Dónde va una franja nueva del «+», dado lo que ya ocupa el día: un día vacío, de 09:00 a 18:00; si no, una hora después de la
 * última (dos horas como mucho, sin pasar de las 24:00). Si ahí no cabe, en el hueco más largo que quede entre las demás, separada
 * de ellas (una hora, o media si no cabe más). Sin un hueco de media hora, `null`: el «+» se apaga en vez de pisar otra franja.
 */
function sitioParaOtra(ocupado: readonly (readonly [number, number])[]): Franja | null {
  if (ocupado.length === 0) return [9 * 60, 18 * 60];
  const orden = [...ocupado].sort((x, y) => x[0] - y[0]);
  const huecos: { a: number; b: number; trasOtra: boolean; anteOtra: boolean }[] = [];
  let desde = 0;
  let trasOtra = false;
  for (const [x, y] of orden) {
    if (x > desde) huecos.push({ a: desde, b: x, trasOtra, anteOtra: true });
    desde = Math.max(desde, y);
    trasOtra = true;
  }
  if (desde < MINUTOS_DEL_DIA) huecos.push({ a: desde, b: MINUTOS_DEL_DIA, trasOtra, anteOtra: false });
  const enHueco = (h: (typeof huecos)[number]): Franja | null => {
    for (const separa of [NUEVA_SEPARA, NUEVA_MINIMO]) {
      const ini = h.a + (h.trasOtra ? separa : 0);
      const tope = h.b - (h.anteOtra ? separa : 0);
      if (tope - ini >= NUEVA_MINIMO) return [ini, Math.min(ini + NUEVA_DURA, tope)];
    }
    return null;
  };
  const final = huecos.at(-1);
  const trasLaUltima = final && !final.anteOtra ? enHueco(final) : null;
  if (trasLaUltima) return trasLaUltima;
  const posibles = huecos.map(enHueco).filter((f): f is Franja => f !== null);
  return posibles.sort((x, y) => y[1] - y[0] - (x[1] - x[0]))[0] ?? null;
}

/** Une los tramos que se tocan o se pisan; los devuelve ordenados. */
function unir(franjas: readonly Franja[]): Franja[] {
  const orden = franjas.map((f): [number, number] => [f[0], f[1]]).sort((x, y) => x[0] - y[0]);
  const out: [number, number][] = [];
  for (const f of orden) {
    const ultimo = out[out.length - 1];
    if (ultimo && f[0] <= ultimo[1]) ultimo[1] = Math.max(ultimo[1], f[1]);
    else out.push(f);
  }
  return out;
}

/** Lo que se hace con el ratón apretado: abrir un tramo nuevo, o mover el principio o el final de uno que ya está. */
interface Arrastre {
  readonly dia: number;
  readonly modo: 'nuevo' | 'ini' | 'fin' | 'mover';
  /** Qué tramo del día (su posición entre los que se pueden editar); `-1` si es uno nuevo. */
  readonly idx: number;
  /** Donde se apretó (en minutos): el extremo que no se mueve. */
  readonly ancla: number;
  /** Donde está el ratón ahora (en minutos). */
  readonly actual: number;
  /** El día sobre el que está el ratón (al mover un tramo se puede llevar a otro día). */
  readonly destino: number;
  /** Con Alt/Opción, el tramo se copia en vez de moverse. */
  readonly copiar: boolean;
  /** Dónde se apretó (en px), para no tomar por arrastre el temblor de un clic. */
  readonly x0: number;
  /** Ya pasó del umbral: es un arrastre de verdad. Hasta entonces, el tramo no se mueve. */
  readonly vivo: boolean;
  /** Un tramo llevado fuera del mapa: al soltar ahí no pasa nada. */
  readonly fuera: boolean;
  /**
   * Se apretó en un hueco con un globo abierto (las horas, «Copiar el día», una pregunta, un desplegable). Un clic ahí es
   * cerrarlo, como fuera de cualquier globo, no pedir una franja: solo si se arrastra se dibuja (DD-277).
   */
  readonly cierra?: boolean;
}

/** ¿Hay un globo abierto en la página (los del mapa, una pregunta o la lista de un desplegable)? Los tooltips no cuentan. */
const hayGloboAbierto = (): boolean => !!document.querySelector('.p-popover, .p-confirmpopup, .p-select-overlay, .p-overlay');

/**
 * La semana de un horario, y donde se edita: una fila por día con su línea de horas. Se aprieta en un hueco y queda elegido en
 * el acto (media hora); sin soltar, se ARRASTRA hasta donde se quiera, como en un calendario de equipo: al soltar queda un tramo
 * abierto. Un tramo se agarra por el cuerpo y se mueve entero (se frena al llegar a otro; con Alt/Opción se copia; llevado a otro día,
 * pasa a ese día; soltado fuera del mapa, vuelve a su sitio); sus bordes se arrastran para cambiarlo. Un clic lo
 * elige y abre sus horas para escribirlas (los atajos de teclado actúan sobre el elegido).
 *
 * A la derecha de cada línea, las horas que suma el día, el «+» (una franja nueva en el primer hueco libre, abierta para
 * escribir) y «Copiar el día» (el día tal cual, en los días que se marquen). «Copiar el día» solo en los días con franjas: sin ellas no
 * hay nada que copiar, y su sitio queda reservado para que nada salte (DD-294).
 *
 * La escala es SIEMPRE el día entero, de 0 a 24, en todos los horarios: no se mueve al editar ni cambia de un horario a otro, y lo
 * que no es horario se ve como fuera de hora. La precisión, al escribir las horas en la barra.
 *
 * Al cambiar un día que tenía el mismo horario que otros, un globo pregunta si se cambian también («¿Cambias también de martes a
 * viernes?»); al poner la primera franja de una semana vacía, si se repite de lunes a viernes.
 */
@Component({
  selector: 'sc-horario-semana-vista',
  host: {
    '(document:selectstart)': 'sinSeleccion($event)',
    '(window:blur)': 'alPerderLaVentana()',
    '(document:keyup)': 'soltarTecla($event)',
    '(document:keydown)': 'teclas($event)',
  },
  imports: [
    AnimateOnChangeDirective,
    MenuModule,
    PopoverModule,
    ScButtonComponent,
    ScSelectButtonComponent,
    ScDatepickerComponent,
    ScIconComponent,
    TooltipModule,
    TranslateModule,
  ],
  templateUrl: './horario-semana-vista.component.html',
  styleUrl: './horario-semana-vista.component.scss',
})
export class HorarioSemanaVistaComponent {
  private readonly translate = inject(TranslateService);
  private readonly language = inject(LanguageService);
  private readonly lang = injectLangChange();
  private readonly confirm = inject(ScConfirmService);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);
  /** ¿Tenía la semana alguna franja la última vez? `null` hasta la primera lectura: al abrir un horario ya hecho no se pregunta nada. */
  private teniaFranjas: boolean | null = null;

  constructor() {
    // Al poner la primera franja de una semana vacía, se pregunta (globo del DS pegado a ese día) si se repite en los demás.
    effect(() => {
      const tiene = this.semana().some((f) => f.length > 0);
      const antes = this.teniaFranjas;
      this.teniaFranjas = tiene;
      if (antes === false && tiene) {
        untracked(() => {
          // Con las horas de la franja abiertas para escribir, se pregunta al cerrarlas: dos globos a la vez no.
          if (this.editada()) this.repetirPendiente = true;
          else setTimeout(() => void this.preguntarRepetir(), 0);
        });
      }
    });
    const id = setInterval(() => this.ahora.set(Date.now()), 60_000);
    this.destroyRef.onDestroy(() => clearInterval(id));
    afterNextRender(() => {
      const pista = this.host.nativeElement.querySelector<HTMLElement>('.pista');
      if (!pista || typeof ResizeObserver === 'undefined') return;
      const medir = (): void => {
        this.rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || this.rem;
        this.anchoPista.set(pista.getBoundingClientRect().width);
      };
      const observador = new ResizeObserver(medir);
      observador.observe(pista);
      // Hasta que carga la letra, el texto mide distinto: se vuelve a medir entonces.
      void document.fonts?.ready.then(() => {
        this.medidas.clear();
        this.anchoPista.set(0);
        medir();
      });
      this.destroyRef.onDestroy(() => observador.disconnect());
    });
  }

  readonly semana = input.required<Semana>();
  readonly zona = input('Europe/Madrid');
  /** Lo que le pasa a la semana (`validarSemana`), para decirlo bajo su día; `null` si vale. */
  readonly falta = input<{ readonly dia: number; readonly codigo: string } | null>(null);
  readonly semanaChange = output<Semana>();
  /**
   * Cuántas franjas admite un día. Por defecto, las del repositorio; un nodo del Diseñador VUI pide 3, las que guarda hoy el
   * motor de Voice (rama experimental claude/vui-horarios, fase 1 acordada con desarrollo el 2026-12-17).
   */
  readonly maxFranjas = input(FRANJAS_POR_DIA);
  /**
   * Solo para mirar: las franjas no se aprietan, no se arrastran ni se escriben, y la columna de la derecha deja solo las horas
   * que suma cada día. Es la semana de un horario que se edita en otro sitio (el nodo del Diseñador VUI en fase 2).
   */
  readonly soloLectura = input(false);

  /** El instante de ahora en la zona del horario; se refresca cada minuto. */
  private readonly ahora = signal(Date.now());
  /** Lo que mide la línea de un día, en px: decide si el texto de cada tramo cabe dentro (con la escala fija de 24 h, 3 h son poco). */
  private readonly anchoPista = signal(0);
  /** Lo que mide 1 rem, en px. */
  private rem = 16;
  /** Un texto oculto con la letra de los tramos (cifras de ancho fijo incluidas) para medirlos; lo medido se guarda. */
  private readonly sonda = viewChild<ElementRef<HTMLElement>>('sonda');
  private readonly medidas = new Map<string, number>();
  private readonly momento = computed(() => ahoraEn(this.zona(), new Date(this.ahora())));
  private readonly hoy = computed(() => this.momento().fecha);
  /**
   * El lugar de la zona del horario si su reloj no marca lo mismo que el de quien mira: entonces «Hoy» y la raya roja dicen de
   * dónde son (desde México a las 20:30 del lunes, un horario de Madrid tiene «Hoy» en el martes y la raya a las 3:30). DD-289.
   */
  private readonly otroReloj = computed(() => {
    this.lang();
    return lugarSiEsOtroReloj(this.zona(), new Date(this.ahora()), (clave) => this.translate.instant(clave) as string);
  });
  private readonly lunes = computed(() => sumarDias(this.hoy(), -diaDeLaSemana(this.hoy())));

  /* ── La escala ────────────────────────────────────────────────────────────────────────────────────────────────── */

  /** Dónde cae un minuto en la línea, en % de su ancho. */
  private pct(m: number): number {
    return ((m - MIN_VISTO) / (MAX_VISTO - MIN_VISTO)) * 100;
  }

  /** El texto de un tramo que cabe en `px` (ver `RESERVA`): cuál va (`''` si ninguno) y si va justo. */
  private etiquetaQueCabe(a: number, b: number, px: number): { etiqueta: string; justa: boolean; conQuitar: boolean; anchoTexto: number } {
    const entero = rangoTexto(a, b);
    const corto = rangoCorto(a, b);
    const cabe = (texto: string, reserva: number): boolean => this.anchoDeTexto(texto) + 2 * reserva * this.rem <= px;
    if (px <= 0) return { etiqueta: '', justa: true, conQuitar: false, anchoTexto: 0 };
    if (cabe(entero, RESERVA)) return { etiqueta: entero, justa: false, conQuitar: cabe(entero, RESERVA + QUITAR), anchoTexto: this.anchoDeTexto(entero) };
    return { etiqueta: cabe(corto, RESERVA) ? corto : '', justa: true, conQuitar: false, anchoTexto: 0 };
  }

  /* ── La × de un tramo (DD-294) ─────────────────────────────────────────────────────────────────────────────────── */

  /** Si al apretar la × había un globo abierto: ese clic solo lo cierra, como en cualquier otro sitio (DD-277). */
  private quitarSoloCierra = false;

  /** Apretar la × no agarra el tramo (no lo mueve ni abre sus horas). */
  protected apretarQuitar(event: PointerEvent): void {
    event.stopPropagation();
    this.quitarSoloCierra = hayGloboAbierto();
  }

  /** Soltar en la × quita el tramo; se recupera con Ctrl/Cmd + Z, como con Supr. */
  protected soltarQuitar(dia: number, idx: number): void {
    if (this.quitarSoloCierra) return;
    this.guia.set(null);
    this.quitar(dia, idx);
  }

  /** Lo que mide un texto con la letra de los tramos, en px (con la sonda; sin ella, una cuenta por letra). */
  private anchoDeTexto(texto: string): number {
    const guardado = this.medidas.get(texto);
    if (guardado !== undefined) return guardado;
    const sonda = this.sonda()?.nativeElement;
    if (!sonda) return texto.length * 0.65 * this.rem;
    sonda.textContent = texto;
    const ancho = sonda.getBoundingClientRect().width;
    this.medidas.set(texto, ancho);
    return ancho;
  }

  /**
   * Las marcas de horas del eje: una por hora, todas al mismo paso (con poco ancho, solo las pares). Ni en el ancho más estrecho
   * llegan a pisarse la penúltima y la última, así que no se salta ninguna: un hueco en la serie se lee como una hora que falta.
   */
  protected readonly marcas = Array.from({ length: ESCALA.fin - ESCALA.ini + 1 }, (_, k) => ESCALA.ini + k).map((h) => ({
    h,
    izq: ((h - ESCALA.ini) / (ESCALA.fin - ESCALA.ini)) * 100,
    ini: h === ESCALA.ini,
    fin: h === ESCALA.fin,
    mayor: h % 6 === 0,
    impar: h % 2 === 1,
  }));

  /** Las rayas de cada hora sobre las líneas (las de cada seis, más marcadas). */
  protected readonly rayas = Array.from({ length: ESCALA.fin - ESCALA.ini - 1 }, (_, k) => ESCALA.ini + k + 1).map((h) => ({
    izq: ((h - ESCALA.ini) / (ESCALA.fin - ESCALA.ini)) * 100,
    mayor: h % 6 === 0,
  }));

  /* ── Los días ─────────────────────────────────────────────────────────────────────────────────────────────────── */

  /* ── Lo de la derecha de cada día: «+» y «Copiar el día» ──────────────────────────────────────────────────────────── */

  /** El tramo recién añadido o pegado, que aparece con un gesto breve para que se vea dónde ha caído. */
  protected readonly nueva = signal<{ readonly dia: number; readonly franja: Franja } | null>(null);
  /** Los días que acaban de recibir una copia, encendidos un momento. */
  protected readonly copiados = signal<readonly number[]>([]);

  /** La semana sin ninguna franja: entonces se enseña cómo se usa y las acciones de cada día se ven siempre. */
  protected readonly vacia = computed(() => this.semana().every((f) => (f ?? []).length === 0));

  /** El «+» de un día: una franja nueva en su primer hueco libre, que se abre para escribir sus horas. */
  protected anadir(dia: number): void {
    const antes = this.semana()[dia] ?? [];
    const franja = sitioParaOtra(this.obstaculos(dia, -1));
    if (!franja) return;
    // Sus horas cuentan como abiertas desde ya: si es la primera de la semana, «¿Lo repites…?» espera a que se cierren.
    this.editada.set({ dia, franja });
    this.poner(dia, [...antes, franja].sort((x, y) => x[0] - y[0]));
    this.nueva.set({ dia, franja });
    setTimeout(() => this.nueva.set(null), 600);
    // Se abre cuando su tramo ya está pintado.
    setTimeout(() => {
      const barra = this.barraDe(dia, franja);
      if (barra) this.abrirEditor(dia, franja, barra);
      else this.editorCerrado();
    }, 30);
  }

  /* ── Los dos globos (horas y «Copiar el día»): se abren con el foco dentro, para que el tabulador llegue a sus campos, y al
     cerrarse se lo devuelven a quien los abrió (la barra o el botón), salvo que el foco ya esté en otra parte. ── */
  protected readonly editorCaja = viewChild<ElementRef<HTMLElement>>('editorCaja');
  protected readonly copiaCaja = viewChild<ElementRef<HTMLElement>>('copiaCaja');
  private origenDelGlobo: HTMLElement | null = null;

  protected globoAbierto(caja: ElementRef<HTMLElement> | undefined): void {
    const activo = document.activeElement;
    if (activo instanceof HTMLElement && activo !== document.body && !activo.closest('.p-popover')) this.origenDelGlobo = activo;
    caja?.nativeElement.focus({ preventScroll: true });
  }

  protected devolverFoco(): void {
    const origen = this.origenDelGlobo;
    this.origenDelGlobo = null;
    const activo = document.activeElement;
    const perdido = !activo || activo === document.body || !!activo.closest('.p-popover');
    if (origen?.isConnected && perdido) origen.focus({ preventScroll: true });
  }

  private readonly copiar = viewChild<Popover>('copiar');
  /** «Copiar el día» abierto: de qué día y a cuáles. */
  protected readonly copia = signal<{ readonly dia: number; readonly iguales: readonly number[]; readonly destinos: readonly number[] } | null>(null);
  /** Si «Copiar el día» está abierto (`copia` guarda su día hasta el próximo, para que el globo no se vacíe al cerrarse). */
  protected readonly copiaAbierta = signal(false);
  protected readonly copiaVista = computed(() => {
    this.lang();
    const c = this.copia();
    if (!c) return null;
    const nombre = this.nombreDelDia(c.dia);
    const letra = new Intl.DateTimeFormat(this.language.locale(), { weekday: 'narrow' });
    return {
      titulo: this.translate.instant('repositories.horarios.sv.copy_title', { day: nombre }) as string,
      nota: this.translate.instant('repositories.horarios.sv.copy_note', { day: nombre }) as string,
      // Los siete, como las letras del mapa; el nombre entero es el de cada botón para el lector. Los que ya tienen estas horas
      // (el de origen y los iguales a él), marcados y apagados: el selector enseña cómo quedará la semana, y lo que falta.
      dias: Array.from({ length: 7 }, (_, i) => ({
        value: i,
        label: c.iguales.includes(i)
          ? (this.translate.instant('repositories.horarios.sv.copy_same', { day: mayuscula(this.nombreDelDia(i)) }) as string)
          : mayuscula(this.nombreDelDia(i)),
        letra: letra.format(aFecha(sumarDias(this.lunes(), i))),
        disabled: c.iguales.includes(i),
      })),
      marcados: [...c.iguales, ...c.destinos],
      listo: c.destinos.length > 0,
    };
  });

  /** Los días con las mismas franjas que `dia` (él incluido): copiarle a ellos no cambiaría nada. */
  private igualesA(dia: number): number[] {
    const clave = (i: number): string => JSON.stringify(this.semana()[i] ?? []);
    const origen = clave(dia);
    return [0, 1, 2, 3, 4, 5, 6].filter((i) => clave(i) === origen);
  }

  /** De `dias`, los que aún no tienen las horas del día copiado. */
  private nuevosDestinos(dias: readonly number[]): number[] {
    const c = this.copia();
    return c ? dias.filter((d) => !c.iguales.includes(d)) : [];
  }

  /** Los días marcados en la fila de siete (sin el de origen, que va apagado). */
  protected elegirDestinos(dias: readonly number[] | null): void {
    const c = this.copia();
    if (!c) return;
    this.copia.set({ ...c, destinos: this.nuevosDestinos(dias ?? []) });
  }

  /** «Laborables», de un clic: de lunes a viernes, sin el día copiado. */
  protected marcarLaborables(): void {
    const c = this.copia();
    if (c) this.copia.set({ ...c, destinos: this.nuevosDestinos(laborablesSin(c.dia)) });
  }

  /** «Fin de semana»: sábado y domingo, sin el día copiado. */
  protected marcarFinDeSemana(): void {
    const c = this.copia();
    if (c) this.copia.set({ ...c, destinos: this.nuevosDestinos([5, 6]) });
  }

  /** «Todos»: los otros seis días. */
  protected marcarTodos(): void {
    const c = this.copia();
    if (c) this.copia.set({ ...c, destinos: this.nuevosDestinos([0, 1, 2, 3, 4, 5, 6]) });
  }

  protected abrirCopiar(dia: number, event: Event | null, junto?: HTMLElement): void {
    this.cerrarGlobo();
    this.editor()?.hide();
    this.copia.set({ dia, iguales: this.igualesA(dia), destinos: [] });
    this.copiaAbierta.set(true);
    if (junto) this.copiar()?.show(null, junto);
    else if (event) this.copiar()?.toggle(event);
  }

  /* ── El menú del clic derecho (DD-294): el de las filas de las tablas (DD-96), el `p-menu` en globo, junto al puntero. Solo
     lo que también está a la vista (las horas, copiar el día, eliminar, «+», vaciar), para ir más rápido: nada se hace solo
     desde aquí. Con el teclado, la tecla de menú (o Mayús + F10) sobre una franja lo abre bajo ella. ── */
  private readonly menuDelMapa = viewChild<Menu>('menuDeFranjas');
  protected readonly menuMapa = signal<MenuItem[]>([]);

  protected abrirMenu(event: MouseEvent, dia: number): void {
    // El menú del navegador taparía el nuestro y no ofrece nada de la semana.
    event.preventDefault();
    if (this.soloLectura()) return;
    if (this.arrastre()) return;
    const nombre = this.nombreDelDia(dia);
    const propios = this.propios(dia);
    const fila = (event.currentTarget as HTMLElement).closest<HTMLElement>('.fila');
    const botonCopiar = fila?.querySelector<HTMLElement>('.fila__copiar button') ?? undefined;
    const copiarDia: MenuItem = {
      label: this.translate.instant('repositories.horarios.sv.copy_day', { day: nombre }),
      icon: 'sc-icon-font sc-icon-font--event_repeat',
      command: () => setTimeout(() => this.abrirCopiar(dia, null, botonCopiar), 0),
    };
    const barra = (event.target as HTMLElement).closest<HTMLElement>('.barra[data-idx]');
    let items: MenuItem[];
    if (barra) {
      const idx = Number(barra.dataset['idx']);
      const f = propios[idx];
      if (!f) return;
      items = [
        { label: this.translate.instant('repositories.horarios.sv.menu_edit'), icon: 'sc-icon-font sc-icon-font--edit', command: () => this.abrirEditor(dia, f, barra) },
        copiarDia,
        { separator: true },
        { label: this.translate.instant('repositories.horarios.sv.menu_delete'), icon: 'sc-icon-font sc-icon-font--delete', styleClass: 'sc-menu-item--danger', command: () => this.quitar(dia, idx) },
      ];
    } else {
      // Donde se pulsó, su media hora (como un clic en el hueco); si ahí no cabe, apagado.
      const m = limitar(Math.floor(this.minutoDe(event, event.currentTarget as HTMLElement) / HUECO) * HUECO, MIN_VISTO, MAX_VISTO - HUECO);
      const aqui = this.sitioEn(dia, [m, m + HUECO]);
      items = [
        { label: this.translate.instant('repositories.horarios.sv.menu_add_here'), icon: 'sc-icon-font sc-icon-font--add', disabled: !aqui, command: () => aqui && this.anadirEn(dia, aqui) },
        ...(propios.length > 0
          ? [
              copiarDia,
              { separator: true },
              { label: this.translate.instant('repositories.horarios.sv.menu_clear', { day: nombre }), icon: 'sc-icon-font sc-icon-font--close', styleClass: 'sc-menu-item--danger', command: () => this.poner(dia, []) },
            ]
          : []),
      ];
    }
    this.cerrarGlobo();
    this.editor()?.hide();
    this.copiar()?.hide();
    this.menuMapa.set(items);
    // Como en las tablas (DD-96): se cierra lo que haya abierto, como un clic fuera, y el menú abre en el siguiente turno junto a
    // un punto de 0 px en el puntero (`p-menu` se coloca junto a `currentTarget`); seguido, no se recolocaría. Desde el teclado
    // no hay puntero: bajo el elemento con el foco.
    const caja = (event.target as HTMLElement).getBoundingClientRect();
    const [x, y] = event.clientX || event.clientY ? [event.clientX, event.clientY] : [caja.left + caja.width / 2, caja.bottom];
    document.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    setTimeout(() => this.abrirMenuEn(x, y));
  }

  private anclaDelMenu: HTMLElement | null = null;

  private abrirMenuEn(x: number, y: number): void {
    if (!this.anclaDelMenu) {
      const ancla = document.createElement('span');
      ancla.setAttribute('aria-hidden', 'true');
      ancla.style.cssText = 'position: fixed; width: 0; height: 0; pointer-events: none';
      document.body.appendChild(ancla);
      this.destroyRef.onDestroy(() => ancla.remove());
      this.anclaDelMenu = ancla;
    }
    const ancla = this.anclaDelMenu;
    ancla.style.left = `${x}px`;
    ancla.style.top = `${y}px`;
    ancla.addEventListener('contextmenu', (e) => this.menuDelMapa()?.show(e), { once: true });
    ancla.dispatchEvent(new MouseEvent('contextmenu', { clientX: x, clientY: y }));
  }

  /** Una franja nueva justo ahí, con sus horas abiertas para escribirlas: lo mismo que un clic en ese hueco. */
  private anadirEn(dia: number, franja: Franja): void {
    this.editada.set({ dia, franja });
    this.poner(dia, unir([...(this.semana()[dia] ?? []), franja]));
    this.nueva.set({ dia, franja });
    setTimeout(() => this.nueva.set(null), 600);
    setTimeout(() => {
      const barra = this.barraDe(dia, franja);
      if (barra) this.abrirEditor(dia, franja, barra);
      else this.editorCerrado();
    }, 30);
  }

  /** Al cerrar «Copiar el día»: el foco vuelve a su botón y la fila deja de tener un globo abierto. */
  protected copiaCerrada(): void {
    this.devolverFoco();
    this.copiaAbierta.set(false);
  }

  /** Copia el día tal cual (sus huecos incluidos) en los días marcados: sus horas se cambian por las del día copiado. */
  protected aplicarCopia(): void {
    const c = this.copia();
    if (!c || c.destinos.length === 0) return;
    this.repetir(c.dia, c.destinos);
    this.copiar()?.hide();
    this.copiados.set(c.destinos);
    setTimeout(() => this.copiados.set([]), 900);
  }

  /* ── Las horas de un tramo, para escribirlas: un globo pegado a su barra ──────────────────────────────────────── */

  private readonly editor = viewChild<Popover>('editor');
  /** El tramo cuyas horas están abiertas: su día y sus horas (se busca por ellas, que cambian al escribir). */
  protected readonly editada = signal<{ readonly dia: number; readonly franja: Franja } | null>(null);
  protected readonly avisoEditor = signal<string | null>(null);
  /**
   * Con una hora rechazada (el aviso a la vista), el globo no se cierra con un clic fuera, un gesto en el mapa ni Tab: se cerraba
   * sin aplicar nada y sin decirlo. Se arregla la hora o Esc la descarta (DD-281).
   */
  protected readonly retenido = computed(() => this.avisoEditor() !== null);
  /** El campo de la última hora rechazada: a él vuelve el foco cuando se intenta dejar el globo. */
  private campoDelAviso: 0 | 1 = 0;
  private readonly cambios = inject(ChangeDetectorRef);

  /**
   * Dice por qué no vale la hora y retiene el globo en el acto: el clic que viene después (el de un campo que se lee al salir de
   * él) llega antes que la siguiente pasada de la pantalla, y el globo lo tomaría por un clic fuera con el permiso de antes.
   */
  private rechazar(clave: string): void {
    this.avisoEditor.set(clave);
    this.cambios.detectChanges();
  }
  /** La primera franja de la semana llegó con las horas abiertas: «¿Lo repites…?» espera a que se cierren. */
  private repetirPendiente = false;
  /**
   * La última hora que emitió cada campo. Si vuelve tal cual, se le devuelve el MISMO objeto: una fecha nueva con la
   * misma hora le reescribiría el texto a media escritura («19:0» pasaría a «19:00» y el siguiente 0 daría «19:000»).
   */
  private escritas: [Date | null, Date | null] = [null, null];
  /** Los campos que enseñan un texto que no es una hora (DD-278): el campo lo guarda escrito y en rojo hasta que se arregla. */
  private rechazadas: [boolean, boolean] = [false, false];
  /** Sube para que los campos vuelvan a leer su hora aunque la franja no cambie: así se borra un texto que no se entendió. */
  private readonly releer = signal(0);

  protected readonly editadaVista = computed(() => {
    this.lang();
    this.releer();
    const e = this.editada();
    if (!e) return null;
    const nombre = this.nombreDelDia(e.dia);
    const hora = (extremo: 0 | 1): Date => {
      const m = e.franja[extremo] % MINUTOS_DEL_DIA;
      const d = this.escritas[extremo];
      return d && d.getHours() * 60 + d.getMinutes() === m ? d : aHora(m);
    };
    // Abierta con un clic en la franja: se ofrece partirla donde se hizo el clic (la raya que se veía); si no, una pausa en medio.
    // Con el día lleno (cuatro franjas), partir haría una quinta: no se ofrece.
    const lleno = this.propios(e.dia).length >= this.maxFranjas();
    const punto = this.corteAlAbrir();
    const corte = punto === null || lleno ? null : corteEn(e.franja, punto);
    return {
      titulo: mayuscula(nombre),
      dia: nombre,
      inicio: hora(0),
      fin: hora(1),
      pausa: lleno ? null : (corte ?? pausaEn(e.franja)),
      partirA: corte ? horaTexto(corte[0]) : null,
    };
  });

  /** Dónde se hizo el clic que abrió las horas de una franja (redondeado a la media hora): ahí se ofrece partirla. */
  private readonly corteAlAbrir = signal<number | null>(null);

  private barraDe(dia: number, franja: Franja): HTMLElement | null {
    const idx = this.propios(dia).findIndex((x) => iguales(x, franja));
    return idx < 0 ? null : this.host.nativeElement.querySelector<HTMLElement>(`.pista[data-dia="${dia}"] .barra[data-idx="${idx}"]`);
  }

  private abrirEditor(dia: number, franja: Franja, barra: HTMLElement, punto?: number): void {
    this.corteAlAbrir.set(punto ?? null);
    this.ancla.set(punto === undefined ? null : { dia, minuto: punto });
    this.cerrarGlobo();
    this.copiar()?.hide();
    this.avisoEditor.set(null);
    this.escritas = [null, null];
    this.rechazadas = [false, false];
    this.editada.set({ dia, franja });
    const editor = this.editor();
    if (!editor) return;
    editor.hide();
    // Abierto con un clic, el globo sale donde se hizo el clic (la ancla, una raya invisible en ese punto), no en el borde de la
    // franja: en una franja larga, el ojo está donde se pulsó.
    setTimeout(() => editor.show(null, this.host.nativeElement.querySelector(`.pista[data-dia="${dia}"] .ancla`) ?? barra), 0);
  }

  /** Dónde se pegan las horas abiertas con un clic: el punto del clic, en su día. */
  private readonly ancla = signal<{ readonly dia: number; readonly minuto: number } | null>(null);
  protected readonly anclaVista = computed(() => {
    const a = this.ancla();
    return a ? { dia: a.dia, izq: this.pct(a.minuto) } : null;
  });

  /** Un campo no entendió lo escrito: lo deja en rojo y el globo dice cómo escribir la hora (DD-278). */
  protected horaRechazada(extremo: 0 | 1): void {
    this.rechazadas[extremo] = true;
    this.campoDelAviso = extremo;
    this.rechazar('repositories.horarios.sv.time_format');
  }

  /** Una hora escrita: se aplica si el tramo sigue dentro del día y no pisa otro; si no, se dice debajo y no se aplica. */
  protected cambiarHora(extremo: 0 | 1, hora: Date | null): void {
    const e = this.editada();
    if (!e) return;
    this.rechazadas[extremo] = false;
    this.campoDelAviso = extremo;
    const otro = extremo === 0 ? 1 : 0;
    if (!hora) {
      // Vaciar el campo en rojo le quita el texto que no se entendía: el aviso se va si el otro tampoco está en rojo. La franja
      // no cambia; la hora nueva se lee al escribirla. Se olvida la última hora que emitió: si se cambia el otro campo antes de
      // escribir en este, este vuelve a enseñar la hora que se guarda en vez de quedarse vacío.
      this.escritas[extremo] = null;
      if (!this.rechazadas[otro] && this.avisoEditor() === 'repositories.horarios.sv.time_format') this.avisoEditor.set(null);
      return;
    }
    // Si el otro campo tenía un texto que no es una hora, vuelve a la hora que vale: lo que se ve es lo que se guarda, y no
    // queda un campo en rojo sin el aviso que lo explica (DD-278).
    if (this.rechazadas[otro]) {
      this.rechazadas[otro] = false;
      this.escritas[otro] = null;
      this.releer.update((n) => n + 1);
    }
    // Una hora que ya se entiende quita el aviso de cómo escribirla, aunque deje la franja como estaba.
    if (this.avisoEditor() === 'repositories.horarios.sv.time_format') this.avisoEditor.set(null);
    this.escritas[extremo] = hora;
    // Se mira el par escrito, no cada campo suelto: de 9–18 a 19–23 empezando por el inicio pasa por 19–18, que no vale, y
    // al escribir el fin tiene que quedar 19–23 (no 9–23). Lo rechazado en un campo cuenta en cuanto el otro lo arregla.
    const escrita = (i: 0 | 1): number | null => {
      const d = this.escritas[i];
      return d ? d.getHours() * 60 + d.getMinutes() : null;
    };
    const fin = escrita(1);
    // El fin a las 00:00 es el final del día, no su principio.
    const nueva: Franja = [escrita(0) ?? e.franja[0], fin === null ? e.franja[1] : fin === 0 ? MINUTOS_DEL_DIA : fin];
    // Volver a las horas que ya tenía también arregla lo rechazado: el globo ya no tiene nada que retener.
    if (iguales(nueva, e.franja)) {
      this.avisoEditor.set(null);
      return;
    }
    // Empezar y acabar a la vez no es pasar de la medianoche: cada caso, con su motivo.
    if (nueva[1] === nueva[0]) {
      this.rechazar('repositories.horarios.errors.week_vacia');
      return;
    }
    if (nueva[1] < nueva[0]) {
      this.rechazar('repositories.horarios.slot_midnight');
      return;
    }
    if (nueva[1] - nueva[0] < FRANJA_MINIMA) {
      this.rechazar('repositories.horarios.errors.week_corta');
      return;
    }
    const idx = this.propios(e.dia).findIndex((x) => iguales(x, e.franja));
    if (this.obstaculos(e.dia, idx).some(([x, y]) => nueva[0] < y && nueva[1] > x)) {
      this.rechazar('repositories.horarios.sv.overlap');
      return;
    }
    this.avisoEditor.set(null);
    let hecho = false;
    const franjas = (this.semana()[e.dia] ?? [])
      .map((f): Franja => {
        if (hecho || !iguales(f, e.franja)) return f;
        hecho = true;
        return nueva;
      })
      .sort((x, y) => x[0] - y[0]);
    // Antes de ponerla: `poner` cierra las horas si la franja abierta deja de estar en su día.
    this.editada.set({ dia: e.dia, franja: nueva });
    this.poner(e.dia, franjas);
  }

  /** Parte la franja abierta en dos con una hora libre en medio (el turno partido de un clic); las horas siguen abiertas, en la primera. */
  protected anadirPausa(): void {
    const e = this.editada();
    const pausa = this.editadaVista()?.pausa;
    if (!e || !pausa) return;
    const primera: Franja = [e.franja[0], pausa[0]];
    const segunda: Franja = [pausa[1], e.franja[1]];
    const franjas = (this.semana()[e.dia] ?? [])
      .flatMap((f): Franja[] => (iguales(f, e.franja) ? [primera, segunda] : [f]))
      .sort((x, y) => x[0] - y[0]);
    this.escritas = [null, null];
    this.rechazadas = [false, false];
    this.avisoEditor.set(null);
    this.corteAlAbrir.set(null);
    // Antes de ponerla, como al escribir una hora: `poner` cierra las horas si la franja abierta ya no está.
    this.editada.set({ dia: e.dia, franja: primera });
    this.poner(e.dia, franjas);
  }

  protected quitarEditada(): void {
    const e = this.editada();
    if (!e) return;
    const idx = this.propios(e.dia).findIndex((x) => iguales(x, e.franja));
    this.editor()?.hide();
    if (idx >= 0) this.quitar(e.dia, idx);
  }

  /**
   * Al cerrar las horas: «¿Lo repites…?» si esperaba. Ya no se pregunta «¿Los cambias también?» al cambiar un día igual a otros:
   * salía en cada cambio, y para cambiar varios días están «Copiar el día» y ⌘D (DD-294).
   */
  protected editorCerrado(): void {
    this.devolverFoco();
    this.editada.set(null);
    this.avisoEditor.set(null);
    if (this.repetirPendiente) {
      this.repetirPendiente = false;
      setTimeout(() => void this.preguntarRepetir(), 0);
    }
  }

  private nombreDelDia(i: number, formato: 'long' | 'short' = 'long'): string {
    return new Intl.DateTimeFormat(this.language.locale(), { weekday: formato }).format(aFecha(sumarDias(this.lunes(), i)));
  }

  /** El primer día con franjas y los días que siguen sin configurar (ni cerrados): a ellos se puede repetir su horario. */
  protected readonly sugerencia = computed(() => {
    this.lang();
    const semana = this.semana();
    const origen = semana.findIndex((f) => f.length > 0);
    if (origen < 0) return null;
    const vacios = semana.map((f, i) => (i !== origen && f.length === 0 ? i : -1)).filter((i) => i >= 0);
    if (vacios.length === 0) return null;
    return {
      origen,
      nombre: this.nombreDelDia(origen),
      todos: vacios,
      laborables: vacios.filter((i) => i <= 4),
    };
  });

  /** El globo de confirmación del DS: ¿repetir el horario del día en los demás? De lunes a viernes si hay días laborables vacíos; si no, en los que falten. */
  private async preguntarRepetir(): Promise<void> {
    const sug = this.sugerencia();
    if (!sug) return;
    const destinos = sug.laborables.length > 0 ? sug.laborables : sug.todos;
    const clave = sug.laborables.length > 0 ? 'repeat_prompt_weekdays' : 'repeat_prompt';
    const objetivo = this.objetivoDelDia(sug.origen);
    const respuesta = this.confirm.request({
      title: this.translate.instant('repositories.horarios.sv.repeat_title') as string,
      // El día como lo escribe el idioma, en minúscula donde la lleva: «El lunes ya tiene horario», «Monday already has hours».
      body: this.translate.instant(`repositories.horarios.sv.${clave}`, { day: sug.nombre }) as string,
      acceptLabel: this.translate.instant('repositories.horarios.sv.repeat_yes') as string,
      rejectLabel: this.translate.instant('repositories.horarios.sv.repeat_no') as string,
      icon: 'event_repeat',
      target: objetivo,
    });
    this.colocarGlobo(objetivo);
    const acepta = await respuesta;
    if (acepta) this.repetir(sug.origen, destinos);
  }

  /**
   * Antes de dejar el globo de horas (un gesto en el mapa, Tab fuera): lo que se está escribiendo se lee primero (el campo lo
   * entiende al salir de él) y, si queda una hora rechazada, el globo se queda y el foco vuelve a ese campo (DD-281).
   */
  private retenerGlobo(event?: Event): boolean {
    if (!this.editada()) return false;
    const activo = document.activeElement;
    if (activo instanceof HTMLElement && activo.closest('.p-popover .editor') && activo.matches('input')) activo.blur();
    if (!this.retenido()) return false;
    event?.preventDefault();
    event?.stopPropagation();
    document.querySelectorAll<HTMLInputElement>('.p-popover .editor .editor__hora input')[this.campoDelAviso]?.focus();
    return true;
  }

  /**
   * Seguir trabajando en el mapa con un globo abierto es contestarle que no (como un clic fuera, que es lo que el globo del DS toma
   * por «no»). Un arrastre no lo cierra por sí solo (el clic de soltar no le llega fuera), así que se le manda ese clic al empezar.
   */
  private cerrarGlobo(): void {
    if (document.querySelector('.p-confirmpopup')) document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  }

  /** Dónde se pega el globo de un día: su tramo en el mapa o, si no lo hay, su línea. */
  private objetivoDelDia(dia: number): Element | null {
    const el = this.host.nativeElement;
    return el.querySelector(`.pista[data-dia="${dia}"] .barra`) ?? el.querySelector(`.pista[data-dia="${dia}"]`);
  }

  /**
   * PrimeNG pega el globo al borde izquierdo del botón y lo abre hacia abajo: con una franja estrecha queda corrido a la derecha y
   * tapa los días de debajo. Se recoloca encima de la franja y centrado sobre ella, con la flecha apuntando hacia abajo (la variante
   * «flipped» del propio componente).
   */
  private colocarGlobo(objetivo: Element | null, intentos = 12): void {
    if (!objetivo) return;
    const globo = document.querySelector<HTMLElement>('.p-confirmpopup');
    if (!globo) {
      if (intentos > 0) requestAnimationFrame(() => this.colocarGlobo(objetivo, intentos - 1));
      return;
    }
    // Se coloca ya y otra vez al asentarse el globo (su ancho final llega tras pintarse el texto).
    this.posicionarGlobo(globo, objetivo);
    setTimeout(() => this.posicionarGlobo(globo, objetivo), 150);
  }

  private posicionarGlobo(globo: HTMLElement, objetivo: Element): void {
    const t = objetivo.getBoundingClientRect();
    // El tamaño sin la animación de entrada (la escala del globo falsea `getBoundingClientRect`).
    const ancho = globo.offsetWidth;
    const alto = globo.offsetHeight;
    const margen = 8;
    const izquierda = Math.min(Math.max(t.left + t.width / 2 - ancho / 2, margen), window.innerWidth - ancho - margen);
    globo.style.left = `${izquierda + window.scrollX}px`;
    // Encima del tramo, o debajo si arriba no cabe.
    const cabeArriba = t.top - alto - margen >= margen;
    globo.style.top = `${(cabeArriba ? t.top - alto - margen : t.bottom + margen) + window.scrollY}px`;
    globo.style.setProperty('--p-confirmpopup-arrow-left', `${t.left + t.width / 2 - izquierda - 18}px`);
    if (cabeArriba) {
      globo.setAttribute('data-p-confirmpopup-flipped', 'true');
      globo.classList.add('p-confirmpopup-flipped');
    } else {
      globo.removeAttribute('data-p-confirmpopup-flipped');
      globo.classList.remove('p-confirmpopup-flipped');
    }
  }

  /** Repite las franjas de un día en los días indicados. */
  protected repetir(origen: number, destinos: readonly number[]): void {
    const franjas = this.semana()[origen] ?? [];
    this.semanaChange.emit(this.semana().map((f, i) => (destinos.includes(i) ? franjas.map((x): Franja => [x[0], x[1]]) : f)));
  }

  private readonly arrastre = signal<Arrastre | null>(null);

  /** Los tramos de un día que se pueden editar (no cruzan la medianoche), en su orden. */
  private propios(dia: number): Franja[] {
    return (this.semana()[dia] ?? []).filter((f) => !cruzaMedianoche(f));
  }

  /** Lo que ocupa un día y no se puede pisar: sus tramos (menos el que se edita) y lo que llega de la víspera. */
  private obstaculos(dia: number, salvo: number): [number, number][] {
    const semana = this.semana();
    const previa = semana[(dia + 6) % 7] ?? [];
    return [
      ...this.propios(dia).filter((_, i) => i !== salvo).map((f): [number, number] => [f[0], f[1]]),
      ...(semana[dia] ?? []).filter((f) => cruzaMedianoche(f)).map((f): [number, number] => [f[0], MINUTOS_DEL_DIA]),
      ...previa.filter((f) => cruzaMedianoche(f) && f[1] > 0).map((f): [number, number] => [0, f[1]]),
    ];
  }

  /** El hueco libre alrededor de un trozo del día (entre el tramo de antes y el de después), sin salir de `[min, max]`. */
  private huecoLibre(dia: number, salvo: number, a: number, b: number, min: number, max: number): [number, number] {
    let lo = min;
    let hi = max;
    for (const [x, y] of this.obstaculos(dia, salvo)) {
      if (y <= a) lo = Math.max(lo, y);
      if (x >= b) hi = Math.min(hi, x);
    }
    return [lo, hi];
  }

  /**
   * Dónde queda un tramo llevado a otro día (arrastrado, con ↑ ↓ o pegado). Si no pisa nada, donde cae. Si pisa otro pero su
   * centro está en un hueco donde cabe entero, frenado en ese hueco, como al moverlo dentro de su día. Si no, `null`: no cabe,
   * y no se funde con lo que hay (fundirlo tapaba la pausa del otro día sin decir nada).
   */
  private sitioEn(dia: number, f: Franja): Franja | null {
    const sitio = this.sitioLibre(dia, f);
    // Con el día lleno, tampoco: sería la quinta (salvo que se una a una que toca).
    return sitio && unir([...this.propios(dia), sitio]).length <= this.maxFranjas() ? sitio : null;
  }

  private sitioLibre(dia: number, f: Franja): Franja | null {
    const obstaculos = this.obstaculos(dia, -1);
    if (!obstaculos.some(([x, y]) => x < f[1] && y > f[0])) return [f[0], f[1]];
    const centro = (f[0] + f[1]) / 2;
    if (obstaculos.some(([x, y]) => x < centro && y > centro)) return null;
    const [lo, hi] = this.huecoLibre(dia, -1, centro, centro, 0, MINUTOS_DEL_DIA);
    const largo = f[1] - f[0];
    if (hi - lo < largo) return null;
    const ini = limitar(f[0], lo, hi - largo);
    return [ini, ini + largo];
  }

  /** El tramo que se está llevando a otro día con el ratón: de dónde sale, dónde caería (`null`: no cabe) y por dónde va el ratón. */
  private readonly llevada = computed(() => {
    const drag = this.arrastre();
    if (!drag?.vivo || drag.fuera || drag.modo !== 'mover' || drag.destino === drag.dia) return null;
    const f = this.propios(drag.dia)[drag.idx];
    if (!f) return null;
    const s = this.desplazamiento(drag, f[0], f[1]);
    const bruta: Franja = [f[0] + s, f[1] + s];
    return { destino: drag.destino, bruta, sitio: this.sitioEn(drag.destino, bruta) };
  });

  /** Lo que oye el lector de pantalla cuando un gesto no se hace (un tramo que no cabe en el día al que se lleva). */
  protected readonly anuncio = signal('');

  private noCabe(dia: number): void {
    // Vaciado antes: el mismo aviso dos veces seguidas también se oye las dos.
    const clave = this.propios(dia).length >= this.maxFranjas() ? 'max_full' : 'no_fit';
    const texto = this.translate.instant(`repositories.horarios.sv.${clave}`, { day: this.nombreDelDia(dia), max: this.maxFranjas() }) as string;
    this.anuncio.set('');
    setTimeout(() => this.anuncio.set(texto), 50);
  }

  /** «9 h», «7 h 30», «8 h 05»: corto, para que la columna mida siempre lo mismo (DD-294). */
  private duracion(minutos: number): string {
    return duracionCorta(minutos, (clave, p) => this.translate.instant(`repositories.horarios.sv.${clave}`, p) as string);
  }

  protected readonly dias = computed(() => {
    this.lang();
    const hoy = this.hoy();
    const drag = this.arrastre();
    const semana = this.semana();
    const min = MIN_VISTO;
    const max = MAX_VISTO;
    const letra = new Intl.DateTimeFormat(this.language.locale(), { weekday: 'narrow' });
    const largo = new Intl.DateTimeFormat(this.language.locale(), { weekday: 'long' });
    const cerrado = this.translate.instant('repositories.horarios.closed') as string;
    return Array.from({ length: 7 }, (_, i) => {
      const fecha = sumarDias(this.lunes(), i);
      const franjas = semana[i] ?? [];
      const previa = semana[(i + 6) % 7] ?? [];
      const propios = franjas.filter((f) => !cruzaMedianoche(f)).map((f) => [f[0], f[1]] as [number, number]);
      const editables = propios.map(([a, b], idx): [number, number] => {
        if (drag?.vivo && drag.dia === i && drag.idx === idx && !drag.fuera) {
          if (drag.modo === 'mover') {
            // Llevado a otro día: aquí queda el tramo (copia) o se va (mover); en el otro día se ve su sombra.
            if (drag.destino !== i) return [a, b];
            const s = this.desplazamiento(drag, a, b);
            return [a + s, b + s];
          }
          if (drag.modo === 'ini' || drag.modo === 'fin') return this.bordeMovido(drag, a, b);
        }
        return [a, b];
      });
      // Lo que cruza la medianoche se enseña partido (hasta las 24 h y desde las 0 h del día siguiente), sin poderse arrastrar.
      const fijos: [number, number][] = [
        ...franjas.filter((f) => cruzaMedianoche(f)).map((f) => [f[0], MINUTOS_DEL_DIA] as [number, number]),
        ...previa.filter((f) => cruzaMedianoche(f) && f[1] > 0).map((f) => [0, f[1]] as [number, number]),
      ];
      // Llevado a otro día, el tramo deja su sitio; si allí no cabe, se queda donde estaba (es donde volverá al soltar).
      const quitado = drag?.dia === i && !drag.copiar && this.llevada()?.sitio ? drag.idx : -1;
      const todos = [
        ...editables.map(([a, b], idx) => ({ a, b, idx, editable: !this.soloLectura() })).filter((t) => t.idx !== quitado),
        ...fijos.map(([a, b]) => ({ a, b, idx: -1, editable: false })),
      ];
      // Solo lo que cae en la escala (un trozo que se salga se recorta).
      const barras = todos
        .map((t) => ({ ...t, va: Math.max(t.a, min), vb: Math.min(t.b, max) }))
        .filter((t) => t.vb > t.va)
        .map((t) => {
          const ancho = this.pct(t.vb) - this.pct(t.va);
          const recien = this.nueva();
          return {
            ...t,
            izq: this.pct(t.va),
            ancho,
            texto: rangoTexto(t.a, t.b),
            ...this.etiquetaQueCabe(t.a, t.b, (ancho / 100) * this.anchoPista()),
            nueva: !!recien && recien.dia === i && t.editable && t.a === recien.franja[0] && t.b === recien.franja[1],
            abierta: this.editada()?.dia === i && t.editable && t.a === this.editada()?.franja[0] && t.b === this.editada()?.franja[1],
          };
        });
      // La sombra del tramo que se lleva a este día.
      // Si no cabe, la sombra lo dice donde está el ratón, y al soltar no pasa nada.
      let fantasma: { izq: number; ancho: number; texto: string; cabe: boolean } | null = null;
      const llevada = this.llevada();
      if (llevada?.destino === i) {
        const [a, b] = llevada.sitio ?? llevada.bruta;
        const corto = this.propios(i).length >= this.maxFranjas() ? 'max_short' : 'no_fit_short';
        const texto = llevada.sitio ? rangoTexto(a, b) : (this.translate.instant(`repositories.horarios.sv.${corto}`, { max: this.maxFranjas() }) as string);
        fantasma = { izq: this.pct(a), ancho: this.pct(b) - this.pct(a), texto, cabe: !!llevada.sitio };
      }
      // Lo que se va eligiendo; si el día ya tiene sus cuatro franjas (y esta no se une a otra), lo dice ahí mismo y no se crea.
      let seleccion: { izq: number; ancho: number; texto: string; cabe: boolean } | null = null;
      if (drag?.vivo && drag.dia === i && drag.modo === 'nuevo') {
        const r = this.rangoElegido(drag);
        if (r) {
          const cabe = unir([...propios, r]).length <= this.maxFranjas();
          const texto = cabe ? rangoTexto(r[0], r[1]) : (this.translate.instant('repositories.horarios.sv.max_short', { max: this.maxFranjas() }) as string);
          seleccion = { izq: this.pct(r[0]), ancho: this.pct(r[1]) - this.pct(r[0]), texto, cabe };
        }
      }
      const minutos = todos.reduce((s, t) => s + (t.b - t.a), 0);
      // Lo guardado en la semana, sin el arrastre: el saltito de la cifra, al soltar, no a cada paso (DD-294).
      const guardados = [...propios, ...fijos].reduce((s, [a, b]) => s + (b - a), 0);
      const ahoraMin = this.momento().minutos;
      const ahoraVisible = fecha === hoy && ahoraMin >= min && ahoraMin <= max;
      const lugar = this.otroReloj();
      return {
        indice: i,
        fecha,
        letra: letra.format(aFecha(fecha)),
        esHoy: fecha === hoy,
        ahora: ahoraVisible ? this.pct(ahoraMin) : null,
        tipHoy: fecha !== hoy ? '' : lugar ? (this.translate.instant('repositories.horarios.sv.today_in', { place: lugar }) as string) : (this.translate.instant('repositories.horarios.sv.today') as string),
        tipAhora:
          fecha !== hoy
            ? ''
            : lugar
              ? (this.translate.instant('repositories.horarios.sv.now_at_in', { place: lugar, time: horaTexto(ahoraMin) }) as string)
              : (this.translate.instant('repositories.horarios.sv.now_at', { time: horaTexto(ahoraMin) }) as string),
        barras,
        fantasma,
        seleccion,
        franjas,
        nombre: largo.format(aFecha(fecha)),
        // Un día cerrado no lo dice aquí: ya lo dice su línea (fuera de hora). El lector sí lo oye (`aria`).
        hueco: propios.length < this.maxFranjas() && sitioParaOtra(this.obstaculos(i, -1)) !== null,
        lleno: propios.length >= this.maxFranjas(),
        copiado: this.copiados().includes(i),
        minutos,
        horas: minutos > 0 ? this.duracion(minutos) : '',
        guardados,
        aria: `${largo.format(aFecha(fecha))}: ${barras.length > 0 ? barras.map((b) => b.texto).join(', ') : cerrado}`,
      };
    });
  });

  /* ── Con el ratón ─────────────────────────────────────────────────────────────────────────────────────────────── */

  private minutoDe(event: MouseEvent, pista: HTMLElement): number {
    const r = pista.getBoundingClientRect();
    const min = MIN_VISTO;
    const max = MAX_VISTO;
    return limitar(min + ((event.clientX - r.left) / r.width) * (max - min), min, max);
  }

  /**
   * El rango de un hueco elegido: el hueco apretado y, si se arrastra, todos los de en medio hasta el hueco donde está el ratón.
   * Se frena en los tramos que ya hay (no se abre uno encima de otro); `null` si no queda sitio.
   */
  private rangoElegido(a: Arrastre): [number, number] | null {
    const min = MIN_VISTO;
    const max = MAX_VISTO;
    const hueco = (m: number): number => limitar(Math.floor(m / HUECO) * HUECO, min, max - HUECO);
    const x = hueco(a.ancla);
    const y = hueco(a.actual);
    const [lo, hi] = this.huecoLibre(a.dia, -1, a.ancla, a.ancla, min, max);
    const ini = Math.max(Math.min(x, y), lo);
    const fin = Math.min(Math.max(x, y) + HUECO, hi);
    return fin - ini >= FRANJA_MINIMA ? [ini, fin] : null;
  }

  /** Apretar en un hueco: queda elegido en el acto (media hora) y se amplía arrastrando sin soltar. Apretar sobre un tramo ya abierto no elige nada. */
  protected empezar(event: PointerEvent, dia: number): void {
    if (this.soloLectura()) return;
    if (event.button !== 0 || (event.target as HTMLElement).closest('.barra')) return;
    if (this.retenerGlobo(event)) return;
    sinTextoElegido();
    const cierra = hayGloboAbierto();
    this.cerrarGlobo();
    this.editor()?.hide();
    const pista = event.currentTarget as HTMLElement;
    pista.setPointerCapture(event.pointerId);
    const m = this.minutoDe(event, pista);
    // Con un globo abierto, la media hora no se marca hasta que el ratón se mueve: si no se mueve, era un clic para cerrarlo.
    this.arrastre.set({ dia, modo: 'nuevo', idx: -1, ancla: m, actual: m, destino: dia, copiar: false, x0: event.clientX, vivo: !cierra, fuera: false, cierra });
  }

  /** Cuánto se ha movido un tramo entero (en minutos, de 15 en 15): en su día se frena al llegar a otro tramo; en otro, sin salirse de la escala. */
  private desplazamiento(a: Arrastre, ini: number, fin: number): number {
    const min = MIN_VISTO;
    const max = MAX_VISTO;
    const [lo, hi] = a.destino === a.dia ? this.huecoLibre(a.dia, a.idx, ini, fin, min, max) : [min, max];
    return limitar(Math.round((a.actual - a.ancla) / PASO) * PASO, lo - ini, hi - fin);
  }

  /** El tramo con un borde arrastrado: de 15 en 15, de un cuarto de hora como poco y frenado en los tramos de al lado. */
  private bordeMovido(a: Arrastre, ini: number, fin: number): [number, number] {
    const [lo, hi] = this.huecoLibre(a.dia, a.idx, ini, fin, MIN_VISTO, MAX_VISTO);
    const m = Math.round(a.actual / PASO) * PASO;
    // Nunca por debajo de la duración mínima; una que ya fuera más corta (un trozo de un turno de noche) solo puede crecer.
    return a.modo === 'ini' ? [limitar(m, lo, Math.max(lo, fin - FRANJA_MINIMA)), fin] : [ini, limitar(m, Math.min(hi, ini + FRANJA_MINIMA), hi)];
  }

  /** Apretar en el cuerpo de un tramo ya abierto: queda elegido y, si se arrastra, se mueve entero. */
  protected empezarMover(event: PointerEvent, dia: number, idx: number): void {
    if (event.button !== 0) return;
    if (this.retenerGlobo(event)) return;
    sinTextoElegido();
    event.stopPropagation();
    this.cerrarGlobo();
    this.editor()?.hide();
    const barra = event.currentTarget as HTMLElement;
    barra.focus({ preventScroll: true });
    const pista = barra.closest('.pista') as HTMLElement;
    pista.setPointerCapture(event.pointerId);
    const m = this.minutoDe(event, pista);
    this.arrastre.set({ dia, modo: 'mover', idx, ancla: m, actual: m, destino: dia, copiar: event.altKey, x0: event.clientX, vivo: false, fuera: false });
  }

  /** Apretar en el borde de un tramo: mueve su principio o su final. */
  protected empezarBorde(event: PointerEvent, dia: number, idx: number, modo: 'ini' | 'fin'): void {
    if (event.button !== 0) return;
    if (this.retenerGlobo(event)) return;
    sinTextoElegido();
    event.stopPropagation();
    this.cerrarGlobo();
    this.editor()?.hide();
    const pista = (event.currentTarget as HTMLElement).closest('.pista') as HTMLElement;
    pista.setPointerCapture(event.pointerId);
    const m = this.minutoDe(event, pista);
    this.arrastre.set({ dia, modo, idx, ancla: m, actual: m, destino: dia, copiar: false, x0: event.clientX, vivo: false, fuera: false });
  }

  protected mover(event: PointerEvent): void {
    const a = this.arrastre();
    if (!a) return;
    // El día sobre el que está el ratón: con el puntero capturado, los eventos llegan a la pista de origen, así que se mira qué hay debajo.
    let destino = a.destino;
    let fuera = false;
    if (a.modo === 'mover') {
      const pista = document.elementFromPoint(event.clientX, event.clientY)?.closest<HTMLElement>('.pista');
      const dia = pista ? Number(pista.dataset['dia']) : NaN;
      if (!Number.isNaN(dia)) destino = dia;
      // Lejos de las líneas del mapa (más de un hueco por arriba, por abajo o a los lados): al soltar, el tramo vuelve a su sitio.
      const pistas = this.host.nativeElement.querySelectorAll<HTMLElement>('.pista');
      const arriba = pistas[0]?.getBoundingClientRect();
      const abajo = pistas[pistas.length - 1]?.getBoundingClientRect();
      if (arriba && abajo) {
        const margen = arriba.height;
        fuera = event.clientY < arriba.top - margen || event.clientY > abajo.bottom + margen || event.clientX < arriba.left - margen * 2 || event.clientX > arriba.right + margen * 2;
      }
    }
    // Hasta pasar el umbral es un clic (el temblor de la mano no mueve el tramo), salvo que ya se haya cambiado de día.
    const vivo = a.vivo || Math.abs(event.clientX - a.x0) >= UMBRAL || destino !== a.dia;
    this.arrastre.set({ ...a, actual: this.minutoDe(event, event.currentTarget as HTMLElement), destino, copiar: event.altKey, vivo, fuera });
  }

  /** Soltar: el hueco elegido (o el rango arrastrado) queda como tramo abierto; un tramo movido, en su sitio nuevo. */
  protected soltar(event: PointerEvent): void {
    const previo = this.arrastre();
    if (!previo) return;
    this.arrastre.set(null);
    (event.currentTarget as HTMLElement).releasePointerCapture?.(event.pointerId);
    const a: Arrastre = { ...previo, actual: this.minutoDe(event, event.currentTarget as HTMLElement) };
    const franjas = this.semana()[a.dia] ?? [];
    if (a.modo === 'nuevo') {
      // Un clic para cerrar un globo, o un arrastre que vuelve a donde empezó: no deja ninguna franja.
      if (a.cierra && (!a.vivo || Math.abs(event.clientX - a.x0) < UMBRAL)) return;
      const r = this.rangoElegido(a);
      if (!r) return;
      if (unir([...franjas, r]).length > this.maxFranjas()) return this.noCabe(a.dia);
      if (Math.abs(event.clientX - a.x0) >= UMBRAL) {
        this.poner(a.dia, unir([...franjas, r]));
        return;
      }
      // Un clic en un hueco: su media hora, con sus horas abiertas para escribirlas (como el «+»), no una franja callada.
      // Pegada a otra, se funde con ella y se abren las de la franja que queda.
      const juntas = unir([...franjas, r]);
      const queda = juntas.find((f) => f[0] <= r[0] && f[1] >= r[1]) ?? r;
      this.editada.set({ dia: a.dia, franja: queda });
      this.poner(a.dia, juntas);
      this.nueva.set({ dia: a.dia, franja: queda });
      setTimeout(() => this.nueva.set(null), 600);
      setTimeout(() => {
        const barra = this.barraDe(a.dia, queda);
        if (barra) this.abrirEditor(a.dia, queda, barra);
        else this.editorCerrado();
      }, 30);
      return;
    }
    const f = this.propios(a.dia)[a.idx];
    // Un clic (sin pasar del umbral) o soltar fuera del mapa: no cambia nada; el tramo queda elegido. Un clic, además, abre sus horas,
    // también en un borde: en una franja de media hora los bordes son casi toda la franja, y el clic no la abría (DD-281).
    if (!f || !a.vivo || a.fuera) {
      if (f) this.enfocar(a.dia, f);
      const barra = f && !a.vivo && !a.fuera ? this.barraDe(a.dia, f) : null;
      if (f && barra) this.abrirEditor(a.dia, f, barra, Math.round(a.actual / HUECO) * HUECO);
      return;
    }
    if (a.modo === 'mover') {
      const s = this.desplazamiento(a, f[0], f[1]);
      const nueva: Franja = [f[0] + s, f[1] + s];
      if (a.destino !== a.dia) {
        // A otro día: se añade allí (y se quita de aquí, salvo que se copie con Alt/Opción). Un solo cambio. Si no cabe, vuelve.
        const sitio = this.sitioEn(a.destino, nueva);
        if (!sitio) {
          this.noCabe(a.destino);
          this.enfocar(a.dia, f);
          return;
        }
        const semana = this.semana().map((fr, i): readonly Franja[] => {
          if (i === a.destino) return unir([...fr, sitio]);
          if (i === a.dia && !a.copiar) return fr.filter((x) => x !== f);
          return fr;
        });
        this.semanaChange.emit(semana);
        this.enfocar(a.destino, sitio);
      } else if (s !== 0) {
        this.poner(a.dia, unir([...franjas.filter((x) => x !== f), nueva]));
        this.enfocar(a.dia, nueva);
      }
      return;
    }
    const nuevo = this.bordeMovido(a, f[0], f[1]);
    if (nuevo[0] !== f[0] || nuevo[1] !== f[1]) this.poner(a.dia, unir([...franjas.filter((x) => x !== f), nuevo]));
  }

  protected cancelar(): void {
    this.arrastre.set(null);
  }

  /**
   * Con un gesto en marcha no se selecciona texto (arrastrando fuera de la línea se seleccionaría lo de alrededor). No se anula
   * la pulsación en sí: así sigue cerrando el globo abierto, que cuenta como «no».
   */
  protected sinSeleccion(event: Event): void {
    if (this.arrastre()) event.preventDefault();
  }

  /** Si la ventana pierde el foco con el ratón apretado (otra app, un diálogo del sistema), el arrastre se olvida. */
  protected alPerderLaVentana(): void {
    this.arrastre.set(null);
  }

  /** Alt/Opción copia en vez de mover desde el momento en que se aprieta o se suelta, sin esperar a mover el ratón. */
  protected soltarTecla(event: KeyboardEvent): void {
    this.copiarConAlt(event);
  }

  private copiarConAlt(event: KeyboardEvent): boolean {
    const a = this.arrastre();
    if (event.key !== 'Alt' || !a || a.modo !== 'mover') return false;
    this.arrastre.set({ ...a, copiar: event.type === 'keydown' });
    return true;
  }

  /* ── Con el teclado ───────────────────────────────────────────────────────────────────────────────────────────── */

  /** El tramo copiado o cortado (Ctrl/Cmd + C o X), para pegarlo en otro día. */
  private portapapeles: Franja | null = null;
  /** El día de la línea que está bajo el ratón (donde se pega). */
  private diaBajoRaton: number | null = null;

  protected ratonEnDia(dia: number | null): void {
    this.diaBajoRaton = dia;
    if (dia === null) this.guia.set(null);
  }

  /**
   * Con el ratón sobre un hueco de un día (sin apretar), una raya donde empezaría la franja si se aprieta ahí, con su hora: el
   * mapa enseña que se dibuja en él antes de probarlo. Sobre una franja, apretando o con el dedo, no hay raya.
   */
  protected readonly guia = signal<{ readonly dia: number; readonly minuto: number; readonly corte: number | null } | null>(null);
  protected readonly guiaVista = computed(() => {
    const g = this.guia();
    if (!g) return null;
    // Cerca del final del día, la hora va a la izquierda de la raya (a la derecha se saldría de la línea).
    return { ...g, izq: this.pct(g.minuto), texto: horaTexto(g.minuto), alReves: g.minuto > MAX_VISTO - 2 * 60 };
  });

  /**
   * La raya bajo el ratón. En un hueco, dónde empezaría la franja al apretar. Sobre el cuerpo de una franja (no en sus bordes),
   * por dónde se partiría, con unas tijeras: un clic abre sus horas con «Partir a las …» de ahí.
   */
  protected apuntar(event: PointerEvent, dia: number): void {
    const sobre = event.target as HTMLElement;
    const quitar = (): void => {
      if (this.guia()) this.guia.set(null);
    };
    if (this.soloLectura()) return quitar();
    if (this.arrastre() || event.pointerType === 'touch') return quitar();
    const m = this.minutoDe(event, event.currentTarget as HTMLElement);
    const barra = sobre.closest<HTMLElement>('.barra');
    let nueva: { dia: number; minuto: number; corte: number | null } | null = null;
    if (!barra) {
      nueva = { dia, minuto: limitar(Math.floor(m / HUECO) * HUECO, MIN_VISTO, MAX_VISTO - HUECO), corte: null };
    } else if (barra.classList.contains('barra--movible') && !sobre.closest('.asa, .barra__quitar') && !this.cercaDeQuitar(barra, event.clientX)) {
      const idx = Number(barra.dataset['idx']);
      const f = this.propios(dia)[idx];
      const punto = Math.round(m / HUECO) * HUECO;
      if (f && corteEn(f, punto) && this.propios(dia).length < this.maxFranjas()) nueva = { dia, minuto: punto, corte: idx };
    }
    if (!nueva) return quitar();
    const g = this.guia();
    if (!g || g.dia !== nueva.dia || g.minuto !== nueva.minuto || g.corte !== nueva.corte) this.guia.set(nueva);
  }

  /** Junto a la × (o encima): la raya de partir, con su hora, la taparía; ahí no sale. */
  private cercaDeQuitar(barra: HTMLElement, x: number): boolean {
    const quitar = barra.querySelector<HTMLElement>('.barra__quitar')?.getBoundingClientRect();
    return !!quitar && x >= quitar.left - 3 * this.rem && x <= quitar.right;
  }

  /** El tramo elegido: el que tiene el foco (un clic lo elige; con el ratón encima sin más, no). */
  private tramoElegido(): { dia: number; idx: number } | null {
    const foco = document.activeElement as HTMLElement | null;
    if (!foco || !this.host.nativeElement.contains(foco) || !foco.classList.contains('barra') || foco.dataset['idx'] === undefined) return null;
    const dia = Number(foco.closest<HTMLElement>('.pista')?.dataset['dia']);
    const idx = Number(foco.dataset['idx']);
    return !Number.isNaN(dia) && idx >= 0 ? { dia, idx } : null;
  }

  /**
   * Dónde pega Ctrl/Cmd + V: manda el foco, que es donde se está trabajando con el teclado, no el ratón que se quedó parado
   * sobre otro día (DD-281). Con un tramo elegido, en el día de abajo (pegar otra vez sigue bajando, como Ctrl/Cmd + D); con el
   * foco en otra cosa de un día (su «+», «Copiar el día»), en ese día. Solo con el foco fuera del mapa, en el día bajo el ratón.
   */
  private diaDondePegar(t: { dia: number; idx: number } | null): number | null {
    if (t) return (t.dia + 1) % 7;
    const foco = document.activeElement as HTMLElement | null;
    const fila = foco && this.host.nativeElement.contains(foco) ? foco.closest('.fila') : null;
    const dia = Number(fila?.querySelector<HTMLElement>('.pista')?.dataset['dia']);
    if (fila && !Number.isNaN(dia)) return dia;
    return this.diaBajoRaton;
  }

  private franjaDe(t: { dia: number; idx: number }): Franja | null {
    return this.propios(t.dia)[t.idx] ?? null;
  }

  /**
   * Atajos sobre el tramo elegido (un clic lo elige): Intro abre sus horas; Ctrl/Cmd + D duplica su DÍA en el de abajo, tal cual
   * (las horas del de abajo se cambian por las suyas; el tramo de abajo queda elegido: repetirlo baja día a día; el domingo, al lunes); Ctrl/Cmd + C / X / V, copiar, cortar y pegar (dónde
   * pega: `diaDondePegar`); Suprimir lo borra; las flechas lo mueven (← → de 15 en 15 minutos, ↑ ↓ de día) y con Mayús ← → cambian su final.
   */
  protected teclas(event: KeyboardEvent): void {
    if (this.soloLectura()) return;
    if (this.copiarConAlt(event)) return;
    const objetivo = event.target as HTMLElement | null;
    // Escribiendo en un campo (las horas de las franjas, el nombre…), las teclas son del campo.
    if (objetivo && (objetivo.closest('input, textarea, select, [contenteditable="true"]') || objetivo.closest('.p-popover, .p-confirmpopup'))) return;
    if (event.key === 'Escape' && this.arrastre()) {
      this.arrastre.set(null);
      return;
    }
    // Un atajo (no una tecla suelta de modificador) con el globo abierto: se sigue trabajando, el globo se cierra.
    if (!['Alt', 'Shift', 'Meta', 'Control', 'Escape'].includes(event.key)) this.cerrarGlobo();
    const t = this.tramoElegido();
    const mod = event.metaKey || event.ctrlKey;
    const tecla = event.key.toLowerCase();
    const pegarEn = mod && tecla === 'v' && this.portapapeles ? this.diaDondePegar(t) : null;
    if (pegarEn !== null && this.portapapeles) {
      event.preventDefault();
      this.insertar(pegarEn, this.portapapeles);
      return;
    }
    if (!t) return;
    const f = this.franjaDe(t);
    if (!f) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      const barra = this.barraDe(t.dia, f);
      if (barra) this.abrirEditor(t.dia, f, barra);
    } else if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      this.quitar(t.dia, t.idx);
    } else if (mod && tecla === 'd') {
      event.preventDefault();
      // El día entero, tal cual: copiar un día no funde sus franjas con las que hubiera en el de abajo.
      const destino = (t.dia + 1) % 7;
      this.repetir(t.dia, [destino]);
      this.enfocar(destino, f);
    } else if (mod && tecla === 'c') {
      event.preventDefault();
      this.portapapeles = [f[0], f[1]];
    } else if (mod && tecla === 'x') {
      event.preventDefault();
      this.portapapeles = [f[0], f[1]];
      this.quitar(t.dia, t.idx);
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      const destino = limitar(t.dia + (event.key === 'ArrowDown' ? 1 : -1), 0, 6);
      if (destino === t.dia) return;
      const sitio = this.sitioEn(destino, f);
      if (!sitio) return this.noCabe(destino);
      const semana = this.semana().map((fr, i): readonly Franja[] => (i === t.dia ? fr.filter((x) => x !== f) : i === destino ? unir([...fr, sitio]) : fr));
      this.semanaChange.emit(semana);
      this.enfocar(destino, sitio);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      const paso = event.key === 'ArrowRight' ? PASO : -PASO;
      // Se frena en el tramo de al lado, como con el ratón, y en los bordes del día.
      const [lo, hi] = this.huecoLibre(t.dia, t.idx, f[0], f[1], 0, MINUTOS_DEL_DIA);
      const nueva: Franja = event.shiftKey
        ? [f[0], limitar(f[1] + paso, Math.min(hi, f[0] + FRANJA_MINIMA), hi)]
        : (() => {
            const s = limitar(paso, lo - f[0], hi - f[1]);
            return [f[0] + s, f[1] + s] as Franja;
          })();
      if (nueva[0] === f[0] && nueva[1] === f[1]) return;
      const resto = (this.semana()[t.dia] ?? []).filter((x) => x !== f);
      this.poner(t.dia, unir([...resto, nueva]));
      this.enfocar(t.dia, nueva);
    }
  }

  /** Añade un tramo a un día (se funde con los que toque; si pisa otro, se frena en su hueco o no se añade) y lo deja elegido. */
  private insertar(dia: number, franja: Franja): void {
    const nueva = this.sitioEn(dia, franja);
    if (!nueva) return this.noCabe(dia);
    this.poner(dia, unir([...(this.semana()[dia] ?? []), nueva]));
    this.enfocar(dia, nueva);
  }

  /** Pasa el foco al tramo que contiene a esta franja, cuando ya se ha pintado. */
  private enfocar(dia: number, franja: Franja): void {
    setTimeout(() => {
      const idx = this.propios(dia).findIndex((x) => x[0] <= franja[0] && x[1] >= franja[1]);
      if (idx < 0) return;
      this.host.nativeElement.querySelector<HTMLElement>(`.pista[data-dia="${dia}"] .barra[data-idx="${idx}"]`)?.focus({ preventScroll: true });
    }, 30);
  }

  /** Quitar un tramo (la papelera de su globo, o Suprimir con él elegido). */
  protected quitar(dia: number, idx: number): void {
    const franjas = this.semana()[dia] ?? [];
    const f = this.propios(dia)[idx];
    if (!f) return;
    this.poner(dia, franjas.filter((x) => x !== f));
    this.enfocarTrasQuitar(dia, idx);
  }

  /**
   * Tras quitar un tramo, el foco no se queda en el aire (en `body`, sin decir nada al lector y con el siguiente Tab sin saber
   * dónde caer): pasa al tramo que ocupa su sitio, al de antes o, si el día queda vacío, a su «+» (DD-277).
   */
  private enfocarTrasQuitar(dia: number, idx: number): void {
    setTimeout(() => {
      const activo = document.activeElement;
      const perdido = !activo || activo === document.body || !activo.isConnected || !!activo.closest('.p-popover');
      if (!perdido) return;
      const quedan = this.propios(dia).length;
      const host = this.host.nativeElement;
      const destino =
        quedan > 0
          ? host.querySelector<HTMLElement>(`.pista[data-dia="${dia}"] .barra[data-idx="${Math.min(idx, quedan - 1)}"]`)
          : host.querySelectorAll<HTMLElement>('.fila')[dia]?.querySelector<HTMLElement>('.fila__acciones button:not([disabled])');
      destino?.focus({ preventScroll: true });
    }, 30);
  }

  /**
   * Tab al salir del último campo de un globo (o Mayús+Tab antes del primero) lo cierra y devuelve el foco a quien lo abrió. Sin
   * esto, el globo vive al final del documento y el foco saltaba al principio de la página, con el globo aún abierto (DD-277).
   */
  protected tabEnGlobo(event: KeyboardEvent, globo: 'editor' | 'copiar'): void {
    if (event.key !== 'Tab') return;
    const caja = event.currentTarget as HTMLElement;
    const parables = [...caja.querySelectorAll<HTMLElement>('input, button, [tabindex]:not([tabindex="-1"])')].filter(
      (el) => el.tabIndex >= 0 && !(el as HTMLButtonElement).disabled && el.offsetParent !== null,
    );
    const activo = document.activeElement;
    const sale = event.shiftKey ? activo === caja || activo === parables[0] : activo === parables.at(-1);
    if (!sale) return;
    event.preventDefault();
    if (globo === 'editor' && this.retenerGlobo()) return;
    (globo === 'editor' ? this.editor() : this.copiar())?.hide();
  }

  /** Cambia las franjas de un día. */
  private poner(dia: number, franjas: readonly Franja[]): void {
    this.semanaChange.emit(this.semana().map((f, i) => (i === dia ? franjas : f)));
    // Si la franja con las horas abiertas ya no está (quitada con la papelera, con Supr, cortada, fundida al arrastrar…), el globo se
    // cierra: no se queda colgado sobre un hueco con unas horas que ya no existen.
    const abierta = this.editada();
    if (abierta && abierta.dia === dia && !franjas.some((f) => iguales(f, abierta.franja))) this.editor()?.hide();
  }
}
